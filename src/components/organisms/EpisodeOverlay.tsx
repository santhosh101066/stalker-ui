import {
  useState,
  useEffect,
  useRef,
  useCallback,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { CheckCircle2, Play } from 'lucide-react';
import type { MediaItem } from '@/types';
import { getUserProgress, type ProgressRecord } from '@/services/services';
import '@/components/organisms/TvChannelList.css'; // Reuse glassmorphism styles

interface EpisodeMediaItem extends MediaItem {
  _episodeCardId?: string | number;
  playbackFileId?: string | number;
}

export interface EpisodeOverlayRef {
  handleKeyDown: (e: KeyboardEvent) => void;
}

interface EpisodeOverlayProps {
  episodes: MediaItem[];
  onEpisodeSelect: (item: MediaItem) => void;
  onBack: () => void;
  currentItem?: MediaItem | null;
  currentItemId?: string | null | undefined;
  showCloseButton?: boolean;
  seriesTitle?: string;
  seasonId?: string | number | null;
}

const EpisodeOverlay = forwardRef<EpisodeOverlayRef, EpisodeOverlayProps>(
  (
    {
      episodes,
      onEpisodeSelect,
      onBack,
      currentItem,
      currentItemId,
      showCloseButton = true,
      seriesTitle,
      seasonId,
    },
    ref
  ) => {
    const isMatchingEpisode = useCallback(
      (ep: MediaItem) => {
        if (!ep) return false;
        const epExt = ep as EpisodeMediaItem;
        const cur = currentItem as EpisodeMediaItem | null | undefined;
        const targetId = currentItemId ? String(currentItemId).replace('ep_', '') : undefined;
        const epId = ep.id ? String(ep.id).replace('ep_', '') : undefined;
        const epCardId = epExt._episodeCardId ? String(epExt._episodeCardId).replace('ep_', '') : undefined;
        const epPlaybackId = epExt.playbackFileId ? String(epExt.playbackFileId) : undefined;

        // 1. Direct ID / Card ID / Playback ID matches against targetId
        if (targetId) {
          if (epId === targetId || epCardId === targetId || epPlaybackId === targetId) {
            return true;
          }
        }

        // 2. Direct comparison against active playing item (from continue watching or details)
        if (cur) {
          const curId = cur.id ? String(cur.id).replace('ep_', '') : undefined;
          const curCardId = cur._episodeCardId ? String(cur._episodeCardId).replace('ep_', '') : undefined;
          const curPlaybackId = cur.playbackFileId ? String(cur.playbackFileId) : undefined;

          if (epId && (epId === curId || epId === curCardId || epId === curPlaybackId)) return true;
          if (epCardId && (epCardId === curId || epCardId === curCardId || epCardId === curPlaybackId)) return true;
          if (epPlaybackId && (epPlaybackId === curId || epPlaybackId === curCardId || epPlaybackId === curPlaybackId)) return true;

          // 3. Match series episode number (e.g. Episode 3 vs Episode 3 in active season)
          if (
            ep.series_number !== undefined &&
            cur.series_number !== undefined &&
            Number(ep.series_number) === Number(cur.series_number)
          ) {
            return true;
          }

          // 4. Match cmd string if both exist
          if (ep.cmd && cur.cmd && ep.cmd === cur.cmd) {
            return true;
          }
        }

        return false;
      },
      [currentItem, currentItemId]
    );

    const initialIndex = episodes.findIndex(isMatchingEpisode);
    const [focusedIndex, setFocusedIndex] = useState(
      initialIndex !== -1 ? initialIndex : 0
    );
    const episodeListRef = useRef<HTMLDivElement>(null);
    const closeBtnRef = useRef<HTMLButtonElement>(null);
    const [progressRecords, setProgressRecords] = useState<ProgressRecord[]>([]);

    useEffect(() => {
      getUserProgress()
        .then((records) => setProgressRecords(records))
        .catch(() => {});
    }, []);

    useEffect(() => {
      const idx = episodes.findIndex(isMatchingEpisode);
      if (idx !== -1) {
        setFocusedIndex(idx);
      }
    }, [isMatchingEpisode, episodes]);

    const handleKeyDown = useCallback(
      (e: KeyboardEvent) => {
        const activeKeys = [33, 34, 38, 40, 13, 0, 27, 10009, 8, 10073];
        if (!activeKeys.includes(e.keyCode) && e.key !== 'Escape') {
          return;
        }

        e.preventDefault();
        e.stopPropagation();

        if (e.key === 'Escape' || e.keyCode === 27) {
          onBack();
          return;
        }

        const focusable = Array.from(
          episodeListRef.current?.querySelectorAll('[data-focusable="true"]') ||
            []
        ) as HTMLElement[];

        const PAGE_JUMP = 10;

        switch (e.keyCode) {
          case 33: // PageUp
            setFocusedIndex((prev) => Math.max(0, prev - PAGE_JUMP));
            break;
          case 34: // PageDown
            setFocusedIndex((prev) =>
              Math.min(Math.max(0, focusable.length - 1), prev + PAGE_JUMP)
            );
            break;
          case 38: // Up
            if (focusedIndex > 0) {
              setFocusedIndex(focusedIndex - 1);
            } else if (focusedIndex === 0 && showCloseButton) {
              setFocusedIndex(-1);
            }
            break;
          case 40: // Down
            if (focusedIndex === -1 && focusable.length > 0) {
              setFocusedIndex(0);
            } else if (focusedIndex < focusable.length - 1) {
              setFocusedIndex(focusedIndex + 1);
            }
            break;
          case 13: // Enter
            if (focusedIndex === -1 && showCloseButton) {
              onBack();
            } else if (focusable[focusedIndex]) {
              focusable[focusedIndex].click();
            }
            break;
          case 0:
          case 10009: // Return
          case 8: // Backspace
          case 10073: // TV Channel List button or custom close
            onBack();
            break;
        }
      },
      [focusedIndex, onBack, showCloseButton]
    );

    useImperativeHandle(
      ref,
      () => ({
        handleKeyDown,
      }),
      [handleKeyDown]
    );

    useEffect(() => {
      if (focusedIndex === -1) {
        const timer = setTimeout(() => {
          closeBtnRef.current?.focus({ preventScroll: true });
        }, 20);
        return () => clearTimeout(timer);
      }
      const focusable = Array.from(
        episodeListRef.current?.querySelectorAll('[data-focusable="true"]') ||
          []
      ) as HTMLElement[];
      const timer = setTimeout(() => {
        if (focusable[focusedIndex]) {
          focusable[focusedIndex].focus({ preventScroll: true });
          focusable[focusedIndex].scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
          });
        }
      }, 20);
      return () => clearTimeout(timer);
    }, [focusedIndex]);

    return (
      <>
        <div
          onClick={onBack}
          className="fixed inset-0 z-40 bg-black/40"
          aria-hidden="true"
        />
        <div className="animate-in slide-in-from-right absolute bottom-0 right-0 top-0 z-50 flex w-full flex-col border-l border-white/10 bg-slate-950/95 p-4 text-white shadow-2xl duration-300 sm:w-80 md:w-96">
          {showCloseButton && (
            <button
              ref={closeBtnRef}
              onClick={onBack}
              className={`absolute right-4 top-4 z-50 flex h-9 w-9 items-center justify-center rounded-full outline-none transition-all hover:scale-105 hover:text-white ${
                focusedIndex === -1
                  ? 'scale-110 bg-blue-600 text-white ring-2 ring-blue-400'
                  : 'bg-white/5 text-gray-400 focus:bg-white/10 focus:text-white'
              }`}
              aria-label="Close"
              data-focusable="true"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}

          <div className="mb-4 px-2 pr-10 text-left">
            <h1 className="truncate text-xl font-black tracking-tight text-white/95 drop-shadow-md sm:text-2xl">
              {seriesTitle || 'Episodes'}
            </h1>
            <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
              {seasonId &&
              Number.isInteger(Number(seasonId)) &&
              Number(seasonId) > 0 &&
              Number(seasonId) <= 50
                ? `Season ${seasonId} • `
                : ''}
              {episodes.length} {episodes.length === 1 ? 'episode' : 'episodes'}
            </p>
          </div>

          <div
            ref={episodeListRef}
            className="custom-scrollbar flex flex-1 flex-col gap-1.5 overflow-y-auto pb-20"
          >
            {episodes.map((ep, index) => {
              const epExt = ep as EpisodeMediaItem;
              const isItemFocused = focusedIndex === index;
              const isItemPlaying = isMatchingEpisode(ep);
              const displayTitle = ep.name || ep.title || `Episode ${index + 1}`;
              const epNum = ep.series_number ?? index + 1;

              const epId = ep.id ? String(ep.id).replace('ep_', '') : '';
              const epCardId = epExt._episodeCardId
                ? String(epExt._episodeCardId).replace('ep_', '')
                : '';
              const epPbId = epExt.playbackFileId
                ? String(epExt.playbackFileId)
                : '';

              const record = progressRecords.find((r) => {
                const meta = r.meta as Record<string, unknown> | undefined;
                const rId = String(r.mediaId).replace('ep_', '');
                const mId = meta?.id ? String(meta.id).replace('ep_', '') : '';
                const pbId = meta?.playbackFileId
                  ? String(meta.playbackFileId)
                  : '';
                return (
                  (epId && (rId === epId || mId === epId || pbId === epId)) ||
                  (epCardId &&
                    (rId === epCardId || mId === epCardId || pbId === epCardId)) ||
                  (epPbId &&
                    (rId === epPbId || mId === epPbId || pbId === epPbId))
                );
              });

              const isCompleted = Boolean(record?.completed);
              const progressPct =
                ep.progressPercent ?? record?.meta?.progressPercent ?? 0;

              return (
                <div
                  key={ep.id || index}
                  data-focusable="true"
                  onClick={() => onEpisodeSelect(ep)}
                  className={`group flex cursor-pointer flex-col rounded-xl border p-3 text-left transition-all duration-200 ${
                    isItemFocused
                      ? 'scale-[1.01] border-transparent bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/20'
                      : isItemPlaying
                        ? 'border-blue-500/40 bg-blue-950/40 text-blue-400'
                        : 'border-white/5 bg-white/5 text-gray-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded-md px-1.5 text-[11px] font-bold ${
                          isItemFocused
                            ? 'bg-white/20 text-white'
                            : isItemPlaying
                              ? 'bg-blue-500/25 text-blue-300'
                              : 'bg-white/10 text-gray-300'
                        }`}
                      >
                        E{epNum}
                      </span>
                      <span
                        className={`truncate text-sm font-bold ${isItemFocused ? 'text-white' : isItemPlaying ? 'text-blue-400' : 'text-gray-100'}`}
                      >
                        {displayTitle}
                      </span>
                    </div>
                    {isItemPlaying ? (
                      <span
                        className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                          isItemFocused
                            ? 'bg-white/20 text-white'
                            : 'bg-blue-500/20 text-blue-400'
                        }`}
                      >
                        <Play className="h-2.5 w-2.5 fill-current" />
                        Playing
                      </span>
                    ) : isCompleted ? (
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          isItemFocused ? 'text-white' : 'text-emerald-400'
                        }`}
                      />
                    ) : null}
                  </div>
                  {ep.duration && (
                    <span
                      className={`mt-1 text-[10px] ${isItemFocused ? 'text-white/70' : 'text-gray-500'}`}
                    >
                      {Math.floor(ep.duration / 60) || ep.duration} mins
                    </span>
                  )}
                  {!isCompleted && progressPct > 0 && (
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full transition-all duration-300 ${isItemFocused ? 'bg-white' : 'bg-blue-500'}`}
                        style={{
                          width: `${Math.min(100, Math.max(0, progressPct))}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </>
    );
  }
);

EpisodeOverlay.displayName = 'EpisodeOverlay';

export default EpisodeOverlay;
