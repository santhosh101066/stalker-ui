import React from 'react';
import { useVideoContext } from '@/context/video';

export const BufferingOverlay = React.memo(() => {
  const { isBuffering, isTransitioningNextEpisode } = useVideoContext();
  if (!isBuffering && !isTransitioningNextEpisode) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/30 border-t-blue-500 shadow-xl" />
    </div>
  );
});

BufferingOverlay.displayName = 'BufferingOverlay';
