import React, { useMemo, useEffect, useRef, useState } from 'react';
import type { ChannelGroup } from '@/types';
import { useAuth } from '@/context/AuthContext';

interface CategorySelectorProps {
  categories: ChannelGroup[];
  selectedCategory: string | null;
  onSelectCategory: (categoryId: string, categoryTitle: string) => void;
  contentType: 'movie' | 'series';
  providerKey: string;
  showAllOverlay: boolean;
  setShowAllOverlay: (show: boolean) => void;
}

export const CategorySelector: React.FC<CategorySelectorProps> = ({
  categories,
  selectedCategory,
  onSelectCategory,
  contentType,
  providerKey,
  showAllOverlay,
  setShowAllOverlay,
}) => {
  const { user, updatePreferences } = useAuth();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAlias, setSelectedAlias] = useState<string>('ALL');

  const formatAlias = (alias?: string) => {
    if (!alias || alias === '*' || alias.toLowerCase() === 'all') return 'All Groups';
    return alias
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const key = `${providerKey}_${contentType}`;
  const autoPinnedKeysRef = React.useRef<Set<string>>(new Set());
  const pinnedIds = useMemo(() => {
    return user?.preferences?.pinnedCategories?.[key] || [];
  }, [user, key]);

  // Auto-pin matching categories on provider/contentType change using preferredLanguage or saved pinnedCategoryTitles
  useEffect(() => {
    if (!user || !categories || categories.length <= 1) return;
    if (pinnedIds.length > 0) return;
    if (autoPinnedKeysRef.current.has(key)) return;

    const prefLang = (user.preferences?.preferredLanguage || '')
      .trim()
      .toLowerCase();
    const savedTitles = (user.preferences?.pinnedCategoryTitles || []).map((t) =>
      t.trim().toLowerCase()
    );
    if (!prefLang && savedTitles.length === 0) return;

    const matchedIds = categories
      .filter((c) => {
        if (c.id === '*') return false;
        const t = c.title.toLowerCase();
        if (prefLang && t.includes(prefLang)) return true;
        return savedTitles.some((st) => st && (t === st || t.includes(st)));
      })
      .map((c) => c.id);

    autoPinnedKeysRef.current.add(key);
    if (matchedIds.length > 0) {
      const currentPinnedRecord = user.preferences?.pinnedCategories || {};
      updatePreferences({
        pinnedCategories: {
          ...currentPinnedRecord,
          [key]: matchedIds,
        },
      });
    }
  }, [key, categories, pinnedIds.length, user, updatePreferences]);

  // Parse and sort categories based on recency + alphabetical order
  const sortedCategories = useMemo(() => {
    if (!categories || categories.length === 0) return [];

    const recents = user?.preferences?.recentCategories?.[key] || [];
    const recentIds = recents.filter((id) => id !== '*');

    // Separate categories
    const allCategory = categories.find((cat) => cat.id === '*');
    const remainingCategories = categories.filter((cat) => cat.id !== '*');

    // Sort remaining categories alphabetically first
    const alphabetical = [...remainingCategories].sort((a, b) =>
      a.title.localeCompare(b.title)
    );

    // Now split the alphabetical list into recents and others
    const recentItems: ChannelGroup[] = [];
    const otherItems: ChannelGroup[] = [];

    alphabetical.forEach((cat) => {
      if (recentIds.includes(cat.id)) {
        recentItems.push(cat);
      } else {
        otherItems.push(cat);
      }
    });

    recentItems.sort((a, b) => {
      const indexA = recentIds.indexOf(a.id);
      const indexB = recentIds.indexOf(b.id);
      return indexA - indexB;
    });

    const finalCategories: ChannelGroup[] = [];
    if (allCategory) {
      finalCategories.push(allCategory);
    } else {
      finalCategories.push({ id: '*', title: 'ALL' });
    }

    const combined = [...finalCategories, ...recentItems, ...otherItems];

    // Filter adult categories and push them to the end
    const cleanCategories = combined.filter(
      (cat) => !cat.title.toLowerCase().includes('adult')
    );
    const adultCategories = combined.filter((cat) =>
      cat.title.toLowerCase().includes('adult')
    );

    return [...cleanCategories, ...adultCategories];
  }, [categories, key, user]);

  // Determine what is listed "outside" (the horizontal bar)
  const outsideCategories = useMemo(() => {
    if (pinnedIds.length === 0) {
      // Default to showing all categories if none are pinned
      return sortedCategories;
    }
    // If pinned categories exist, show "ALL" + the pinned categories
    const allCategory = sortedCategories.find((cat) => cat.id === '*') || {
      id: '*',
      title: 'ALL',
    };
    const pinnedItems = sortedCategories.filter((cat) =>
      pinnedIds.includes(cat.id)
    );
    return [allCategory, ...pinnedItems];
  }, [sortedCategories, pinnedIds]);

  // Available super categories / aliases
  const availableAliases = useMemo(() => {
    const set = new Set<string>();
    categories.forEach((cat) => {
      if (cat.alias && cat.alias !== '*' && cat.alias.toLowerCase() !== 'all') {
        set.add(cat.alias);
      }
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [categories]);

  // Filtered categories for the full search list inside overlay
  const filteredCategories = useMemo(() => {
    let result = sortedCategories;

    // 1. Filter by Super Category (Alias)
    if (selectedAlias !== 'ALL') {
      result = result.filter(
        (cat) => cat.id === '*' || cat.alias === selectedAlias
      );
    }

    // 2. Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (cat) =>
          cat.title.toLowerCase().includes(q) ||
          (cat.alias && cat.alias.toLowerCase().includes(q))
      );
    }

    return result;
  }, [sortedCategories, selectedAlias, searchQuery]);

  const validFilteredCategories = useMemo(() => {
    return filteredCategories.filter((cat) => cat.id !== '*');
  }, [filteredCategories]);

  const allFilteredArePinned = useMemo(() => {
    if (validFilteredCategories.length === 0) return false;
    return validFilteredCategories.every((cat) => pinnedIds.includes(cat.id));
  }, [validFilteredCategories, pinnedIds]);

  // Bulk pin / unpin all filtered categories
  const handleTogglePinAllFiltered = async () => {
    if (validFilteredCategories.length === 0) return;

    let newPinned: string[];
    const currentPinnedRecord = user?.preferences?.pinnedCategories || {};

    if (allFilteredArePinned) {
      const filteredIdSet = new Set(validFilteredCategories.map((c) => c.id));
      newPinned = pinnedIds.filter((id) => !filteredIdSet.has(id));
    } else {
      const filteredIds = validFilteredCategories.map((c) => c.id);
      newPinned = Array.from(new Set([...pinnedIds, ...filteredIds]));
    }

    await updatePreferences({
      pinnedCategories: {
        ...currentPinnedRecord,
        [key]: newPinned,
      },
    });
  };

  // Toggle pinning a category
  const handleTogglePin = async (e: React.MouseEvent, catId: string) => {
    e.stopPropagation();
    if (catId === '*') return; // Cannot pin/unpin 'ALL'

    let newPinned: string[];
    if (pinnedIds.includes(catId)) {
      newPinned = pinnedIds.filter((id: string) => id !== catId);
    } else {
      newPinned = [...pinnedIds, catId];
    }

    const currentPinnedRecord = user?.preferences?.pinnedCategories || {};
    const matchedTitles = categories
      .filter((c) => newPinned.includes(c.id))
      .map((c) => c.title);
    const mergedTitles = Array.from(
      new Set([
        ...(user?.preferences?.pinnedCategoryTitles || []),
        ...matchedTitles,
      ])
    ).slice(-40);
    await updatePreferences({
      pinnedCategories: {
        ...currentPinnedRecord,
        [key]: newPinned,
      },
      pinnedCategoryTitles: mergedTitles,
    });
  };

  // Select category
  const handleSelect = (catId: string, catTitle: string) => {
    const updatedLastSelected = {
      ...(user?.preferences?.lastSelectedCategory || {}),
      [key]: catId,
    };
    const updatedLastSelectedTitle = {
      ...(user?.preferences?.lastSelectedCategoryTitle || {}),
      [key]: catTitle,
    };

    let updatedRecentCategories = user?.preferences?.recentCategories || {};
    if (catId !== '*') {
      const currentRecents = updatedRecentCategories[key] || [];
      const newRecents = [
        catId,
        ...currentRecents.filter((id) => id !== catId),
      ].slice(0, 5);
      updatedRecentCategories = {
        ...updatedRecentCategories,
        [key]: newRecents,
      };
    }

    updatePreferences({
      lastSelectedCategory: updatedLastSelected,
      lastSelectedCategoryTitle: updatedLastSelectedTitle,
      recentCategories: updatedRecentCategories,
    });
    onSelectCategory(catId, catTitle);
    setShowAllOverlay(false);
    setSearchQuery('');
  };

  const handleClearAllPins = async () => {
    autoPinnedKeysRef.current.add(key);
    const currentPinnedRecord = user?.preferences?.pinnedCategories || {};
    await updatePreferences({
      pinnedCategories: {
        ...currentPinnedRecord,
        [key]: [],
      },
    });
  };

  // Auto-scroll the active/focused category card into view
  useEffect(() => {
    const timer = setTimeout(() => {
      const activeEl = scrollContainerRef.current?.querySelector('.focused');
      if (activeEl) {
        activeEl.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'center',
        });
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [selectedCategory]);

  if (!categories || categories.length <= 1) return null;

  return (
    <div className="mb-4 px-2 sm:px-0">
      <div className="flex items-center gap-3">
        <div
          ref={scrollContainerRef}
          data-focus-group="categories"
          className="hide-scrollbar flex flex-grow gap-2 overflow-x-auto scroll-smooth px-3 py-2"
        >
          {outsideCategories.map((cat, idx) => {
            const isActive = selectedCategory === cat.id;

            return (
              <button
                key={cat.id || idx}
                data-focusable="true"
                data-selected={isActive ? 'true' : 'false'}
                onClick={() => handleSelect(cat.id, cat.title)}
                className={`flex h-8 shrink-0 items-center justify-center rounded-full px-4 text-center text-xs outline-none transition-colors duration-150 sm:text-sm ${
                  isActive
                    ? 'border-transparent bg-gradient-to-r from-sky-400 via-blue-500 to-blue-600 font-extrabold text-white shadow-lg shadow-blue-500/30'
                    : 'hover:border-gray-750 border-gray-800/80 bg-gray-900/30 font-bold text-gray-400 hover:text-gray-200'
                } focus:scale-105 focus:border-transparent focus:bg-gradient-to-r focus:from-sky-400 focus:to-blue-500 focus:text-white focus:shadow-[0_0_20px_rgba(56,189,248,0.4)] [&.focused]:scale-105 [&.focused]:!border-transparent [&.focused]:bg-gradient-to-r [&.focused]:from-sky-400 [&.focused]:to-blue-500 [&.focused]:text-white [&.focused]:shadow-[0_0_20px_rgba(56,189,248,0.4)]`}
              >
                <span className="whitespace-nowrap font-bold">{cat.title}</span>
              </button>
            );
          })}
        </div>

        {/* Pin / Manage Toggle Button */}
        <button
          onClick={() => setShowAllOverlay(true)}
          data-focusable="true"
          title="Add / Pin Categories"
          className="hover:border-gray-750 flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-gray-800/80 bg-gray-900/30 font-bold text-gray-400 transition-all hover:bg-gray-800/40 hover:text-gray-200 focus:scale-105 focus:border-blue-500 focus:text-white focus:shadow-[0_0_15px_rgba(56,189,248,0.3)]"
        >
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 4v16m8-8H4"
            />
          </svg>
        </button>
      </div>

      {/* Grid Overlay Modal */}
      {showAllOverlay && (
        <div className="animate-in fade-in categories-modal-container fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md duration-200">
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col space-y-4 rounded-3xl border border-gray-800 bg-gray-900/90 p-6 shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-gray-800/60 pb-3">
              <div className="text-left">
                <h4 className="text-lg font-black uppercase tracking-tight text-white">
                  Pin & Select Categories
                </h4>
                <p className="text-xs text-gray-500">
                  Select a category to view it, or check the pin box to pin it
                  outside.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div className="flex items-center gap-1.5 rounded-lg border border-gray-800 bg-gray-950/60 px-2.5 py-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Language
                  </span>
                  <select
                    value={user?.preferences?.preferredLanguage || ''}
                    onChange={(e) => {
                      const lang = e.target.value;
                      autoPinnedKeysRef.current.delete(key);
                      updatePreferences({ preferredLanguage: lang });
                    }}
                    className="bg-transparent text-xs font-semibold text-blue-300 focus:outline-none"
                    aria-label="Preferred language"
                  >
                    <option value="" className="bg-gray-900 text-gray-300">
                      Any
                    </option>
                    {['Tamil', 'Hindi', 'Telugu', 'Malayalam', 'Kannada', 'English'].map(
                      (lang) => (
                        <option
                          key={lang}
                          value={lang}
                          className="bg-gray-900 text-white"
                        >
                          {lang}
                        </option>
                      )
                    )}
                  </select>
                </div>
                {pinnedIds.length > 0 && (
                  <button
                    onClick={handleClearAllPins}
                    data-focusable="true"
                    className="cursor-pointer rounded-lg border border-red-900/50 bg-red-950/40 px-3 py-1.5 text-xs text-red-400 outline-none transition-all hover:bg-red-900/30 hover:text-red-200 focus:border-red-500 [&.focused]:border-red-500"
                  >
                    Clear All Pins
                  </button>
                )}
                <button
                  onClick={() => {
                    setShowAllOverlay(false);
                    setSearchQuery('');
                  }}
                  data-focusable="true"
                  className="hover:bg-gray-755 cursor-pointer rounded-lg bg-gray-800 p-1.5 text-gray-400 outline-none transition-colors hover:text-gray-200 focus:bg-gray-700 [&.focused]:bg-gray-700"
                >
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.5}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
            </div>

            {/* Search Box & Bulk Actions */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-grow">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search categories..."
                  data-focusable="true"
                  data-default-focus="true"
                  className="hover:border-gray-750 w-full rounded-xl border border-gray-800 bg-gray-950 px-4 py-3 text-sm text-white outline-none focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 [&.focused]:border-blue-500 [&.focused]:ring-1 [&.focused]:ring-blue-500"
                  autoFocus
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-3 text-xs text-gray-500 hover:text-gray-300"
                  >
                    Clear
                  </button>
                )}
              </div>

              {validFilteredCategories.length > 0 && (
                <button
                  onClick={handleTogglePinAllFiltered}
                  data-focusable="true"
                  title={
                    allFilteredArePinned
                      ? 'Unpin all visible categories'
                      : 'Pin all visible categories'
                  }
                  className={`flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold transition-all outline-none sm:text-sm ${
                    allFilteredArePinned
                      ? 'border border-sky-400/50 bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
                      : 'border border-blue-600/60 bg-blue-600/20 text-blue-300 hover:bg-blue-600/30 hover:text-white'
                  } focus:ring-2 focus:ring-blue-400 [&.focused]:ring-2 [&.focused]:ring-blue-400`}
                >
                  <svg
                    className="h-4 w-4"
                    fill={allFilteredArePinned ? 'currentColor' : 'none'}
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                    />
                    <circle cx="12" cy="10.5" r="2.5" />
                  </svg>
                  <span>
                    {allFilteredArePinned
                      ? `Unpin All (${validFilteredCategories.length})`
                      : `Add All (${validFilteredCategories.length})`}
                  </span>
                </button>
              )}
            </div>

            {/* Super Category / Alias Filter Tabs */}
            {availableAliases.length > 2 && (
              <div className="hide-scrollbar flex items-center gap-2 overflow-x-auto py-1">
                {availableAliases.map((alias) => {
                  const isSelected = selectedAlias === alias;
                  return (
                    <button
                      key={alias}
                      data-focusable="true"
                      onClick={() => setSelectedAlias(alias)}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition-all outline-none ${
                        isSelected
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30 ring-1 ring-blue-400'
                          : 'border border-gray-800 bg-gray-950/60 text-gray-400 hover:border-gray-700 hover:text-gray-200'
                      } focus:bg-blue-600 focus:text-white [&.focused]:bg-blue-600 [&.focused]:text-white`}
                    >
                      {formatAlias(alias)}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Categories Grid (Scrollable) */}
            <div className="custom-scrollbar max-h-[50vh] flex-grow overflow-y-auto pr-1">
              {filteredCategories.length === 0 ? (
                <div className="py-12 text-center italic text-gray-500">
                  No matching categories found.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 p-0.5 sm:grid-cols-2 md:grid-cols-3">
                  {filteredCategories.map((cat, idx) => {
                    const isActive = selectedCategory === cat.id;
                    const isPinned = pinnedIds.includes(cat.id);
                    const isAll = cat.id === '*';

                    return (
                      <div
                        key={cat.id || idx}
                        className={`flex items-center justify-between rounded-xl border p-2 transition-all ${
                          isActive
                            ? 'border-blue-500 bg-blue-600/20 text-white'
                            : 'border-gray-800 bg-gray-950/40 text-gray-400 hover:text-gray-200'
                        }`}
                      >
                        <button
                          data-focusable="true"
                          onClick={() => handleSelect(cat.id, cat.title)}
                          className={`flex-grow cursor-pointer truncate rounded-lg p-2.5 text-left text-xs font-bold outline-none transition-all focus:scale-[1.02] focus:bg-gray-800/40 sm:text-sm [&.focused]:scale-[1.02] [&.focused]:bg-gray-800/40`}
                        >
                          <span className="truncate">{cat.title}</span>
                        </button>

                        {!isAll && (
                          <button
                            data-focusable="true"
                            onClick={(e) => handleTogglePin(e, cat.id)}
                            title={isPinned ? 'Unpin Category' : 'Pin Category'}
                            className={`ml-1 shrink-0 rounded-lg border p-2 outline-none transition-all ${
                              isPinned
                                ? 'border-sky-400/50 bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
                                : 'border-gray-800 bg-gray-900 text-gray-500 hover:border-gray-700 hover:text-gray-300'
                            } focus:scale-110 focus:border-sky-400 [&.focused]:scale-110 [&.focused]:border-sky-400`}
                          >
                            {/* Pin Icon */}
                            <svg
                              className="h-4 w-4"
                              fill={isPinned ? 'currentColor' : 'none'}
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={2}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                              />
                              <circle cx="12" cy="10.5" r="2.5" />
                            </svg>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
