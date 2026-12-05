import React from 'react';
import { X, Keyboard } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  contentType: string;
}

interface ShortcutRow {
  keys: string[];
  label: string;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
  contentType,
}) => {
  if (!isOpen) return null;

  const isTV = contentType === 'tv';

  const sections: { title: string; items: ShortcutRow[] }[] = [
    {
      title: 'Playback',
      items: [
        { keys: ['Space', 'K'], label: 'Play / Pause' },
        { keys: ['M'], label: 'Mute / Unmute' },
        { keys: ['F'], label: 'Toggle Fullscreen' },
        { keys: ['C'], label: 'Toggle Captions' },
      ],
    },
    ...(!isTV
      ? [
          {
            title: 'Seeking & Speed',
            items: [
              { keys: ['←', '→'], label: 'Seek -10s / +10s' },
              { keys: ['J', 'L'], label: 'Rewind / Forward 10s' },
              { keys: ['0–9'], label: 'Jump to 0%–90%' },
              { keys: ['<', '>'], label: 'Decrease / Increase Speed' },
            ],
          },
        ]
      : []),
    {
      title: 'Volume & Navigation',
      items: [
        { keys: ['↑', '↓'], label: 'Volume +10% / -10%' },
        {
          keys: ['PgUp', 'PgDn'],
          label: isTV ? 'Previous / Next Channel' : 'Previous / Next Episode',
        },
        { keys: ['Esc'], label: 'Close Overlay / Exit' },
        { keys: ['?'], label: 'Toggle Shortcuts Help' },
      ],
    },
  ];

  return (
    <div
      data-shortcuts-modal="true"
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="custom-scrollbar max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/10 bg-zinc-900/95 p-5 text-white shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-blue-400" />
            <h3 className="text-base font-bold tracking-wide">
              Keyboard Shortcuts
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts help"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          {sections.map((section) => (
            <div key={section.title}>
              <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                {section.title}
              </h4>
              <div className="space-y-1.5">
                {section.items.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5 text-xs"
                  >
                    <span className="text-gray-200">{row.label}</span>
                    <div className="flex items-center gap-1">
                      {row.keys.map((k) => (
                        <kbd
                          key={k}
                          className="rounded border border-white/15 bg-black/50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-blue-300"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
