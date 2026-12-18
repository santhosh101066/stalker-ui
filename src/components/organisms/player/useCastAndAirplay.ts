/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useCallback, useRef } from 'react';
import { toast } from 'react-toastify';

export interface CastSubtitleTrack {
  id: number;
  label: string;
  language?: string;
}

export interface CastPlaybackSnapshot {
  currentTime: number;
  duration: number;
  isPaused: boolean;
}

export interface ActiveCastMeta {
  mediaId?: string | null;
  itemId?: string | null;
  seriesId?: string | null;
  seasonId?: string | null;
  categoryId?: string | null;
  contentType: 'movie' | 'series' | 'tv';
  title: string;
  seriesTitle?: string;
  episodeLabel?: string;
  streamUrl: string;
  poster?: string;
  isSeries?: boolean;
  series_number?: number | string;
  episodeCardId?: string | null;
  timestamp: number;
}

export interface CastExternalSubtitle {
  id: string;
  label: string;
  src: string;
  srclang?: string;
}

interface UseCastAndAirplayProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  currentTimeRef?: React.RefObject<number>;
  streamUrl?: string | null;
  rawStreamUrl?: string | null;
  title: string;
  seriesTitle?: string;
  episodeLabel?: string;
  poster?: string;
  contentType: 'movie' | 'series' | 'tv';
  isTizen: boolean;
  externalSubtitles?: CastExternalSubtitle[];
  subtitleOffset?: number;
  castMeta?: Omit<ActiveCastMeta, 'streamUrl' | 'timestamp' | 'title' | 'contentType'>;
  onCastProgress?: (snapshot: CastPlaybackSnapshot) => void;
  onCastStop?: (snapshot?: CastPlaybackSnapshot) => void;
  onCastEnded?: (snapshot: CastPlaybackSnapshot) => void;
}

const CAST_SDK_URL =
  'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
const DEFAULT_RECEIVER_APP_ID = 'CC1AD845';
const ACTIVE_CAST_STORAGE_KEY = 'stalker_active_cast';

function readStoredCastMeta(): ActiveCastMeta | null {
  try {
    const raw = localStorage.getItem(ACTIVE_CAST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.title) {
      return parsed as ActiveCastMeta;
    }
  } catch {
    /* ignore storage errors */
  }
  return null;
}

function writeStoredCastMeta(meta: ActiveCastMeta | null): void {
  try {
    if (!meta) {
      localStorage.removeItem(ACTIVE_CAST_STORAGE_KEY);
    } else {
      localStorage.setItem(ACTIVE_CAST_STORAGE_KEY, JSON.stringify(meta));
    }
  } catch {
    /* ignore storage errors */
  }
}

function toAbsoluteUrl(url: string): string {
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;
}

function withSubtitleOffset(src: string, offsetSeconds: number): string {
  const abs = toAbsoluteUrl(src);
  if (!abs.includes('/api/v2/subtitles/vtt')) return abs;
  try {
    const u = new URL(abs);
    if (offsetSeconds && Number.isFinite(offsetSeconds)) {
      u.searchParams.set('offset', String(offsetSeconds));
    } else {
      u.searchParams.delete('offset');
    }
    return u.toString();
  } catch {
    return abs;
  }
}

export function useCastAndAirplay({
  videoRef,
  currentTimeRef,
  streamUrl,
  rawStreamUrl,
  title,
  seriesTitle,
  episodeLabel,
  poster,
  contentType,
  isTizen,
  externalSubtitles = [],
  subtitleOffset = 0,
  castMeta,
  onCastProgress,
  onCastStop,
  onCastEnded,
}: UseCastAndAirplayProps) {
  const [isCastAvailable, setIsCastAvailable] = useState(false);
  const [isCasting, setIsCasting] = useState(false);
  const [isAirPlayAvailable, setIsAirPlayAvailable] = useState(false);
  const [castCurrentTime, setCastCurrentTime] = useState(0);
  const [castDuration, setCastDuration] = useState(0);
  const [castPaused, setCastPaused] = useState(false);
  const [castMuted, setCastMuted] = useState(false);
  const [castVolume, setCastVolume] = useState(1);
  const [castSubtitleTracks, setCastSubtitleTracks] = useState<CastSubtitleTrack[]>([]);
  const [castActiveTrackId, setCastActiveTrackId] = useState<number | null>(null);
  const [activeCastMeta, setActiveCastMeta] = useState<ActiveCastMeta | null>(null);

  const onCastProgressRef = useRef(onCastProgress);
  onCastProgressRef.current = onCastProgress;
  const onCastStopRef = useRef(onCastStop);
  onCastStopRef.current = onCastStop;
  const onCastEndedRef = useRef(onCastEnded);
  onCastEndedRef.current = onCastEnded;

  const castSnapshotRef = useRef<CastPlaybackSnapshot>({
    currentTime: 0,
    duration: 0,
    isPaused: false,
  });
  const lastLoadedUrlRef = useRef<string | null>(null);
  const finishedContentIdRef = useRef<string | null>(null);
  const isLoadingMediaRef = useRef(false);

  const stopLocalPlayerForCast = useCallback(() => {
    const videoEl = videoRef.current as any;
    if (!videoEl) return;
    try {
      videoEl.pause?.();
      if (videoEl.__hlsInstance) {
        videoEl.__hlsInstance.destroy?.();
        videoEl.__hlsInstance = null;
      }
      videoEl.removeAttribute('src');
      videoEl.load?.();
    } catch {
      /* ignore */
    }
  }, [videoRef]);

  const buildActiveMeta = useCallback(
    (absoluteUrl: string): ActiveCastMeta => ({
      ...castMeta,
      contentType,
      title,
      seriesTitle,
      episodeLabel,
      streamUrl: absoluteUrl,
      poster: poster ? toAbsoluteUrl(poster) : undefined,
      timestamp: Date.now(),
    }),
    [castMeta, contentType, title, seriesTitle, episodeLabel, poster]
  );

  const syncRemoteMediaState = useCallback(() => {
    const win = window as any;
    const context = win.cast?.framework?.CastContext?.getInstance?.();
    const session = context?.getCurrentSession?.();
    const mediaSession = session?.getMediaSession?.();
    if (!mediaSession) return;

    const estTime =
      typeof mediaSession.getEstimatedTime === 'function'
        ? mediaSession.getEstimatedTime()
        : mediaSession.currentTime || 0;
    const dur = mediaSession.media?.duration || mediaSession.duration || 0;
    const playerState = mediaSession.playerState;
    const idleReason = mediaSession.idleReason;
    const paused =
      playerState === win.chrome?.cast?.media?.PlayerState?.PAUSED ||
      playerState === win.chrome?.cast?.media?.PlayerState?.IDLE;

    const safeTime = Number.isFinite(estTime) && estTime >= 0 ? estTime : 0;
    const safeDur = Number.isFinite(dur) && dur > 0 ? dur : 0;

    setCastCurrentTime(safeTime);
    if (safeDur > 0) setCastDuration(safeDur);
    setCastPaused(Boolean(paused));

    // Sync mute/volume from session if exposed
    try {
      if (typeof session.getVolume === 'function') {
        const vol = session.getVolume();
        if (typeof vol === 'number' && Number.isFinite(vol)) {
          setCastVolume(Math.max(0, Math.min(1, vol)));
        }
      }
      if (typeof session.isMute === 'function') {
        setCastMuted(Boolean(session.isMute()));
      }
    } catch {
      /* ignore */
    }

    const snap: CastPlaybackSnapshot = {
      currentTime: safeTime,
      duration: safeDur > 0 ? safeDur : castSnapshotRef.current.duration,
      isPaused: Boolean(paused),
    };
    castSnapshotRef.current = snap;

    // Restore activeCastMeta from receiver customData (or localStorage) if missing
    const customData = mediaSession.media?.customData;
    if (customData && typeof customData === 'object' && customData.title) {
      setActiveCastMeta((prev) => {
        if (prev?.streamUrl === customData.streamUrl && prev?.title === customData.title) {
          return prev;
        }
        const restored = customData as ActiveCastMeta;
        writeStoredCastMeta(restored);
        return restored;
      });
    } else if (!activeCastMeta) {
      const stored = readStoredCastMeta();
      if (stored) {
        setActiveCastMeta(stored);
      }
    }

    const loadedContentId = mediaSession.media?.contentId;
    if (loadedContentId && typeof loadedContentId === 'string') {
      lastLoadedUrlRef.current = loadedContentId;
    }

    const tracks = Array.isArray(mediaSession.media?.tracks)
      ? mediaSession.media.tracks
          .filter((t: any) => String(t?.type || '').toUpperCase() === 'TEXT')
          .map((t: any, idx: number) => ({
            id: Number(t.trackId ?? idx + 1),
            label: String(t.name || t.language || `Subtitle ${idx + 1}`),
            language: t.language ? String(t.language) : undefined,
          }))
      : [];
    setCastSubtitleTracks(tracks);

    const activeIds: number[] = Array.isArray(mediaSession.activeTrackIds)
      ? mediaSession.activeTrackIds
      : [];
    const matchedSub = tracks.find((t: CastSubtitleTrack) => activeIds.includes(t.id));
    setCastActiveTrackId(matchedSub ? matchedSub.id : null);

    // Detect natural end of Cast media (once per loaded item) to auto-play next episode
    const isFinished =
      playerState === win.chrome?.cast?.media?.PlayerState?.IDLE &&
      idleReason === 'FINISHED';
    const mediaKey = String(loadedContentId || lastLoadedUrlRef.current || '');
    if (
      isFinished &&
      !isLoadingMediaRef.current &&
      mediaKey &&
      finishedContentIdRef.current !== mediaKey
    ) {
      finishedContentIdRef.current = mediaKey;
      onCastEndedRef.current?.(snap);
    }
  }, [activeCastMeta]);

  const loadMediaOnSession = useCallback(
    async (
      session: any,
      targetUrl: string,
      startTime: number,
      showToast = false,
      overrideSub?: CastExternalSubtitle | null,
      overrideOffset?: number
    ) => {
      const win = window as any;
      if (!session || !win.chrome?.cast) return;

      const absoluteUrl = toAbsoluteUrl(targetUrl);
      const isHls =
        absoluteUrl.toLowerCase().includes('.m3u8') ||
        (rawStreamUrl || '').toLowerCase().includes('.m3u8') ||
        contentType === 'tv';

      const mediaInfo = new win.chrome.cast.media.MediaInfo(
        absoluteUrl,
        isHls ? 'application/x-mpegurl' : 'video/mp4'
      );
      mediaInfo.streamType =
        contentType === 'tv'
          ? win.chrome.cast.media.StreamType.LIVE
          : win.chrome.cast.media.StreamType.BUFFERED;

      const metadata = new win.chrome.cast.media.GenericMediaMetadata();
      metadata.title = title;
      if (seriesTitle && episodeLabel && title !== seriesTitle) {
        metadata.subtitle = seriesTitle;
      }
      if (poster) {
        metadata.images = [new win.chrome.cast.Image(toAbsoluteUrl(poster))];
      }
      mediaInfo.metadata = metadata;

      // Attach external WebVTT subtitle tracks (including online SubDL tracks with server-side offset)
      const effectiveOffset = overrideOffset !== undefined ? overrideOffset : subtitleOffset;
      const mergedSubs: CastExternalSubtitle[] = [...externalSubtitles];
      if (overrideSub && !mergedSubs.some((s) => s.id === overrideSub.id || s.src === overrideSub.src)) {
        mergedSubs.push(overrideSub);
      }

      const castTracks: any[] = [];
      let activeTrackIdForRequest: number | null = null;
      mergedSubs.forEach((sub, idx) => {
        if (!sub?.src) return;
        const trackNum = idx + 1;
        const track = new win.chrome.cast.media.Track(
          trackNum,
          win.chrome.cast.media.TrackType.TEXT
        );
        track.trackContentId = withSubtitleOffset(sub.src, effectiveOffset);
        track.trackContentType = 'text/vtt';
        track.subtype = win.chrome.cast.media.TextTrackType.SUBTITLES;
        track.name = sub.label || `Subtitle ${trackNum}`;
        if (sub.srclang) track.language = sub.srclang;
        castTracks.push(track);

        if (overrideSub && (sub.id === overrideSub.id || sub.src === overrideSub.src)) {
          activeTrackIdForRequest = trackNum;
        }
      });

      if (castTracks.length > 0) {
        mediaInfo.tracks = castTracks;
      }

      const meta = buildActiveMeta(absoluteUrl);
      mediaInfo.customData = meta;

      const request = new win.chrome.cast.media.LoadRequest(mediaInfo);
      request.currentTime = Number.isFinite(startTime) && startTime > 0 ? startTime : 0;
      request.autoplay = true;
      if (activeTrackIdForRequest !== null) {
        request.activeTrackIds = [activeTrackIdForRequest];
      }

      isLoadingMediaRef.current = true;
      finishedContentIdRef.current = null;
      lastLoadedUrlRef.current = absoluteUrl;
      try {
        await session.loadMedia(request);
        stopLocalPlayerForCast();
        setCastPaused(false);
        setCastCurrentTime(request.currentTime || 0);
        if (contentType !== 'tv') {
          setCastDuration(0);
        }
        castSnapshotRef.current = {
          currentTime: request.currentTime || 0,
          duration: videoRef.current?.duration || castSnapshotRef.current.duration || 0,
          isPaused: false,
        };
        setActiveCastMeta(meta);
        writeStoredCastMeta(meta);
        setIsCasting(true);
        syncRemoteMediaState();
        if (showToast) {
          toast.success(`Casting "${title}" to Chromecast`);
        }
      } finally {
        isLoadingMediaRef.current = false;
      }
    },
    [
      rawStreamUrl,
      contentType,
      title,
      seriesTitle,
      episodeLabel,
      poster,
      externalSubtitles,
      subtitleOffset,
      buildActiveMeta,
      videoRef,
      stopLocalPlayerForCast,
      syncRemoteMediaState,
    ]
  );

  // Poll & report Cast progress to Continue Watching while casting
  useEffect(() => {
    if (!isCasting) return;
    syncRemoteMediaState();

    const pollTimer = setInterval(() => {
      syncRemoteMediaState();
      if (castSnapshotRef.current.currentTime > 2) {
        onCastProgressRef.current?.(castSnapshotRef.current);
      }
    }, 5000);

    return () => {
      clearInterval(pollTimer);
    };
  }, [isCasting, syncRemoteMediaState]);

  // Auto-load a new episode/stream onto the existing Cast session when streamUrl changes
  useEffect(() => {
    if (!isCasting || isTizen || typeof window === 'undefined') return;
    const targetUrl = streamUrl || rawStreamUrl;
    if (!targetUrl) return;
    const absoluteUrl = toAbsoluteUrl(targetUrl);
    if (absoluteUrl === lastLoadedUrlRef.current || isLoadingMediaRef.current) {
      return;
    }

    const win = window as any;
    const session = win.cast?.framework?.CastContext?.getInstance?.()?.getCurrentSession?.();
    if (!session) return;

    loadMediaOnSession(session, targetUrl, 0, true).catch((err) => {
      console.warn('[GoogleCast] Failed to load next stream on active session:', err);
      toast.error(`Cast failed: ${err?.description || err?.message || String(err)}`);
    });
  }, [isCasting, isTizen, streamUrl, rawStreamUrl, loadMediaOnSession]);

  // Detect Safari AirPlay capability on the <video> element
  useEffect(() => {
    const videoEl = videoRef.current as any;
    if (!videoEl) return;

    if (typeof videoEl.webkitShowPlaybackTargetPicker === 'function') {
      setIsAirPlayAvailable(true);
    }

    const handleTargetAvailable = (event: any) => {
      if (event?.availability === 'available') {
        setIsAirPlayAvailable(true);
      }
    };
    videoEl.addEventListener(
      'webkitplaybacktargetavailabilitychanged',
      handleTargetAvailable
    );
    return () => {
      videoEl.removeEventListener(
        'webkitplaybacktargetavailabilitychanged',
        handleTargetAvailable
      );
    };
  }, [videoRef, isCasting]);

  // Lazily initialize Google Cast Web Sender SDK & auto-rejoin existing sessions
  useEffect(() => {
    if (isTizen || typeof window === 'undefined') return;

    const win = window as any;
    const handleConnected = () => {
      stopLocalPlayerForCast();
      setIsCasting(true);
      const stored = readStoredCastMeta();
      if (stored) {
        setActiveCastMeta((prev) => prev || stored);
      }
      syncRemoteMediaState();
    };

    const handleDisconnected = () => {
      setIsCasting((prev) => {
        if (prev) {
          onCastStopRef.current?.(castSnapshotRef.current);
          setCastSubtitleTracks([]);
          setCastActiveTrackId(null);
          setActiveCastMeta(null);
          lastLoadedUrlRef.current = null;
          finishedContentIdRef.current = null;
          writeStoredCastMeta(null);
        }
        return false;
      });
    };

    const initCast = () => {
      try {
        if (!win.cast?.framework || !win.chrome?.cast) return;
        const context = win.cast.framework.CastContext.getInstance();
        context.setOptions({
          receiverApplicationId: DEFAULT_RECEIVER_APP_ID,
          autoJoinPolicy: win.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
        });
        setIsCastAvailable(true);

        // Immediately attach if a Cast session is already active (e.g., returning after closing the app)
        const currentState = context.getCastState?.();
        const existingSession = context.getCurrentSession?.();
        if (
          currentState === win.cast.framework.CastState.CONNECTED ||
          existingSession
        ) {
          handleConnected();
        }

        const stateListener = (e: any) => {
          const connected =
            e.castState === win.cast.framework.CastState.CONNECTED;
          if (connected) {
            handleConnected();
          } else {
            handleDisconnected();
          }
        };
        context.addEventListener(
          win.cast.framework.CastContextEventType.CAST_STATE_CHANGED,
          stateListener
        );

        const sessionListener = (e: any) => {
          const sessionState = e?.sessionState;
          const SessionState = win.cast.framework.SessionState;
          if (
            sessionState === SessionState?.SESSION_RESUMED ||
            sessionState === SessionState?.SESSION_STARTED
          ) {
            handleConnected();
          } else if (sessionState === SessionState?.SESSION_ENDED) {
            handleDisconnected();
          }
        };
        context.addEventListener(
          win.cast.framework.CastContextEventType.SESSION_STATE_CHANGED,
          sessionListener
        );
      } catch (err) {
        console.warn('[GoogleCast] Init skipped:', err);
      }
    };

    if (win.cast?.framework) {
      initCast();
      return;
    }

    const prevHandler = win.__onGCastApiAvailable;
    win.__onGCastApiAvailable = (isAvailable: boolean) => {
      if (typeof prevHandler === 'function') prevHandler(isAvailable);
      if (isAvailable) initCast();
    };

    if (!document.querySelector(`script[src="${CAST_SDK_URL}"]`)) {
      const script = document.createElement('script');
      script.src = CAST_SDK_URL;
      script.async = true;
      script.onerror = () => {
        console.warn('[GoogleCast] Failed to load Cast SDK');
      };
      document.head.appendChild(script);
    }
  }, [isTizen, stopLocalPlayerForCast, syncRemoteMediaState]);

  const promptGoogleCast = useCallback(async () => {
    const win = window as any;
    if (!win.cast?.framework || !win.chrome?.cast) {
      toast.info('Google Cast is only supported in Chrome / Cast-enabled browsers.');
      return;
    }

    const targetUrl = streamUrl || rawStreamUrl;
    if (!targetUrl) {
      toast.error('No active stream URL to cast.');
      return;
    }

    // Capture playback position BEFORE requestSession() so CAST_STATE_CHANGED
    // unmounting/resetting <video> can never overwrite startTime with 0.
    const capturedStartTime =
      (videoRef.current?.currentTime && Number.isFinite(videoRef.current.currentTime)
        ? videoRef.current.currentTime
        : 0) ||
      (currentTimeRef?.current && Number.isFinite(currentTimeRef.current)
        ? currentTimeRef.current
        : 0) ||
      castSnapshotRef.current.currentTime ||
      0;

    try {
      const context = win.cast.framework.CastContext.getInstance();
      let session = context.getCurrentSession();
      if (!session) {
        await context.requestSession();
        session = context.getCurrentSession();
      }
      if (!session) return;

      await loadMediaOnSession(session, targetUrl, capturedStartTime, true);
    } catch (err: any) {
      const code = err?.code || err;
      if (code === 'cancel') return;
      if (code === 'timeout') {
        toast.error('Google Cast connection timed out.');
      } else if (code === 'receiver_unavailable') {
        toast.info('No Google Cast devices found on your network.');
      } else {
        toast.error(`Cast failed: ${err?.description || err?.message || String(err)}`);
      }
    }
  }, [streamUrl, rawStreamUrl, videoRef, currentTimeRef, loadMediaOnSession]);

  const reloadCastWithSubtitle = useCallback(
    async (sub: CastExternalSubtitle | null, nextOffset?: number) => {
      const win = window as any;
      const session = win.cast?.framework?.CastContext?.getInstance?.()?.getCurrentSession?.();
      const targetUrl = streamUrl || rawStreamUrl;
      if (!session || !targetUrl) return;
      const resumeAt = castSnapshotRef.current.currentTime || 0;
      try {
        await loadMediaOnSession(session, targetUrl, resumeAt, false, sub, nextOffset);
      } catch (err) {
        console.warn('[GoogleCast] Failed to reload media with subtitle/offset:', err);
        toast.warn('Could not apply subtitle update on Chromecast.');
      }
    },
    [streamUrl, rawStreamUrl, loadMediaOnSession]
  );

  const promptAirPlay = useCallback(() => {
    const videoEl = videoRef.current as any;
    if (videoEl && typeof videoEl.webkitShowPlaybackTargetPicker === 'function') {
      try {
        videoEl.webkitShowPlaybackTargetPicker();
      } catch (err) {
        console.warn('[AirPlay] Picker error:', err);
        toast.error('Unable to open AirPlay picker.');
      }
    } else {
      toast.info('AirPlay is only available in Safari on Apple devices.');
    }
  }, [videoRef]);

  const toggleCastPlayPause = useCallback(async () => {
    const win = window as any;
    const session = win.cast?.framework?.CastContext?.getInstance?.()?.getCurrentSession?.();
    const mediaSession = session?.getMediaSession?.();
    if (!mediaSession) return;
    try {
      if (castPaused) {
        await new Promise<void>((resolve, reject) => {
          mediaSession.play(null, () => resolve(), (err: any) => reject(err));
        });
        setCastPaused(false);
        castSnapshotRef.current = { ...castSnapshotRef.current, isPaused: false };
      } else {
        await new Promise<void>((resolve, reject) => {
          mediaSession.pause(null, () => resolve(), (err: any) => reject(err));
        });
        setCastPaused(true);
        syncRemoteMediaState();
        onCastProgressRef.current?.(castSnapshotRef.current);
      }
    } catch (err) {
      console.warn('[GoogleCast] Play/Pause toggle failed:', err);
    }
  }, [castPaused, syncRemoteMediaState]);

  const seekCastTo = useCallback(async (seconds: number) => {
    const win = window as any;
    const session = win.cast?.framework?.CastContext?.getInstance?.()?.getCurrentSession?.();
    const mediaSession = session?.getMediaSession?.();
    if (!mediaSession || !win.chrome?.cast) return;
    const clamped = Math.max(0, seconds);
    const req = new win.chrome.cast.media.SeekRequest();
    req.currentTime = clamped;
    try {
      await new Promise<void>((resolve, reject) => {
        mediaSession.seek(req, () => resolve(), (err: any) => reject(err));
      });
      setCastCurrentTime(clamped);
      castSnapshotRef.current = { ...castSnapshotRef.current, currentTime: clamped };
      onCastProgressRef.current?.(castSnapshotRef.current);
    } catch (err) {
      console.warn('[GoogleCast] Seek failed:', err);
    }
  }, []);

  const setCastVolumeLevel = useCallback(async (nextVol: number, nextMuted?: boolean) => {
    const win = window as any;
    const session = win.cast?.framework?.CastContext?.getInstance?.()?.getCurrentSession?.();
    if (!session) return;
    const clamped = Math.max(0, Math.min(1, nextVol));
    const muted = nextMuted !== undefined ? nextMuted : castMuted;
    try {
      if (typeof session.setMute === 'function' && nextMuted !== undefined) {
        await session.setMute(muted);
      }
      if (typeof session.setVolume === 'function') {
        await session.setVolume(clamped);
      }
      setCastVolume(clamped);
      setCastMuted(muted);
    } catch (err) {
      console.warn('[GoogleCast] Volume update failed:', err);
    }
  }, [castMuted]);

  const selectCastSubtitleTrack = useCallback(async (trackId: number | null) => {
    const win = window as any;
    const session = win.cast?.framework?.CastContext?.getInstance?.()?.getCurrentSession?.();
    const mediaSession = session?.getMediaSession?.();
    if (!mediaSession || !win.chrome?.cast) {
      toast.info('Receiver does not expose active subtitle tracks for this stream.');
      return;
    }
    const existingActive: number[] = Array.isArray(mediaSession.activeTrackIds)
      ? mediaSession.activeTrackIds.filter(
          (id: number) => !castSubtitleTracks.some((t) => t.id === id)
        )
      : [];
    const activeTrackIds = trackId !== null ? [...existingActive, trackId] : existingActive;
    const req = new win.chrome.cast.media.EditTracksInfoRequest(activeTrackIds);
    try {
      await new Promise<void>((resolve, reject) => {
        mediaSession.editTracksInfo(req, () => resolve(), (err: any) => reject(err));
      });
      setCastActiveTrackId(trackId);
      toast.info(trackId !== null ? 'Cast subtitle track enabled' : 'Cast subtitles turned off');
    } catch (err) {
      console.warn('[GoogleCast] Subtitle track change failed:', err);
      toast.warn('Could not switch subtitle track on this Cast receiver.');
    }
  }, [castSubtitleTracks]);

  const stopGoogleCast = useCallback(() => {
    const win = window as any;
    const snap = castSnapshotRef.current;
    if (snap.currentTime > 2) {
      onCastStopRef.current?.(snap);
    }
    try {
      const context = win.cast?.framework?.CastContext?.getInstance?.();
      context?.endCurrentSession?.(true);
    } catch {
      /* ignore */
    }
    setIsCasting(false);
    setCastSubtitleTracks([]);
    setCastActiveTrackId(null);
    setActiveCastMeta(null);
    lastLoadedUrlRef.current = null;
    finishedContentIdRef.current = null;
    writeStoredCastMeta(null);
  }, []);

  const getCastSnapshot = useCallback((): CastPlaybackSnapshot => {
    return castSnapshotRef.current;
  }, []);

  return {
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
  };
}
