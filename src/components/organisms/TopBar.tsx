import React from 'react';
import { useVideoContext } from '@/context/video';
import { BackArrowIcon } from '@/components/atoms/Icons';
import { AlertCircle } from 'lucide-react';

interface TopBarProps {
  onBack: () => void;
  onReport?: () => void;
}

export const TopBar = React.memo<TopBarProps>(({ onBack, onReport }) => {
  const { isTizen, controlsVisible, item, seriesItem, channelInfo, contentType } =
    useVideoContext();

  const mainTitle =
    contentType === 'tv'
      ? channelInfo?.name || ''
      : seriesItem?.name || seriesItem?.title || item?.title || item?.name || '';

  const episodeLabel =
    contentType !== 'tv' && seriesItem && (item?.series_number || item?.name || item?.title)
      ? [
          item?.series_number ? `E${item.series_number}` : null,
          item?.name || item?.title,
        ]
          .filter(Boolean)
          .join(' • ')
      : '';

  return (
    <div
      className={`top-bar-container ${controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'} absolute left-0 right-0 top-0 bg-gradient-to-b from-black/80 via-black/40 to-transparent p-3 md:p-5`}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center space-x-3 md:space-x-4">
          {!isTizen && (
            <button
              type="button"
              data-focusable="true"
              data-control="topbar-btn"
              onClick={onBack}
              className="flex flex-shrink-0 items-center rounded-lg border border-gray-700/50 bg-gray-900/70 px-2.5 py-1 text-xs text-white shadow-sm backdrop-blur-md transition-all duration-200 hover:bg-gray-800/90 active:scale-95 md:px-3 md:py-1.5 md:text-sm"
            >
              <BackArrowIcon className="h-3.5 w-3.5 md:mr-1.5 md:h-4 md:w-4" />
              <span className="hidden md:inline">Back</span>
            </button>
          )}

          {mainTitle && (
            <div className="min-w-0 text-left">
              <h2 className="truncate text-sm font-bold text-white drop-shadow md:text-lg">
                {mainTitle}
              </h2>
              {episodeLabel && episodeLabel !== mainTitle && (
                <p className="truncate text-xs text-gray-300 md:text-sm">
                  {episodeLabel}
                </p>
              )}
            </div>
          )}
        </div>

        {!isTizen && onReport && (
          <button
            type="button"
            data-focusable="true"
            data-control="topbar-btn"
            onClick={onReport}
            title="Report Playback Issue"
            className="flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-400 shadow-sm backdrop-blur-md transition-all duration-200 hover:bg-red-500/20 hover:text-red-300 active:scale-95 md:px-3 md:py-1.5"
          >
            <AlertCircle className="h-4 w-4" />
            <span className="hidden sm:inline">Report Issue</span>
          </button>
        )}
      </div>
    </div>
  );
});

TopBar.displayName = 'TopBar';
