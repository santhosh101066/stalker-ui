import React, { useEffect, useRef } from 'react';
import {
  Sparkles,
  Play,
  Gauge,
  Subtitles,
  FolderPlus,
  CheckCircle2,
  X,
} from 'lucide-react';
import { CURRENT_APP_VERSION, STORAGE_KEY } from '@/utils/whatsNew';

interface WhatsNewModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({
  isOpen,
  onClose,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    // Mark current version as seen in localStorage
    try {
      localStorage.setItem(STORAGE_KEY, CURRENT_APP_VERSION);
    } catch {
      /* ignore */
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      // Tizen Return (10009) or Escape (27) or Backspace (8)
      if (e.keyCode === 10009 || e.keyCode === 27 || (e.keyCode === 8 && !(e.target as HTMLElement).matches('input, textarea'))) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const features = [
    {
      icon: <Subtitles className="h-5 w-5 text-sky-400" />,
      tag: 'New',
      tagColor: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
      title: 'Full Caption Appearance & Custom Sizing',
      desc: 'Customize subtitles in Settings -> Captions with fine-grained custom size slider/steppers (9px - 36px), preset sizes, vibrant colors (White, Yellow, Cyan, Green, Orange), and selectable background styles.',
    },
    {
      icon: <Sparkles className="h-5 w-5 text-blue-400" />,
      tag: 'Improved',
      tagColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
      title: 'Mobile Subtitle & Screen Flicker Fixes',
      desc: 'Eliminated video canvas flickering and screen dimming when subtitles appear on mobile browsers, with reliable caption toggle-off persistence.',
    },
    {
      icon: <FolderPlus className="h-5 w-5 text-purple-400" />,
      tag: 'Improved',
      tagColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
      title: 'Flexible Movie & Series Episode Handling',
      desc: 'Smart cross-category fallback ensures series categorized under Movies or multi-part titles play all seasons and episodes seamlessly.',
    },
    {
      icon: <Play className="h-5 w-5 text-emerald-400" />,
      tag: 'Improved',
      tagColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      title: 'Universal Config Import & Copy Support',
      desc: 'Classic config paste now auto-detects Device ID 1 & 2 alongside MAC and credentials, with robust clipboard copy fallback across all mobile & TV browsers.',
    },
    {
      icon: <Gauge className="h-5 w-5 text-amber-400" />,
      tag: 'Feature',
      tagColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      title: 'Press & Hold for 2x Speed',
      desc: 'Easily speed through scenes by pressing and holding anywhere on the video player for instant 2x fast playback.',
    },
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-md animate-in fade-in duration-200">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="whats-new-title"
        className="whats-new-modal-container flex max-h-[90vh] w-full max-w-2xl flex-col rounded-3xl border border-slate-800 bg-[#0c1322]/95 p-5 sm:p-6 text-white shadow-2xl shadow-black/90 backdrop-blur-xl"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 shadow-lg shadow-blue-500/30">
              <Sparkles className="h-5 w-5 sm:h-6 sm:w-6 text-white animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="whats-new-title" className="text-base sm:text-xl font-black uppercase tracking-tight text-white">
                  What's New in Stalker Portal
                </h3>
                <span className="rounded-full border border-blue-500/40 bg-blue-500/10 px-2.5 py-0.5 text-[10px] font-bold text-blue-400">
                  v{CURRENT_APP_VERSION}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Explore the latest features, enhancements, and TV navigation improvements.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            data-focusable="true"
            aria-label="Close"
            className="cursor-pointer rounded-xl border border-slate-800 bg-slate-900/60 p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus:border-blue-500 focus:text-white focus:outline-none [&.focused]:border-blue-500 [&.focused]:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Feature List (Scrollable) */}
        <div className="custom-scrollbar my-4 max-h-[55vh] flex-grow space-y-3 overflow-y-auto pr-1">
          {features.map((feat, idx) => (
            <div
              key={idx}
              className="flex items-start gap-3.5 rounded-2xl border border-slate-800/60 bg-slate-900/40 p-3.5 sm:p-4 transition-colors hover:border-slate-700/80 hover:bg-slate-900/70"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/80">
                {feat.icon}
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-white tracking-wide">
                    {feat.title}
                  </h4>
                  <span
                    className={`rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${feat.tagColor}`}
                  >
                    {feat.tag}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-800/80 pt-4">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-slate-500">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Optimized for Web, Mobile & Tizen Smart TV
          </span>

          <button
            onClick={onClose}
            data-focusable="true"
            data-default-focus="true"
            className="w-full sm:w-auto cursor-pointer rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:from-blue-500 hover:to-indigo-500 active:scale-95 focus:ring-2 focus:ring-blue-400 focus:outline-none [&.focused]:ring-2 [&.focused]:ring-blue-400"
          >
            Awesome, Got It!
          </button>
        </div>
      </div>
    </div>
  );
};

export default WhatsNewModal;
