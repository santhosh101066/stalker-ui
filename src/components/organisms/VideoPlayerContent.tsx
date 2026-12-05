/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import TvChannelList, {
  type TvChannelListRef,
} from '@/components/organisms/TvChannelList';
import EpisodeOverlay, {
  type EpisodeOverlayRef,
} from '@/components/organisms/EpisodeOverlay';
import { ErrorReportModal } from '@/components/molecules/ErrorReportModal';
import { KeyboardShortcutsModal } from '@/components/molecules/KeyboardShortcutsModal';
import { AlertCircle, RotateCcw, X } from 'lucide-react';
import { ToastContainer } from 'react-toastify';
import '@/components/organisms/VideoPlayerContent.css';

import { BufferingOverlay } from '@/components/molecules/BufferingOverlay';
import { SeekOverlay } from '@/components/molecules/SeekOverlay';
import { VolumeOverlay } from '@/components/molecules/VolumeOverlay';
import { SubtitleOverlay } from '@/components/molecules/SubtitleOverlay';
import { CenterControlsOverlay } from '@/components/molecules/CenterControlsOverlay';
import { TopBar } from '@/components/organisms/TopBar';
import { TVControls } from '@/components/organisms/TVControls';
import { VODControls } from '@/components/organisms/VODControls';
import { useVideoContext } from '@/context/video';

import { usePlayerKeyNavigation } from './player/usePlayerKeyNavigation';
import { usePlayerGestures } from './player/usePlayerGestures';

const VideoPlayerContent: React.FC = () => {
  const {
    playerRef,
    playerContainerRef,
    settingsMenuRef,

    controlsVisible,
    cursorVisible,
    useProxy,
    focusedIndex,
    showChannelList,
    showEpisodeList,
    showNextEpisodeButton,
    setShowNextEpisodeButton,
    seekOverlay,
    volumeOverlay,
    fitMode,
    isSettingsMenuOpen,
    activeSettingsMenu,

    streamUrl,
    rawStreamUrl,
    mediaId,
    contentType,
    itemId,
    item,
    seriesItem,
    channels,
    episodes,
    previewChannelInfo,
    channelInfo,
    channelGroups,
    retryCount,
    isRecovering,
    isTizen,
    streamError,

    togglePlay,
    toggleMute,
    changeVolume,
    seekTo,
    toggleFullscreen,
    toggleCaptions,
    playbackRate,
    setPlaybackRate,

    toggleFavorite,
    handleMouseMove,
    toggleChannelList,
    setControlsVisible,
    setCursorVisible,
    setIsTooltipVisible,
    setFocusedIndex,
    setShowChannelList,
    setShowEpisodeList,
    showControlsAndCursor,
    handleSkipButtonClick,
    onPrevChannel,
    onNextChannel,
    onChannelSelect,
    onEpisodeSelect,
    playNextEpisode,
    playPrevEpisode,
    onBack,
    dismissStreamError,
    retryPlayback,
    setIsSettingsMenuOpen,
    subtitles,
    selectedCaptionTrack,
    favorites,
    recentChannels,
  } = useVideoContext();

  const tvChannelListRef = useRef<TvChannelListRef>(null);
  const episodeOverlayRef = useRef<EpisodeOverlayRef>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isShortcutsHelpOpen, setIsShortcutsHelpOpen] = useState(false);
  const isKeyboardModeRef = useRef(false);
  const speedBannerRef = useRef<HTMLDivElement>(null);

  const [captionSize, setCaptionSize] = useState<string>(
    () => localStorage.getItem('stalker_caption_size') || 'normal'
  );
  const [captionColor, setCaptionColor] = useState<string>(
    () => localStorage.getItem('stalker_caption_color') || '#ffffff'
  );
  const [captionBg, setCaptionBg] = useState<string>(
    () => localStorage.getItem('stalker_caption_bg') || 'rgba(0, 0, 0, 0.75)'
  );

  useEffect(() => {
    const handleStyleChange = () => {
      setCaptionSize(localStorage.getItem('stalker_caption_size') || 'normal');
      setCaptionColor(
        localStorage.getItem('stalker_caption_color') || '#ffffff'
      );
      setCaptionBg(
        localStorage.getItem('stalker_caption_bg') || 'rgba(0, 0, 0, 0.75)'
      );
    };
    window.addEventListener('stalker_caption_style_changed', handleStyleChange);
    return () => {
      window.removeEventListener(
        'stalker_caption_style_changed',
        handleStyleChange
      );
    };
  }, []);

  const captionSizePx = useMemo(() => {
    if (!captionSize) return '16px';
    if (/^\d+(px)?$/.test(captionSize)) {
      const num = parseInt(captionSize, 10);
      return `${Math.min(Math.max(num, 8), 48)}px`;
    }
    switch (captionSize) {
      case 'small':
        return '13px';
      case 'large':
        return '22px';
      case 'extra-large':
        return '28px';
      case 'normal':
      default:
        return '16px';
    }
  }, [captionSize]);

  // Synchronous Navigation Ref
  const navRef = useRef({
    index: focusedIndex ?? 0,
    isSettingsOpen: isSettingsMenuOpen,
    isControlsVisible: controlsVisible,
    isEpisodeListOpen: showEpisodeList,
  });

  useEffect(() => {
    navRef.current.isSettingsOpen = isSettingsMenuOpen;
  }, [isSettingsMenuOpen]);

  useEffect(() => {
    navRef.current.isControlsVisible = controlsVisible;
    if (!controlsVisible && isSettingsMenuOpen) {
      setIsSettingsMenuOpen(false);
    }
  }, [controlsVisible, isSettingsMenuOpen, setIsSettingsMenuOpen]);

  useEffect(() => {
    navRef.current.isEpisodeListOpen = showEpisodeList;
  }, [showEpisodeList]);

  const setFocusSync = useCallback(
    (idx: number) => {
      navRef.current.index = idx;
      setFocusedIndex(idx);
    },
    [setFocusedIndex]
  );

  const { getVisibleFocusableElements, showExitToast } = usePlayerKeyNavigation(
    {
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
    }
  );

  const {
    handleTouchStart,
    handleTouchEnd,
    handlePointerDown,
    handlePointerUp,
    lastTouchTime,
  } = usePlayerGestures({
    playerRef,
    playerContainerRef,
    controlsVisible,
    setControlsVisible,
    handleSkipButtonClick,
    toggleFullscreen,
    speedBannerRef,
  });

  // Handle Focus CSS Classes
  useEffect(() => {
    if (showChannelList || showEpisodeList) return;
    const focusable = getVisibleFocusableElements();
    if (focusable.length === 0) return;

    const newIndex =
      focusedIndex === null ? 0 : Math.min(focusedIndex, focusable.length - 1);
    if (focusedIndex !== newIndex) setFocusedIndex(newIndex);

    focusable.forEach((el, index) => {
      if (index === newIndex) {
        if (isKeyboardModeRef.current) {
          el.classList.add('focused');
        } else {
          el.classList.remove('focused');
        }
        el.focus();
      } else {
        el.classList.remove('focused');
      }
    });
  }, [
    focusedIndex,
    isSettingsMenuOpen,
    activeSettingsMenu,
    showChannelList,
    showEpisodeList,
    getVisibleFocusableElements,
    setFocusedIndex,
    controlsVisible,
    seekOverlay,
    volumeOverlay,
  ]);

  // Default focus when controls transition to visible
  useEffect(() => {
    if (
      controlsVisible &&
      !isSettingsMenuOpen &&
      !showChannelList &&
      !showEpisodeList
    ) {
      const timer = setTimeout(() => {
        if (
          navRef.current.index !== null &&
          navRef.current.index !== undefined &&
          navRef.current.index >= 0
        ) {
          const focusable = getVisibleFocusableElements();
          if (focusable[navRef.current.index]) return;
        }

        const focusable = getVisibleFocusableElements();
        const defaultIndex = focusable.findIndex(
          (el) => el.getAttribute('data-control') === 'play-pause'
        );
        if (defaultIndex !== -1) {
          setFocusSync(defaultIndex);
        } else if (focusable.length > 0) {
          setFocusSync(0);
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [
    controlsVisible,
    isSettingsMenuOpen,
    showChannelList,
    showEpisodeList,
    getVisibleFocusableElements,
    setFocusSync,
    contentType,
  ]);

  return (
    <div
      className="h-[100dvh] w-full bg-black"
      tabIndex={-1}
      style={
        {
          '--video-fit-mode': fitMode,
          '--caption-size': captionSizePx,
          '--caption-color': captionColor,
          '--caption-bg': captionBg,
        } as React.CSSProperties
      }
    >
      <div
        ref={playerContainerRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          setIsTooltipVisible(false);
          setControlsVisible(false);
          setCursorVisible(false);
        }}
        className={`stalker-player-container group relative h-full w-full overflow-hidden bg-black ${!cursorVisible && !controlsVisible ? 'cursor-none' : ''}`}
      >
        {/* Native HTML5 <video> element */}
        <video
          ref={playerRef}
          className="h-full w-full bg-black"
          style={{ objectFit: fitMode }}
          crossOrigin={useProxy ? 'anonymous' : undefined}
          playsInline
          autoPlay
          {...({
            'x-webkit-airplay': 'allow',
            airplay: 'allow',
          } as any)}
        >
          {item?.subtitles?.map((sub: any, index: number) => {
            const trackId = `item-${index}-${sub.langCode || sub.language || 'sub'}`;
            return (
              <track
                key={`item-sub-${item?.id || itemId || mediaId || ''}-${rawStreamUrl || ''}-${sub.url}-${index}`}
                id={trackId}
                src={sub.url}
                kind="subtitles"
                label={sub.language}
                srcLang={sub.langCode}
                default={selectedCaptionTrack === trackId}
              />
            );
          })}
          {subtitles?.map((sub: any, index: number) => {
            const trackId = String(sub.id || `dyn-${index}`);
            return (
              <track
                key={`dynamic-sub-${item?.id || itemId || mediaId || ''}-${rawStreamUrl || ''}-${sub.id}-${sub.src}-${index}`}
                id={trackId}
                src={sub.src}
                kind="subtitles"
                label={sub.label}
                srcLang={sub.srclang}
                default={selectedCaptionTrack === trackId}
              />
            );
          })}
        </video>

        {/* Transparent Gesture & Click-to-Toggle Overlay */}
        <div
          className="absolute inset-0 z-10 touch-none"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onClick={() => {
            if (isTizen) return;
            setControlsVisible(!controlsVisible);
            setCursorVisible(true);
          }}
          onDoubleClick={() => {
            const isTouch = Date.now() - lastTouchTime.current < 500;
            if (isTizen || isTouch) return;
            toggleFullscreen();
          }}
        />

        {/* Custom Positioned Subtitle Overlay */}
        <SubtitleOverlay />

        {/* Volume HUD Overlay (renders even when controls are hidden) */}
        <VolumeOverlay volumeOverlay={volumeOverlay} />
        {/* Controls Overlay */}
        <div
          className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-300 ${controlsVisible ? 'opacity-100' : 'opacity-0'} ${seekOverlay?.isLeftRight ? 'seek-bar-only' : ''}`}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <TopBar
            onBack={onBack}
            onReport={() => setIsReportModalOpen(true)}
          />

          {contentType === 'tv' ? (
            <TVControls />
          ) : (
            <>
              <SeekOverlay seekOverlay={seekOverlay} />
              <CenterControlsOverlay
                onSeek={handleSkipButtonClick}
                controlsVisible={controlsVisible}
                seekOverlay={seekOverlay}
              />
              <VODControls />
            </>
          )}
        </div>

        {/* TV Channel List Overlay */}
        {showChannelList &&
          contentType === 'tv' &&
          channels &&
          onChannelSelect && (
            <div
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
            >
              <TvChannelList
                ref={tvChannelListRef}
                channels={channels}
                channelGroups={channelGroups || []}
                onChannelSelect={(ch) => {
                  onChannelSelect(ch);
                  setShowChannelList(false);
                }}
                onBack={() => setShowChannelList(false)}
                currentItemId={itemId}
                isOverlay={true}
                favorites={favorites}
                recentChannels={recentChannels}
              />
            </div>
          )}

        {/* Episode List Overlay */}
        {showEpisodeList && episodes && onEpisodeSelect && (
          <div
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            <EpisodeOverlay
              ref={episodeOverlayRef}
              episodes={episodes}
              onEpisodeSelect={(ep) => {
                onEpisodeSelect(ep);
                setShowEpisodeList(false);
              }}
              onBack={() => setShowEpisodeList(false)}
              currentItem={item}
              currentItemId={
                item?._episodeCardId || item?.cw_episode_card_id || itemId
              }
              seriesTitle={seriesItem?.name || seriesItem?.title}
              seasonId={item?.season_number || item?.season_id}
            />
          </div>
        )}

        {/* Recovering Overlay */}
        {isRecovering && (
          <div className="absolute inset-0 z-50 flex h-full w-full flex-col items-center justify-center bg-gray-950/90 text-white">
            <div className="relative mb-8 h-20 w-20">
              <div className="absolute inset-0 animate-ping rounded-full bg-blue-500/20" />
              <div className="absolute inset-2 animate-pulse rounded-full bg-blue-500/30 blur-md" />
              <div className="absolute inset-0 animate-spin rounded-full border-4 border-white/5 border-r-indigo-500 border-t-blue-500" />
              <div className="absolute inset-0 m-auto h-2 w-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
            </div>
            <div className="flex flex-col items-center space-y-2 text-center">
              <div className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-2xl font-bold tracking-wider text-transparent">
                Connecting...
              </div>
              <div className="text-sm font-medium tracking-wide transition-colors duration-300">
                {retryCount > 0 ? (
                  <span className="text-amber-400/90">
                    Retrying connection ({retryCount})...
                  </span>
                ) : (
                  <span className="text-gray-400">
                    Establishing secure stream
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Stream Error Modal */}
        {streamError && contentType !== 'tv' && (
          <div
            data-error-modal="true"
            className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/90"
          >
            <div className="w-[90%] max-w-md space-y-5 rounded-2xl border border-red-900/50 bg-zinc-900/95 p-6 text-center shadow-2xl shadow-black/90">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 text-red-500 ring-1 ring-red-500/20">
                <AlertCircle className="h-8 w-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold tracking-wide text-white">
                  Stream Playback Error
                </h3>
                <p className="px-2 text-xs font-medium leading-relaxed text-zinc-300">
                  {streamError}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 sm:flex sm:flex-wrap sm:justify-center">
                <button
                  type="button"
                  data-focusable="true"
                  data-control="error-retry"
                  onClick={retryPlayback}
                  className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 focus:ring-2 focus:ring-blue-400 active:scale-95"
                >
                  <RotateCcw size={14} />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  data-focusable="true"
                  data-control="error-dismiss"
                  onClick={dismissStreamError}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-zinc-800/80 px-4 py-2.5 text-xs font-semibold text-zinc-300 transition-all hover:bg-zinc-700 hover:text-white focus:ring-2 focus:ring-white/20 active:scale-95"
                >
                  <X size={14} />
                  <span>Dismiss</span>
                </button>
                <button
                  type="button"
                  data-focusable="true"
                  data-control="error-report"
                  onClick={() => setIsReportModalOpen(true)}
                  className="col-span-2 flex items-center justify-center gap-2 rounded-xl bg-red-600/90 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-red-600/30 transition-all hover:bg-red-500 focus:ring-2 focus:ring-red-400 active:scale-95 sm:col-span-1"
                >
                  <AlertCircle size={14} />
                  <span>Report Issue</span>
                </button>
                <button
                  type="button"
                  data-focusable="true"
                  data-control="error-back"
                  onClick={onBack}
                  className="col-span-2 rounded-xl border border-white/10 bg-zinc-800/80 px-4 py-2.5 text-xs font-semibold text-zinc-300 transition-all hover:bg-zinc-700 hover:text-white focus:ring-2 focus:ring-white/20 active:scale-95 sm:col-span-1"
                >
                  Go Back
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Channel Preview Toast */}
        {previewChannelInfo && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
            <div className="rounded-lg bg-black bg-opacity-75 p-6 shadow-xl">
              <h2 className="text-center text-5xl font-bold text-white">
                {previewChannelInfo.number}
              </h2>
              <h3 className="mt-2 text-center text-2xl text-gray-200">
                {previewChannelInfo.name}
              </h3>
            </div>
          </div>
        )}

        {/* Next Episode Floating Button */}
        {showNextEpisodeButton && (
          <div className="pointer-events-auto absolute bottom-24 right-8 z-[90] flex items-center gap-3">
            <button
              type="button"
              data-focusable="true"
              data-control="next-episode"
              onClick={(e) => {
                e.stopPropagation();
                setShowNextEpisodeButton(false);
                playNextEpisode?.();
              }}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-black/80 px-5 py-3 font-semibold text-white shadow-lg outline-none transition-all duration-200 hover:bg-white/20 focus:border-blue-400 focus:bg-blue-600 focus:ring-2 focus:ring-blue-500 active:scale-95"
            >
              <span>Next Episode</span>
              <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24">
                <path
                  d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"
                  stroke="currentColor"
                  strokeWidth="1"
                />
              </svg>
            </button>
          </div>
        )}

        {/* 2x Speed Banner */}
        <div
          ref={speedBannerRef}
          style={{ display: 'none' }}
          className="pointer-events-none absolute left-1/2 top-10 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-full border border-yellow-500/30 bg-black/80 px-4 py-2 shadow-lg"
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-yellow-500" />
          <span className="text-xs font-bold uppercase tracking-wider text-yellow-500">
            2x Speed Active
          </span>
        </div>

        <BufferingOverlay />

        {showExitToast && (
          <div className="pointer-events-none absolute bottom-20 left-1/2 z-[9999] -translate-x-1/2 rounded-full border border-gray-700 bg-black/95 px-6 py-3 text-white shadow-2xl transition-all duration-300">
            <span className="text-sm font-medium tracking-wide">
              Press BACK again to exit
            </span>
          </div>
        )}

        <ToastContainer
          position="bottom-center"
          autoClose={3000}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          theme="dark"
          style={{ zIndex: 9999 }}
        />

        <KeyboardShortcutsModal
          isOpen={isShortcutsHelpOpen}
          onClose={() => setIsShortcutsHelpOpen(false)}
          contentType={contentType}
        />

        <ErrorReportModal
          isOpen={isReportModalOpen}
          onClose={() => setIsReportModalOpen(false)}
          defaultError={streamError}
          mediaInfo={{
            title:
              contentType === 'tv'
                ? channelInfo?.name || previewChannelInfo?.name
                : contentType === 'series'
                  ? `${seriesItem?.name || item?.name || ''} - ${item?.title || ''}`.trim()
                  : item?.name || item?.title,
            type: contentType,
            id: mediaId || itemId || (item as any)?.id,
            streamUrl: streamUrl || rawStreamUrl || undefined,
            category: (item as any)?.category_name || (item as any)?.genre,
          }}
        />
      </div>
    </div>
  );
};

export default VideoPlayerContent;
