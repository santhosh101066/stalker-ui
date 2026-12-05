import { useEffect, useState } from 'react';
import type { MediaRemoteControl } from '@vidstack/react';
import type { TvChannelListRef } from '@/components/organisms/TvChannelList';
import type { EpisodeOverlayRef } from '@/components/organisms/EpisodeOverlay';
import type { SeekOverlayData, MediaItem } from '@/types';
import { isTizenDevice } from '@/utils/helpers';

interface UsePlayerKeyNavigationProps {
  playerContainerRef: React.RefObject<HTMLDivElement | null>;
  settingsMenuRef: React.RefObject<HTMLDivElement | null>;
  navRef: React.MutableRefObject<{
    index: number;
    isSettingsOpen: boolean;
    isControlsVisible: boolean;
    isEpisodeListOpen: boolean;
  }>;
  streamError: string | null;
  showChannelList: boolean;
  showEpisodeList: boolean;
  tvChannelListRef: React.RefObject<TvChannelListRef | null>;
  episodeOverlayRef: React.RefObject<EpisodeOverlayRef | null>;
  contentType: string;
  channelInfo: MediaItem | null | undefined;
  toggleFavorite: (channel: MediaItem) => void;
  toggleChannelList: () => void;
  showControlsAndCursor: () => void;
  onPrevChannel?: () => void;
  onNextChannel?: () => void;
  handleSkipButtonClick: (seconds: number, isDirect?: boolean) => void;
  setFocusSync: (idx: number) => void;
  remote: MediaRemoteControl;
  setIsSettingsMenuOpen: (open: boolean) => void;
  setControlsVisible: (visible: boolean) => void;
  playPrevEpisode?: () => void;
  playNextEpisode?: () => void;
  isReportModalOpen: boolean;
  setIsReportModalOpen: (open: boolean) => void;
  dismissStreamError: () => void;
  showNextEpisodeButton: boolean;
  setShowNextEpisodeButton: (show: boolean) => void;
  setShowEpisodeList: (show: boolean) => void;
  onBack: () => void;
  seekOverlay: SeekOverlayData | null;
  isKeyboardModeRef?: React.MutableRefObject<boolean>;
}

export function usePlayerKeyNavigation({
  playerContainerRef,
  settingsMenuRef,
  navRef,
  streamError,
  showChannelList,
  showEpisodeList,
  tvChannelListRef,
  episodeOverlayRef,
  contentType,
  channelInfo,
  toggleFavorite,
  toggleChannelList,
  showControlsAndCursor,
  onPrevChannel,
  onNextChannel,
  handleSkipButtonClick,
  setFocusSync,
  remote,
  setIsSettingsMenuOpen,
  setControlsVisible,
  playPrevEpisode,
  playNextEpisode,
  isReportModalOpen,
  setIsReportModalOpen,
  dismissStreamError,
  showNextEpisodeButton,
  setShowNextEpisodeButton,
  setShowEpisodeList,
  onBack,
  seekOverlay,
  isKeyboardModeRef,
}: UsePlayerKeyNavigationProps) {
  const [showExitToast, setShowExitToast] = useState(false);
  const getVisibleFocusableElements = (): HTMLElement[] => {
    if (!playerContainerRef.current) return [];

    if (streamError) {
      const errorFocusables = Array.from(
        playerContainerRef.current.querySelectorAll<HTMLElement>(
          '[data-error-modal="true"] [data-focusable="true"]'
        )
      ).filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      if (errorFocusables.length > 0) return errorFocusables;
    }

    if (navRef.current.isSettingsOpen && settingsMenuRef.current) {
      const menuFocusables = Array.from(
        settingsMenuRef.current.querySelectorAll<HTMLElement>(
          '[data-focusable="true"]'
        )
      ).filter((el) => {
        const parentMenu = el.closest('[data-submenu]');
        if (parentMenu) {
          return parentMenu.getAttribute('data-open') === 'true';
        }
        return true;
      });
      if (menuFocusables.length > 0) return menuFocusables;
    }

    const elements = Array.from(
      playerContainerRef.current.querySelectorAll<HTMLElement>(
        '[data-focusable="true"]'
      )
    );

    return elements.filter((el) => {
      const rect = el.getBoundingClientRect();
      const isVisible = rect.width > 0 && rect.height > 0;
      if (!isVisible) return false;

      const parentMenu = el.closest('.more-options-menu');
      if (parentMenu) return true;

      if (navRef.current.isSettingsOpen) {
        return el.closest('.settings-menu-container') !== null;
      }
      return true;
    });
  };

  useEffect(() => {
    let backPressTimeout: NodeJS.Timeout | null = null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || (!e.isTrusted && e.keyCode === 0)) return;
      if (isKeyboardModeRef) {
        isKeyboardModeRef.current = true;
      }
      const wereControlsHidden = !navRef.current.isControlsVisible;

      e.stopPropagation();

      if (e.keyCode === 405 && contentType === 'tv' && channelInfo) {
        e.preventDefault();
        toggleFavorite(channelInfo);
        return;
      } else if (e.keyCode === 10073) {
        e.preventDefault();
        if (contentType === 'tv') toggleChannelList();
        return;
      }

      if (showChannelList) {
        tvChannelListRef.current?.handleKeyDown(e);
        return;
      }

      if (showEpisodeList) {
        episodeOverlayRef.current?.handleKeyDown(e);
        return;
      }

      const focusable = getVisibleFocusableElements();
      const isMenuOpen = navRef.current.isSettingsOpen;

      let currentIndex = navRef.current.index;
      currentIndex = Math.max(0, Math.min(currentIndex, focusable.length - 1));
      const focusedElement = focusable[currentIndex];

      if ([37, 38, 39, 40, 13].includes(e.keyCode)) {
        e.stopPropagation();
        if (wereControlsHidden) {
          e.preventDefault();
          showControlsAndCursor();

          if (contentType !== 'tv') {
            if (e.keyCode === 37) handleSkipButtonClick(-10, true);
            if (e.keyCode === 39) handleSkipButtonClick(10, true);
          }
          return;
        }

        showControlsAndCursor();

        if (isMenuOpen) {
          switch (e.keyCode) {
            case 38: // Up
              e.preventDefault();
              setFocusSync(currentIndex > 0 ? currentIndex - 1 : focusable.length - 1);
              break;
            case 40: // Down
              e.preventDefault();
              setFocusSync(currentIndex < focusable.length - 1 ? currentIndex + 1 : 0);
              break;
            case 37: {
              // Left -> go back to parent submenu or close
              e.preventDefault();
              const backBtn = settingsMenuRef.current?.querySelector<HTMLElement>(
                '[data-control="settings-back"]'
              );
              if (backBtn) {
                backBtn.click();
              } else {
                setIsSettingsMenuOpen(false);
                setFocusSync(0);
              }
              break;
            }
            case 39: // Right -> enter submenu / activate item
            case 13: // Enter
              e.preventDefault();
              if (focusedElement) {
                focusedElement.click();
              }
              break;
          }
          return;
        }

        if (contentType === 'tv') {
          switch (e.keyCode) {
            case 37:
              e.preventDefault();
              if (currentIndex > 0) {
                setFocusSync(currentIndex - 1);
              } else {
                setFocusSync(focusable.length - 1);
              }
              break;
            case 39:
              e.preventDefault();
              if (currentIndex < focusable.length - 1) {
                setFocusSync(currentIndex + 1);
              } else {
                setFocusSync(0);
              }
              break;
            case 38:
              e.preventDefault();
              setFocusSync(0);
              break;
            case 40:
              e.preventDefault();
              setControlsVisible(false);
              break;
            case 13:
              e.preventDefault();
              if (focusedElement) {
                const control = focusedElement.getAttribute('data-control');
                if (control === 'seekbar' || control === 'play-pause') {
                  remote.togglePaused();
                } else if (control === 'fullscreen') {
                  remote.toggleFullscreen();
                } else if (control === 'settings-menu') {
                  if (navRef.current.isSettingsOpen) {
                    setIsSettingsMenuOpen(false);
                  } else {
                    focusedElement.click();
                    setIsSettingsMenuOpen(true);
                    setFocusSync(0);
                  }
                } else {
                  focusedElement.click();
                }
              } else {
                remote.togglePaused();
              }
              break;
          }
        } else {
          const isTizen = isTizenDevice();
          switch (e.keyCode) {
            case 37:
              e.preventDefault();
              if (
                !isTizen ||
                focusedElement?.getAttribute('data-control') === 'seekbar' ||
                seekOverlay !== null
              ) {
                handleSkipButtonClick(-10, true);
              } else if (currentIndex > 1) {
                setFocusSync(currentIndex - 1);
              }
              break;
            case 39:
              e.preventDefault();
              if (
                !isTizen ||
                focusedElement?.getAttribute('data-control') === 'seekbar' ||
                seekOverlay !== null
              ) {
                handleSkipButtonClick(10, true);
              } else if (currentIndex < focusable.length - 1) {
                setFocusSync(currentIndex + 1);
              }
              break;
            case 38:
              e.preventDefault();
              if (!isTizen) {
                const videoEl = playerContainerRef.current?.querySelector('video');
                if (videoEl) {
                  remote.changeVolume(Math.min(1, (videoEl.volume ?? 1) + 0.1));
                }
              } else {
                setFocusSync(0); // Pressing UP on TV navigates to the Seekbar (index 0)
              }
              break;
            case 40:
              e.preventDefault();
              if (!isTizen) {
                const videoEl = playerContainerRef.current?.querySelector('video');
                if (videoEl) {
                  remote.changeVolume(Math.max(0, (videoEl.volume ?? 1) - 0.1));
                }
              } else if (focusedElement?.getAttribute('data-control') === 'seekbar') {
                const playIdx = focusable.findIndex(
                  (el) => el.getAttribute('data-control') === 'play-pause'
                );
                setFocusSync(playIdx !== -1 ? playIdx : 1);
              } else {
                setControlsVisible(false);
              }
              break;
            case 13:
              e.preventDefault();
              if (focusedElement) {
                const control = focusedElement.getAttribute('data-control');
                if (control === 'seekbar' || control === 'play-pause') {
                  remote.togglePaused();
                } else if (control === 'fullscreen') {
                  remote.toggleFullscreen();
                } else if (control === 'settings-menu') {
                  if (navRef.current.isSettingsOpen) {
                    setIsSettingsMenuOpen(false);
                  } else {
                    focusedElement.click();
                    setIsSettingsMenuOpen(true);
                    setFocusSync(0);
                  }
                } else {
                  focusedElement.click();
                }
              } else {
                remote.togglePaused();
              }
              break;
          }
        }
        return;
      }

      // Standard desktop keyboard shortcuts (when no modal/menu is blocking)
      if (!isMenuOpen && !isReportModalOpen && !streamError && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const lowerKey = e.key.toLowerCase();
        if (e.code === 'Space' || e.keyCode === 32 || lowerKey === 'k') {
          e.preventDefault();
          e.stopPropagation();
          remote.togglePaused();
          showControlsAndCursor();
          return;
        }
        if (lowerKey === 'f') {
          e.preventDefault();
          e.stopPropagation();
          remote.toggleFullscreen();
          return;
        }
        if (lowerKey === 'm') {
          e.preventDefault();
          e.stopPropagation();
          remote.toggleMuted();
          showControlsAndCursor();
          return;
        }
        if (contentType !== 'tv') {
          if (lowerKey === 'j') {
            e.preventDefault();
            e.stopPropagation();
            handleSkipButtonClick(-10, true);
            return;
          }
          if (lowerKey === 'l') {
            e.preventDefault();
            e.stopPropagation();
            handleSkipButtonClick(10, true);
            return;
          }
          if (/^[0-9]$/.test(e.key)) {
            const videoEl = playerContainerRef.current?.querySelector('video');
            if (videoEl && videoEl.duration > 0 && Number.isFinite(videoEl.duration)) {
              e.preventDefault();
              e.stopPropagation();
              const digit = Number(e.key);
              remote.seek((digit / 10) * videoEl.duration);
              showControlsAndCursor();
              return;
            }
          }
        }
      }

      switch (e.keyCode) {
        case 33: // PageUp
        case 427:
        case 10232:
          e.preventDefault();
          e.stopPropagation();
          if (contentType === 'tv') onPrevChannel?.();
          else playPrevEpisode?.();
          break;
        case 34: // PageDown
        case 428:
        case 10233:
          e.preventDefault();
          e.stopPropagation();
          if (contentType === 'tv') onNextChannel?.();
          else playNextEpisode?.();
          break;
        case 415:
        case 19:
        case 10252:
          e.preventDefault();
          e.stopPropagation();
          remote.togglePaused();
          break;
        case 412:
          e.preventDefault();
          e.stopPropagation();
          if (contentType === 'tv') {
            onPrevChannel?.();
          } else {
            handleSkipButtonClick(-30);
          }
          break;
        case 417:
          e.preventDefault();
          e.stopPropagation();
          if (contentType === 'tv') {
            onNextChannel?.();
          } else {
            handleSkipButtonClick(30);
          }
          break;
        case 0:
        case 27: // Escape
        case 10009: // Tizen Return
        case 8: // Backspace
          e.preventDefault();
          e.stopPropagation();

          if (isReportModalOpen) {
            setIsReportModalOpen(false);
            return;
          }
          if (streamError) {
            dismissStreamError();
            return;
          }
          if (showNextEpisodeButton) {
            setShowNextEpisodeButton(false);
            return;
          }
          if (showEpisodeList) {
            setShowEpisodeList(false);
            setFocusSync(0);
            return;
          }
          if (showChannelList) {
            toggleChannelList();
            return;
          }
          if (isMenuOpen) {
            setIsSettingsMenuOpen(false);
            setFocusSync(0);
            return;
          }
          if (navRef.current.isControlsVisible) {
            setControlsVisible(false);
            return;
          }
          if (document.fullscreenElement) {
            remote.toggleFullscreen();
            return;
          }

          if (backPressTimeout) {
            clearTimeout(backPressTimeout);
            backPressTimeout = null;
            setShowExitToast(false);
            onBack();
          } else {
            setShowExitToast(true);
            backPressTimeout = setTimeout(() => {
              backPressTimeout = null;
              setShowExitToast(false);
            }, 2000);
          }
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => {
      if (backPressTimeout) clearTimeout(backPressTimeout);
      document.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [
    showChannelList,
    showEpisodeList,
    setShowEpisodeList,
    contentType,
    remote,
    handleSkipButtonClick,
    onPrevChannel,
    onNextChannel,
    channelInfo,
    toggleFavorite,
    onBack,
    toggleChannelList,
    setIsSettingsMenuOpen,
    showControlsAndCursor,
    setFocusSync,
    playNextEpisode,
    playPrevEpisode,
    settingsMenuRef,
    setControlsVisible,
    showNextEpisodeButton,
    setShowNextEpisodeButton,
    isReportModalOpen,
    setIsReportModalOpen,
    dismissStreamError,
    streamError,
    seekOverlay,
  ]);

  return { getVisibleFocusableElements, showExitToast };
}
