import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Search, Subtitles, X } from 'lucide-react';
import { toast } from 'react-toastify';

export interface OnlineSubtitleResult {
  id: string;
  name: string;
  releaseName: string;
  language: string;
  author?: string;
  comment?: string;
  hearingImpaired?: boolean;
  season?: number;
  episode?: number;
  vttUrl: string;
}

interface OnlineSubtitleModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTitle: string;
  contentType: 'movie' | 'series' | 'tv';
  defaultSeason?: number | string;
  defaultEpisode?: number | string;
  onSelectSubtitle: (sub: {
    id: string;
    label: string;
    src: string;
    srclang: string;
  }) => void;
}

const LANGUAGES = [
  { code: 'EN', label: 'English' },
  { code: 'TA', label: 'Tamil' },
  { code: 'HI', label: 'Hindi' },
  { code: 'TE', label: 'Telugu' },
  { code: 'ML', label: 'Malayalam' },
  { code: 'KN', label: 'Kannada' },
  { code: 'ES', label: 'Spanish' },
  { code: 'FR', label: 'French' },
  { code: 'ALL', label: 'All Languages' },
];

export const OnlineSubtitleModal: React.FC<OnlineSubtitleModalProps> = ({
  isOpen,
  onClose,
  defaultTitle,
  contentType,
  defaultSeason,
  defaultEpisode,
  onSelectSubtitle,
}) => {
  const [query, setQuery] = useState(defaultTitle);
  const [language, setLanguage] = useState('EN');
  const [season, setSeason] = useState(defaultSeason ? String(defaultSeason) : '');
  const [episode, setEpisode] = useState(defaultEpisode ? String(defaultEpisode) : '');
  const [results, setResults] = useState<OnlineSubtitleResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery(defaultTitle);
      setSeason(defaultSeason ? String(defaultSeason) : '');
      setEpisode(defaultEpisode ? String(defaultEpisode) : '');
    }
  }, [isOpen, defaultTitle, defaultSeason, defaultEpisode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleSearch = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      const trimmed = query.trim();
      if (!trimmed) return;

      setIsLoading(true);
      setErrorMsg(null);
      setHasSearched(true);

      try {
        const params = new URLSearchParams({
          title: trimmed,
          language,
          type: contentType === 'series' ? 'series' : 'movie',
        });
        if (season.trim()) params.set('season', season.trim());
        if (episode.trim()) params.set('episode', episode.trim());

        const token = localStorage.getItem('auth_token');
        const resp = await fetch(`/api/v2/subtitles/search?${params.toString()}`, {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          credentials: 'include',
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          throw new Error(data?.error || `Search failed (${resp.status})`);
        }
        setResults(Array.isArray(data.results) ? data.results : []);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Failed to search subtitles.';
        setErrorMsg(message);
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    },
    [query, language, contentType, season, episode]
  );

  // Auto-run search when modal opens with a valid title
  useEffect(() => {
    if (isOpen && defaultTitle.trim()) {
      handleSearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search Online Subtitles"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-2xl border border-white/10 bg-zinc-900 p-5 text-white shadow-2xl shadow-black/90"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Subtitles className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-bold">Search Online Subtitles (SubDL)</h2>
          </div>
          <button
            type="button"
            aria-label="Close subtitle search"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSearch} className="mt-4 space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Movie or series title..."
              className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isLoading || !query.trim()}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              <span>Search</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Subtitle language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>

            {contentType === 'series' && (
              <>
                <input
                  type="number"
                  min={1}
                  aria-label="Season number"
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  placeholder="Season"
                  className="w-24 rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="number"
                  min={1}
                  aria-label="Episode number"
                  value={episode}
                  onChange={(e) => setEpisode(e.target.value)}
                  placeholder="Episode"
                  className="w-24 rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
              </>
            )}
          </div>
        </form>

        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {errorMsg && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          {isLoading && (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
              <span>Searching SubDL...</span>
            </div>
          )}

          {!isLoading && !errorMsg && hasSearched && results.length === 0 && (
            <p className="py-8 text-center text-sm text-zinc-400">
              No subtitles found. Try adjusting the title or language.
            </p>
          )}

          {!isLoading && results.length > 0 && (
            <div className="space-y-2">
              {results.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    const label = `[SubDL ${sub.language}] ${sub.releaseName || sub.name}`.slice(0, 60);
                    onSelectSubtitle({
                      id: sub.id,
                      label,
                      src: sub.vttUrl,
                      srclang: sub.language.toLowerCase().slice(0, 2) || 'en',
                    });
                    toast.success(`Loaded subtitle: ${sub.language}`);
                    onClose();
                  }}
                  className="flex w-full items-start justify-between gap-3 rounded-xl border border-white/10 bg-zinc-800/80 px-3.5 py-2.5 text-left transition-colors hover:border-emerald-500/50 hover:bg-zinc-800"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {sub.releaseName || sub.name}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {sub.language}
                      {sub.hearingImpaired ? ' • HI' : ''}
                      {sub.author ? ` • by ${sub.author}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                    Use
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
