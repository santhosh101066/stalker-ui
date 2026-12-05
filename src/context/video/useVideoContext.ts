import { useContext } from 'react';
import {
  VideoContext,
  type VideoContextType,
} from '@/context/video/VideoContextTypes';
import { useVideoStore } from '@/stores/useVideoStore';

/**
 * Reads directly from VideoContext when inside VideoProvider (ensuring refs
 * and state are always synchronous on Render #1), falling back to useVideoStore.
 */
export const useVideoContext = (): VideoContextType => {
  const ctx = useContext(VideoContext);
  const store = useVideoStore((s) => (ctx ? null : s));
  return ctx ?? (store as VideoContextType);
};
