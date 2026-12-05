import { useRef, useEffect } from 'react';

interface UsePlayerGesturesProps {
  playerRef: React.RefObject<HTMLVideoElement | null>;
  playerContainerRef: React.RefObject<HTMLDivElement | null>;
  controlsVisible: boolean;
  setControlsVisible: (visible: boolean) => void;
  handleSkipButtonClick: (seconds: number) => void;
  toggleFullscreen: () => void;
  speedBannerRef: React.RefObject<HTMLDivElement | null>;
}

export function usePlayerGestures({
  playerRef,
  playerContainerRef,
  controlsVisible,
  setControlsVisible,
  handleSkipButtonClick,
  toggleFullscreen,
  speedBannerRef,
}: UsePlayerGesturesProps) {
  const lastTouchTime = useRef(0);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const lastTapReleaseTimeRef = useRef<number>(0);
  const singleTapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevPlaybackRateRef = useRef<number>(1);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      if (singleTapTimeoutRef.current) clearTimeout(singleTapTimeoutRef.current);
    };
  }, []);

  const isIgnoredTarget = (target: HTMLElement | null) => {
    if (!target) return false;
    return Boolean(
      target.closest('button') ||
        target.closest('input') ||
        target.closest('[data-control="seekbar"]') ||
        target.closest('.more-options-menu') ||
        target.closest('.settings-menu-container') ||
        target.closest('[data-control^="settings-"]') ||
        target.closest('.episode-overlay') ||
        target.closest('.channel-list')
    );
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    lastTouchTime.current = Date.now();
    if (isIgnoredTarget(e.target as HTMLElement)) return;

    if (e.touches.length === 1) {
      const touch = e.touches[0];
      longPressTimerRef.current = setTimeout(() => {
        const videoEl = playerRef.current;
        if (videoEl) {
          prevPlaybackRateRef.current = videoEl.playbackRate || 1;
          videoEl.playbackRate = 2.0;
          if (speedBannerRef.current) {
            speedBannerRef.current.style.display = 'flex';
          }
        }
      }, 450);

      touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button === 0) {
      if (isIgnoredTarget(e.target as HTMLElement)) return;

      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = setTimeout(() => {
        const videoEl = playerRef.current;
        if (videoEl) {
          prevPlaybackRateRef.current = videoEl.playbackRate || 1;
          videoEl.playbackRate = 2.0;
          if (speedBannerRef.current) {
            speedBannerRef.current.style.display = 'flex';
          }
        }
      }, 450);
    }
  };

  const handlePointerUp = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    const videoEl = playerRef.current;
    if (videoEl && videoEl.playbackRate === 2.0 && prevPlaybackRateRef.current !== 2.0) {
      videoEl.playbackRate = prevPlaybackRateRef.current;
      if (speedBannerRef.current) {
        speedBannerRef.current.style.display = 'none';
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    const videoEl = playerRef.current;
    if (videoEl && videoEl.playbackRate === 2.0 && prevPlaybackRateRef.current !== 2.0) {
      videoEl.playbackRate = prevPlaybackRateRef.current;
      if (speedBannerRef.current) {
        speedBannerRef.current.style.display = 'none';
      }
      e.preventDefault();
      return;
    }

    if (isIgnoredTarget(e.target as HTMLElement)) return;

    const touchDuration = Date.now() - lastTouchTime.current;
    if (touchDuration < 300 && touchStartPosRef.current) {
      const changedTouch = e.changedTouches[0];
      const diffX = Math.abs(changedTouch.clientX - touchStartPosRef.current.x);
      const diffY = Math.abs(changedTouch.clientY - touchStartPosRef.current.y);

      if (diffX < 20 && diffY < 20) {
        const now = Date.now();
        const timeSinceLastTap = now - lastTapReleaseTimeRef.current;
        lastTapReleaseTimeRef.current = now;

        const containerWidth =
          playerContainerRef.current?.getBoundingClientRect().width ||
          window.innerWidth;
        const ratio = changedTouch.clientX / containerWidth;

        if (timeSinceLastTap < 300) {
          if (singleTapTimeoutRef.current) {
            clearTimeout(singleTapTimeoutRef.current);
            singleTapTimeoutRef.current = null;
          }

          if (ratio < 0.3) {
            handleSkipButtonClick(-10);
          } else if (ratio > 0.7) {
            handleSkipButtonClick(10);
          } else {
            toggleFullscreen();
          }
        } else {
          if (singleTapTimeoutRef.current) {
            clearTimeout(singleTapTimeoutRef.current);
          }
          singleTapTimeoutRef.current = setTimeout(() => {
            setControlsVisible(!controlsVisible);
            singleTapTimeoutRef.current = null;
          }, 250);
        }
      }
    }
  };

  return {
    handleTouchStart,
    handleTouchEnd,
    handlePointerDown,
    handlePointerUp,
    lastTouchTime,
  };
}
