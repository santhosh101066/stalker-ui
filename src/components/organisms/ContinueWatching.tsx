import React, { useState, useEffect, useCallback, useRef } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import MediaCard from '@/components/molecules/MediaCard';
import type { MediaItem } from '@/types';
import {
  getUserProgress,
  deleteUserProgress,
  type ProgressRecord,
} from '@/services/services';

interface ProgressEntry {
  id?: string;
  mediaId: string;
  series_id?: string | number;
  itemId?: string;
  seasonId?: string | number;
  playbackFileId?: string;
  categoryId?: string;
  episodeCardId?: string;
  type: string;
  title: string;
  name?: string;
  episodeTitle?: string;
  screenshot_uri?: string;
  is_series?: number;
  cmd?: string;
  series_number?: number;
  currentTime: number;
  duration: number;
  progressPercent: number;
  timestamp: number;
}

interface ContinueWatchingItem extends MediaItem {
  _cwBadge?: string;
  _dbMediaId?: string;
  _playbackFileId?: string;
}

interface ContinueWatchingProps {
  onClick: (item: MediaItem) => void;
  refreshKey?: number;
  onHold?: (item: MediaItem) => void;
  onDismissed?: () => void;
  progressRecords?: ProgressRecord[];
}

function formatTimeLeft(currentTime: number, duration: number): string {
  if (!duration || duration <= 0) {
    return currentTime <= 2 ? 'Up Next' : '';
  }
  const remaining = Math.max(0, Math.round(duration - currentTime));
  const totalMins = Math.ceil(remaining / 60);
  if (totalMins <= 1) return '<1m left';
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return hrs > 0 ? `${hrs}h ${mins}m left` : `${mins}m left`;
}

const ContinueWatching: React.FC<ContinueWatchingProps> = ({
  onClick,
  refreshKey,
  onHold,
  progressRecords: initialRecords,
}) => {
  const [inProgressItems, setInProgressItems] = useState<
    ContinueWatchingItem[]
  >([]);
  const [hasError, setHasError] = useState(false);
  const railRef = useRef<HTMLDivElement>(null);

  const scrollRail = (direction: 'left' | 'right') => {
    const el = railRef.current;
    if (!el) return;
    const offset = Math.max(240, el.clientWidth * 0.75);
    el.scrollBy({
      left: direction === 'left' ? -offset : offset,
      behavior: 'smooth',
    });
  };

  const loadItems = useCallback(
    async (fetchFresh = false) => {
      try {
        setHasError(false);
        const progressRecords =
          !fetchFresh && initialRecords && initialRecords.length > 0
            ? initialRecords
            : await getUserProgress(true);

        const completedIds = new Set<string>(
          progressRecords
            .filter((r) => r.completed)
            .map((r) => String(r.mediaId))
        );

        const items: ContinueWatchingItem[] = [];
        const addedIds = new Set<string>();
        const addedSeriesIds = new Set<string>();

        const sortedRecords = progressRecords
          .filter(
            (record) =>
              !record.completed && record.meta && record.meta.type !== 'tv'
          )
          .sort((a, b) => {
            const timeA = a.meta.timestamp || 0;
            const timeB = b.meta.timestamp || 0;
            return timeB - timeA;
          });

        for (const record of sortedRecords) {
          try {
            const entry = record.meta as ProgressEntry;
            const displayId =
              entry.id || entry.itemId || entry.mediaId || record.mediaId;

            if (!displayId || addedIds.has(displayId.toString())) continue;

            const isSeries =
              (entry.is_series ?? 0) === 1 ||
              entry.type === 'series' ||
              entry.series_number !== undefined ||
              Boolean(entry.series_id);

            // Skip accidental short clicks on movies (<30s watched)
            if (
              !isSeries &&
              (entry.currentTime ?? 0) < 30 &&
              (entry.progressPercent ?? 0) < 3
            ) {
              continue;
            }

            // Check completed status across all linked IDs
            const linkedIds = [
              displayId,
              record.mediaId,
              entry.mediaId,
              entry.playbackFileId,
            ]
              .filter(Boolean)
              .map(String);
            if (linkedIds.some((id) => completedIds.has(id))) continue;

            const seriesId = isSeries
              ? entry.series_id ||
                (entry.mediaId && String(entry.mediaId) !== String(displayId)
                  ? entry.mediaId
                  : undefined)
              : undefined;
            if (seriesId && addedSeriesIds.has(seriesId.toString())) continue;

            // Clean any legacy "– E1" / "– S1 E1" suffixes so titles never compound
            const cleanTitle = (entry.title || entry.name || '')
              .replace(/(?:\s*[-–—:]\s*(?:S\d+\s*)?(?:E|Ep|Episode)\s*\d+)+\s*$/i, '')
              .trim();
            const baseTitleKey = cleanTitle.toLowerCase();
            if (isSeries && baseTitleKey && addedSeriesIds.has(`title:${baseTitleKey}`)) {
              continue;
            }

            const timeLeft = formatTimeLeft(
              entry.currentTime || 0,
              entry.duration || 0
            );
            const rawSeasonNum = Number(entry.seasonId);
            const seasonLabel =
              isSeries &&
              entry.seasonId &&
              Number.isInteger(rawSeasonNum) &&
              rawSeasonNum > 0 &&
              rawSeasonNum <= 50
                ? `S${rawSeasonNum}`
                : '';
            const epLabel =
              isSeries && entry.series_number
                ? `E${entry.series_number}`
                : '';
            const sePrefix = [seasonLabel, epLabel].filter(Boolean).join(' ');
            const badge = [sePrefix, timeLeft].filter(Boolean).join(' • ');

            items.push({
              id: displayId.toString(),
              series_id: isSeries ? seriesId : undefined,
              season_id: isSeries ? entry.seasonId || undefined : undefined,

              title: cleanTitle,
              name: cleanTitle,

              screenshot_uri: entry.screenshot_uri,

              is_series: 0,
              is_season: 0,
              is_episode: isSeries ? 1 : 0,
              is_playable_movie: !isSeries,
              is_continue_watching: true,
              cmd: entry.cmd,
              series_number: entry.series_number,
              progressPercent: entry.progressPercent,

              playbackFileId:
                entry.playbackFileId || entry.itemId || entry.mediaId,

              cw_content_type: entry.type,
              cw_category_id: entry.categoryId || null,

              _episodeCardId:
                (entry as any).episodeId || entry.episodeCardId || entry.itemId || undefined,
              cw_episode_card_id: (entry as any).episodeId || entry.episodeCardId || entry.itemId || null,
              dbMediaId: record.mediaId,
              _dbMediaId: record.mediaId,
              _playbackFileId:
                entry.playbackFileId || entry.itemId || entry.mediaId,
              _cwBadge: badge || undefined,
            } as ContinueWatchingItem);

            addedIds.add(displayId.toString());
            if (seriesId) {
              addedSeriesIds.add(seriesId.toString());
            }
            if (isSeries && baseTitleKey) {
              addedSeriesIds.add(`title:${baseTitleKey}`);
            }
          } catch (err) {
            console.error(`Failed to parse CW entry for record`, record, err);
          }
        }
        setInProgressItems(items);
      } catch (err) {
        console.error('Failed to load continue watching items:', err);
        setHasError(true);
      }
    },
    [initialRecords]
  );

  useEffect(() => {
    loadItems();
  }, [loadItems, refreshKey]);

  const dismissingIdsRef = React.useRef<Set<string>>(new Set());

  const handleDismiss = useCallback(
    async (
      e: React.MouseEvent | React.TouchEvent,
      item: ContinueWatchingItem
    ) => {
      e.stopPropagation();
      e.preventDefault();
      const targetId = String(item.id);
      if (dismissingIdsRef.current.has(targetId)) return;
      dismissingIdsRef.current.add(targetId);

      const dbMediaId = item._dbMediaId;
      const seriesId = item.series_id;
      const playbackFileId = item._playbackFileId;

      setInProgressItems((prev) =>
        prev.filter(
          (i) =>
            i.id !== targetId &&
            (!dbMediaId || i._dbMediaId !== dbMediaId) &&
            (!seriesId || i.series_id !== seriesId)
        )
      );

      const idsToDelete = Array.from(
        new Set(
          [targetId, dbMediaId, seriesId, playbackFileId]
            .filter(Boolean)
            .map(String)
        )
      );

      try {
        await Promise.all(idsToDelete.map((id) => deleteUserProgress(id)));
      } catch (err) {
        console.error('Failed to dismiss item:', err);
        await loadItems(true);
      } finally {
        dismissingIdsRef.current.delete(targetId);
      }
    },
    [loadItems]
  );

  if (hasError) {
    return (
      <div className="mb-6 px-2 text-center sm:px-0">
        <h2 className="mb-2 text-xl font-bold text-white sm:text-left sm:text-2xl">
          Continue Watching
        </h2>
        <div className="flex flex-col items-center justify-center rounded-xl border border-red-500/20 bg-red-950/20 p-6">
          <p className="mb-4 text-red-400">
            Failed to load continue watching items.
          </p>
          <button
            onClick={() => {
              loadItems(true);
            }}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            data-focusable="true"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }

  if (inProgressItems.length === 0) {
    return null;
  }

  return (
    <div className="mb-6 px-2 sm:px-1" data-focus-group="continue-watching">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-bold text-white sm:text-xl md:text-2xl">
          Continue Watching
        </h2>
        {inProgressItems.length > 3 && (
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollRail('left')}
              aria-label="Scroll Continue Watching left"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-gray-300 transition-colors hover:bg-white/15 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollRail('right')}
              aria-label="Scroll Continue Watching right"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-gray-300 transition-colors hover:bg-white/15 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <div
        ref={railRef}
        className="hide-scrollbar -mx-2 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-2 py-2.5 sm:gap-4"
      >
        {inProgressItems.map((item, index) => (
          <div
            key={`${item.id}-${index}`}
            className="group relative flex w-[132px] shrink-0 snap-start flex-col sm:w-[156px] md:w-[172px] lg:w-[184px]"
          >
            <button
              type="button"
              className="absolute right-1.5 top-1.5 z-30 flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-black/85 text-white/90 shadow-md transition-all duration-200 hover:scale-110 hover:border-red-500 hover:bg-red-600 hover:text-white focus:opacity-100 active:scale-95 sm:opacity-0 sm:group-hover:opacity-100"
              onClick={(e) => handleDismiss(e, item)}
              onTouchEnd={(e) => handleDismiss(e, item)}
              title="Remove from Continue Watching"
              aria-label="Remove"
            >
              <X className="h-4 w-4" strokeWidth={2.5} />
            </button>
            <MediaCard
              item={item}
              onClick={onClick}
              progressPercent={item.progressPercent}
              onHold={onHold}
              subtitleBadge={item._cwBadge}
              showPlayOverlay={true}
            />
          </div>
        ))}
      </div>
    </div>
  );
};

export default ContinueWatching;
