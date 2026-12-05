# Backend Architecture (`stalker-m3u-server`)

## 1. Server Startup & Request Lifecycle (`src/server.ts`)
1. Loads `.env` (and optional persistent `.env` next to `DATABASE_PATH` for Docker deployments).
2. Calls `initDB()` (`src/db/index.ts`) to connect SQLite, run inline schema migrations, and sync all 11 Sequelize models.
3. Runs `migrateToProfiles()` and `loadActiveProfileFromDB()`, then `serverManager.initProvider()` to instantiate the active `IProvider` (`StalkerAPI` or `XtreamClient`).
4. Initializes `SocketService` (`socketService.init(server.listener)`) on the Hapi HTTP listener.
5. Registers `@hapi/inert` and all route modules (`playlist`, `live`, `config`, `profiles`, `stalkerV2`, `proxy`, `portalProxy`, `xtream`, `hls`, `vod`, `auth`, `user`, `userManagement`).
6. Registers a global `onPreHandler` JWT auth interceptor:
   * **Unauthenticated / Bypassed paths:** Non-`/api/` & non-`/v2/` routes, `/api/auth/*`, `/api/images/*`, `/api/proxy*`, `/api/media/*`, `/api/vod/*`, `/api/user/report-error`, `/api/clear-cache`, `/api/v2/download`, `/live.m3u8`, `/player/*`, `/live/*`, `/movie/*`, `/series/*`, `/portal/proxy`.
   * **All other `/api/*` routes:** Require a valid JWT (`authCheck(request)`), attaching the decoded user payload to `request.plugins.user`.
7. Catch-all route `/{param*}` serves persistent `/uploads/*` from `data/uploads/` and falls back to `public/index.html` for SPA client-side routing.

## 2. Provider Abstraction (`src/interfaces/Provider.ts`)
`serverManager` holds the active `IProvider` implementation:
* **`StalkerAPI` (`src/utils/stalker.ts`):** Communicates with Stalker Middleware portals (`portal.php` / `server/load.php`) using MAC-address handshake, bearer token refresh, and watchdog heartbeats (`setActiveChannel`, `startWatchdog(25)`).
* **`XtreamClient` (`src/utils/xtream-client.ts`):** Implements the same `IProvider` interface (`getChannelGroups`, `getChannels`, `getMoviesGroups`, `getMovies`, `getMovieLink`, `getSeriesGroups`, `getSeries`, `getSeriesLink`, `getEPG`) against Xtream Codes `player_api.php`.

### Critical Stalker Portal Quirk (`getMovieLink`)
In `src/utils/stalker.ts`:
```ts
const hardcodedCmd = `/media/file_${id}.mpg`;
const primaryCmd = initialConfig.nativeCmd ? (cmd || hardcodedCmd) : (hardcodedCmd || cmd);
```
Stalker `create_link` expects **`id` to be the child file ID** (returned by `getMovies({ movieId })`), **not** the top-level movie ID. Passing a top-level movie ID directly into `getMovieLink` causes the portal to resolve `/media/file_<movie_id>.mpg`, which can return a completely unrelated movie or serial episode.

## 3. Database Models (`src/db/index.ts` & `src/models/`)
SQLite via `sequelize-typescript`:
* **`User`:** Accounts, password hash/salt, role (`admin` / `user`), `allowAdult`, `avatarUrl`, `preferences` (JSON), `resetToken`.
* **`DeviceCode`:** Short codes for TV QR/device pairing (`/api/auth/device/code` -> `authorize` -> `poll`).
* **`UserProgress`:** Per-user, per-profile playback resume timestamps, completion flags, and metadata (`meta` JSON).
* **`ConfigProfile`:** Multiple saved Stalker/Xtream provider configurations with one active profile.
* **`SystemConfig`:** Global settings (admin password, carousel slides, SMTP/AI config).
* **`ContentCache`:** 4-hour DB cache (`CACHE_DURATION_MS = 4 * 60 * 60 * 1000`) keyed by `(profileId, cacheKey)` for `/api/v2/movies` and `/api/v2/series` (bypassed when `search` is non-empty).
* **`Channel` & `Genre`:** Persisted channel and genre lists per profile.
* **`EpgCache`:** Cached XMLTV / Stalker EPG data.
* **`Token`:** Persisted Stalker portal auth tokens.
* **`ErrorReport`:** User-submitted playback issue reports and screenshots.

## 4. Streaming & Transcoding Pipelines

| Pipeline | Route File | Purpose | Key Mechanics |
| :--- | :--- | :--- | :--- |
| **Live TV HLS Proxy** | `src/routes/live.ts` | `/live.m3u8` & `/player/{resourceId}` | Resolves stream via `cmdPlayerV2` (120s `streamLinkCache`), rewrites `.m3u8` segment URLs to signed `/player/{id}` endpoints, maintains a 60-segment sliding map, and performs **in-place token renewal** (`refreshStreamTokenOnly`) on upstream `403`/`404`/timeout without resetting the client's HLS window. |
| **VOD / Generic Proxy** | `src/routes/proxy.ts` | `/api/proxy` & `/api/proxy/stream` | Streams binary media (`.mp4`, `.mkv`, `.ts`, etc.) with `Range` header forwarding for seeking, or rewrites `.m3u8` playlists. |
| **VOD HLS Transcoder** | `src/routes/hls.ts` | `/api/media/hls/*`, `/api/media/info`, `/api/media/subtitle` | Probes streams with `ffprobe` (cached 6h), exposes multi-audio & VTT subtitle tracks, and spawns segmented FFmpeg HLS sessions (`SEGMENT_DURATION = 6s`) with restart-on-seek (`isRestarting` race guard). |
| **Direct VOD Proxy** | `src/routes/vod.ts` | `/api/vod/play` | Resolves `cmd` via `getChannelLink` and proxies video with `Range` support. |

## 5. Real-Time Casting & Logging (`src/services/SocketService.ts`)
Socket.IO server managing connected `receiver` (TV/display) and `controller` (mobile/desktop) devices:
* Tracks devices in memory (`id`, `socketId`, `name`, `type`, `clientType`, `ip`).
* Broadcasts `receivers_list` and active user counts.
* Relays `cast_command` -> `receive_cast_command` between controllers and target receivers.
* Streams server logs to clients in the `logging` room.
