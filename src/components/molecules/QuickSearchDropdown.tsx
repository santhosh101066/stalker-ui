import React from 'react';
import { Film, Tv, Radio, Star, Loader2, Search } from 'lucide-react';
import { URL_PATHS } from '@/services/api';

function resolveThumbUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/api/')) {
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
  onSelect: (item: QuickSearchItem) => void;
  onSearchAll: () => void;
}

const MEDIA_BADGE_STYLES: Record<
  QuickSearchItem['mediaType'],
  { label: string; className: string }
> = {
  movie: {
    label: 'Movie',
    className: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
  },
  series: {
    label: 'Series',
    className: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  },
  tv: {
    label: 'Live TV',
    className: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  },
};

export const QuickSearchDropdown: React.FC<QuickSearchDropdownProps> = ({
  query,
  items,
  loading,
  activeIndex,
  onSelect,
  onSearchAll,
}) => {
  const trimmed = query.trim();
  if (trimmed.length < 2) return null;

  return (
    <div
      className="absolute right-0 top-full z-50 mt-2 w-[92vw] max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#0b1120]/95 shadow-2xl shadow-black/70 backdrop-blur-xl sm:w-[26rem]"
      role="listbox"
      aria-label="Quick search results"
    >
      {loading && items.length === 0 ? (
        <div className="flex items-center justify-center gap-2 px-4 py-6 text-xs text-gray-400">
          <Loader2 className="h-4 w-4 animate-spin text-stalker-light" />
          <span>Searching catalog...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="px-4 py-5 text-center text-xs text-gray-400">
          No instant matches for <span className="font-semibold text-gray-200">&ldquo;{trimmed}&rdquo;</span>
        </div>
      ) : (
        <div className="max-h-[65vh] divide-y divide-white/5 overflow-y-auto">
          {items.map((item, idx) => {
            const mediaBadge = MEDIA_BADGE_STYLES[item.mediaType];
            const thumb = resolveThumbUrl(item.poster || item.logo);
            const isHighlighted = idx === activeIndex;
            const isCam = item.quality === 'CAM';

            return (
              <button
                key={`${item.mediaType}-${item.id}-${item.categoryId}-${idx}`}
                type="button"
                role="option"
                aria-selected={isHighlighted}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(item);
                }}
                className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors ${
                  isHighlighted
                    ? 'bg-stalker-light/15'
                    : 'hover:bg-white/5'
                }`}
              >
                {/* Thumbnail */}
                <div className="relative h-12 w-9 flex-shrink-0 overflow-hidden rounded-lg border border-white/10 bg-gray-900">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={item.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : null}
                  <div className="flex h-full w-full items-center justify-center text-gray-500">
                    {item.mediaType === 'tv' ? (
                      <Radio className="h-4 w-4" />
                    ) : item.mediaType === 'series' ? (
                      <Tv className="h-4 w-4" />
                    ) : (
                      <Film className="h-4 w-4" />
                    )}
                  </div>
                </div>

                {/* Details */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium text-gray-100">
                      {item.title}
                    </p>
                    {item.rating && (
                      <span className="flex flex-shrink-0 items-center gap-0.5 text-[11px] font-medium text-amber-300">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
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
                            ? 'border-rose-500/30 bg-rose-500/20 text-rose-300'
                            : 'border-amber-500/30 bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {item.quality}
                      </span>
                    )}

                    {item.year && (
                      <span className="text-[10px] font-medium text-gray-400">
                        {item.year}
                      </span>
                    )}

                    {item.categoryName && (
                      <span className="max-w-[180px] truncate rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-gray-300">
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

      {/* Footer action */}
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          onSearchAll();
        }}
        className="flex w-full items-center justify-between border-t border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-stalker-light transition-colors hover:bg-white/10"
      >
        <span className="flex items-center gap-1.5 truncate">
          <Search className="h-3.5 w-3.5 flex-shrink-0" />
          <span className="truncate">See all results for &ldquo;{trimmed}&rdquo;</span>
        </span>
        <span className="ml-2 flex-shrink-0 text-[10px] text-gray-400">Enter ↵</span>
      </button>
    </div>
  );
};
