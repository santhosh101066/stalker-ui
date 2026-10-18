/* eslint-disable @typescript-eslint/no-explicit-any */
import { create } from 'zustand';
import type { RefObject } from 'react';
import type { VideoFitMode, SeekOverlayData } from '@/types';
import type { MediaProviderAdapter } from '@vidstack/react';

export interface VideoState {
  // --- Refs ---
  playerRef: RefObject<any>;
  playerContainerRef: RefObject<HTMLDivElement | null>;
  settingsMenuRef: RefObject<HTMLDivElement | null>;

  useProxy: boolean;

  // --- UI States ---
  controlsVisible: boolean;
  cursorVisible: boolean;
  copied: boolean;
  isTooltipVisible: boolean;
  focusedIndex: number | null;
  showChannelList: boolean;
  showEpisodeList: boolean;
  seekOverlay: SeekOverlayData | null;
  fitMode: VideoFitMode;
  isSettingsMenuOpen: boolean;
  activeSettingsMenu:
    | 'main'
    | 'quality'
    | 'audio'
    | 'subtitles'
    | 'subtitles_style'
    | 'subtitles_size'
    | 'subtitles_color'
    | 'subtitles_bg'
    | 'cast'
    | 'fit_mode';
  showSettingsButton: boolean;
  showNextEpisodeButton: boolean;
  isTransitioningNextEpisode: boolean;

  // --- Live TV States ---
  currentProgram: any | null;
  nextProgram: any | null;
  programProgress: number;
  liveTime: string;
  isFavorite: boolean;

  // --- System States ---
  retryCount: number;
  reloadTrigger: number;
  isRecovering: boolean;
  isTizen: boolean;
  streamError: string | null;

  // --- Data / Props ---
  streamUrl?: string | null;
  rawStreamUrl?: string | null;
  itemId?: string | null;
  subtitles?: any[];
  contentType: 'movie' | 'series' | 'tv';
  mediaId?: string | null;
  item?: any;
  seriesItem?: any;
  channelInfo?: any;
  previewChannelInfo?: any;
  epgData?: any;
  channels?: any[];
  episodes?: any[];
  initialPlaybackState?: any;
  channelGroups?: any[];
  favorites: string[];
  recentChannels?: string[];
  receivers: any[];
  isReceiver: boolean;

  // --- Actions / Setters ---
  setVideoContext: (state: Partial<VideoState>) => void;
  setControlsVisible: (v: boolean) => void;
  setCursorVisible: (v: boolean) => void;
  setIsTooltipVisible: (v: boolean) => void;
  setFocusedIndex: (i: number | null) => void;
  setShowChannelList: (v: boolean) => void;
  setShowEpisodeList: (v: boolean) => void;
  setShowNextEpisodeButton: (v: boolean) => void;
  setIsSettingsMenuOpen: (v: boolean | ((prev: boolean) => boolean)) => void;
  setActiveSettingsMenu: (
    menu:
      | 'main'
      | 'quality'
      | 'audio'
      | 'subtitles'
      | 'subtitles_style'
      | 'subtitles_size'
      | 'subtitles_color'
      | 'subtitles_bg'
      | 'cast'
  ) => void;
  setFitMode: (fitMode: VideoFitMode) => void;
  setUseProxy: (v: boolean) => void;
  setCopied: (v: boolean) => void;
  setSeekOverlay: (overlay: SeekOverlayData | null) => void;

  setStreamError: (streamError: string | null) => void;
  dismissStreamError: () => void;
  retryPlayback: () => void;

  // App handlers passed from provider
  onBack: () => void;
  toggleFavorite: (channel: any) => void;
  onNextChannel?: () => void;
  onPrevChannel?: () => void;
  onChannelSelect?: (item: any) => void;
  onEpisodeSelect?: (item: any) => void;
  onLoadMoreEpisodes?: () => Promise<void>;
  playNextEpisode?: () => void;
  playPrevEpisode?: () => void;
  toggleSettingsMenu: () => void;
  toggleChannelList: () => void;
  showControlsAndCursor: () => void;
  cycleFitMode: () => void;
  handleCopyLink: () => void;
  handleCast: (deviceId: string) => void;
  onProviderChange: (provider: MediaProviderAdapter | null) => void;
  handleCanPlay: () => void;
  handleTimeUpdate: (e?: any) => void;
  handleError: (e: any) => void;
  handleEnded: () => void;
  handleVideoClick: () => void;
  handleMouseMove: () => void;
  handleSkipButtonClick: (seconds: number, isLeftRight?: boolean) => void;
  refreshReceivers: () => void;
}

const noop = () => {};

export const useVideoStore = create<VideoState>((set) => ({
  playerRef: { current: null },
  playerContainerRef: { current: null },
  settingsMenuRef: { current: null },
  useProxy: false,

  controlsVisible: true,
  cursorVisible: true,
  copied: false,
  isTooltipVisible: false,
  focusedIndex: null,
  showChannelList: false,
  showEpisodeList: false,
  seekOverlay: null,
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
  setActiveSettingsMenu: (activeSettingsMenu) => set({ activeSettingsMenu }),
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
  onProviderChange: noop,
  handleCanPlay: noop,
  handleTimeUpdate: noop,
  handleError: noop,
  handleEnded: noop,
  handleVideoClick: noop,
  handleMouseMove: noop,
  handleSkipButtonClick: noop,
  refreshReceivers: noop,
}));
