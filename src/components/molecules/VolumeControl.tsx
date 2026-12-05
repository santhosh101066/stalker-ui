import React from 'react';
import { useVideoContext } from '@/context/video';
import { VolumeUpIcon, VolumeMutedIcon } from '@/components/atoms/Icons';

export const VolumeControl = React.memo(() => {
  const { volume, isMuted, toggleMute, changeVolume } = useVideoContext();

  const effectiveVolume = isMuted ? 0 : volume;

  return (
    <div className="group/vol flex items-center space-x-2">
      <button
        type="button"
        data-focusable="true"
        data-control="mute"
        onClick={toggleMute}
        className="text-white transition-colors hover:text-blue-400"
        title={isMuted || effectiveVolume === 0 ? 'Unmute (M)' : 'Mute (M)'}
        aria-label={isMuted || effectiveVolume === 0 ? 'Unmute' : 'Mute'}
      >
        {isMuted || effectiveVolume === 0 ? (
          <VolumeMutedIcon className="h-5 w-5 md:h-7 md:w-7" />
        ) : (
          <VolumeUpIcon className="h-5 w-5 md:h-7 md:w-7" />
        )}
      </button>

      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={effectiveVolume}
        onChange={(e) => changeVolume(parseFloat(e.target.value))}
        className="h-1.5 w-0 cursor-pointer accent-blue-500 opacity-0 transition-all duration-200 group-hover/vol:w-20 group-hover/vol:opacity-100 md:w-20 md:opacity-100"
        aria-label="Volume"
      />
    </div>
  );
});

VolumeControl.displayName = 'VolumeControl';
