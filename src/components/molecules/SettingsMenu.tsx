import React from 'react';
import { useVideoContext } from '@/context/video';
import {
  useVideoQualityOptions,
  useAudioOptions,
  useCaptionOptions,
  useMediaState,
  GoogleCastButton,
  AirPlayButton,
} from '@vidstack/react';
import {
  ChevronRightIcon,
  CheckIcon,
  ChevronLeftIcon,
  X,
  Airplay,
  ShieldCheck,
  ShieldAlert,
  Maximize2,
} from 'lucide-react';
import { FaChromecast } from 'react-icons/fa';

export const SettingsMenu = React.memo(() => {
  const {
    isSettingsMenuOpen,
    activeSettingsMenu,
    setActiveSettingsMenu,
    setIsSettingsMenuOpen,
    settingsMenuRef,
    setFocusedIndex,
    receivers,
    handleCast,
    useProxy,
    setUseProxy,
    fitMode,
    cycleFitMode,
  } = useVideoContext();

  const qualities = useVideoQualityOptions({ auto: true, sort: 'ascending' });
  const audioOptions = useAudioOptions();
  const rawCaptionOptions = useCaptionOptions();
  const activeTextTrack = useMediaState('textTrack');

  const captionOptions = React.useMemo(() => {
    const seen = new Set<string>();
    return rawCaptionOptions.filter((opt) => {
      const key = `${opt.value}-${opt.label}`;
      if (!seen.has(key)) {
        seen.add(key);
        return true;
      }
      return false;
    });
  }, [rawCaptionOptions]);

  // Close menu on click outside
  React.useEffect(() => {
    if (!isSettingsMenuOpen) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        settingsMenuRef.current &&
        !settingsMenuRef.current.contains(event.target as Node)
      ) {
        // Check if the clicked target is the settings button itself to prevent immediate re-opening
        const target = event.target as HTMLElement;
        if (
          target.closest('[data-control="settings-menu"]') ||
          target.closest('[title="Settings"]')
        ) {
          return;
        }
        setIsSettingsMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleClickOutside);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
    };
  }, [isSettingsMenuOpen, setIsSettingsMenuOpen, settingsMenuRef]);

  // Keyboard navigation & Tizen Return key support inside Settings Menu
  React.useEffect(() => {
    if (!isSettingsMenuOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Tizen Return (10009) or Escape (27)
      if (e.keyCode === 10009 || e.keyCode === 27) {
        e.preventDefault();
        e.stopPropagation();
        if (
          activeSettingsMenu === 'subtitles_size' ||
          activeSettingsMenu === 'subtitles_color' ||
          activeSettingsMenu === 'subtitles_bg'
        ) {
          setActiveSettingsMenu('subtitles_style');
          setFocusedIndex(0);
        } else if (activeSettingsMenu === 'subtitles_style') {
          setActiveSettingsMenu('subtitles');
          setFocusedIndex(0);
        } else if (activeSettingsMenu !== 'main') {
          setActiveSettingsMenu('main');
          setFocusedIndex(0);
        } else {
          setIsSettingsMenuOpen(false);
          setFocusedIndex(0);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [isSettingsMenuOpen, activeSettingsMenu, setActiveSettingsMenu, setIsSettingsMenuOpen, setFocusedIndex]);

  // Helper function to handle menu changes smoothly
  const handleMenuChange = (
    menuName:
      | 'main'
      | 'quality'
      | 'audio'
      | 'subtitles'
      | 'subtitles_style'
      | 'subtitles_size'
      | 'subtitles_color'
      | 'subtitles_bg'
      | 'cast'
  ) => {
    setActiveSettingsMenu(menuName);
    setFocusedIndex(0);
  };

  const [currentCaptionSize, setCurrentCaptionSize] = React.useState<string>(
    () => localStorage.getItem('stalker_caption_size') || 'normal'
  );
  const [currentCaptionColor, setCurrentCaptionColor] = React.useState<string>(
    () => localStorage.getItem('stalker_caption_color') || '#ffffff'
  );
  const [currentCaptionBg, setCurrentCaptionBg] = React.useState<string>(
    () => localStorage.getItem('stalker_caption_bg') || 'rgba(0, 0, 0, 0.75)'
  );

  const saveCaptionPref = (key: string, val: string) => {
    localStorage.setItem(key, val);
    if (key === 'stalker_caption_size') setCurrentCaptionSize(val);
    if (key === 'stalker_caption_color') setCurrentCaptionColor(val);
    if (key === 'stalker_caption_bg') setCurrentCaptionBg(val);
    window.dispatchEvent(new Event('stalker_caption_style_changed'));
  };

  if (!isSettingsMenuOpen) return null;

  return (
    <div
      ref={settingsMenuRef}
      className="settings-menu-container absolute bottom-[calc(100%+14px)] right-0 z-50 flex w-64 origin-bottom-right flex-col rounded-2xl border border-white/10 bg-gray-950/95 p-2 text-sm text-gray-100 shadow-[0_12px_40px_rgba(0,0,0,0.85)] backdrop-blur-2xl transition-all"
    >
      {/* MAIN MENU */}
      {activeSettingsMenu === 'main' && (
        <div className="flex flex-col space-y-1">
          <div className="border-b border-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Playback Settings
          </div>

          <button
            data-focusable="true"
            data-control="settings-item"
            onClick={() => handleMenuChange('quality')}
            className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10 focus:bg-white/15 focus:outline-none"
          >
            <span className="font-medium text-gray-200">Quality</span>
            <div className="flex items-center gap-1.5 text-gray-400">
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs font-medium text-gray-300">
                {qualities.selectedValue === 'auto'
                  ? 'Auto'
                  : `${qualities.selectedQuality?.height}p`}
              </span>
              <ChevronRightIcon className="h-4 w-4" />
            </div>
          </button>

          {audioOptions.length > 0 && (
            <button
              data-focusable="true"
              data-control="settings-item"
              onClick={() => handleMenuChange('audio')}
              className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10 focus:bg-white/15 focus:outline-none"
            >
              <span className="font-medium text-gray-200">Audio</span>
              <div className="flex items-center text-gray-400">
                <ChevronRightIcon className="h-4 w-4" />
              </div>
            </button>
          )}

          <button
            data-focusable="true"
            data-control="settings-item"
            onClick={() => handleMenuChange('subtitles')}
            className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10 focus:bg-white/15 focus:outline-none"
          >
            <span className="font-medium text-gray-200">Captions</span>
            <div className="flex items-center gap-1.5 text-gray-400">
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs font-medium text-gray-300">
                {activeTextTrack ? (activeTextTrack.label || 'On') : 'Off'}
              </span>
              <ChevronRightIcon className="h-4 w-4" />
            </div>
          </button>

          {/* Aspect Ratio / Fit Mode */}
          <button
            data-focusable="true"
            data-control="settings-item"
            onClick={() => {
              if (cycleFitMode) {
                cycleFitMode();
              }
            }}
            className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10 focus:bg-white/15 focus:outline-none"
          >
            <span className="font-medium text-gray-200">Aspect Ratio</span>
            <div className="flex items-center gap-1.5 text-gray-400">
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs capitalize font-medium text-gray-300">
                {fitMode || 'contain'}
              </span>
              <Maximize2 className="h-3.5 w-3.5" />
            </div>
          </button>

          {/* Proxy Mode Toggle */}
          <button
            data-focusable="true"
            data-control="settings-item"
            onClick={() => {
              if (setUseProxy) {
                setUseProxy(!useProxy);
              }
            }}
            className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10 focus:bg-white/15 focus:outline-none"
          >
            <span className="font-medium text-gray-200">Stream Proxy</span>
            <div className="flex items-center gap-1.5 text-gray-400">
              <span
                className={`rounded px-1.5 py-0.5 text-xs font-medium ${
                  useProxy
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-white/10 text-gray-300'
                }`}
              >
                {useProxy ? 'Enabled' : 'Direct'}
              </span>
              {useProxy ? (
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-gray-400" />
              )}
            </div>
          </button>

          <button
            data-focusable="true"
            data-control="settings-close"
            onClick={() => setIsSettingsMenuOpen(false)}
            className="mt-1 flex items-center justify-between rounded-xl border-t border-white/10 px-3 py-2 text-rose-400 transition-colors hover:bg-rose-500/10 focus:bg-rose-500/20 focus:outline-none"
          >
            <span className="font-medium">Close Menu</span>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* QUALITY SUBMENU */}
      {activeSettingsMenu === 'quality' && (
        <div className="flex max-h-[250px] flex-col overflow-y-auto overflow-x-hidden">
          <button
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('main')} // 👈 Back ponalum focus reset aagum
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>
          {qualities.map(({ label, value, select }) => (
            <button
              key={value}
              data-focusable="true"
              data-control="settings-item"
              onClick={() => {
                select();
                setIsSettingsMenuOpen(false);
                setFocusedIndex(0);
              }}
              className={`flex items-center justify-between gap-3 rounded px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none ${qualities.selectedValue === value ? 'font-semibold text-blue-400' : 'text-gray-200'}`}
            >
              <span className="truncate">{label}</span>
              {qualities.selectedValue === value && (
                <CheckIcon className="h-4 w-4 shrink-0 text-blue-400" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* AUDIO SUBMENU */}
      {activeSettingsMenu === 'audio' && (
        <div className="flex max-h-[250px] flex-col overflow-y-auto overflow-x-hidden">
          <button
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('main')}
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>
          {audioOptions.map(({ label, value, select }) => (
            <button
              key={value}
              data-focusable="true"
              data-control="settings-item"
              onClick={() => {
                select();
                setIsSettingsMenuOpen(false);
                setFocusedIndex(0);
              }}
              className={`flex items-center justify-between gap-3 rounded px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none ${audioOptions.selectedValue === value ? 'font-semibold text-blue-400' : 'text-gray-200'}`}
            >
              <span className="truncate">{label || 'Default'}</span>
              {audioOptions.selectedValue === value && (
                <CheckIcon className="h-4 w-4 shrink-0 text-blue-400" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* CAPTIONS SUBMENU */}
      {activeSettingsMenu === 'subtitles' && (
        <div className="flex max-h-[250px] flex-col overflow-y-auto overflow-x-hidden">
          <button
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('main')} // 👈 Back
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>

          {/* Subtitle Customization Appearance Button */}
          <button
            data-focusable="true"
            data-control="settings-item"
            onClick={() => handleMenuChange('subtitles_style')}
            className="mb-2 flex items-center justify-between rounded bg-white/5 px-3 py-2 text-left font-medium text-blue-400 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <span>Caption Style</span>
            <ChevronRightIcon className="h-4 w-4" />
          </button>

          {captionOptions.map(({ label, value, select, track }) => {
            const isSelected = track
              ? activeTextTrack === track || activeTextTrack?.label?.toLowerCase() === value
              : !activeTextTrack;

            return (
              <button
                key={value}
                data-focusable="true"
                data-control="settings-item"
                onClick={() => {
                  if (value === 'off' || !track) {
                    localStorage.setItem('stalker_captions_enabled', 'false');
                  } else {
                    localStorage.setItem('stalker_captions_enabled', 'true');
                  }
                  select();
                  setIsSettingsMenuOpen(false);
                  setFocusedIndex(0);
                }}
                className={`flex items-center justify-between gap-3 rounded px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none ${isSelected ? 'font-semibold text-blue-400' : 'text-gray-200'}`}
              >
                <span className="truncate">{label}</span>
                {isSelected && (
                  <CheckIcon className="h-4 w-4 shrink-0 text-blue-400" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* CAPTION STYLE MAIN SUBMENU */}
      {activeSettingsMenu === 'subtitles_style' && (
        <div className="flex max-h-[250px] flex-col space-y-1 overflow-y-auto overflow-x-hidden">
          <button
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('subtitles')}
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>

          <button
            data-focusable="true"
            data-control="settings-item"
            onClick={() => handleMenuChange('subtitles_size')}
            className="flex items-center justify-between rounded px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <span>Size</span>
            <div className="flex items-center text-gray-400">
              <span className="mr-1 capitalize text-xs">{currentCaptionSize}</span>
              <ChevronRightIcon className="h-4 w-4" />
            </div>
          </button>

          <button
            data-focusable="true"
            data-control="settings-item"
            onClick={() => handleMenuChange('subtitles_color')}
            className="flex items-center justify-between rounded px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <span>Text Color</span>
            <div className="flex items-center gap-1.5 text-gray-400">
              <span
                className="h-3 w-3 rounded-full border border-gray-500"
                style={{ backgroundColor: currentCaptionColor }}
              />
              <ChevronRightIcon className="h-4 w-4" />
            </div>
          </button>

          <button
            data-focusable="true"
            data-control="settings-item"
            onClick={() => handleMenuChange('subtitles_bg')}
            className="flex items-center justify-between rounded px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <span>Background</span>
            <div className="flex items-center gap-1.5 text-gray-400">
              <span
                className="h-3 w-3 rounded border border-gray-500"
                style={{ backgroundColor: currentCaptionBg }}
              />
              <ChevronRightIcon className="h-4 w-4" />
            </div>
          </button>
        </div>
      )}

      {/* CAPTION SIZE SUBMENU */}
      {activeSettingsMenu === 'subtitles_size' && (
        <div className="flex max-h-[300px] flex-col overflow-y-auto overflow-x-hidden">
          <button
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('subtitles_style')}
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>

          {/* Custom Size Stepper & Slider */}
          <div className="mb-2 rounded-lg bg-white/5 p-2.5">
            <div className="mb-2 flex items-center justify-between text-xs text-gray-300">
              <span>Custom Size</span>
              <span className="font-mono font-bold text-blue-400">
                {/^\d+$/.test(currentCaptionSize)
                  ? `${currentCaptionSize}px`
                  : currentCaptionSize === 'small'
                    ? '11px (Small)'
                    : currentCaptionSize === 'large'
                      ? '18px (Large)'
                      : currentCaptionSize === 'extra-large'
                        ? '24px (X-Large)'
                        : '13px (Normal)'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-focusable="true"
                data-control="settings-item"
                onClick={() => {
                  const curr = /^\d+$/.test(currentCaptionSize)
                    ? parseInt(currentCaptionSize, 10)
                    : currentCaptionSize === 'small'
                      ? 11
                      : currentCaptionSize === 'large'
                        ? 18
                        : currentCaptionSize === 'extra-large'
                          ? 24
                          : 13;
                  const next = Math.max(9, curr - 1);
                  saveCaptionPref('stalker_caption_size', String(next));
                }}
                className="flex h-7 w-7 items-center justify-center rounded bg-gray-800 text-sm font-bold text-gray-200 transition-colors hover:bg-gray-700 active:scale-95"
                title="Decrease font size"
              >
                -
              </button>

              <input
                type="range"
                min="9"
                max="36"
                step="1"
                value={
                  /^\d+$/.test(currentCaptionSize)
                    ? parseInt(currentCaptionSize, 10)
                    : currentCaptionSize === 'small'
                      ? 11
                      : currentCaptionSize === 'large'
                        ? 18
                        : currentCaptionSize === 'extra-large'
                          ? 24
                          : 13
                }
                onChange={(e) => {
                  saveCaptionPref('stalker_caption_size', e.target.value);
                }}
                className="h-1.5 flex-1 cursor-pointer accent-blue-500"
              />

              <button
                type="button"
                data-focusable="true"
                data-control="settings-item"
                onClick={() => {
                  const curr = /^\d+$/.test(currentCaptionSize)
                    ? parseInt(currentCaptionSize, 10)
                    : currentCaptionSize === 'small'
                      ? 11
                      : currentCaptionSize === 'large'
                        ? 18
                        : currentCaptionSize === 'extra-large'
                          ? 24
                          : 13;
                  const next = Math.min(36, curr + 1);
                  saveCaptionPref('stalker_caption_size', String(next));
                }}
                className="flex h-7 w-7 items-center justify-center rounded bg-gray-800 text-sm font-bold text-gray-200 transition-colors hover:bg-gray-700 active:scale-95"
                title="Increase font size"
              >
                +
              </button>
            </div>
          </div>

          <div className="mb-1 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Presets
          </div>

          {[
            { label: 'Small (11px)', value: 'small' },
            { label: 'Normal (13px)', value: 'normal' },
            { label: 'Large (18px)', value: 'large' },
            { label: 'Extra Large (24px)', value: 'extra-large' },
          ].map((item) => (
            <button
              key={item.value}
              data-focusable="true"
              data-control="settings-item"
              onClick={() => {
                saveCaptionPref('stalker_caption_size', item.value);
              }}
              className={`flex items-center justify-between rounded px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none ${
                currentCaptionSize === item.value ? 'font-semibold text-blue-400' : 'text-gray-200'
              }`}
            >
              <span>{item.label}</span>
              {currentCaptionSize === item.value && (
                <CheckIcon className="h-4 w-4 text-blue-400" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* CAPTION COLOR SUBMENU */}
      {activeSettingsMenu === 'subtitles_color' && (
        <div className="flex max-h-[250px] flex-col overflow-y-auto overflow-x-hidden">
          <button
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('subtitles_style')}
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>

          {[
            { label: 'White', value: '#ffffff' },
            { label: 'Yellow', value: '#ffeb3b' },
            { label: 'Cyan', value: '#00e5ff' },
            { label: 'Green', value: '#00e676' },
            { label: 'Orange', value: '#ff9800' },
          ].map((item) => (
            <button
              key={item.value}
              data-focusable="true"
              data-control="settings-item"
              onClick={() => {
                saveCaptionPref('stalker_caption_color', item.value);
              }}
              className={`flex items-center justify-between rounded px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none ${
                currentCaptionColor === item.value ? 'font-semibold text-blue-400' : 'text-gray-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-3.5 w-3.5 rounded-full border border-gray-500 shadow-sm"
                  style={{ backgroundColor: item.value }}
                />
                <span>{item.label}</span>
              </div>
              {currentCaptionColor === item.value && (
                <CheckIcon className="h-4 w-4 text-blue-400" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* CAPTION BACKGROUND SUBMENU */}
      {activeSettingsMenu === 'subtitles_bg' && (
        <div className="flex max-h-[250px] flex-col overflow-y-auto overflow-x-hidden">
          <button
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('subtitles_style')}
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>

          {[
            { label: 'Dark (Default)', value: 'rgba(0, 0, 0, 0.75)' },
            { label: 'Solid Black', value: 'rgba(0, 0, 0, 1)' },
            { label: 'Light Translucent', value: 'rgba(0, 0, 0, 0.4)' },
            { label: 'Transparent (Text Only)', value: 'transparent' },
          ].map((item) => (
            <button
              key={item.value}
              data-focusable="true"
              data-control="settings-item"
              onClick={() => {
                saveCaptionPref('stalker_caption_bg', item.value);
              }}
              className={`flex items-center justify-between rounded px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none ${
                currentCaptionBg === item.value ? 'font-semibold text-blue-400' : 'text-gray-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-3.5 w-3.5 rounded border border-gray-500 shadow-sm"
                  style={{ backgroundColor: item.value }}
                />
                <span>{item.label}</span>
              </div>
              {currentCaptionBg === item.value && (
                <CheckIcon className="h-4 w-4 text-blue-400" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* CAST SUBMENU */}
      {activeSettingsMenu === 'cast' && (
        <div className="flex max-h-[250px] flex-col overflow-y-auto overflow-x-hidden">
          <AirPlayButton
            data-focusable="true"
            data-control="settings-item"
            onClick={() => {
              try {
                // If native webkit picker is directly available on the underlying video element
                const videoEl = document.querySelector('video') as any;
                if (videoEl && typeof videoEl.webkitShowPlaybackTargetPicker === 'function') {
                  videoEl.webkitShowPlaybackTargetPicker();
                }
              } catch (err) {
                console.warn('[SettingsMenu] Native AirPlay prompt error:', err);
              }
              setIsSettingsMenuOpen(false);
              setFocusedIndex(0);
            }}
            className="mb-1 flex w-full items-center justify-between rounded border-b border-gray-700/40 px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <div className="flex items-center space-x-2">
              <Airplay className="h-4 w-4 text-blue-400" />
              <span>AirPlay (Apple TV / Safari)</span>
            </div>
          </AirPlayButton>

          <GoogleCastButton
            data-focusable="true"
            data-control="settings-item"
            onClick={() => {
              setIsSettingsMenuOpen(false);
              setFocusedIndex(0);
            }}
            className="mb-1 flex w-full items-center justify-between rounded border-b border-gray-700/40 px-3 py-2 pb-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <div className="flex items-center space-x-2">
              <FaChromecast className="h-4 w-4 text-blue-400" />
              <span>Google Cast (Chromecast)</span>
            </div>
          </GoogleCastButton>

          {receivers && receivers.length > 0 ? (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            receivers.map((receiver: any) => (
              <button
                key={receiver.id}
                data-focusable="true"
                data-control="settings-item"
                onClick={() => {
                  handleCast(receiver.id);
                  setIsSettingsMenuOpen(false);
                  setFocusedIndex(0);
                }}
                className="flex items-center justify-between rounded px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
              >
                <span>{receiver.name}</span>
              </button>
            ))
          ) : (
            <div className="px-3 py-2 text-center text-sm text-gray-400">
              No other local screen apps found
            </div>
          )}
        </div>
      )}
    </div>
  );
});

SettingsMenu.displayName = 'SettingsMenu';
