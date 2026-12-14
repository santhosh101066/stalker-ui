import { useState, useCallback, useRef, useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { toast } from 'react-toastify';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/services/api';
import {
  getChannels,
  getMedia,
  getSeries,
  getEPG,
  getChannelGroups,
  getMovieCategories,
  getSeriesCategories,
  getCarouselSlides,
  type CarouselSlide,
  clearUserProgress,
  getUserProgress,
  type ProgressRecord,
} from '@/services/services';
import type { MediaItem, ContextType, EPG_List, ChannelGroup } from '@/types';
import type { PaginatedResponse } from '@/services/services';
import { isTizenDevice } from '@/utils/helpers';

const getInitialState = (): {
  initialType: 'movie' | 'series' | 'tv';
  initialTitle: string;
  initialCategory: string | null;
} => {
  return {
    initialType: 'movie',
    initialTitle: 'Movies',
    initialCategory: '*',
  };
};

const { initialType, initialTitle, initialCategory } = getInitialState();

export const initialContext: ContextType = {
  page: 1,
  pageAtaTime: 1,
  search: '',
  category: initialCategory,
  movieId: null,
  seasonId: null,
  parentTitle: initialTitle,
  focusedIndex: null,
  contentType: initialType,
  sort: 'latest',
};

import { useVideoStore } from '@/stores/useVideoStore';

export function useMediaLibrary(isVideoPlayingFromApp?: boolean) {
  const storeStreamUrl = useVideoStore((state) => state.streamUrl);
  const isVideoPlaying =
    isVideoPlayingFromApp !== undefined
      ? isVideoPlayingFromApp
      : !!storeStreamUrl;
  const { user, updatePreferences } = useAuth();
  const [context, setContext] = useState<ContextType>(initialContext);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paginationError, setPaginationError] = useState<string | null>(null);
  const [totalItemsCount, setTotalItemsCount] = useState<number>(0);
  const [contentType, setContentType] = useState<'movie' | 'series' | 'tv'>(
    initialType
  );
  const [isPortal, setIsPortal] = useState(false);
  const [epgData, setEpgData] = useState<Record<string, EPG_List[]>>({});
  const [channelGroups, setChannelGroups] = useState<ChannelGroup[]>([]);
  const [cwRefreshKey, setCwRefreshKey] = useState(0);
  const [playLastTvChannel, setPlayLastTvChannel] = useState<string | null>(
    null
  );
  const isTizen = isTizenDevice();

  const [vodCategories, setVodCategories] = useState<ChannelGroup[]>([]);
  const [loadingCategories, setLoadingCategories] = useState<boolean>(false);
  const [carouselSlides, setCarouselSlides] = useState<CarouselSlide[]>([]);
  const [providerKey, setProviderKey] = useState<string>('');

  const fetchProviderKey = useCallback(async () => {
    try {
      const response = await api.get<{
        hostname?: string;
        providerType?: string;
      }>('/config');
      const host = response.data.hostname || 'default_host';
      const type = response.data.providerType || 'stalker';
      setProviderKey(`${type}_${host}`);
    } catch (err) {
      console.error('Failed to load active provider config:', err);
    }
  }, []);



  const fetchCarousel = useCallback(async () => {
    carouselAbortRef.current?.abort();
    const controller = new AbortController();
    carouselAbortRef.current = controller;
    try {
      const slides = await getCarouselSlides(controller.signal);
      if (!controller.signal.aborted) {
        setCarouselSlides(slides.sort((a, b) => (a.order || 0) - (b.order || 0)));
      }
    } catch (err) {
      if (!isAbortError(err) && !controller.signal.aborted) {
        console.error('Failed to load carousel slides', err);
      }
    }
  }, []);

  const [favorites, setFavorites] = useState<string[]>([]);
  const [recentChannels, setRecentChannels] = useState<string[]>([]);

  useEffect(() => {
    if (user?.preferences && providerKey) {
      setFavorites(user.preferences.favorites || []);
      setRecentChannels(user.preferences.recentChannels || []);

      const savedType = user.preferences.preferredContentType || 'movie';
      const key = `${providerKey}_${savedType}`;
      const lastCategory = user.preferences.lastSelectedCategory?.[key] || '*';
      const lastCategoryTitle =
        user.preferences.lastSelectedCategoryTitle?.[key];
      const newTitle =
        savedType === 'series'
          ? 'Series'
          : savedType === 'tv'
            ? 'TV'
            : 'Movies';

      setContentType(savedType);
      setContext((prev) => ({
        ...prev,
        contentType: savedType,
        category: savedType === 'tv' ? null : lastCategory,
        parentTitle:
          savedType === 'tv'
            ? 'TV'
            : lastCategory === '*'
              ? newTitle
              : lastCategoryTitle || newTitle,
      }));
    }
  }, [user, providerKey]);

  const [progressRecords, setInProgressRecords] = useState<ProgressRecord[]>(
    []
  );

  const fetchProgress = useCallback(async () => {
    try {
      const records = await getUserProgress();
      setInProgressRecords(records);
    } catch (err) {
      console.error('Failed to load user progress:', err);
    }
  }, []);

  useEffect(() => {
    if (user) {
      fetchProgress();
    }
  }, [user, fetchProgress, cwRefreshKey]);

  const isAbortError = (err: unknown) =>
    (err as { name?: string })?.name === 'AbortError' || (err as { name?: string })?.name === 'CanceledError';

  const mediaAbortRef = useRef<AbortController | null>(null);
  const categoriesAbortRef = useRef<AbortController | null>(null);
  const epgAbortRef = useRef<AbortController | null>(null);
  const carouselAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      mediaAbortRef.current?.abort();
      categoriesAbortRef.current?.abort();
      epgAbortRef.current?.abort();
      carouselAbortRef.current?.abort();
    };
  }, []);

  const isFetchingMore = useRef(false);
  const isRestoringFromHistory = useRef(false);
  const initialLoadRef = useRef(false);

  const epgLoadedRef = useRef(false);
  const isFetchingEpgRef = useRef(false);

  const loadEpgData = useCallback(async (force = false, channelIds?: string[]) => {
    if (!force && !channelIds && (epgLoadedRef.current || isFetchingEpgRef.current)) {
      return;
    }
    epgAbortRef.current?.abort();
    const controller = new AbortController();
    epgAbortRef.current = controller;
    isFetchingEpgRef.current = true;
    try {
      const response = await getEPG(channelIds, controller.signal);
      if (!controller.signal.aborted && response.data?.data) {
        setEpgData((prev) => ({
          ...prev,
          ...response.data.data,
        }));
        if (!channelIds) {
          epgLoadedRef.current = true;
        }
      }
    } catch (err) {
      if (!isAbortError(err) && !controller.signal.aborted) {
        toast.warn('Could not load program guide.');
      }
    } finally {
      if (!controller.signal.aborted) {
        isFetchingEpgRef.current = false;
      }
    }
  }, []);

  const fetchData = useCallback(
    async (
      newContext: ContextType,
      typeOverride?: 'movie' | 'series' | 'tv',
      options?: { live?: boolean }
    ) => {
      if (isRestoringFromHistory.current) {
        console.log('Restoring from history... Fetch blocked, Bro!');
        return;
      }
      mediaAbortRef.current?.abort();
      const controller = new AbortController();
      mediaAbortRef.current = controller;
      const { signal } = controller;

      const currentContentType = typeOverride || contentType;
      setLoading(true);
      setError(null);
      setPaginationError(null);

      if (newContext.page === 1) {
        setItems([]);
        setTotalItemsCount(0);
      }

      try {
        let response: PaginatedResponse<MediaItem>;

        if (currentContentType === 'movie') {
          const params = {
            page: newContext.page,
            search: newContext.search,
            pageAtaTime: 1,
            category: newContext.category,
            movieId: newContext.movieId,
            seasonId: newContext.seasonId,
            sort: newContext.sort,
            ...(options?.live ? { live: 'true' } : {}),
          };
          response = await getMedia(params, signal);
          const responseData = response.data || [];
          setItems((prev) => {
            if (newContext.page === 1) return responseData;

            const existingIds = new Set(prev.map((item) => item.id));
            const uniqueNew = responseData.filter(
              (item) => !existingIds.has(item.id)
            );

            if (uniqueNew.length === 0) {
              setTimeout(() => setTotalItemsCount(prev.length), 0);
            }
            return [...(prev || []), ...uniqueNew];
          });
          if (responseData.length > 0 && response.total_items) {
            setTotalItemsCount(response.total_items);
          } else if (newContext.page === 1) {
            setTotalItemsCount(0);
          }
          if (response.isPortal !== undefined) setIsPortal(response.isPortal);
        } else if (currentContentType === 'series') {
          if (newContext.seasonId && newContext.movieId) {
            response = await getSeries({
              movieId: newContext.movieId,
              seasonId: newContext.seasonId,
              page: newContext.page,
              pageAtaTime: 1,
              category: newContext.category || undefined,
              ...(options?.live ? { live: 'true' } : {}),
            }, signal);
            if (!response.data?.length && newContext.page === 1) {
              const vodRes = await getMedia({
                movieId: newContext.movieId,
                seasonId: newContext.seasonId,
                page: newContext.page,
                pageAtaTime: 1,
                category: newContext.category || '*',
                ...(options?.live ? { live: 'true' } : {}),
              }, signal).catch((e) => { if (isAbortError(e)) throw e; return null; });
              if (vodRes?.data?.length) {
                response = vodRes;
              } else if (String(newContext.seasonId) === '1') {
                const seasonsRes = await getMedia({
                  movieId: newContext.movieId,
                  category: newContext.category || '*',
                }, signal).catch((e) => { if (isAbortError(e)) throw e; return null; });
                const firstSeason =
                  seasonsRes?.data?.find((s: MediaItem) => s.is_season) ||
                  seasonsRes?.data?.[0];
                if (firstSeason?.id && String(firstSeason.id) !== '1') {
                  const epRes = await getMedia({
                    movieId: newContext.movieId,
                    seasonId: firstSeason.id,
                    page: 1,
                    pageAtaTime: 1,
                    category: newContext.category || '*',
                  }, signal).catch((e) => { if (isAbortError(e)) throw e; return null; });
                  if (epRes?.data?.length) {
                    response = epRes;
                    newContext = { ...newContext, seasonId: firstSeason.id };
                  }
                }
              }
            }
          }
          // 2. SECOND Priority: Check if movieId exists (Load Seasons)
          else if (newContext.movieId) {
            response = await getSeries({
              movieId: newContext.movieId,
              category: newContext.category || undefined,
              ...(options?.live ? { live: 'true' } : {}),
            }, signal);
            if (!response.data?.length && newContext.page === 1) {
              const vodRes = await getMedia({
                movieId: newContext.movieId,
                category: newContext.category || '*',
                ...(options?.live ? { live: 'true' } : {}),
              }, signal).catch((e) => { if (isAbortError(e)) throw e; return null; });
              if (vodRes?.data?.length) {
                response = vodRes;
              }
            }
          }
          // 3. LAST Priority: Load main series list
          else {
            response = await getSeries({
              page: newContext.page,
              search: newContext.search,
              pageAtaTime: 1,
              category: newContext.category,
              sort: newContext.sort,
              ...(options?.live ? { live: 'true' } : {}),
            }, signal);
          }
          let responseData = response.data || [];
          if (!newContext.movieId && !newContext.seasonId) {
            responseData = responseData.filter(
              (item: MediaItem) =>
                item.is_series == 1 ||
                (item as any).is_series === true ||
                (Array.isArray((item as any).series) && (item as any).series.length > 0)
            );
          }
          setItems((prev) => {
            if (newContext.page === 1) return responseData;

            const existingIds = new Set(prev.map((item) => item.id));
            const uniqueNew = responseData.filter(
              (item) => !existingIds.has(item.id)
            );

            if (uniqueNew.length === 0) {
              setTimeout(() => setTotalItemsCount(prev.length), 0);
            }
            return [...(prev || []), ...uniqueNew];
          });
          if (responseData.length > 0 && response.total_items) {
            setTotalItemsCount(response.total_items);
          } else if (newContext.page === 1) {
            setTotalItemsCount(0);
          }
        } else {
          const [channelResponse, groupResponse] = await Promise.all([
            getChannels(signal),
            getChannelGroups(false, signal),
          ]);
          const allChannels = channelResponse.data || [];
          const allGroups = groupResponse.data || [];
          const filteredChannels = newContext.search
            ? allChannels.filter((c) =>
                c.name?.toLowerCase().includes(newContext.search!.toLowerCase())
              )
            : allChannels;

          setItems(filteredChannels);
          setTotalItemsCount(filteredChannels.length);
          setChannelGroups([
            { id: 'recent', title: 'Recent Channels' },
            { id: 'fav', title: 'Favorites' },
            { id: 'all', title: 'All Channels' },
            ...allGroups,
          ]);
        }
        if (!signal.aborted) {
          setContext(newContext);
        }
      } catch (err) {
        if (isAbortError(err) || signal.aborted) return;
        if (newContext.page > 1)
          setPaginationError('Could not load more content.');
        else setError('Could not load content. Please try again later.');
      } finally {
        if (!signal.aborted) {
          setLoading(false);
          isFetchingMore.current = false;
        }
      }
    },
    [contentType]
  );

  useEffect(() => {
    fetchProviderKey();
  }, [fetchProviderKey]);

  const fetchVodCategories = useCallback(
    async (type: 'movie' | 'series') => {
      categoriesAbortRef.current?.abort();
      const controller = new AbortController();
      categoriesAbortRef.current = controller;
      setLoadingCategories(true);
      try {
        const response =
          type === 'movie'
            ? await getMovieCategories(controller.signal)
            : await getSeriesCategories(controller.signal);
        if (controller.signal.aborted) return;
        const allItem: ChannelGroup = { id: '*', title: 'ALL' };
        const loadedCategories = [allItem, ...response.data];
        setVodCategories(loadedCategories);

        // Validate selected category against available categories
        setContext((prevContext) => {
          if (
            prevContext.contentType === type &&
            prevContext.category &&
            prevContext.category !== '*'
          ) {
            const categoryObj = loadedCategories.find(
              (cat) => String(cat.id) === String(prevContext.category)
            );
            const isCensored =
              categoryObj &&
              String((categoryObj as unknown as Record<string, unknown>).censored) === '1';
            if (!categoryObj || isCensored) {
              const fallbackTitle = type === 'movie' ? 'Movies' : 'Series';
              const updatedCtx = {
                ...prevContext,
                category: '*',
                parentTitle: fallbackTitle,
                page: 1,
              };
              fetchData(updatedCtx, type);
              return updatedCtx;
            }
          }
          return prevContext;
        });
      } catch (err) {
        if (!isAbortError(err) && !controller.signal.aborted) {
          console.error('Failed to load categories', err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingCategories(false);
        }
      }
    },
    [fetchData]
  );

  // 1. Initial Load of main content (runs once providerKey is ready)
  useEffect(() => {
    if (!providerKey) return;
    if (initialLoadRef.current) return;
    initialLoadRef.current = true;

    const savedType = user?.preferences?.preferredContentType || 'movie';
    const key = `${providerKey}_${savedType}`;
    const lastCategory = user?.preferences?.lastSelectedCategory?.[key] || '*';
    const lastCategoryTitle =
      user?.preferences?.lastSelectedCategoryTitle?.[key];
    const newTitle =
      savedType === 'series' ? 'Series' : savedType === 'tv' ? 'TV' : 'Movies';

    const initialCtx = {
      ...initialContext,
      contentType: savedType,
      category: savedType === 'tv' ? null : lastCategory,
      parentTitle:
        savedType === 'tv'
          ? 'TV'
          : lastCategory === '*'
            ? newTitle
            : lastCategoryTitle || newTitle,
    };

    fetchData(initialCtx, savedType);
  }, [providerKey, user?.id, fetchData]);

  // 2. Fetch carousel slides strictly when providerKey changes or is first initialized
  useEffect(() => {
    if (!providerKey) return;
    fetchCarousel();
  }, [providerKey, fetchCarousel]);

  // 3. Fetch categories or initialize TV channel playback when contentType or providerKey changes
  useEffect(() => {
    if (!providerKey) return;
    const lastPlayedTvChannelId =
      user?.preferences?.lastSelectedCategory?.['lastPlayedTvChannelId'];

    if (contentType !== 'tv') {
      fetchVodCategories(contentType as 'movie' | 'series');
    } else {
      if (isTizen) {
        setPlayLastTvChannel(lastPlayedTvChannelId || '__play_first__');
      }
    }
  }, [
    contentType,
    providerKey,
    fetchVodCategories,
    isTizen,
  ]);

  const contextRef = useRef(context);
  contextRef.current = context;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const totalItemsCountRef = useRef(totalItemsCount);
  totalItemsCountRef.current = totalItemsCount;
  const loadingRef = useRef(loading);
  loadingRef.current = loading;

  const handlePageChange = useCallback(
    (direction: number) => {
      const currentCtx = contextRef.current;
      const currentItems = itemsRef.current;
      const currentTotal = totalItemsCountRef.current;
      const isLoading = loadingRef.current;

      const newPage = currentCtx.page + direction;
      if (newPage > 1 && (!currentItems || currentItems.length === 0)) {
        return;
      }
      if (
        isFetchingMore.current ||
        isLoading ||
        (currentTotal > 0 && (currentItems?.length || 0) >= currentTotal)
      ) {
        return;
      }

      isFetchingMore.current = true;
      fetchData({ ...currentCtx, page: newPage });
    },
    [fetchData]
  );

  const toggleFavorite = useCallback(
    (item: MediaItem) => {
      if (!item?.id) return;
      const newFavs = favorites.includes(item.id)
        ? favorites.filter((id) => id !== item.id)
        : [...favorites, item.id];

      setFavorites(newFavs);
      updatePreferences({ favorites: newFavs });
      if (favorites.includes(item.id)) {
        toast.info(`Removed ${item.name || 'Channel'} from favorites`);
      } else {
        toast.success(`Added ${item.name || 'Channel'} to favorites`);
      }
    },
    [favorites, updatePreferences]
  );

  const handleContentTypeChange = useCallback(
    (type: 'movie' | 'series' | 'tv', options?: { skipAutoPlay?: boolean }) => {
      if (type === contentType) return;

      const key = `${providerKey}_${type}`;
      const lastCategory =
        type === 'tv'
          ? null
          : user?.preferences?.lastSelectedCategory?.[key] || '*';
      const lastCategoryTitle =
        type === 'tv'
          ? 'TV'
          : user?.preferences?.lastSelectedCategoryTitle?.[key] ||
            (type === 'movie' ? 'Movies' : 'Series');

      const newContext = {
        ...initialContext,
        parentTitle:
          lastCategory === '*'
            ? type === 'movie'
              ? 'Movies'
              : 'Series'
            : lastCategoryTitle,
        category: lastCategory,
        contentType: type,
      };

      if (type === 'tv') setChannelGroups([]);
      setContentType(type);
      updatePreferences({ preferredContentType: type });
      setContext(newContext);
      fetchData(newContext, type);

      if (type !== 'tv') {
        fetchVodCategories(type);
      }

      if (type === 'tv' && !options?.skipAutoPlay) {
        const lastPlayedId =
          user?.preferences?.lastSelectedCategory?.['lastPlayedTvChannelId'];
        setPlayLastTvChannel(lastPlayedId || '__play_first__');
      } else {
        setPlayLastTvChannel(null);
      }
    },
    [
      contentType,
      fetchData,
      fetchVodCategories,
      user,
      updatePreferences,
      providerKey,
    ]
  );

  const cycleSort = useCallback(() => {
    const sortOptions = ['latest', 'alphabetic', 'oldest'];
    const currentSort = context.sort || 'latest';
    const nextSort =
      sortOptions[(sortOptions.indexOf(currentSort) + 1) % sortOptions.length];
    fetchData({ ...context, sort: nextSort, page: 1 });
  }, [context, fetchData]);

  const handleSearch = useCallback(
    (search: string) => {
      const newTitle = search
        ? `Results for "${search}"`
        : contentType === 'movie'
          ? 'Movies'
          : contentType === 'series'
            ? 'Series'
            : 'TV';
      fetchData({
        ...initialContext,
        search,
        category: search ? '*' : null,
        parentTitle: newTitle,
        contentType,
      });
    },
    [contentType, fetchData]
  );

  const handleClearWatched = useCallback(
    (
      setConfirmModal: Dispatch<
        SetStateAction<{
          isOpen: boolean;
          title: string;
          message: string;
          onConfirm: () => void;
          isDestructive: boolean;
        }>
      >
    ) => {
      setConfirmModal({
        isOpen: true,
        title: 'Clear History',
        message:
          'Are you sure you want to clear all watched and in-progress statuses?',
        isDestructive: true,
        onConfirm: async () => {
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
          try {
            await clearUserProgress();
            toast.success(
              'All watched and in-progress statuses have been cleared.'
            );
            fetchData(initialContext, contentType);
          } catch (err) {
            console.error('Failed to clear history:', err);
            toast.error('Failed to clear history.');
          }
        },
      });
    },
    [contentType, fetchData]
  );

  const addToRecentChannels = useCallback(
    (item: MediaItem) => {
      if (!item?.id) return;
      setRecentChannels((prev) => {
        const filtered = prev.filter((id) => id !== item.id);
        const updated = [item.id, ...filtered].slice(0, 20);
        updatePreferences({ recentChannels: updated });
        return updated;
      });
    },
    [updatePreferences]
  );

  useEffect(() => {
    const isTizen = !!(window as Window & { tizen?: unknown }).tizen;
    if (
      isVideoPlaying ||
      isTizen ||
      contentType === 'tv' ||
      loading ||
      isFetchingMore.current
    )
      return;

    if (isRestoringFromHistory.current) {
      return;
    }
    if (
      (items?.length || 0) === 0 ||
      (totalItemsCount > 0 && (items?.length || 0) >= totalItemsCount)
    )
      return;

    const timer = setTimeout(() => {
      if (document.documentElement.scrollHeight <= window.innerHeight + 50) {
        handlePageChange(1);
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [
    items,
    loading,
    contentType,
    totalItemsCount,
    handlePageChange,
    isVideoPlaying,
  ]);

  useEffect(() => {
    const handleScroll = () => {
      const isTizen = !!(window as Window & { tizen?: unknown }).tizen;
      if (isVideoPlaying || isTizen || contentType === 'tv') return;

      const buffer = 400; // Increased buffer for smoother infinite scroll triggering
      const scrollY = window.scrollY || document.documentElement.scrollTop;
      const windowHeight = window.innerHeight;
      const documentHeight = document.documentElement.scrollHeight || document.documentElement.offsetHeight;

      const isNearBottom = windowHeight + scrollY >= documentHeight - buffer;
      if (isNearBottom) {
        handlePageChange(1);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    // When isVideoPlaying turns false (player closed), run check after a tick to trigger if user landed near bottom
    let checkTimer: any = null;
    if (!isVideoPlaying) {
      checkTimer = setTimeout(handleScroll, 300);
    }

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (checkTimer) clearTimeout(checkTimer);
    };
  }, [contentType, handlePageChange, isVideoPlaying]);

  useEffect(() => {
    const handleConfigChange = async () => {
      setItems([]);
      setTotalItemsCount(0);

      // Re-fetch provider config to get new providerKey
      let freshProviderKey = providerKey;
      try {
        const response = await api.get<{
          hostname?: string;
          providerType?: string;
        }>('/config');
        const host = response.data.hostname || 'default_host';
        const type = response.data.providerType || 'stalker';
        freshProviderKey = `${type}_${host}`;
        setProviderKey(freshProviderKey);
      } catch (err) {
        console.error('Failed to reload active provider config:', err);
      }

      const key = `${freshProviderKey}_${contentType}`;
      const lastCategory =
        contentType === 'tv'
          ? null
          : user?.preferences?.lastSelectedCategory?.[key] || '*';
      const lastCategoryTitle =
        contentType === 'tv'
          ? 'TV'
          : user?.preferences?.lastSelectedCategoryTitle?.[key] ||
            (contentType === 'movie' ? 'Movies' : 'Series');
      const initCtx = {
        ...initialContext,
        category: lastCategory,
        parentTitle:
          lastCategory === '*'
            ? contentType === 'movie'
              ? 'Movies'
              : 'Series'
            : lastCategoryTitle,
        contentType,
      };
      setContext(initCtx);
      fetchData(initCtx, contentType);
      fetchCarousel();
      if (contentType !== 'tv') {
        fetchVodCategories(contentType as 'movie' | 'series');
      }
      toast.info('Configuration updated, content reloaded.', {
        autoClose: 3000,
      });
    };

    window.addEventListener('config-changed', handleConfigChange);
    return () =>
      window.removeEventListener('config-changed', handleConfigChange);
  }, [
    fetchData,
    contentType,
    loadEpgData,
    fetchCarousel,
    fetchVodCategories,
    user?.id,
    user?.preferences?.lastSelectedCategory,
    user?.preferences?.lastSelectedCategoryTitle,
    providerKey,
    fetchProviderKey,
  ]);

  useEffect(() => {
    const handleCarouselChange = () => {
      fetchCarousel();
    };

    window.addEventListener('carousel-changed', handleCarouselChange);
    return () =>
      window.removeEventListener('carousel-changed', handleCarouselChange);
  }, [fetchCarousel]);

  const handleLiveRefresh = useCallback(async () => {
    if (contentType === 'tv') return;
    const liveContext = { ...context, page: 1 };
    setContext(liveContext);
    await fetchData(liveContext, contentType, { live: true });
    toast.success('Fetched latest from live portal', { autoClose: 1800 });
  }, [contentType, context, fetchData]);

  return {
    context,
    items,
    loading,
    error,
    paginationError,
    totalItemsCount,
    contentType,
    epgData,
    channelGroups,
    favorites,
    recentChannels,
    isPortal,
    cwRefreshKey,
    fetchData,
    handlePageChange,
    toggleFavorite,
    handleContentTypeChange,
    cycleSort,
    handleSearch,
    handleClearWatched,
    setCwRefreshKey,
    addToRecentChannels,
    playLastTvChannel,
    setPlayLastTvChannel,
    vodCategories,
    loadingCategories,
    carouselSlides,
    fetchVodCategories,
    fetchCarousel,
    loadEpgData,
    setLoading,
    setItems,
    setContext,
    isRestoringFromHistory,
    setTotalItemsCount,
    progressRecords,
    providerKey,
    handleLiveRefresh,
  };
}
