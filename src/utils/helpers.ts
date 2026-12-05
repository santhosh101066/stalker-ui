export const formatTime = (timeInSeconds: number): string => {
  if (isNaN(timeInSeconds) || timeInSeconds < 0) return '00:00';
  const hours = Math.floor(timeInSeconds / 3600);
  const minutes = Math.floor((timeInSeconds % 3600) / 60);
  const seconds = Math.floor(timeInSeconds % 60);
  const paddedSeconds = seconds.toString().padStart(2, '0');
  const paddedMinutes = minutes.toString().padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${paddedMinutes}:${paddedSeconds}`;
  }
  return `${paddedMinutes}:${paddedSeconds}`;
};

export const isTizenDevice = (): boolean => {
  if (typeof window === 'undefined') return false;

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('mock_tizen') === 'true') {
    return true;
  }

  return !!(window as Window & { tizen?: unknown }).tizen;
};

export const getClientDeviceType = (): 'tv' | 'mobile' | 'desktop' => {
  if (typeof window === 'undefined') return 'desktop';
  if (isTizenDevice()) return 'tv';

  const ua = navigator.userAgent.toLowerCase();
  if (
    /smart-tv|smarttv|tizen|webos|appletv|googletv|android tv|crkey|roku|aftb|aftt|aftm|afts|firetv|silk|bravia|netcast|viera|hisense|philips|hbbtv|ce-html/i.test(
      ua
    )
  ) {
    return 'tv';
  }

  if (
    /mobile|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(ua) ||
    (navigator.maxTouchPoints > 1 && window.innerWidth < 768)
  ) {
    return 'mobile';
  }

  return 'desktop';
};

export const isTVDevice = (): boolean => getClientDeviceType() === 'tv';
