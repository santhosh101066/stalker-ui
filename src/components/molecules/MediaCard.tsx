import React, { useState, useEffect, useCallback } from 'react';
import { URL_PATHS } from '@/services/api';
import type { MediaItem } from '@/types';

interface MediaCardProps {
  item: MediaItem;
  onClick: (item: MediaItem) => void;
  progressPercent?: number;
  isCompleted?: boolean;
  onHold?: (item: MediaItem) => void;
}

const MediaCard: React.FC<MediaCardProps> = ({
  item,
  onClick,
  progressPercent,
  isCompleted = false,
  onHold,
}) => {
  const [imageError, setImageError] = useState(false);

  const [isVisible, setIsVisible] = useState(false);
  const cardRef = React.useRef<HTMLDivElement>(null);
  const pressTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const isLongPress = React.useRef(false);

  const [isHolding, setIsHolding] = useState(false);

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

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.disconnect();
          }
        });
      },
      {
        rootMargin: '100px',
        threshold: 0.1,
      }
    );

    const currentCardRef = cardRef.current;
    if (currentCardRef) {
      observer.observe(currentCardRef);
    }

    return () => {
      if (currentCardRef) {
        observer.unobserve(currentCardRef);
      }
    };
  }, []);

  const startPress = useCallback(
    (e: React.TouchEvent | React.MouseEvent | React.KeyboardEvent) => {
      if (e.type === 'keydown' && 'keyCode' in e && e.keyCode !== 13) return;
      isLongPress.current = false;
      setIsHolding(true);
      if (pressTimerRef.current) clearTimeout(pressTimerRef.current);
      pressTimerRef.current = setTimeout(() => {
        isLongPress.current = true;
        if (onHold) {
          onHold(item);
        }
      }, 800);
    },
    [item, onHold]
  );

  const endPress = useCallback(() => {
    setIsHolding(false);
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    if (isLongPress.current) {
      e.preventDefault();
      e.stopPropagation();
      isLongPress.current = false;
      return;
    }
    onClick(item);
  };

  const displayProgress = progressPercent ?? item.progressPercent;

  return (
    <div
      ref={cardRef}
      className="group relative transform cursor-pointer overflow-hidden rounded-xl border border-stalker-light/20 bg-[#0f1f3d] transition-all duration-300 hover:scale-[1.03] hover:border-stalker-light/50 hover:bg-[#0f1f3d] hover:shadow-2xl hover:shadow-stalker-dark/30"
      onClick={handleClick}
      onTouchStart={startPress}
      onTouchEnd={endPress}
      onTouchMove={endPress}
      onMouseDown={startPress}
      onMouseUp={endPress}
      onMouseLeave={endPress}
      onKeyDown={(e) => {
        if (e.keyCode === 13) {
          startPress(e);
        }
      }}
      onKeyUp={(e) => {
        if (e.keyCode === 13) {
          endPress();
        }
      }}
      title={displayTitle}
      data-focusable="true"
      tabIndex={-1}
    >
      {isCompleted && (
        <div className="absolute right-2 top-2 z-10 h-3 w-3 rounded-full bg-green-500"></div>
      )}

      <div className="relative flex aspect-[2/3] w-full items-center justify-center overflow-hidden bg-black/20 md:aspect-auto md:h-56">
        {isVisible && imageUrl && !imageError ? (
          <img
            src={imageUrl}
            alt={displayTitle}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-white/10 to-transparent">
            <span className="select-none text-2xl font-bold text-white/30 md:text-4xl">
              {initials}
            </span>
          </div>
        )}

        {displayProgress !== undefined && displayProgress > 0 && (
          <div className="absolute bottom-0 left-0 h-1 w-full bg-gray-600/80">
            <div
              className="h-full bg-gradient-to-r from-stalker-light to-stalker-dark transition-all duration-300"
              style={{ width: `${Math.min(100, displayProgress)}%` }}
            />
          </div>
        )}
      </div>
      <div className="flex min-h-[48px] items-center justify-center p-3 md:min-h-[56px] md:p-4">
        <h3
          className={`w-full text-center text-sm font-bold text-white transition-colors duration-300 group-hover:text-stalker-light md:text-base ${isHolding ? 'line-clamp-none whitespace-normal break-words' : 'line-clamp-1 overflow-hidden text-ellipsis whitespace-nowrap'}`}
        >
          {displayTitle}
        </h3>
      </div>
    </div>
  );
};

export default MediaCard;
