import React, { useState, useEffect, useRef } from 'react';
import {
  PauseIcon,
  PlayIcon,
  FastForwardIcon,
  RewindIcon,
  MaximizeIcon,
  MinimizeIcon,
  Shrink,
  SquareDashedBottomCode,
  Maximize2,
  SettingsIcon,
  ShieldX,
  ShieldCheck,
  ListVideo,
  MoreVertical,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { FaChromecast } from 'react-icons/fa';

import { useVideoContext } from '@/context/video';
import { VolumeControl } from '@/components/molecules/VolumeControl';
import { SettingsMenu } from '../molecules/SettingsMenu';
import { formatTime } from '@/utils/helpers';

export const VODControls = React.memo(() => {
  const {
    isPaused,
    isFullscreen,
    currentTime,
    duration,
    bufferedEnd,
    fitMode,
    isTizen,
    isReceiver,
    cycleFitMode: onCycleFitMode,
    refreshReceivers,
    setActiveSettingsMenu: onActiveSettingsMenuChange,
    handleSkipButtonClick,
    setIsSettingsMenuOpen,
    isSettingsMenuOpen,
    activeSettingsMenu,
    useProxy,
    setUseProxy,
    episodes,
    setShowEpisodeList,
    seekOverlay,
    controlsVisible,
    playNextEpisode,
    playPrevEpisode,
    togglePlay,
    toggleFullscreen,
    seekTo,
  } = useVideoContext();

  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPercent, setHoverPercent] = useState(0);
  const [dragPercent, setDragPercent] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!controlsVisible) {
      setIsMoreMenuOpen(false);
    }
  }, [controlsVisible]);

  const computeRatioFromClientX = (clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (duration <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const ratio = computeRatioFromClientX(e.clientX);
    setIsDragging(true);
    setDragPercent(ratio * 100);
    seekTo(ratio * duration);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    const ratio = computeRatioFromClientX(e.clientX);
    setHoverPercent(ratio * 100);
    setHoverTime(ratio * duration);
    if (isDragging) {
      setDragPercent(ratio * 100);
      seekTo(ratio * duration);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const playedPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const bufferedPercent =
    duration > 0 ? Math.min(100, Math.max(0, (bufferedEnd / duration) * 100)) : 0;
  const fillPercent = isDragging ? dragPercent : playedPercent;

  const showTooltip = seekOverlay !== null || isDragging || hoverTime !== null;
  const tooltipText = seekOverlay
    ? seekOverlay.time
    : isDragging
      ? formatTime((dragPercent / 100) * duration)
      : hoverTime !== null
        ? formatTime(hoverTime)
        : '';
  const tooltipLeft = seekOverlay
    ? `${fillPercent}%`
    : isDragging
      ? `${dragPercent}%`
      : `${hoverPercent}%`;

  return (
    <div
      className={`${controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'} absolute bottom-0 left-0 right-0 px-4 py-3 md:px-12 md:py-8`}
      style={{
        background:
          'linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.8) 50%, rgba(0,0,0,0) 100%)',
      }}
    >
      <div className="w-full">
        {/* Custom Native Seekbar */}
        <div
          ref={barRef}
          data-focusable="true"
          data-control="seekbar"
          role="slider"
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            setHoverTime(null);
            if (!isDragging) setIsDragging(false);
          }}
          className="group relative flex h-7 w-full cursor-pointer touch-none items-center md:h-6"
        >
          <div className="relative h-1.5 w-full rounded-sm bg-white/30 transition-[height] group-hover:h-2 md:h-2">
            {/* Buffered */}
            <div
              className="absolute left-0 top-0 h-full rounded-sm bg-white/45"
              style={{ width: `${bufferedPercent}%` }}
            />
            {/* Played Fill */}
            <div
              className="absolute left-0 top-0 h-full rounded-sm bg-blue-500"
              style={{ width: `${fillPercent}%` }}
            />

            {/* Tooltip */}
            {showTooltip && tooltipText && (
              <div
                className="pointer-events-none absolute bottom-full mb-3 -translate-x-1/2 rounded bg-blue-600 px-2.5 py-1 text-xs font-bold text-white shadow-md after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:border-4 after:border-transparent after:border-t-blue-600"
                style={{ left: tooltipLeft }}
              >
                {tooltipText}
              </div>
            )}

            {/* Thumb */}
            <div
              className="absolute top-1/2 -ml-1.5 -mt-1.5 h-3 w-3 rounded-full bg-blue-500 opacity-0 transition-opacity group-hover:opacity-100 group-[.focused]:scale-125 group-[.focused]:opacity-100"
              style={{ left: `${fillPercent}%` }}
            />
          </div>
        </div>

        {/* Bottom Controls Row */}
        <div className="vod-controls-buttons-row mt-2.5 flex items-center justify-between gap-2 text-white md:mt-5">
          <div className="flex min-w-0 items-center space-x-2.5 sm:space-x-4 md:space-x-8">
            <button
              type="button"
              data-focusable="true"
              data-control="play-pause"
              onClick={togglePlay}
              className="flex min-h-[36px] min-w-[36px] items-center justify-center text-white transition-colors hover:text-blue-400 md:min-h-0 md:min-w-0"
              title={isPaused ? 'Play (Space)' : 'Pause (Space)'}
            >
              {isPaused ? (
                <PlayIcon className="h-5 w-5 md:h-7 md:w-7" />
              ) : (
                <PauseIcon className="h-5 w-5 md:h-7 md:w-7" />
              )}
            </button>

            <div className="flex items-center space-x-1.5 sm:space-x-3 md:space-x-5">
              {episodes && episodes.length > 0 && (
                <button
                  type="button"
                  data-focusable="true"
                  onClick={playPrevEpisode}
                  className="flex items-center justify-center text-white transition-transform hover:scale-110 hover:text-blue-400"
                  title="Previous Episode"
                >
                  <SkipBack className="h-5 w-5 md:h-7 md:w-7" />
                </button>
              )}

              <button
                type="button"
                data-focusable="true"
                onClick={() => handleSkipButtonClick(-10)}
                className="flex items-center justify-center text-white transition-transform hover:scale-110 hover:text-blue-400"
                title="Rewind 10s (J / Left)"
              >
                <RewindIcon className="h-5 w-5 md:h-7 md:w-7" />
              </button>

              <button
                type="button"
                data-focusable="true"
                onClick={() => handleSkipButtonClick(10)}
                className="flex items-center justify-center text-white transition-transform hover:scale-110 hover:text-blue-400"
                title="Forward 10s (L / Right)"
              >
                <FastForwardIcon className="h-5 w-5 md:h-7 md:w-7" />
              </button>

              {episodes && episodes.length > 0 && (
                <button
                  type="button"
                  data-focusable="true"
                  onClick={playNextEpisode}
                  className="flex items-center justify-center text-white transition-transform hover:scale-110 hover:text-blue-400"
                  title="Next Episode"
                >
                  <SkipForward className="h-5 w-5 md:h-7 md:w-7" />
                </button>
              )}
            </div>

            {!isTizen && (
              <div className="flex items-center space-x-2 [&_svg]:!h-5 [&_svg]:!w-5 md:[&_svg]:!h-7 md:[&_svg]:!w-7">
                <VolumeControl />
              </div>
            )}

            <div className="flex items-center space-x-1 whitespace-nowrap font-mono text-[11px] text-gray-300 sm:text-xs md:text-sm">
              <span>{formatTime(currentTime)}</span>
              <span>/</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className="flex flex-shrink-0 items-center gap-2 sm:gap-5 md:gap-8">
            {!isReceiver && (
              <button
                type="button"
                data-focusable="true"
                data-control="cast-button"
                onClick={() => {
                  refreshReceivers();
                  if (isSettingsMenuOpen && activeSettingsMenu === 'cast') {
                    setIsSettingsMenuOpen(false);
                  } else {
                    setIsSettingsMenuOpen(true);
                    onActiveSettingsMenuChange('cast');
                  }
                }}
                className="hidden text-white hover:text-blue-400 md:block"
                title="Cast"
              >
                <FaChromecast className="h-5 w-5 md:h-6 md:w-6" />
              </button>
            )}

            {episodes && episodes.length > 0 && (
              <button
                type="button"
                data-focusable="true"
                data-control="episodes-button"
                onClick={() => setShowEpisodeList(true)}
                className="hidden text-white hover:text-blue-400 md:block"
                title="Episodes"
              >
                <ListVideo className="h-5 w-5 md:h-6 md:w-6" />
              </button>
            )}

            <div className="settings-menu-container relative flex items-center justify-center">
              <button
                type="button"
                data-focusable="true"
                data-control="settings-menu"
                title="Settings"
                onClick={() => {
                  if (isSettingsMenuOpen) {
                    setIsSettingsMenuOpen(false);
                  } else {
                    setIsSettingsMenuOpen(true);
                    onActiveSettingsMenuChange('main');
                  }
                }}
                className="hidden text-white hover:text-blue-400 md:block"
              >
                <SettingsIcon className="h-4 w-4 md:h-6 md:w-6" />
              </button>
              <SettingsMenu />
            </div>

            {!isTizen && (
              <button
                type="button"
                data-focusable="true"
                data-control="fullscreen"
                onClick={toggleFullscreen}
                className="flex min-h-[36px] min-w-[36px] items-center justify-center text-white hover:text-blue-400 md:min-h-0 md:min-w-0"
                title="Fullscreen (F)"
              >
                {isFullscreen ? (
                  <MinimizeIcon className="h-5 w-5 md:h-6 md:w-6" />
                ) : (
                  <MaximizeIcon className="h-5 w-5 md:h-6 md:w-6" />
                )}
              </button>
            )}

            {/* Mobile More Options Button */}
            <div className="relative flex items-center justify-center md:hidden">
              <button
                type="button"
                data-focusable="true"
                data-control="more-options"
                onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
                className="flex min-h-[36px] min-w-[36px] items-center justify-center p-1.5 text-white transition-colors hover:text-blue-400"
                title="More Options"
              >
                <MoreVertical className="h-5 w-5" />
              </button>
              {isMoreMenuOpen && (
                <div className="more-options-menu absolute bottom-[calc(100%+12px)] right-0 z-50 flex w-48 origin-bottom-right flex-col rounded-xl border border-gray-600/40 bg-gray-900/95 p-2 text-sm text-gray-100 shadow-[0_-10px_40px_rgba(0,0,0,0.7)]">
                  <button
                    type="button"
                    onClick={() => {
                      setUseProxy(!useProxy);
                      setIsMoreMenuOpen(false);
                    }}
                    className="flex items-center space-x-3 rounded px-3 py-2 transition-colors hover:bg-white/10"
                  >
                    {!useProxy ? (
                      <ShieldX className="h-4 w-4 text-gray-400" />
                    ) : (
                      <ShieldCheck className="h-4 w-4 text-green-400" />
                    )}
                    <span>Proxy: {useProxy ? 'On' : 'Off'}</span>
                  </button>

                  {!isReceiver && (
                    <button
                      type="button"
                      onClick={() => {
                        refreshReceivers();
                        setIsSettingsMenuOpen(true);
                        onActiveSettingsMenuChange('cast');
                        setIsMoreMenuOpen(false);
                      }}
                      className="flex items-center space-x-3 rounded px-3 py-2 transition-colors hover:bg-white/10"
                    >
                      <FaChromecast className="h-4 w-4 text-gray-400" />
                      <span>Cast</span>
                    </button>
                  )}

                  {episodes && episodes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowEpisodeList(true);
                        setIsMoreMenuOpen(false);
                      }}
                      className="flex items-center space-x-3 rounded px-3 py-2 transition-colors hover:bg-white/10"
                    >
                      <ListVideo className="h-4 w-4 text-gray-400" />
                      <span>Episodes</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingsMenuOpen(true);
                      onActiveSettingsMenuChange('main');
                      setIsMoreMenuOpen(false);
                    }}
                    className="flex items-center space-x-3 rounded px-3 py-2 transition-colors hover:bg-white/10"
                  >
                    <SettingsIcon className="h-4 w-4 text-gray-400" />
                    <span>Settings</span>
                  </button>

                  <button
                    type="button"
                    onClick={onCycleFitMode}
                    className="flex items-center space-x-3 rounded px-3 py-2 transition-colors hover:bg-white/10"
                  >
                    {fitMode === 'contain' && (
                      <Shrink className="h-4 w-4 text-gray-400" />
                    )}
                    {fitMode === 'cover' && (
                      <SquareDashedBottomCode className="h-4 w-4 text-gray-400" />
                    )}
                    {fitMode === 'fill' && (
                      <Maximize2 className="h-4 w-4 text-gray-400" />
                    )}
                    <span className="capitalize">{fitMode}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

VODControls.displayName = 'VODControls';
