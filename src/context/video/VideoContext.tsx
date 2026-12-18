/* eslint-disable @typescript-eslint/no-explicit-any */
import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import Hls from 'hls.js';
import { formatTime, isTizenDevice } from '@/utils/helpers';
import { toast } from 'react-toastify';
import { URL_PATHS, BASE_URL } from '@/services/api';
import type { VideoFitMode, SeekOverlayData } from '@/types';
import {
  VideoContext,
  type VideoContextType,
  type QualityOption,
  type AudioOption,
  type CaptionOption,
  type SettingsMenuTab,
  type VolumeOverlayData,
} from '@/context/video/VideoContextTypes';
import {
  saveUserProgress,
  getUserProgress,
  getMedia,
  getSeries,
} from '@/services/services';
import { useAuth } from '@/context/AuthContext';
import { useVideoStore } from '@/stores/useVideoStore';
import {
  useCastAndAirplay,
  type CastPlaybackSnapshot,
} from '@/components/organisms/player/useCastAndAirplay';

interface VideoProviderProps {
  children: ReactNode;
  streamUrl?: string | null;
  rawStreamUrl?: string | null;
  itemId?: string | null;
  seasonId?: string | null;
  categoryId?: string | null;
  context?: any;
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
  context,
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

  // --- Refs ---
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cursorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekRunTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekCommitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekFadeOutTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekRunStart = useRef<number | null>(null);
  const seekRunOffset = useRef<number>(0);
  const seekRunDirection = useRef<number>(0);

  const hasRestoredProgress = useRef(false);
  const hasUserSeekedRef = useRef(false);
  const hasAutoPlayedRef = useRef(false);
  const isRetrying = useRef(false);
  const hasCompletedPlayback = useRef(false);
  const hasTriggeredNextEpisode = useRef(false);
  const lastSavedTimeRef = useRef(0);
  const autoSelectedCaptionKeyRef = useRef<string | null>(null);

  // --- Native Playback States ---
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(true);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(1);

  // --- Track & Quality States ---
  const [qualities, setQualities] = useState<QualityOption[]>([
    { id: -1, label: 'Auto', height: 0, bitrate: 0 },
  ]);
  const [selectedQuality, setSelectedQuality] = useState(-1);
  const [audioTracks, setAudioTracks] = useState<AudioOption[]>([]);
  const [selectedAudioTrack, setSelectedAudioTrack] = useState(0);
  const [hlsSubtitleTracks, setHlsSubtitleTracks] = useState<CaptionOption[]>([]);
  const [selectedCaptionTrack, setSelectedCaptionTrack] = useState<string>('off');

  // --- App & UI States ---
  const [localEpisodes, setLocalEpisodes] = useState<any[]>([]);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [cursorVisible, setCursorVisible] = useState(true);
  const [copied, setCopied] = useState(false);
  const [useProxy, setUseProxy] = useState(!isTizenDevice());
  const [useTranscode, setUseTranscode] = useState(false);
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
  const [volumeOverlay, setVolumeOverlay] = useState<VolumeOverlayData | null>(
    null
  );
  const volumeOverlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const [subtitles, setSubtitles] = useState<any[]>([]);
  const [subtitleOffset, setSubtitleOffsetState] = useState<number>(0);
  const [isOnlineSubModalOpen, setIsOnlineSubModalOpen] = useState<boolean>(false);
  const localCurrentTimeRef = useRef<number>(0);
  const reloadCastWithSubtitleRef = useRef<
    ((sub: { id: string; label: string; src: string; srclang?: string } | null, nextOffset?: number) => void) | null
  >(null);

  useEffect(() => {
    localCurrentTimeRef.current = currentTime;
  }, [currentTime]);

  const [fitMode, setFitMode] = useState<VideoFitMode>(
    (user?.preferences?.videoFitMode as VideoFitMode) || 'contain'
  );
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const [activeSettingsMenu, setActiveSettingsMenu] =
    useState<SettingsMenuTab>('main');

  // --- Live TV States ---
  const [currentProgram, setCurrentProgram] = useState<any | null>(null);
  const [nextProgram, setNextProgram] = useState<any | null>(null);
  const [programProgress, setProgramProgress] = useState(0);
  const [liveTime, setLiveTime] = useState('');

  const isFavorite = channelInfo ? favorites.includes(channelInfo.id) : false;
  const showSettingsButton = true;

  const castSeriesTitle = useMemo(() => {
    const raw = seriesItem?.name || seriesItem?.title || '';
    return String(raw)
      .replace(/(?:\s*[-–—:]\s*(?:S\d+\s*)?(?:E|Ep|Episode)\s*\d+)+\s*$/i, '')
      .trim();
  }, [seriesItem]);

  const castEpisodeLabel = useMemo(() => {
    const rawTitle = String(item?.title || item?.name || '').trim();
    const epNum = item?.series_number ?? item?.episode_number;
    const seasonNum = item?.season_number;

    if (rawTitle && castSeriesTitle && rawTitle.toLowerCase() !== castSeriesTitle.toLowerCase()) {
      return seasonNum && !/s\d+/i.test(rawTitle)
        ? `S${seasonNum} • ${rawTitle}`
        : rawTitle;
    }
    if (epNum !== undefined && epNum !== null && String(epNum).trim() !== '') {
      return seasonNum ? `S${seasonNum} • Episode ${epNum}` : `Episode ${epNum}`;
    }
    return '';
  }, [item, castSeriesTitle]);

  const mediaTitle = useMemo(() => {
    if (contentType === 'tv') {
      return channelInfo?.name || item?.name || item?.title || 'Live TV';
    }
    if (contentType === 'series' || seriesItem) {
      if (castSeriesTitle && castEpisodeLabel) {
        if (castEpisodeLabel.toLowerCase().startsWith(castSeriesTitle.toLowerCase())) {
          return castEpisodeLabel;
        }
        return `${castSeriesTitle} - ${castEpisodeLabel}`;
      }
      if (castSeriesTitle) return castSeriesTitle;
      if (castEpisodeLabel) return castEpisodeLabel;
    }
    return (
      item?.title ||
      item?.name ||
      seriesItem?.title ||
      seriesItem?.name ||
      channelInfo?.name ||
      'Video'
    );
  }, [contentType, channelInfo, item, seriesItem, castSeriesTitle, castEpisodeLabel]);

  const castSnapshotRef = useRef<CastPlaybackSnapshot>({
    currentTime: 0,
    duration: 0,
    isPaused: false,
  });
  const isCastingRef = useRef(false);
  const pendingCastResumeTimeRef = useRef<number | null>(null);
  const playNextEpisodeRef = useRef<(() => void) | null>(null);

  const mediaPoster =
    item?.screenshot_uri || seriesItem?.screenshot_uri || channelInfo?.screenshot_uri;

  // --- Episodes Fetch ---
  useEffect(() => {
    // If incomingEpisodes already contains the full single-page season, reuse it
    if (incomingEpisodes && incomingEpisodes.length > 0 && incomingEpisodes.length < 14) {
      setLocalEpisodes([]);
      return;
    }

    if (
      (contentType === 'series' || contentType === 'movie') &&
      mediaId &&
      seasonId
    ) {
      let cancelled = false;
      const preferVod =
        contentType === 'movie' || context?.contentType === 'movie';
      const primaryFetch = preferVod ? getMedia : getSeries;
      const fallbackFetch = preferVod ? getSeries : getMedia;

      (async () => {
        try {
          let activeFetch = primaryFetch;
          let activeSeasonId: string | number = seasonId;
          let extraParams: Record<string, any> = {};

          let res = await primaryFetch({
            movieId: mediaId,
            seasonId: activeSeasonId,
            page: 1,
            pageAtaTime: 1,
          }).catch(() => null);

          if (!res?.data?.length) {
            activeFetch = fallbackFetch;
            extraParams = { category: '*' };
            res = await fallbackFetch({
              movieId: mediaId,
              seasonId: activeSeasonId,
              page: 1,
              pageAtaTime: 1,
              category: '*',
            }).catch(() => null);
          }

          if (!res?.data?.length && String(seasonId) === '1') {
            const seasonsRes = await getMedia({
              movieId: mediaId,
              category: '*',
            }).catch(() => null);
            const firstSeason =
              seasonsRes?.data?.find((s: any) => s.is_season) ||
              seasonsRes?.data?.[0];
            if (firstSeason?.id && String(firstSeason.id) !== '1') {
              activeFetch = getMedia;
              activeSeasonId = firstSeason.id;
              extraParams = { category: '*' };
              res = await getMedia({
                movieId: mediaId,
                seasonId: activeSeasonId,
                page: 1,
                pageAtaTime: 1,
                category: '*',
              }).catch(() => null);
            }
          }

          if (cancelled || !res?.data?.length) return;

          setLocalEpisodes(res.data);

          const totalItems = Number(res.total_items || 0);
          const pageSize = res.data.length;
          if (totalItems > pageSize && pageSize > 0) {
            const totalPages = Math.min(Math.ceil(totalItems / pageSize), 25);
            const allEpisodes: any[] = [...res.data];
            const seenKeys = new Set<string>(
              res.data.map((ep: any, idx: number) =>
                String(ep?.id ?? ep?.series_number ?? `p1_${idx}`)
              )
            );

            const BATCH_SIZE = 4;
            for (let startPage = 2; startPage <= totalPages; startPage += BATCH_SIZE) {
              if (cancelled) return;
              const pageNums: number[] = [];
              for (
                let p = startPage;
                p < startPage + BATCH_SIZE && p <= totalPages;
                p++
              ) {
                pageNums.push(p);
              }
              const pageResults = await Promise.all(
                pageNums.map((p) =>
                  activeFetch({
                    movieId: mediaId,
                    seasonId: activeSeasonId,
                    page: p,
                    pageAtaTime: 1,
                    ...extraParams,
                  }).catch(() => null)
                )
              );
              for (const pageRes of pageResults) {
                const list = pageRes?.data || [];
                for (let i = 0; i < list.length; i++) {
                  const ep = list[i];
                  const key = String(ep?.id ?? ep?.series_number ?? `${startPage}_${i}`);
                  if (!seenKeys.has(key)) {
                    seenKeys.add(key);
                    allEpisodes.push(ep);
                  }
                }
              }
            }

            if (!cancelled && allEpisodes.length > res.data.length) {
              setLocalEpisodes(allEpisodes);
            }
          }
        } catch (err) {
          console.error('Failed to fetch episodes in VideoProvider:', err);
        }
      })();

      return () => {
        cancelled = true;
      };
    } else {
      setLocalEpisodes([]);
    }
  }, [contentType, mediaId, seasonId, incomingEpisodes, context?.contentType]);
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
      onEpisodeSelect({
        ...epItem,
        series_id: mediaId || epItem.series_id,
        season_id: seasonId || epItem.season_id,
        is_episode: 1,
      });
    },
    [onEpisodeSelect, mediaId, seasonId]
  );

  // --- Live Time ---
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

  // --- Fit Mode Preference Sync ---
  useEffect(() => {
    if (user?.preferences?.videoFitMode) {
      setFitMode(user.preferences.videoFitMode as VideoFitMode);
    }
  }, [user]);

  useEffect(() => {
    if (fitMode && user && user.preferences?.videoFitMode !== fitMode) {
      updatePreferences({ videoFitMode: fitMode });
    }
  }, [fitMode, user, updatePreferences]);

  // --- Fullscreen Change Listener & Orientation Lock ---
  useEffect(() => {
    const onFsChange = () => {
      const fs = Boolean(
        document.fullscreenElement || (document as any).webkitFullscreenElement
      );
      setIsFullscreen(fs);
      try {
        const orientation = screen?.orientation as any;
        if (fs) {
          orientation?.lock?.('landscape')?.catch?.(() => {});
        } else {
          orientation?.unlock?.();
        }
      } catch {
        // Ignore orientation API errors on unsupported browsers
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      try {
        (screen?.orientation as any)?.unlock?.();
      } catch {
        // Ignore
      }
    };
  }, []);

  // --- Reset Playback State on Stream Change ---
  useEffect(() => {
    setIsRecovering(false);
    isRetrying.current = false;
    setRetryCount(0);
    setUseTranscode(false);
    setStreamError(null);
    setCurrentTime(0);
    setDuration(0);
    setBufferedEnd(0);
    setQualities([{ id: -1, label: 'Auto', height: 0, bitrate: 0 }]);
    setSelectedQuality(-1);
    setAudioTracks([]);
    setSelectedAudioTrack(0);
    setHlsSubtitleTracks([]);
    setSelectedCaptionTrack('off');
    setSubtitleOffsetState(0);
    hasRestoredProgress.current = false;
    hasUserSeekedRef.current = false;
    hasAutoPlayedRef.current = false;
    hasCompletedPlayback.current = false;
    hasTriggeredNextEpisode.current = false;
    lastSavedTimeRef.current = 0;
    autoSelectedCaptionKeyRef.current = null;

    if (seekCommitTimerRef.current) {
      clearTimeout(seekCommitTimerRef.current);
      seekCommitTimerRef.current = null;
    }
  }, [streamUrl, rawStreamUrl]);

  // --- Fetch Progressive Subtitles ---
  useEffect(() => {
    if (!streamUrl || contentType === 'tv') {
      setSubtitles([]);
      return;
    }

    const isM3u8Stream =
      rawStreamUrl?.toLowerCase().split('?')[0].endsWith('.m3u8') ||
      streamUrl.toLowerCase().split('?')[0].endsWith('.m3u8');

    setSubtitles([]);
    if (isM3u8Stream || !rawStreamUrl) return;

    let isCancelled = false;
    const fetchSubtitles = async () => {
      try {
        const b64url = btoa(rawStreamUrl);
        const response = await fetch(`${BASE_URL}/media/info?url=${b64url}`);
        if (!response.ok || isCancelled) return;
        const data = await response.json();
        if (isCancelled) return;
        if (Array.isArray(data.subtitles)) {
          const hostPart = BASE_URL.replace('/api', '');
          setSubtitles(
            data.subtitles.map((sub: any, idx: number) => ({
              src: `${hostPart}/api/media/subtitle?url=${b64url}&track=${sub.index}`,
              label: sub.title || sub.language || `Track ${idx + 1}`,
              srclang: sub.language || 'und',
              id: `dyn-${sub.index}`,
            }))
          );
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

  // --- Combined Caption Tracks ---
  const captionTracks = useMemo<CaptionOption[]>(() => {
    const list: CaptionOption[] = [{ id: 'off', label: 'Off' }];
    const seen = new Set<string>();

    (item?.subtitles || []).forEach((sub: any, idx: number) => {
      const id = `item-${idx}-${sub.langCode || sub.language || 'sub'}`;
      const label = sub.language || `Subtitle ${idx + 1}`;
      if (!seen.has(label)) {
        seen.add(label);
        list.push({ id, label, lang: sub.langCode, src: sub.url });
      }
    });

    (subtitles || []).forEach((sub: any, idx: number) => {
      const id = String(sub.id || `dyn-${idx}`);
      const label = sub.label || `Track ${idx + 1}`;
      if (!seen.has(label)) {
        seen.add(label);
        list.push({ id, label, lang: sub.srclang, src: sub.src });
      }
    });

    hlsSubtitleTracks.forEach((sub) => {
      if (!seen.has(sub.label)) {
        seen.add(sub.label);
        list.push(sub);
      }
    });

    return list;
  }, [item?.subtitles, subtitles, hlsSubtitleTracks]);

  const applyCaptionSelection = useCallback(
    (trackId: string) => {
      const videoEl = playerRef.current;
      if (!videoEl) return;

      const selectedOption = captionTracks.find((c) => c.id === trackId);
      const trackEls = Array.from(videoEl.querySelectorAll('track'));
      const handledTextTracks = new Set<TextTrack>();

      trackEls.forEach((trackEl) => {
        if (!trackEl.track) return;
        handledTextTracks.add(trackEl.track);
        const shouldShow =
          trackId !== 'off' &&
          (trackEl.id === trackId ||
            (selectedOption ? trackEl.label === selectedOption.label : false));
        trackEl.track.mode = shouldShow ? 'hidden' : 'disabled';
      });

      const tracks = videoEl.textTracks;
      for (let i = 0; i < tracks.length; i++) {
        const t = tracks[i];
        if (handledTextTracks.has(t)) continue;
        const matchId = t.id || `track-${i}`;
        const shouldShow =
          trackId !== 'off' &&
          (matchId === trackId ||
            t.label === trackId ||
            (selectedOption ? t.label === selectedOption.label : false));
        t.mode = shouldShow ? 'hidden' : 'disabled';
      }

      if (hlsRef.current && typeof hlsRef.current.subtitleTrack === 'number') {
        if (trackId === 'off') {
          hlsRef.current.subtitleTrack = -1;
        } else if (trackId.startsWith('hls-sub-')) {
          const hlsIdx = parseInt(trackId.replace('hls-sub-', ''), 10);
          if (!Number.isNaN(hlsIdx)) hlsRef.current.subtitleTrack = hlsIdx;
        } else {
          const idx = hlsRef.current.subtitleTracks.findIndex(
            (st) =>
              st.name === trackId ||
              String(st.id) === trackId ||
              (selectedOption ? st.name === selectedOption.label : false)
          );
          if (idx !== -1) hlsRef.current.subtitleTrack = idx;
        }
      }
    },
    [captionTracks]
  );

  const selectCaptionTrack = useCallback(
    (trackId: string) => {
      setSelectedCaptionTrack(trackId);
      if (trackId === 'off') {
        localStorage.setItem('stalker_captions_enabled', 'false');
      } else {
        localStorage.setItem('stalker_captions_enabled', 'true');
      }
      applyCaptionSelection(trackId);
    },
    [applyCaptionSelection]
  );

  // Re-apply active caption selection when <track> elements mount or textTracks update
  useEffect(() => {
    applyCaptionSelection(selectedCaptionTrack);
    const videoEl = playerRef.current;
    if (!videoEl?.textTracks) return;
    const onAddTrack = () => {
      applyCaptionSelection(selectedCaptionTrack);
    };
    videoEl.textTracks.addEventListener('addtrack', onAddTrack);
    return () => {
      videoEl.textTracks.removeEventListener('addtrack', onAddTrack);
    };
  }, [selectedCaptionTrack, captionTracks, applyCaptionSelection]);

  const toggleCaptions = useCallback(() => {
    if (captionTracks.length <= 1) return;
    if (selectedCaptionTrack !== 'off') {
      selectCaptionTrack('off');
      toast.info('Captions Off', { autoClose: 1200 });
    } else {
      const preferred =
        captionTracks.find(
          (t) =>
            t.id !== 'off' &&
            (t.label.toLowerCase().includes('eng') ||
              (t.lang || '').toLowerCase().startsWith('en'))
        ) || captionTracks.find((t) => t.id !== 'off');
      if (preferred) {
        selectCaptionTrack(preferred.id);
        toast.info(`Captions: ${preferred.label}`, { autoClose: 1200 });
      }
    }
  }, [captionTracks, selectedCaptionTrack, selectCaptionTrack]);

  // Auto-enable preferred English caption when tracks load
  useEffect(() => {
    const mediaKey = `${item?.id || itemId || mediaId || ''}-${rawStreamUrl || ''}`;
    if (
      localStorage.getItem('stalker_captions_enabled') === 'false' ||
      captionTracks.length <= 1 ||
      autoSelectedCaptionKeyRef.current === mediaKey
    ) {
      return;
    }

    const preferred =
      captionTracks.find(
        (t) =>
          t.id !== 'off' &&
          (t.label.toLowerCase().includes('eng') ||
            (t.lang || '').toLowerCase().startsWith('en'))
      ) || captionTracks.find((t) => t.id !== 'off');

    if (preferred) {
      autoSelectedCaptionKeyRef.current = mediaKey;
      selectCaptionTrack(preferred.id);
    }
  }, [captionTracks, item?.id, itemId, mediaId, rawStreamUrl, selectCaptionTrack]);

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

  // --- Direct Native Playback Actions ---
  const togglePlay = useCallback(() => {
    const videoEl = playerRef.current;
    if (!videoEl) return;
    if (videoEl.paused) {
      videoEl.play().catch((err) => {
        console.warn('[VideoPlayer] play() error:', err);
      });
    } else {
      videoEl.pause();
    }
  }, []);

  const triggerVolumeOverlay = useCallback((vol: number, muted: boolean) => {
    setVolumeOverlay({ visible: true, volume: vol, isMuted: muted });
    if (volumeOverlayTimerRef.current) {
      clearTimeout(volumeOverlayTimerRef.current);
    }
    volumeOverlayTimerRef.current = setTimeout(() => {
      setVolumeOverlay(null);
      volumeOverlayTimerRef.current = null;
    }, 1200);
  }, []);

  const toggleMute = useCallback(() => {
    const videoEl = playerRef.current;
    if (!videoEl) return;
    videoEl.muted = !videoEl.muted;
    setIsMuted(videoEl.muted);
    triggerVolumeOverlay(videoEl.volume, videoEl.muted);
  }, [triggerVolumeOverlay]);

  const changeVolume = useCallback(
    (nextVol: number) => {
      const videoEl = playerRef.current;
      if (!videoEl) return;
      const clamped = Math.max(0, Math.min(1, nextVol));
      videoEl.volume = clamped;
      videoEl.muted = clamped === 0;
      setVolume(clamped);
      setIsMuted(clamped === 0);
      triggerVolumeOverlay(clamped, clamped === 0);
    },
    [triggerVolumeOverlay]
  );

  const seekTo = useCallback((targetTime: number) => {
    const videoEl = playerRef.current;
    if (!videoEl) return;
    const dur =
      videoEl.duration && Number.isFinite(videoEl.duration)
        ? videoEl.duration
        : Number.POSITIVE_INFINITY;
    const clamped = Math.max(0, Math.min(dur, targetTime));
    hasUserSeekedRef.current = true;
    videoEl.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const container = playerContainerRef.current;
    if (!container) return;
    const isFs = Boolean(
      document.fullscreenElement || (document as any).webkitFullscreenElement
    );
    if (isFs) {
      const exit =
        document.exitFullscreen?.() ||
        (document as any).webkitExitFullscreen?.();
      Promise.resolve(exit).catch(() => {});
      try {
        (screen?.orientation as any)?.unlock?.();
      } catch {
        // Ignore
      }
    } else {
      const enter =
        container.requestFullscreen?.() ||
        (container as any).webkitRequestFullscreen?.();
      Promise.resolve(enter)
        .then(() => {
          try {
            (screen?.orientation as any)?.lock?.('landscape')?.catch?.(() => {});
          } catch {
            // Ignore
          }
        })
        .catch(() => {
          const videoEl = playerRef.current as any;
          videoEl?.webkitEnterFullscreen?.();
        });
    }
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    const videoEl = playerRef.current;
    if (videoEl) {
      videoEl.playbackRate = rate;
    }
    setPlaybackRateState(rate);
  }, []);

  const selectQuality = useCallback((levelId: number) => {
    setSelectedQuality(levelId);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelId;
    }
  }, []);

  const selectAudioTrack = useCallback((trackId: number) => {
    setSelectedAudioTrack(trackId);
    if (hlsRef.current) {
      hlsRef.current.audioTrack = trackId;
    }
  }, []);

  // --- Skip / Seek Button & Arrow Key Handler ---
  const handleSkipButtonClick = useCallback(
    (seconds: number, isLeftRight: boolean = false) => {
      const videoEl = playerRef.current;
      if (!videoEl || !seconds) return;

      const direction = seconds > 0 ? 1 : -1;
      const curDuration =
        videoEl.duration && Number.isFinite(videoEl.duration)
          ? videoEl.duration
          : 0;
      const curTime = videoEl.currentTime || 0;
      const maxBound =
        curDuration > 0 ? curDuration : Number.POSITIVE_INFINITY;

      if (seekRunTimer.current) clearTimeout(seekRunTimer.current);
      if (seekCommitTimerRef.current) clearTimeout(seekCommitTimerRef.current);
      if (seekFadeOutTimer.current) clearTimeout(seekFadeOutTimer.current);

      const isSameRun =
        seekRunStart.current !== null && seekRunDirection.current === direction;

      if (!isSameRun) {
        seekRunStart.current = curTime;
        seekRunOffset.current = seconds;
        seekRunDirection.current = direction;
      } else {
        seekRunOffset.current += seconds;
      }

      const absOffset = Math.abs(seekRunOffset.current);
      const targetTime = Math.max(
        0,
        Math.min(maxBound, (seekRunStart.current ?? curTime) + seekRunOffset.current)
      );

      setSeekOverlay({
        visible: true,
        text: `${direction > 0 ? '+' : '-'}${absOffset}s`,
        time: formatTime(targetTime),
        isLeftRight,
        offset: absOffset,
        direction,
      });

      showControlsAndCursor();

      // Commit immediately on button click or first tap; debounce rapid consecutive taps
      if (!isLeftRight || !isSameRun) {
        seekTo(targetTime);
      } else {
        seekCommitTimerRef.current = setTimeout(() => {
          seekTo(targetTime);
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
    [seekTo, showControlsAndCursor]
  );

  // --- Error Handling & Retry ---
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
    async (event?: any) => {
      if (isRetrying.current) return;
      const error = event?.detail || event?.error || playerRef.current?.error;
      console.log('[VideoPlayer] handleError:', { error, retryCount });

      if (retryCount < 3) {
        isRetrying.current = true;
        setIsRecovering(true);
        const backoffMs = Math.max(500, Math.min(800 * (retryCount + 1), 2500));
        setTimeout(() => {
          isRetrying.current = false;
          setRetryCount((prev) => prev + 1);
          setReloadTrigger((prev) => prev + 1);
          setIsRecovering(false);
        }, backoffMs);
        return;
      }

      let is404 = false;
      let is403 = false;
      const errStr = String(error?.message || error || '');
      if (error?.code === 4 || errStr.includes('404')) is404 = true;
      else if (errStr.includes('403')) is403 = true;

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
          } catch {
            // ignore
          }
        }
      }

      if (is403) {
        setStreamError(
          'Access Denied (403): The stream token or link has expired or access is restricted by the provider.'
        );
      } else if (is404) {
        setStreamError(
          'Signal Not Found (404): The requested content is unavailable on the upstream server.'
        );
      } else {
        setStreamError(
          'Playback failed: Unable to load stream after multiple attempts.'
        );
      }
      setIsRecovering(false);
    },
    [retryCount, streamUrl]
  );

  const handleErrorRef = useRef(handleError);
  useEffect(() => {
    handleErrorRef.current = handleError;
  }, [handleError]);

  // --- Attach HLS / Native Stream to <video> ---
  const activeSrc = useMemo(() => {
    if (useTranscode && rawStreamUrl) {
      return `${BASE_URL}/media/hls/master.m3u8?url=${btoa(rawStreamUrl)}`;
    }
    return (
      (useProxy ? streamUrl || rawStreamUrl : rawStreamUrl || streamUrl) || ''
    );
  }, [useTranscode, useProxy, streamUrl, rawStreamUrl]);

  useEffect(() => {
    const videoEl = playerRef.current;
    if (!videoEl || !activeSrc) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const isM3u8 =
      useTranscode ||
      (rawStreamUrl && rawStreamUrl.toLowerCase().includes('m3u8')) ||
      activeSrc.toLowerCase().includes('m3u8');

    if (isM3u8 && Hls.isSupported()) {
      const hls = new Hls({
        enableSoftwareAES: true,
        enableWorker: !isTizen,
        enableWebVTT: true,
        enableCEA708Captions: true,
        stretchShortVideoTrack: true,
        manifestLoadingTimeOut: 30000,
        manifestLoadingMaxRetry: 10,
        manifestLoadingRetryDelay: 1000,
        levelLoadingTimeOut: 30000,
        levelLoadingMaxRetry: 10,
        levelLoadingRetryDelay: 1000,
        fragLoadingTimeOut: 30000,
        fragLoadingMaxRetry: 10,
        fragLoadingRetryDelay: 1000,
        backBufferLength: 30,
        maxFragLookUpTolerance: 0.3,
        maxBufferLength: isTizen ? 20 : 30,
        maxMaxBufferLength: isTizen ? 40 : 60,
        maxBufferHole: 2.0,
        highBufferWatchdogPeriod: 1,
        nudgeOffset: 0.3,
        nudgeMaxRetry: 15,
        liveSyncDurationCount: 3,
        liveMaxLatencyDurationCount: 10,
        liveDurationInfinity: contentType === 'tv',
        lowLatencyMode: false,
        appendErrorMaxRetry: 5,
      });

      hlsRef.current = hls;
      hls.attachMedia(videoEl);

      hls.on(Hls.Events.MEDIA_ATTACHED, () => {
        hls.loadSource(activeSrc);
      });

      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        const levels: QualityOption[] = [
          { id: -1, label: 'Auto', height: 0, bitrate: 0 },
          ...(data.levels || []).map((lvl, idx) => ({
            id: idx,
            label: lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`,
            height: lvl.height || 0,
            bitrate: lvl.bitrate || 0,
          })),
        ];
        setQualities(levels);
        videoEl.play().catch((err) => {
          console.warn('[VideoPlayer] Autoplay blocked or interrupted:', err);
          if (err?.name === 'NotAllowedError') {
            videoEl.muted = true;
            setIsMuted(true);
            videoEl.play().catch(() => {});
          }
        });
      });

      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, (_evt, data) => {
        const tracks: AudioOption[] = (data.audioTracks || []).map((t, idx) => ({
          id: idx,
          label: t.name || t.lang || `Audio ${idx + 1}`,
          lang: t.lang,
        }));
        setAudioTracks(tracks);
        setSelectedAudioTrack(hls.audioTrack >= 0 ? hls.audioTrack : 0);
      });

      hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, (_evt, data) => {
        const hlsSubs: CaptionOption[] = (data.subtitleTracks || []).map(
          (t, idx) => ({
            id: `hls-sub-${idx}`,
            label: t.name || t.lang || `Subtitle ${idx + 1}`,
            lang: t.lang,
          })
        );
        setHlsSubtitleTracks(hlsSubs);
      });

      hls.on(Hls.Events.ERROR, (_evt, data: any) => {
        if (
          data.details === 'bufferStalledError' ||
          data.details === 'bufferNudgeOnStall' ||
          data.details === 'bufferSeekOverHole'
        ) {
          try {
            if (
              data.details === 'bufferSeekOverHole' &&
              data.bufferInfo?.nextStart
            ) {
              videoEl.currentTime = data.bufferInfo.nextStart + 0.05;
              videoEl.play().catch(() => {});
              return;
            }
            const bufLen = data.buffer ?? data.bufferInfo?.len ?? 0;
            if (bufLen < 0.2) {
              videoEl.currentTime = videoEl.currentTime + 0.35;
              videoEl.play().catch(() => {});
              return;
            }
            if (videoEl.buffered && videoEl.buffered.length > 0) {
              const cur = videoEl.currentTime;
              for (let i = 0; i < videoEl.buffered.length; i++) {
                const start = videoEl.buffered.start(i);
                const end = videoEl.buffered.end(i);
                if (cur >= start - 0.2 && cur <= end) {
                  if (end - cur < 0.3 && i + 1 < videoEl.buffered.length) {
                    videoEl.currentTime = videoEl.buffered.start(i + 1) + 0.1;
                  } else {
                    videoEl.currentTime = cur + 0.25;
                  }
                  break;
                }
              }
            } else {
              videoEl.currentTime += 0.25;
            }
            videoEl.play().catch(() => {});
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

        if (isNetwork404 && contentType === 'tv') {
          setStreamError('Channel is not available 404 status');
          setIsRecovering(false);
          return;
        }

        if (data.fatal) {
          console.error('[VideoPlayer] Fatal HLS error:', data.type, data.details, data);
          if (
            data.details === 'manifestIncompatibleCodecsError' &&
            !useTranscode &&
            rawStreamUrl &&
            contentType !== 'tv'
          ) {
            toast.info('Switching to compatible H.264 stream...', {
              autoClose: 2500,
            });
            setUseTranscode(true);
            return;
          }
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              handleErrorRef.current({ error: data });
              break;
          }
        }
      });

      return () => {
        hls.destroy();
        if (hlsRef.current === hls) hlsRef.current = null;
      };
    }

    // Native progressive / Safari HLS / Tizen native playback
    videoEl.src = activeSrc;
    videoEl.load();
    videoEl.play().catch((err) => {
      if (err?.name === 'NotAllowedError') {
        videoEl.muted = true;
        setIsMuted(true);
        videoEl.play().catch(() => {});
      }
    });

    return () => {
      videoEl.pause();
      videoEl.removeAttribute('src');
    };
  }, [activeSrc, rawStreamUrl, contentType, isTizen, reloadTrigger, useTranscode, useProxy]);

  // --- Episode Resolution Helpers ---
  const findCurrentEpisodeIndex = useCallback(
    (epList: any[], activeItem: any, targetItemId: any) => {
      if (!epList || epList.length === 0 || !activeItem) return -1;
      const targetId = targetItemId
        ? String(targetItemId).replace('ep_', '')
        : undefined;
      const curId = activeItem.id
        ? String(activeItem.id).replace('ep_', '')
        : undefined;
      const curCardId =
        activeItem._episodeCardId || activeItem.cw_episode_card_id
          ? String(
              activeItem._episodeCardId || activeItem.cw_episode_card_id
            ).replace('ep_', '')
          : undefined;
      const curPlaybackId = activeItem.playbackFileId
        ? String(activeItem.playbackFileId)
        : undefined;

      return epList.findIndex((ep: any) => {
        if (!ep) return false;
        const epId =
          ep.id !== undefined && ep.id !== null
            ? String(ep.id).replace('ep_', '')
            : undefined;
        const epCardId = ep._episodeCardId
          ? String(ep._episodeCardId).replace('ep_', '')
          : undefined;
        const epPlaybackId = ep.playbackFileId
          ? String(ep.playbackFileId)
          : undefined;

        if (
          targetId &&
          (epId === targetId ||
            epCardId === targetId ||
            epPlaybackId === targetId)
        )
          return true;
        if (
          epId &&
          (epId === curId || epId === curCardId || epId === curPlaybackId)
        )
          return true;
        if (
          epCardId &&
          (epCardId === curId ||
            epCardId === curCardId ||
            epCardId === curPlaybackId)
        )
          return true;
        if (
          epPlaybackId &&
          (epPlaybackId === curId ||
            epPlaybackId === curCardId ||
            epPlaybackId === curPlaybackId)
        )
          return true;
        if (
          ep.series_number !== undefined &&
          activeItem.series_number !== undefined &&
          Number(ep.series_number) === Number(activeItem.series_number)
        )
          return true;
        if (ep.cmd && activeItem.cmd && ep.cmd === activeItem.cmd) return true;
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

    const dur =
      (playerRef.current?.duration && Number.isFinite(playerRef.current.duration)
        ? playerRef.current.duration
        : 0) ||
      castSnapshotRef.current.duration ||
      0;
    let nextEp: any = null;
    if (contentType === 'series' && episodes.length > 0 && item) {
      nextEp = resolveNextEpisode(episodes, item, itemId);
    }

    const completedMeta = {
      mediaId,
      itemId,
      type: contentType,
      timestamp: Date.now(),
    };

    const currentProgressId = mediaId || itemId || item?.id;
    if (currentProgressId) {
      await saveUserProgress(
        String(currentProgressId),
        dur,
        true,
        completedMeta
      ).catch(() => {});
    }

    if (contentType === 'series' && itemId && itemId !== mediaId) {
      if (nextEp) {
        const cleanSeriesTitle = String(
          seriesItem?.name || seriesItem?.title || ''
        )
          .replace(/(?:\s*[-–—:]\s*(?:S\d+\s*)?(?:E|Ep|Episode)\s*\d+)+\s*$/i, '')
          .trim();
        const canonicalSeriesId = mediaId || (seriesItem as any)?.id || null;
        const nextProgressData = {
          id: nextEp.id,
          playbackFileId: nextEp.id,
          mediaId: canonicalSeriesId || nextEp.id,
          movieId: canonicalSeriesId || nextEp.id,
          series_id: canonicalSeriesId,
          itemId: nextEp.id,
          episodeId: nextEp._episodeCardId || nextEp.id,
          episodeCardId: nextEp._episodeCardId || nextEp.id,
          seasonId,
          categoryId,
          type: contentType,
          title: cleanSeriesTitle,
          currentTime: 0,
          duration: 0,
          progressPercent: 0,
          timestamp: Date.now(),
          name: cleanSeriesTitle,
          episodeTitle: nextEp.name || nextEp.title || '',
          screenshot_uri:
            seriesItem?.screenshot_uri || nextEp.screenshot_uri || '',
          is_series: 1,
          cmd: nextEp.cmd || '',
          series_number: nextEp.series_number,
        };
        await saveUserProgress(nextEp.id, 0, false, nextProgressData).catch(
          () => {}
        );
      } else {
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

  const saveProgress = useCallback(
    (overrideSnapshot?: CastPlaybackSnapshot) => {
      if (contentType === 'tv') return;
      const videoEl = playerRef.current;
      const resolvedMediaId = mediaId || itemId || item?.id;
      const effectiveSnap =
        overrideSnapshot ?? (isCastingRef.current ? castSnapshotRef.current : undefined);
      const activeTime = effectiveSnap
        ? effectiveSnap.currentTime
        : videoEl?.currentTime ?? 0;
      const activeDuration =
        effectiveSnap && effectiveSnap.duration > 0
          ? effectiveSnap.duration
          : videoEl?.duration && Number.isFinite(videoEl.duration)
            ? videoEl.duration
            : 0;

      if (
        !resolvedMediaId ||
        !activeDuration ||
        activeDuration <= 0 ||
        activeTime <= 2
      ) {
        return;
      }

      if (activeTime / activeDuration >= 0.97) return;

      const targetKeyId =
        itemId && itemId !== resolvedMediaId ? itemId : resolvedMediaId;
      const rawBaseTitle =
        seriesItem?.name ||
        seriesItem?.title ||
        item?.name ||
        item?.title ||
        '';
      const cleanBaseTitle = String(rawBaseTitle)
        .replace(/(?:\s*[-–—:]\s*(?:S\d+\s*)?(?:E|Ep|Episode)\s*\d+)+\s*$/i, '')
        .trim();
      const isSeriesEntry = Boolean(
        seriesItem ||
          contentType === 'series' ||
          item?.is_series == 1 ||
          item?.is_episode == 1 ||
          item?.series_id
      );
      const canonicalSeriesId = isSeriesEntry
        ? String(item?.series_id || seriesItem?.id || resolvedMediaId || '') || undefined
        : undefined;
      const progressData = {
        id: targetKeyId,
        playbackFileId: itemId || resolvedMediaId,
        mediaId: resolvedMediaId,
        movieId: canonicalSeriesId || resolvedMediaId,
        series_id: canonicalSeriesId,
        itemId,
        episodeId: item?._episodeCardId || item?.id || itemId || null,
        seasonId,
        categoryId,
        type: isSeriesEntry ? 'series' : contentType,
        title: cleanBaseTitle,
        currentTime: activeTime,
        duration: activeDuration,
        progressPercent: Math.round((activeTime / activeDuration) * 100),
        timestamp: Date.now(),
        name: cleanBaseTitle,
        episodeTitle: item?.name || item?.title || '',
        screenshot_uri: seriesItem?.screenshot_uri || item?.screenshot_uri || '',
        is_series: isSeriesEntry ? 1 : 0,
        cmd: item?.cmd || rawStreamUrl || '',
        series_number: item?.series_number,
        episodeCardId: item?._episodeCardId || item?.id || itemId || null,
      };

      saveUserProgress(
        targetKeyId,
        activeTime,
        false,
        progressData
      ).catch((err) => {
        console.error('Failed to save progress to DB:', err);
      });
    },
    [
      contentType,
      mediaId,
      itemId,
      item,
      seasonId,
      categoryId,
      seriesItem,
      rawStreamUrl,
    ]
  );

  const saveProgressRef = useRef(saveProgress);
  useEffect(() => {
    saveProgressRef.current = saveProgress;
  }, [saveProgress]);

  const castMetaPayload = useMemo(
    () => ({
      mediaId,
      itemId,
      seriesId:
        item?.series_id || (seriesItem as any)?.id || (contentType === 'series' ? mediaId : null),
      seasonId,
      categoryId,
      seriesTitle: castSeriesTitle || undefined,
      episodeLabel: castEpisodeLabel || undefined,
      poster: mediaPoster,
      isSeries: contentType === 'series' || Boolean(seriesItem),
      series_number: item?.series_number ?? item?.episode_number,
      episodeCardId: item?._episodeCardId || item?.id || itemId || null,
    }),
    [mediaId, itemId, item, seriesItem, contentType, seasonId, categoryId, castSeriesTitle, castEpisodeLabel, mediaPoster]
  );

  const setSubtitleOffset = useCallback(
    (nextOffset: number) => {
      const clamped = Math.round(Math.max(-600, Math.min(600, nextOffset)) * 10) / 10;
      setSubtitleOffsetState(clamped);
      if (isCastingRef.current) {
        const activeExternal = subtitles.find((s: any) => String(s.id) === selectedCaptionTrack) || null;
        reloadCastWithSubtitleRef.current?.(activeExternal, clamped);
      }
    },
    [subtitles, selectedCaptionTrack]
  );

  const adjustSubtitleOffset = useCallback(
    (delta: number) => {
      setSubtitleOffsetState((prev) => {
        const clamped = Math.round(Math.max(-600, Math.min(600, prev + delta)) * 10) / 10;
        if (isCastingRef.current) {
          const activeExternal = subtitles.find((s: any) => String(s.id) === selectedCaptionTrack) || null;
          reloadCastWithSubtitleRef.current?.(activeExternal, clamped);
        }
        return clamped;
      });
    },
    [subtitles, selectedCaptionTrack]
  );

  const addAndSelectOnlineSubtitle = useCallback(
    (sub: { id: string; label: string; src: string; srclang: string }) => {
      setSubtitles((prev) => {
        if (prev.some((s: any) => s.id === sub.id || s.src === sub.src)) {
          return prev;
        }
        return [...prev, sub];
      });
      setSubtitleOffsetState(0);
      setSelectedCaptionTrack(sub.id);
      if (isCastingRef.current) {
        reloadCastWithSubtitleRef.current?.(sub, 0);
      }
    },
    [setSelectedCaptionTrack]
  );

  const {
    isCastAvailable,
    isCasting,
    isAirPlayAvailable,
    promptGoogleCast,
    promptAirPlay,
    stopGoogleCast,
    toggleCastPlayPause,
    seekCastTo,
    setCastVolumeLevel,
    selectCastSubtitleTrack,
    reloadCastWithSubtitle,
    getCastSnapshot,
    castCurrentTime,
    castDuration,
    castPaused,
    castMuted,
    castVolume,
    castSubtitleTracks,
    castActiveTrackId,
    activeCastMeta,
  } = useCastAndAirplay({
    videoRef: playerRef,
    currentTimeRef: localCurrentTimeRef,
    streamUrl,
    rawStreamUrl,
    title: mediaTitle,
    seriesTitle: castSeriesTitle || undefined,
    episodeLabel: castEpisodeLabel || undefined,
    poster: mediaPoster,
    contentType,
    isTizen,
    externalSubtitles: subtitles,
    subtitleOffset,
    castMeta: castMetaPayload,
    onCastProgress: (snap) => {
      castSnapshotRef.current = snap;
      saveProgressRef.current(snap);
    },
    onCastStop: (snap) => {
      if (snap) {
        castSnapshotRef.current = snap;
        if (snap.currentTime > 2) {
          saveProgressRef.current(snap);
          if (contentType !== 'tv') {
            pendingCastResumeTimeRef.current = snap.currentTime;
          }
        }
      }
    },
    onCastEnded: (snap) => {
      castSnapshotRef.current = snap;
      if (contentType === 'series' && episodes.length > 0 && onEpisodeSelect) {
        playNextEpisodeRef.current?.();
      }
    },
  });

  useEffect(() => {
    isCastingRef.current = isCasting;
    reloadCastWithSubtitleRef.current = reloadCastWithSubtitle;
    if (isCasting) {
      castSnapshotRef.current = getCastSnapshot();
    }
  }, [isCasting, castCurrentTime, castDuration, castPaused, getCastSnapshot, reloadCastWithSubtitle]);

  const castDisplayTitle =
    activeCastMeta?.title || mediaTitle;
  const castSubtitleText =
    activeCastMeta?.episodeLabel || castEpisodeLabel || '';

  useEffect(() => {
    if (contentType === 'tv') return;
    const interval = setInterval(() => saveProgressRef.current(), 10000);
    const handleSaveNow = () => saveProgressRef.current();
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') saveProgressRef.current();
    };
    const videoEl = playerRef.current;
    videoEl?.addEventListener('pause', handleSaveNow);
    videoEl?.addEventListener('seeked', handleSaveNow);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleSaveNow);
    return () => {
      clearInterval(interval);
      videoEl?.removeEventListener('pause', handleSaveNow);
      videoEl?.removeEventListener('seeked', handleSaveNow);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleSaveNow);
      saveProgressRef.current();
    };
  }, [contentType, streamUrl, isCasting]);

  const handleBackWithProgress = useCallback(() => {
    saveProgressRef.current?.();
    onBack();
  }, [onBack]);

  // --- Video Element Event Handlers ---
  const handleCanPlay = useCallback(() => {
    const videoEl = playerRef.current;
    if (!videoEl) return;
    setIsRecovering(false);
    setIsBuffering(false);
    isRetrying.current = false;

    if (initialPlaybackState) {
      if (initialPlaybackState.volume !== undefined) {
        videoEl.volume = initialPlaybackState.volume;
        setVolume(initialPlaybackState.volume);
      }
      if (initialPlaybackState.muted !== undefined) {
        videoEl.muted = initialPlaybackState.muted;
        setIsMuted(initialPlaybackState.muted);
      }
    }

    if (pendingCastResumeTimeRef.current !== null && contentType !== 'tv') {
      const resumeAt = pendingCastResumeTimeRef.current;
      pendingCastResumeTimeRef.current = null;
      if (resumeAt > 2 && (!Number.isFinite(videoEl.duration) || resumeAt < videoEl.duration)) {
        try {
          videoEl.currentTime = resumeAt;
          setCurrentTime(resumeAt);
        } catch {
          /* ignore seek errors before metadata */
        }
      }
    }

    if (!hasAutoPlayedRef.current && videoEl.paused) {
      hasAutoPlayedRef.current = true;
      videoEl.play().catch((err) => {
        if (err?.name === 'NotAllowedError') {
          videoEl.muted = true;
          setIsMuted(true);
          videoEl.play().catch(() => {});
        }
      });
    }
  }, [initialPlaybackState, contentType]);

  const handleTimeUpdate = useCallback(() => {
    const videoEl = playerRef.current;
    if (!videoEl) return;

    const time = videoEl.currentTime || 0;
    const dur =
      videoEl.duration && Number.isFinite(videoEl.duration)
        ? videoEl.duration
        : 0;

    setCurrentTime(time);
    setDuration(dur);
    if (videoEl.buffered && videoEl.buffered.length > 0) {
      setBufferedEnd(videoEl.buffered.end(videoEl.buffered.length - 1));
    }

    if (!hasRestoredProgress.current && !hasUserSeekedRef.current && time >= 1) {
      hasRestoredProgress.current = true;
      let targetTime = initialPlaybackState?.currentTime || 0;
      getUserProgress()
        .then((records) => {
          if (hasUserSeekedRef.current) return;
          const record = records.find(
            (r) => r.mediaId === (itemId || mediaId)
          );
          if (record && !record.completed && record.progress > targetTime) {
            targetTime = record.progress;
          }
          if (targetTime > 2 && playerRef.current) {
            playerRef.current.currentTime = targetTime;
            setCurrentTime(targetTime);
          }
        })
        .catch(() => {
          if (!hasUserSeekedRef.current && targetTime > 2 && playerRef.current) {
            playerRef.current.currentTime = targetTime;
            setCurrentTime(targetTime);
          }
        });
    }

    const isNearEnd = dur > 0 && dur - time <= 45 && time / dur >= 0.9;
    if (isNearEnd && contentType === 'series' && episodes.length > 0 && item) {
      const hasNext = Boolean(resolveNextEpisode(episodes, item, itemId));
      setShowNextEpisodeButton((prev) =>
        hasNext && !prev ? true : !hasNext && prev ? false : prev
      );
    } else {
      setShowNextEpisodeButton((prev) => (prev ? false : prev));
    }

    if (time > 2 && Math.abs(time - lastSavedTimeRef.current) >= 30) {
      lastSavedTimeRef.current = time;
      saveProgressRef.current();
    }

    if (dur > 0 && contentType !== 'tv' && time / dur >= 0.95) {
      completePlayback();
    }
  }, [
    contentType,
    initialPlaybackState,
    completePlayback,
    itemId,
    mediaId,
    episodes,
    item,
    resolveNextEpisode,
  ]);

  const handleEnded = useCallback(() => {
    completePlayback();
    if (hasTriggeredNextEpisode.current) return;

    if (episodes.length > 0 && item && onEpisodeSelect) {
      const nextEp = resolveNextEpisode(episodes, item, itemId);
      if (nextEp) {
        hasTriggeredNextEpisode.current = true;
        toast.info(`Playing Next Episode: ${nextEp.name || nextEp.title}`);
        handleEpisodeSelect(nextEp);
        return;
      }

      const curIndex = findCurrentEpisodeIndex(episodes, item, itemId);
      if (
        curIndex !== -1 &&
        curIndex === episodes.length - 1 &&
        onLoadMoreEpisodes
      ) {
        toast.info('Loading next episodes...');
        setPendingNextIndex(curIndex + 1);
        onLoadMoreEpisodes().catch(() => setPendingNextIndex(null));
      }
    }
  }, [
    episodes,
    item,
    itemId,
    onEpisodeSelect,
    handleEpisodeSelect,
    onLoadMoreEpisodes,
    completePlayback,
    resolveNextEpisode,
    findCurrentEpisodeIndex,
  ]);

  // Attach native <video> listeners
  useEffect(() => {
    const videoEl = playerRef.current;
    if (!videoEl) return;

    const onPlay = () => {
      setIsPlaying(true);
      setIsPaused(false);
    };
    const onPause = () => {
      setIsPlaying(false);
      setIsPaused(true);
      saveProgressRef.current();
      if (videoEl.readyState < 3) {
        setTimeout(() => {
          if (videoEl.paused && videoEl.readyState < 3) {
            videoEl.play().catch(() => {});
          }
        }, 1000);
      }
    };
    const onWaiting = () => {
      setIsBuffering(true);
    };
    const onPlaying = () => {
      setIsBuffering(false);
      setIsRecovering(false);
      setIsPlaying(true);
      setIsPaused(false);
    };
    const onStalled = () => {
      if (videoEl.paused) videoEl.play().catch(() => {});
    };
    const onVolumeChange = () => {
      setVolume(videoEl.volume);
      setIsMuted(videoEl.muted);
    };
    const onDurationChange = () => {
      if (videoEl.duration && Number.isFinite(videoEl.duration)) {
        setDuration(videoEl.duration);
      }
    };
    const onNativeError = () => {
      if (!videoEl.getAttribute('src') && !hlsRef.current) return;
      const errCode = videoEl.error?.code;
      if (
        (errCode === 3 || errCode === 4) &&
        !useTranscode &&
        rawStreamUrl &&
        contentType !== 'tv'
      ) {
        toast.info('Switching to compatible stream format...', {
          autoClose: 2000,
        });
        setUseTranscode(true);
        return;
      }
      handleErrorRef.current({ error: videoEl.error });
    };

    videoEl.addEventListener('play', onPlay);
    videoEl.addEventListener('pause', onPause);
    videoEl.addEventListener('waiting', onWaiting);
    videoEl.addEventListener('playing', onPlaying);
    videoEl.addEventListener('canplay', handleCanPlay);
    videoEl.addEventListener('timeupdate', handleTimeUpdate);
    videoEl.addEventListener('durationchange', onDurationChange);
    videoEl.addEventListener('volumechange', onVolumeChange);
    videoEl.addEventListener('stalled', onStalled);
    videoEl.addEventListener('ended', handleEnded);
    videoEl.addEventListener('error', onNativeError);

    return () => {
      videoEl.removeEventListener('play', onPlay);
      videoEl.removeEventListener('pause', onPause);
      videoEl.removeEventListener('waiting', onWaiting);
      videoEl.removeEventListener('playing', onPlaying);
      videoEl.removeEventListener('canplay', handleCanPlay);
      videoEl.removeEventListener('timeupdate', handleTimeUpdate);
      videoEl.removeEventListener('durationchange', onDurationChange);
      videoEl.removeEventListener('volumechange', onVolumeChange);
      videoEl.removeEventListener('stalled', onStalled);
      videoEl.removeEventListener('ended', handleEnded);
      videoEl.removeEventListener('error', onNativeError);
    };
  }, [handleCanPlay, handleTimeUpdate, handleEnded, useTranscode, rawStreamUrl, contentType]);

  const playNextEpisode = useCallback(async () => {
    if (hasTriggeredNextEpisode.current) return;
    if (episodes.length > 0 && item && onEpisodeSelect) {
      const nextEp = resolveNextEpisode(episodes, item, itemId);
      if (nextEp) {
        hasTriggeredNextEpisode.current = true;
        await completePlayback();
        toast.info(`Playing Next Episode: ${nextEp.name || nextEp.title}`);
        handleEpisodeSelect(nextEp);
        return;
      }
      const curIndex = findCurrentEpisodeIndex(episodes, item, itemId);
      if (
        curIndex !== -1 &&
        curIndex === episodes.length - 1 &&
        onLoadMoreEpisodes
      ) {
        toast.info('Loading next episodes...');
        setPendingNextIndex(curIndex + 1);
        onLoadMoreEpisodes().catch(() => setPendingNextIndex(null));
      }
    }
  }, [
    episodes,
    item,
    itemId,
    onEpisodeSelect,
    handleEpisodeSelect,
    onLoadMoreEpisodes,
    completePlayback,
    resolveNextEpisode,
    findCurrentEpisodeIndex,
  ]);

  const playPrevEpisode = useCallback(() => {
    if (hasTriggeredNextEpisode.current) return;
    if (episodes.length > 0 && item && onEpisodeSelect) {
      const curIndex = findCurrentEpisodeIndex(episodes, item, itemId);
      if (curIndex === -1) return;

      const getEpNum = (ep: any) => {
        const numVal = ep.series_number ?? ep.episode_number;
        return numVal !== undefined ? Number(numVal) : NaN;
      };
      let isDescending = false;
      const firstEpNum = getEpNum(episodes[0]);
      const lastEpNum = getEpNum(episodes[episodes.length - 1]);
      if (!isNaN(firstEpNum) && !isNaN(lastEpNum) && episodes.length > 1) {
        isDescending = firstEpNum > lastEpNum;
      }

      const curEpNum = getEpNum(episodes[curIndex]);
      let prevEp = !isNaN(curEpNum)
        ? episodes.find((ep: any) => getEpNum(ep) === curEpNum - 1)
        : null;

      if (!prevEp) {
        const prevIndex = isDescending ? curIndex + 1 : curIndex - 1;
        if (prevIndex >= 0 && prevIndex < episodes.length) {
          prevEp = episodes[prevIndex];
        }
      }

      if (prevEp) {
        hasTriggeredNextEpisode.current = true;
        saveProgress();
        toast.info(`Playing Previous Episode: ${prevEp.name || prevEp.title}`);
        handleEpisodeSelect(prevEp);
      }
    }
  }, [
    episodes,
    item,
    itemId,
    onEpisodeSelect,
    handleEpisodeSelect,
    saveProgress,
    findCurrentEpisodeIndex,
  ]);

  useEffect(() => {
    playNextEpisodeRef.current = playNextEpisode;
  }, [playNextEpisode]);

  const hasNextEpisode = useMemo(() => {
    if (contentType !== 'series' || episodes.length === 0 || !item) return false;
    const nextEp = resolveNextEpisode(episodes, item, itemId);
    if (nextEp) return true;
    const curIndex = findCurrentEpisodeIndex(episodes, item, itemId);
    return (
      curIndex !== -1 &&
      curIndex === episodes.length - 1 &&
      Boolean(onLoadMoreEpisodes)
    );
  }, [contentType, episodes, item, itemId, resolveNextEpisode, findCurrentEpisodeIndex, onLoadMoreEpisodes]);

  const hasPrevEpisode = useMemo(() => {
    if (contentType !== 'series' || episodes.length <= 1 || !item) return false;
    const curIndex = findCurrentEpisodeIndex(episodes, item, itemId);
    if (curIndex === -1) return false;
    const getEpNum = (ep: any) => {
      const numVal = ep.series_number ?? ep.episode_number;
      return numVal !== undefined ? Number(numVal) : NaN;
    };
    const firstEpNum = getEpNum(episodes[0]);
    const lastEpNum = getEpNum(episodes[episodes.length - 1]);
    const isDescending =
      !isNaN(firstEpNum) && !isNaN(lastEpNum) && firstEpNum > lastEpNum;
    const curEpNum = getEpNum(episodes[curIndex]);
    if (!isNaN(curEpNum) && episodes.some((ep: any) => getEpNum(ep) === curEpNum - 1)) {
      return true;
    }
    const prevIndex = isDescending ? curIndex + 1 : curIndex - 1;
    return prevIndex >= 0 && prevIndex < episodes.length;
  }, [contentType, episodes, item, itemId, findCurrentEpisodeIndex]);

  const cycleFitMode = useCallback(() => {
    const FIT_MODES: VideoFitMode[] = ['contain', 'cover', 'fill'];
    setFitMode(
      (curr) => FIT_MODES[(FIT_MODES.indexOf(curr) + 1) % FIT_MODES.length]
    );
  }, []);

  const toggleSettingsMenu = useCallback(() => {
    setIsSettingsMenuOpen((prev) => {
      if (!prev) setActiveSettingsMenu('main');
      return !prev;
    });
  }, []);

  const toggleChannelList = useCallback(() => {
    showControlsAndCursor();
    if (controlsVisible) setShowChannelList(true);
  }, [controlsVisible, showControlsAndCursor]);

  const handleCopyLink = useCallback(async () => {
    if (!rawStreamUrl) return;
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
    if (
      (!epgData ||
        Object.keys(epgData).length === 0 ||
        !epgData[channelInfo.id]) &&
      onEnsureEpg
    ) {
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
    if (previewChannelInfo) showControlsAndCursor();
  }, [previewChannelInfo, showControlsAndCursor]);

  useEffect(() => {
    if (
      pendingNextIndex !== null &&
      episodes &&
      pendingNextIndex < episodes.length
    ) {
      const nextEp = episodes[pendingNextIndex];
      setPendingNextIndex(null);
      if (nextEp) {
        toast.info(`Playing Next Episode: ${nextEp.name || nextEp.title}`);
        handleEpisodeSelect(nextEp);
      }
    }
  }, [episodes, pendingNextIndex, handleEpisodeSelect]);

  const safeReceivers = useMemo(() => receivers || [], [receivers]);
  const noopRefresh = useCallback(() => {}, []);
  const safeRefreshReceivers = refreshReceivers || noopRefresh;

  const value: VideoContextType = useMemo(
    () => ({
      playerRef,
      playerContainerRef,
      settingsMenuRef,

      isPlaying,
      isPaused,
      isBuffering,
      isMuted,
      volume,
      currentTime,
      duration,
      bufferedEnd,
      isFullscreen,
      playbackRate,

      qualities,
      selectedQuality,
      selectQuality,
      audioTracks,
      selectedAudioTrack,
      selectAudioTrack,
      captionTracks,
      selectedCaptionTrack,
      selectCaptionTrack,

      isCastAvailable,
      isCasting,
      isAirPlayAvailable,
      promptGoogleCast,
      promptAirPlay,
      stopGoogleCast,
      toggleCastPlayPause,
      seekCastTo,
      setCastVolumeLevel,
      selectCastSubtitleTrack,
      castCurrentTime,
      castDuration,
      castPaused,
      castMuted,
      castVolume,
      castSubtitleTracks,
      castActiveTrackId,
      activeCastMeta,
      castDisplayTitle,
      castSubtitleText,
      hasNextEpisode,
      hasPrevEpisode,
      subtitleOffset,
      setSubtitleOffset,
      adjustSubtitleOffset,
      isOnlineSubModalOpen,
      setIsOnlineSubModalOpen,
      addAndSelectOnlineSubtitle,
      castSeriesTitle,

      controlsVisible,
      cursorVisible,
      copied,
      useProxy,
      isTooltipVisible,
      focusedIndex,
      showChannelList,
      showEpisodeList,
      seekOverlay,
      volumeOverlay,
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
      receivers: safeReceivers,
      isReceiver: isReceiver || false,
      refreshReceivers: safeRefreshReceivers,

      togglePlay,
      toggleMute,
      changeVolume,
      seekTo,
      toggleFullscreen,
      setPlaybackRate,
      toggleCaptions,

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
      toggleChannelList,
      handleVideoClick: showControlsAndCursor,
      handleMouseMove: showControlsAndCursor,
    }),
    [
      isPlaying,
      isPaused,
      isBuffering,
      isMuted,
      volume,
      currentTime,
      duration,
      bufferedEnd,
      isFullscreen,
      playbackRate,
      qualities,
      selectedQuality,
      selectQuality,
      audioTracks,
      selectedAudioTrack,
      selectAudioTrack,
      captionTracks,
      selectedCaptionTrack,
      selectCaptionTrack,
      isCastAvailable,
      isCasting,
      isAirPlayAvailable,
      promptGoogleCast,
      promptAirPlay,
      stopGoogleCast,
      toggleCastPlayPause,
      seekCastTo,
      setCastVolumeLevel,
      selectCastSubtitleTrack,
      castCurrentTime,
      castDuration,
      castPaused,
      castMuted,
      castVolume,
      castSubtitleTracks,
      castActiveTrackId,
      activeCastMeta,
      castDisplayTitle,
      castSubtitleText,
      hasNextEpisode,
      hasPrevEpisode,
      subtitleOffset,
      setSubtitleOffset,
      adjustSubtitleOffset,
      isOnlineSubModalOpen,
      setIsOnlineSubModalOpen,
      addAndSelectOnlineSubtitle,
      castSeriesTitle,
      controlsVisible,
      cursorVisible,
      copied,
      useProxy,
      isTooltipVisible,
      focusedIndex,
      showChannelList,
      showEpisodeList,
      seekOverlay,
      volumeOverlay,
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
      safeReceivers,
      isReceiver,
      safeRefreshReceivers,
      togglePlay,
      toggleMute,
      changeVolume,
      seekTo,
      toggleFullscreen,
      setPlaybackRate,
      toggleCaptions,
      handleBackWithProgress,
      saveProgress,
      toggleFavorite,
      onNextChannel,
      onPrevChannel,
      onChannelSelect,
      handleEpisodeSelect,
      onLoadMoreEpisodes,
      playNextEpisode,
      playPrevEpisode,
      handleSkipButtonClick,
      dismissStreamError,
      retryPlayback,
      showControlsAndCursor,
      cycleFitMode,
      toggleSettingsMenu,
      handleCopyLink,
      handleProxyToggle,
      handleCast,
      toggleChannelList,
    ]
  );

  useEffect(() => {
    useVideoStore.getState().setVideoContext(value);
  }, [value]);

  useEffect(() => {
    return () => {
      useVideoStore.getState().setVideoContext({ streamUrl: null });
    };
  }, []);

  return (
    <VideoContext.Provider value={value}>{children}</VideoContext.Provider>
  );
};
