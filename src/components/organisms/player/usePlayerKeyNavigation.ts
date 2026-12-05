import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import type { TvChannelListRef } from '@/components/organisms/TvChannelList';
import type { EpisodeOverlayRef } from '@/components/organisms/EpisodeOverlay';
import type { SeekOverlayData, MediaItem } from '@/types';
import { isTVDevice } from '@/utils/helpers';

const SPEED_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2];

interface UsePlayerKeyNavigationProps {
  playerRef: React.RefObject<HTMLVideoElement | null>;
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
  togglePlay: () => void;
  toggleMute: () => void;
  changeVolume: (volume: number) => void;
  seekTo: (time: number) => void;
  toggleFullscreen: () => void;
  toggleCaptions: () => void;
  playbackRate: number;
  setPlaybackRate: (rate: number) => void;
  setIsSettingsMenuOpen: (open: boolean) => void;
  setControlsVisible: (visible: boolean) => void;
  playPrevEpisode?: () => void;
  playNextEpisode?: () => void;
  isReportModalOpen: boolean;
  setIsReportModalOpen: (open: boolean) => void;
  isShortcutsHelpOpen: boolean;
  setIsShortcutsHelpOpen: React.Dispatch<React.SetStateAction<boolean>>;
  dismissStreamError: () => void;
  showNextEpisodeButton: boolean;
  setShowNextEpisodeButton: (show: boolean) => void;
  setShowEpisodeList: (show: boolean) => void;
  onBack: () => void;
  seekOverlay: SeekOverlayData | null;
  isKeyboardModeRef?: React.MutableRefObject<boolean>;
}

export function usePlayerKeyNavigation({
  playerRef,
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
  togglePlay,
  toggleMute,
  changeVolume,
  seekTo,
  toggleFullscreen,
  toggleCaptions,
  playbackRate,
  setPlaybackRate,
  setIsSettingsMenuOpen,
  setControlsVisible,
  playPrevEpisode,
  playNextEpisode,
  isReportModalOpen,
  setIsReportModalOpen,
  isShortcutsHelpOpen,
  setIsShortcutsHelpOpen,
  dismissStreamError,
  showNextEpisodeButton,
  setShowNextEpisodeButton,
  setShowEpisodeList,
  onBack,
  seekOverlay,
  isKeyboardModeRef,
}: UsePlayerKeyNavigationProps) {
  const [showExitToast, setShowExitToast] = useState(false);

  const getVisibleFocusableElements = useCallback((): HTMLElement[] => {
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

      if (el.closest('.more-options-menu')) return true;
      if (navRef.current.isSettingsOpen) {
        return el.closest('.settings-menu-container') !== null;
      }
      return true;
    });
  }, [playerContainerRef, settingsMenuRef, navRef, streamError]);

  useEffect(() => {
    let backPressTimeout: ReturnType<typeof setTimeout> | null = null;
    const isTV = isTVDevice();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.isTrusted && e.keyCode === 0) return;

      const activeEl = document.activeElement as HTMLElement | null;
      const isInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.isContentEditable);
      if (isInput && e.key !== 'Escape' && e.keyCode !== 27 && e.keyCode !== 10009) {
        return;
      }

      if (isKeyboardModeRef) {
        isKeyboardModeRef.current = true;
      }
      const wereControlsHidden = !navRef.current.isControlsVisible;

      // Hardware Volume Keys (TV remotes & multimedia keyboards)
      if (
        e.key === 'AudioVolumeUp' ||
        e.key === 'VolumeUp' ||
        e.keyCode === 175 ||
        e.keyCode === 447
      ) {
        e.preventDefault();
        e.stopPropagation();
        const curVol = playerRef.current?.volume ?? 1;
        changeVolume(Math.min(1, curVol + 0.1));
        return;
      }
      if (
        e.key === 'AudioVolumeDown' ||
        e.key === 'VolumeDown' ||
        e.keyCode === 174 ||
        e.keyCode === 448
      ) {
        e.preventDefault();
        e.stopPropagation();
        const curVol = playerRef.current?.volume ?? 1;
        changeVolume(Math.max(0, curVol - 0.1));
        return;
      }
      if (
        e.key === 'AudioVolumeMute' ||
        e.key === 'VolumeMute' ||
        e.keyCode === 173 ||
        e.keyCode === 449
      ) {
        e.preventDefault();
        e.stopPropagation();
        toggleMute();
        return;
      }

      // Tizen hardware color / channel list keys
      if (e.keyCode === 405 && contentType === 'tv' && channelInfo) {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(channelInfo);
        return;
      }
      if (e.keyCode === 10073) {
        e.preventDefault();
        e.stopPropagation();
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

      // Arrow & Enter keys
      if ([37, 38, 39, 40, 13].includes(e.keyCode)) {
        e.stopPropagation();

        // Settings Menu D-Pad
        if (isMenuOpen) {
          showControlsAndCursor();
          switch (e.keyCode) {
            case 38:
              e.preventDefault();
              setFocusSync(currentIndex > 0 ? currentIndex - 1 : focusable.length - 1);
              break;
            case 40:
              e.preventDefault();
              setFocusSync(currentIndex < focusable.length - 1 ? currentIndex + 1 : 0);
              break;
            case 37: {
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
            case 39:
            case 13:
              e.preventDefault();
              focusedElement?.click();
              break;
          }
          return;
        }

        // Desktop: Left/Right seek, Up/Down volume, Enter toggles play/focused button
        if (!isTV && contentType !== 'tv') {
          if (e.keyCode === 37) {
            e.preventDefault();
            handleSkipButtonClick(-10, true);
            return;
          }
          if (e.keyCode === 39) {
            e.preventDefault();
            handleSkipButtonClick(10, true);
            return;
          }
          if (e.keyCode === 38) {
            e.preventDefault();
            const curVol = playerRef.current?.volume ?? 1;
            changeVolume(Math.min(1, curVol + 0.1));
            showControlsAndCursor();
            return;
          }
          if (e.keyCode === 40) {
            e.preventDefault();
            const curVol = playerRef.current?.volume ?? 1;
            changeVolume(Math.max(0, curVol - 0.1));
            showControlsAndCursor();
            return;
          }
          if (e.keyCode === 13) {
            e.preventDefault();
            if (wereControlsHidden) {
              togglePlay();
              showControlsAndCursor();
            } else if (focusedElement) {
              const control = focusedElement.getAttribute('data-control');
              if (control === 'seekbar' || control === 'play-pause') {
                togglePlay();
              } else {
                focusedElement.click();
              }
            } else {
              togglePlay();
            }
            return;
          }
        }

        // Tizen TV / Live TV D-Pad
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

        if (contentType === 'tv') {
          switch (e.keyCode) {
            case 37:
              e.preventDefault();
              setFocusSync(currentIndex > 0 ? currentIndex - 1 : focusable.length - 1);
              break;
            case 39:
              e.preventDefault();
              setFocusSync(currentIndex < focusable.length - 1 ? currentIndex + 1 : 0);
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
                  togglePlay();
                } else if (control === 'fullscreen') {
                  toggleFullscreen();
                } else if (control === 'settings-menu') {
                  focusedElement.click();
                  setFocusSync(0);
                } else {
                  focusedElement.click();
                }
              } else {
                togglePlay();
              }
              break;
          }
        } else {
          // Tizen VOD D-Pad
          switch (e.keyCode) {
            case 37:
              e.preventDefault();
              if (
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
              setFocusSync(0);
              break;
            case 40:
              e.preventDefault();
              if (focusedElement?.getAttribute('data-control') === 'seekbar') {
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
                  togglePlay();
                } else if (control === 'fullscreen') {
                  toggleFullscreen();
                } else if (control === 'settings-menu') {
                  focusedElement.click();
                  setFocusSync(0);
                } else {
                  focusedElement.click();
                }
              } else {
                togglePlay();
              }
              break;
          }
        }
        return;
      }

      // Desktop Keyboard Shortcuts
      if (
        !isMenuOpen &&
        !isReportModalOpen &&
        !streamError &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        const lowerKey = e.key.toLowerCase();
        if (e.code === 'Space' || e.keyCode === 32 || lowerKey === 'k') {
          e.preventDefault();
          e.stopPropagation();
          togglePlay();
          showControlsAndCursor();
          return;
        }
        if (lowerKey === 'f') {
          e.preventDefault();
          e.stopPropagation();
          toggleFullscreen();
          return;
        }
        if (lowerKey === 'm') {
          e.preventDefault();
          e.stopPropagation();
          toggleMute();
          showControlsAndCursor();
          return;
        }
        if (lowerKey === 'c') {
          e.preventDefault();
          e.stopPropagation();
          toggleCaptions();
          return;
        }
        if (e.key === '?') {
          e.preventDefault();
          e.stopPropagation();
          setIsShortcutsHelpOpen((prev) => !prev);
          return;
        }
        if (e.key === '>' || e.key === '<') {
          e.preventDefault();
          e.stopPropagation();
          const idx = SPEED_STEPS.indexOf(playbackRate);
          const curIdx = idx === -1 ? 2 : idx;
          const nextIdx =
            e.key === '>'
              ? Math.min(SPEED_STEPS.length - 1, curIdx + 1)
              : Math.max(0, curIdx - 1);
          const nextRate = SPEED_STEPS[nextIdx];
          setPlaybackRate(nextRate);
          toast.info(`Speed: ${nextRate}x`, { autoClose: 1000 });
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
            const videoEl = playerRef.current;
            if (
              videoEl &&
              videoEl.duration > 0 &&
              Number.isFinite(videoEl.duration)
            ) {
              e.preventDefault();
              e.stopPropagation();
              seekTo((Number(e.key) / 10) * videoEl.duration);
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
          togglePlay();
          break;
        case 412:
          e.preventDefault();
          e.stopPropagation();
          if (contentType === 'tv') onPrevChannel?.();
          else handleSkipButtonClick(-30);
          break;
        case 417:
          e.preventDefault();
          e.stopPropagation();
          if (contentType === 'tv') onNextChannel?.();
          else handleSkipButtonClick(30);
          break;
        case 0:
        case 27: // Escape
        case 10009: // Tizen Return
        case 8: // Backspace
          e.preventDefault();
          e.stopPropagation();

          if (isShortcutsHelpOpen) {
            setIsShortcutsHelpOpen(false);
            return;
          }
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
            toggleFullscreen();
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
    playerRef,
    settingsMenuRef,
    navRef,
    showChannelList,
    showEpisodeList,
    tvChannelListRef,
    episodeOverlayRef,
    setShowEpisodeList,
    contentType,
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
    setControlsVisible,
    showNextEpisodeButton,
    setShowNextEpisodeButton,
    isReportModalOpen,
    setIsReportModalOpen,
    isShortcutsHelpOpen,
    setIsShortcutsHelpOpen,
    dismissStreamError,
    streamError,
    seekOverlay,
    isKeyboardModeRef,
    getVisibleFocusableElements,
    togglePlay,
    toggleMute,
    changeVolume,
    seekTo,
    toggleFullscreen,
    toggleCaptions,
    playbackRate,
    setPlaybackRate,
  ]);

  return { getVisibleFocusableElements, showExitToast };
}
