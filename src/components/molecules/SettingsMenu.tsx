import React from 'react';
import { useVideoContext } from '@/context/video';
import type { SettingsMenuTab } from '@/context/video/VideoContextTypes';
import {
  ChevronRightIcon,
  CheckIcon,
  ChevronLeftIcon,
  X,
  Airplay,
  ShieldCheck,
  ShieldAlert,
  Maximize2,
  Gauge,
  Copy,
} from 'lucide-react';
import { FaChromecast } from 'react-icons/fa';

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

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
    qualities,
    selectedQuality,
    selectQuality,
    audioTracks,
    selectedAudioTrack,
    selectAudioTrack,
    captionTracks,
    selectedCaptionTrack,
    selectCaptionTrack,
    subtitleOffset = 0,
    adjustSubtitleOffset,
    setSubtitleOffset,
    setIsOnlineSubModalOpen,
    playbackRate,
    setPlaybackRate,
    promptGoogleCast,
    promptAirPlay,
    handleCopyLink,
    copied,
  } = useVideoContext();

  // Close menu on click outside
  React.useEffect(() => {
    if (!isSettingsMenuOpen) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        settingsMenuRef.current &&
        !settingsMenuRef.current.contains(event.target as Node)
      ) {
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

  // Escape / Tizen Return inside Settings Menu
  React.useEffect(() => {
    if (!isSettingsMenuOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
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
  }, [
    isSettingsMenuOpen,
    activeSettingsMenu,
    setActiveSettingsMenu,
    setIsSettingsMenuOpen,
    setFocusedIndex,
  ]);

  const handleMenuChange = (menuName: SettingsMenuTab) => {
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

  const activeQualityLabel =
    qualities.find((q) => q.id === selectedQuality)?.label || 'Auto';
  const activeCaptionLabel =
    captionTracks.find((c) => c.id === selectedCaptionTrack)?.label || 'Off';

  return (
    <div
      ref={settingsMenuRef}
      className="settings-menu-container custom-scrollbar absolute bottom-[calc(100%+12px)] right-0 z-50 flex max-h-[70vh] w-56 origin-bottom-right flex-col overflow-y-auto rounded-xl border border-white/10 bg-gray-950/95 p-1.5 text-xs text-gray-100 shadow-[0_12px_40px_rgba(0,0,0,0.85)] transition-all"
    >
      {/* MAIN MENU */}
      {activeSettingsMenu === 'main' && (
        <div className="flex flex-col space-y-1">
          <div className="border-b border-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Playback Settings
          </div>

          <button
            type="button"
            data-focusable="true"
            data-control="settings-item"
            onClick={() => handleMenuChange('quality')}
            className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10 focus:bg-white/15 focus:outline-none"
          >
            <span className="font-medium text-gray-200">Quality</span>
            <div className="flex items-center gap-1.5 text-gray-400">
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs font-medium text-gray-300">
                {activeQualityLabel}
              </span>
              <ChevronRightIcon className="h-4 w-4" />
            </div>
          </button>

          {audioTracks.length > 0 && (
            <button
              type="button"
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
            type="button"
            data-focusable="true"
            data-control="settings-item"
            onClick={() => handleMenuChange('subtitles')}
            className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10 focus:bg-white/15 focus:outline-none"
          >
            <span className="font-medium text-gray-200">Captions</span>
            <div className="flex items-center gap-1.5 text-gray-400">
              <span className="max-w-[90px] truncate rounded bg-white/10 px-1.5 py-0.5 text-xs font-medium text-gray-300">
                {activeCaptionLabel}
              </span>
              <ChevronRightIcon className="h-4 w-4" />
            </div>
          </button>

          <button
            type="button"
            data-focusable="true"
            data-control="settings-item"
            onClick={() => handleMenuChange('speed')}
            className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10 focus:bg-white/15 focus:outline-none"
          >
            <span className="font-medium text-gray-200">Playback Speed</span>
            <div className="flex items-center gap-1.5 text-gray-400">
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs font-medium text-gray-300">
                {playbackRate}x
              </span>
              <Gauge className="h-3.5 w-3.5" />
            </div>
          </button>

          <button
            type="button"
            data-focusable="true"
            data-control="settings-item"
            onClick={cycleFitMode}
            className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10 focus:bg-white/15 focus:outline-none"
          >
            <span className="font-medium text-gray-200">Aspect Ratio</span>
            <div className="flex items-center gap-1.5 text-gray-400">
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs font-medium capitalize text-gray-300">
                {fitMode || 'contain'}
              </span>
              <Maximize2 className="h-3.5 w-3.5" />
            </div>
          </button>

          <button
            type="button"
            data-focusable="true"
            data-control="settings-item"
            onClick={() => handleMenuChange('advanced')}
            className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10 focus:bg-white/15 focus:outline-none"
          >
            <span className="font-medium text-gray-200">Advanced</span>
            <ChevronRightIcon className="h-4 w-4 text-gray-400" />
          </button>

          <button
            type="button"
            data-focusable="true"
            data-control="settings-close"
            onClick={() => setIsSettingsMenuOpen(false)}
            className="mt-1 flex items-center justify-between rounded-lg border-t border-white/10 px-2.5 py-1.5 text-xs text-rose-400 transition-colors hover:bg-rose-500/10 focus:bg-rose-500/20 focus:outline-none"
          >
            <span className="font-medium">Close Menu</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* QUALITY SUBMENU */}
      {activeSettingsMenu === 'quality' && (
        <div className="flex max-h-[250px] flex-col overflow-y-auto overflow-x-hidden">
          <button
            type="button"
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('main')}
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>
          {qualities.map(({ id, label }) => (
            <button
              type="button"
              key={id}
              data-focusable="true"
              data-control="settings-item"
              onClick={() => {
                selectQuality(id);
                setIsSettingsMenuOpen(false);
                setFocusedIndex(0);
              }}
              className={`flex items-center justify-between gap-3 rounded px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none ${selectedQuality === id ? 'font-semibold text-blue-400' : 'text-gray-200'}`}
            >
              <span className="truncate">{label}</span>
              {selectedQuality === id && (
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
            type="button"
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('main')}
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>
          {audioTracks.map(({ id, label }) => (
            <button
              type="button"
              key={id}
              data-focusable="true"
              data-control="settings-item"
              onClick={() => {
                selectAudioTrack(id);
                setIsSettingsMenuOpen(false);
                setFocusedIndex(0);
              }}
              className={`flex items-center justify-between gap-3 rounded px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none ${selectedAudioTrack === id ? 'font-semibold text-blue-400' : 'text-gray-200'}`}
            >
              <span className="truncate">{label}</span>
              {selectedAudioTrack === id && (
                <CheckIcon className="h-4 w-4 shrink-0 text-blue-400" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* PLAYBACK SPEED SUBMENU */}
      {activeSettingsMenu === 'speed' && (
        <div className="flex max-h-[250px] flex-col overflow-y-auto overflow-x-hidden">
          <button
            type="button"
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('main')}
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>
          {SPEED_OPTIONS.map((rate) => (
            <button
              type="button"
              key={rate}
              data-focusable="true"
              data-control="settings-item"
              onClick={() => {
                setPlaybackRate(rate);
                setIsSettingsMenuOpen(false);
                setFocusedIndex(0);
              }}
              className={`flex items-center justify-between gap-3 rounded px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none ${playbackRate === rate ? 'font-semibold text-blue-400' : 'text-gray-200'}`}
            >
              <span>{rate === 1 ? 'Normal (1x)' : `${rate}x`}</span>
              {playbackRate === rate && (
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
            type="button"
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('main')}
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>

          <button
            type="button"
            data-focusable="true"
            data-control="settings-item"
            onClick={() => handleMenuChange('subtitles_style')}
            className="mb-2 flex items-center justify-between rounded bg-white/5 px-3 py-2 text-left font-medium text-blue-400 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <span>Caption Style</span>
            <ChevronRightIcon className="h-4 w-4" />
          </button>

          <button
            type="button"
            data-focusable="true"
            data-control="settings-item"
            onClick={() => {
              setIsOnlineSubModalOpen?.(true);
              setIsSettingsMenuOpen(false);
            }}
            className="mb-2 flex items-center justify-between rounded bg-emerald-500/15 px-3 py-2 text-left font-medium text-emerald-300 transition-colors hover:bg-emerald-500/25 focus:bg-emerald-500/25 focus:outline-none"
          >
            <span>Search Online (SubDL)</span>
          </button>

          <div className="mb-2 flex items-center justify-between rounded bg-white/5 px-2.5 py-1.5 text-xs">
            <span className="text-gray-300">Sync Offset</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Decrease subtitle offset by 0.5 seconds"
                onClick={() => adjustSubtitleOffset?.(-0.5)}
                className="rounded bg-white/10 px-2 py-0.5 font-semibold text-white hover:bg-white/20"
              >
                -0.5s
              </button>
              <button
                type="button"
                aria-label="Reset subtitle offset"
                onClick={() => setSubtitleOffset?.(0)}
                className="min-w-[42px] text-center tabular-nums text-emerald-300 hover:underline"
              >
                {subtitleOffset > 0 ? `+${subtitleOffset.toFixed(1)}s` : `${subtitleOffset.toFixed(1)}s`}
              </button>
              <button
                type="button"
                aria-label="Increase subtitle offset by 0.5 seconds"
                onClick={() => adjustSubtitleOffset?.(0.5)}
                className="rounded bg-white/10 px-2 py-0.5 font-semibold text-white hover:bg-white/20"
              >
                +0.5s
              </button>
            </div>
          </div>

          {captionTracks.map(({ id, label }) => {
            const isSelected = selectedCaptionTrack === id;
            return (
              <button
                type="button"
                key={id}
                data-focusable="true"
                data-control="settings-item"
                onClick={() => {
                  selectCaptionTrack(id);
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

      {/* CAPTION STYLE */}
      {activeSettingsMenu === 'subtitles_style' && (
        <div className="flex max-h-[250px] flex-col space-y-1 overflow-y-auto overflow-x-hidden">
          <button
            type="button"
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('subtitles')}
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>

          <button
            type="button"
            data-focusable="true"
            data-control="settings-item"
            onClick={() => handleMenuChange('subtitles_size')}
            className="flex items-center justify-between rounded px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <span>Size</span>
            <div className="flex items-center text-gray-400">
              <span className="mr-1 text-xs capitalize">{currentCaptionSize}</span>
              <ChevronRightIcon className="h-4 w-4" />
            </div>
          </button>

          <button
            type="button"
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
            type="button"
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

      {/* CAPTION SIZE */}
      {activeSettingsMenu === 'subtitles_size' && (
        <div className="flex max-h-[300px] flex-col overflow-y-auto overflow-x-hidden">
          <button
            type="button"
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('subtitles_style')}
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>

          {[
            { label: 'Small (11px)', value: 'small' },
            { label: 'Normal (13px)', value: 'normal' },
            { label: 'Large (18px)', value: 'large' },
            { label: 'Extra Large (24px)', value: 'extra-large' },
          ].map((item) => (
            <button
              type="button"
              key={item.value}
              data-focusable="true"
              data-control="settings-item"
              onClick={() => saveCaptionPref('stalker_caption_size', item.value)}
              className={`flex items-center justify-between rounded px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none ${
                currentCaptionSize === item.value
                  ? 'font-semibold text-blue-400'
                  : 'text-gray-200'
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

      {/* CAPTION COLOR */}
      {activeSettingsMenu === 'subtitles_color' && (
        <div className="flex max-h-[250px] flex-col overflow-y-auto overflow-x-hidden">
          <button
            type="button"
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
              type="button"
              key={item.value}
              data-focusable="true"
              data-control="settings-item"
              onClick={() => saveCaptionPref('stalker_caption_color', item.value)}
              className={`flex items-center justify-between rounded px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none ${
                currentCaptionColor === item.value
                  ? 'font-semibold text-blue-400'
                  : 'text-gray-200'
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

      {/* CAPTION BACKGROUND */}
      {activeSettingsMenu === 'subtitles_bg' && (
        <div className="flex max-h-[250px] flex-col overflow-y-auto overflow-x-hidden">
          <button
            type="button"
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
              type="button"
              key={item.value}
              data-focusable="true"
              data-control="settings-item"
              onClick={() => saveCaptionPref('stalker_caption_bg', item.value)}
              className={`flex items-center justify-between rounded px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none ${
                currentCaptionBg === item.value
                  ? 'font-semibold text-blue-400'
                  : 'text-gray-200'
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
          <button
            type="button"
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('main')}
            className="mb-2 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>

          <button
            type="button"
            data-focusable="true"
            data-control="settings-item"
            onClick={() => {
              promptAirPlay();
              setIsSettingsMenuOpen(false);
              setFocusedIndex(0);
            }}
            className="mb-1 flex w-full items-center justify-between rounded border-b border-gray-700/40 px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <div className="flex items-center space-x-2">
              <Airplay className="h-4 w-4 text-blue-400" />
              <span>AirPlay (Apple TV / Safari)</span>
            </div>
          </button>

          <button
            type="button"
            data-focusable="true"
            data-control="settings-item"
            onClick={() => {
              promptGoogleCast();
              setIsSettingsMenuOpen(false);
              setFocusedIndex(0);
            }}
            className="mb-1 flex w-full items-center justify-between rounded border-b border-gray-700/40 px-3 py-2 text-left transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <div className="flex items-center space-x-2">
              <FaChromecast className="h-4 w-4 text-blue-400" />
              <span>Google Cast (Chromecast)</span>
            </div>
          </button>

          {receivers && receivers.length > 0 ? (
            receivers.map((receiver: { id: string; name: string }) => (
              <button
                type="button"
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
            <div className="px-3 py-2 text-center text-xs text-gray-400">
              No other local screen apps found
            </div>
          )}
        </div>
      )}

      {/* ADVANCED SUBMENU */}
      {activeSettingsMenu === 'advanced' && (
        <div className="flex flex-col space-y-1">
          <button
            type="button"
            data-focusable="true"
            data-control="settings-back"
            onClick={() => handleMenuChange('main')}
            className="mb-1 flex items-center rounded border-b border-gray-700 px-3 py-2 transition-colors hover:bg-white/20 focus:bg-white/20 focus:outline-none"
          >
            <ChevronLeftIcon className="mr-1 h-4 w-4" />
            <span>Back</span>
          </button>

          <button
            type="button"
            data-focusable="true"
            data-control="settings-item"
            onClick={() => setUseProxy(!useProxy)}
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
            type="button"
            data-focusable="true"
            data-control="settings-item"
            onClick={handleCopyLink}
            className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10 focus:bg-white/15 focus:outline-none"
          >
            <span className="font-medium text-gray-200">
              {copied ? 'Stream URL Copied!' : 'Copy Stream URL'}
            </span>
            <Copy className="h-4 w-4 text-gray-400" />
          </button>
        </div>
      )}
    </div>
  );
});

SettingsMenu.displayName = 'SettingsMenu';
