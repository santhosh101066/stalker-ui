# Frontend Architecture (`stalker-ui-v2`)

## 1. Directory & Component Structure (`src/`)
Follows an Atomic Design layout:
* **`components/atoms/`:** `Icons.tsx`, `LoadingSpinner.tsx`
* **`components/molecules/`:** `MediaCard.tsx`, `EpisodeCard.tsx`, `TvChannelListCard.tsx`, `SeekOverlay.tsx`, `CenterControlsOverlay.tsx`, `BufferingOverlay.tsx`, `VolumeControl.tsx`, `SettingsMenu.tsx`, `ConfirmationModal.tsx`, `ErrorReportModal.tsx`, `FeedbackModal.tsx`, `WhatsNewModal.tsx`
* **`components/organisms/`:** `Header.tsx`, `MainContentGrid.tsx`, `ContinueWatching.tsx`, `WelcomeCarousel.tsx`, `CategorySelector.tsx`, `DetailModal.tsx`, `TvChannelList.tsx`, `EpisodeOverlay.tsx`, `VideoPlayer.tsx`, `VideoPlayerContent.tsx`, `VODControls.tsx`, `TVControls.tsx`, `TopBar.tsx`, `Admin.tsx`, `ServerConnectionGuard.tsx`
* **`components/pages/`:** `Home.tsx`, `Login.tsx`, `Verify.tsx`
* **`context/` & `stores/`:**
  * `AuthContext.tsx` + `useAuthStore.ts` (JWT session, user profile, preferences)
  * `SocketContext.tsx` + `useSocketStore.ts` (Socket.IO connection, cast receivers, remote cast commands)
  * `VideoContext.tsx` + `useVideoStore.ts` (Vidstack player ref, HLS config/recovery, seek state, EPG live state, progress save/restore, next/prev episode)

## 2. Core Data & Navigation Hooks
* **`useMediaLibrary.ts`:** Manages `contentType` (`'movie' | 'series' | 'tv'`), `context` (`category`, `movieId`, `seasonId`, `search`, `page`, `sort`), `items`, `channelGroups`, `vodCategories`, `epgData`, `favorites`, `recentChannels`, and `progressRecords`.
* **`useAppNavigation.ts`:** Manages drill-down history (`NavFrame[]`), `window.history` `popstate` sync, `currentSeriesItem`, `DetailModal` triggering, `playContinueWatching`, and `startPlayback` stream resolution.
  * *Known technical debt (tracked in `TASKS.md` P1):* `NavFrame[]` + `window.history` + `isRestoringFromHistory` + `currentSeriesItem` state sync is brittle; planned for replacement with a unified router/state machine.

### Playback Resolution Rules (`startPlayback`)
1. **Live TV (`contentType === 'tv'` or `item.tv_genre_id`):** Builds `/live.m3u8?cmd=...&id=...` (plus `start_time`/`end_time` for catchup) and wraps non-portal URLs in `/api/proxy`.
2. **Episodes (`isEpisode`):** Uses `item.cmd` if present, otherwise fetches via `getSeries` (or `getMedia` if inside Movies) matching `effectiveEpisodeId` / `series_number`, then calls `getMovieUrl`.
3. **Standalone Movies (`isInsideMovieCategory || item.is_playable_movie`):**
   * On Stalker portals (`isPortal === true`), queries `getMedia({ movieId: item.id })` **first** to obtain the child `movieFile.id` before calling `getMovieUrl`, avoiding the Stalker `/media/file_<movie_id>.mpg` ID-collision bug.
   * On non-portal providers (`!isPortal`), uses `item.cmd` directly via `/api/proxy`.

## 3. Video Player & Controls (`VideoPlayerContent.tsx`)
Uses `@vidstack/react` (`<MediaPlayer keyDisabled={true}>`) with `hls.js` (`isHLSProvider`) and custom overlays:
* **Seek Pipeline (`VideoContext.tsx`):** `handleSkipButtonClick` accumulates `±10s` offsets in `SeekOverlay` and debounces the actual `remote.seek()` commit by 250ms to prevent FFmpeg/HLS restart thrashing. `hasUserSeekedRef` prevents async `getUserProgress()` restoration from overwriting manual seeks.
* **HLS Recovery (`VideoContext.tsx`):** Handles `bufferStalledError`, `bufferNudgeOnStall`, and `bufferSeekOverHole` by nudging `videoEl.currentTime` across buffer gaps, and retries fatal `networkError` / `mediaError` up to 3 times with backoff.
* **Subtitles:** Fetches `/api/media/info` for progressive files (`.mp4`, `.mkv`, `.avi`, etc.), renders `<Track>` elements from `/api/media/subtitle`, and auto-selects English or the first available track via `AutoEnableCaptions` (respecting `localStorage.stalker_captions_enabled`).

## 4. Dual Input System (TV D-Pad & Desktop Keyboard)
1. **Browsing Mode (`useTVFocus.ts`):**
   * Active when `streamUrl` is `null`.
   * Caches `[data-focusable="true"]` elements via `MutationObserver` and swaps `.focused` classes.
   * Registers Tizen hardware keys (`MediaPlay`, `MediaPause`, `MediaFastForward`, `MediaRewind`, `ChannelUp`/`Down`, Color keys).
2. **Player Mode (`usePlayerKeyNavigation.ts` & `usePlayerGestures.ts`):**
   * Active when `VideoPlayer` is mounted.
   * **Desktop shortcuts:** `Space`/`K` (Play/Pause), `F` (Fullscreen), `M` (Mute), `J`/`L` (-10s/+10s), `0–9` (0%–90% seek), `Escape`/`Backspace` (close modal -> hide controls -> exit fullscreen -> back).
   * **TV D-Pad:** Navigates `VODControls`, `TVControls`, `SettingsMenu` (`Left` back / `Right` enter), and delegates to `TvChannelListRef` / `EpisodeOverlayRef` when overlays are open.
   * **Touch / Pointer Gestures:** Double-tap left/right (±10s), double-tap center (fullscreen), long-press hold anywhere (2x playback speed).

## 5. Smart TV (Samsung Tizen) Optimizations
* `isTizenDevice()` adds `body.tizen-device`, disabling CSS transitions/animations (`src/index.css`) to prevent UI flicker on low-spec TV engines.
* Disables `hls.js` Web Workers (`enableWorker: !isTizen`) and caps buffer lengths (`maxBufferLength: 20`, `maxMaxBufferLength: 40`) to conserve TV memory.
* Defaults `useProxy` to `false` on Tizen so the TV hardware decoder can stream directly when supported.
* `TvChannelList` uses a 50-item virtual window (`WINDOW_SIZE = 50`) so large channel lists don't freeze the DOM.
