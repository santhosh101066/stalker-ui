import React, { useMemo, useState, useEffect } from 'react';
import { FaChromecast } from 'react-icons/fa';
import {
  Maximize2,
  SettingsIcon,
  ShieldCheck,
  ShieldX,
  Shrink,
  SquareDashedBottomCode,
  MoreVertical,
} from 'lucide-react';

import {
  PlayIcon,
  PauseIcon,
  ListIcon,
  HeartSolidIcon,
  HeartOutlineIcon,
  VolumeMutedIcon,
  VolumeUpIcon,
  FullscreenExitIcon,
  FullscreenIcon,
} from '@/components/atoms/Icons';
import { URL_PATHS } from '@/services/api';
import { SettingsMenu } from '@/components/molecules/SettingsMenu';
import { useVideoContext } from '@/context/video';

const formatTimestamp = (timestamp: number): string => {
  if (isNaN(timestamp)) return '...';
  return new Date(timestamp * 1000).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

export const TVControls = React.memo(() => {
  const {
    channelInfo,
    previewChannelInfo,
    currentProgram,
    nextProgram,
    programProgress,
    liveTime,
    isFavorite,
    fitMode,
    isTizen,
    isSettingsMenuOpen,
    activeSettingsMenu,
    isReceiver,
    toggleChannelList: onToggleChannelList,
    cycleFitMode: onCycleFitMode,
    toggleFavorite: onToggleFavorite,
    setActiveSettingsMenu: onActiveSettingsMenuChange,
    setIsSettingsMenuOpen: onSetIsSettingsMenuOpen,
    refreshReceivers,
    useProxy,
    setUseProxy,
    controlsVisible,
    streamError,
    isRecovering,
    retryCount,
    isPaused,
    isMuted,
    volume,
    isFullscreen,
    togglePlay,
    toggleMute,
    toggleFullscreen,
  } = useVideoContext();

  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  useEffect(() => {
    if (!controlsVisible) {
      setIsMoreMenuOpen(false);
    }
  }, [controlsVisible]);

  const isPlaying = !isPaused;
  const baseUrl = URL_PATHS.HOST === '/' ? '' : URL_PATHS.HOST;
  const activeChannel = previewChannelInfo || channelInfo;

  const channelImgSrc = useMemo(() => {
    if (!activeChannel?.screenshot_uri) return null;
    return activeChannel.screenshot_uri.startsWith('http')
      ? activeChannel.screenshot_uri
      : `${baseUrl}/api/images${activeChannel.screenshot_uri.startsWith('/') ? '' : '/'}${activeChannel.screenshot_uri}`;
  }, [activeChannel, baseUrl]);

  const currentProgName =
    currentProgram?.name || activeChannel?.name || 'Current Program';
  const currentProgTime = currentProgram
    ? `${formatTimestamp(parseInt(currentProgram.start_timestamp))} - ${formatTimestamp(parseInt(currentProgram.stop_timestamp))}`
    : previewChannelInfo
      ? '...'
      : 'Now';

  const nextProgName =
    nextProgram?.name || (previewChannelInfo ? '...' : 'Next Program');
  const nextProgTime = nextProgram
    ? formatTimestamp(parseInt(nextProgram.start_timestamp))
    : '...';

  return (
    <div
      className={`${controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'} absolute bottom-0.5 left-0.5 right-0.5 p-0.5 text-white md:bottom-4 md:left-4 md:right-4 md:p-2.5`}
    >
      <div className="rounded-lg border border-gray-700/80 bg-gray-800 bg-opacity-60 p-1 shadow-2xl md:p-2.5">
        <div className="mb-0.5 flex items-center justify-between md:mb-2">
          <div className="flex min-w-0 items-center">
            {channelImgSrc && (
              <img
                src={channelImgSrc}
                alt={activeChannel?.name || 'Channel Logo'}
                className="mr-1 h-3.5 w-5 flex-shrink-0 rounded-sm bg-black object-contain p-px md:mr-3 md:h-10 md:w-12"
              />
            )}
            <span className="text-xs font-bold leading-tight md:text-2xl">
              {activeChannel?.number}
            </span>
            <span className="ml-1 truncate text-[11px] font-semibold leading-tight md:ml-4 md:text-xl">
              {activeChannel?.name}
            </span>
          </div>
          <div className="ml-1.5 flex-shrink-0 text-[10px] leading-tight text-gray-200 md:ml-4 md:text-lg">
            {liveTime}
          </div>
        </div>

        <div className="ml-1 sm:ml-6 md:ml-16">
          <div
            className={`flex items-center justify-between rounded-sm px-1.5 py-0.5 md:p-1.5 md:px-3 ${
              streamError
                ? 'bg-amber-600/90 text-white shadow-sm'
                : isRecovering
                  ? 'animate-pulse bg-blue-600/90 text-white'
                  : 'bg-red-700 bg-opacity-80 text-white'
            }`}
          >
            <span className="truncate text-[10px] font-semibold leading-tight md:text-base">
              {streamError
                ? `STB Notice: Channel unavailable (${streamError.includes('404') ? '404' : streamError.includes('403') ? '403' : 'Signal Loss'})`
                : isRecovering
                  ? `STB Status: Connecting to stream... (${retryCount > 0 ? `Attempt ${retryCount}` : 'Establishing signal'})`
                  : currentProgName}
            </span>
            <span className="ml-1.5 flex-shrink-0 text-[9px] leading-tight md:text-sm">
              {streamError
                ? 'OFFLINE'
                : isRecovering
                  ? 'CONNECTING'
                  : currentProgTime}
            </span>
          </div>

          <div className="flex items-center justify-between px-1.5 py-px md:p-1.5 md:px-3">
            <span className="truncate text-[10px] leading-tight text-gray-200 md:text-base">
              {streamError
                ? 'Use Ch +/- (Page Up/Down) or Channel List to switch channels'
                : nextProgName}
            </span>
            <span className="ml-1.5 flex-shrink-0 text-[9px] leading-tight text-gray-300 md:text-sm">
              {streamError ? '' : nextProgTime}
            </span>
          </div>
        </div>

        <div className="mt-0.5 h-0.5 w-full rounded-full bg-gray-600 md:mt-2 md:h-1.5">
          <div
            className="h-0.5 rounded-full bg-green-500 md:h-1.5"
            style={{ width: `${programProgress}%` }}
          />
        </div>

        <div className="mt-1 flex items-center justify-between px-1 text-sm text-gray-200 md:mt-2">
          <div className="flex items-center gap-2.5 md:gap-4">
            <button
              type="button"
              data-focusable="true"
              data-control="play-pause"
              onClick={togglePlay}
              className="text-white hover:text-blue-400"
            >
              {isPlaying ? (
                <PauseIcon className="h-4 w-4 md:h-6 md:w-6" />
              ) : (
                <PlayIcon className="h-4 w-4 md:h-6 md:w-6" />
              )}
            </button>
            <button
              type="button"
              data-focusable="true"
              onClick={onToggleChannelList}
              className="text-white hover:text-blue-400"
            >
              <ListIcon className="h-4 w-4 md:h-6 md:w-6" />
            </button>
          </div>

          <div className="flex items-center gap-2.5 md:gap-4">
            <div className="relative flex items-center gap-1.5">
              {!isReceiver && (
                <button
                  type="button"
                  data-focusable="true"
                  data-control="cast-button"
                  title="Cast"
                  onClick={() => {
                    refreshReceivers();
                    if (isSettingsMenuOpen && activeSettingsMenu === 'cast') {
                      onSetIsSettingsMenuOpen(false);
                    } else {
                      onSetIsSettingsMenuOpen(true);
                      onActiveSettingsMenuChange('cast');
                    }
                  }}
                  className="mr-1 hidden text-white hover:text-blue-400 md:mr-2 md:block"
                >
                  <FaChromecast className="h-4 w-4 md:h-6 md:w-6" />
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
                      onSetIsSettingsMenuOpen(false);
                    } else {
                      onSetIsSettingsMenuOpen(true);
                      onActiveSettingsMenuChange('main');
                    }
                  }}
                  className="hidden text-white hover:text-blue-400 md:block"
                >
                  <SettingsIcon className="h-4 w-4 md:h-6 md:w-6" />
                </button>
                <SettingsMenu />
              </div>
            </div>

            <button
              type="button"
              data-focusable="true"
              onClick={() => onToggleFavorite(activeChannel)}
              className="text-white hover:text-yellow-400"
            >
              {isFavorite ? (
                <HeartSolidIcon className="h-4 w-4 text-yellow-400 md:h-6 md:w-6" />
              ) : (
                <HeartOutlineIcon className="h-4 w-4 md:h-6 md:w-6" />
              )}
            </button>

            {!isTizen && (
              <>
                <button
                  type="button"
                  data-focusable="true"
                  onClick={toggleMute}
                  className="text-white hover:text-blue-400"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeMutedIcon className="h-4 w-4 md:h-6 md:w-6" />
                  ) : (
                    <VolumeUpIcon className="h-4 w-4 md:h-6 md:w-6" />
                  )}
                </button>
                <button
                  type="button"
                  data-focusable="true"
                  data-control="fullscreen"
                  onClick={toggleFullscreen}
                  className="text-white hover:text-blue-400"
                >
                  {isFullscreen ? (
                    <FullscreenExitIcon className="h-4 w-4 md:h-6 md:w-6" />
                  ) : (
                    <FullscreenIcon className="h-4 w-4 md:h-6 md:w-6" />
                  )}
                </button>
              </>
            )}

            {/* Mobile More Options Button */}
            <div className="relative flex items-center justify-center md:hidden">
              <button
                type="button"
                data-focusable="true"
                data-control="more-options"
                onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
                className="p-1.5 text-white transition-colors hover:text-blue-400"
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

                  {!isReceiver && (
                    <button
                      type="button"
                      onClick={() => {
                        refreshReceivers();
                        onSetIsSettingsMenuOpen(true);
                        onActiveSettingsMenuChange('cast');
                        setIsMoreMenuOpen(false);
                      }}
                      className="flex items-center space-x-3 rounded px-3 py-2 transition-colors hover:bg-white/10"
                    >
                      <FaChromecast className="h-4 w-4 text-gray-400" />
                      <span>Cast</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onSetIsSettingsMenuOpen(true);
                      onActiveSettingsMenuChange('main');
                      setIsMoreMenuOpen(false);
                    }}
                    className="flex items-center space-x-3 rounded px-3 py-2 transition-colors hover:bg-white/10"
                  >
                    <SettingsIcon className="h-4 w-4 text-gray-400" />
                    <span>Settings</span>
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

TVControls.displayName = 'TVControls';
