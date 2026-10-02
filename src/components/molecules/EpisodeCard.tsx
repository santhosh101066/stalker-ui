import React, { useState, useEffect } from 'react';
import { URL_PATHS } from '@/services/api';
import type { MediaItem } from '@/types';

interface EpisodeCardProps {
  item: MediaItem;
  onClick: (item: MediaItem) => void;
  isCompleted?: boolean;
  progressPercent?: number;
  isWatching?: boolean;
}

const EpisodeCard: React.FC<EpisodeCardProps> = ({
  item,
  onClick,
  isCompleted = false,
  progressPercent,
  isWatching = false,
}) => {
  const [imageError, setImageError] = useState(false);

  const displayTitle = item.title || item.name;
  const baseUrl = URL_PATHS.HOST === '/' ? '' : URL_PATHS.HOST;
  const initials = displayTitle
    ? displayTitle.substring(0, 2).toUpperCase()
    : '??';
  const imageUrl = item.screenshot_uri
    ? item.screenshot_uri.startsWith('http')
      ? item.screenshot_uri
      : `${baseUrl}/api/images${item.screenshot_uri.startsWith('/') ? '' : '/'}${item.screenshot_uri}`
    : null;

  useEffect(() => {
    setImageError(false);
  }, [item.screenshot_uri]);

  return (
    <div
      className={`episode-card group relative flex w-full transform cursor-pointer items-center overflow-hidden rounded-xl border transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${
        isWatching
          ? 'border-blue-500/60 bg-[#0f244a] shadow-[0_0_15px_rgba(59,130,246,0.15)] hover:border-blue-400'
          : 'border-stalker-light/20 bg-[#0f1f3d] hover:border-stalker-light/50 hover:bg-[#0f1f3d] hover:shadow-stalker-dark/30'
      }`}
      onClick={() => onClick(item)}
      data-focusable="true"
      tabIndex={-1}
    >
      {isCompleted && (
        <div className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-full bg-green-500/20 px-2 py-0.5 text-[9px] font-bold text-green-400 border border-green-500/30">
          <span className="h-1.5 w-1.5 rounded-full bg-green-400"></span>
          <span>Watched</span>
        </div>
      )}
      {!isCompleted && isWatching && (
        <div className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-full bg-blue-500/20 px-2 py-0.5 text-[9px] font-bold text-blue-400 border border-blue-500/30">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-400"></span>
          <span>Watching</span>
        </div>
      )}

      <div className="relative flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden bg-black/20 sm:h-16 sm:w-24">
        {imageUrl && !imageError ? (
          <img
            src={imageUrl}
            alt={displayTitle}
            className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-110"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-white/10 to-transparent">
            <span className="select-none text-lg font-bold text-white/30 sm:text-xl">
              {initials}
            </span>
          </div>
        )}
      </div>
      <div className="overflow-hidden p-3 sm:p-4 flex-1">
        <h3 className={`truncate text-sm font-semibold transition-colors duration-300 sm:text-base ${
          isWatching ? 'text-blue-300 group-hover:text-white' : 'text-white group-hover:text-stalker-light'
        }`}>
          {displayTitle}
        </h3>
      </div>

      {progressPercent !== undefined && progressPercent > 0 && !isCompleted && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
          <div
            className="h-full bg-blue-500 transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
          />
        </div>
      )}
    </div>
  );
};

export default EpisodeCard;
