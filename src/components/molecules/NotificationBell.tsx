import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Sparkles,
  Info,
  AlertTriangle,
  CheckCircle2,
  Tv,
  Flag,
  X,
  Trash2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '@/context/AuthContext';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  dismissNotification,
  clearAllNotifications,
  type NotificationItem,
  type NotificationType,
} from '@/services/services';

const formatRelativeTime = (iso: string): string => {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
};

const getTypeBadge = (type: NotificationType) => {
  switch (type) {
    case 'new_content':
      return {
        icon: Sparkles,
        className: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
      };
    case 'success':
      return {
        icon: CheckCircle2,
        className: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      };
    case 'warning':
      return {
        icon: AlertTriangle,
        className: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      };
    case 'device':
      return {
        icon: Tv,
        className: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
      };
    case 'report':
      return {
        icon: Flag,
        className: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      };
    case 'info':
    default:
      return {
        icon: Info,
        className: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
      };
  }
};

export const NotificationBell: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) {
      setItems([]);
      setUnreadCount(0);
      return;
    }

    let cancelled = false;
    setLoading(true);
    getNotifications()
      .then((res) => {
        if (!cancelled) {
          setItems(res.items);
          setUnreadCount(res.unreadCount);
        }
      })
      .catch(() => {
        // Ignore transient fetch errors on header mount
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const handleLiveNotification = (event: Event) => {
      const customEvent = event as CustomEvent<NotificationItem>;
      const incoming = customEvent.detail;
      if (!incoming || typeof incoming.id !== 'number') return;

      // Ignore user-targeted notifications meant for a different user
      if (
        incoming.userId !== null &&
        incoming.userId !== undefined &&
        user.id !== undefined &&
        incoming.userId !== user.id
      ) {
        return;
      }

      const normalized: NotificationItem = {
        ...incoming,
        isRead: false,
        createdAt: incoming.createdAt || new Date().toISOString(),
      };

      setItems((prev) => {
        if (prev.some((item) => item.id === normalized.id)) {
          return prev;
        }
        setUnreadCount((count) => count + 1);
        return [normalized, ...prev].slice(0, 30);
      });

      toast.info(`${normalized.title}: ${normalized.message}`, {
        toastId: `notif-${normalized.id}`,
      });
    };

    window.addEventListener('app-notification', handleLiveNotification);
    return () => {
      window.removeEventListener('app-notification', handleLiveNotification);
    };
  }, [user]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const getActionLabel = (item: NotificationItem): string | null => {
    const meta = (item.meta || {}) as Record<string, unknown>;
    if (item.type === 'report' && user?.role === 'admin') return 'Review report';
    if (item.type === 'device' && user?.role === 'admin') return 'View sessions';
    if (item.type === 'new_content') {
      return meta.rawData || meta.mediaId || meta.title ? 'View title' : 'Browse catalog';
    }
    if (meta.action === 'open_ai') return 'Ask AI';
    if (meta.action === 'welcome_back') return 'Browse';
    return null;
  };

  const handleNotificationClick = async (item: NotificationItem) => {
    await handleMarkRead(item);
    setOpen(false);
    const meta = (item.meta || {}) as Record<string, unknown>;
    if (item.type === 'report' && user?.role === 'admin') {
      navigate('/admin?tab=error-reports');
    } else if (item.type === 'device' && user?.role === 'admin') {
      navigate('/admin?tab=users');
    } else if (item.type === 'new_content') {
      navigate('/');
      if (meta.rawData || meta.title) {
        setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('app-open-notification-media', { detail: meta })
          );
        }, 120);
      } else {
        setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('app-catalog-refresh', { detail: meta })
          );
        }, 80);
      }
    } else if (meta.action === 'open_ai') {
      window.dispatchEvent(new CustomEvent('app-open-ai'));
    } else if (meta.action === 'welcome_back') {
      navigate('/');
    }
  };

  const handleMarkRead = async (item: NotificationItem) => {
    if (item.isRead) return;
    setItems((prev) =>
      prev.map((entry) =>
        entry.id === item.id ? { ...entry, isRead: true } : entry
      )
    );
    setUnreadCount((count) => Math.max(0, count - 1));
    try {
      await markNotificationRead(item.id);
    } catch {
      // Revert optimistically on failure
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, isRead: false } : entry
        )
      );
      setUnreadCount((count) => count + 1);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    const prevItems = items;
    const prevUnread = unreadCount;
    setItems((prev) => prev.map((entry) => ({ ...entry, isRead: true })));
    setUnreadCount(0);
    try {
      await markAllNotificationsRead();
    } catch {
      setItems(prevItems);
      setUnreadCount(prevUnread);
    }
  };

  const handleDismiss = async (
    item: NotificationItem,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    const prevItems = items;
    const prevUnread = unreadCount;
    setItems((prev) => prev.filter((entry) => entry.id !== item.id));
    if (!item.isRead) {
      setUnreadCount((count) => Math.max(0, count - 1));
    }
    try {
      await dismissNotification(item.id);
    } catch {
      setItems(prevItems);
      setUnreadCount(prevUnread);
    }
  };

  const handleClearAll = async () => {
    if (items.length === 0) return;
    const prevItems = items;
    const prevUnread = unreadCount;
    setItems([]);
    setUnreadCount(0);
    try {
      await clearAllNotifications();
    } catch {
      setItems(prevItems);
      setUnreadCount(prevUnread);
    }
  };

  if (!user) return null;

  return (
    <div ref={containerRef} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-gray-300 transition-colors hover:bg-white/10 hover:text-white"
        aria-label="Notifications"
        title="Notifications"
        data-focusable="true"
        tabIndex={-1}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed right-3 top-14 z-50 w-[min(24.5rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-white/15 bg-[#0d1019]/95 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.9)] ring-1 ring-white/5 backdrop-blur-xl sm:absolute sm:right-0 sm:top-full sm:mt-3 sm:w-[24.5rem]">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.02] px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]" />
              <span className="whitespace-nowrap text-xs font-bold tracking-wide text-white">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="shrink-0 whitespace-nowrap rounded-full border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold leading-tight text-rose-300">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-blue-500/20 bg-blue-500/10 px-2.5 py-1 text-[11px] font-semibold text-blue-300 transition-colors hover:bg-blue-500/20 hover:text-blue-200"
                >
                  <CheckCheck className="h-3 w-3 shrink-0" />
                  <span>Mark read</span>
                </button>
              )}
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-gray-300 transition-colors hover:border-red-500/30 hover:bg-red-500/15 hover:text-red-300"
                  title="Clear all notifications"
                >
                  <Trash2 className="h-3 w-3 shrink-0" />
                  <span>Clear all</span>
                </button>
              )}
            </div>
          </div>

          <div className="max-h-96 space-y-2 overflow-y-auto p-2.5">
            {loading && items.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-gray-400">
                Loading notifications...
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
                <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-gray-400">
                  <Bell className="h-4 w-4" />
                </div>
                <p className="text-xs font-semibold text-gray-200">
                  You&apos;re all caught up
                </p>
                <p className="mt-0.5 text-[11px] text-gray-500">
                  New catalog updates and alerts will pop up here.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const badge = getTypeBadge(item.type);
                const Icon = badge.icon;
                const actionLabel = getActionLabel(item);
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleNotificationClick(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleNotificationClick(item);
                      }
                    }}
                    className={`group relative flex w-full cursor-pointer items-start gap-3 overflow-hidden rounded-xl border p-3 text-left transition-all duration-150 hover:-translate-y-[1px] hover:border-white/20 hover:shadow-lg ${
                      !item.isRead
                        ? 'border-blue-500/25 bg-gradient-to-r from-blue-500/[0.12] via-[#151929] to-[#131724] shadow-sm'
                        : 'border-white/[0.06] bg-white/[0.03] hover:bg-white/[0.06]'
                    }`}
                  >
                    {!item.isRead && (
                      <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]" />
                    )}
                    <div
                      className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl border shadow-inner ${badge.className}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-xs font-semibold ${
                            !item.isRead ? 'text-white' : 'text-gray-300'
                          }`}
                        >
                          {item.title}
                        </p>
                        <span className="flex-shrink-0 text-[10px] font-medium text-gray-400">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-gray-400">
                        {item.message}
                      </p>
                      {actionLabel && (
                        <div className="mt-2 flex items-center">
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold text-indigo-300 transition-colors group-hover:border-indigo-400/30 group-hover:bg-indigo-500/15 group-hover:text-indigo-200">
                            {actionLabel} →
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-shrink-0 items-center gap-1.5 pt-0.5">
                      {!item.isRead && (
                        <span className="h-2 w-2 rounded-full bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,0.9)]" />
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleDismiss(item, e)}
                        className="rounded-lg p-1 text-gray-500 opacity-60 transition-colors hover:bg-white/10 hover:text-white group-hover:opacity-100"
                        aria-label="Dismiss notification"
                        title="Dismiss"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
