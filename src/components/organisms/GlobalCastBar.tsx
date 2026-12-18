/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Cast, Pause, Play, Square } from 'lucide-react';
import { saveUserProgress } from '@/services/services';
import type { ActiveCastMeta } from '@/components/organisms/player/useCastAndAirplay';

const CAST_SDK_URL =
  'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
const DEFAULT_RECEIVER_APP_ID = 'CC1AD845';
const ACTIVE_CAST_STORAGE_KEY = 'stalker_active_cast';

interface GlobalCastBarProps {
  isTizen: boolean;
  hidden?: boolean;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function readStoredMeta(): ActiveCastMeta | null {
  try {
    const raw = localStorage.getItem(ACTIVE_CAST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.title) {
      return parsed as ActiveCastMeta;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export const GlobalCastBar: React.FC<GlobalCastBarProps> = ({
  isTizen,
  hidden = false,
}) => {
  const [isConnected, setIsConnected] = useState(false);
  const [title, setTitle] = useState('Chromecast');
  const [contentType, setContentType] = useState<'movie' | 'series' | 'tv'>('movie');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const metaRef = useRef<ActiveCastMeta | null>(null);
  const lastSavedSecRef = useRef<number>(0);

  const persistProgress = useCallback(
    (meta: ActiveCastMeta | null, time: number, dur: number) => {
      if (!meta || meta.contentType === 'tv') return;
      if (!dur || dur <= 0 || time <= 2) return;
      if (time / dur >= 0.97) return;
      const targetId = String(
        meta.itemId && meta.itemId !== meta.mediaId
          ? meta.itemId
          : meta.mediaId || meta.itemId || ''
      );
      if (!targetId) return;
      if (Math.abs(time - lastSavedSecRef.current) < 4) return;
      lastSavedSecRef.current = time;

      const cleanTitle = String(meta.seriesTitle || meta.title || '')
        .replace(/(?:\s*[-–—:]\s*(?:S\d+\s*)?(?:E|Ep|Episode)\s*\d+)+\s*$/i, '')
        .trim();

      saveUserProgress(targetId, time, false, {
        id: targetId,
        playbackFileId: meta.itemId || meta.mediaId || targetId,
        mediaId: meta.mediaId || targetId,
        movieId: meta.seriesId || meta.mediaId || targetId,
        series_id: meta.seriesId || undefined,
        itemId: meta.itemId || targetId,
        episodeId: meta.episodeCardId || meta.itemId || targetId,
        seasonId: meta.seasonId,
        categoryId: meta.categoryId,
        type: meta.isSeries ? 'series' : meta.contentType,
        title: cleanTitle,
        currentTime: time,
        duration: dur,
        progressPercent: Math.round((time / dur) * 100),
        timestamp: Date.now(),
        name: cleanTitle,
        episodeTitle: meta.episodeLabel || meta.title,
        screenshot_uri: meta.poster || '',
        is_series: meta.isSeries ? 1 : 0,
        series_number: meta.series_number,
        episodeCardId: meta.episodeCardId || meta.itemId || targetId,
      }).catch(() => {});
    },
    []
  );

  const syncFromReceiver = useCallback(() => {
    const win = window as any;
    const context = win.cast?.framework?.CastContext?.getInstance?.();
    const session = context?.getCurrentSession?.();
    const mediaSession = session?.getMediaSession?.();
    if (!session) {
      setIsConnected(false);
      return;
    }

    setIsConnected(true);
    if (!mediaSession) {
      const stored = readStoredMeta();
      if (stored) {
        metaRef.current = stored;
        setTitle(stored.title);
        setContentType(stored.contentType);
      }
      return;
    }

    const customData = mediaSession.media?.customData;
    const meta: ActiveCastMeta | null =
      customData && typeof customData === 'object' && customData.title
        ? (customData as ActiveCastMeta)
        : readStoredMeta();
    if (meta) {
      metaRef.current = meta;
      setTitle(meta.title);
      setContentType(meta.contentType);
    } else if (mediaSession.media?.metadata?.title) {
      setTitle(String(mediaSession.media.metadata.title));
    }

    const estTime =
      typeof mediaSession.getEstimatedTime === 'function'
        ? mediaSession.getEstimatedTime()
        : mediaSession.currentTime || 0;
    const dur = mediaSession.media?.duration || mediaSession.duration || 0;
    const paused =
      mediaSession.playerState === win.chrome?.cast?.media?.PlayerState?.PAUSED ||
      mediaSession.playerState === win.chrome?.cast?.media?.PlayerState?.IDLE;

    const safeTime = Number.isFinite(estTime) && estTime >= 0 ? estTime : 0;
    const safeDur = Number.isFinite(dur) && dur > 0 ? dur : 0;
    setCurrentTime(safeTime);
    setDuration(safeDur);
    setIsPaused(Boolean(paused));

    persistProgress(metaRef.current, safeTime, safeDur);
  }, [persistProgress]);

  useEffect(() => {
    if (isTizen || typeof window === 'undefined') return;
    const win = window as any;

    const init = () => {
      try {
        if (!win.cast?.framework || !win.chrome?.cast) return;
        const context = win.cast.framework.CastContext.getInstance();
        context.setOptions({
          receiverApplicationId: DEFAULT_RECEIVER_APP_ID,
          autoJoinPolicy: win.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
        });

        const state = context.getCastState?.();
        if (
          state === win.cast.framework.CastState.CONNECTED ||
          context.getCurrentSession?.()
        ) {
          syncFromReceiver();
        }

        const onState = (e: any) => {
          const connected =
            e.castState === win.cast.framework.CastState.CONNECTED;
          setIsConnected(connected);
          if (connected) {
            syncFromReceiver();
          } else {
            metaRef.current = null;
          }
        };
        context.addEventListener(
          win.cast.framework.CastContextEventType.CAST_STATE_CHANGED,
          onState
        );

        const onSession = (e: any) => {
          const SessionState = win.cast.framework.SessionState;
          if (
            e?.sessionState === SessionState?.SESSION_RESUMED ||
            e?.sessionState === SessionState?.SESSION_STARTED
          ) {
            syncFromReceiver();
          } else if (e?.sessionState === SessionState?.SESSION_ENDED) {
            setIsConnected(false);
            metaRef.current = null;
          }
        };
        context.addEventListener(
          win.cast.framework.CastContextEventType.SESSION_STATE_CHANGED,
          onSession
        );
      } catch {
        /* ignore Cast init errors */
      }
    };

    if (win.cast?.framework) {
      init();
      return;
    }

    const prevHandler = win.__onGCastApiAvailable;
    win.__onGCastApiAvailable = (isAvailable: boolean) => {
      if (typeof prevHandler === 'function') prevHandler(isAvailable);
      if (isAvailable) init();
    };

    if (!document.querySelector(`script[src="${CAST_SDK_URL}"]`)) {
      const script = document.createElement('script');
      script.src = CAST_SDK_URL;
      script.async = true;
      document.head.appendChild(script);
    }
  }, [isTizen, syncFromReceiver]);

  useEffect(() => {
    if (!isConnected) return;
    syncFromReceiver();
    const timer = setInterval(syncFromReceiver, 5000);
    return () => clearInterval(timer);
  }, [isConnected, syncFromReceiver]);

  const handleTogglePlayPause = useCallback(() => {
    const win = window as any;
    const session = win.cast?.framework?.CastContext?.getInstance?.()?.getCurrentSession?.();
    const mediaSession = session?.getMediaSession?.();
    if (!mediaSession) return;
    if (isPaused) {
      mediaSession.play(null, () => setIsPaused(false), () => {});
    } else {
      mediaSession.pause(null, () => {
        setIsPaused(true);
        syncFromReceiver();
      }, () => {});
    }
  }, [isPaused, syncFromReceiver]);

  const handleStop = useCallback(() => {
    const win = window as any;
    persistProgress(metaRef.current, currentTime, duration);
    try {
      const context = win.cast?.framework?.CastContext?.getInstance?.();
      context?.endCurrentSession?.(true);
    } catch {
      /* ignore */
    }
    try {
      localStorage.removeItem(ACTIVE_CAST_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    setIsConnected(false);
    metaRef.current = null;
  }, [currentTime, duration, persistProgress]);

  if (isTizen || hidden || !isConnected) {
    return null;
  }

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      data-global-cast-bar="true"
      className="fixed bottom-4 left-1/2 z-40 w-[94%] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-emerald-500/30 bg-zinc-900 text-white shadow-2xl shadow-black/80"
    >
      {contentType !== 'tv' && (
        <div className="h-1 w-full bg-zinc-800">
          <div
            className="h-full bg-emerald-400 transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <Cast className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                {contentType === 'tv' ? 'Casting Live' : 'Casting'}
              </span>
            </div>
            <p className="truncate text-sm font-semibold text-white">{title}</p>
            {contentType !== 'tv' && duration > 0 && (
              <p className="text-[11px] tabular-nums text-zinc-400">
                {formatTime(currentTime)} / {formatTime(duration)}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-label={isPaused ? 'Resume Chromecast' : 'Pause Chromecast'}
            onClick={handleTogglePlayPause}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-zinc-950 transition-colors hover:bg-emerald-400"
          >
            {isPaused ? (
              <Play className="ml-0.5 h-4 w-4 fill-current" />
            ) : (
              <Pause className="h-4 w-4 fill-current" />
            )}
          </button>
          <button
            type="button"
            aria-label="Stop Casting"
            onClick={handleStop}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-zinc-800 text-zinc-200 transition-colors hover:bg-red-600 hover:text-white"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        </div>
      </div>
    </div>
  );
};
