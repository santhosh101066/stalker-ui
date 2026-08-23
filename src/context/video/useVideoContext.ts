import { useVideoStore } from '@/stores/useVideoStore';
import type { VideoContextType } from '@/context/video/VideoContextTypes';

/**
 * useVideoContext hook adapter backed by Zustand useVideoStore.
 * Allows all video components (TopBar, SettingsMenu, TVControls, VODControls, VideoPlayerContent)
 * to continue functioning seamlessly while also opening the path to granular Zustand selectors.
 */
export const useVideoContext = (): VideoContextType => {
  return useVideoStore();
};
