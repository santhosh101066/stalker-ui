/* eslint-disable @typescript-eslint/no-explicit-any */
import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import { formatTime, isTizenDevice } from '@/utils/helpers';
import { isHLSProvider, useMediaRemote, type MediaProviderAdapter } from '@vidstack/react';
import { toast } from 'react-toastify';
import { URL_PATHS, BASE_URL } from '@/services/api';
import type { VideoFitMode, SeekOverlayData } from '@/types';
import {
  VideoContext,
  type VideoContextType,
} from '@/context/video/VideoContextTypes';
import {
  saveUserProgress,
  getUserProgress,
  getMedia,
  getSeries,
} from '@/services/services';
import { useAuth } from '@/context/AuthContext';
import { useVideoStore } from '@/stores/useVideoStore';

interface VideoProviderProps {
  children: ReactNode;
  streamUrl?: string | null;
  rawStreamUrl?: string | null;
  itemId?: string | null;
  seasonId?: string | null;
  categoryId?: string | null;
  contentType: 'movie' | 'series' | 'tv';
  mediaId?: string | null;
  item?: any;
  seriesItem?: any;
  channelInfo?: any;
  previewChannelInfo?: any;
  epgData?: any;
  channels?: any[];
  episodes?: any[];
  channelGroups?: any[];
  onEnsureEpg?: () => void;
  onNextChannel?: () => void;
  onPrevChannel?: () => void;
  onChannelSelect?: (item: any) => void;
  onEpisodeSelect?: (item: any) => void;
  onLoadMoreEpisodes?: () => Promise<void>;
  favorites: string[];
  recentChannels?: string[];
  toggleFavorite: (channel: any) => void;
  initialPlaybackState?: any;
  onEnded?: () => void;
  onBack: () => void;
  receivers?: any[];
  isReceiver?: boolean;
  castTo?: (deviceId: string, media: any, state: any) => void;
  refreshReceivers?: () => void;
}

export const VideoProvider: React.FC<VideoProviderProps> = ({
  children,
  streamUrl,
  rawStreamUrl,
  contentType,
  mediaId,
  item,
  seriesItem,
  itemId,
  seasonId,
  categoryId,
  channelInfo,
  previewChannelInfo,
  epgData,
  channels,
  episodes: incomingEpisodes,
  channelGroups,
  onEnsureEpg,
  onNextChannel,
  onPrevChannel,
  onChannelSelect,
  onEpisodeSelect,
  onLoadMoreEpisodes,
  favorites,
  recentChannels,
  toggleFavorite,
  initialPlaybackState,
  onBack,
  receivers,
  isReceiver,
  castTo,
  refreshReceivers,
}) => {
  const { user, updatePreferences } = useAuth();
  const isTizen = isTizenDevice();

  const handleBackWithProgress = useCallback(() => {
    saveProgressRef.current?.();
    onBack();
  }, [onBack]);

  const [localEpisodes, setLocalEpisodes] = useState<any[]>([]);

  useEffect(() => {
    // If episodes were already fetched and passed by parent page, do not make redundant network calls
    if (incomingEpisodes && incomingEpisodes.length > 0) {
      setLocalEpisodes([]);
      return;
    }

    if (
      (contentType === 'series' || contentType === 'movie') &&
      mediaId &&
      seasonId
    ) {
      const fetchEpisodes = contentType === 'movie' ? getMedia : getSeries;
      fetchEpisodes({
        movieId: mediaId,
        seasonId: seasonId,
        page: 1,
        pageAtaTime: 1,
      })
        .then((res) => {
          if (res && res.data) {
            setLocalEpisodes(res.data);
          }
        })
        .catch((err) => {
          console.error('Failed to fetch episodes in VideoProvider:', err);
        });
    } else {
      setLocalEpisodes([]);
    }
  }, [contentType, mediaId, seasonId, incomingEpisodes]);

  const episodes = useMemo(() => {
    return (
      (localEpisodes && localEpisodes.length > 0
        ? localEpisodes
        : incomingEpisodes) || []
    );
  }, [localEpisodes, incomingEpisodes]);

  const handleEpisodeSelect = useCallback(
    (epItem: any) => {
      if (!onEpisodeSelect) return;
      const enriched = {
        ...epItem,
        series_id: mediaId || epItem.series_id,
        season_id: seasonId || epItem.season_id,
        is_episode: 1,
      };
      onEpisodeSelect(enriched);
    },
    [onEpisodeSelect, mediaId, seasonId]
  );

  // --- Refs ---
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any | null>(null);
  const remote = useMediaRemote(playerRef);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cursorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekRunTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekCommitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekRunStart = useRef<number | null>(null);
  const seekRunOffset = useRef<number>(0);
  const seekRunDirection = useRef<number>(0);
  const hasRestoredProgress = useRef(false);
  const hasUserSeekedRef = useRef(false);
  const isRetrying = useRef(false);
  const seekFadeOutTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasCompletedPlayback = useRef(false);
  const hasTriggeredNextEpisode = useRef(false);

  // --- App & UI States ---
  const [controlsVisible, setControlsVisible] = useState(true);
  const [cursorVisible, setCursorVisible] = useState(true);
  const [copied, setCopied] = useState(false);
  const [useProxy, setUseProxy] = useState(!isTizenDevice());
  const [retryCount, setRetryCount] = useState(0);
  const [reloadTrigger, setReloadTrigger] = useState(0);
  const [isRecovering, setIsRecovering] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [pendingNextIndex, setPendingNextIndex] = useState<number | null>(null);
  const [isTooltipVisible, setIsTooltipVisible] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [showChannelList, setShowChannelList] = useState(false);
  const [showEpisodeList, setShowEpisodeList] = useState(false);
  const [showNextEpisodeButton, setShowNextEpisodeButton] = useState(false);
  const [seekOverlay, setSeekOverlay] = useState<SeekOverlayData | null>(null);
  const [subtitles, setSubtitles] = useState<any[]>([]);

  const [fitMode, setFitMode] = useState<VideoFitMode>(
    (user?.preferences?.videoFitMode as VideoFitMode) || 'contain'
  );

  useEffect(() => {
    if (user?.preferences?.videoFitMode) {
      setFitMode(user.preferences.videoFitMode as VideoFitMode);
    }
  }, [user]);

  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const [activeSettingsMenu, setActiveSettingsMenu] = useState<
    | 'main'
    | 'quality'
    | 'audio'
    | 'subtitles'
    | 'subtitles_style'
    | 'subtitles_size'
    | 'subtitles_color'
    | 'subtitles_bg'
    | 'cast'
  >('main');

  // --- Live TV States ---
  const [currentProgram, setCurrentProgram] = useState<any | null>(null);
  const [nextProgram, setNextProgram] = useState<any | null>(null);
  const [programProgress, setProgramProgress] = useState(0);
  const [liveTime, setLiveTime] = useState('');

  const isFavorite = channelInfo ? favorites.includes(channelInfo.id) : false;
  // Always true now since we use Vidstack's native menus which auto-populate
  const showSettingsButton = true;

  // --- Live Time Update ---
  useEffect(() => {
    if (contentType !== 'tv') return;
    const updateLiveTime = () => {
      const now = new Date();
      setLiveTime(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
    };
    updateLiveTime();
    const interval = setInterval(updateLiveTime, 1000);
    return () => clearInterval(interval);
  }, [contentType]);

  useEffect(() => {
    if (fitMode && user) {
      if (user.preferences?.videoFitMode !== fitMode) {
        updatePreferences({ videoFitMode: fitMode });
      }
    }
  }, [fitMode, user, updatePreferences]);

  useEffect(() => {
    setIsRecovering(false);
    isRetrying.current = false;
    setRetryCount(0);
    hasRestoredProgress.current = false;
    hasUserSeekedRef.current = false;
    hasCompletedPlayback.current = false;
    hasTriggeredNextEpisode.current = false;
    if (seekCommitTimerRef.current) {
      clearTimeout(seekCommitTimerRef.current);
      seekCommitTimerRef.current = null;
    }
  }, [streamUrl, rawStreamUrl]);

  useEffect(() => {
    if (!streamUrl || contentType === 'tv') {
      setSubtitles([]);
      return;
    }

    const isProgressive = [
      '.mp4',
      '.mkv',
      '.avi',
      '.mov',
      '.flv',
      '.wmv',
      '.m4v',
      '.3gp',
      '.mpg',
      '.mpeg',
    ].some((ext) => rawStreamUrl?.toLowerCase().split('?')[0].endsWith(ext));

    setSubtitles([]);

    if (!isProgressive) {
      return;
    }

    let isCancelled = false;
    const fetchSubtitles = async () => {
      try {
        const b64url = btoa(rawStreamUrl!);
        const response = await fetch(`${BASE_URL}/media/info?url=${b64url}`);
        if (!response.ok || isCancelled) return;
        const data = await response.json();
        if (isCancelled) return;
        if (data.subtitles && Array.isArray(data.subtitles)) {
          const mapped = data.subtitles.map((sub: any, idx: number) => {
            const hostPart = BASE_URL.replace('/api', '');
            return {
              src: `${hostPart}/api/media/subtitle?url=${b64url}&track=${sub.index}`,
              label: sub.title || sub.language || `Track ${idx + 1}`,
              srclang: sub.language || 'und',
              id: sub.index,
            };
          });
          setSubtitles(mapped);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('Failed to fetch subtitles:', err);
        }
      }
    };

    fetchSubtitles();

    return () => {
      isCancelled = true;
    };
  }, [streamUrl, rawStreamUrl, contentType]);

  // --- Controls & Cursor Visibility ---
  const showControlsAndCursor = useCallback(() => {
    setControlsVisible(true);
    setCursorVisible(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    if (cursorTimeoutRef.current) clearTimeout(cursorTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(
      () => setControlsVisible(false),
      5000
    );
    cursorTimeoutRef.current = setTimeout(() => setCursorVisible(false), 5000);
  }, []);

  useEffect(() => {
    showControlsAndCursor();
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      if (cursorTimeoutRef.current) clearTimeout(cursorTimeoutRef.current);
    };
  }, [showControlsAndCursor]);

  // --- Actions ---
  const handleSkipButtonClick = useCallback(
    (seconds: number, isLeftRight: boolean = false) => {
      const player = playerRef.current;
      if (!player || !seconds) return;

      const direction = seconds > 0 ? 1 : -1;
      const videoEl = (player as any)?.el?.querySelector('video') as HTMLVideoElement | null;

      const currentDuration =
        player.state?.duration || player.duration || videoEl?.duration || 0;
      const currentTime =
        player.state?.currentTime || player.currentTime || videoEl?.currentTime || 0;
      const maxBound =
        currentDuration > 0 && Number.isFinite(currentDuration)
          ? currentDuration
          : Number.POSITIVE_INFINITY;

      if (seekRunTimer.current) clearTimeout(seekRunTimer.current);
      if (seekCommitTimerRef.current) clearTimeout(seekCommitTimerRef.current);
      if (seekFadeOutTimer.current) clearTimeout(seekFadeOutTimer.current);

      const isSameRun =
        seekRunStart.current !== null && seekRunDirection.current === direction;

      if (!isSameRun) {
        seekRunStart.current = currentTime;
        seekRunOffset.current = seconds;
        seekRunDirection.current = direction;
      } else {
        seekRunOffset.current += seconds;
      }

      const absOffset = Math.abs(seekRunOffset.current);
      const targetTime = Math.max(
        0,
        Math.min(maxBound, (seekRunStart.current ?? currentTime) + seekRunOffset.current)
      );

      hasUserSeekedRef.current = true;

      setSeekOverlay({
        visible: true,
        text: `${direction > 0 ? '+' : '-'}${absOffset}s`,
        time: formatTime(targetTime),
        isLeftRight,
        offset: absOffset,
        direction,
      });

      showControlsAndCursor();

      const commitSeek = () => {
        try {
          remote.seek(targetTime);
        } catch {
          player.currentTime = targetTime;
        }
        if (videoEl && Math.abs(videoEl.currentTime - targetTime) > 1) {
          try {
            videoEl.currentTime = targetTime;
          } catch {
            // ignore if provider manages currentTime exclusively
          }
        }
      };

      // Commit immediately on button click or first tap; debounce rapid consecutive taps
      if (!isLeftRight || !isSameRun) {
        commitSeek();
      } else {
        seekCommitTimerRef.current = setTimeout(() => {
          commitSeek();
          seekCommitTimerRef.current = null;
        }, 150);
      }

      seekRunTimer.current = setTimeout(() => {
        seekRunStart.current = null;
        seekRunOffset.current = 0;
        seekRunDirection.current = 0;
        seekFadeOutTimer.current = setTimeout(() => {
          setSeekOverlay(null);
          seekFadeOutTimer.current = null;
        }, 300);
      }, 1500);
    },
    [remote, showControlsAndCursor]
  );

  const cycleFitMode = useCallback(() => {
    const FIT_MODES: VideoFitMode[] = ['contain', 'cover', 'fill'];
    setFitMode(
      (curr) => FIT_MODES[(FIT_MODES.indexOf(curr) + 1) % FIT_MODES.length]
    );
  }, []);

  const toggleSettingsMenu = useCallback(() => {
    setIsSettingsMenuOpen((prev) => !prev);
    if (!isSettingsMenuOpen) setActiveSettingsMenu('main');
  }, [isSettingsMenuOpen]);

  const handleCopyLink = useCallback(async () => {
    if (rawStreamUrl) {
      try {
        await navigator.clipboard.writeText(rawStreamUrl);
      } catch {
        const tempInput = document.createElement('textarea');
        tempInput.value = rawStreamUrl;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [rawStreamUrl]);

  const handleCast = useCallback(
    (deviceId: string) => {
      if (!item && !previewChannelInfo && !channelInfo) return;
      const baseUrl = URL_PATHS.HOST || window.location.origin;
      const formatUrl = (url?: string | null) =>
        url?.startsWith('http')
          ? url
          : url
            ? `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`
            : undefined;

      if (castTo) {
        castTo(
          deviceId,
          {
            media: item || previewChannelInfo || channelInfo,
            streamUrl: formatUrl(streamUrl),
            rawStreamUrl: formatUrl(rawStreamUrl),
            contentType,
          },
          {
            currentTime: playerRef.current?.currentTime || 0,
            volume: playerRef.current?.volume || 1,
            muted: playerRef.current?.muted || false,
          }
        );
      }
      toast.success('Casting started...');
      setIsSettingsMenuOpen(false);
    },
    [
      item,
      previewChannelInfo,
      channelInfo,
      streamUrl,
      rawStreamUrl,
      castTo,
      contentType,
    ]
  );

  const toggleChannelList = useCallback(() => {
    showControlsAndCursor();
    if (controlsVisible) setShowChannelList(true);
  }, [controlsVisible, showControlsAndCursor]);

  const onProviderChange = useCallback(
    (provider: MediaProviderAdapter | null) => {
      if (provider && isHLSProvider(provider)) {
        console.log('[VideoPlayer] HLS provider loaded');
        provider.config = {
          enableSoftwareAES: true,
          // On low-spec Tizen TVs, Web Workers can have high thread contention; keep on browser/desktop
          enableWorker: !isTizen,
          stretchShortVideoTrack: true,
          manifestLoadingTimeOut: 30000, // 30s
          manifestLoadingMaxRetry: 10,
          manifestLoadingRetryDelay: 1000,
          levelLoadingTimeOut: 30000, // 30s
          levelLoadingMaxRetry: 10,
          levelLoadingRetryDelay: 1000,
          fragLoadingTimeOut: 30000, // 30s
          fragLoadingMaxRetry: 10,
          fragLoadingRetryDelay: 1000,
          // Low-latency & Smart TV stream recovery configs:
          backBufferLength: 30, // Preserve previous segments across discontinuities
          maxFragLookUpTolerance: 0.3, // Aligns variable segment durations smoothly
          maxBufferLength: isTizen ? 20 : 30, // Conserve memory on TV
          maxMaxBufferLength: isTizen ? 40 : 60,
          maxBufferHole: 2.0, // Allow up to 2.0s buffer holes across broadcast discontinuities without stalling
          highBufferWatchdogPeriod: 1, // More proactive watchdog on TV
          nudgeOffset: 0.3, // Larger jump offset over bad PTS packets
          nudgeMaxRetry: 15,
          liveSyncDurationCount: 3,
          liveMaxLatencyDurationCount: 10,
          liveDurationInfinity: true, // Treat live streams with Infinity duration like native players to prevent timeline duration resets
          lowLatencyMode: false, // Turn off ultra-low-latency to prevent micro-stalls on broadcast HLS
          // Live TV append configuration
          appendErrorMaxRetry: 5,
        };

        // Listen for hls.js instances and attach error listeners
        (provider as any).onInstanceChange?.((hlsInstance: any) => {
          if (!hlsInstance) return;
          console.log(
            '[VideoPlayer] HLS instance changed, binding error listener'
          );
          hlsInstance.on('hlsError', (_event: any, data: any) => {
            console.log('[VideoPlayer] HLS event error details:', data);

            // Automatic seamless recovery for bufferStalledError, bufferNudgeOnStall, and bufferSeekOverHole
            if (
              data.details === 'bufferStalledError' ||
              data.details === 'bufferNudgeOnStall' ||
              data.details === 'bufferSeekOverHole'
            ) {
              console.warn(`[VideoPlayer] Buffer event ${data.details}, bridging playhead forward...`);
              try {
                const videoEl = (playerRef.current as any)?.el?.querySelector('video') as HTMLVideoElement | null;
                if (videoEl) {
                  // If bufferSeekOverHole provides nextStart or target, seek straight into the next buffer
                  if (data.details === 'bufferSeekOverHole' && data.bufferInfo?.nextStart) {
                    videoEl.currentTime = data.bufferInfo.nextStart + 0.05;
                    videoEl.play().catch(() => {});
                    return;
                  }

                  // If stalled right near the edge of the current buffer chunk
                  const bufLen = data.buffer ?? data.bufferInfo?.len ?? 0;
                  if (bufLen < 0.2) {
                    // Small micro-nudge forward jumps the decoder over the frozen timestamp frame
                    videoEl.currentTime = videoEl.currentTime + 0.35;
                    videoEl.play().catch(() => {});
                    return;
                  }

                  // If stalled at end of buffer or in a gap, nudge playhead across the gap
                  if (videoEl.buffered && videoEl.buffered.length > 0) {
                    const currentTime = videoEl.currentTime;
                    let foundRange = false;
                    for (let i = 0; i < videoEl.buffered.length; i++) {
                      const start = videoEl.buffered.start(i);
                      const end = videoEl.buffered.end(i);
                      if (currentTime >= start - 0.2 && currentTime <= end) {
                        foundRange = true;
                        // Stalled near end of this buffered range, jump into next range
                        if (end - currentTime < 0.3) {
                          if (i + 1 < videoEl.buffered.length) {
                            videoEl.currentTime = videoEl.buffered.start(i + 1) + 0.1;
                          } else {
                            videoEl.currentTime = Math.max(0, end + 0.1);
                          }
                        } else {
                          videoEl.currentTime = currentTime + 0.25;
                        }
                        break;
                      }
                    }
                    if (!foundRange) {
                      // Jump to the start of the next buffered chunk ahead of currentTime
                      let nextChunkStart: number | null = null;
                      for (let i = 0; i < videoEl.buffered.length; i++) {
                        if (videoEl.buffered.start(i) > currentTime) {
                          nextChunkStart = videoEl.buffered.start(i);
                          break;
                        }
                      }
                      if (nextChunkStart !== null) {
                        videoEl.currentTime = nextChunkStart + 0.05;
                      } else {
                        const lastEnd = videoEl.buffered.end(videoEl.buffered.length - 1);
                        videoEl.currentTime = Math.max(0, lastEnd - 0.5);
                      }
                    }
                  } else {
                    videoEl.currentTime += 0.25;
                  }
                  videoEl.play().catch(() => {});
                }
              } catch (recoverErr) {
                console.error('[VideoPlayer] Stall recovery error:', recoverErr);
              }
              return;
            }

            const isNetwork404 =
              data.response?.status === 404 ||
              data.response?.code === 404 ||
              data.details?.includes('404') ||
              data.reason?.includes('404');

            if (isNetwork404) {
              if (contentType === 'tv') {
                console.log(
                  '[VideoPlayer] HLS 404 error detected, setting error state'
                );
                setStreamError('Channel is not available 404 status');
                setIsRecovering(false);
              }
            } else if (data.fatal) {
              switch (data.type) {
                case 'networkError':
                  console.warn('[VideoPlayer] Fatal network error encountered, starting HLS recovery...');
                  hlsInstance.startLoad();
                  break;
                case 'mediaError':
                  console.warn('[VideoPlayer] Fatal media error encountered, recovering media...');
                  hlsInstance.recoverMediaError();
                  break;
                default:
                  console.error('[VideoPlayer] Fatal unrecoverable HLS error');
                  break;
              }
            }
          });
        });
      }
    },
    [contentType, playerRef]
  );

  const handleCanPlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    setIsRecovering(false);
    isRetrying.current = false;

    if (initialPlaybackState) {
      if (initialPlaybackState.volume !== undefined)
        player.volume = initialPlaybackState.volume;
      if (initialPlaybackState.muted !== undefined)
        player.muted = initialPlaybackState.muted;
    }
  }, [initialPlaybackState]);

  // Robust matching helper to identify the current episode index in the season list
  const findCurrentEpisodeIndex = useCallback(
    (epList: any[], activeItem: any, targetItemId: any) => {
      if (!epList || epList.length === 0 || !activeItem) return -1;

      const targetId = targetItemId ? String(targetItemId).replace('ep_', '') : undefined;
      const curId = activeItem.id ? String(activeItem.id).replace('ep_', '') : undefined;
      const curCardId = activeItem._episodeCardId || activeItem.cw_episode_card_id
        ? String(activeItem._episodeCardId || activeItem.cw_episode_card_id).replace('ep_', '')
        : undefined;
      const curPlaybackId = activeItem.playbackFileId ? String(activeItem.playbackFileId) : undefined;

      return epList.findIndex((ep: any) => {
        if (!ep) return false;
        const epId = ep.id !== undefined && ep.id !== null ? String(ep.id).replace('ep_', '') : undefined;
        const epCardId = ep._episodeCardId ? String(ep._episodeCardId).replace('ep_', '') : undefined;
        const epPlaybackId = ep.playbackFileId ? String(ep.playbackFileId) : undefined;

        // 1. Direct ID / Card ID / Playback ID matches
        if (targetId && (epId === targetId || epCardId === targetId || epPlaybackId === targetId)) {
          return true;
        }
        if (epId && (epId === curId || epId === curCardId || epId === curPlaybackId)) return true;
        if (epCardId && (epCardId === curId || epCardId === curCardId || epCardId === curPlaybackId)) return true;
        if (epPlaybackId && (epPlaybackId === curId || epPlaybackId === curCardId || epPlaybackId === curPlaybackId)) return true;

        // 2. Series Episode Number matching (e.g. Episode 3 vs Episode 3)
        if (
          ep.series_number !== undefined &&
          activeItem.series_number !== undefined &&
          Number(ep.series_number) === Number(activeItem.series_number)
        ) {
          return true;
        }

        // 3. Match cmd if both exist
        if (ep.cmd && activeItem.cmd && ep.cmd === activeItem.cmd) {
          return true;
        }

        return false;
      });
    },
    []
  );

  const resolveNextEpisode = useCallback(
    (epList: any[], activeItem: any, targetItemId: any) => {
      if (!epList || epList.length === 0 || !activeItem) return null;
      const curIndex = findCurrentEpisodeIndex(epList, activeItem, targetItemId);
      if (curIndex === -1) return null;

      const getEpNum = (ep: any) => {
        const numVal = ep.series_number ?? ep.episode_number;
        return numVal !== undefined ? Number(numVal) : NaN;
      };

      let isDescending = false;
      const firstEpNum = getEpNum(epList[0]);
      const lastEpNum = getEpNum(epList[epList.length - 1]);
      if (!isNaN(firstEpNum) && !isNaN(lastEpNum) && epList.length > 1) {
        isDescending = firstEpNum > lastEpNum;
      }

      const curEpNum = getEpNum(epList[curIndex]);
      if (!isNaN(curEpNum)) {
        const nextEp = epList.find((ep: any) => getEpNum(ep) === curEpNum + 1);
        if (nextEp) return nextEp;
      }

      const nextIndex = isDescending ? curIndex - 1 : curIndex + 1;
      if (nextIndex >= 0 && nextIndex < epList.length) {
        return epList[nextIndex];
      }
      return null;
    },
    [findCurrentEpisodeIndex]
  );

  const completePlayback = useCallback(async () => {
    if (hasCompletedPlayback.current) return;
    hasCompletedPlayback.current = true;

    const player = playerRef.current;
    const dur = player?.duration || 0;

    // Resolve next episode
    let nextEp: any = null;
    if (contentType === 'series' && episodes && episodes.length > 0 && item) {
      nextEp = resolveNextEpisode(episodes, item, itemId);
    }

    const completedMeta = {
      mediaId,
      itemId,
      type: contentType,
      timestamp: Date.now(),
    };

    // Mark current episode completed
    const currentProgressId = mediaId || itemId || item?.id;
    if (currentProgressId) {
      await saveUserProgress(String(currentProgressId), dur, true, completedMeta).catch(() => {});
    }

    if (contentType === 'series' && itemId && itemId !== mediaId) {
      if (nextEp) {
        // If there is a next episode, update the series progress to point to that next episode (completed = false)
        const nextProgressData = {
          id: itemId,
          playbackFileId: nextEp.id,
          mediaId: nextEp.id, // next episode ID
          itemId, // series ID
          seasonId,
          categoryId,
          type: contentType,
          title: seriesItem?.name || seriesItem?.title || '',
          currentTime: 0,
          duration: 0,
          progressPercent: 0,
          timestamp: Date.now(),
          name: seriesItem?.name || seriesItem?.title || '',
          episodeTitle: nextEp.name || nextEp.title || '',
          screenshot_uri:
            seriesItem?.screenshot_uri || nextEp.screenshot_uri || '',
          is_series: 1,
          cmd: nextEp.cmd || '',
          series_number: nextEp.series_number,
        };
        await saveUserProgress(itemId, 0, false, nextProgressData).catch(
          () => {}
        );
        await saveUserProgress(nextEp.id, 0, false, nextProgressData).catch(
          () => {}
        );
      } else {
        // If no next episode, mark the series as completed
        await saveUserProgress(itemId, dur, true, completedMeta).catch(
          () => {}
        );
      }
    }
  }, [
    contentType,
    mediaId,
    itemId,
    episodes,
    item,
    seasonId,
    categoryId,
    seriesItem,
    resolveNextEpisode,
  ]);

  // Cleaned TimeUpdate: No UI Re-renders, only progress restore & completion logic
  const handleTimeUpdate = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;

    const time = player.currentTime;
    const dur = player.duration;

    if (!hasRestoredProgress.current && !hasUserSeekedRef.current && time >= 1) {
      hasRestoredProgress.current = true;
      let targetTime = initialPlaybackState?.currentTime || 0;
      getUserProgress()
        .then((records) => {
          if (hasUserSeekedRef.current) return;
          const record = records.find((r) => r.mediaId === (itemId || mediaId));
          if (record && !record.completed && record.progress > targetTime) {
            targetTime = record.progress;
          }
          if (targetTime > 2) {
            player.currentTime = targetTime;
          }
        })
        .catch((err) => {
          console.error('Failed to restore progress from API:', err);
          if (!hasUserSeekedRef.current && targetTime > 2) {
            player.currentTime = targetTime;
          }
        });
    }

    // Show "Next Episode" button only in the final 45 seconds (and >= 90% progress)
    // and only if there is actually a next episode available
    const isNearEnd = dur > 0 && dur - time <= 45 && (time / dur) >= 0.90;
    if (isNearEnd && contentType === 'series' && episodes && episodes.length > 0 && item) {
      const hasNext = Boolean(resolveNextEpisode(episodes, item, itemId));
      setShowNextEpisodeButton((prev) => {
        if (hasNext && !prev) return true;
        if (!hasNext && prev) return false;
        return prev;
      });
    } else {
      setShowNextEpisodeButton((prev) => {
        if (prev) return false;
        return prev;
      });
    }

    const lastSavedTimeRef = (player as any)._lastSavedTime || 0;
    if (time > 2 && Math.abs(time - lastSavedTimeRef) >= 30) {
      (player as any)._lastSavedTime = time;
      saveProgressRef.current();
    }

    if (dur > 0 && contentType !== 'tv' && time / dur >= 0.95) {
      completePlayback();
    }
  }, [contentType, initialPlaybackState, completePlayback, itemId, mediaId, episodes, item, resolveNextEpisode]);

  const retryPlayback = useCallback(() => {
    setStreamError(null);
    setRetryCount(0);
    hasRestoredProgress.current = false;
    isRetrying.current = false;
    setIsRecovering(true);
    setReloadTrigger((prev) => prev + 1);
    setTimeout(() => setIsRecovering(false), 1500);
  }, []);

  const dismissStreamError = useCallback(() => {
    setStreamError(null);
    setIsRecovering(false);
  }, []);

  const handleError = useCallback(
    async (event: any) => {
      if (isRetrying.current) return;
      const error =
        event?.detail ||
        event?.error ||
        playerRef.current?.error ||
        playerRef.current?.state?.error;
      console.log('[VideoPlayer] handleError details:', { error, event, retryCount });

      // Transient retry: For temporary 404s, token sync delays, or edge race conditions,
      // retry automatically up to 3 times before declaring a hard failure.
      if (retryCount < 3) {
        isRetrying.current = true;
        setIsRecovering(true);
        const backoffMs = Math.max(500, Math.min(800 * (retryCount + 1), 2500));
        console.log(`[VideoPlayer] Transient error encountered. Retrying in ${backoffMs}ms (attempt ${retryCount + 1}/3)...`);
        setTimeout(() => {
          isRetrying.current = false;
          setRetryCount((prev) => prev + 1);
          setReloadTrigger((prev) => prev + 1);
          setIsRecovering(false);
        }, backoffMs);
        return;
      }

      // Hard failure reached (after 3 transient retries): Determine error details
      let is404 = false;
      let is403 = false;
      const errStr = String(error?.message || error || '');
      if (error?.code === 4 || errStr.includes('404')) {
        is404 = true;
      } else if (errStr.includes('403')) {
        is403 = true;
      }

      // Check stream URL status directly if not yet verified
      if (!is404 && !is403 && streamUrl) {
        try {
          const response = await fetch(streamUrl, { method: 'HEAD' });
          if (response.status === 404) is404 = true;
          if (response.status === 403) is403 = true;
        } catch {
          try {
            const response = await fetch(streamUrl, {
              signal: AbortSignal.timeout(2000),
            });
            if (response.status === 404) is404 = true;
            if (response.status === 403) is403 = true;
          } catch (err) {
            console.error('[VideoPlayer] Fetch status check failed:', err);
          }
        }
      }

      if (is403) {
        console.log('[VideoPlayer] 403 status confirmed. Stream token expired or access forbidden.');
        setStreamError('Access Denied (403): The stream token or link has expired or access is restricted by the provider.');
        setIsRecovering(false);
        return;
      }

      if (is404) {
        console.log('[VideoPlayer] 404 status confirmed. Showing error overlay.');
        setStreamError('Signal Not Found (404): The requested content is unavailable on the upstream server.');
        setIsRecovering(false);
        return;
      }

      setStreamError('Playback failed: Unable to load stream after multiple attempts.');
      setIsRecovering(false);
    },
    [retryCount, streamUrl]
  );

  const saveProgress = useCallback(() => {
    if (contentType === 'tv') return;
    const player = playerRef.current;
    const resolvedMediaId = mediaId || itemId || item?.id;
    if (
      !player ||
      !resolvedMediaId ||
      !player.duration ||
      player.duration <= 0 ||
      player.currentTime <= 2
    )
      return;

    if (player.currentTime / player.duration >= 0.9) return;

    const targetKeyId = itemId && itemId !== resolvedMediaId ? itemId : resolvedMediaId;
    const progressData = {
      id: targetKeyId,
      playbackFileId: itemId || resolvedMediaId,
      mediaId: resolvedMediaId,
      itemId,
      seasonId,
      categoryId,
      type: contentType,
      title:
        seriesItem?.name ||
        seriesItem?.title ||
        item?.name ||
        item?.title ||
        '',
      currentTime: player.currentTime,
      duration: player.duration,
      progressPercent: Math.round((player.currentTime / player.duration) * 100),
      timestamp: Date.now(),
      name:
        seriesItem?.name ||
        seriesItem?.title ||
        item?.name ||
        item?.title ||
        '',
      episodeTitle: item?.name || item?.title || '',
      screenshot_uri: seriesItem?.screenshot_uri || item?.screenshot_uri || '',
      is_series: seriesItem ? 1 : 0,
      cmd: item?.cmd || rawStreamUrl || '',
      series_number: item?.series_number,
      episodeCardId: item?._episodeCardId || item?.id || itemId || null,
    };

    saveUserProgress(
      targetKeyId,
      player.currentTime,
      false,
      progressData
    ).catch((err) => {
      console.error('Failed to save progress to DB:', err);
    });
  }, [contentType, mediaId, itemId, item, seasonId, categoryId, seriesItem, rawStreamUrl]);

  const handlePause = useCallback(() => {
    saveProgress();
  }, [saveProgress]);

  const handleEnded = useCallback(() => {
    completePlayback();

    if (hasTriggeredNextEpisode.current) return;

    // Smart Auto-Play next episode
    if (episodes && episodes.length > 0 && item && onEpisodeSelect) {
      const nextEp = resolveNextEpisode(episodes, item, itemId);
      if (nextEp) {
        hasTriggeredNextEpisode.current = true;
        toast.info(`Playing Next Episode: ${nextEp.name || nextEp.title}`);
        handleEpisodeSelect(nextEp);
        return;
      }

      // Fallback: If at end of page and pagination loader available
      const curIndex = findCurrentEpisodeIndex(episodes, item, itemId);
      if (curIndex !== -1 && curIndex === episodes.length - 1 && onLoadMoreEpisodes) {
        toast.info('Loading next episodes...');
        setPendingNextIndex(curIndex + 1);
        onLoadMoreEpisodes().catch((err) => {
          console.error('Failed to load more episodes:', err);
          setPendingNextIndex(null);
        });
      }
    }
  }, [
    episodes,
    item,
    itemId,
    handleEpisodeSelect,
    onLoadMoreEpisodes,
    completePlayback,
    resolveNextEpisode,
    findCurrentEpisodeIndex,
  ]);

  const playNextEpisode = useCallback(async () => {
    if (hasTriggeredNextEpisode.current) return;
    if (episodes && episodes.length > 0 && item && onEpisodeSelect) {
      const nextEp = resolveNextEpisode(episodes, item, itemId);
      if (nextEp) {
        hasTriggeredNextEpisode.current = true;
        await completePlayback();
        toast.info(`Playing Next Episode: ${nextEp.name || nextEp.title}`);
        handleEpisodeSelect(nextEp);
        return;
      }

      const curIndex = findCurrentEpisodeIndex(episodes, item, itemId);
      if (curIndex !== -1 && curIndex === episodes.length - 1 && onLoadMoreEpisodes) {
        toast.info('Loading next episodes...');
        setPendingNextIndex(curIndex + 1);
        onLoadMoreEpisodes().catch((err) => {
          console.error('Failed to load more episodes:', err);
          setPendingNextIndex(null);
        });
      }
    }
  }, [episodes, item, handleEpisodeSelect, onLoadMoreEpisodes, completePlayback]);

  const playPrevEpisode = useCallback(() => {
    if (hasTriggeredNextEpisode.current) return;
    if (episodes && episodes.length > 0 && item && onEpisodeSelect) {
      const activeCardId =
        item._episodeCardId || item.cw_episode_card_id || item.id;
      const activeCardIdStr =
        activeCardId !== undefined && activeCardId !== null
          ? String(activeCardId)
          : '';
      const curIndex = episodes.findIndex((ep: any) => {
        if (ep.id === undefined || ep.id === null) return false;
        const epIdStr = String(ep.id);
        return (
          epIdStr === activeCardIdStr ||
          epIdStr === activeCardIdStr.replace('ep_', '') ||
          activeCardIdStr === epIdStr.replace('ep_', '')
        );
      });

      if (curIndex !== -1) {
        const getEpNum = (ep: any) => {
          const numVal = ep.series_number ?? ep.episode_number;
          return numVal !== undefined ? Number(numVal) : NaN;
        };

        // Determine if the episode list is descending based on episode numbers
        let isDescending = false;
        const firstEpNum = getEpNum(episodes[0]);
        const lastEpNum = getEpNum(episodes[episodes.length - 1]);
        if (!isNaN(firstEpNum) && !isNaN(lastEpNum) && episodes.length > 1) {
          isDescending = firstEpNum > lastEpNum;
        }

        const currentEpisodeObj = episodes[curIndex];
        const curEpNum = getEpNum(currentEpisodeObj);

        let prevEp = null;
        if (!isNaN(curEpNum)) {
          prevEp = episodes.find((ep: any) => getEpNum(ep) === curEpNum - 1);
        }

        if (prevEp) {
          hasTriggeredNextEpisode.current = true;
          saveProgress();
          toast.info(
            `Playing Previous Episode: ${prevEp.name || prevEp.title}`
          );
          handleEpisodeSelect(prevEp);
          return;
        }

        const prevIndex = isDescending ? curIndex + 1 : curIndex - 1;
        if (prevIndex >= 0 && prevIndex < episodes.length) {
          const prevEp = episodes[prevIndex];
          hasTriggeredNextEpisode.current = true;
          saveProgress();
          toast.info(
            `Playing Previous Episode: ${prevEp.name || prevEp.title}`
          );
          handleEpisodeSelect(prevEp);
        }
      }
    }
  }, [episodes, item, handleEpisodeSelect, saveProgress]);

  const saveProgressRef = useRef(saveProgress);
  useEffect(() => {
    saveProgressRef.current = saveProgress;
  }, [saveProgress]);

  useEffect(() => {
    if (contentType === 'tv') return;
    const interval = setInterval(() => {
      saveProgressRef.current();
    }, 30000);
    const handleUnload = () => {
      saveProgressRef.current();
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', handleUnload);
      saveProgressRef.current();
    };
  }, [contentType]);

  const handleProxyToggle = useCallback(
    (newProxyState: boolean) => {
      saveProgress();
      setUseProxy(newProxyState);
      hasRestoredProgress.current = false;
      setReloadTrigger((prev) => prev + 1);
    },
    [saveProgress]
  );

  // --- EPG Updates ---
  useEffect(() => {
    if (contentType !== 'tv' || !channelInfo) return;
    if ((!epgData || Object.keys(epgData).length === 0 || !epgData[channelInfo.id]) && onEnsureEpg) {
      onEnsureEpg();
    }
    const updateEPG = () => {
      const now = Date.now();
      const programs = epgData?.[channelInfo.id] || [];
      const current = programs.find(
        (p: any) =>
          now >= new Date(p.start).getTime() && now < new Date(p.end).getTime()
      );
      setCurrentProgram(current || null);

      if (current) {
        const start = new Date(current.start).getTime();
        const end = new Date(current.end).getTime();
        setProgramProgress(
          Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100))
        );
        setNextProgram(
          programs.find((p: any) => new Date(p.start).getTime() >= end) || null
        );
      }
    };
    updateEPG();
    const interval = setInterval(updateEPG, 10000);
    return () => clearInterval(interval);
  }, [contentType, channelInfo, epgData, onEnsureEpg]);

  useEffect(() => {
    setStreamError(null);
    setRetryCount(0);
  }, [itemId, streamUrl]);

  useEffect(() => {
    if (previewChannelInfo) showControlsAndCursor();
  }, [previewChannelInfo, showControlsAndCursor]);

  // Autoplay next page of episodes when they are loaded
  useEffect(() => {
    if (
      pendingNextIndex !== null &&
      episodes &&
      pendingNextIndex < episodes.length
    ) {
      const nextEp = episodes[pendingNextIndex];
      setPendingNextIndex(null);
      if (nextEp && onEpisodeSelect) {
        toast.info(`Playing Next Episode: ${nextEp.name || nextEp.title}`);
        handleEpisodeSelect(nextEp);
      }
    }
  }, [episodes, pendingNextIndex, handleEpisodeSelect]);

  // Note: Only the essential non-video states are passed here.
  // Make sure your `VideoContextTypes.ts` matches the cleaned up version provided in the previous step!
  const value: VideoContextType = {
    playerRef,
    playerContainerRef,
    settingsMenuRef,

    controlsVisible,
    cursorVisible,
    copied,
    useProxy,
    isTooltipVisible,
    focusedIndex,
    showChannelList,
    showEpisodeList,
    seekOverlay,
    fitMode,
    isSettingsMenuOpen,
    activeSettingsMenu,
    showSettingsButton,
    showNextEpisodeButton,

    currentProgram,
    nextProgram,
    programProgress,
    liveTime,
    isFavorite,
    retryCount,
    reloadTrigger,
    isRecovering,
    isTizen,
    streamError,

    streamUrl,
    rawStreamUrl,
    itemId,
    subtitles,
    contentType,
    mediaId,
    item,
    seriesItem,
    channelInfo,
    previewChannelInfo,
    epgData,
    channels,
    episodes,
    initialPlaybackState,
    channelGroups,
    favorites,
    recentChannels,
    receivers: receivers || [],
    isReceiver: isReceiver || false,
    refreshReceivers: refreshReceivers || (() => {}),

    onBack: handleBackWithProgress,
    saveProgress,
    toggleFavorite,
    onNextChannel,
    onPrevChannel,
    onChannelSelect,
    onEpisodeSelect: handleEpisodeSelect,
    onLoadMoreEpisodes,
    playNextEpisode,
    playPrevEpisode,

    handleSkipButtonClick,
    setStreamError,
    dismissStreamError,
    retryPlayback,
    setControlsVisible,
    setCursorVisible,
    setIsTooltipVisible,
    setFocusedIndex,
    setShowChannelList,
    setShowEpisodeList,
    setShowNextEpisodeButton,
    showControlsAndCursor,
    cycleFitMode,
    toggleSettingsMenu,
    setActiveSettingsMenu,
    setIsSettingsMenuOpen,
    handleCopyLink,
    setUseProxy: handleProxyToggle,
    handleCast,
    onProviderChange,
    handleCanPlay,
    handleTimeUpdate,
    handlePause,
    handleError,
    handleEnded,
    toggleChannelList,
    handleVideoClick: showControlsAndCursor,
    handleMouseMove: showControlsAndCursor,
  };

  // Sync state to useVideoStore
  useEffect(() => {
    useVideoStore.getState().setVideoContext(value);
  });

  return (
    <VideoContext.Provider value={value}>{children}</VideoContext.Provider>
  );
};
