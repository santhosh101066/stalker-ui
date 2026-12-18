/* eslint-disable @typescript-eslint/no-explicit-any */
import { createContext, type RefObject } from 'react';
import type { VideoFitMode, SeekOverlayData } from '@/types';
import type {
  CastSubtitleTrack,
  CastPlaybackSnapshot,
  ActiveCastMeta,
} from '@/components/organisms/player/useCastAndAirplay';

export type { CastSubtitleTrack, CastPlaybackSnapshot, ActiveCastMeta };

export interface QualityOption {
  id: number; // -1 for Auto
  label: string;
  height: number;
  bitrate: number;
}

export interface AudioOption {
  id: number;
  label: string;
  lang?: string;
}

export interface CaptionOption {
  id: string; // 'off' or track id
  label: string;
  lang?: string;
  src?: string;
}

export interface VolumeOverlayData {
  visible: boolean;
  volume: number;
  isMuted: boolean;
}

export type SettingsMenuTab =
  | 'main'
  | 'quality'
  | 'audio'
  | 'subtitles'
  | 'subtitles_style'
  | 'subtitles_size'
  | 'subtitles_color'
  | 'subtitles_bg'
  | 'speed'
  | 'cast'
  | 'advanced';

export interface VideoContextType {
  // --- Refs ---
  playerRef: RefObject<HTMLVideoElement | null>;
  playerContainerRef: RefObject<HTMLDivElement | null>;
  settingsMenuRef: RefObject<HTMLDivElement | null>;

  // --- Playback State (Native <video> + hls.js) ---
  isPlaying: boolean;
  isPaused: boolean;
  isBuffering: boolean;
  isMuted: boolean;
  volume: number;
  currentTime: number;
  duration: number;
  bufferedEnd: number;
  isFullscreen: boolean;
  playbackRate: number;

  // --- Track & Quality Options ---
  qualities: QualityOption[];
  selectedQuality: number;
  selectQuality: (levelId: number) => void;
  audioTracks: AudioOption[];
  selectedAudioTrack: number;
  selectAudioTrack: (trackId: number) => void;
  captionTracks: CaptionOption[];
  selectedCaptionTrack: string;
  selectCaptionTrack: (trackId: string) => void;

  // --- Cast & AirPlay ---
  isCastAvailable: boolean;
  isCasting: boolean;
  isAirPlayAvailable: boolean;
  promptGoogleCast: () => void;
  promptAirPlay: () => void;
  stopGoogleCast?: () => void;
  toggleCastPlayPause?: () => void;
  seekCastTo?: (seconds: number) => void;
  setCastVolumeLevel?: (nextVol: number, nextMuted?: boolean) => void;
  selectCastSubtitleTrack?: (trackId: number | null) => void;
  castCurrentTime?: number;
  castDuration?: number;
  castPaused?: boolean;
  castMuted?: boolean;
  castVolume?: number;
  castSubtitleTracks?: CastSubtitleTrack[];
  castActiveTrackId?: number | null;
  activeCastMeta?: ActiveCastMeta | null;
  castDisplayTitle?: string;
  castSubtitleText?: string;
  hasNextEpisode?: boolean;
  hasPrevEpisode?: boolean;
  subtitleOffset?: number;
  adjustSubtitleOffset?: (delta: number) => void;
  setSubtitleOffset?: (offset: number) => void;
  isOnlineSubModalOpen?: boolean;
  setIsOnlineSubModalOpen?: (v: boolean) => void;
  addAndSelectOnlineSubtitle?: (sub: {
    id: string;
    label: string;
    src: string;
    srclang: string;
  }) => void;
  castSeriesTitle?: string;

  // --- UI States ---
  useProxy: boolean;
  controlsVisible: boolean;
  cursorVisible: boolean;
  copied: boolean;
  isTooltipVisible: boolean;
  focusedIndex: number | null;
  showChannelList: boolean;
  showEpisodeList: boolean;
  seekOverlay: SeekOverlayData | null;
  volumeOverlay: VolumeOverlayData | null;
  fitMode: VideoFitMode;
  isSettingsMenuOpen: boolean;
  activeSettingsMenu: SettingsMenuTab;
  showSettingsButton: boolean;
  showNextEpisodeButton: boolean;
  isTransitioningNextEpisode?: boolean;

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
  refreshReceivers: () => void;

  // --- Playback Actions ---
  togglePlay: () => void;
  toggleMute: () => void;
  changeVolume: (volume: number) => void;
  seekTo: (time: number) => void;
  toggleFullscreen: () => void;
  setPlaybackRate: (rate: number) => void;
  toggleCaptions: () => void;

  // --- App Actions ---
  onBack: () => void;
  saveProgress?: () => void;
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
  setControlsVisible: (v: boolean) => void;
  setCursorVisible: (v: boolean) => void;
  setIsTooltipVisible: (v: boolean) => void;
  setFocusedIndex: (i: number | null) => void;
  setShowChannelList: (v: boolean) => void;
  setShowEpisodeList: (v: boolean) => void;
  setShowNextEpisodeButton: (v: boolean) => void;
  showControlsAndCursor: () => void;
  cycleFitMode: () => void;
  setActiveSettingsMenu: (menu: SettingsMenuTab) => void;
  setIsSettingsMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setUseProxy: (v: boolean) => void;
  handleSkipButtonClick: (seconds: number, isLeftRight?: boolean) => void;
  setStreamError: (err: string | null) => void;
  dismissStreamError: () => void;
  retryPlayback: () => void;
  handleVideoClick: () => void;
  handleMouseMove: () => void;
  handleCast: (deviceId: string) => void;
  handleCopyLink: () => void;
}

export const VideoContext = createContext<VideoContextType | undefined>(
  undefined
);
