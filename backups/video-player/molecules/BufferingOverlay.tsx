import React from 'react';
import { useMediaState } from '@vidstack/react';
import { useVideoContext } from '@/context/video';

export const BufferingOverlay = React.memo(() => {
  const { playerRef, isTransitioningNextEpisode } = useVideoContext();
  const isBuffering = useMediaState('waiting', playerRef);
  if (!isBuffering && !isTransitioningNextEpisode) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-3">
      <div className="relative flex items-center justify-center h-16 w-16 sm:h-20 sm:w-20">
        <div className="absolute inset-0 animate-ping rounded-full bg-blue-500/20"></div>
        <div className="absolute inset-1 animate-pulse rounded-full bg-blue-500/30 blur-md"></div>
        <div className="absolute inset-0 animate-spin rounded-full border-4 border-white/10 border-r-indigo-500 border-t-blue-500"></div>
        <div className="absolute inset-0 m-auto h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]"></div>
      </div>
      {isTransitioningNextEpisode && (
        <div className="rounded-full border border-blue-500/30 bg-black/80 px-4 py-1.5 text-xs font-semibold text-blue-300 shadow-lg backdrop-blur-md animate-pulse">
          Loading Next Episode...
        </div>
      )}
    </div>
  );
});

BufferingOverlay.displayName = 'BufferingOverlay';
