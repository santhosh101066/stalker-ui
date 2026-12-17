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

interface UseCastAndAirplayProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  streamUrl?: string | null;
  rawStreamUrl?: string | null;
  title: string;
  poster?: string;
  contentType: 'movie' | 'series' | 'tv';
  isTizen: boolean;
  onCastProgress?: (snapshot: CastPlaybackSnapshot) => void;
  onCastStop?: (snapshot?: CastPlaybackSnapshot) => void;
}

const CAST_SDK_URL =
  'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
const DEFAULT_RECEIVER_APP_ID = 'CC1AD845';

export function useCastAndAirplay({
  videoRef,
  streamUrl,
  rawStreamUrl,
  title,
  poster,
  contentType,
  isTizen,
  onCastProgress,
  onCastStop,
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

  const onCastProgressRef = useRef(onCastProgress);
  onCastProgressRef.current = onCastProgress;
  const onCastStopRef = useRef(onCastStop);
  onCastStopRef.current = onCastStop;
  const castSnapshotRef = useRef<CastPlaybackSnapshot>({
    currentTime: 0,
    duration: 0,
    isPaused: false,
  });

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
    const paused =
      playerState === win.chrome?.cast?.media?.PlayerState?.PAUSED ||
      playerState === win.chrome?.cast?.media?.PlayerState?.IDLE;

    const safeTime = Number.isFinite(estTime) && estTime >= 0 ? estTime : 0;
    const safeDur = Number.isFinite(dur) && dur > 0 ? dur : 0;

    setCastCurrentTime(safeTime);
    if (safeDur > 0) setCastDuration(safeDur);
    setCastPaused(Boolean(paused));

    const snap: CastPlaybackSnapshot = {
      currentTime: safeTime,
      duration: safeDur > 0 ? safeDur : castSnapshotRef.current.duration,
      isPaused: Boolean(paused),
    };
    castSnapshotRef.current = snap;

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
  }, []);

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
  }, [videoRef]);

  // Lazily initialize Google Cast Web Sender SDK on non-Tizen browsers
  useEffect(() => {
    if (isTizen || typeof window === 'undefined') return;

    const win = window as any;
    const initCast = () => {
      try {
        if (!win.cast?.framework || !win.chrome?.cast) return;
        const context = win.cast.framework.CastContext.getInstance();
        context.setOptions({
          receiverApplicationId: DEFAULT_RECEIVER_APP_ID,
          autoJoinPolicy: win.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
        });
        setIsCastAvailable(true);

        const stateListener = (e: any) => {
          const connected =
            e.castState === win.cast.framework.CastState.CONNECTED;
          setIsCasting((prev) => {
            if (prev && !connected) {
              onCastStopRef.current?.(castSnapshotRef.current);
              setCastSubtitleTracks([]);
              setCastActiveTrackId(null);
            }
            return connected;
          });
          if (connected) {
            stopLocalPlayerForCast();
            syncRemoteMediaState();
          }
        };
        context.addEventListener(
          win.cast.framework.CastContextEventType.CAST_STATE_CHANGED,
          stateListener
        );
      } catch (err) {
        console.warn('[GoogleCast] Init skipped:', err);
      }
    };

    if (win.cast?.framework) {
      initCast();
      return;
    }

    win.__onGCastApiAvailable = (isAvailable: boolean) => {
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

    // Chromecast devices must receive an absolute URL reachable on the LAN
    const absoluteUrl = targetUrl.startsWith('http')
      ? targetUrl
      : `${window.location.origin}${targetUrl.startsWith('/') ? '' : '/'}${targetUrl}`;

    try {
      const context = win.cast.framework.CastContext.getInstance();
      await context.requestSession();
      const session = context.getCurrentSession();
      if (!session) return;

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
      if (poster) {
        const absPoster = poster.startsWith('http')
          ? poster
          : `${window.location.origin}${poster.startsWith('/') ? '' : '/'}${poster}`;
        metadata.images = [new win.chrome.cast.Image(absPoster)];
      }
      mediaInfo.metadata = metadata;

      const request = new win.chrome.cast.media.LoadRequest(mediaInfo);
      request.currentTime = videoRef.current?.currentTime || 0;
      request.autoplay = true;

      await session.loadMedia(request);
      stopLocalPlayerForCast();
      setCastPaused(false);
      setCastCurrentTime(request.currentTime || 0);
      castSnapshotRef.current = {
        currentTime: request.currentTime || 0,
        duration: videoRef.current?.duration || 0,
        isPaused: false,
      };
      setIsCasting(true);
      syncRemoteMediaState();
      toast.success(`Casting "${title}" to Chromecast`);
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
  }, [
    streamUrl,
    rawStreamUrl,
    contentType,
    title,
    poster,
    videoRef,
    stopLocalPlayerForCast,
    syncRemoteMediaState,
  ]);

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
    castCurrentTime,
    castDuration,
    castPaused,
    castMuted,
    castVolume,
    castSubtitleTracks,
    castActiveTrackId,
  };
}
