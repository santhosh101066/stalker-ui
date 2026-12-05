# API & Response Reference (`stalker-m3u-server`)

All `/api/v2/*` and `/api/user/*` endpoints require `Authorization: Bearer <accessToken>` unless noted.

---

## 1. Media & Stalker V2 Endpoints (`src/routes/stalkerV2.ts`)

### `GET /api/v2/groups`
Returns live TV channel groups (filtered by user `allowAdult` unless `?all=true`).
* **Response:** `Array<{ id: string, title: string, alias?: string, censored?: number }>`

### `GET /api/v2/channels`
Returns live TV channels for the active profile.
* **Response:** `Array<{ id: string, name: string, number: string, cmd: string, tv_genre_id: string, screenshot_uri?: string, isPortal?: boolean }>`

### `GET /api/v2/movie-groups` & `GET /api/v2/series-groups`
Returns VOD category lists for Movies and Series respectively.
* **Response:** `Array<{ id: string, title: string, alias?: string, censored?: number }>`

### `GET /api/v2/movies` & `GET /api/v2/series`
Paginated VOD catalog, season list, or episode list (14 items per page, 4h SQLite `ContentCache` when `search` is empty).
* **Query Params:**
  * `category`: Genre ID or `"*"` (if `category=0 && movieId=0`, redirects to `/api/v2/movie-groups` or `/api/v2/series-groups`).
  * `movieId`: Set when drilling into a series/multi-file movie to fetch seasons or child files.
  * `seasonId`: Set when drilling into a season to fetch episodes.
  * `episodeId`: Optional episode filter.
  * `page`: 1-based page number.
  * `search`: Search query string (bypasses `ContentCache`).
  * `sort`: `"added"` (default) or `"alphabetic"` (`name`).
* **Response:**
```json
{
  "success": true,
  "page": 1,
  "pageAtaTime": 1,
  "total_items": 140,
  "actual_length": 14,
  "total_loaded": 14,
  "errors": false,
  "isPortal": true,
  "data": [
    {
      "id": "12345",
      "name": "Example Title",
      "title": "Example Title",
      "cmd": "/media/12345.mpg",
      "screenshot_uri": "/stalker_portal/misc/logos/...",
      "is_series": 0,
      "is_season": false,
      "is_episode": 0,
      "series_number": 1
    }
  ]
}
```
* **Context Mapping Rules Applied by Backend:**
  * `isSeasonContext` (`!!seasonId && !episodeId`) or `!!item.series_number` -> sets `is_episode: 1`.
  * `isSeriesContext` (`!!movieId && !seasonId && !episodeId`) and `!isEpisode` -> sets `is_season: true`.
  * On `/api/v2/series` top-level list (`!movieId && !seasonId && !episodeId`), filters to items with `is_series == 1` or non-empty `series` array.

### `GET /api/v2/movie-link`
Resolves a playable VOD stream URL (or download URL when `download=1`).
* **Query Params:** `id` (file ID for Stalker portals), `cmd`, `series` (episode number or `""`), `download` (`0` or `1`).
* **Response:**
```json
{
  "js": {
    "id": "67890",
    "cmd": "ffmpeg http://upstream.example.com/vod/movie.mp4"
  }
}
```
*(Note: Some providers return `{ cmd: "https://..." }` at the top level instead of `js.cmd`; the UI checks `linkData?.js?.cmd || linkData?.cmd`.)*

### `GET /api/v2/channel-link`
Resolves a live TV channel stream URL.
* **Query Params:** `cmd`
* **Response:** `{ js: { cmd: "http://..." } }`

### `GET /api/v2/epg`
Returns EPG program schedules keyed by channel ID.
* **Query Params:** `channelIds` (comma-separated IDs, optional)
* **Response:** `{ timestamp: number, data: Record<string, EPG_List[]> }`

### `GET /api/v2/expiry`, `GET /api/v2/get-token`, `POST /api/v2/clear-tokens`
Provider account expiry date, manual token fetch, and token/cache reset.

### `GET /api/images/{slug*}`
Proxies channel/movie poster images from the upstream Stalker portal (unauthenticated).

---

## 2. Streaming & Media Endpoints (Unauthenticated)

| Endpoint | Purpose |
| :--- | :--- |
| `GET /live.m3u8?cmd=...&id=...&start_time=...&end_time=...` | Serves rewritten HLS playlist for Live TV (or catchup when `start_time`/`end_time` are present) and triggers Stalker channel watchdog. |
| `GET /player/{resourceId}` | Signed segment proxy for `/live.m3u8` with automatic in-place token renewal on upstream 403/404. |
| `GET /api/proxy?url=<base64>&ref=<base64>` | Smart proxy: streams binary media directly with `Range` support, or rewrites `.m3u8` playlists. |
| `GET /api/proxy/stream?url=<base64>&ref=<base64>` | Direct byte-range streaming proxy with `Access-Control-Allow-Origin: *`. |
| `GET /api/media/info?url=<base64>` | Runs `ffprobe` and returns `{ duration, audio: MediaTrack[], subtitles: MediaTrack[] }`. |
| `GET /api/media/hls/master.m3u8?url=<base64>` | Starts/reuses an FFmpeg HLS transcoding session and returns master playlist. |
| `GET /api/media/hls/session/{sessionId}/{file}` | Serves transcoded playlists and `.ts` segments; seeks restart FFmpeg at target segment. |
| `GET /api/media/subtitle?url=<base64>&track=<index>` | Extracts embedded subtitle track as WebVTT. |

---

## 3. Auth, User & Admin Endpoints

* **Auth (`src/routes/auth.ts`):** `POST /api/auth/login`, `POST /api/auth/signup`, `POST /api/auth/google`, `POST /api/auth/refresh`, `POST /api/auth/device/code`, `POST /api/auth/device/poll`, `POST /api/auth/device/authorize`, `POST /api/auth/forgot-password`.
* **User (`src/routes/user.ts`):** `GET /api/user/profile`, `PUT /api/user/preferences`, `GET /api/user/progress`, `PUT /api/user/progress`, `DELETE /api/user/progress/{mediaId}`, `POST /api/user/clear-history`, `POST /api/user/avatar`, `POST /api/user/report-error`, `POST /api/user/feedback`.
* **Profiles (`src/routes/profiles.ts`):** `GET/POST /api/profiles`, `GET/PUT/DELETE /api/profiles/{id}`, `POST /api/profiles/{id}/activate|enable|disable`.
* **Admin (`src/routes/userManagement.ts`, `src/routes/config.ts`):** `GET/POST/PUT/DELETE /api/admin/users`, `GET/PATCH/DELETE /api/admin/error-reports`, `GET/POST /api/config`, `GET/POST /api/carousel`, `POST /api/clear-cache`.

---

## 4. Socket.IO Events (`SocketService.ts`)

| Direction | Event | Payload |
| :--- | :--- | :--- |
| Client -> Server | `register` | `{ id, name, type: "receiver" \| "controller", clientType }` |
| Client -> Server | `get_receivers` | — |
| Server -> Client | `receivers_list` | `Device[]` (active receivers) |
| Client -> Server | `cast_command` | `{ targetDeviceId, command, payload }` |
| Server -> Receiver | `receive_cast_command` | `{ command, payload, from }` |
| Client -> Server | `start_logging` / `stop_logging` | Joins/leaves `logging` room for live server log streaming |
