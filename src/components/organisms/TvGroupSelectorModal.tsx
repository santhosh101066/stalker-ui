import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getChannelGroups } from '@/services/services';
import type { ChannelGroup } from '@/types';
import { toast } from 'react-toastify';
import { Loader2 } from 'lucide-react';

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
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const loadAllGroups = async () => {
      setLoading(true);
      try {
        const response = await getChannelGroups(true);
        // Exclude system groups and censored (adult) groups if adult is disabled
        const filtered = (response.data || []).filter(
          (g) => g.id !== 'all' && g.id !== 'fav' && g.id !== 'recent' && g.censored != 1
        );
        setAllGroups(filtered);
        
        // Initialize user preferences
        const userPrefsGroups = user?.preferences?.groups;
        if (Array.isArray(userPrefsGroups)) {
          setSelectedGroups(userPrefsGroups);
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

  const handleToggleGroup = (title: string) => {
    setSelectedGroups((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  };

  const handleSelectAll = () => {
    setSelectedGroups(allGroups.map((g) => g.title));
  };

  const handleClearAll = () => {
    setSelectedGroups([]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updatePreferences({ groups: selectedGroups });
      toast.success('TV Groups updated successfully!');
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
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div
        ref={modalRef}
        className="w-full max-w-lg scale-100 rounded-2xl border border-slate-800 bg-[#0e1726]/95 p-6 shadow-2xl backdrop-blur-md flex flex-col max-h-[85vh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-selector-title"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <h3 id="group-selector-title" className="text-xl font-bold text-white">
            Manage TV Groups
          </h3>
          <button
            onClick={onClose}
            data-focusable="true"
            className="rounded-lg p-1.5 text-gray-400 hover:bg-slate-800 hover:text-white transition-colors focus:outline-none focus:ring-1 focus:ring-indigo-500 [&.focused]:bg-slate-800 [&.focused]:text-white"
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

        <p className="text-sm text-gray-400 mb-4">
          Select which TV channel groups you want to see. Deselected groups and their channels will be hidden.
        </p>

        {loading ? (
          <div className="flex flex-1 items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
          </div>
        ) : (
          <>
            <div className="flex justify-start gap-2 mb-4">
              <button
                type="button"
                onClick={handleSelectAll}
                data-focusable="true"
                className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-300 hover:bg-slate-700 hover:text-white transition-colors focus:ring-1 focus:ring-indigo-500 [&.focused]:bg-slate-700 [&.focused]:text-white"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                data-focusable="true"
                className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/50 text-gray-300 hover:bg-slate-700 hover:text-white transition-colors focus:ring-1 focus:ring-indigo-500 [&.focused]:bg-slate-700 [&.focused]:text-white"
              >
                Clear All
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 border border-slate-800 rounded-xl bg-slate-950/40 p-3 mb-6 grid grid-cols-1 sm:grid-cols-2 gap-2 min-h-[200px]">
              {allGroups.length === 0 ? (
                <div className="col-span-full flex items-center justify-center text-gray-500 py-8 text-sm">
                  No TV Groups available.
                </div>
              ) : (
                allGroups.map((group) => {
                  const isChecked = selectedGroups.includes(group.title);
                  return (
                    <button
                      type="button"
                      key={group.id}
                      data-focusable="true"
                      onClick={() => handleToggleGroup(group.title)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left cursor-pointer select-none transition-all duration-200 outline-none ${
                        isChecked
                          ? 'bg-indigo-500/10 border-indigo-500/40 text-white'
                          : 'bg-slate-900/40 border-slate-800 text-gray-400 hover:bg-slate-800/30'
                      } focus:ring-1 focus:ring-indigo-500 [&.focused]:border-indigo-500 [&.focused]:bg-indigo-500/20 [&.focused]:text-white`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        readOnly
                        className="h-4.5 w-4.5 rounded border-slate-800 bg-slate-900 text-indigo-600 pointer-events-none accent-indigo-500"
                      />
                      <span className="text-sm font-semibold truncate">
                        {group.title}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}

        <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            data-focusable="true"
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-400 transition-colors hover:bg-white/5 hover:text-white focus:ring-1 focus:ring-slate-500 [&.focused]:bg-white/10 [&.focused]:text-white"
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            data-focusable="true"
            data-default-focus="true"
            className="flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-900/20 hover:bg-indigo-500 transition-all disabled:opacity-50 focus:ring-2 focus:ring-indigo-400 [&.focused]:bg-indigo-500 [&.focused]:ring-2 [&.focused]:ring-indigo-400"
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
  );
};

export default TvGroupSelectorModal;
