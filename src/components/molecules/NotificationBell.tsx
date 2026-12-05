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

  const handleNotificationClick = async (item: NotificationItem) => {
    await handleMarkRead(item);
    setOpen(false);
    if (item.type === 'report' && user?.role === 'admin') {
      navigate('/admin');
    } else if (item.type === 'new_content') {
      window.dispatchEvent(new CustomEvent('app-catalog-refresh'));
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
        <div className="fixed right-3 top-14 z-50 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-white/10 bg-[#12141e] shadow-2xl shadow-black/70 sm:absolute sm:right-0 sm:top-full sm:mt-2 sm:w-88">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-blue-400 transition-colors hover:bg-blue-500/10 hover:text-blue-300"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Mark read</span>
                </button>
              )}
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-gray-400 transition-colors hover:bg-red-500/10 hover:text-red-300"
                  title="Clear all notifications"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear all</span>
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
            {loading && items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-gray-400">
                Loading notifications...
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-gray-500">
                No notifications yet.
              </div>
            ) : (
              items.map((item) => {
                const badge = getTypeBadge(item.type);
                const Icon = badge.icon;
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
                    className={`group flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5 ${
                      !item.isRead ? 'bg-blue-500/[0.06]' : ''
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-xl border ${badge.className}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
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
                        <span className="flex-shrink-0 text-[10px] text-gray-500">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-gray-400">
                        {item.message}
                      </p>
                    </div>
                    <div className="flex flex-shrink-0 items-center gap-1.5 pt-0.5">
                      {!item.isRead && (
                        <span className="h-2 w-2 rounded-full bg-blue-400" />
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleDismiss(item, e)}
                        className="rounded-md p-1 text-gray-500 opacity-70 transition-colors hover:bg-white/10 hover:text-white group-hover:opacity-100"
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
