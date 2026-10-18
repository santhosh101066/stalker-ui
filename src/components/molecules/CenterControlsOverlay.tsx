import React from 'react';
import {
  PlayButton,
  useMediaState,
} from '@vidstack/react';
import { Play, Pause } from 'lucide-react';
import { isTizenDevice } from '@/utils/helpers';
import type { SeekOverlayData } from '@/types';

interface CenterControlsOverlayProps {
  onSeek: (seconds: number) => void;
  controlsVisible: boolean;
  seekOverlay?: SeekOverlayData | null;
}

export const CenterControlsOverlay: React.FC<CenterControlsOverlayProps> = React.memo(
  ({ onSeek, controlsVisible, seekOverlay }) => {
    const isPaused = useMediaState('paused');
    const isBuffering = useMediaState('waiting');
    const isTizen = isTizenDevice();

    // Dynamically display accumulated seek amount (10s, 30s, 60s, 180s...) if currently seeking in that direction
    const rewindText =
      seekOverlay?.visible && (seekOverlay.direction ?? -1) < 0 && seekOverlay.offset
        ? `${seekOverlay.offset}`
        : '10';

    const forwardText =
      seekOverlay?.visible && (seekOverlay.direction ?? 1) > 0 && seekOverlay.offset
        ? `${seekOverlay.offset}`
        : '10';

    const isSeekingRewind =
      seekOverlay?.visible && (seekOverlay.direction ?? -1) < 0;
    const isSeekingForward =
      seekOverlay?.visible && (seekOverlay.direction ?? 1) > 0;

    // Only display on Web and Mobile browsers (hide on Smart TV/Tizen to preserve remote control experience)
    if (isTizen) return null;

    return (
      <div
        className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center transition-all duration-300 ${
          controlsVisible
            ? 'opacity-100 scale-100'
            : 'opacity-0 scale-95 pointer-events-none'
        }`}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-center gap-8 sm:gap-14">
          {/* Rewind Step Button - Dynamic (10s -> 30s -> 60s -> 180s) */}
          <button
            type="button"
            data-focusable="true"
            onClick={(e) => {
              e.stopPropagation();
              onSeek(-10);
            }}
            className={`group relative flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full border shadow-xl backdrop-blur-md transition-all duration-200 active:scale-95 ${controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'} ${
              isSeekingRewind
                ? 'scale-110 bg-blue-600/90 text-white border-blue-400 shadow-[0_0_20px_rgba(59,130,246,0.6)]'
                : 'bg-black/60 text-white/90 border-white/15 hover:scale-110 hover:bg-black/85 hover:text-white hover:border-white/30'
            }`}
            title={`Rewind ${rewindText} seconds`}
            aria-label={`Rewind ${rewindText} seconds`}
          >
            <svg
              className={`h-7 w-7 sm:h-8 sm:w-8 transition-transform ${
                isSeekingRewind ? '-rotate-45 scale-110' : 'group-hover:-rotate-12'
              }`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* Counter-clockwise circular arrow */}
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span
              className={`absolute font-black leading-none tracking-tighter select-none transition-all ${
                rewindText.length > 2 ? 'text-[8px] sm:text-[9px]' : 'text-[9px] sm:text-[10px]'
              }`}
            >
              {rewindText}
            </span>
          </button>

          {/* YouTube-style Center Play / Pause button */}
          <div className="relative flex items-center justify-center">
            <PlayButton
              data-focusable="true"
              data-control="center-play-pause"
              className={`group flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full bg-blue-600/90 text-white shadow-[0_0_25px_rgba(37,99,235,0.45)] border border-white/20 backdrop-blur-md transition-all duration-200 hover:scale-110 hover:bg-blue-500 hover:shadow-[0_0_35px_rgba(59,130,246,0.65)] active:scale-95 ${controlsVisible && !isBuffering ? 'pointer-events-auto' : 'pointer-events-none'} ${
                isBuffering ? 'opacity-0 scale-75' : 'opacity-100 scale-100'
              }`}
              title={isPaused ? 'Play' : 'Pause'}
              aria-label={isPaused ? 'Play' : 'Pause'}
            >
              {isPaused ? (
                <Play className="ml-1 h-7 w-7 sm:h-9 sm:w-9 fill-white transition-transform group-hover:scale-105" />
              ) : (
                <Pause className="h-7 w-7 sm:h-9 sm:w-9 fill-white transition-transform group-hover:scale-105" />
              )}
            </PlayButton>
          </div>

          {/* Forward Step Button - Dynamic (10s -> 30s -> 60s -> 180s) */}
          <button
            type="button"
            data-focusable="true"
            onClick={(e) => {
              e.stopPropagation();
              onSeek(10);
            }}
            className={`group relative flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full border shadow-xl backdrop-blur-md transition-all duration-200 active:scale-95 ${controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'} ${
              isSeekingForward
                ? 'scale-110 bg-blue-600/90 text-white border-blue-400 shadow-[0_0_20px_rgba(59,130,246,0.6)]'
                : 'bg-black/60 text-white/90 border-white/15 hover:scale-110 hover:bg-black/85 hover:text-white hover:border-white/30'
            }`}
            title={`Forward ${forwardText} seconds`}
            aria-label={`Forward ${forwardText} seconds`}
          >
            <svg
              className={`h-7 w-7 sm:h-8 sm:w-8 transition-transform ${
                isSeekingForward ? 'rotate-45 scale-110' : 'group-hover:rotate-12'
              }`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* Clockwise circular arrow */}
              <path d="M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
            <span
              className={`absolute font-black leading-none tracking-tighter select-none transition-all ${
                forwardText.length > 2 ? 'text-[8px] sm:text-[9px]' : 'text-[9px] sm:text-[10px]'
              }`}
            >
              {forwardText}
            </span>
          </button>
        </div>
      </div>
    );
  }
);

CenterControlsOverlay.displayName = 'CenterControlsOverlay';
