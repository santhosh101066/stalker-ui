import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getChannelGroups } from '@/services/services';
import type { ChannelGroup } from '@/types';
import { toast } from 'react-toastify';
import { Loader2, Search } from 'lucide-react';

const PREFERRED_LANGUAGES = [
  'Tamil',
  'Hindi',
  'Telugu',
  'Malayalam',
  'Kannada',
  'English',
];

interface TvGroupSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveSuccess?: () => void;
}

const TvGroupSelectorModal: React.FC<TvGroupSelectorModalProps> = ({
  isOpen,
  onClose,
  onSaveSuccess,
}) => {
  const { user, updatePreferences } = useAuth();
  const [allGroups, setAllGroups] = useState<ChannelGroup[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [preferredLanguage, setPreferredLanguage] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const loadAllGroups = async () => {
      setLoading(true);
      setSearchQuery('');
      const prefLang = String(user?.preferences?.preferredLanguage || '').trim();
      setPreferredLanguage(prefLang);
      try {
        const response = await getChannelGroups(true);
        // Exclude system groups and censored (adult) groups if adult is disabled
        const filtered = (response.data || []).filter(
          (g) =>
            g.id !== 'all' &&
            g.id !== 'fav' &&
            g.id !== 'recent' &&
            g.censored != 1
        );
        setAllGroups(filtered);

        // Initialize user preferences
        const userPrefsGroups = user?.preferences?.groups;
        if (Array.isArray(userPrefsGroups)) {
          setSelectedGroups(userPrefsGroups);
        } else if (prefLang) {
          const langLower = prefLang.toLowerCase();
          const langMatches = filtered
            .filter((g) => g.title.toLowerCase().includes(langLower))
            .map((g) => g.title);
          setSelectedGroups(
            langMatches.length > 0 ? langMatches : filtered.map((g) => g.title)
          );
        } else {
          // If user hasn't configured groups, check all groups by default
          setSelectedGroups(filtered.map((g) => g.title));
        }
      } catch (error) {
        console.error('Error fetching TV groups:', error);
        toast.error('Failed to load TV groups.');
      } finally {
        setLoading(false);
      }
    };

    loadAllGroups();
  }, [isOpen, user]);

  const visibleGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allGroups;
    return allGroups.filter((g) => g.title.toLowerCase().includes(q));
  }, [allGroups, searchQuery]);

  const handleToggleGroup = (title: string) => {
    setSelectedGroups((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  };

  const handleSelectAll = () => {
    setSelectedGroups(allGroups.map((g) => g.title));
  };

  const handleSelectByLanguage = (lang: string) => {
    if (!lang) return;
    const langLower = lang.toLowerCase();
    const matches = allGroups
      .filter((g) => g.title.toLowerCase().includes(langLower))
      .map((g) => g.title);
    if (matches.length === 0) {
      toast.info(`No TV groups found matching "${lang}".`);
      return;
    }
    setSelectedGroups(matches);
  };

  const handleClearAll = () => {
    setSelectedGroups([]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updatePreferences({
        groups: selectedGroups,
        preferredLanguage,
      });
      toast.success('TV preferences updated successfully!');
      onSaveSuccess?.();
      onClose();
    } catch (error) {
      console.error('Failed to save TV groups:', error);
      toast.error('Failed to save TV groups preferences.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm">
      <div
        ref={modalRef}
        className="flex max-h-[88vh] w-full max-w-lg scale-100 flex-col rounded-2xl border border-slate-800 bg-[#0e1726]/95 p-4 shadow-2xl backdrop-blur-md sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-selector-title"
      >
        <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 id="group-selector-title" className="text-lg font-bold text-white sm:text-xl">
            Manage TV Groups
          </h3>
          <button
            onClick={onClose}
            data-focusable="true"
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 [&.focused]:bg-slate-800 [&.focused]:text-white"
            aria-label="Close"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <p className="mb-3 text-xs text-gray-400 sm:text-sm">
          Customize which TV channel groups appear in your TV section and set your preferred language.
        </p>

        {loading ? (
          <div className="flex flex-1 items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
          </div>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  Language
                </span>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-blue-300 focus:outline-none"
                  aria-label="Preferred language"
                >
                  <option value="" className="bg-gray-900 text-gray-300">
                    Any
                  </option>
                  {PREFERRED_LANGUAGES.map((lang) => (
                    <option
                      key={lang}
                      value={lang}
                      className="bg-gray-900 text-white"
                    >
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              {preferredLanguage && (
                <button
                  type="button"
                  onClick={() => handleSelectByLanguage(preferredLanguage)}
                  className="rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 transition-colors hover:bg-indigo-500/30 hover:text-white"
                >
                  Select {preferredLanguage} Groups
                </button>
              )}
            </div>

            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter TV groups..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-900/70 py-1.5 pl-8 pr-3 text-xs text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleSelectAll}
                data-focusable="true"
                className="rounded-lg border border-slate-700 bg-slate-800/50 px-2.5 py-1.5 text-xs font-semibold text-gray-300 transition-colors hover:bg-slate-700 hover:text-white focus:ring-1 focus:ring-indigo-500 [&.focused]:bg-slate-700 [&.focused]:text-white"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                data-focusable="true"
                className="rounded-lg border border-slate-700 bg-slate-800/50 px-2.5 py-1.5 text-xs font-semibold text-gray-300 transition-colors hover:bg-slate-700 hover:text-white focus:ring-1 focus:ring-indigo-500 [&.focused]:bg-slate-700 [&.focused]:text-white"
              >
                Clear All
              </button>
            </div>

            <div className="mb-4 grid min-h-[200px] flex-1 grid-cols-1 gap-2 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/40 p-3 pr-1 sm:grid-cols-2">
              {visibleGroups.length === 0 ? (
                <div className="col-span-full flex items-center justify-center py-8 text-sm text-gray-500">
                  No TV Groups available.
                </div>
              ) : (
                visibleGroups.map((group) => {
                  const isChecked = selectedGroups.includes(group.title);
                  return (
                    <button
                      type="button"
                      key={group.id}
                      data-focusable="true"
                      onClick={() => handleToggleGroup(group.title)}
                      className={`flex cursor-pointer select-none items-center gap-3 rounded-xl border px-3 py-2.5 text-left outline-none transition-all duration-200 ${
                        isChecked
                          ? 'border-indigo-500/40 bg-indigo-500/10 text-white'
                          : 'border-slate-800 bg-slate-900/40 text-gray-400 hover:bg-slate-800/30'
                      } focus:ring-1 focus:ring-indigo-500 [&.focused]:border-indigo-500 [&.focused]:bg-indigo-500/20 [&.focused]:text-white`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        readOnly
                        className="h-4.5 w-4.5 pointer-events-none rounded border-slate-800 bg-slate-900 text-indigo-600 accent-indigo-500"
                      />
                      <span className="truncate text-sm font-semibold">
                        {group.title}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-slate-800 pt-3">
          <span className="text-xs text-gray-400">
            {selectedGroups.length} selected
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              data-focusable="true"
              className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-400 transition-colors hover:bg-white/5 hover:text-white focus:ring-1 focus:ring-slate-500 [&.focused]:bg-white/10 [&.focused]:text-white"
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              data-focusable="true"
              data-default-focus="true"
              className="flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2 text-sm font-bold text-white shadow-lg shadow-indigo-900/20 transition-all hover:bg-indigo-500 focus:ring-2 focus:ring-indigo-400 disabled:opacity-50 [&.focused]:bg-indigo-500 [&.focused]:ring-2 [&.focused]:ring-indigo-400"
              disabled={loading || saving}
            >
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TvGroupSelectorModal;
