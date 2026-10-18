---
name: stalker-series-detection
description: >-
  Guidelines and specifications for series, season, and episode detection across
  all content types (including series listed inside the movies section), progress
  tracking, touch controls, and video player fullscreen persistence in Stalker UI.
---

# Stalker UI: Series Detection, Playback & Controls Specifications

## 1. Universal Series & Episode Detection
In Stalker / Ministra portals and IPTV providers, series can appear in the **Series** tab OR inside the **Movies / VOD** section (e.g., as multi-part videos, series categorized under movies, or items with `is_series == 1`).

### Never rely solely on `contentType === 'series'`
Always check for series indicators:
```ts
export const isSeriesItem = (item: any, contentType?: string): boolean => {
  if (!item) return false;
  return Boolean(
    contentType === 'series' ||
    item.is_series == 1 ||
    item.is_series === true ||
    item.is_episode == 1 ||
    item.series_number !== undefined ||
    item.season_id !== undefined ||
    item.series_id !== undefined ||
    (Array.isArray(item.series) && item.series.length > 0)
  );
};
```

### When an item is recognized as a Series in Movies:
1. Treat clicking the item as entering a series/season hierarchy instead of directly streaming a single movie.
2. In `MainContentGrid`: If `context.movieId && !context.seasonId`, it is listing seasons (even if `contentType === 'movie'`). If `context.movieId && context.seasonId`, it is listing episodes.
3. In `VideoPlayer`: Derive `effectiveContentType = isSeriesPlayback ? 'series' : contentType`. This ensures:
   - Episode progression and auto-play logic activate.
   - Next/Prev episode buttons are visible.
   - Episode list overlays (`EpisodeOverlay`) can be opened.

---

## 2. Progress Tracking & Synchronization
1. **Dual Progress Storage**:
   - For any episode playback, persist progress to both:
     - The **Episode ID** (`mediaId` or `_episodeCardId`) so the episode card shows the exact watched progress percent.
     - The **Series ID** (`itemId`) so Continue Watching shows the series pointing to the active/next episode.
2. **Scoping Progress Matching**:
   - When matching an episode progress record in `MainContentGrid` or `EpisodeOverlay`, match by:
     - Exact episode ID match (`record.mediaId === ep.id` or `record.meta.id === ep.id` or `playbackFileId`), OR
     - `series_number` ONLY IF the record matches the same series (`record.meta.itemId === currentSeriesId` or `record.meta.series_id === currentSeriesId`).
   - Never match `sameEpNum` globally across different TV shows!

---

## 3. Video Player Controls & Touch Handling
1. **Inactive Controls (`!controlsVisible`) Must Not Intercept Clicks**:
   - When `controlsVisible === false`, all control overlay buttons, seekbars, and icons must have `pointer-events-none`.
   - The first tap anywhere on the video area toggles `controlsVisible = true`.
   - Controls only become interactive once they are fully visible.
2. **Next Episode Prompt Timing**:
   - The "Next Episode" button and notification must only show in the final 30–45 seconds of the episode (`dur - time <= 45` and `time / dur >= 0.95`), NEVER 5 minutes (300 seconds) prior.

---

## 4. Preserving Fullscreen Across Episode Transitions
1. Do not use dynamic keys that remount `<MediaPlayer>` when changing episodes (e.g. do not key on `streamUrl`). Let Vidstack update its `src` reactively.
2. If `document.fullscreenElement` is active during an episode switch, ensure fullscreen is maintained or re-asserted on the player container.
3. Background resolvers or loaders must not cause fullscreen loss or break DOM focus.

---

## 5. Architectural Code Limits
- Keep React component files modular and well under 500–800 lines.
- Extract complex sub-features (remote navigation, gesture handling, progress logic) into reusable hooks in `src/components/organisms/player/` or `src/hooks/`.
