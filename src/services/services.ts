/* eslint-disable @typescript-eslint/no-explicit-any */
import type { EPG_List, MediaItem, ChannelGroup } from '@/types';
import { api, BASE_URL, type ApiResponse } from '@/services/api';

export const API_PATHS = {
  MOVIES: '/v2/movies',
  SERIES: '/v2/series',
  MOVIE_LINK: '/v2/movie-link',
  CHANNELS: '/v2/channels',
  CHANNEL_LINK: '/v2/channel-link',
  EPG: '/v2/epg',
  CHANNEL_GROUPS: '/v2/groups',
  EXPIRY: '/v2/expiry',
  CAROUSEL: '/carousel',
  MOVIE_GROUPS: '/v2/movie-groups',
  SERIES_GROUPS: '/v2/series-groups',
};

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  total_items: number;
  isPortal?: boolean;
}

export const getMedia = async (
  params: Record<string, any>,
  signal?: AbortSignal
): Promise<PaginatedResponse<MediaItem>> => {
  const response = (
    await api.get<PaginatedResponse<MediaItem>>(API_PATHS.MOVIES, {
      params,
      signal,
    })
  ).data;
  if (!response) {
    throw new Error('No response data received from media API.');
  }

  return response;
};
export const getSeries = async (
  params: Record<string, any>,
  signal?: AbortSignal
): Promise<PaginatedResponse<MediaItem>> => {
  const response = (
    await api.get<PaginatedResponse<MediaItem>>(API_PATHS.SERIES, {
      params,
      signal,
    })
  ).data;
  if (!response) {
    throw new Error('No response data received from series API.');
  }

  return response;
};

export const getChannels = async (
  signal?: AbortSignal
): Promise<PaginatedResponse<MediaItem>> => {
  const response = (await api.get<MediaItem[]>(API_PATHS.CHANNELS, { signal }))
    .data;
  if (!response || !Array.isArray(response)) {
    throw new Error('No response data received from channels API.');
  }

  return {
    data: response,
    page: 1,
    total_items: response.length,
  };
};

export const getChannelGroups = async (
  all: boolean = false,
  signal?: AbortSignal
): Promise<PaginatedResponse<ChannelGroup>> => {
  const params: Record<string, any> = {};
  if (all) {
    params.all = 'true';
  }

  const response = (
    await api.get<ChannelGroup[]>(API_PATHS.CHANNEL_GROUPS, { params, signal })
  ).data;
  if (!response || !Array.isArray(response)) {
    throw new Error('No response data received from channel groups API.');
  }

  return {
    data: response,
    page: 1,
    total_items: response.length,
  };
};

export const getMovieCategories = async (
  signal?: AbortSignal
): Promise<PaginatedResponse<ChannelGroup>> => {
  const response = (
    await api.get<any>(API_PATHS.MOVIE_GROUPS, {
      signal,
    })
  ).data;
  if (!response) {
    throw new Error('No response data received from movie groups API.');
  }
  const rawData = response.data || response;
  const groupsList = Array.isArray(rawData) ? rawData : [];
  return {
    data: groupsList.map((g: any) => ({
      id: String(g.id),
      title: String(g.title || g.name || ''),
    })),
    page: 1,
    total_items: groupsList.length,
  };
};

export const getSeriesCategories = async (
  signal?: AbortSignal
): Promise<PaginatedResponse<ChannelGroup>> => {
  const response = (
    await api.get<any>(API_PATHS.SERIES_GROUPS, {
      signal,
    })
  ).data;
  if (!response) {
    throw new Error('No response data received from series groups API.');
  }
  const rawData = response.data || response;
  const groupsList = Array.isArray(rawData) ? rawData : [];
  return {
    data: groupsList.map((g: any) => ({
      id: String(g.id),
      title: String(g.title || g.name || ''),
    })),
    page: 1,
    total_items: groupsList.length,
  };
};

export interface CarouselSlide {
  id?: string;
  title?: string;
  description?: string;
  imageUrl?: string;
  mobileImageUrl?: string;
  tabletImageUrl?: string;
  actionType: 'none' | 'play' | 'details';
  mediaType?: 'movie' | 'series' | 'tv';
  mediaId?: string;
  order: number;
  badge?: string;
  progressPercent?: number;
  isAuto?: boolean;
  mediaItem?: MediaItem;
}

export const getCarouselSlides = async (
  signal?: AbortSignal
): Promise<CarouselSlide[]> => {
  const response = (
    await api.get<CarouselSlide[]>(API_PATHS.CAROUSEL, { signal })
  ).data;
  return response || [];
};

export const saveCarouselSlides = async (
  slides: CarouselSlide[]
): Promise<{ success: boolean; message?: string }> => {
  const response = (
    await api.post<{ success: boolean; message?: string }>(
      API_PATHS.CAROUSEL,
      slides
    )
  ).data;
  return response;
};

export const refreshAutoCarousel = async (): Promise<{
  success: boolean;
  started?: boolean;
  slides?: CarouselSlide[];
}> => {
  const response = await api.post<{
    success: boolean;
    started?: boolean;
    slides?: CarouselSlide[];
  }>('/admin/carousel/refresh');
  return response.data;
};

export interface AiIssueDiagnosis {
  isValidBug: boolean;
  summary: string;
  quickFixSteps: string[];
  shouldSubmitReport: boolean;
}

export const diagnoseIssueWithAi = async (payload: {
  errorTitle: string;
  errorDescription: string;
  mediaInfo?: Record<string, unknown> | null;
}): Promise<AiIssueDiagnosis> => {
  const response = await api.post<{
    success: boolean;
    diagnosis: AiIssueDiagnosis;
  }>('/ai/diagnose-issue', payload);
  return response.data.diagnosis;
};

export const getMovieUrl = async (
  params: Record<string, any> = {},
  signal?: AbortSignal
) => (await api.get(API_PATHS.MOVIE_LINK, { params, signal })).data;
export const getChannelUrl = async (cmd: string, signal?: AbortSignal) =>
  (await api.get(API_PATHS.CHANNEL_LINK, { params: { cmd }, signal })).data;
export const getEPG = async (
  channelIds?: string[] | string,
  signal?: AbortSignal
): Promise<
  ApiResponse<{
    timestamp: number;
    data: Record<string, EPG_List[]>;
  }>
> => {
  const params: Record<string, any> = {};
  if (channelIds) {
    params.channelIds = Array.isArray(channelIds) ? channelIds.join(',') : channelIds;
  }
  return await api.get(API_PATHS.EPG, { params, signal });
};

export const getExpiry = async (): Promise<{
  success: boolean;
  expiry: string | null;
}> =>
  (await api.get<{ success: boolean; expiry: string | null }>(API_PATHS.EXPIRY))
    .data;

export const uploadFile = async (
  file: File
): Promise<{ success: boolean; url?: string; error?: string }> => {
  const formData = new FormData();
  formData.append('file', file);

  try {
    // Ippo clean-aa unga api pattern mapping direct fallback execute aagum! 🚀
    const response = await api.post<{
      success: boolean;
      url?: string;
      error?: string;
    }>('/upload', formData);

    return response.data;
  } catch (err: any) {
    console.error('File upload failed:', err);
    return {
      success: false,
      error: err.message || 'Upload failed',
    };
  }
};

export interface ProgressRecord {
  userId?: number;
  mediaId: string;
  progress: number;
  completed: boolean;
  meta: Record<string, any>;
  updatedAt?: string;
}

let progressInFlight: Promise<ProgressRecord[]> | null = null;
let lastProgressFetchTime = 0;
let cachedProgress: ProgressRecord[] | null = null;

export const getUserProgress = async (forceFresh = false): Promise<ProgressRecord[]> => {
  const now = Date.now();
  if (!forceFresh && cachedProgress && now - lastProgressFetchTime < 2000) {
    return cachedProgress;
  }
  if (progressInFlight) {
    return progressInFlight;
  }

  progressInFlight = (async () => {
    try {
      const response = await api.get<ProgressRecord[]>('/user/progress');
      cachedProgress = response.data || [];
      lastProgressFetchTime = Date.now();
      return cachedProgress;
    } finally {
      progressInFlight = null;
    }
  })();

  return progressInFlight;
};

export const saveUserProgress = async (
  mediaId: string,
  progress: number,
  completed: boolean,
  meta?: Record<string, any>
): Promise<{ success: boolean }> => {
  cachedProgress = null;
  const response = await api.put<{ success: boolean }>('/user/progress', {
    mediaId,
    progress,
    completed,
    meta,
  });
  return response.data;
};

export const deleteUserProgress = async (
  mediaId: string
): Promise<{ success: boolean }> => {
  cachedProgress = null;
  const response = await api.delete<{ success: boolean }>(
    `/user/progress/${encodeURIComponent(mediaId)}`
  );
  return response.data;
};

export const clearUserProgress = async (): Promise<{ success: boolean }> => {
  const response = await api.post<{ success: boolean }>('/user/clear-history');
  return response.data;
};

export interface ReportErrorPayload {
  errorTitle?: string;
  errorMessage?: string;
  userComments?: string;
  mediaInfo?: {
    title?: string;
    type?: string;
    id?: string | number;
    streamUrl?: string;
    category?: string;
    provider?: string;
  };
  deviceInfo?: {
    userAgent?: string;
    platform?: string;
    isTizen?: boolean;
    appUrl?: string;
  };
}

export const reportErrorToAdmin = async (
  payload: ReportErrorPayload
): Promise<{ success: boolean; message?: string }> => {
  const response = await api.post<{ success: boolean; message?: string }>(
    '/user/report-error',
    payload
  );
  return response.data;
};

export const clearServerCache = async (): Promise<{ success: boolean; message?: string }> => {
  const response = await api.post<{ success: boolean; message?: string }>(
    '/clear-cache'
  );
  return response.data;
};

export interface CatalogStatusResponse {
  success: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
  counts: {
    movies: number;
    series: number;
    episodes: number;
  };
  backfill?: {
    moviePage: number;
    seriesPage: number;
    movieDone: boolean;
    seriesDone: boolean;
  };
  progress?: {
    phase: 'movie' | 'series' | 'episodes' | null;
    mode: 'incremental' | 'full' | null;
    currentPage: number;
    totalPages: number;
    pagesSyncedThisRun: number;
    newItemsThisRun: number;
    percent: number;
  };
}

export const getCatalogStatus = async (
  signal?: AbortSignal
): Promise<CatalogStatusResponse> => {
  const response = await api.get<CatalogStatusResponse>('/v2/catalog/status', {
    signal,
  });
  return response.data;
};

export const triggerCatalogSync = async (
  mode: 'incremental' | 'full' = 'incremental'
): Promise<{ success: boolean; started?: boolean; skipped?: boolean }> => {
  const response = await api.post<{
    success: boolean;
    started?: boolean;
    skipped?: boolean;
  }>('/v2/catalog/sync', { mode });
  return response.data;
};

export interface FeedbackPayload {
  type: 'feedback' | 'idea' | 'rating';
  rating?: number;
  subject?: string;
  message: string;
  deviceInfo?: {
    userAgent?: string;
    platform?: string;
    screenResolution?: string;
    isTizen?: boolean;
    appUrl?: string;
    timestamp?: string;
  };
}

export const submitFeedback = async (
  payload: FeedbackPayload
): Promise<{ success: boolean; message?: string }> => {
  const response = await api.post<{ success: boolean; message?: string }>(
    '/user/feedback',
    payload
  );
  return response.data;
};

export interface ErrorReportItem {
  id: number;
  userId?: number;
  userEmail?: string;
  userName?: string;
  errorTitle: string;
  errorMessage: string;
  userComments?: string;
  mediaInfo?: {
    title?: string;
    type?: string;
    id?: string | number;
    streamUrl?: string;
    category?: string;
  };
  deviceInfo?: {
    userAgent?: string;
    platform?: string;
    isTizen?: boolean;
    appUrl?: string;
  };
  status: 'open' | 'in_progress' | 'resolved' | 'ignored';
  resolutionNotes?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export const getAdminErrorReports = async (): Promise<ErrorReportItem[]> => {
  const response = await api.get<ErrorReportItem[]>('/admin/error-reports');
  return response.data;
};

export const updateAdminErrorReport = async (
  id: number,
  data: {
    status?: 'open' | 'in_progress' | 'resolved' | 'ignored';
    resolutionNotes?: string;
    sendEmail?: boolean;
  }
): Promise<{ success: boolean; message?: string; emailSent?: boolean }> => {
  const response = await api.patch<{
    success: boolean;
    message?: string;
    emailSent?: boolean;
  }>(`/admin/error-reports/${id}`, data);
  return response.data;
};

export const deleteAdminErrorReport = async (
  id: number
): Promise<{ success: boolean; message?: string }> => {
  const response = await api.delete<{ success: boolean; message?: string }>(
    `/admin/error-reports/${id}`
  );
  return response.data;
};

export type NotificationType =
  | 'info'
  | 'success'
  | 'warning'
  | 'new_content'
  | 'device'
  | 'report';

export interface NotificationItem {
  id: number;
  userId: number | null;
  type: NotificationType;
  title: string;
  message: string;
  meta?: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
}

let notificationsInFlight: Promise<{
  items: NotificationItem[];
  unreadCount: number;
}> | null = null;
let lastNotificationsFetchTime = 0;
let cachedNotifications: {
  items: NotificationItem[];
  unreadCount: number;
} | null = null;

export const getNotifications = async (
  forceFresh = false
): Promise<{
  items: NotificationItem[];
  unreadCount: number;
}> => {
  const now = Date.now();
  if (
    !forceFresh &&
    cachedNotifications &&
    now - lastNotificationsFetchTime < 2000
  ) {
    return cachedNotifications;
  }
  if (notificationsInFlight) {
    return notificationsInFlight;
  }

  notificationsInFlight = (async () => {
    try {
      const response = await api.get<{
        success: boolean;
        items: NotificationItem[];
        unreadCount: number;
      }>('/notifications');
      cachedNotifications = {
        items: response.data.items || [],
        unreadCount: response.data.unreadCount || 0,
      };
      lastNotificationsFetchTime = Date.now();
      return cachedNotifications;
    } finally {
      notificationsInFlight = null;
    }
  })();

  return notificationsInFlight;
};

export const markNotificationRead = async (id: number): Promise<boolean> => {
  const response = await api.post<{ success: boolean }>(
    `/notifications/${id}/read`
  );
  return Boolean(response.data.success);
};

export const markAllNotificationsRead = async (): Promise<boolean> => {
  const response = await api.post<{ success: boolean }>(
    '/notifications/read-all'
  );
  return Boolean(response.data.success);
};

export const dismissNotification = async (id: number): Promise<boolean> => {
  const response = await api.delete<{ success: boolean }>(
    `/notifications/${id}`
  );
  return Boolean(response.data.success);
};

export const clearAllNotifications = async (): Promise<boolean> => {
  const response = await api.delete<{ success: boolean }>('/notifications');
  return Boolean(response.data.success);
};

export const sendAdminNotification = async (data: {
  title: string;
  message: string;
  type?: NotificationType;
  userId?: number | null;
}): Promise<{ success: boolean; notification?: NotificationItem }> => {
  const response = await api.post<{
    success: boolean;
    notification?: NotificationItem;
  }>('/admin/notifications', data);
  return response.data;
};

export interface AiChatTurnMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiProposedAction {
  id: string;
  actionType:
    | 'sync_catalog'
    | 'send_notification'
    | 'resolve_error_report'
    | 'toggle_user_active';
  label: string;
  description: string;
  method: 'POST' | 'PUT' | 'PATCH';
  endpoint: string;
  payload: Record<string, unknown>;
}

export interface AiChatApiResponse {
  success: boolean;
  reply: string;
  mediaCards: MediaItem[];
  proposedActions: AiProposedAction[];
  model: string;
}

export interface AiStreamStatusStep {
  id: string;
  label: string;
  state: 'running' | 'done';
}

export const streamAiChatMessage = async (
  messages: AiChatTurnMessage[],
  callbacks: {
    onStatus?: (step: AiStreamStatusStep) => void;
    onToken?: (text: string) => void;
    onMedia?: (items: MediaItem[]) => void;
    onActions?: (items: AiProposedAction[]) => void;
    onPreference?: (prefs: { preferredLanguage?: string }) => void;
    onDone?: (model?: string) => void;
    onError?: (message: string) => void;
  }
): Promise<void> => {
  const token = localStorage.getItem('auth_token');
  const response = await fetch(`${BASE_URL}/ai/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ messages }),
  });

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => '');
    throw new Error(text || `AI stream failed (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchFrame = (frame: string) => {
    const lines = frame.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (dataLines.length === 0) return;
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
    } catch {
      return;
    }

    if (eventName === 'status') {
      callbacks.onStatus?.(payload as unknown as AiStreamStatusStep);
    } else if (eventName === 'token') {
      callbacks.onToken?.(String(payload.text || ''));
    } else if (eventName === 'media') {
      callbacks.onMedia?.((payload.items as MediaItem[]) || []);
    } else if (eventName === 'actions') {
      callbacks.onActions?.((payload.items as AiProposedAction[]) || []);
    } else if (eventName === 'preference') {
      callbacks.onPreference?.(payload as { preferredLanguage?: string });
    } else if (eventName === 'done') {
      callbacks.onDone?.(payload.model ? String(payload.model) : undefined);
    } else if (eventName === 'error') {
      callbacks.onError?.(String(payload.message || 'AI streaming failed'));
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split('\n\n');
    buffer = frames.pop() || '';
    for (const frame of frames) {
      if (frame.trim()) dispatchFrame(frame);
    }
  }

  if (buffer.trim()) {
    dispatchFrame(buffer);
  }
};

export const sendAiChatMessage = async (
  messages: AiChatTurnMessage[]
): Promise<AiChatApiResponse> => {
  const response = await api.post<AiChatApiResponse>('/ai/chat', { messages });
  return response.data;
};

export const executeAdminProposedAction = async (
  action: AiProposedAction
): Promise<unknown> => {
  const normalizedUrl = action.endpoint.startsWith('/api/')
    ? action.endpoint.slice(4)
    : action.endpoint;
  if (action.method === 'PUT') {
    const response = await api.put(normalizedUrl, action.payload);
    return response.data;
  }
  if (action.method === 'PATCH') {
    const response = await api.patch(normalizedUrl, action.payload);
    return response.data;
  }
  const response = await api.post(normalizedUrl, action.payload);
  return response.data;
};

export type DownloadJobStatus =
  | 'queued'
  | 'downloading'
  | 'muxing'
  | 'ready'
  | 'failed'
  | 'expired';

export interface DownloadJob {
  id: string;
  userId: number | null;
  title: string;
  mediaId: string | null;
  isSeries: boolean;
  series: string | null;
  status: DownloadJobStatus;
  progress: number;
  downloadedSegments: number;
  totalSegments: number;
  downloadedBytes: number;
  totalBytes: number | null;
  speedBps: number;
  fileName: string | null;
  fileSize: number | null;
  error: string | null;
  signedUrl: string | null;
  expiresAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const enqueueDownload = async (payload: {
  id?: string | number;
  isSeries?: boolean;
  series?: string;
  cmd?: string;
  title?: string;
  path?: string;
}): Promise<{ success: boolean; job: DownloadJob; deduplicated?: boolean }> => {
  const response = await api.post<{
    success: boolean;
    job: DownloadJob;
    deduplicated?: boolean;
  }>('/v2/downloads', payload);
  return response.data;
};

let downloadJobsInFlight: Promise<DownloadJob[]> | null = null;
let lastDownloadJobsFetchTime = 0;
let cachedDownloadJobs: DownloadJob[] | null = null;

export const getDownloadJobs = async (
  forceFresh = false
): Promise<DownloadJob[]> => {
  const now = Date.now();
  if (
    !forceFresh &&
    cachedDownloadJobs &&
    now - lastDownloadJobsFetchTime < 2000
  ) {
    return cachedDownloadJobs;
  }
  if (downloadJobsInFlight) {
    return downloadJobsInFlight;
  }

  downloadJobsInFlight = (async () => {
    try {
      const response = await api.get<{
        success: boolean;
        jobs: DownloadJob[];
      }>('/v2/downloads');
      cachedDownloadJobs = response.data.jobs || [];
      lastDownloadJobsFetchTime = Date.now();
      return cachedDownloadJobs;
    } finally {
      downloadJobsInFlight = null;
    }
  })();

  return downloadJobsInFlight;
};

export const deleteDownloadJob = async (jobId: string): Promise<boolean> => {
  const response = await api.delete<{ success: boolean }>(
    `/v2/downloads/${encodeURIComponent(jobId)}`
  );
  return Boolean(response.data.success);
};

export interface ActiveProviderConfig {
  hostname?: string;
  providerType?: string;
  [key: string]: unknown;
}

let activeConfigInFlight: Promise<ActiveProviderConfig> | null = null;
let lastActiveConfigFetchTime = 0;
let cachedActiveConfig: ActiveProviderConfig | null = null;

export const getActiveConfig = async (
  forceFresh = false
): Promise<ActiveProviderConfig> => {
  const now = Date.now();
  if (
    !forceFresh &&
    cachedActiveConfig &&
    now - lastActiveConfigFetchTime < 2000
  ) {
    return cachedActiveConfig;
  }
  if (activeConfigInFlight) {
    return activeConfigInFlight;
  }

  activeConfigInFlight = (async () => {
    try {
      const response = await api.get<ActiveProviderConfig>('/config');
      cachedActiveConfig = response.data || {};
      lastActiveConfigFetchTime = Date.now();
      return cachedActiveConfig;
    } finally {
      activeConfigInFlight = null;
    }
  })();

  return activeConfigInFlight;
};

export const invalidateActiveConfigCache = () => {
  cachedActiveConfig = null;
  lastActiveConfigFetchTime = 0;
};




