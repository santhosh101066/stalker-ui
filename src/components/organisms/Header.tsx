import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowDownAZ,
  SortDesc,
  SortAsc,
  LogOut,
  Shield,
  Trash2,
  QrCode,
  Sparkles,
  MessageSquarePlus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '@/context/useSocket';
import { WhatsNewModal } from '@/components/molecules/WhatsNewModal';
import { shouldShowWhatsNew } from '@/utils/whatsNew';
import { FeedbackModal } from '@/components/molecules/FeedbackModal';
import { NotificationBell } from '@/components/molecules/NotificationBell';
import {
  QuickSearchDropdown,
  type QuickSearchItem,
} from '@/components/molecules/QuickSearchDropdown';
import { api } from '@/services/api';

export interface HeaderProps {
  currentTitle: string;
  isTizen: boolean;
  contentType: 'movie' | 'series' | 'tv';
  handleContentTypeChange: (
    type: 'movie' | 'series' | 'tv',
    options?: { skipAutoPlay?: boolean }
  ) => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  handleSearch: (e?: React.FormEvent<HTMLFormElement>) => void;
  isSearchActive: boolean;
  setIsSearchActive: (active: boolean) => void;
  isSearchTyping: boolean;
  setIsSearchTyping: (typing: boolean) => void;
  sort: string | null | undefined;
  cycleSort: () => void;
  handleClearWatched: () => void;
  streamUrl: string | null;
  historyLength: number;
  handleBack: () => void;
  onLiveRefresh?: () => void;
  onQuickSelect?: (item: QuickSearchItem) => void;
  isLoading?: boolean;
  showAdmin?: boolean; // legacy compatibility
  setShowAdmin?: (show: boolean) => void; // legacy compatibility
}

export const Header: React.FC<HeaderProps> = React.memo(
  ({
    currentTitle,
    isTizen,
    contentType,
    handleContentTypeChange,
    searchTerm,
    setSearchTerm,
    handleSearch,
    isSearchActive,
    setIsSearchActive,
    isSearchTyping,
    setIsSearchTyping,
    sort,
    cycleSort,
    handleClearWatched,
    streamUrl,
    historyLength,
    handleBack,
    onLiveRefresh,
    onQuickSelect,
    isLoading = false,
  }) => {
    const { user, logout } = useAuth();
    const { activeUserCount } = useSocket();
    const navigate = useNavigate();
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);
    const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

    // Quick-search dropdown state (220ms debounced + AbortController)
    const searchContainerRef = useRef<HTMLFormElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [quickResults, setQuickResults] = useState<QuickSearchItem[]>([]);
    const [quickLoading, setQuickLoading] = useState(false);
    const [quickOpen, setQuickOpen] = useState(false);
    const [quickActiveIndex, setQuickActiveIndex] = useState(-1);

    const scopeLabel =
      contentType === 'movie'
        ? 'VOD'
        : contentType === 'series'
          ? 'Series'
          : 'TV';
    const searchPlaceholder =
      contentType === 'movie'
        ? 'Search movies...'
        : contentType === 'series'
          ? 'Search series...'
          : 'Search TV channels...';
    const sortLabel =
      sort === 'alphabetic' ? 'A-Z' : sort === 'oldest' ? 'Oldest' : 'Latest';
    const listboxId = 'quick-search-listbox';
    const activeOptionId =
      quickOpen && quickActiveIndex >= 0 && quickResults[quickActiveIndex]
        ? `${listboxId}-option-${quickActiveIndex}`
        : undefined;

    // Global '/' shortcut to jump straight into search
    useEffect(() => {
      const handleGlobalKeyDown = (e: KeyboardEvent) => {
        if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          target?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        if (isTizen) setIsSearchActive(true);
        else setIsSearchTyping(true);
        searchInputRef.current?.focus();
        if (searchTerm.trim().length >= 2) setQuickOpen(true);
      };
      window.addEventListener('keydown', handleGlobalKeyDown);
      return () => {
        window.removeEventListener('keydown', handleGlobalKeyDown);
        if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
      };
    }, [isTizen, searchTerm, setIsSearchActive, setIsSearchTyping]);

    useEffect(() => {
      const trimmed = searchTerm.trim();
      if (trimmed.length < 2) {
        setQuickResults([]);
        setQuickLoading(false);
        setQuickActiveIndex(-1);
        return;
      }

      const controller = new AbortController();
      setQuickLoading(true);

      const timer = setTimeout(async () => {
        try {
          const res = await api.get<{
            success: boolean;
            items: QuickSearchItem[];
          }>('/v2/search/quick', {
            params: { q: trimmed, limit: 12, mediaType: contentType },
            signal: controller.signal,
          });
          if (!controller.signal.aborted) {
            setQuickResults(Array.isArray(res.data?.items) ? res.data.items : []);
            setQuickActiveIndex(-1);
          }
        } catch (err: unknown) {
          const isAbort = err instanceof Error && err.name === 'AbortError';
          if (!isAbort && !controller.signal.aborted) {
            setQuickResults([]);
          }
        } finally {
          if (!controller.signal.aborted) {
            setQuickLoading(false);
          }
        }
      }, 220);

      return () => {
        clearTimeout(timer);
        controller.abort();
      };
    }, [searchTerm, contentType]);

    useEffect(() => {
      if (shouldShowWhatsNew()) {
        const timer = setTimeout(() => {
          setIsWhatsNewOpen(true);
        }, 1200);
        return () => clearTimeout(timer);
      }
    }, []);

    useEffect(() => {
      const handleOutsideClick = (e: MouseEvent) => {
        if (
          dropdownRef.current &&
          !dropdownRef.current.contains(e.target as Node)
        ) {
          setDropdownOpen(false);
        }
        if (
          searchContainerRef.current &&
          !searchContainerRef.current.contains(e.target as Node)
        ) {
          setQuickOpen(false);
        }
      };
      document.addEventListener('mousedown', handleOutsideClick);
      return () =>
        document.removeEventListener('mousedown', handleOutsideClick);
    }, []);

    return (
      <>
        <header className="animate-in fade-in sticky top-0 z-50 mb-2 border-b border-stalker-light/20 bg-[#0f1f3d]/90 px-3 py-2 shadow-lg shadow-black/40 backdrop-blur-xl duration-300 sm:top-3 sm:mb-4 sm:rounded-xl sm:bg-[#0f1f3d]/80 sm:px-4 sm:py-2.5">
        <div className="flex w-full flex-col items-center justify-between gap-2.5 sm:flex-row sm:gap-3">
          {/* Left Block: Navigation Back, Logo, Title */}
          <div className="flex w-full min-w-0 items-center justify-between sm:w-auto sm:flex-1">
            <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
              {(historyLength > 0 || streamUrl) && !streamUrl && (
                <button
                  onClick={handleBack}
                  className="mr-1 shrink-0 text-white transition-colors hover:text-blue-400 sm:mr-1.5"
                  data-focusable="true"
                  tabIndex={-1}
                  aria-label="Back"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5 sm:h-5.5 sm:w-5.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10 19l-7-7m0 0l7-7m-7 7h18"
                    />
                  </svg>
                </button>
              )}
              {/* Compact App Icon for Mobile (< 640px) */}
              <img
                src="pwa-192x192.png"
                className="h-7 w-7 shrink-0 cursor-pointer rounded-lg object-contain transition-transform duration-200 active:scale-95 sm:hidden"
                alt="Stalker Logo"
                onClick={() => navigate('/')}
              />
              {/* Full Stalker Brand Logo (>= 640px) */}
              <img
                src="stalker-logo.svg"
                className="hidden shrink-0 cursor-pointer object-contain transition-opacity duration-200 hover:opacity-90 sm:block sm:w-28 md:w-32 lg:w-36"
                alt="Stalker Logo"
                onClick={() => navigate('/')}
              />
              <div
                className="pointer-events-none hidden h-5 w-px shrink-0 select-none bg-slate-700 md:block"
                aria-hidden="true"
              />
              <h1
                className="hidden select-none truncate bg-gradient-to-r from-white via-indigo-100 to-indigo-200 bg-clip-text text-xs font-extrabold uppercase tracking-wider text-transparent drop-shadow-sm md:block md:min-w-[80px] md:text-base lg:text-lg"
                title={currentTitle}
              >
                {currentTitle}
              </h1>
            </div>
          </div>

          {/* Right Block: Content Controls & Actions */}
          {!streamUrl && (
            <div className="flex w-full flex-wrap items-center justify-center gap-1.5 sm:w-auto sm:justify-end sm:gap-2">
              {/* Content Type Toggles */}
              <div
                role="group"
                aria-label="Content category"
                className="flex w-full justify-between space-x-0.5 rounded-full border border-white/10 bg-[#0b1120]/70 p-0.5 backdrop-blur-md transition-all duration-300 sm:w-auto sm:space-x-1 sm:p-1"
              >
                <button
                  type="button"
                  aria-pressed={contentType === 'movie'}
                  onClick={() => handleContentTypeChange('movie')}
                  className={`flex flex-1 items-center justify-center rounded-full px-2 py-1 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stalker-light active:scale-95 sm:flex-none sm:px-3 sm:py-1 sm:text-xs md:px-3.5 md:py-1.5 md:text-sm ${
                    contentType === 'movie'
                      ? 'bg-gradient-to-r from-stalker-light to-stalker-dark text-white shadow-lg shadow-stalker-dark/50'
                      : 'text-gray-300 hover:bg-white/10 hover:text-white'
                  }`}
                  data-focusable="true"
                  title="Movies"
                >
                  <span className="mr-1 sm:hidden" aria-hidden="true">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z"
                      />
                    </svg>
                  </span>
                  <span>Movies</span>
                </button>
                <button
                  type="button"
                  aria-pressed={contentType === 'series'}
                  onClick={() => handleContentTypeChange('series')}
                  className={`flex flex-1 items-center justify-center rounded-full px-2 py-1 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stalker-light active:scale-95 sm:flex-none sm:px-3 sm:py-1 sm:text-xs md:px-3.5 md:py-1.5 md:text-sm ${
                    contentType === 'series'
                      ? 'bg-gradient-to-r from-stalker-light to-stalker-dark text-white shadow-lg shadow-stalker-dark/50'
                      : 'text-gray-300 hover:bg-white/10 hover:text-white'
                  }`}
                  data-focusable="true"
                  title="Series"
                >
                  <span className="mr-1 sm:hidden" aria-hidden="true">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                      />
                    </svg>
                  </span>
                  <span>Series</span>
                </button>
                <button
                  type="button"
                  aria-pressed={contentType === 'tv'}
                  onClick={() => handleContentTypeChange('tv')}
                  className={`flex flex-1 items-center justify-center rounded-full px-2 py-1 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stalker-light active:scale-95 sm:flex-none sm:px-3 sm:py-1 sm:text-xs md:px-3.5 md:py-1.5 md:text-sm ${
                    contentType === 'tv'
                      ? 'bg-gradient-to-r from-stalker-light to-stalker-dark text-white shadow-lg shadow-stalker-dark/50'
                      : 'text-gray-300 hover:bg-white/10 hover:text-white'
                  }`}
                  data-focusable="true"
                  title="TV"
                >
                  <span className="mr-1 sm:hidden" aria-hidden="true">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                      />
                    </svg>
                  </span>
                  <span>TV</span>
                </button>
              </div>

              {/* Action Controls Container */}
              <div className="flex w-full items-center justify-end gap-1.5 sm:w-auto sm:gap-2">
                {/* Accessible Search Combobox Form */}
                <form
                  ref={searchContainerRef}
                  role="search"
                  aria-label={`Search ${scopeLabel}`}
                  onSubmit={(e) => {
                    setQuickOpen(false);
                    setQuickActiveIndex(-1);
                    handleSearch(e);
                  }}
                  className="relative flex-grow sm:flex-grow-0"
                >
                  <div className="relative flex w-full items-center">
                    <Search
                      className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-gray-400"
                      aria-hidden="true"
                    />
                    <input
                      ref={searchInputRef}
                      type="search"
                      name="search"
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={quickOpen && searchTerm.trim().length >= 2}
                      aria-controls={listboxId}
                      aria-activedescendant={activeOptionId}
                      aria-label={searchPlaceholder}
                      autoComplete="off"
                      spellCheck={false}
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setQuickActiveIndex(-1);
                        setQuickOpen(true);
                      }}
                      onFocus={() => {
                        if (blurTimerRef.current) {
                          clearTimeout(blurTimerRef.current);
                          blurTimerRef.current = null;
                        }
                        if (!isTizen) setIsSearchTyping(true);
                        if (searchTerm.trim().length >= 2) setQuickOpen(true);
                      }}
                      placeholder={searchPlaceholder}
                      className="w-full rounded-full border border-white/15 bg-[#0b1120]/80 py-1.5 pl-9 pr-14 text-xs text-gray-100 placeholder-gray-400 shadow-sm transition-all duration-200 focus:border-stalker-light/70 focus:bg-[#0b1120] focus:outline-none focus-visible:ring-2 focus-visible:ring-stalker-light focus-visible:ring-offset-1 focus-visible:ring-offset-[#0b1120] sm:w-44 sm:text-sm md:w-52 lg:w-64 lg:focus:w-80 [&::-webkit-search-cancel-button]:hidden"
                      data-focusable="true"
                      readOnly={isTizen ? !isSearchActive : !isSearchTyping}
                      onClick={() => {
                        if (isTizen) setIsSearchActive(true);
                        if (!isTizen) setIsSearchTyping(true);
                        if (searchTerm.trim().length >= 2) setQuickOpen(true);
                      }}
                      onBlur={() => {
                        if (isTizen) setIsSearchActive(false);
                        setIsSearchTyping(false);
                        if (blurTimerRef.current) {
                          clearTimeout(blurTimerRef.current);
                        }
                        blurTimerRef.current = setTimeout(() => {
                          setQuickOpen(false);
                          setQuickActiveIndex(-1);
                        }, 150);
                      }}
                      onKeyDown={(e) => {
                        const hasDropdown =
                          quickOpen && quickResults.length > 0;
                        if (e.key === 'ArrowDown' && hasDropdown) {
                          e.preventDefault();
                          setQuickActiveIndex((prev) =>
                            prev < quickResults.length - 1 ? prev + 1 : 0
                          );
                          return;
                        }
                        if (e.key === 'ArrowUp' && hasDropdown) {
                          e.preventDefault();
                          setQuickActiveIndex((prev) =>
                            prev > 0 ? prev - 1 : quickResults.length - 1
                          );
                          return;
                        }
                        if (e.key === 'Home' && hasDropdown) {
                          e.preventDefault();
                          setQuickActiveIndex(0);
                          return;
                        }
                        if (e.key === 'End' && hasDropdown) {
                          e.preventDefault();
                          setQuickActiveIndex(quickResults.length - 1);
                          return;
                        }
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          if (quickOpen) {
                            setQuickOpen(false);
                            setQuickActiveIndex(-1);
                          } else if (searchTerm.length > 0) {
                            setSearchTerm('');
                            setQuickResults([]);
                          } else {
                            (e.target as HTMLInputElement).blur();
                          }
                          return;
                        }
                        if (
                          e.key === 'Enter' &&
                          hasDropdown &&
                          quickActiveIndex >= 0
                        ) {
                          e.preventDefault();
                          const chosen = quickResults[quickActiveIndex];
                          if (chosen && onQuickSelect) {
                            setQuickOpen(false);
                            setQuickActiveIndex(-1);
                            onQuickSelect(chosen);
                            (e.target as HTMLInputElement).blur();
                          }
                          return;
                        }
                        if (isSearchTyping && e.key === 'Enter') {
                          setQuickOpen(false);
                          setQuickActiveIndex(-1);
                          handleSearch();
                          (e.target as HTMLInputElement).blur();
                        }
                      }}
                    />

                    {/* Right-side controls: shortcut hint OR clear button + submit */}
                    <div className="absolute inset-y-0 right-1 flex items-center gap-0.5">
                      {searchTerm.length > 0 ? (
                        <button
                          type="button"
                          aria-label="Clear search"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setSearchTerm('');
                            setQuickResults([]);
                            setQuickActiveIndex(-1);
                            setQuickOpen(false);
                            searchInputRef.current?.focus();
                          }}
                          className="flex h-6 w-6 items-center justify-center rounded-full text-gray-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stalker-light"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : (
                        <kbd
                          aria-hidden="true"
                          className="mr-0.5 hidden rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-sans text-[10px] font-medium leading-none text-gray-300 sm:inline-flex"
                        >
                          /
                        </kbd>
                      )}
                      <button
                        type="submit"
                        aria-label={`Submit ${scopeLabel} search`}
                        className="flex h-6 w-6 items-center justify-center rounded-full text-gray-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stalker-light"
                      >
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {quickOpen && (
                    <QuickSearchDropdown
                      query={searchTerm}
                      items={quickResults}
                      loading={quickLoading}
                      activeIndex={quickActiveIndex}
                      listboxId={listboxId}
                      scopeLabel={scopeLabel}
                      onSelect={(item) => {
                        setQuickOpen(false);
                        setQuickActiveIndex(-1);
                        if (onQuickSelect) {
                          onQuickSelect(item);
                        } else {
                          setSearchTerm(item.title);
                          handleSearch();
                        }
                      }}
                      onSearchAll={() => {
                        setQuickOpen(false);
                        setQuickActiveIndex(-1);
                        handleSearch();
                      }}
                    />
                  )}
                </form>

                {/* Sort Button */}
                <button
                  type="button"
                  onClick={cycleSort}
                  className="flex flex-shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#0b1120]/70 p-2 text-gray-200 shadow-sm backdrop-blur-md transition-all duration-200 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stalker-light active:scale-95"
                  data-focusable="true"
                  data-control="sort"
                  title={`Sort: ${sortLabel}`}
                  aria-label={`Sort: ${sortLabel}`}
                >
                  {(!sort || sort === 'latest') && (
                    <SortDesc
                      className="h-4 w-4 sm:h-4.5 sm:w-4.5"
                      strokeWidth={1.5}
                    />
                  )}
                  {sort === 'oldest' && (
                    <SortAsc
                      className="h-4 w-4 sm:h-4.5 sm:w-4.5"
                      strokeWidth={1.5}
                    />
                  )}
                  {sort === 'alphabetic' && (
                    <ArrowDownAZ
                      className="h-4 w-4 sm:h-4.5 sm:w-4.5"
                      strokeWidth={1.5}
                    />
                  )}
                </button>

                {/* Live Portal Refresh Button */}
                {contentType !== 'tv' && onLiveRefresh && (
                  <button
                    type="button"
                    onClick={onLiveRefresh}
                    disabled={isLoading}
                    className="flex flex-shrink-0 items-center justify-center gap-1 rounded-full border border-white/10 bg-[#0b1120]/60 px-2.5 py-2 text-xs font-semibold text-gray-300 shadow-sm transition-all duration-300 hover:bg-white/10 hover:text-white focus:outline-none focus:ring-1 focus:ring-stalker-light active:scale-95 disabled:opacity-50"
                    data-focusable="true"
                    data-control="live-refresh"
                    title="Fetch latest directly from live portal"
                    aria-label="Fetch from Live"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${isLoading ? 'animate-spin text-blue-400' : ''}`}
                    />
                    <span className="hidden md:inline">Live</span>
                  </button>
                )}

                {/* User Profile Dropdown */}
                {user && (
                  <div className="relative flex-shrink-0" ref={dropdownRef}>
                    <button
                      onClick={() => setDropdownOpen(!dropdownOpen)}
                      className="flex h-8 w-8 cursor-pointer select-none items-center justify-center overflow-hidden rounded-full bg-indigo-600 text-xs font-extrabold text-white shadow-md transition-all duration-300 hover:bg-indigo-500 focus:outline-none focus:ring-1 focus:ring-stalker-light sm:h-8.5 sm:w-8.5"
                      data-focusable="true"
                      data-control="profile"
                      tabIndex={-1}
                      title="User Profile"
                    >
                      {user.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.name}
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        user.name ? user.name[0].toUpperCase() : 'U'
                      )}
                    </button>

                    {dropdownOpen && (
                      <div className="animate-in fade-in slide-in-from-top-2 duration-250 absolute right-0 z-50 mt-3 w-56 rounded-2xl border border-slate-800 bg-[#0e1726] p-2 shadow-2xl shadow-black/90">
                        <div className="border-b border-slate-800 px-3 py-2.5 text-left">
                          <p className="truncate text-sm font-bold text-white">
                            {user.name}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-gray-400">
                            {user.email}
                          </p>
                          <span className="mt-2 inline-block rounded-full border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-400">
                            {user.role}
                          </span>
                        </div>
                        <div className="mt-2 space-y-1">
                          <button
                            onClick={() => {
                              setDropdownOpen(false);
                              setIsWhatsNewOpen(true);
                            }}
                            className="duration-250 flex w-full cursor-pointer items-center space-x-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-gray-300 transition-colors hover:bg-white/5 hover:text-white"
                            data-focusable="true"
                            tabIndex={-1}
                          >
                            <Sparkles className="h-4 w-4 text-sky-400" />
                            <span>What's New</span>
                          </button>
                          <button
                            onClick={() => {
                              setDropdownOpen(false);
                              setIsFeedbackOpen(true);
                            }}
                            className="duration-250 flex w-full cursor-pointer items-center space-x-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-gray-300 transition-colors hover:bg-white/5 hover:text-white"
                            data-focusable="true"
                            tabIndex={-1}
                          >
                            <MessageSquarePlus className="h-4 w-4 text-purple-400" />
                            <span>Feedback & Ideas</span>
                          </button>
                          {user.role === 'admin' && (
                            <button
                              onClick={() => {
                                setDropdownOpen(false);
                                navigate('/admin');
                              }}
                              className="duration-250 flex w-full cursor-pointer items-center space-x-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-gray-300 transition-colors hover:bg-white/5 hover:text-white"
                              data-focusable="true"
                              tabIndex={-1}
                            >
                              <Shield className="h-4 w-4 text-indigo-400" />
                              <span>Admin Panel</span>
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setDropdownOpen(false);
                              navigate('/verify?scan=true');
                            }}
                            className="duration-250 flex w-full cursor-pointer items-center space-x-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-gray-300 transition-colors hover:bg-white/5 hover:text-white"
                            data-focusable="true"
                            tabIndex={-1}
                          >
                            <QrCode className="h-4 w-4 text-indigo-400" />
                            <span>Link TV Device</span>
                          </button>
                          <button
                            onClick={() => {
                              setDropdownOpen(false);
                              handleClearWatched();
                            }}
                            className="duration-250 flex w-full cursor-pointer items-center space-x-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-gray-300 transition-colors hover:bg-white/5 hover:text-white"
                            data-focusable={!isTizen ? 'true' : 'false'}
                            tabIndex={-1}
                          >
                            <Trash2 className="h-4 w-4 text-gray-400" />
                            <span>Clear History</span>
                          </button>
                          <button
                            onClick={() => {
                              setDropdownOpen(false);
                              logout();
                            }}
                            className="duration-250 flex w-full cursor-pointer items-center space-x-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-red-400 transition-colors hover:bg-red-500/10"
                            data-focusable="true"
                            tabIndex={-1}
                          >
                            <LogOut className="h-4 w-4" />
                            <span>Log Out</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Notifications */}
                {user && <NotificationBell />}

                {/* Compact Device Count Badge */}
                <div
                  className="flex flex-shrink-0 select-none items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-400"
                  title={`${activeUserCount || 1} device${(activeUserCount || 1) !== 1 ? 's' : ''} online`}
                >
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                  </span>
                  <span>{activeUserCount || 1}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>
      <WhatsNewModal
        isOpen={isWhatsNewOpen}
        onClose={() => setIsWhatsNewOpen(false)}
      />
      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
      />
    </>
  );
});
