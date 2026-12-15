/* eslint-disable @typescript-eslint/no-explicit-any */

import { useState, useCallback, useRef, useEffect } from 'react';
import { toast } from 'react-toastify';
import { useAuth } from '@/context/AuthContext';
import { getMedia, getSeries, getMovieUrl, getUserProgress } from '@/services/services';
import { BASE_URL, URL_PATHS } from '@/services/api';
import type { MediaItem, ContextType } from '@/types';
import { isTizenDevice } from '@/utils/helpers';
import { initialContext } from './useMediaLibrary';

interface NavFrame {
  context: ContextType;
  items: MediaItem[];
  focusedIndex: number | null;
  currentSeriesItem: MediaItem | null;
  totalItemsCount: number;
}

function buildProxiedUrl(raw: string) {
  return `${BASE_URL}/proxy?url=${btoa(raw)}`;
}

async function resolveStreamUrl(
  item: MediaItem,
  isPortal: boolean,
  seriesNumber?: number,
  signal?: AbortSignal
): Promise<{ raw: string; proxied: string }> {
  if (!isPortal && item.cmd) {
    return { raw: item.cmd, proxied: buildProxiedUrl(item.cmd) };
  }

  const urlParams: Record<string, any> = { id: item.id };

  if (item.cmd) {
    urlParams.cmd = item.cmd;
  }

  if (seriesNumber !== undefined) {
    urlParams.series = seriesNumber;
  }

  const linkData = (await getMovieUrl(urlParams, signal)) as Record<string, any>;
  const raw = linkData?.js?.cmd || linkData?.cmd;
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('Stream URL not found.');
  return { raw, proxied: buildProxiedUrl(raw) };
}


export function useAppNavigation(
  context: ContextType,
  items: MediaItem[],
  contentType: 'movie' | 'series' | 'tv',
  totalItemsCount: number,
  fetchData: (
    context: ContextType,
    typeOverride?: 'movie' | 'series' | 'tv'
  ) => void,
  isPortal: boolean,
  addToRecentChannels: (item: MediaItem) => void,
  playLastTvChannel: string | null,
  setPlayLastTvChannel: (value: string | null) => void,
  setItems: React.Dispatch<React.SetStateAction<MediaItem[]>>,
  setContext: React.Dispatch<React.SetStateAction<ContextType>>,
  setTotalItemsCount: React.Dispatch<React.SetStateAction<number>>,
  isRestoringFromHistory: React.MutableRefObject<boolean>,
  onOpenDetail?: (item: MediaItem) => void,
  onExitPlayer?: () => void,
  externalStreamUrl?: string | null,
  setExternalStreamUrl?: React.Dispatch<React.SetStateAction<string | null>>
) {
  const { user, updatePreferences } = useAuth();
  const isTizen = isTizenDevice();

  const [history, setHistory] = useState<NavFrame[]>([]);
  const [internalStreamUrl, setInternalStreamUrl] = useState<string | null>(null);
  const streamUrl = externalStreamUrl !== undefined ? externalStreamUrl : internalStreamUrl;
  const setStreamUrl = setExternalStreamUrl || setInternalStreamUrl;
  const [rawStreamUrl, setRawStreamUrl] = useState<string | null>(null);
  const [currentItem, setCurrentItem] = useState<MediaItem | null>(null);
  const [currentSeriesItem, setCurrentSeriesItem] = useState<MediaItem | null>(
    null
  );
  const [resumePlaybackState, setResumePlaybackState] = useState<
    { currentTime: number } | undefined
  >(undefined);
  const [previewChannel, setPreviewChannel] = useState<MediaItem | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [isResolving, setIsResolving] = useState(false);

  const channelChangeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playbackAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      playbackAbortRef.current?.abort();
    };
  }, []);

  const navDepth = history.length + (streamUrl ? 1 : 0);
  const prevNavDepth = useRef(navDepth);

  const pushFrame = useCallback(() => {
    setHistory((prev) => [
      ...prev,
      { context, items, focusedIndex, currentSeriesItem, totalItemsCount },
    ]);
  }, [context, items, focusedIndex, currentSeriesItem, totalItemsCount]);

  const openPlayer = useCallback(
    (item: MediaItem, raw: string, proxied: string, resumeTime?: number) => {
      setCurrentItem(item);
      setRawStreamUrl(raw);
      setStreamUrl(proxied);
      setResumePlaybackState(
        resumeTime !== undefined ? { currentTime: resumeTime } : undefined
      );
    },
    [setStreamUrl]
  );

  const startPlayback = useCallback(
    async (
      item: MediaItem,
      startTime?: number,
      endTime?: number,
      resumeTime?: number
    ): Promise<boolean> => {
      if (contentType === 'tv' || item.tv_genre_id) {
        if (!item.cmd) {
          toast.error('Channel has no command to play.');
          return false;
        }
        const baseUrl = URL_PATHS.HOST === '/' ? '' : URL_PATHS.HOST;
        let channelUrl = item.cmd;
        if (startTime && endTime) {
          channelUrl = `${baseUrl}/live.m3u8?cmd=${encodeURIComponent(item.cmd)}&id=${item.id}&start_time=${startTime}&end_time=${endTime}`;
        } else if (channelUrl.startsWith('/')) {
          channelUrl = `${baseUrl}${channelUrl}`;
        }

        updatePreferences({
          lastSelectedCategory: {
            ...(user?.preferences?.lastSelectedCategory || {}),
            lastPlayedTvChannelId: item.id.toString(),
          },
        });
        addToRecentChannels(item);
        openPlayer(
          item,
          channelUrl,
          item.isPortal || (startTime && endTime)
            ? channelUrl
            : buildProxiedUrl(channelUrl)
        );
        return true;
      }

      playbackAbortRef.current?.abort();
      const controller = new AbortController();
      playbackAbortRef.current = controller;
      const { signal } = controller;
      setIsResolving(true);
      try {
        let resolvedResumeTime = resumeTime;
        if (resolvedResumeTime === undefined) {
          try {
            const records = await getUserProgress();
            const targetId = String(item.id);
            const record = records.find(
              (r) =>
                r.mediaId === targetId ||
                (item.series_id && r.mediaId === String(item.series_id)) ||
                ((item as any).playbackFileId &&
                  r.mediaId === String((item as any).playbackFileId)) ||
                (r.meta &&
                  (r.meta.id === targetId ||
                    r.meta.itemId === targetId ||
                    ((item as any).playbackFileId &&
                      (r.meta.id === String((item as any).playbackFileId) ||
                        r.meta.playbackFileId ===
                          String((item as any).playbackFileId)))))
            );
            if (record?.meta?.currentTime && record.meta.currentTime > 2) {
              resolvedResumeTime = record.meta.currentTime;
            }
          } catch {
            /* ignore */
          }
        }

        const isEpisode =
          !item.is_playable_movie &&
          (item.is_episode == 1 ||
            item.is_episode === true ||
            item.series_number !== undefined ||
            (item as any).season_id !== undefined ||
            (item as any).series_id !== undefined ||
            (currentSeriesItem !== null && Boolean(context.movieId)));

        if (isEpisode) {
          try {
            const effectiveMovieId =
              (item as any).series_id ||
              (item as any).movie_id ||
              currentSeriesItem?.id ||
              context.movieId;
            const effectiveSeasonId =
              (item as any).season_id || context.seasonId || 1;
            const effectiveEpisodeId =
              (item as any)._episodeCardId ||
              (item as any).episode_id ||
              item.id;

            if (item.cmd) {
              try {
                const { raw, proxied } = await resolveStreamUrl(
                  item,
                  isPortal,
                  item.series_number
                );
                const enrichedItem: any = {
                  ...item,
                  _episodeCardId: effectiveEpisodeId,
                  series_number: item.series_number,
                  series_id: effectiveMovieId,
                  season_id: effectiveSeasonId,
                  is_episode: 1,
                  title: item.title || item.name,
                  name: item.name || item.title,
                };
                openPlayer(
                  enrichedItem as any,
                  raw,
                  proxied,
                  resolvedResumeTime
                );
                return true;
              } catch (directErr) {
                console.warn(
                  'Direct resolveStreamUrl failed for episode, trying getMedia:',
                  directErr
                );
              }
            }

            const effectiveContentType =
              contentType === 'series'
                ? 'series'
                : (item as any).contentType === 'movies' ||
                    (item as any).contentType === 'movie' ||
                    contentType === 'movie'
                  ? 'movie'
                  : 'series';
            const primaryFetch =
              effectiveContentType === 'movie' ? getMedia : getSeries;
            const fallbackFetch =
              effectiveContentType === 'movie' ? getSeries : getMedia;

            let res = await primaryFetch({
              movieId: effectiveMovieId,
              seasonId: effectiveSeasonId,
              episodeId: effectiveEpisodeId,
              category: '*',
            }, signal).catch((e) => { if ((e as any)?.name === 'AbortError') throw e; return { data: [] as MediaItem[] }; });
            if (!res.data?.length) {
              res = await fallbackFetch({
                movieId: effectiveMovieId,
                seasonId: effectiveSeasonId,
                episodeId: effectiveEpisodeId,
                category: '*',
              }, signal).catch((e) => { if ((e as any)?.name === 'AbortError') throw e; return { data: [] as MediaItem[] }; });
            }
            const episodeFiles = res.data;
            if (!episodeFiles?.length)
              throw new Error('No episode files returned.');

            const episodeFile =
              episodeFiles.find(
                (ep: any) =>
                  String(ep.id) === String(effectiveEpisodeId) ||
                  (item.series_number !== undefined &&
                    Number(ep.series_number) === Number(item.series_number))
              ) || episodeFiles[0];
            const enrichedItem: any = {
              ...episodeFile,
              _episodeCardId: effectiveEpisodeId,
              series_number: item.series_number ?? episodeFile.series_number,
              series_id: effectiveMovieId,
              season_id: effectiveSeasonId,
              is_episode: 1,
              title:
                item.title ||
                item.name ||
                episodeFile.title ||
                episodeFile.name,
              name:
                item.name ||
                item.title ||
                episodeFile.name ||
                episodeFile.title,
            };

            const { raw, proxied } = await resolveStreamUrl(
              episodeFile,
              isPortal,
              enrichedItem.series_number
            );

            openPlayer(enrichedItem as any, raw, proxied, resolvedResumeTime);
            return true;
          } catch (err) {
            console.error(err);
            toast.error('Could not fetch stream URL.');
            return false;
          }
        }

        const isInsideMovieCategory =
          contentType === 'movie' && context.category !== null;

        if (isInsideMovieCategory || item.is_playable_movie) {
          setCurrentSeriesItem(null);
          try {
            // On Stalker portals, item.id is the movie ID while create_link expects the child file ID from getMedia.
            // Fetching child movie files first avoids resolving a random file whose file_id happens to match item.id.
            const needsChildFileLookup =
              isPortal &&
              !(item as any).playbackFileId &&
              (!item.cmd || Number(item.has_files) > 0);
            if (needsChildFileLookup) {
              try {
                const res = await getMedia({
                  movieId: item.id,
                  category: context.category || '*',
                }, signal);
                if (res.data?.length) {
                  const movieFile = res.data[0];
                  if (movieFile.is_season) {
                    const epRes = await getMedia({
                      movieId: item.id,
                      seasonId: movieFile.id,
                      category: context.category || '*',
                    }, signal);
                    const firstEp = epRes.data?.[0];
                    if (firstEp) {
                      const fileRes = firstEp.cmd
                        ? { data: [firstEp] }
                        : await getMedia({
                            movieId: item.id,
                            seasonId: movieFile.id,
                            episodeId: firstEp.id,
                            category: '*',
                          }, signal);
                      const epFile = fileRes.data?.[0] || firstEp;
                      const enrichedEp: any = {
                        ...epFile,
                        _episodeCardId: firstEp.id,
                        series_number: firstEp.series_number ?? epFile.series_number,
                        series_id: item.id,
                        season_id: movieFile.id,
                        is_series: 1,
                        is_episode: 1,
                        title: firstEp.title || firstEp.name || item.title || item.name || epFile.title,
                        name: firstEp.name || firstEp.title || item.name || item.title || epFile.name,
                      };
                      const { raw, proxied } = await resolveStreamUrl(epFile, isPortal, enrichedEp.series_number, signal);
                      openPlayer(enrichedEp, raw, proxied, resolvedResumeTime);
                      return true;
                    }
                  }
                  // eslint-disable-next-line @typescript-eslint/no-unused-vars
                  const { id, cmd, ...filteredItem } = item;
                  const finalMovieItem = {
                    ...movieFile,
                    ...filteredItem,
                    is_playable_movie: true,
                  };

                  const { raw, proxied } = await resolveStreamUrl(movieFile, isPortal, undefined, signal);
                  openPlayer(finalMovieItem, raw, proxied, resolvedResumeTime);
                  return true;
                }
              } catch (mediaErr) {
                console.warn(
                  'getMedia lookup failed for movie, falling back to direct resolveStreamUrl:',
                  mediaErr
                );
              }
            }

            // Direct resolution (Xtream/M3U or portals where getMedia returned no child files)
            const { raw, proxied } = await resolveStreamUrl(item, isPortal, undefined, signal);
            openPlayer(item as any, raw, proxied, resolvedResumeTime);
            return true;
          } catch (err) {
            if ((err as any)?.name === 'AbortError' || signal.aborted) return false;
            console.error(err);
            toast.error('Could not fetch stream details.');
            return false;
          }
        }
        return false;
      } catch (err) {
        if ((err as any)?.name === 'AbortError' || signal.aborted) return false;
        console.error('Failed to start playback:', err);
        return false;
      } finally {
        if (!signal.aborted) {
          setIsResolving(false);
        }
      }
    },
    [
      contentType,
      isPortal,
      addToRecentChannels,
      openPlayer,
      context,
      updatePreferences,
      user?.preferences?.lastSelectedCategory,
      currentSeriesItem,
    ]
  );

  const playContinueWatching = useCallback(
    async (item: MediaItem, displayTitle: string) => {
      setIsResolving(true);
      try {
        let savedResumeTime: number | undefined;
        let savedCmd = item.cmd;
        let savedSeriesNumber = item.series_number;

        try {
          const records = await getUserProgress();
          const record = records.find(
            (r) =>
              r.mediaId === item.id ||
              (item.series_id && r.mediaId === item.series_id) ||
              ((item as any).playbackFileId &&
                r.mediaId === (item as any).playbackFileId) ||
              (r.meta &&
                (r.meta.id === item.id ||
                  r.meta.itemId === item.id ||
                  ((item as any).playbackFileId &&
                    (r.meta.id === (item as any).playbackFileId ||
                      r.meta.playbackFileId ===
                        (item as any).playbackFileId))))
          );
          if (record && record.meta) {
            const entry = record.meta;
            if (entry.currentTime && entry.currentTime > 2)
              savedResumeTime = entry.currentTime;
            if (entry.playbackFileId)
              (item as any).playbackFileId = entry.playbackFileId;
            if (!savedCmd && entry.cmd) savedCmd = entry.cmd;
            if (
              savedSeriesNumber === undefined &&
              entry.series_number !== undefined
            )
              savedSeriesNumber = entry.series_number;
          }
        } catch {
          /* ignore */
        }

        const playbackId =
          (item as any).playbackFileId ||
          (item as any).stream_id ||
          (item as any).episode_id ||
          (item as any).video_id ||
          item.id;
        const mainSeriesId =
          (item as any).series_id ||
          (item as any).show_id ||
          (item as any).movie_id ||
          item.id;
        const activeSeasonId =
          (item as any).season_id || (item as any).season || 1;

        const isEpisodeCWT =
          item.is_episode == 1 ||
          item.is_episode === true ||
          (item as any).season_id !== undefined ||
          (item as any).series_id !== undefined;

        const playbackItem: MediaItem = {
          ...item,
          id: playbackId,
          cmd: savedCmd,
          series_number: savedSeriesNumber,
          series_id: isEpisodeCWT ? mainSeriesId : undefined,
          season_id: isEpisodeCWT ? activeSeasonId : undefined,
          is_episode: isEpisodeCWT ? 1 : item.is_episode,
          title: item.title || item.name,
          name: item.name || item.title,
        };

        // Resolve & open player first so a failed stream never leaves the user on an empty page
        const started = await startPlayback(
          playbackItem,
          undefined,
          undefined,
          savedResumeTime
        );

        if (started && isEpisodeCWT && mainSeriesId) {
          const seriesObj = {
            ...item,
            id: mainSeriesId,
            is_series: 1,
            category_id: item.category_id || (item as any).cw_category_id,
          } as MediaItem;

          setCurrentSeriesItem(seriesObj);

          const cwCategory = item.category_id
            ? String(item.category_id)
            : (item as any).cw_category_id
              ? String((item as any).cw_category_id)
              : '*';
          const targetContentType: 'movie' | 'series' =
            (item as any).contentType === 'movies' ||
            (item as any).contentType === 'movie' ||
            contentType === 'movie'
              ? 'movie'
              : 'series';

          const seasonContext: ContextType = {
            ...initialContext,
            category: cwCategory,
            movieId: mainSeriesId,
            parentTitle: displayTitle,
            contentType: targetContentType,
          };
          const seasonState: NavFrame = {
            context: seasonContext,
            items: [],
            focusedIndex: null,
            currentSeriesItem: seriesObj,
            totalItemsCount: 0,
          };

          const homeState: NavFrame = {
            context,
            items,
            focusedIndex,
            currentSeriesItem: null,
            totalItemsCount,
          };

          setHistory((prev) => [...prev, homeState, seasonState]);

          const episodeContext: ContextType = {
            ...initialContext,
            category: cwCategory,
            movieId: mainSeriesId,
            seasonId: activeSeasonId,
            parentTitle: displayTitle,
            contentType: targetContentType,
          };
          fetchData(episodeContext, targetContentType);
        }
      } catch (err) {
        console.error('Failed in playContinueWatching:', err);
      } finally {
        setIsResolving(false);
      }
    },
    [
      contentType,
      context,
      fetchData,
      focusedIndex,
      items,
      totalItemsCount,
      startPlayback,
    ]
  );

  const handleItemClick = useCallback(
    async (item: MediaItem) => {
      if (contentType === 'tv' && streamUrl && currentItem?.id === item.id)
        return;

      if (channelChangeTimer.current) {
        clearTimeout(channelChangeTimer.current);
        channelChangeTimer.current = null;
      }
      setPreviewChannel(null);

      const displayTitle = item.title || item.name || '';

      if (item.is_continue_watching) {
        try {
          await playContinueWatching(item, displayTitle);
        } catch (err) {
          console.error(err);
          toast.error('Link expired or server busy.');
        }
        return;
      }

      const isInsideMovieCategory =
        contentType === 'movie' && context.category !== null;

      if (item.is_series == 1) {
        pushFrame();
        setCurrentSeriesItem(item);
        setResumePlaybackState(undefined);
        fetchData({
          ...initialContext,
          category: '*',
          movieId: item.id,
          parentTitle: displayTitle,
          contentType,
        });
        return;
      }

      if (!isInsideMovieCategory && contentType === 'movie') {
        pushFrame();
        fetchData({
          ...initialContext,
          category: item.id.toString(),
          parentTitle: displayTitle,
          contentType,
        });
        return;
      }

      if (item.is_season) {
        pushFrame();
        fetchData({
          ...initialContext,
          category: context.category,
          movieId: context.movieId,
          seasonId: item.id,
          parentTitle: displayTitle,
          contentType,
        });
        return;
      }

      const isPlayable =
        item.is_episode ||
        isInsideMovieCategory ||
        item.is_playable_movie ||
        contentType === 'tv';
      if (isPlayable) {
        if (onOpenDetail && contentType !== 'tv') {
          const enrichedItem = {
            ...item,
            description: item.description || currentSeriesItem?.description,
            director: item.director || currentSeriesItem?.director,
            actors: item.actors || currentSeriesItem?.actors,
            year: item.year || currentSeriesItem?.year,
            rating_imdb: item.rating_imdb || currentSeriesItem?.rating_imdb,
            rating_kinopoisk:
              item.rating_kinopoisk || currentSeriesItem?.rating_kinopoisk,
            rating_mpaa: item.rating_mpaa || currentSeriesItem?.rating_mpaa,
            age: item.age || currentSeriesItem?.age,
            country: item.country || currentSeriesItem?.country,
            genres_str: item.genres_str || currentSeriesItem?.genres_str,
            screenshot_uri:
              item.screenshot_uri || currentSeriesItem?.screenshot_uri,
          };
          onOpenDetail(enrichedItem);
          return;
        }
        await startPlayback(item);
        return;
      }

      fetchData({
        ...initialContext,
        category: item.id,
        parentTitle: displayTitle,
        contentType,
      });
    },
    [
      contentType,
      context,
      currentItem,
      currentSeriesItem,
      fetchData,
      playContinueWatching,
      pushFrame,
      streamUrl,
      onOpenDetail,
      startPlayback,
    ]
  );

  const restorePreviousFrame = useCallback(() => {
    if (streamUrl) {
      setStreamUrl(null);
      setRawStreamUrl(null);
      setCurrentItem(null);
      setResumePlaybackState(undefined);
      onExitPlayer?.();
      return;
    }

    if (history.length > 0) {
      const previousFrame = history[history.length - 1];
      setHistory((prev) => prev.slice(0, -1));

      isRestoringFromHistory.current = true;

      setFocusedIndex(previousFrame.focusedIndex);
      setCurrentSeriesItem(previousFrame.currentSeriesItem);
      setItems(previousFrame.items);
      setContext(previousFrame.context);
      setTotalItemsCount(previousFrame.totalItemsCount);

      setTimeout(() => {
        isRestoringFromHistory.current = false;
        // If items are empty but we have season/movie context, trigger a fetch
        if (
          (!previousFrame.items || previousFrame.items.length === 0) &&
          previousFrame.context.movieId &&
          previousFrame.context.seasonId
        ) {
          fetchData(previousFrame.context, 'series');
        }
      }, 500);
    }
  }, [
    streamUrl,
    history,
    isRestoringFromHistory,
    setStreamUrl,
    setFocusedIndex,
    setItems,
    setContext,
    setTotalItemsCount,
    fetchData,
    onExitPlayer,
  ]);

  const closePlayer = useCallback(() => {
    if (channelChangeTimer.current) {
      clearTimeout(channelChangeTimer.current);
      channelChangeTimer.current = null;
      setPreviewChannel(null);
      return;
    }
    window.history.back();
  }, []);

  const handleBack = useCallback(() => {
    if (streamUrl || history.length > 0) {
      window.history.back();
    }
  }, [streamUrl, history.length]);

  const playCastedMedia = useCallback(
    (
      media: MediaItem,
      castStreamUrl?: string,
      castRawStreamUrl?: string,
      castContentType?: 'movie' | 'series' | 'tv'
    ) => {
      setCurrentItem(media);
      if (castRawStreamUrl) setRawStreamUrl(castRawStreamUrl);
      if (castContentType) {
        setContext((prev) => ({ ...prev, contentType: castContentType }));
      }
      setStreamUrl(castStreamUrl ?? castRawStreamUrl ?? null);
    },
    [setContext, setStreamUrl]
  );

  const debounceChannelChange = useCallback(
    (direction: 'next' | 'prev') => {
      if (channelChangeTimer.current) clearTimeout(channelChangeTimer.current);

      const activeChannel = previewChannel || currentItem;
      if (!activeChannel) return;

      const currentIndex = items.findIndex((i) => i.id === activeChannel.id);
      if (currentIndex === -1) return;

      const newIndex =
        direction === 'next'
          ? Math.min(currentIndex + 1, items.length - 1)
          : Math.max(currentIndex - 1, 0);

      if (newIndex === currentIndex) return;

      const nextChannel = items[newIndex];
      setPreviewChannel(nextChannel);

      channelChangeTimer.current = setTimeout(() => {
        handleItemClick(nextChannel);
        setPreviewChannel(null);
        channelChangeTimer.current = null;
      }, 2000);
    },
    [currentItem, handleItemClick, items, previewChannel]
  );

  const handleNextChannel = useCallback(
    () => debounceChannelChange('next'),
    [debounceChannelChange]
  );
  const handlePrevChannel = useCallback(
    () => debounceChannelChange('prev'),
    [debounceChannelChange]
  );

  useEffect(() => {
    if (isRestoringFromHistory.current) {
      return;
    }
    setFocusedIndex(null);
  }, [
    context.category,
    context.movieId,
    context.seasonId,
    context.search,
    contentType,
    isRestoringFromHistory,
  ]);

  const restorePreviousFrameRef = useRef(restorePreviousFrame);
  useEffect(() => {
    if (contentType === 'tv' || (contentType === 'movie' && !context.movieId && !streamUrl)) {
      setCurrentSeriesItem(null);
    }
  }, [contentType, context.movieId, streamUrl]);

  useEffect(() => {
    restorePreviousFrameRef.current = restorePreviousFrame;
  }, [restorePreviousFrame]);

  useEffect(() => {
    if (navDepth > prevNavDepth.current) {
      for (let d = prevNavDepth.current + 1; d <= navDepth; d++) {
        window.history.pushState({ depth: d }, '');
      }
    }
    prevNavDepth.current = navDepth;
  }, [navDepth]);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const state = e.state;
      if (state && (state.modal || state.view)) {
        return;
      }
      const stateDepth =
        state && typeof state.depth === 'number' ? state.depth : 0;
      if (stateDepth === prevNavDepth.current) {
        return;
      }
      restorePreviousFrameRef.current?.();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (
      !playLastTvChannel ||
      items.length === 0 ||
      contentType !== 'tv' ||
      !isTizen
    )
      return;
    const channel =
      playLastTvChannel === '__play_first__'
        ? items[0]
        : (items.find((i) => i.id === playLastTvChannel) ?? items[0]);
    if (channel) handleItemClick(channel);
    setPlayLastTvChannel(null);
  }, [
    items,
    playLastTvChannel,
    contentType,
    handleItemClick,
    isTizen,
    setPlayLastTvChannel,
  ]);

  return {
    history,
    streamUrl,
    rawStreamUrl,
    currentItem,
    currentSeriesItem,
    resumePlaybackState,
    previewChannel,
    focusedIndex,
    setFocusedIndex,
    handleItemClick,
    handleBack,
    closePlayer,
    handleNextChannel,
    handlePrevChannel,
    playCastedMedia,
    pushFrame,
    startPlayback,
    isResolving,
  };
}
