/* eslint-disable @typescript-eslint/no-explicit-any */
import { create } from 'zustand';
import type { VideoContextType, SettingsMenuTab } from '@/context/video/VideoContextTypes';
import type { VideoFitMode, SeekOverlayData } from '@/types';

export interface VideoState extends VideoContextType {
  setVideoContext: (state: Partial<VideoState>) => void;
  setFitMode: (fitMode: VideoFitMode) => void;
  setCopied: (v: boolean) => void;
  setSeekOverlay: (overlay: SeekOverlayData | null) => void;
}

const noop = () => {};

export const useVideoStore = create<VideoState>((set) => ({
  playerRef: { current: null },
  playerContainerRef: { current: null },
  settingsMenuRef: { current: null },

  isPlaying: false,
  isPaused: true,
  isBuffering: false,
  isMuted: false,
  volume: 1,
  currentTime: 0,
  duration: 0,
  bufferedEnd: 0,
  isFullscreen: false,
  playbackRate: 1,

  qualities: [{ id: -1, label: 'Auto', height: 0, bitrate: 0 }],
  selectedQuality: -1,
  selectQuality: noop,
  audioTracks: [],
  selectedAudioTrack: 0,
  selectAudioTrack: noop,
  captionTracks: [{ id: 'off', label: 'Off' }],
  selectedCaptionTrack: 'off',
  selectCaptionTrack: noop,

  isCastAvailable: false,
  isCasting: false,
  isAirPlayAvailable: false,
  promptGoogleCast: noop,
  promptAirPlay: noop,

  useProxy: false,
  controlsVisible: true,
  cursorVisible: true,
  copied: false,
  isTooltipVisible: false,
  focusedIndex: null,
  showChannelList: false,
  showEpisodeList: false,
  seekOverlay: null,
  volumeOverlay: null,
  fitMode: 'contain',
  isSettingsMenuOpen: false,
  activeSettingsMenu: 'main',
  showSettingsButton: true,
  showNextEpisodeButton: false,
  isTransitioningNextEpisode: false,

  currentProgram: null,
  nextProgram: null,
  programProgress: 0,
  liveTime: '',
  isFavorite: false,

  retryCount: 0,
  reloadTrigger: 0,
  isRecovering: false,
  isTizen: false,
  streamError: null,

  contentType: 'movie',
  favorites: [],
  receivers: [],
  isReceiver: false,
  refreshReceivers: noop,

  togglePlay: noop,
  toggleMute: noop,
  changeVolume: noop,
  seekTo: noop,
  toggleFullscreen: noop,
  setPlaybackRate: noop,
  toggleCaptions: noop,

  setVideoContext: (newState) => set((state) => ({ ...state, ...newState })),
  setControlsVisible: (controlsVisible) => set({ controlsVisible }),
  setCursorVisible: (cursorVisible) => set({ cursorVisible }),
  setIsTooltipVisible: (isTooltipVisible) => set({ isTooltipVisible }),
  setFocusedIndex: (focusedIndex) => set({ focusedIndex }),
  setShowChannelList: (showChannelList) => set({ showChannelList }),
  setShowEpisodeList: (showEpisodeList) => set({ showEpisodeList }),
  setShowNextEpisodeButton: (showNextEpisodeButton) => set({ showNextEpisodeButton }),
  setIsSettingsMenuOpen: (val) =>
    set((state) => ({
      isSettingsMenuOpen: typeof val === 'function' ? val(state.isSettingsMenuOpen) : val,
    })),
  setActiveSettingsMenu: (activeSettingsMenu: SettingsMenuTab) => set({ activeSettingsMenu }),
  setFitMode: (fitMode) => set({ fitMode }),
  setUseProxy: (useProxy) => set({ useProxy }),
  setCopied: (copied) => set({ copied }),
  setSeekOverlay: (seekOverlay) => set({ seekOverlay }),
  setStreamError: (streamError) => set({ streamError }),
  dismissStreamError: () => set({ streamError: null }),
  retryPlayback: noop,

  onBack: noop,
  toggleFavorite: noop,
  toggleSettingsMenu: noop,
  toggleChannelList: noop,
  showControlsAndCursor: noop,
  cycleFitMode: noop,
  handleCopyLink: noop,
  handleCast: noop,
  handleVideoClick: noop,
  handleMouseMove: noop,
  handleSkipButtonClick: noop,
}));
