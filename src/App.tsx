import React, { useState, useCallback } from 'react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import '@/App.css';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Loader2 } from 'lucide-react';

import { Header } from '@/components/organisms/Header';
import { type QuickSearchItem } from '@/components/molecules/QuickSearchDropdown';
import VideoPlayer from '@/components/organisms/VideoPlayer';
import ConfirmationModal from '@/components/molecules/ConfirmationModal';
import MainContentGrid from '@/components/organisms/MainContentGrid';
import DetailModal from '@/components/organisms/DetailModal';
import TvGroupSelectorModal from '@/components/organisms/TvGroupSelectorModal';
import { AiChatDrawer } from '@/components/organisms/AiChatDrawer';
import { GlobalCastBar } from '@/components/organisms/GlobalCastBar';
import { ReloadPrompt } from '@/components/organisms/ReloadPrompt';

const Home = React.lazy(() => import('@/components/pages/Home'));
const Login = React.lazy(() => import('@/components/pages/Login'));
const Verify = React.lazy(() => import('@/components/pages/Verify'));
const Admin = React.lazy(() => import('@/components/organisms/Admin'));

import { useMediaLibrary, initialContext } from '@/hooks/useMediaLibrary';
import { useAppNavigation } from '@/hooks/useAppNavigation';
import { useTVFocus } from '@/hooks/useTVFocus';
import { useCastReceiver } from '@/hooks/useCastReceiver';
import { isTizenDevice } from './utils/helpers';
import { ServerConnectionGuard } from '@/components/organisms/ServerConnectionGuard';
import type { MediaItem } from '@/types';
import {
  getMedia,
  getSeries,
  getChannels,
  enqueueDownload,
  type CarouselSlide,
  deleteUserProgress,
} from '@/services/services';

function TVPortal({ onShowAdmin }: { onShowAdmin: () => void }) {
  const isTizen = isTizenDevice();
  const [detailItem, setDetailItem] = useState<MediaItem | null>(null);
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);
  const [isTvGroupsOpen, setIsTvGroupsOpen] = useState(false);
  // Track whether the detail modal pushed its own history entry
  const detailHistoryPushed = React.useRef(false);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
    isDestructive: false,
  });

  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const isVideoPlaying = !!streamUrl;

  const {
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
    handleContentTypeChange,
    handleSearch,
    cycleSort,
    handlePageChange,
    toggleFavorite,
    fetchData,
    handleClearWatched,
    cwRefreshKey,
    isPortal,
    addToRecentChannels,
    playLastTvChannel,
    setPlayLastTvChannel,

    setItems,
    setContext,
    isRestoringFromHistory,
    setTotalItemsCount,
    vodCategories,
    loadingCategories,
    carouselSlides,
    progressRecords,
    providerKey,
    setCwRefreshKey,
    loadEpgData,
    handleLiveRefresh,
  } = useMediaLibrary(isVideoPlaying);

  const {
    history,
    rawStreamUrl,
    currentItem,
    currentSeriesItem,
    resumePlaybackState,
    handleItemClick,
    handleBack,
    closePlayer,
    previewChannel,
    handleNextChannel,
    handlePrevChannel,
    playCastedMedia,
    pushFrame,
    startPlayback,
    focusedIndex,
    setFocusedIndex,
    isResolving,
  } = useAppNavigation(
    context,
    items,
    contentType,
    totalItemsCount,
    fetchData,
    isPortal,
    addToRecentChannels,
    playLastTvChannel,
    setPlayLastTvChannel,
    setItems,
    setContext,
    setTotalItemsCount,
    isRestoringFromHistory,
    setDetailItem,
    useCallback(() => {
      setCwRefreshKey((prev) => prev + 1);
    }, [setCwRefreshKey]),
    streamUrl,
    setStreamUrl
  );

  const handleAiSelectMedia = useCallback(
    (item: MediaItem) => {
      if (Number(item.is_series) === 1) {
        if (contentType !== 'series') {
          handleContentTypeChange('series');
          setTimeout(() => {
            handleItemClick(item);
          }, 80);
        } else {
          handleItemClick(item);
        }
      } else {
        setDetailItem(item);
      }
    },
    [contentType, handleContentTypeChange, handleItemClick]
  );

  const pendingQuickItemRef = React.useRef<QuickSearchItem | null>(null);

  React.useEffect(() => {
    const pending = pendingQuickItemRef.current;
    if (!pending) return;
    if (pending.mediaType === 'tv' && contentType === 'tv') {
      pendingQuickItemRef.current = null;
      const raw = pending.rawData as unknown as MediaItem;
      handleItemClick({
        ...raw,
        isPortal: true,
        tv_genre_id: raw.tv_genre_id || pending.categoryId || '0',
      });
    } else if (pending.mediaType === 'series' && contentType === 'series') {
      pendingQuickItemRef.current = null;
      handleItemClick({ ...(pending.rawData as unknown as MediaItem), is_series: 1 });
    }
  }, [contentType, handleItemClick]);

  const handleQuickSelect = useCallback(
    (item: QuickSearchItem) => {
      const mediaItem = item.rawData as unknown as MediaItem;
      if (item.mediaType === 'tv') {
        const normalizedTvItem: MediaItem = {
          ...mediaItem,
          isPortal: true,
          tv_genre_id: mediaItem.tv_genre_id || item.categoryId || '0',
        };
        if (contentType !== 'tv') {
          pendingQuickItemRef.current = item;
          handleContentTypeChange('tv', { skipAutoPlay: true });
        } else {
          handleItemClick(normalizedTvItem);
        }
        return;
      }
      if (item.mediaType === 'series') {
        if (contentType !== 'series') {
          pendingQuickItemRef.current = item;
          handleContentTypeChange('series');
        } else {
          handleItemClick({ ...mediaItem, is_series: 1 });
        }
      } else {
        setDetailItem({ ...mediaItem, is_series: 0 });
      }
    },
    [contentType, handleContentTypeChange, handleItemClick]
  );

  React.useEffect(() => {
    const handleOpenNotifMedia = (e: Event) => {
      const detail = (e as CustomEvent<Record<string, any>>).detail;
      if (!detail) return;
      if (detail.rawData) {
        const mediaItem = detail.rawData as MediaItem;
        if (Number(mediaItem.is_series) === 1 || detail.mediaType === 'series') {
          handleItemClick({ ...mediaItem, is_series: 1 });
        } else {
          setDetailItem(mediaItem);
        }
        return;
      }
      if (detail.title) {
        handleSearch(String(detail.title));
      }
    };
    window.addEventListener('app-open-notification-media', handleOpenNotifMedia);
    const handleCatalogRefresh = (e: Event) => {
      const detail = (e as CustomEvent<Record<string, any>>).detail || {};
      const targetType: 'movie' | 'series' =
        Number(detail.newSeries || 0) > 0 && Number(detail.newMovies || 0) === 0
          ? 'series'
          : 'movie';
      if (contentType !== targetType) {
        handleContentTypeChange(targetType);
      } else {
        fetchData(
          {
            ...context,
            category: '*',
            movieId: null,
            seasonId: null,
            search: '',
            page: 1,
            sort: 'latest',
            contentType: targetType,
          },
          targetType
        );
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('app-catalog-refresh', handleCatalogRefresh);
    return () => {
      window.removeEventListener('app-open-notification-media', handleOpenNotifMedia);
      window.removeEventListener('app-catalog-refresh', handleCatalogRefresh);
    };
  }, [handleItemClick, handleSearch, contentType, context, fetchData, handleContentTypeChange]);

  const onClearWatched = useCallback(
    () => handleClearWatched(setConfirmModal),
    [handleClearWatched]
  );

  const handleDeleteProgress = useCallback(
    (item: MediaItem) => {
      setConfirmModal({
        isOpen: true,
        title: 'Remove Watch History',
        message: `Are you sure you want to remove "${item.title || item.name}" from your watch history?`,
        isDestructive: true,
        onConfirm: async () => {
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
          try {
            await deleteUserProgress(item.id);
            if (item.series_id) {
              await deleteUserProgress(item.series_id);
            }
            if ((item as any).playbackFileId) {
              await deleteUserProgress((item as any).playbackFileId);
            }
            if ((item as any).dbMediaId) {
              await deleteUserProgress((item as any).dbMediaId);
            }
            toast.success('Removed watch history for this item.');
            setCwRefreshKey((prev) => prev + 1);
            fetchData(context, contentType);
          } catch (err) {
            console.error('Failed to delete progress:', err);
            toast.error('Failed to remove watch history.');
          }
        },
      });
    },
    [context, contentType, fetchData, setCwRefreshKey]
  );

  const {
    isSearchActive,
    setIsSearchActive,
    isSearchTyping,
    setIsSearchTyping,
    searchTerm,
    setSearchTerm,
  } = useTVFocus({
    streamUrl,
    items,
    contentType,
    handleBack,
    handlePageChange,
    cycleSort,
    handleContentTypeChange,
    handleClearWatched: onClearWatched,
    isConfirmingDelete: confirmModal.isOpen,
    isDetailOpen: !!detailItem,
    isCategoriesOpen: isCategoriesOpen,
    focusedIndex,
    setFocusedIndex,
  });

  const onSearchSubmit = useCallback(
    (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (searchTerm !== context.search) {
        pushFrame();
      }
      handleSearch(searchTerm);
    },
    [searchTerm, context.search, pushFrame, handleSearch]
  );

  React.useEffect(() => {
    if (isTizen) {
      document.body.classList.add('tizen-device');
    } else {
      document.body.classList.remove('tizen-device');
    }
  }, [isTizen]);

  const detailScrollPositionRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (detailItem) {
      if (detailItem.tv_genre_id || contentType === 'tv') {
        loadEpgData();
      }
      detailScrollPositionRef.current =
        window.scrollY || document.documentElement.scrollTop;
      window.history.pushState({ modal: 'detail' }, '');
      detailHistoryPushed.current = true;
    } else if (detailScrollPositionRef.current !== null) {
      const savedY = detailScrollPositionRef.current;
      detailScrollPositionRef.current = null;
      // Restore the exact page scroll position seamlessly
      requestAnimationFrame(() => {
        window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });
      });
    }
  }, [detailItem]);

  const scrollPositionRef = React.useRef(0);

  React.useEffect(() => {
    if (streamUrl) {
      scrollPositionRef.current =
        window.scrollY || document.documentElement.scrollTop;
    } else if (scrollPositionRef.current > 0) {
      const savedPosition = scrollPositionRef.current;
      setTimeout(() => {
        window.scrollTo(0, savedPosition);
      }, 100);
      scrollPositionRef.current = 0;
    }
  }, [streamUrl]);

  // Hardware Back (popstate) while the modal is open — just close the modal.
  React.useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if (detailItem) {
        e.stopImmediatePropagation();
        setDetailItem(null);
        detailHistoryPushed.current = false;
      }
    };
    window.addEventListener('popstate', onPop, true); // capture phase → runs before nav handler
    return () => window.removeEventListener('popstate', onPop, true);
  }, [detailItem]);

  const handleCloseDetail = useCallback(() => {
    // If we pushed a history entry for the modal, remove it cleanly.
    if (detailHistoryPushed.current) {
      window.history.back();
    } else {
      setDetailItem(null);
    }
  }, []);

  const { pendingPlaybackState } = useCastReceiver({
    playCastedMedia,
  });

  const currentTitle = React.useMemo(() => {
    if (streamUrl) return 'Now Playing';

    const isRoot =
      (!context.category || context.category === '*') &&
      !context.search &&
      !context.movieId &&
      !context.seasonId;

    if (isRoot) {
      return contentType === 'tv'
        ? 'TV'
        : contentType === 'series'
          ? 'Series'
          : 'Movies';
    }

    return context.parentTitle || 'Browse';
  }, [streamUrl, context, contentType]);

  const handleCarouselAction = useCallback(
    async (slide: CarouselSlide) => {
      if (slide.actionType === 'none') return;
      try {
        if (slide.mediaType === 'tv') {
          const res = await getChannels();
          const channel = res.data.find(
            (c) => String(c.id) === String(slide.mediaId)
          );
          if (!channel) throw new Error('Channel not found');
          if (slide.actionType === 'play') {
            await startPlayback(channel);
          } else {
            await handleItemClick(channel);
          }
          return;
        }

        // Fast-path when slide carries embedded mediaItem from backend
        if (slide.mediaItem) {
          const item = slide.mediaItem;
          const isSeriesItem = Number(item.is_series) === 1;

          if (item.is_continue_watching && slide.actionType === 'play') {
            await handleItemClick(item);
            return;
          }

          if (slide.actionType === 'details') {
            if (isSeriesItem) {
              await handleItemClick({ ...item, is_continue_watching: false });
            } else {
              setDetailItem({ ...item, is_playable_movie: true });
            }
            return;
          }

          // Play Now
          if (!isSeriesItem) {
            await startPlayback({ ...item, is_playable_movie: true });
            return;
          }
        }

        const seriesStub: MediaItem = {
          ...(slide.mediaItem || {}),
          id: String(slide.mediaId || slide.mediaItem?.id || ''),
          title: slide.title || slide.mediaItem?.title || '',
          name: slide.title || slide.mediaItem?.name || '',
          screenshot_uri:
            slide.mediaItem?.screenshot_uri ||
            slide.mobileImageUrl ||
            slide.imageUrl,
          is_series: 1,
        };

        if (slide.mediaType === 'series' || Number(slide.mediaItem?.is_series) === 1) {
          if (slide.actionType === 'details') {
            await handleItemClick(seriesStub);
            return;
          }
          // Try series endpoint first, then movies endpoint (for series stored in Movies)
          let seasonsRes = await getSeries({
            movieId: seriesStub.id,
            category: '*',
          }).catch(() => ({ data: [] as MediaItem[] }));
          if (!seasonsRes.data?.length) {
            seasonsRes = await getMedia({
              movieId: seriesStub.id,
              category: '*',
            }).catch(() => ({ data: [] as MediaItem[] }));
          }
          const firstRow = seasonsRes.data?.[0];
          if (!firstRow) {
            await handleItemClick(seriesStub);
            return;
          }
          if (firstRow.is_episode || firstRow.series_number !== undefined) {
            await startPlayback({
              ...firstRow,
              series_id: seriesStub.id,
              is_series: 1,
              is_episode: 1,
            });
            return;
          }
          let epRes = await getSeries({
            movieId: seriesStub.id,
            seasonId: firstRow.id,
            category: '*',
          }).catch(() => ({ data: [] as MediaItem[] }));
          if (!epRes.data?.length) {
            epRes = await getMedia({
              movieId: seriesStub.id,
              seasonId: firstRow.id,
              category: '*',
            }).catch(() => ({ data: [] as MediaItem[] }));
          }
          const firstEp = epRes.data?.[0];
          if (firstEp) {
            await startPlayback({
              ...firstEp,
              series_id: seriesStub.id,
              season_id: String(firstRow.id),
              is_series: 1,
              is_episode: 1,
            });
          } else {
            await handleItemClick(seriesStub);
          }
          return;
        }

        // Movie fallback lookup (also handles series stored in Movies/vod)
        const res = await getMedia({ movieId: slide.mediaId, category: '*' });
        const first = res.data?.[0];
        if (!first) throw new Error('Movie not found');

        if (
          first.is_season ||
          first.is_episode ||
          first.series_number !== undefined
        ) {
          if (slide.actionType === 'details') {
            await handleItemClick({ ...seriesStub, is_series: 1 });
            return;
          }
          if (first.is_episode || first.series_number !== undefined) {
            await startPlayback({
              ...first,
              series_id: seriesStub.id,
              is_series: 1,
              is_episode: 1,
            });
            return;
          }
          const epRes = await getMedia({
            movieId: seriesStub.id,
            seasonId: first.id,
            category: '*',
          }).catch(() => ({ data: [] as MediaItem[] }));
          const firstEp = epRes.data?.[0];
          if (firstEp) {
            await startPlayback({
              ...firstEp,
              series_id: seriesStub.id,
              season_id: String(first.id),
              is_series: 1,
              is_episode: 1,
            });
          } else {
            await handleItemClick({ ...seriesStub, is_series: 1 });
          }
          return;
        }

        const resolvedMovie: MediaItem = {
          ...first,
          is_playable_movie: true,
        };
        if (slide.actionType === 'play') {
          await startPlayback(resolvedMovie);
        } else {
          setDetailItem(resolvedMovie);
        }
      } catch (err) {
        console.error('Carousel action error:', err);
        toast.error('Could not open item.');
      }
    },
    [startPlayback, handleItemClick]
  );

  const onSelectCategory = useCallback(
    (categoryId: string, categoryTitle: string) => {
      const newContext = {
        ...initialContext,
        category: categoryId,
        parentTitle:
          categoryId === '*'
            ? contentType === 'movie'
              ? 'Movies'
              : 'Series'
            : categoryTitle,
        contentType,
      };
      fetchData(newContext);
    },
    [contentType, fetchData]
  );

  return (
    <>
      {streamUrl ? (
        (() => {
          const isSeriesPlayback = Boolean(
            !currentItem?.is_playable_movie &&
              (contentType === 'series' ||
                currentSeriesItem !== null ||
                context.movieId !== null ||
                currentItem?.is_episode == 1 ||
                (currentItem as any)?.season_id !== undefined ||
                (currentItem as any)?.series_id !== undefined)
          );
          const effectiveContentType =
            contentType === 'tv'
              ? 'tv'
              : isSeriesPlayback
                ? 'series'
                : contentType;
          const effectiveSeasonId = isSeriesPlayback
            ? (currentItem?.season_id ??
              (currentSeriesItem as any)?.season_id ??
              context.seasonId ??
              1)
            : context.seasonId;
          const effectiveMediaId = isSeriesPlayback
            ? ((currentItem?.series_id ??
                currentSeriesItem?.id ??
                context.movieId ??
                currentItem?.id) ?? null)
            : (contentType === 'movie'
                ? currentItem?.id ?? context.movieId
                : context.movieId ?? currentItem?.id) ?? null;

          const isActualEpisodeList = Boolean(
            isSeriesPlayback &&
              (context.movieId || context.seasonId) &&
              items.some((i) => i.is_episode || i.series_number !== undefined)
          );

          return (
            <VideoPlayer
              streamUrl={streamUrl}
              rawStreamUrl={rawStreamUrl}
              onBack={closePlayer}
              itemId={currentItem?.id || null}
              seasonId={effectiveSeasonId}
              categoryId={context.category}
              context={context}
              contentType={effectiveContentType}
              mediaId={effectiveMediaId}
              item={currentItem}
              seriesItem={currentSeriesItem}
              channels={contentType === 'tv' ? items : undefined}
              episodes={isActualEpisodeList ? items : undefined}
              channelInfo={contentType === 'tv' ? currentItem : null}
              previewChannelInfo={contentType === 'tv' ? previewChannel : null}
              onNextChannel={handleNextChannel}
              onPrevChannel={handlePrevChannel}
              onChannelSelect={handleItemClick}
              onEpisodeSelect={startPlayback}
              onLoadMoreEpisodes={async () => handlePageChange(1)}
              onEnsureEpg={loadEpgData}
              epgData={epgData}
              channelGroups={channelGroups}
              favorites={favorites}
              recentChannels={recentChannels}
              toggleFavorite={toggleFavorite}
              initialPlaybackState={
                resumePlaybackState || pendingPlaybackState || undefined
              }
            />
          );
        })()
      ) : (
        <div className="min-h-screen bg-gradient-to-br from-gray-950 via-slate-950 to-indigo-950 font-sans text-gray-200">
          <div className="container mx-auto p-0 pb-4 sm:p-6">
            <Header
              currentTitle={currentTitle}
              contentType={contentType}
              handleContentTypeChange={handleContentTypeChange}
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              handleSearch={onSearchSubmit}
              isSearchActive={isSearchActive}
              setIsSearchActive={setIsSearchActive}
              isSearchTyping={isSearchTyping}
              setIsSearchTyping={setIsSearchTyping}
              sort={context.sort}
              cycleSort={cycleSort}
              showAdmin={false}
              setShowAdmin={onShowAdmin}
              handleClearWatched={onClearWatched}
              streamUrl={streamUrl}
              historyLength={history.length}
              handleBack={handleBack}
              onLiveRefresh={handleLiveRefresh}
              onQuickSelect={handleQuickSelect}
              isLoading={loading}
              isTizen={isTizen}
            />

            <main>
              <MainContentGrid
                items={items}
                currentSeriesItem={currentSeriesItem}
                loading={loading}
                error={error}
                paginationError={paginationError}
                context={context}
                contentType={contentType}
                totalItemsCount={totalItemsCount}
                handleItemClick={handleItemClick}
                handlePageChange={handlePageChange}
                channelGroups={channelGroups}
                handleBack={handleBack}
                cwRefreshKey={cwRefreshKey}
                fetchData={fetchData}
                isRestoringFromHistory={isRestoringFromHistory.current}
                vodCategories={vodCategories}
                loadingCategories={loadingCategories}
                carouselSlides={carouselSlides}
                handleCarouselAction={handleCarouselAction}
                onSelectCategory={onSelectCategory}
                favorites={favorites}
                recentChannels={recentChannels}
                progressRecords={progressRecords}
                providerKey={providerKey}
                isCategoriesOpen={isCategoriesOpen}
                setIsCategoriesOpen={setIsCategoriesOpen}
                onDeleteProgress={handleDeleteProgress}
                onDismissProgress={() => setCwRefreshKey((prev) => prev + 1)}
                onOpenManageTvGroups={() => setIsTvGroupsOpen(true)}
              />
            </main>
          </div>
        </div>
      )}

      {detailItem && (
        <DetailModal
          item={detailItem}
          epgData={epgData}
          onClose={handleCloseDetail}
          onPlay={(item, startTime, endTime) => {
            if (detailHistoryPushed.current) {
              detailHistoryPushed.current = false;
              window.history.back();
            }
            setDetailItem(null);
            setTimeout(() => {
              startPlayback(item, startTime, endTime);
            }, 50);
          }}
          onDownload={async (item) => {
            try {
              toast.info('Queueing download...');
              let downloadItem = item;
              if (item.is_episode && !(item as any).is_file && !(item.cmd && item.cmd.startsWith('http'))) {
                const res = await getMedia({
                  movieId: item.series_id || context.movieId,
                  seasonId: item.season_id || context.seasonId,
                  episodeId: item.id,
                  category: '*',
                });
                if (res.data?.length) {
                  downloadItem = res.data[0];
                }
              } else if (
                !item.is_episode &&
                !(item as any).is_file &&
                !(item.cmd && item.cmd.startsWith('http'))
              ) {
                const res = await getMedia({
                  movieId: item.id,
                  category: item.category_id || context.category || '*',
                });
                if (res.data?.length) {
                  downloadItem = res.data[0];
                }
              }

              const targetCmd = downloadItem.cmd || item.cmd;
              let seriesVal = '';
              if (item.series_number !== undefined) {
                seriesVal = String(item.series_number);
              } else if (downloadItem.series_number !== undefined) {
                seriesVal = String(downloadItem.series_number);
              } else if (item.is_episode) {
                seriesVal = '1';
              }

              const targetId = downloadItem.id || item.id;
              const epTitle = String(
                item.title || item.name || detailItem?.title || detailItem?.name || ''
              ).trim();
              const rawSeriesName = String(
                (item as any).series_title ||
                  (item as any).seriesTitle ||
                  context.parentTitle ||
                  ''
              ).trim();
              const ignoredParents = new Set(['movies', 'series', 'live tv', 'all', 'tv']);
              const downloadTitle =
                item.is_episode &&
                rawSeriesName &&
                !ignoredParents.has(rawSeriesName.toLowerCase()) &&
                !epTitle.toLowerCase().startsWith(rawSeriesName.toLowerCase())
                  ? `${rawSeriesName} - ${epTitle}`
                  : epTitle;

              const res = await enqueueDownload({
                id: targetId,
                isSeries: Boolean(item.is_episode),
                series: seriesVal || undefined,
                cmd: targetCmd || undefined,
                title: downloadTitle || `media_${targetId}`,
              });

              window.dispatchEvent(
                new CustomEvent('download-queued', { detail: res.job })
              );

              if (res.job.status === 'ready') {
                toast.success('Download ready! Open the Downloads tab in the bell menu.');
              } else if (res.deduplicated) {
                toast.info('Already in download queue — check the Downloads tab.');
              } else {
                toast.success('Added to download queue!');
              }
            } catch (err) {
              console.error(err);
              toast.error('Failed to queue download');
            }
          }}
        />
      )}

      <ConfirmationModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        isDestructive={confirmModal.isDestructive}
      />
      {isResolving && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 backdrop-blur-md">
          <Loader2 className="h-12 w-12 animate-spin text-blue-500" />
          <p className="mt-4 text-lg font-semibold text-white">
            Resolving stream URL...
          </p>
        </div>
      )}
      <TvGroupSelectorModal
        isOpen={isTvGroupsOpen}
        onClose={() => setIsTvGroupsOpen(false)}
        onSaveSuccess={() => fetchData(context, 'tv')}
      />
      {!streamUrl && !isTizen && (
        <AiChatDrawer onSelectMedia={handleAiSelectMedia} />
      )}
      <GlobalCastBar isTizen={isTizen} hidden={Boolean(streamUrl)} />
    </>
  );
}

interface ProtectedRouteProps {
  children: React.ReactNode;
  adminOnly?: boolean;
}

function ProtectedRoute({ children, adminOnly = false }: ProtectedRouteProps) {
  const { isLoggedIn, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-gray-950 via-slate-950 to-indigo-950 font-sans text-gray-200">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (!isLoggedIn) {
    const dest = isTizenDevice() ? '/login' : '/home';
    return <Navigate to={dest} replace />;
  }

  if (adminOnly && user?.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  const navigate = useNavigate();

  return (
    <ServerConnectionGuard>
      <React.Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-gray-950 via-slate-950 to-indigo-950 font-sans text-gray-200">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
          </div>
        }
      >
        <Routes>
          <Route path="/home" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<Login />} />
          <Route path="/verify" element={<Verify />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <TVPortal onShowAdmin={() => navigate('/admin')} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute adminOnly>
                <div className="min-h-screen bg-gradient-to-br from-gray-950 via-slate-950 to-indigo-950 font-sans text-gray-200">
                  <Admin onBack={() => navigate('/')} />
                </div>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </React.Suspense>
      <ToastContainer
        position="bottom-right"
        autoClose={4000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="dark"
        style={{ zIndex: 9999 }}
        toastClassName={
          (context) =>
            'relative flex p-1 min-h-[60px] rounded-2xl justify-between overflow-hidden cursor-pointer bg-[#0b0f19] border border-slate-800 shadow-[0_8px_30px_rgb(0,0,0,0.4)] text-gray-200 mb-3 ' +
            (context?.type === 'success'
              ? 'border-l-4 border-l-emerald-500'
              : context?.type === 'error'
                ? 'border-l-4 border-l-red-500'
                : 'border-l-4 border-l-[#3b82f6]') // Matching your app's electric blue
        }
        bodyClassName={() =>
          'text-sm font-medium p-3 flex items-start text-gray-300'
        }
      />
      <ReloadPrompt />
    </ServerConnectionGuard>
  );
}
