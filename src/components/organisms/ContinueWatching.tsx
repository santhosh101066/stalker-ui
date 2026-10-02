/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useCallback } from 'react';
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

  const loadItems = useCallback(async () => {
    try {
      setHasError(false);
      const progressRecords = initialRecords || (await getUserProgress());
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
      // Optimistically remove from UI immediately
      setInProgressItems((prev) => prev.filter((i) => i.id !== targetId));
      try {
        await deleteUserProgress(targetId);
        if (item.series_id) {
          await deleteUserProgress(item.series_id);
        }
        if ((item as any).playbackFileId && (item as any).playbackFileId !== targetId) {
          await deleteUserProgress((item as any).playbackFileId);
        }
        // Also delete progress for any record referencing this ID as its parent/itemId
        const progressRecords = await getUserProgress(true);
        for (const record of progressRecords) {
          const entry = record.meta as ProgressEntry;
          if (
            entry &&
            (entry.id === targetId ||
              entry.itemId === targetId ||
              entry.mediaId === targetId ||
              record.mediaId === targetId ||
              (item.series_id && (entry.itemId === item.series_id || entry.mediaId === item.series_id || record.mediaId === item.series_id)))
          ) {
            await deleteUserProgress(record.mediaId);
          }
        }
        if (onHold) {
          // Notify parent if needed or reload items
        }
        loadItems();
      } catch (err) {
        console.error('Failed to dismiss item:', err);
        loadItems();
      }
    },
    [loadItems, onHold]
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
            onClick={loadItems}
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
              className="absolute right-1.5 top-1.5 z-30 flex h-7 w-7 items-center justify-center rounded-full bg-black/80 text-base font-bold text-white shadow-lg backdrop-blur-sm transition-all duration-200 hover:scale-110 hover:bg-red-600 active:scale-95 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
              style={{ lineHeight: 1 }}
              onClick={(e) => handleDismiss(e, item)}
              onTouchEnd={(e) => handleDismiss(e, item)}
              title="Remove from Continue Watching"
              aria-label="Remove"
            >
              ×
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
