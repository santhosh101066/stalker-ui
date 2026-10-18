// Helper utilities to unify series and episode detection across Movies and Series sections

export interface SeriesCheckable {
  is_series?: number | boolean;
  is_episode?: number | boolean;
  series_number?: number | string;
  season_id?: number | string;
  series_id?: number | string;
  movie_id?: number | string;
  series?: unknown[];
  contentType?: string;
  [key: string]: unknown;
}

/**
 * Accurately determines if an item represents a series or an episode of a series,
 * even when encountered within the 'movies' section or other non-series categories.
 */
export function isSeriesItem(
  item: SeriesCheckable | null | undefined,
  contentType?: string
): boolean {
  if (!item) return false;
  return Boolean(
    contentType === 'series' ||
      item.contentType === 'series' ||
      item.is_series === 1 ||
      item.is_series === true ||
      item.is_episode === 1 ||
      item.is_episode === true ||
      item.series_number !== undefined ||
      item.season_id !== undefined ||
      item.series_id !== undefined ||
      (Array.isArray(item.series) && item.series.length > 0)
  );
}

/**
 * Determines whether the current view in MainContentGrid represents a season list
 * even if the global contentType is set to 'movie' (e.g., when a series was opened inside movies).
 */
export function isSeasonView(
  context: { movieId?: string | number | null; seasonId?: string | number | null },
  item?: SeriesCheckable
): boolean {
  if (item?.is_season) return true;
  return Boolean(context.movieId && !context.seasonId);
}

/**
 * Determines whether the current view represents an episode list.
 */
export function isEpisodeView(
  context: { movieId?: string | number | null; seasonId?: string | number | null },
  contentType?: string
): boolean {
  return Boolean(
    context.movieId &&
    context.seasonId &&
    (contentType === 'series' || contentType === 'movie')
  );
}
