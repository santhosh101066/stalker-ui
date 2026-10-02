/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useCallback } from 'react';
import { X } from 'lucide-react';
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
  itemId?: string;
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

interface ContinueWatchingProps {
  onClick: (item: MediaItem) => void;
  refreshKey?: number;
  onHold?: (item: MediaItem) => void;
  progressRecords?: ProgressRecord[];
}

const ContinueWatching: React.FC<ContinueWatchingProps> = ({
  onClick,
  refreshKey,
  onHold,
  progressRecords: initialRecords,
}) => {
  const [inProgressItems, setInProgressItems] = useState<MediaItem[]>([]);
  const [hasError, setHasError] = useState(false);

  const loadItems = useCallback(async (fetchFresh = false) => {
    try {
      setHasError(false);
      const progressRecords = (!fetchFresh && initialRecords && initialRecords.length > 0)
        ? initialRecords
        : await getUserProgress(true);
      const items: MediaItem[] = [];
      const addedIds = new Set<string>();
      const addedSeriesIds = new Set<string>();

      // Filter and sort progress records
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

          // Check if there is a completed entry for this media/episode
          const isCompleted = progressRecords.some(
            (r) => r.completed && r.mediaId === displayId.toString()
          );
          if (isCompleted) continue;

          const isSeries = (entry.is_series ?? 0) === 1;
          const seriesId = isSeries ? entry.mediaId : undefined;
          if (seriesId && addedSeriesIds.has(seriesId.toString())) continue;

          items.push({
            id: displayId.toString(),
            series_id: isSeries ? entry.mediaId : undefined,
            season_id: isSeries
              ? (entry as any).seasonId || undefined
              : undefined,

            title: isSeries
              ? `${entry.title}${entry.series_number ? ' – Ep ' + entry.series_number : ''}`
              : entry.title,
            name: isSeries
              ? `${entry.name || entry.title}${entry.series_number ? ' – Ep ' + entry.series_number : ''}`
              : entry.name || entry.title,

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
              (entry as any).playbackFileId || entry.itemId || entry.mediaId,

            cw_content_type: entry.type,
            cw_category_id: (entry as any).categoryId || null,

            cw_episode_card_id:
              (entry as any).episodeCardId || entry.itemId || null,
            dbMediaId: record.mediaId,
          } as any);

          addedIds.add(displayId.toString());
          if (seriesId) {
            addedSeriesIds.add(seriesId.toString());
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
  }, [initialRecords]);

  useEffect(() => {
    loadItems();
  }, [loadItems, refreshKey]);

  const handleDismiss = useCallback(
    async (e: React.MouseEvent | React.TouchEvent, item: MediaItem) => {
      e.stopPropagation();
      e.preventDefault();
      const targetId = item.id;
      const dbMediaId = (item as any).dbMediaId;
      const seriesId = item.series_id;
      const playbackFileId = (item as any).playbackFileId;

      // Optimistically remove from UI immediately
      setInProgressItems((prev) =>
        prev.filter(
          (i) =>
            i.id !== targetId &&
            (!dbMediaId || (i as any).dbMediaId !== dbMediaId) &&
            (!seriesId || i.series_id !== seriesId)
        )
      );

      try {
        await deleteUserProgress(targetId);
        if (dbMediaId && dbMediaId !== targetId) {
          await deleteUserProgress(dbMediaId);
        }
        if (seriesId && seriesId !== targetId) {
          await deleteUserProgress(seriesId);
        }
        if (playbackFileId && playbackFileId !== targetId) {
          await deleteUserProgress(playbackFileId);
        }
        await loadItems(true);
      } catch (err) {
        console.error('Failed to dismiss item:', err);
        await loadItems(true);
      }
    },
    [loadItems]
  );

  if (hasError) {
    return (
      <div className="mb-8 px-2 text-center sm:px-0">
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
    <div className="mb-8 px-2 sm:px-0">
      <h2 className="mb-4 text-center text-xl font-bold text-white sm:text-left sm:text-2xl">
        Continue Watching
      </h2>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-4 md:grid-cols-5 md:gap-6 lg:grid-cols-6 xl:grid-cols-7">
        {inProgressItems.map((item, index) => (
          <div key={`${item.id}-${index}`} className="group relative">
            <button
              type="button"
              className="absolute right-2 top-2 z-30 flex h-7 w-7 items-center justify-center rounded-full bg-black/85 text-white/90 border border-white/20 shadow-md backdrop-blur-md transition-all duration-200 hover:scale-110 hover:bg-red-600 hover:border-red-500 hover:text-white active:scale-95 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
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
            />
          </div>
        ))}
      </div>
    </div>
  );
};

export default ContinueWatching;
