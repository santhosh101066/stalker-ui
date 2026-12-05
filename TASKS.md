# Stalker UI v2 — UX, Controls & Seeking Improvement Tasks

## P0 — Critical Fixes (Seeking & Broken Controls)
- [x] **Fix VOD Seek Pipeline & Debounce** (`src/context/video/VideoContext.tsx`, `src/components/molecules/SeekOverlay.tsx`)
  - Remove duplicate `videoEl.currentTime` mutation when `remote.seek()` is available.
  - Guard `targetTime` clamping when `duration` is `0` or `NaN`.
  - Replace exponential `SEEK_LEVELS` (`[10, 30, 60, 180]`) with predictable linear accumulation (`+10s` per tap) and 250ms debounced seek commit so rapid taps don't thrash HLS/FFmpeg.
  - Add `hasUserSeekedRef` so async `getUserProgress()` restoration never overwrites a manual seek.
  - Stop auto-hiding `controlsVisible` on `Left`/`Right` seek when controls are already open.
  - Remove debug `console.log(seekOverlay)` in `SeekOverlay.tsx`.
- [x] **Fix `Escape`, `Space`, & Standard Desktop Shortcuts** (`src/components/organisms/player/usePlayerKeyNavigation.ts`)
  - Handle `Escape` (`27`) to close active modals/menus, hide controls, exit fullscreen, or navigate back.
  - Guard against intercepting `Backspace` / typing keys inside `<input>` and `<textarea>` elements.
  - Only call `e.stopPropagation()` when a key is actually handled by the player.
  - Add desktop shortcuts: `Space`/`K` (Play/Pause), `F` (Fullscreen), `M` (Mute), `J`/`L` (-10s/+10s), `0–9` (jump to 0%–90%).
- [x] **Fix TV `TVControls` & `SettingsMenu` D-Pad Navigation** (`src/components/organisms/player/usePlayerKeyNavigation.ts`, `VODControls.tsx`, `TVControls.tsx`)
  - Support `Left` (back to parent menu) and `Right` (enter submenu) in `SettingsMenu`.
  - Fix `TVControls` so `Down` hides controls and `Left`/`Right` when hidden reveal controls instead of accidentally zapping channels.
  - Add `data-focusable="true"` to mobile `More Options` buttons in `VODControls` and `TVControls`.

## P1 — Core UX & Navigation Improvements
- [ ] **Overhaul `useAppNavigation.ts` & Navigation State Management**
  - Replace the brittle `NavFrame` / `currentSeriesItem` / `isRestoringFromHistory` / `window.history` sync with a clean, predictable state machine or URL-driven router state.
  - Eliminate stale `currentSeriesItem` leaks across Movies/Series/TV, mixed series-in-movies edge cases, and duplicated playback resolution paths (`startPlayback` vs `playContinueWatching`).
- [ ] **Overhaul `useTVFocus.ts` for True 2D Spatial Navigation**
  - Replace flat `currentIndex ± 1` with row/bounding-rect spatial navigation so `Left`/`Right` clamp at row edges and `Up`/`Down` work accurately across grids with different column counts.
  - Include `isCategoriesOpen` in modal focus trapping and reduce focus debounce from `80ms` to `16–30ms`.
- [ ] **Fix Overlay Keyboard Traps** (`src/components/organisms/TvChannelList.tsx`, `src/components/organisms/EpisodeOverlay.tsx`)
  - Support `Escape` (`27`) to close overlays, include Close buttons in D-pad navigation, and add `PageUp`/`PageDown` fast scrolling.
- [ ] **Display Media Title & Episode Info in Player** (`src/components/organisms/TopBar.tsx`)
  - Show Movie Title or `Series Name • S1 E3: Episode Title` in `TopBar` (including on Tizen when controls are visible).
- [ ] **Add Playback Speed Control** (`src/components/molecules/SettingsMenu.tsx`)
  - Add a `Playback Speed` submenu (`0.5x`–`2x`) and `<` / `>` keyboard shortcuts.

## P2 — Polish & User-Friendliness
- [ ] **Declutter Primary Player UI** (`src/components/organisms/TopBar.tsx`, `src/components/molecules/SettingsMenu.tsx`)
  - Move `Copy Link` and `Stream Proxy` into an **Advanced / Diagnostics** submenu in `SettingsMenu`.
- [ ] **Add Desktop Volume Keys & Keyboard Help Overlay** (`src/components/organisms/player/usePlayerKeyNavigation.ts`)
  - Map `Up`/`Down` on desktop (when controls are hidden) to ±10% volume with a brief OSD indicator, and add a `?` shortcuts help modal.
- [ ] **Clean Up `VideoContext.tsx` Store Sync** (`src/context/video/VideoContext.tsx`)
  - Fix the dependency-less `useEffect` syncing `useVideoStore` on every render.
