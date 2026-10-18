import { useRef, useEffect } from 'react';
import type { MediaPlayerInstance, MediaRemoteControl } from '@vidstack/react';

interface UsePlayerGesturesProps {
  playerRef: React.RefObject<MediaPlayerInstance | null>;
  playerContainerRef: React.RefObject<HTMLDivElement | null>;
  controlsVisible: boolean;
  setControlsVisible: (visible: boolean) => void;
  handleSkipButtonClick: (seconds: number) => void;
  remote: MediaRemoteControl;
  speedBannerRef: React.RefObject<HTMLDivElement | null>;
}

export function usePlayerGestures({
  playerRef,
  playerContainerRef,
  controlsVisible,
  setControlsVisible,
  handleSkipButtonClick,
  remote,
  speedBannerRef,
}: UsePlayerGesturesProps) {
  const lastTouchTime = useRef(0);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const lastTapReleaseTimeRef = useRef<number>(0);
  const singleTapTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      if (singleTapTimeoutRef.current) clearTimeout(singleTapTimeoutRef.current);
    };
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => {
    lastTouchTime.current = Date.now();

    const target = e.target as HTMLElement;
    if (
      target &&
      (target.closest('button') ||
        target.closest('.media-controls') ||
        target.closest('.more-options-menu') ||
        target.closest('.settings-menu-container') ||
        target.closest('[data-control^="settings-"]') ||
        target.closest('.episode-overlay') ||
        target.closest('.channel-list'))
    ) {
      return;
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0];
      const touchX = touch.clientX;
      const touchY = touch.clientY;

      longPressTimerRef.current = setTimeout(() => {
        const player = playerRef.current;
        if (player) {
          player.playbackRate = 2.0;
          if (speedBannerRef.current) {
            speedBannerRef.current.style.display = 'flex';
          }
        }
      }, 450);

      touchStartPosRef.current = { x: touchX, y: touchY };
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button === 0) {
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.closest('button') ||
          target.closest('.media-controls') ||
          target.closest('.more-options-menu') ||
          target.closest('.settings-menu-container') ||
          target.closest('[data-control^="settings-"]') ||
          target.closest('.episode-overlay') ||
          target.closest('.channel-list'))
      ) {
        return;
      }

      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = setTimeout(() => {
        const player = playerRef.current;
        if (player) {
          player.playbackRate = 2.0;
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
    const player = playerRef.current;
    if (player && player.playbackRate === 2.0) {
      player.playbackRate = 1.0;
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

    const player = playerRef.current;
    if (player && player.playbackRate === 2.0) {
      player.playbackRate = 1.0;
      if (speedBannerRef.current) {
        speedBannerRef.current.style.display = 'none';
      }
      e.preventDefault();
      return;
    }

    const target = e.target as HTMLElement;
    if (
      target &&
      (target.closest('button') ||
        target.closest('.media-controls') ||
        target.closest('.more-options-menu') ||
        target.closest('.settings-menu-container') ||
        target.closest('[data-control^="settings-"]') ||
        target.closest('.episode-overlay') ||
        target.closest('.channel-list'))
    ) {
      return;
    }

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
        const tapX = changedTouch.clientX;
        const ratio = tapX / containerWidth;

        if (timeSinceLastTap < 300) {
          // Double tap
          if (singleTapTimeoutRef.current) {
            clearTimeout(singleTapTimeoutRef.current);
            singleTapTimeoutRef.current = null;
          }

          if (ratio < 0.3) {
            handleSkipButtonClick(-10);
          } else if (ratio > 0.7) {
            handleSkipButtonClick(10);
          } else {
            remote.toggleFullscreen();
          }
        } else {
          // Single tap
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

  const handleTapBackground = (e: React.MouseEvent) => {
    // If click was directly on background video container
    const target = e.target as HTMLElement;
    if (
      target &&
      !target.closest('button') &&
      !target.closest('a') &&
      !target.closest('[data-focusable="true"]') &&
      !target.closest('.more-options-menu') &&
      !target.closest('.settings-menu-container')
    ) {
      setControlsVisible(!controlsVisible);
    }
  };

  return {
    handleTouchStart,
    handleTouchEnd,
    handlePointerDown,
    handlePointerUp,
    handleTapBackground,
    lastTouchTime,
  };
}
