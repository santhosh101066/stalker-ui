import React from 'react';
import { Volume1, Volume2, VolumeX } from 'lucide-react';
import type { VolumeOverlayData } from '@/context/video/VideoContextTypes';

interface VolumeOverlayProps {
  volumeOverlay: VolumeOverlayData | null;
}

export const VolumeOverlay = React.memo<VolumeOverlayProps>(
  ({ volumeOverlay }) => {
    if (!volumeOverlay || !volumeOverlay.visible) return null;

    const effectivePercent = volumeOverlay.isMuted
      ? 0
      : Math.round(volumeOverlay.volume * 100);

    const Icon =
      volumeOverlay.isMuted || effectivePercent === 0
        ? VolumeX
        : effectivePercent < 50
          ? Volume1
          : Volume2;

    return (
      <div className="volume-overlay-pill pointer-events-none absolute left-1/2 top-14 z-40 -translate-x-1/2">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/80 px-4 py-2.5 text-white shadow-2xl backdrop-blur-md">
          <Icon
            className={`h-5 w-5 shrink-0 transition-transform duration-150 ${
              volumeOverlay.isMuted || effectivePercent === 0
                ? 'text-red-400'
                : 'text-blue-400'
            }`}
          />
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/20">
            <div
              className={`h-full rounded-full transition-all duration-150 ease-out ${
                volumeOverlay.isMuted || effectivePercent === 0
                  ? 'bg-red-400'
                  : 'bg-blue-500'
              }`}
              style={{ width: `${effectivePercent}%` }}
            />
          </div>
          <span className="w-10 text-right text-xs font-semibold tabular-nums text-white/90">
            {volumeOverlay.isMuted ? 'Muted' : `${effectivePercent}%`}
          </span>
        </div>
      </div>
    );
  }
);

VolumeOverlay.displayName = 'VolumeOverlay';
