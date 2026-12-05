/* eslint-disable @typescript-eslint/no-unused-expressions */
/* eslint-disable @typescript-eslint/no-explicit-any */
import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from 'react';
import {
  MediaPlayer,
  MediaProvider,
  Captions,
  Track,
  useMediaRemote,
  useCaptionOptions,
  useMediaState,
  isGoogleCastProvider,
  type PlayerSrc,
  type GoogleCastPromptError,
  type MediaProviderAdapter,
} from '@vidstack/react';
import { toast } from 'react-toastify';
import '@vidstack/react/player/styles/base.css';

import TvChannelList, {
  type TvChannelListRef,
} from '@/components/organisms/TvChannelList';
import EpisodeOverlay, {
  type EpisodeOverlayRef,
} from '@/components/organisms/EpisodeOverlay';
import { ErrorReportModal } from '@/components/molecules/ErrorReportModal';
import { AlertCircle, RotateCcw, X } from 'lucide-react';
import { ToastContainer } from 'react-toastify';
import '@/components/organisms/VideoPlayerContent.css';

interface AutoEnableCaptionsProps {
  currentMediaKey?: string;
}

const AutoEnableCaptions = React.memo(({ currentMediaKey }: AutoEnableCaptionsProps) => {
  const captionOptions = useCaptionOptions();
  const textTrack = useMediaState('textTrack');
  const lastSelectedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    // If user has explicitly turned captions off previously, respect that preference
    const userPref = localStorage.getItem('stalker_captions_enabled');
    if (userPref === 'false') {
      return;
    }

    if (!captionOptions || captionOptions.length <= 1) return;

    // Only skip selection if we have already auto-selected for this exact episode/media key
    if (textTrack && lastSelectedKeyRef.current === currentMediaKey) {
      return;
    }

    // Find English or first non-off track
    const preferredOption =
      captionOptions.find(
        (opt) =>
          opt.value !== 'off' &&
          (opt.label.toLowerCase().includes('eng') ||
            opt.label.toLowerCase().includes('en'))
      ) || captionOptions.find((opt) => opt.value !== 'off');

    if (preferredOption && typeof preferredOption.select === 'function') {
      console.log(
        '[Captions Auto-Enable] Auto-selecting subtitle track:',
        preferredOption.label,
        'for media:',
        currentMediaKey
      );
      preferredOption.select();
      lastSelectedKeyRef.current = currentMediaKey || null;
    }
  }, [captionOptions, textTrack, currentMediaKey]);

  return null;
});

AutoEnableCaptions.displayName = 'AutoEnableCaptions';

import { BufferingOverlay } from '@/components/molecules/BufferingOverlay';
import { SeekOverlay } from '@/components/molecules/SeekOverlay';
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
    reloadTrigger,
    isRecovering,
    isTizen,
    streamError,

    toggleFavorite,
    onProviderChange,
    handleCanPlay,
    handleTimeUpdate,
    handleError,
    handleEnded,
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
    favorites,
    recentChannels,
    handlePause,
  } = useVideoContext();

  const remote = useMediaRemote(playerRef);
  const tvChannelListRef = useRef<TvChannelListRef>(null);
  const episodeOverlayRef = useRef<EpisodeOverlayRef>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const isKeyboardModeRef = useRef(false);
  const speedBannerRef = useRef<HTMLDivElement>(null);
  const [captionSize, setCaptionSize] = useState<string>(() => localStorage.getItem('stalker_caption_size') || 'normal');
  const [captionColor, setCaptionColor] = useState<string>(() => localStorage.getItem('stalker_caption_color') || '#ffffff');
  const [captionBg, setCaptionBg] = useState<string>(() => localStorage.getItem('stalker_caption_bg') || 'rgba(0, 0, 0, 0.75)');

  useEffect(() => {
    const handleStyleChange = () => {
      setCaptionSize(localStorage.getItem('stalker_caption_size') || 'normal');
      setCaptionColor(localStorage.getItem('stalker_caption_color') || '#ffffff');
      setCaptionBg(localStorage.getItem('stalker_caption_bg') || 'rgba(0, 0, 0, 0.75)');
    };
    window.addEventListener('stalker_caption_style_changed', handleStyleChange);
    return () => {
      window.removeEventListener('stalker_caption_style_changed', handleStyleChange);
    };
  }, []);

  const captionSizePx = useMemo(() => {
    if (!captionSize) return '13px';
    if (/^\d+(px)?$/.test(captionSize)) {
      const num = parseInt(captionSize, 10);
      return `${Math.min(Math.max(num, 8), 48)}px`;
    }
    switch (captionSize) {
      case 'small':
        return '11px';
      case 'large':
        return '18px';
      case 'extra-large':
        return '24px';
      case 'normal':
      default:
        return '13px';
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

  const { getVisibleFocusableElements, showExitToast } = usePlayerKeyNavigation({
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
  });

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
    remote,
    speedBannerRef,
  });

  // TV Browser unexpected pause / stall recovery listener
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const handlePause = () => {
      if (player.state?.waiting || player.waiting) {
        console.log(
          '[TV Recovery] Player paused while buffering, forcing play...'
        );
        setTimeout(() => {
          player.play().catch((err: any) => {
            console.error('[TV Recovery] Forced play failed:', err);
          });
        }, 1000);
      }
    };

    const handleStalled = () => {
      console.log(
        '[TV Recovery] Stalled event detected, attempting play nudge...'
      );
      if (player.paused) {
        player.play().catch(() => {});
      }
    };

    player.addEventListener('pause', handlePause);
    player.addEventListener('stalled', handleStalled);

    return () => {
      player.removeEventListener('pause', handlePause);
      player.removeEventListener('stalled', handleStalled);
    };
  }, [reloadTrigger, useProxy, playerRef]);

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
        // Only set default focus if not already focused on an element
        if (navRef.current.index !== null && navRef.current.index !== undefined && navRef.current.index >= 0) {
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

  const [isCasting, setIsCasting] = useState(false);

  const videoSrc = useMemo<PlayerSrc>(() => {
    // If currently casting to Chromecast, always use proxied streamUrl
    const activeUrl = isCasting
      ? streamUrl || rawStreamUrl || ''
      : (useProxy ? streamUrl || rawStreamUrl : rawStreamUrl || streamUrl) || '';
    if (!activeUrl) return '';
    const isM3u8 =
      (rawStreamUrl && rawStreamUrl.toLowerCase().includes('m3u8')) ||
      activeUrl.toLowerCase().includes('m3u8') ||
      isCasting;
    return {
      src: activeUrl,
      type: isM3u8 ? 'application/x-mpegurl' : 'video/mp4',
    } as PlayerSrc;
  }, [isCasting, useProxy, streamUrl, rawStreamUrl]);

  const handleGoogleCastPromptError = useCallback((error: GoogleCastPromptError) => {
    console.warn('[VideoPlayer] Google Cast prompt error:', error.code, error.message);
    switch (error.code) {
      case 'CANCEL':
        // User intentionally closed the cast dialog, no toast required
        break;
      case 'CAST_NOT_AVAILABLE':
        toast.info('Google Cast is not available in this browser.');
        break;
      case 'NO_DEVICES_AVAILABLE':
        toast.info('No Google Cast devices found on the local network.');
        break;
      case 'TIMEOUT':
        toast.error('Google Cast connection timed out.');
        break;
      case 'RECEIVER_UNAVAILABLE':
        toast.error('Selected Cast receiver is unavailable.');
        break;
      case 'LOAD_MEDIA_FAILED':
        toast.error('Failed to load media on Google Cast device.');
        break;
      case 'SESSION_ERROR':
      case 'CHANNEL_ERROR':
        toast.error('Google Cast session error occurred.');
        break;
      default:
        if (error.message) {
          toast.error(`Cast error: ${error.message}`);
        }
        break;
    }
  }, []);

  const handleProviderSetup = useCallback((provider: MediaProviderAdapter) => {
    if (isGoogleCastProvider(provider)) {
      console.log('[VideoPlayer] Google Cast provider initialized', provider);
      setIsCasting(true);

      // Ensure that when Cast loads the source on the receiver, it always receives the proxied URL
      const origLoadSource = provider.loadSource.bind(provider);
      provider.loadSource = async (src: any) => {
        const proxiedTargetUrl = streamUrl || src.src;
        console.log('[VideoPlayer] Intercepting Cast loadSource with proxied URL:', proxiedTargetUrl);
        return origLoadSource({
          ...src,
          src: proxiedTargetUrl,
          type: 'application/x-mpegurl',
        });
      };
    }
  }, [streamUrl]);

  const handleProviderChange = useCallback((provider: MediaProviderAdapter | null) => {
    onProviderChange(provider);
    if (!isGoogleCastProvider(provider)) {
      setIsCasting(false);
    }
  }, [onProviderChange]);

  useEffect(() => {
    // When stream/episode changes, immediately clear lingering text tracks from the previous video/episode
    if (playerRef.current?.textTracks) {
      try {
        playerRef.current.textTracks.clear();
      } catch (err) {
        console.warn('[VideoPlayer] Error clearing old textTracks on stream change:', err);
      }
    }
  }, [streamUrl, rawStreamUrl]);

  return (
    <div
      className="h-[100dvh] w-full bg-black"
      data-focusable="true"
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
        className={`group relative h-full w-full overflow-hidden ${!cursorVisible && !controlsVisible ? 'cursor-none' : ''}`}
      >
        <MediaPlayer
          key={`stalker-player-${reloadTrigger}-${useProxy ? 'proxied' : 'direct'}`}
          className="media-provider h-full w-full"
          title={
            item?.title || seriesItem?.title || channelInfo?.name || 'Video'
          }
          src={videoSrc}
          viewType="video"
          streamType={contentType === 'tv' ? 'live' : 'on-demand'}
          googleCast={{
            autoJoinPolicy: 'origin_scoped' as any,
            language: 'en-US',
            receiverApplicationId: 'CC1AD845',
          }}
          crossOrigin
          playsInline
          autoplay
          load="eager"
          ref={playerRef}
          onProviderChange={handleProviderChange}
          onProviderSetup={handleProviderSetup}
          onGoogleCastPromptError={handleGoogleCastPromptError}
          onCanPlay={handleCanPlay}
          onTimeUpdate={handleTimeUpdate}
          onPause={handlePause}
          onError={handleError}
          onEnded={handleEnded}
          onDoubleClick={() => {
            const isTouch = Date.now() - lastTouchTime.current < 500;
            if (isTizen || isTouch) return;
            remote.toggleFullscreen();
          }}
          keyDisabled={true}
        >
          <MediaProvider
            mediaProps={{
              'x-webkit-airplay': 'allow',
              airplay: 'allow',
            } as any}
          >
            {item?.subtitles?.map((sub: any, index: number) => (
              <Track
                key={`item-sub-${item?.id || itemId || mediaId || ''}-${rawStreamUrl || ''}-${sub.url}-${index}`}
                src={sub.url}
                kind="subtitles"
                label={sub.language}
                lang={sub.langCode}
                default={index === 0}
              />
            ))}
            {subtitles?.map((sub: any, index: number) => (
              <Track
                key={`dynamic-sub-${item?.id || itemId || mediaId || ''}-${rawStreamUrl || ''}-${sub.id}-${sub.src}-${index}`}
                src={sub.src}
                kind="subtitles"
                label={sub.label}
                lang={sub.srclang}
                default={index === 0}
              />
            ))}
          </MediaProvider>

          {/* Auto-enable first / English caption track */}
          <AutoEnableCaptions currentMediaKey={`${item?.id || itemId || mediaId || ''}-${rawStreamUrl || ''}`} />

          {/* Transparent Gesture Overlay to intercept touches and hold on Vidstack media provider */}
          <div
            className="absolute inset-0 z-10 touch-none"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          />

          <Captions
            className={`media-captions pointer-events-none absolute left-0 right-0 z-10 select-none break-words text-center transition-[bottom] duration-300 ease-in-out ${
              controlsVisible
                ? 'bottom-32 md:bottom-40'
                : 'bottom-10 md:bottom-12'
            }`}
          />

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
                  onChannelSelect={(item) => {
                    onChannelSelect(item);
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

          {showEpisodeList && episodes && onEpisodeSelect && (
            <div
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
            >
              <EpisodeOverlay
                ref={episodeOverlayRef}
                episodes={episodes}
                onEpisodeSelect={(item) => {
                  onEpisodeSelect(item);
                  setShowEpisodeList(false);
                }}
                onBack={() => setShowEpisodeList(false)}
                currentItem={item}
                currentItemId={
                  item?._episodeCardId || item?.cw_episode_card_id || itemId
                }
              />
            </div>
          )}

          {isRecovering && (
            <div className="absolute z-50 flex h-full w-full flex-col items-center justify-center bg-gray-950/90 text-white backdrop-blur-md">
              <div className="relative mb-8 h-20 w-20">
                <div className="absolute inset-0 animate-ping rounded-full bg-blue-500/20"></div>
                <div className="absolute inset-2 animate-pulse rounded-full bg-blue-500/30 blur-md"></div>
                <div className="absolute inset-0 animate-spin rounded-full border-4 border-white/5 border-r-indigo-500 border-t-blue-500"></div>
                <div className="absolute inset-0 m-auto h-2 w-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]"></div>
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

          {streamError && contentType !== 'tv' && (
            <div
              data-error-modal="true"
              className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md"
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
                    data-focusable="true"
                    data-control="error-retry"
                    onClick={retryPlayback}
                    className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 focus:ring-2 focus:ring-blue-400 active:scale-95"
                  >
                    <RotateCcw size={14} />
                    <span>Retry</span>
                  </button>
                  <button
                    data-focusable="true"
                    data-control="error-dismiss"
                    onClick={dismissStreamError}
                    className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-zinc-800/80 px-4 py-2.5 text-xs font-semibold text-zinc-300 transition-all hover:bg-zinc-700 hover:text-white focus:ring-2 focus:ring-white/20 active:scale-95"
                  >
                    <X size={14} />
                    <span>Dismiss</span>
                  </button>
                  <button
                    data-focusable="true"
                    data-control="error-report"
                    onClick={() => setIsReportModalOpen(true)}
                    className="col-span-2 flex items-center justify-center gap-2 rounded-xl bg-red-600/90 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-red-600/30 transition-all hover:bg-red-500 focus:ring-2 focus:ring-red-400 active:scale-95 sm:col-span-1"
                  >
                    <AlertCircle size={14} />
                    <span>Report Issue</span>
                  </button>
                  <button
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
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-black/80 px-5 py-3 font-semibold text-white shadow-lg outline-none backdrop-blur-md transition-all duration-200 hover:bg-white/20 focus:border-blue-400 focus:bg-blue-600 focus:ring-2 focus:ring-blue-500 active:scale-95"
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

          <div
            ref={speedBannerRef}
            style={{ display: 'none' }}
            className="pointer-events-none absolute left-1/2 top-10 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-full border border-yellow-500/30 bg-black/80 px-4 py-2 shadow-lg backdrop-blur-sm"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-yellow-500"></span>
            <span className="text-xs font-bold uppercase tracking-wider text-yellow-500">
              2x Speed Active
            </span>
          </div>

          <BufferingOverlay />

          {showExitToast && (
            <div className="pointer-events-none absolute bottom-20 left-1/2 z-[9999] -translate-x-1/2 rounded-full border border-gray-700 bg-black/95 px-6 py-3 text-white shadow-2xl backdrop-blur-md transition-all duration-300">
              <span className="text-sm font-medium tracking-wide">
                Press BACK again to exit
              </span>
            </div>
          )}

          {/* Toast container inside MediaPlayer so toast alerts are displayed in native fullscreen */}
          <div className="pointer-events-none absolute inset-0 z-[9999] overflow-hidden">
            <ToastContainer
              position="bottom-right"
              autoClose={3000}
              hideProgressBar={false}
              newestOnTop={false}
              closeOnClick
              rtl={false}
              pauseOnFocusLoss
              draggable
              pauseOnHover
              theme="dark"
              toastClassName={(context) =>
                'pointer-events-auto relative flex p-1 min-h-[60px] rounded-2xl justify-between overflow-hidden cursor-pointer bg-[#0b0f19]/95 border border-slate-800 shadow-[0_8px_30px_rgb(0,0,0,0.5)] backdrop-blur-md text-gray-200 mb-3 ' +
                (context?.type === 'success'
                  ? 'border-l-4 border-l-emerald-500'
                  : context?.type === 'error'
                    ? 'border-l-4 border-l-red-500'
                    : 'border-l-4 border-l-[#3b82f6]')
              }
              bodyClassName={() =>
                'text-sm font-medium p-3 flex items-start text-gray-300'
              }
            />
          </div>
        </MediaPlayer>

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
