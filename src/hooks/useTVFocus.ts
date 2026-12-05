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

type SpatialDir = 'left' | 'right' | 'up' | 'down';

function findSpatialNextIndex(
  focusable: HTMLElement[],
  currentIndex: number,
  dir: SpatialDir
): number | null {
  const currentEl = focusable[currentIndex];
  if (!currentEl) return null;

  const curRect = currentEl.getBoundingClientRect();
  if (curRect.width === 0 && curRect.height === 0) {
    return null;
  }

  const curCx = curRect.left + curRect.width / 2;
  const curCy = curRect.top + curRect.height / 2;
  const rowTolerance = Math.max(12, Math.min(curRect.height, 48) * 0.55);

  if (dir === 'left' || dir === 'right') {
    let bestIdx: number | null = null;
    let bestDx = Infinity;

    for (let i = 0; i < focusable.length; i++) {
      if (i === currentIndex) continue;
      const r = focusable[i].getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;

      const cy = r.top + r.height / 2;
      if (Math.abs(cy - curCy) > rowTolerance) continue;

      const cx = r.left + r.width / 2;
      const dx = dir === 'right' ? cx - curCx : curCx - cx;
      if (dx > 2 && dx < bestDx) {
        bestDx = dx;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  // Up or Down: find nearest row in direction, then closest horizontally
  const candidates: { index: number; dy: number; dx: number }[] = [];
  for (let i = 0; i < focusable.length; i++) {
    if (i === currentIndex) continue;
    const r = focusable[i].getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;

    const cy = r.top + r.height / 2;
    const dy = dir === 'down' ? cy - curCy : curCy - cy;
    if (dy > rowTolerance * 0.5) {
      const cx = r.left + r.width / 2;
      candidates.push({ index: i, dy, dx: Math.abs(cx - curCx) });
    }
  }

  if (candidates.length === 0) return null;

  const minDy = Math.min(...candidates.map((c) => c.dy));
  const nearestRowCandidates = candidates.filter(
    (c) => c.dy <= minDy + rowTolerance
  );
  nearestRowCandidates.sort((a, b) => a.dx - b.dx || a.dy - b.dy);
  return nearestRowCandidates[0].index;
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
        case 37: {
          e.preventDefault();
          const nextLeft = findSpatialNextIndex(focusable, currentIndex, 'left');
          if (nextLeft !== null) {
            setFocusedIndexRef.current(nextLeft);
          }
          break;
        }

        case 39: {
          e.preventDefault();
          const nextRight = findSpatialNextIndex(focusable, currentIndex, 'right');
          if (nextRight !== null) {
            setFocusedIndexRef.current(nextRight);
            checkAndFetchNextPage(nextRight, focusable.length);
          }
          break;
        }

        case 38: {
          e.preventDefault();
          const nextUp = findSpatialNextIndex(focusable, currentIndex, 'up');
          if (nextUp !== null) {
            setFocusedIndexRef.current(nextUp);
          }
          break;
        }

        case 40: {
          e.preventDefault();
          const currentEl = focusable[currentIndex];
          const isModalOpen =
            !!document.querySelector('.detail-modal-container') ||
            !!document.querySelector('[role="dialog"]') ||
            !!document.querySelector('.categories-modal-container');
          const nextDown = findSpatialNextIndex(focusable, currentIndex, 'down');
          if (nextDown !== null) {
            setFocusedIndexRef.current(nextDown);
            checkAndFetchNextPage(nextDown, focusable.length);
          } else if (!isModalOpen && currentEl?.closest('.grid, .channel-list')) {
            handlePageChangeRef.current(1);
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
    }, 20);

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
