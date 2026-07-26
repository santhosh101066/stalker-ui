import { useState, useEffect, useCallback, useRef } from 'react';
import { isTizenDevice } from '@/utils/helpers';
import type { MediaItem } from '@/types';

interface TVFocusProps {
  streamUrl: string | null;
  items: MediaItem[];
  contentType: string;
  handleBack: () => void;
  handlePageChange: (dir: number) => void;
  cycleSort: () => void;
  handleContentTypeChange: (type: 'movie' | 'series' | 'tv') => void;
  handleClearWatched: () => void;
  isConfirmingDelete: boolean;
  isDetailOpen: boolean;
  isCategoriesOpen?: boolean;
  focusedIndex: number | null;
  setFocusedIndex: (index: number | null) => void;
}

export function useTVFocus({
  streamUrl,
  items,
  contentType,
  handleBack,
  handlePageChange,
  cycleSort,
  handleContentTypeChange,
  handleClearWatched,
  isConfirmingDelete,
  isDetailOpen,
  isCategoriesOpen = false,
  focusedIndex,
  setFocusedIndex,
}: TVFocusProps) {
  const isTizen = isTizenDevice();
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [isSearchTyping, setIsSearchTyping] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // ── Perf Fix #1: All mutable values in refs so handleKeyDown can use [] deps
  //    and never re-register the listener on every keypress.
  const focusedIndexRef = useRef<number | null>(null);
  const streamUrlRef = useRef<string | null>(streamUrl);
  const isSearchActiveRef = useRef(false);
  const isSearchTypingRef = useRef(false);
  const isTizenRef = useRef(isTizen);

  const handleBackRef = useRef(handleBack);
  const handlePageChangeRef = useRef(handlePageChange);
  const cycleSortRef = useRef(cycleSort);
  const handleContentTypeChangeRef = useRef(handleContentTypeChange);
  const handleClearWatchedRef = useRef(handleClearWatched);
  const setFocusedIndexRef = useRef(setFocusedIndex);

  // Sync refs on every render (cheap assignments, not subscriptions)
  focusedIndexRef.current = focusedIndex;
  streamUrlRef.current = streamUrl;
  isSearchActiveRef.current = isSearchActive;
  isSearchTypingRef.current = isSearchTyping;
  isTizenRef.current = isTizen;
  handleBackRef.current = handleBack;
  handlePageChangeRef.current = handlePageChange;
  cycleSortRef.current = cycleSort;
  handleContentTypeChangeRef.current = handleContentTypeChange;
  handleClearWatchedRef.current = handleClearWatched;
  setFocusedIndexRef.current = setFocusedIndex;

  // ── Perf Fix #2: Cache focusable element list.
  //    Re-scan DOM only when items or modal state changes, not on every keypress.
  const focusableCacheRef = useRef<HTMLElement[]>([]);

  const rebuildFocusableCache = useCallback(() => {
    const detailModal = document.querySelector('.detail-modal-container');
    const confirmModal = document.querySelector('[role="dialog"]');
    const categoriesModal = document.querySelector(
      '.categories-modal-container'
    );

    if (confirmModal) {
      focusableCacheRef.current = Array.from(
        confirmModal.querySelectorAll('[data-focusable="true"]')
      ) as HTMLElement[];
    } else if (detailModal) {
      focusableCacheRef.current = Array.from(
        detailModal.querySelectorAll('[data-focusable="true"]')
      ) as HTMLElement[];
    } else if (categoriesModal) {
      focusableCacheRef.current = Array.from(
        categoriesModal.querySelectorAll('[data-focusable="true"]')
      ) as HTMLElement[];
    } else {
      focusableCacheRef.current = Array.from(
        document.querySelectorAll('[data-focusable="true"]')
      ) as HTMLElement[];
    }
  }, []);

  useEffect(() => {
    rebuildFocusableCache();

    const observer = new MutationObserver(() => {
      rebuildFocusableCache();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-focusable'],
    });

    return () => {
      observer.disconnect();
    };
  }, [rebuildFocusableCache]);

  // ── Perf Fix #3: Cache grid column count.
  //    Recompute only on resize/contentType change — avoids getComputedStyle
  //    reflow on every Up/Down keypress.
  const gridColsRef = useRef<number>(7);
  useEffect(() => {
    const computeGridCols = () => {
      const grid = document.querySelector('.grid');
      if (grid) {
        const colsStr = window
          .getComputedStyle(grid)
          .getPropertyValue('grid-template-columns');
        const colsCount = colsStr.trim().split(/\s+/).length;
        gridColsRef.current = colsCount || 7;
      } else {
        gridColsRef.current = 7;
      }
    };
    const timer = setTimeout(computeGridCols, 120);
    window.addEventListener('resize', computeGridCols, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', computeGridCols);
    };
  }, [contentType]);

  const getFirstContentIndex = useCallback(
    (focusableElements: HTMLElement[]) => {
      const header = document.querySelector('header');
      if (!header) return 0;
      const firstContentIdx = focusableElements.findIndex(
        (el) => !header.contains(el)
      );
      return firstContentIdx !== -1 ? firstContentIdx : 0;
    },
    []
  );

  const savedGridIndex = useRef<number | null>(null);
  const latestFocusedIndex = useRef<number | null>(null);
  const lastFocusedIndexRef = useRef<number | null>(null);
  // ── Perf Fix #4: Track previously focused element for O(1) class swap.
  const lastFocusedElRef = useRef<HTMLElement | null>(null);
  const shouldScroll = useRef(false);

  useEffect(() => {
    latestFocusedIndex.current = focusedIndex;
  }, [focusedIndex]);

  // Save/restore grid focus when modals open/close
  useEffect(() => {
    if (isDetailOpen || isConfirmingDelete || isCategoriesOpen) {
      savedGridIndex.current = latestFocusedIndex.current;
      const timer = setTimeout(() => {
        rebuildFocusableCache();
        const focusable = focusableCacheRef.current;
        const defaultIndex = focusable.findIndex(
          (el) => el.getAttribute('data-default-focus') === 'true'
        );
        shouldScroll.current = true;
        setFocusedIndexRef.current(defaultIndex !== -1 ? defaultIndex : 0);
      }, 50);
      return () => clearTimeout(timer);
    } else {
      if (savedGridIndex.current !== null) {
        shouldScroll.current = true;
        setFocusedIndexRef.current(savedGridIndex.current);
        savedGridIndex.current = null;
      }
    }
  }, [
    isDetailOpen,
    isConfirmingDelete,
    isCategoriesOpen,
    rebuildFocusableCache,
  ]);

  // Register Tizen media remote keys
  useEffect(() => {
    if (isTizen) {
      const keysToRegister = [
        'MediaPlay',
        'MediaPause',
        'MediaPlayPause',
        'MediaStop',
        'MediaFastForward',
        'MediaRewind',
        'ChannelUp',
        'ChannelDown',
        'ColorF0Red',
        'ColorF1Green',
        'ColorF2Yellow',
        'ColorF3Blue',
      ];
      type TizenWin = Window & {
        tizen?: {
          tvinputdevice: {
            registerKey: (k: string) => void;
            unregisterKey: (k: string) => void;
          };
        };
      };
      const tw = window as TizenWin;
      try {
        keysToRegister.forEach((key) => {
          try {
            tw.tizen?.tvinputdevice?.registerKey(key);
          } catch {
            /* ignore */
          }
        });
      } catch {
        /* ignore */
      }
      return () => {
        try {
          keysToRegister.forEach((key) => {
            try {
              tw.tizen?.tvinputdevice?.unregisterKey(key);
            } catch {
              /* ignore */
            }
          });
        } catch {
          /* ignore */
        }
      };
    }
  }, [isTizen]);

  const checkAndFetchNextPage = useCallback(
    (newIndex: number, totalItems: number) => {
      if (contentType === 'tv') return;
      const triggerThreshold = gridColsRef.current;
      if (newIndex >= totalItems - triggerThreshold) {
        handlePageChangeRef.current(1);
      }
    },
    [contentType]
  );

  // ── KEY HANDLER: registered once with stable deps — all state via refs ──────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (streamUrlRef.current) return;

      if ([37, 38, 39, 40].includes(e.keyCode)) {
        shouldScroll.current = true;
      }

      // Use cached list — no DOM scan on every keypress
      const focusable = focusableCacheRef.current;

      if (isTizenRef.current && isSearchActiveRef.current) {
        if (e.keyCode === 13) return;
        if (e.keyCode === 0 || e.keyCode === 10009 || e.keyCode === 8) {
          e.preventDefault();
          isSearchActiveRef.current = false;
          setIsSearchActive(false);
        }
        return;
      }

      const activeElement = document.activeElement;
      const isInput =
        activeElement &&
        (activeElement.tagName === 'INPUT' ||
          activeElement.tagName === 'TEXTAREA');

      if (isInput) {
        if (e.keyCode === 40) {
          e.preventDefault();
          (activeElement as HTMLElement).blur();
          isSearchTypingRef.current = false;
          setIsSearchTyping(false);
          const firstContent = getFirstContentIndex(focusable);
          shouldScroll.current = true;
          setFocusedIndexRef.current(firstContent);
          return;
        }
        if (isSearchTypingRef.current) {
          if (e.keyCode === 27 || e.keyCode === 13) {
            e.preventDefault();
            isSearchTypingRef.current = false;
            setIsSearchTyping(false);
            (activeElement as HTMLElement).blur();
            return;
          }
          if ([37, 38, 39].includes(e.keyCode)) return;
          return;
        }
        if (e.keyCode === 13) {
          e.preventDefault();
          isSearchTypingRef.current = true;
          setIsSearchTyping(true);
          return;
        }
      }

      if (focusable.length === 0) return;

      let currentIndex =
        focusedIndexRef.current === null ? 0 : focusedIndexRef.current;
      if (currentIndex >= focusable.length) currentIndex = focusable.length - 1;

      switch (e.keyCode) {
        case 37:
          e.preventDefault();
          if (currentIndex > 0) setFocusedIndexRef.current(currentIndex - 1);
          break;

        case 39:
          e.preventDefault();
          if (currentIndex < focusable.length - 1) {
            const newIndex = currentIndex + 1;
            setFocusedIndexRef.current(newIndex);
            checkAndFetchNextPage(newIndex, focusable.length);
          }
          break;

        case 38: {
          e.preventDefault();
          const isModalOpen =
            !!document.querySelector('.detail-modal-container') ||
            !!document.querySelector('[role="dialog"]');
          const currentEl = focusable[currentIndex];
          const isInGrid =
            !isModalOpen && currentEl?.closest('.grid, .channel-list');
          if (isInGrid) {
            const parsedCols = gridColsRef.current; // cached — no reflow
            if (currentIndex - parsedCols >= 0) {
              const targetEl = focusable[currentIndex - parsedCols];
              if (
                targetEl.closest('.grid, .channel-list') ===
                currentEl.closest('.grid, .channel-list')
              ) {
                setFocusedIndexRef.current(currentIndex - parsedCols);
              } else {
                const categoriesContainer = document.querySelector(
                  '[data-focus-group="categories"]'
                );
                if (categoriesContainer) {
                  const activeCat = categoriesContainer.querySelector(
                    '[data-selected="true"]'
                  ) as HTMLElement;
                  const activeCatIdx = activeCat
                    ? focusable.indexOf(activeCat)
                    : -1;
                  if (activeCatIdx !== -1) {
                    setFocusedIndexRef.current(activeCatIdx);
                  } else {
                    const firstCat = categoriesContainer.querySelector(
                      '[data-focusable="true"]'
                    ) as HTMLElement;
                    const firstCatIdx = firstCat
                      ? focusable.indexOf(firstCat)
                      : -1;
                    setFocusedIndexRef.current(
                      firstCatIdx !== -1
                        ? firstCatIdx
                        : currentIndex - parsedCols
                    );
                  }
                } else {
                  const gridEl = currentEl.closest('.grid, .channel-list');
                  const gridFocusables = Array.from(
                    gridEl?.querySelectorAll('[data-focusable="true"]') || []
                  );
                  if (gridFocusables.length > 0) {
                    const firstGridIdx = focusable.indexOf(
                      gridFocusables[0] as HTMLElement
                    );
                    setFocusedIndexRef.current(
                      firstGridIdx > 0
                        ? firstGridIdx - 1
                        : currentIndex - parsedCols
                    );
                  } else {
                    setFocusedIndexRef.current(currentIndex - parsedCols);
                  }
                }
              }
            } else {
              if (currentIndex > 0)
                setFocusedIndexRef.current(currentIndex - 1);
            }
          } else {
            const container = currentEl?.closest('[data-focus-group]');
            if (container) {
              const groupElements = Array.from(
                container.querySelectorAll('[data-focusable="true"]')
              );
              const firstInGroup = focusable.indexOf(
                groupElements[0] as HTMLElement
              );
              if (firstInGroup > 0) {
                setFocusedIndexRef.current(firstInGroup - 1);
              } else if (currentIndex > 0) {
                setFocusedIndexRef.current(currentIndex - 1);
              }
            } else if (currentIndex > 0) {
              setFocusedIndexRef.current(currentIndex - 1);
            }
          }
          break;
        }

        case 40: {
          e.preventDefault();
          const isModalOpen =
            !!document.querySelector('.detail-modal-container') ||
            !!document.querySelector('[role="dialog"]');
          const currentEl = focusable[currentIndex];
          const isInGrid =
            !isModalOpen && currentEl?.closest('.grid, .channel-list');
          let newIndexDown = currentIndex;

          if (isInGrid) {
            const parsedCols = gridColsRef.current; // cached — no reflow
            if (currentIndex + parsedCols < focusable.length) {
              const targetEl = focusable[currentIndex + parsedCols];
              if (
                targetEl.closest('.grid, .channel-list') ===
                currentEl.closest('.grid, .channel-list')
              ) {
                newIndexDown = currentIndex + parsedCols;
                setFocusedIndexRef.current(newIndexDown);
              } else {
                const gridEl = currentEl.closest('.grid, .channel-list');
                const gridFocusables = Array.from(
                  gridEl?.querySelectorAll('[data-focusable="true"]') || []
                );
                if (gridFocusables.length > 0) {
                  const lastGridIdx = focusable.indexOf(
                    gridFocusables[gridFocusables.length - 1] as HTMLElement
                  );
                  if (
                    lastGridIdx !== -1 &&
                    lastGridIdx + 1 < focusable.length
                  ) {
                    newIndexDown = lastGridIdx + 1;
                    setFocusedIndexRef.current(newIndexDown);
                  } else {
                    handlePageChangeRef.current(1);
                  }
                } else if (currentIndex < focusable.length - 1) {
                  newIndexDown = currentIndex + 1;
                  setFocusedIndexRef.current(newIndexDown);
                }
              }
            } else {
              handlePageChangeRef.current(1);
            }
          } else {
            const container = currentEl?.closest('[data-focus-group]');
            if (container) {
              const groupElements = Array.from(
                container.querySelectorAll('[data-focusable="true"]')
              );
              const lastInGroup = focusable.indexOf(
                groupElements[groupElements.length - 1] as HTMLElement
              );
              if (lastInGroup !== -1 && lastInGroup + 1 < focusable.length) {
                newIndexDown = lastInGroup + 1;
                setFocusedIndexRef.current(newIndexDown);
              } else if (currentIndex < focusable.length - 1) {
                newIndexDown = currentIndex + 1;
                setFocusedIndexRef.current(newIndexDown);
              }
            } else if (currentIndex < focusable.length - 1) {
              newIndexDown = currentIndex + 1;
              setFocusedIndexRef.current(newIndexDown);
            }
          }

          if (newIndexDown !== currentIndex) {
            checkAndFetchNextPage(newIndexDown, focusable.length);
          }
          break;
        }

        case 13:
          e.preventDefault();
          if (
            focusedIndexRef.current !== null &&
            focusable[focusedIndexRef.current]
          ) {
            const el = focusable[focusedIndexRef.current];
            if (el.matches('input[type="search"]')) {
              if (isTizenRef.current) {
                isSearchActiveRef.current = true;
                setIsSearchActive(true);
              } else {
                isSearchTypingRef.current = true;
                setIsSearchTyping(true);
              }
              el.focus();
            } else if (el.getAttribute('data-control') === 'sort') {
              cycleSortRef.current();
            } else {
              el.click();
            }
          }
          break;

        case 0:
        case 10009:
        case 8:
          if (isInput) return;
          e.preventDefault();
          handleBackRef.current();
          break;

        case 403:
          handleClearWatchedRef.current();
          break;
        case 404:
          handleContentTypeChangeRef.current('movie');
          break;
        case 405:
          cycleSortRef.current();
          break;
        case 406:
          handleContentTypeChangeRef.current('tv');
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [checkAndFetchNextPage, getFirstContentIndex]); // stable: registered once

  // ── DOM FOCUS APPLICATION: O(1) class swap — only touch 2 elements per step ─
  useEffect(() => {
    if (streamUrl || (isTizen && isSearchActive)) return;

    const timer = setTimeout(() => {
      let focusable = focusableCacheRef.current;
      if (focusable.length === 0) {
        rebuildFocusableCache();
        focusable = focusableCacheRef.current;
        if (focusable.length === 0) return;
      }

      let targetIndex = focusedIndex;
      if (targetIndex === null) {
        targetIndex = getFirstContentIndex(focusable);
        setFocusedIndex(targetIndex);
        lastFocusedIndexRef.current = targetIndex;
        return;
      }

      // Sync index if the DOM-focused element shifted position
      if (targetIndex === lastFocusedIndexRef.current) {
        const activeEl =
          (document.activeElement as HTMLElement) ||
          (document.querySelector('.focused') as HTMLElement);
        if (
          activeEl &&
          (activeEl.getAttribute('data-focusable') === 'true' ||
            activeEl.classList.contains('focused'))
        ) {
          const activeIdx = focusable.indexOf(activeEl);
          if (activeIdx !== -1 && activeIdx !== targetIndex) {
            setFocusedIndex(activeIdx);
            lastFocusedIndexRef.current = activeIdx;
            return;
          }
        }
      }

      if (targetIndex >= focusable.length) {
        targetIndex = focusable.length - 1;
        setFocusedIndex(targetIndex);
      }

      const newEl = focusable[targetIndex];
      const oldEl = lastFocusedElRef.current;

      // ── Perf Fix #4: only update the 2 affected elements, not all N ──
      if (oldEl && oldEl !== newEl) {
        oldEl.classList.remove('focused');
      }
      if (newEl) {
        newEl.classList.add('focused');

        if (shouldScroll.current) {
          if (newEl.closest('header')) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            newEl.scrollIntoView({
              behavior: 'smooth',
              block: 'nearest',
              inline: 'center',
            });
          }
          newEl.focus();
          shouldScroll.current = false;
        } else {
          newEl.focus({ preventScroll: true });
        }
      }

      lastFocusedElRef.current = newEl || null;
      lastFocusedIndexRef.current = targetIndex;
    }, 80); // ── Perf Fix #6: 50ms → 80ms to avoid overlapping timer cascade

    return () => clearTimeout(timer);
  }, [
    focusedIndex,
    items,
    streamUrl,
    isTizen,
    isSearchActive,
    getFirstContentIndex,
    setFocusedIndex,
    rebuildFocusableCache,
  ]);

  // Restore focus if the document body or some non-focusable element gets focused
  useEffect(() => {
    const handleFocus = () => {
      if (streamUrlRef.current) return;
      const activeEl = document.activeElement;
      if (!activeEl || activeEl === document.body) {
        const focusable = focusableCacheRef.current;
        const targetIndex = focusedIndexRef.current ?? 0;
        if (focusable[targetIndex]) {
          focusable[targetIndex].focus({ preventScroll: true });
        }
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('focusin', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('focusin', handleFocus);
    };
  }, []);

  return {
    isSearchActive,
    setIsSearchActive,
    isSearchTyping,
    setIsSearchTyping,
    searchTerm,
    setSearchTerm,
  };
}
