export interface MediaItem {
  id: string;
  title?: string;
  name?: string;
  screenshot_uri?: string;
  is_series?: number;
  is_season?: boolean | number;
  is_episode?: boolean | number;
  is_file?: boolean | number;
  series?: (string | number)[];
  series_number?: number;
  is_playable_movie?: boolean;
  has_files?: number;
  cmd?: string;
  number?: number;
  tv_genre_id?: string;
  category_id?: string | number;
  categoryName?: string;
  series_id?: string;
  season_id?: string;
  is_continue_watching?: boolean;
  stream_icon?: string;
  num?: string | number;
  stream_id?: string | number;
  runtime?: number;
  duration?: number;
  progressPercent?: number;
  isPortal?: boolean;

  description?: string;
  director?: string;
  actors?: string;
  year?: string;
  rating_imdb?: string | number;
  rating_kinopoisk?: string | number;
  rating_mpaa?: string;
  age?: string;
  country?: string;
  genres_str?: string;
  enable_tv_archive?: number;
  tv_archive_duration?: string | number;
}

export interface ContextType {
  page: number;
  pageAtaTime: number;
  search: string;
  category: string | null;
  movieId: string | null;
  seasonId: string | null;
  parentTitle: string;
  focusedIndex?: number | null;
  contentType: 'movie' | 'series' | 'tv';
  sort?: string;
}

export interface EPG_List {
  start_timestamp: string;
  stop_timestamp: string;
  name: string;
  description?: string;
}

export interface ChannelGroup {
  id: string;
  title: string;
  alias?: string;
  type?: string;
  censored?: number;
}

export type HistoryState = {
  context: ContextType;
  items: MediaItem[];
  totalItemsCount: number;
  focusedIndex: number;
  currentSeriesItem: MediaItem | null;
};

export * from './video';
