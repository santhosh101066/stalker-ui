import React, { useEffect, useRef } from 'react';
import { Film, Tv, Radio, Star, Loader2, Search } from 'lucide-react';
import { URL_PATHS } from '@/services/api';

function resolveThumbUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/api/')
  ) {
    return trimmed;
  }
  const baseUrl = URL_PATHS.HOST === '/' ? '' : URL_PATHS.HOST;
  return `${baseUrl}/api/images${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export interface QuickSearchItem {
  id: string;
  title: string;
  year: string | null;
  mediaType: 'movie' | 'series' | 'tv';
  categoryId: string;
  categoryName: string;
  quality: string | null;
  poster: string | null;
  logo: string | null;
  rating: string | null;
  rawData: Record<string, unknown>;
}

interface QuickSearchDropdownProps {
  query: string;
  items: QuickSearchItem[];
  loading: boolean;
  activeIndex: number;
  listboxId?: string;
  onSelect: (item: QuickSearchItem) => void;
  onSearchAll: () => void;
  scopeLabel?: string;
}

const MEDIA_BADGE_STYLES: Record<
  QuickSearchItem['mediaType'],
  { label: string; className: string }
> = {
  movie: {
    label: 'Movie',
    className: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
  },
  series: {
    label: 'Series',
    className: 'bg-purple-500/20 text-purple-200 border-purple-400/40',
  },
  tv: {
    label: 'Live TV',
    className: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  },
};

export const QuickSearchDropdown: React.FC<QuickSearchDropdownProps> =
  React.memo(
    ({
      query,
      items,
      loading,
      activeIndex,
      listboxId = 'quick-search-listbox',
      onSelect,
      onSearchAll,
      scopeLabel,
    }) => {
      const activeOptionRef = useRef<HTMLButtonElement | null>(null);
      const trimmed = query.trim();

      useEffect(() => {
        if (activeIndex >= 0 && activeOptionRef.current) {
          activeOptionRef.current.scrollIntoView({ block: 'nearest' });
        }
      }, [activeIndex]);

      if (trimmed.length < 2) return null;

      const statusAnnouncement = loading
        ? `Searching ${scopeLabel || 'catalog'} for ${trimmed}`
        : items.length === 0
          ? `No instant matches for ${trimmed}`
          : `${items.length} ${scopeLabel ? `${scopeLabel} ` : ''}result${items.length === 1 ? '' : 's'} available. Use up and down arrow keys to navigate and Enter to select.`;

      return (
        <div
          className="absolute right-0 top-full z-50 mt-2 w-[92vw] max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#0b1120] shadow-2xl shadow-black/80 sm:w-[27rem]"
          data-quick-search-panel="true"
        >
          {/* Screen reader live status */}
          <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {statusAnnouncement}
          </div>

          <div
            id={listboxId}
            role="listbox"
            aria-label={
              scopeLabel
                ? `${scopeLabel} quick search results`
                : 'Quick search results'
            }
          >
            {loading && items.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-4 py-6 text-xs text-gray-300">
                <Loader2
                  className="h-4 w-4 animate-spin text-stalker-light"
                  aria-hidden="true"
                />
                <span>
                  Searching {scopeLabel ? `${scopeLabel} ` : 'catalog'}...
                </span>
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-5 text-center text-xs text-gray-300">
                No instant matches for{' '}
                <span className="font-semibold text-white">
                  &ldquo;{trimmed}&rdquo;
                </span>
              </div>
            ) : (
              <div className="max-h-[60vh] divide-y divide-white/5 overflow-y-auto overscroll-contain">
                {items.map((item, idx) => {
                  const mediaBadge = MEDIA_BADGE_STYLES[item.mediaType];
                  const thumb = resolveThumbUrl(item.poster || item.logo);
                  const isHighlighted = idx === activeIndex;
                  const isCam = item.quality === 'CAM';
                  const optionId = `${listboxId}-option-${idx}`;

                  return (
                    <button
                      key={`${item.mediaType}-${item.id}-${item.categoryId}-${idx}`}
                      ref={isHighlighted ? activeOptionRef : null}
                      id={optionId}
                      type="button"
                      role="option"
                      tabIndex={-1}
                      aria-selected={isHighlighted}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        onSelect(item);
                      }}
                      className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors focus:outline-none ${
                        isHighlighted
                          ? 'bg-stalker-light/20 ring-1 ring-inset ring-stalker-light/60'
                          : 'hover:bg-white/10'
                      }`}
                    >
                      {/* Decorative Thumbnail (title text is rendered right beside it) */}
                      <div
                        className="relative h-12 w-9 flex-shrink-0 overflow-hidden rounded-lg border border-white/10 bg-gray-900"
                        aria-hidden="true"
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt=""
                            className="h-full w-full object-cover"
                            loading="lazy"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display =
                                'none';
                            }}
                          />
                        ) : null}
                        <div className="flex h-full w-full items-center justify-center text-gray-400">
                          {item.mediaType === 'tv' ? (
                            <Radio className="h-4 w-4" aria-hidden="true" />
                          ) : item.mediaType === 'series' ? (
                            <Tv className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Film className="h-4 w-4" aria-hidden="true" />
                          )}
                        </div>
                      </div>

                      {/* Details */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-medium text-white">
                            {item.title}
                          </p>
                          {item.rating && (
                            <span
                              className="flex flex-shrink-0 items-center gap-0.5 text-[11px] font-medium text-amber-300"
                              aria-label={`Rating ${item.rating}`}
                            >
                              <Star
                                className="h-3 w-3 fill-amber-400 text-amber-400"
                                aria-hidden="true"
                              />
                              {item.rating}
                            </span>
                          )}
                        </div>

                        {/* Badges */}
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${mediaBadge.className}`}
                          >
                            {mediaBadge.label}
                          </span>

                          {item.quality && (
                            <span
                              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                                isCam
                                  ? 'border-rose-400/40 bg-rose-500/20 text-rose-200'
                                  : 'border-amber-400/40 bg-amber-500/20 text-amber-200'
                              }`}
                            >
                              {item.quality}
                            </span>
                          )}

                          {item.year && (
                            <span className="text-[10px] font-medium text-gray-300">
                              {item.year}
                            </span>
                          )}

                          {item.categoryName && (
                            <span className="max-w-[180px] truncate rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] text-gray-200">
                              {item.categoryName}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer action + keyboard legend */}
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onSearchAll();
            }}
            className="flex w-full items-center justify-between border-t border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-stalker-light transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stalker-light"
          >
            <span className="flex items-center gap-1.5 truncate">
              <Search className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
              <span className="truncate">
                See all {scopeLabel ? `${scopeLabel} ` : ''}results for &ldquo;
                {trimmed}&rdquo;
              </span>
            </span>
            <span
              className="ml-2 hidden flex-shrink-0 items-center gap-1 text-[10px] text-gray-300 sm:inline-flex"
              aria-hidden="true"
            >
              <kbd className="rounded border border-white/15 bg-white/5 px-1 py-0.5 font-sans">
                ↑↓
              </kbd>
              <kbd className="rounded border border-white/15 bg-white/5 px-1 py-0.5 font-sans">
                ↵
              </kbd>
              <kbd className="rounded border border-white/15 bg-white/5 px-1 py-0.5 font-sans">
                Esc
              </kbd>
            </span>
          </button>
        </div>
      );
    }
  );

QuickSearchDropdown.displayName = 'QuickSearchDropdown';
