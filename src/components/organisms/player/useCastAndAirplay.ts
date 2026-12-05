/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';

interface UseCastAndAirplayProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  streamUrl?: string | null;
  rawStreamUrl?: string | null;
  title: string;
  poster?: string;
  contentType: 'movie' | 'series' | 'tv';
  isTizen: boolean;
}

const CAST_SDK_URL =
  'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
const DEFAULT_RECEIVER_APP_ID = 'CC1AD845';

export function useCastAndAirplay({
  videoRef,
  streamUrl,
  rawStreamUrl,
  title,
  poster,
  contentType,
  isTizen,
}: UseCastAndAirplayProps) {
  const [isCastAvailable, setIsCastAvailable] = useState(false);
  const [isCasting, setIsCasting] = useState(false);
  const [isAirPlayAvailable, setIsAirPlayAvailable] = useState(false);

  // Detect Safari AirPlay capability on the <video> element
  useEffect(() => {
    const videoEl = videoRef.current as any;
    if (!videoEl) return;

    if (typeof videoEl.webkitShowPlaybackTargetPicker === 'function') {
      setIsAirPlayAvailable(true);
    }

    const handleTargetAvailable = (event: any) => {
      if (event?.availability === 'available') {
        setIsAirPlayAvailable(true);
      }
    };
    videoEl.addEventListener(
      'webkitplaybacktargetavailabilitychanged',
      handleTargetAvailable
    );
    return () => {
      videoEl.removeEventListener(
        'webkitplaybacktargetavailabilitychanged',
        handleTargetAvailable
      );
    };
  }, [videoRef]);

  // Lazily initialize Google Cast Web Sender SDK on non-Tizen browsers
  useEffect(() => {
    if (isTizen || typeof window === 'undefined') return;

    const win = window as any;
    const initCast = () => {
      try {
        if (!win.cast?.framework || !win.chrome?.cast) return;
        const context = win.cast.framework.CastContext.getInstance();
        context.setOptions({
          receiverApplicationId: DEFAULT_RECEIVER_APP_ID,
          autoJoinPolicy: win.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
        });
        setIsCastAvailable(true);

        const stateListener = (e: any) => {
          const connected =
            e.castState === win.cast.framework.CastState.CONNECTED;
          setIsCasting(connected);
        };
        context.addEventListener(
          win.cast.framework.CastContextEventType.CAST_STATE_CHANGED,
          stateListener
        );
      } catch (err) {
        console.warn('[GoogleCast] Init skipped:', err);
      }
    };

    if (win.cast?.framework) {
      initCast();
      return;
    }

    win.__onGCastApiAvailable = (isAvailable: boolean) => {
      if (isAvailable) initCast();
    };

    if (!document.querySelector(`script[src="${CAST_SDK_URL}"]`)) {
      const script = document.createElement('script');
      script.src = CAST_SDK_URL;
      script.async = true;
      script.onerror = () => {
        console.warn('[GoogleCast] Failed to load Cast SDK');
      };
      document.head.appendChild(script);
    }
  }, [isTizen]);

  const promptGoogleCast = useCallback(async () => {
    const win = window as any;
    if (!win.cast?.framework || !win.chrome?.cast) {
      toast.info('Google Cast is only supported in Chrome / Cast-enabled browsers.');
      return;
    }

    const targetUrl = streamUrl || rawStreamUrl;
    if (!targetUrl) {
      toast.error('No active stream URL to cast.');
      return;
    }

    // Chromecast devices must receive an absolute URL reachable on the LAN
    const absoluteUrl = targetUrl.startsWith('http')
      ? targetUrl
      : `${window.location.origin}${targetUrl.startsWith('/') ? '' : '/'}${targetUrl}`;

    try {
      const context = win.cast.framework.CastContext.getInstance();
      await context.requestSession();
      const session = context.getCurrentSession();
      if (!session) return;

      const isHls =
        absoluteUrl.toLowerCase().includes('.m3u8') ||
        (rawStreamUrl || '').toLowerCase().includes('.m3u8') ||
        contentType === 'tv';

      const mediaInfo = new win.chrome.cast.media.MediaInfo(
        absoluteUrl,
        isHls ? 'application/x-mpegurl' : 'video/mp4'
      );
      mediaInfo.streamType =
        contentType === 'tv'
          ? win.chrome.cast.media.StreamType.LIVE
          : win.chrome.cast.media.StreamType.BUFFERED;

      const metadata = new win.chrome.cast.media.GenericMediaMetadata();
      metadata.title = title;
      if (poster) {
        const absPoster = poster.startsWith('http')
          ? poster
          : `${window.location.origin}${poster.startsWith('/') ? '' : '/'}${poster}`;
        metadata.images = [new win.chrome.cast.Image(absPoster)];
      }
      mediaInfo.metadata = metadata;

      const request = new win.chrome.cast.media.LoadRequest(mediaInfo);
      request.currentTime = videoRef.current?.currentTime || 0;
      request.autoplay = true;

      await session.loadMedia(request);
      videoRef.current?.pause();
      setIsCasting(true);
      toast.success(`Casting "${title}" to Chromecast`);
    } catch (err: any) {
      const code = err?.code || err;
      if (code === 'cancel') return;
      if (code === 'timeout') {
        toast.error('Google Cast connection timed out.');
      } else if (code === 'receiver_unavailable') {
        toast.info('No Google Cast devices found on your network.');
      } else {
        toast.error(`Cast failed: ${err?.description || err?.message || String(err)}`);
      }
    }
  }, [streamUrl, rawStreamUrl, contentType, title, poster, videoRef]);

  const promptAirPlay = useCallback(() => {
    const videoEl = videoRef.current as any;
    if (videoEl && typeof videoEl.webkitShowPlaybackTargetPicker === 'function') {
      try {
        videoEl.webkitShowPlaybackTargetPicker();
      } catch (err) {
        console.warn('[AirPlay] Picker error:', err);
        toast.error('Unable to open AirPlay picker.');
      }
    } else {
      toast.info('AirPlay is only available in Safari on Apple devices.');
    }
  }, [videoRef]);

  return {
    isCastAvailable,
    isCasting,
    isAirPlayAvailable,
    promptGoogleCast,
    promptAirPlay,
  };
}
