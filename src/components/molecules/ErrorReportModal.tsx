import React, { useState, useEffect, useRef } from 'react';
import {
  reportErrorToAdmin,
  clearServerCache,
  diagnoseIssueWithAi,
  type ReportErrorPayload,
  type AiIssueDiagnosis,
} from '@/services/services';
import { toast } from 'react-toastify';
import { isTizenDevice } from '@/utils/helpers';
import {
  AlertCircle,
  Send,
  X,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  Loader2,
} from 'lucide-react';

interface ErrorReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultError?: string | null;
  mediaInfo?: {
    title?: string;
    type?: string;
    id?: string | number;
    streamUrl?: string;
    category?: string;
  };
}

const QUICK_TAGS = [
  'Stream won\'t load / Black screen',
  'Audio is out of sync',
  'Constant buffering / Freezing',
  'Wrong or missing subtitles',
  'Incorrect episode / wrong movie',
  'Audio but no video',
];

export const ErrorReportModal: React.FC<ErrorReportModalProps> = ({
  isOpen,
  onClose,
  defaultError,
  mediaInfo,
}) => {
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [comments, setComments] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isClearingCache, setIsClearingCache] = useState<boolean>(false);
  const [isDiagnosing, setIsDiagnosing] = useState<boolean>(false);
  const [diagnosis, setDiagnosis] = useState<AiIssueDiagnosis | null>(null);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedTag(QUICK_TAGS[0]);
      setComments('');
      setSubmitted(false);
      setIsSubmitting(false);
      setIsClearingCache(false);
      setIsDiagnosing(false);
      setDiagnosis(null);
    }
  }, [isOpen]);

  // TV Key handling (Back / Escape / Enter)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'GoBack' || e.keyCode === 10009) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleClearCacheAndReload = async () => {
    setIsClearingCache(true);
    try {
      // 1. Clear Server Cache (purges provider memory cache and cached server records)
      try {
        await clearServerCache();
      } catch (serverErr) {
        console.warn('Server cache clear error (continuing client clear):', serverErr);
      }

      // 2. Clear CacheStorage (ServiceWorker / PWA Cache)
      if ('caches' in window) {
        const cacheKeys = await window.caches.keys();
        await Promise.all(cacheKeys.map((key) => window.caches.delete(key)));
      }

      // 3. Clear SessionStorage
      sessionStorage.clear();

      // 4. Clear transient localStorage caches while preserving essential login auth
      const authTokens = {
        auth_token: localStorage.getItem('auth_token'),
        refresh_token: localStorage.getItem('refresh_token'),
        user_info: localStorage.getItem('user_info'),
        theme: localStorage.getItem('theme'),
      };

      localStorage.clear();

      // Restore auth & essential preferences
      if (authTokens.auth_token) localStorage.setItem('auth_token', authTokens.auth_token);
      if (authTokens.refresh_token) localStorage.setItem('refresh_token', authTokens.refresh_token);
      if (authTokens.user_info) localStorage.setItem('user_info', authTokens.user_info);
      if (authTokens.theme) localStorage.setItem('theme', authTokens.theme);

      toast.info('Server & browser cache cleared! Reloading...', { autoClose: 1500 });

      // 5. Force hard reload from server
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (err) {
      console.error('Error clearing client cache:', err);
      toast.error('Failed to clear full cache. Refreshing anyway...');
      setTimeout(() => {
        window.location.reload();
      }, 1200);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);

    const finalComments = [
      selectedTag ? `[Issue: ${selectedTag}]` : '',
      comments.trim(),
    ]
      .filter(Boolean)
      .join('\n\n');

    const payload: ReportErrorPayload = {
      errorTitle: selectedTag || 'Playback Issue',
      errorMessage: defaultError || 'User reported playback issue from player',
      userComments: finalComments || 'No additional comment',
      mediaInfo: {
        title: mediaInfo?.title || 'Unknown Media',
        type: mediaInfo?.type,
        id: mediaInfo?.id,
        streamUrl: mediaInfo?.streamUrl,
        category: mediaInfo?.category,
      },
      deviceInfo: {
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        isTizen: isTizenDevice(),
        appUrl: window.location.href,
      },
    };

    try {
      const res = await reportErrorToAdmin(payload);
      if (res.success) {
        setSubmitted(true);
        toast.success('Report sent to admin. Thank you for your feedback!');
        setTimeout(() => {
          onClose();
        }, 1800);
      } else {
        toast.error(res.message || 'Failed to send report. Please try again.');
      }
    } catch (err: any) {
      console.error('Error reporting issue:', err);
      toast.error('Could not send report. Please check your connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md transition-all duration-300"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl shadow-black/90 animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-500/10 text-red-500">
              <AlertCircle size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Report an Issue</h3>
              <p className="text-xs text-zinc-400">
                {mediaInfo?.title ? `For: ${mediaInfo.title}` : 'Troubleshoot or notify admin'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            data-focusable="true"
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        {submitted ? (
          <div className="flex flex-col items-center justify-center space-y-3 py-12 text-center">
            <CheckCircle2 size={48} className="text-emerald-500 animate-bounce" />
            <h4 className="text-lg font-bold text-white">Report Submitted!</h4>
            <p className="max-w-xs text-xs text-zinc-400">
              We have emailed the diagnostic report to the administrator for investigation.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            {defaultError && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3">
                <div className="text-[11px] font-semibold uppercase text-red-400">Error Detected:</div>
                <div className="font-mono text-xs text-zinc-200 line-clamp-2">{defaultError}</div>
              </div>
            )}

            {/* Quick Reason Selector */}
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                What seems to be the problem?
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {QUICK_TAGS.map((tag) => {
                  const isSelected = selectedTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      data-focusable="true"
                      onClick={() => setSelectedTag(tag)}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-all ${
                        isSelected
                          ? 'border-blue-500 bg-blue-600/20 text-blue-300 font-semibold ring-1 ring-blue-500'
                          : 'border-white/10 bg-zinc-800/60 text-zinc-300 hover:border-white/20 hover:bg-zinc-800'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Comments Field */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Additional Comments (Optional)
              </label>
              <textarea
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Describe what happened or at what timestamp the issue occurred..."
                rows={2}
                className="w-full resize-none rounded-xl border border-white/10 bg-zinc-950/80 p-3 text-xs text-white placeholder-zinc-500 outline-none transition-colors focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* AI Pre-Diagnostics */}
            {diagnosis && (
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-left">
                <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-300">
                  <Sparkles size={13} />
                  <span>
                    AI Diagnosis ·{' '}
                    {diagnosis.isValidBug ? 'Likely Stream/Server Issue' : 'Likely Fixable Locally'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-200">
                  {diagnosis.summary}
                </p>
                {diagnosis.quickFixSteps.length > 0 && (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] text-zinc-300">
                    {diagnosis.quickFixSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Quick Self-Fix: Clear Cache Section */}
            <div className="flex items-center justify-between rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-3">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-yellow-400">Want to try fixing it now?</div>
                <div className="text-[11px] text-zinc-400">
                  Clears server upstream cache & app cache, then reloads.
                </div>
              </div>
              <button
                type="button"
                onClick={handleClearCacheAndReload}
                disabled={isClearingCache}
                data-focusable="true"
                className="flex items-center gap-1.5 rounded-lg border border-yellow-500/30 bg-yellow-500/10 px-3 py-1.5 text-xs font-semibold text-yellow-300 transition-all hover:bg-yellow-500/20 active:scale-95 disabled:opacity-50"
              >
                <RefreshCw size={13} className={isClearingCache ? 'animate-spin' : ''} />
                <span>{isClearingCache ? 'Clearing...' : 'Clear Cache & Reload'}</span>
              </button>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={async () => {
                  setIsDiagnosing(true);
                  try {
                    const res = await diagnoseIssueWithAi({
                      errorTitle: selectedTag || 'Playback Issue',
                      errorDescription: comments.trim() || defaultError || selectedTag,
                      mediaInfo: mediaInfo as Record<string, unknown> | undefined,
                    });
                    setDiagnosis(res);
                  } catch {
                    toast.error('AI diagnosis unavailable right now');
                  } finally {
                    setIsDiagnosing(false);
                  }
                }}
                disabled={isDiagnosing}
                data-focusable="true"
                className="flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-600/20 px-3.5 py-2.5 text-xs font-semibold text-indigo-200 transition-colors hover:bg-indigo-600/35 disabled:opacity-50"
              >
                {isDiagnosing ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Sparkles size={13} />
                )}
                <span>{isDiagnosing ? 'Diagnosing...' : 'Diagnose with AI'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                data-focusable="true"
                className="rounded-xl border border-white/10 bg-transparent px-4 py-2.5 text-xs font-semibold text-zinc-300 transition-colors hover:bg-white/5 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                data-focusable="true"
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 active:scale-95 disabled:opacity-50"
              >
                <Send size={14} />
                <span>{isSubmitting ? 'Sending...' : 'Send to Admin'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
