# Stalker Application Architecture & Documentation

This documentation covers the full-stack **Stalker IPTV & VOD Player** across both repositories:

| Layer | Repository | Tech Stack | Role |
| :--- | :--- | :--- | :--- |
| **Frontend UI** | `stalker-ui-v2` | React 19, TypeScript, Vite, Tailwind CSS, Vidstack (`@vidstack/react`), `hls.js`, Zustand, Socket.IO Client | Web, Mobile PWA, and Samsung Tizen Smart TV client |
| **Backend Server** | `stalker-m3u-server` | Node.js, TypeScript, Hapi.js, Sequelize (SQLite), FFmpeg/FFprobe, `node-cache`, Socket.IO | Stalker/Xtream provider adapter, auth/user DB, caching, HLS transcoding, and stream proxy |

## Documentation Index

1. **[Backend Architecture](./BACKEND_ARCHITECTURE.md)** — Hapi server startup, `IProvider` abstraction (`StalkerAPI` & `XtreamClient`), SQLite models, caching, and streaming/transcoding pipelines.
2. **[API & Response Reference](./API_ENDPOINTS.md)** — All REST endpoints, query/body parameters, exact JSON response shapes, and Socket.IO events.
3. **[Frontend Architecture](./FRONTEND_ARCHITECTURE.md)** — React component structure, `VideoContext` / `useAppNavigation` / `useMediaLibrary` flows, TV D-pad & desktop keyboard input systems, and Tizen optimizations.

## High-Level Data & Streaming Flow

```mermaid
flowchart LR
  UI["stalker-ui-v2 (Web / PWA / Tizen TV)"] -->|REST + JWT| Hapi["stalker-m3u-server (Hapi.js)"]
  UI <-->|WebSocket| Socket["SocketService (Casting & Logs)"]
  Hapi --> DB["SQLite (Sequelize: Users, Progress, Profiles, ContentCache)"]
  Hapi --> Provider{"IProvider"}
  Provider -->|type: stalker| Stalker["Stalker Portal API (stalker.ts)"]
  Provider -->|type: xtream| Xtream["Xtream Codes API (xtream-client.ts)"]
  UI -->|Live HLS| LiveProxy["/live.m3u8 & /player/{id} (live.ts)"]
  UI -->|VOD Direct / Proxy| StreamProxy["/api/proxy & /api/proxy/stream (proxy.ts)"]
  UI -->|Transcoded VOD + Subtitles| FFmpeg["/api/media/hls/* (hls.ts + FFmpeg)"]
```
