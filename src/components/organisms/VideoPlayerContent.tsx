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
import { OnlineSubtitleModal } from '@/components/molecules/OnlineSubtitleModal';
import {
  AlertCircle,
  Cast,
  List,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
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

const formatCastTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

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

    isCasting,
    castCurrentTime = 0,
    castDuration = 0,
    castPaused = false,
    castMuted = false,
    castVolume = 1,
    castSubtitleTracks = [],
    castActiveTrackId = null,
    castDisplayTitle,
    castSubtitleText,
    castSeriesTitle,
    hasNextEpisode = false,
    hasPrevEpisode = false,
    subtitleOffset = 0,
    adjustSubtitleOffset,
    setSubtitleOffset,
    isOnlineSubModalOpen = false,
    setIsOnlineSubModalOpen,
    addAndSelectOnlineSubtitle,
    toggleCastPlayPause,
    seekCastTo,
    setCastVolumeLevel,
    selectCastSubtitleTrack,
    stopGoogleCast,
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
        {/* Do NOT render <video> container or local overlays while casting */}
        {!isCasting && (
          <>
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
          </>
        )}

        {/* Active Chromecast Controller Overlay */}
        {isCasting && (
          <div
            data-cast-controller="true"
            className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/95 p-4 sm:p-6"
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-zinc-900 p-5 text-white shadow-2xl shadow-black/90 sm:p-6">
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                    <Cast className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                        Casting to Chromecast
                      </span>
                    </div>
                    <h2 className="truncate text-base font-bold text-white sm:text-lg">
                      {castDisplayTitle ||
                        (contentType === 'tv'
                          ? channelInfo?.name || item?.name || 'Live TV'
                          : seriesItem?.name || item?.name || item?.title || 'Now Playing')}
                    </h2>
                    {contentType === 'series' && castSubtitleText && (
                      <p className="truncate text-xs text-zinc-400">
                        {castSubtitleText}
                      </p>
                    )}
                    {contentType === 'tv' && channelInfo?.number && (
                      <p className="text-xs text-zinc-400">
                        Channel {channelInfo.number}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onBack}
                  className="shrink-0 rounded-lg border border-white/10 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-white"
                >
                  Back
                </button>
              </div>

              {/* Seek / Progress (VOD & Series) */}
              {contentType !== 'tv' ? (
                <div className="mt-6 space-y-2">
                  <input
                    type="range"
                    aria-label="Cast playback position"
                    min={0}
                    max={Math.max(castDuration, 1)}
                    step={1}
                    value={Math.min(
                      castCurrentTime,
                      Math.max(castDuration, 1)
                    )}
                    onChange={(e) => seekCastTo?.(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-zinc-700 accent-emerald-400"
                  />
                  <div className="flex items-center justify-between text-xs tabular-nums text-zinc-400">
                    <span>{formatCastTime(castCurrentTime)}</span>
                    <span>
                      {castDuration > 0
                        ? formatCastTime(castDuration)
                        : '--:--'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-5 flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400">
                  <span className="h-2 w-2 rounded-full bg-red-500" />
                  <span>LIVE Broadcast</span>
                </div>
              )}

              {/* Transport Controls */}
              <div className="mt-5 flex items-center justify-center gap-3 sm:gap-4">
                {contentType === 'series' && episodes && episodes.length > 0 && (
                  <button
                    type="button"
                    aria-label="Previous episode"
                    disabled={!hasPrevEpisode}
                    onClick={() => playPrevEpisode?.()}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-zinc-800 text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <SkipBack className="h-4 w-4" />
                  </button>
                )}

                {contentType !== 'tv' && (
                  <button
                    type="button"
                    aria-label="Rewind 10 seconds"
                    onClick={() =>
                      seekCastTo?.(Math.max(0, castCurrentTime - 10))
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-zinc-800 text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white active:scale-95"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}

                <button
                  type="button"
                  aria-label={castPaused ? 'Play on Chromecast' : 'Pause on Chromecast'}
                  onClick={() => toggleCastPlayPause?.()}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/25 transition-colors hover:bg-emerald-400 active:scale-95"
                >
                  {castPaused ? (
                    <Play className="ml-0.5 h-6 w-6 fill-current" />
                  ) : (
                    <Pause className="h-6 w-6 fill-current" />
                  )}
                </button>

                {contentType !== 'tv' && (
                  <button
                    type="button"
                    aria-label="Forward 10 seconds"
                    onClick={() =>
                      seekCastTo?.(
                        castDuration > 0
                          ? Math.min(castDuration, castCurrentTime + 10)
                          : castCurrentTime + 10
                      )
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-zinc-800 text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white active:scale-95"
                  >
                    <RotateCw className="h-4 w-4" />
                  </button>
                )}

                {contentType === 'series' && episodes && episodes.length > 0 && (
                  <button
                    type="button"
                    aria-label="Next episode"
                    disabled={!hasNextEpisode}
                    onClick={() => playNextEpisode?.()}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-zinc-800 text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Episode Quick Actions */}
              {contentType === 'series' && episodes && episodes.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEpisodeList(true)}
                    className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white"
                  >
                    <List className="h-3.5 w-3.5" />
                    <span>Episodes ({episodes.length})</span>
                  </button>
                  {hasNextEpisode && (
                    <button
                      type="button"
                      onClick={() => playNextEpisode?.()}
                      className="flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/40 transition-colors hover:bg-emerald-500/30"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>Next Episode</span>
                    </button>
                  )}
                </div>
              )}

              {/* Volume & Mute */}
              <div className="mt-6 flex items-center gap-3 rounded-xl border border-white/5 bg-zinc-950/60 px-3.5 py-2.5">
                <button
                  type="button"
                  aria-label={castMuted ? 'Unmute Chromecast' : 'Mute Chromecast'}
                  onClick={() => setCastVolumeLevel?.(castVolume, !castMuted)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
                >
                  {castMuted || castVolume <= 0 ? (
                    <VolumeX className="h-4 w-4 text-red-400" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="range"
                  aria-label="Cast volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={castMuted ? 0 : castVolume}
                  onChange={(e) => {
                    const nextVol = Number(e.target.value);
                    setCastVolumeLevel?.(nextVol, nextVol === 0);
                  }}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-zinc-700 accent-emerald-400"
                />
                <span className="w-9 shrink-0 text-right text-xs tabular-nums text-zinc-400">
                  {castMuted ? '0%' : `${Math.round(castVolume * 100)}%`}
                </span>
              </div>

              {/* Subtitle Tracks + Online Search + Offset */}
              <div className="mt-4 space-y-2.5 rounded-xl border border-white/5 bg-zinc-950/60 px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-300">
                  <div className="flex items-center gap-2">
                    <Subtitles className="h-4 w-4 text-zinc-400" />
                    <span>Subtitles</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsOnlineSubModalOpen?.(true)}
                    className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30 transition-colors hover:bg-emerald-500/25"
                  >
                    Search Online
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg bg-zinc-900/90 px-2.5 py-1.5 text-xs">
                  <span className="text-zinc-400">Sync Offset</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Decrease Cast subtitle offset by 0.5 seconds"
                      onClick={() => adjustSubtitleOffset?.(-0.5)}
                      className="rounded bg-zinc-800 px-2 py-0.5 font-semibold text-white hover:bg-zinc-700"
                    >
                      -0.5s
                    </button>
                    <button
                      type="button"
                      aria-label="Reset Cast subtitle offset"
                      onClick={() => setSubtitleOffset?.(0)}
                      className="min-w-[44px] text-center tabular-nums text-emerald-300 hover:underline"
                    >
                      {subtitleOffset > 0 ? `+${subtitleOffset.toFixed(1)}s` : `${subtitleOffset.toFixed(1)}s`}
                    </button>
                    <button
                      type="button"
                      aria-label="Increase Cast subtitle offset by 0.5 seconds"
                      onClick={() => adjustSubtitleOffset?.(0.5)}
                      className="rounded bg-zinc-800 px-2 py-0.5 font-semibold text-white hover:bg-zinc-700"
                    >
                      +0.5s
                    </button>
                  </div>
                </div>

                {castSubtitleTracks.length === 0 ? (
                  <p className="text-[11px] text-zinc-500">
                    No receiver tracks active — use Search Online to load SubDL subtitles.
                  </p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => selectCastSubtitleTrack?.(null)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        castActiveTrackId === null
                          ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                          : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white'
                      }`}
                    >
                      Off
                    </button>
                    {castSubtitleTracks.map((track) => (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => selectCastSubtitleTrack?.(track.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                          castActiveTrackId === track.id
                            ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                            : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white'
                        }`}
                      >
                        {track.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Stop Casting */}
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => stopGoogleCast?.()}
                  className="flex items-center gap-2 rounded-xl bg-red-600/90 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-red-600/25 transition-colors hover:bg-red-500 active:scale-95"
                >
                  <Cast className="h-4 w-4" />
                  <span>Stop Casting</span>
                </button>
              </div>
            </div>
          </div>
        )}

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

        <KeyboardShortcutsModal
          isOpen={isShortcutsHelpOpen}
          onClose={() => setIsShortcutsHelpOpen(false)}
          contentType={contentType}
        />

        <OnlineSubtitleModal
          isOpen={isOnlineSubModalOpen}
          onClose={() => setIsOnlineSubModalOpen?.(false)}
          defaultTitle={
            contentType === 'series'
              ? castSeriesTitle || seriesItem?.name || seriesItem?.title || item?.name || ''
              : item?.name || item?.title || ''
          }
          contentType={contentType}
          defaultSeason={item?.season_number}
          defaultEpisode={item?.series_number ?? item?.episode_number}
          onSelectSubtitle={(sub) => addAndSelectOnlineSubtitle?.(sub)}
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
