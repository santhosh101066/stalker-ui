import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  X,
  Send,
  Film,
  Tv,
  ShieldAlert,
  CheckCircle2,
  Loader2,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '@/context/AuthContext';
import { URL_PATHS } from '@/services/api';
import {
  streamAiChatMessage,
  executeAdminProposedAction,
  type AiChatTurnMessage,
  type AiProposedAction,
  type AiStreamStatusStep,
} from '@/services/services';
import { MarkdownContent } from '@/components/molecules/MarkdownContent';
import type { MediaItem } from '@/types';

interface ChatUiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  steps?: AiStreamStatusStep[];
  isStreaming?: boolean;
  mediaCards?: MediaItem[];
  proposedActions?: AiProposedAction[];
  model?: string;
}

interface AiChatDrawerProps {
  onSelectMedia: (item: MediaItem) => void;
}

const resolveImageUrl = (uri?: string): string | null => {
  if (!uri) return null;
  if (uri.startsWith('http')) return uri;
  const baseUrl = URL_PATHS.HOST === '/' ? '' : URL_PATHS.HOST;
  return `${baseUrl}/api/images${uri.startsWith('/') ? '' : '/'}${uri}`;
};

export const AiChatDrawer: React.FC<AiChatDrawerProps> = ({
  onSelectMedia,
}) => {
  const { user, updatePreferences } = useAuth();
  const isAdmin = user?.role === 'admin';
  const preferredLanguage = user?.preferences?.preferredLanguage || '';

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatUiMessage[]>([]);
  const [actionStates, setActionStates] = useState<
    Record<string, 'idle' | 'running' | 'done' | 'error'>
  >({});

  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && listRef.current) {
      requestAnimationFrame(() => {
        if (listRef.current) {
          listRef.current.scrollTop = listRef.current.scrollHeight;
        }
      });
    }
  }, [messages, open]);

  useEffect(() => {
    const handleOpenAi = () => setOpen(true);
    window.addEventListener('app-open-ai', handleOpenAi);
    return () => window.removeEventListener('app-open-ai', handleOpenAi);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  if (!user) return null;

  const quickPrompts = isAdmin
    ? [
        'What are the latest movies added?',
        'Check catalog sync status',
        'Any open error reports?',
      ]
    : [
        'What are the latest movies added?',
        'Suggest some recent series',
        'Check catalog status',
      ];

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;

    const userMsg: ChatUiMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };

    const assistantId = `a-${Date.now() + 1}`;
    const assistantPlaceholder: ChatUiMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      steps: [
        {
          id: 'thinking',
          label: 'Thinking...',
          state: 'running',
        },
      ],
      isStreaming: true,
      mediaCards: [],
      proposedActions: [],
    };

    const historyPayload: AiChatTurnMessage[] = [...messages, userMsg]
      .filter((m) => m.content.trim().length > 0 || (m.mediaCards && m.mediaCards.length > 0))
      .map((m) => {
        let content = m.content.trim();
        if (m.role === 'assistant' && m.mediaCards && m.mediaCards.length > 0) {
          const cardSummary = m.mediaCards
            .map(
              (c, idx) =>
                `${idx + 1}. ${c.title || c.name}${c.year ? ` (${c.year})` : ''} [${Number(c.is_series) === 1 ? 'series' : 'movie'}]`
            )
            .join('; ');
          content = content
            ? `${content}\n\n[Titles shown in cards: ${cardSummary}]`
            : `[Titles shown in cards: ${cardSummary}]`;
        }
        return {
          role: m.role,
          content,
        };
      });

    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
    if (!overrideText) setInput('');
    setSending(true);

    const updateAssistant = (
      updater: (msg: ChatUiMessage) => ChatUiMessage
    ) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? updater(m) : m))
      );
    };

    try {
      await streamAiChatMessage(historyPayload, {
        onStatus: (step) => {
          updateAssistant((msg) => {
            const existing = msg.steps || [];
            const idx = existing.findIndex((s) => s.id === step.id);
            const nextSteps =
              idx >= 0
                ? existing.map((s, i) => (i === idx ? step : s))
                : [...existing, step];
            return { ...msg, steps: nextSteps };
          });
        },
        onToken: (tokenText) => {
          updateAssistant((msg) => ({
            ...msg,
            content: msg.content + tokenText,
          }));
        },
        onMedia: (items) => {
          updateAssistant((msg) => ({
            ...msg,
            mediaCards: items,
          }));
        },
        onActions: (items) => {
          if (!isAdmin) return;
          updateAssistant((msg) => ({
            ...msg,
            proposedActions: items,
          }));
        },
        onPreference: (prefs) => {
          if (prefs && prefs.preferredLanguage !== undefined) {
            updatePreferences({ preferredLanguage: prefs.preferredLanguage });
            toast.success(
              prefs.preferredLanguage
                ? `Preferred language set to ${prefs.preferredLanguage}`
                : 'Preferred language cleared'
            );
          }
        },
        onDone: (model) => {
          updateAssistant((msg) => ({
            ...msg,
            isStreaming: false,
            model,
          }));
        },
        onError: (errMsg) => {
          toast.error(errMsg);
          updateAssistant((msg) => ({
            ...msg,
            isStreaming: false,
            content: msg.content || `Error: ${errMsg}`,
          }));
        },
      });
    } catch (err: unknown) {
      const errMsg =
        (err as { message?: string })?.message ||
        'AI assistant is unavailable right now.';
      toast.error(errMsg);
      updateAssistant((msg) => ({
        ...msg,
        isStreaming: false,
        content: msg.content || `Error: ${errMsg}`,
      }));
    } finally {
      updateAssistant((msg) => ({ ...msg, isStreaming: false }));
      setSending(false);
    }
  };

  const handleRunAction = async (action: AiProposedAction) => {
    if (!isAdmin) return;
    setActionStates((prev) => ({ ...prev, [action.id]: 'running' }));
    try {
      await executeAdminProposedAction(action);
      setActionStates((prev) => ({ ...prev, [action.id]: 'done' }));
      toast.success(`Executed: ${action.label}`);
    } catch (err: unknown) {
      setActionStates((prev) => ({ ...prev, [action.id]: 'error' }));
      const errMsg =
        (err as { response?: { data?: { error?: string } }; message?: string })
          ?.response?.data?.error ||
        (err as { message?: string })?.message ||
        'Action failed';
      toast.error(errMsg);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-600 px-4 py-3 text-xs font-bold text-white shadow-xl shadow-indigo-950/60 transition-transform hover:scale-105 hover:bg-indigo-500"
          aria-label="Open AI Assistant"
          title="AI Catalog Assistant"
        >
          <Sparkles className="h-4 w-4" />
          <span className="hidden sm:inline">Ask AI</span>
        </button>
      )}

      {open && (
        <div className="fixed inset-x-2 bottom-2 z-50 flex h-[min(38rem,calc(100dvh-1rem))] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#10121c] text-left shadow-2xl shadow-black/80 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-[27rem]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-[#151826] px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-white">
                  AI Catalog Assistant
                </h3>
                <p className="text-[10px] text-gray-400">
                  {isAdmin
                    ? 'Admin mode · Proposal-gated actions'
                    : 'Local catalog search'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setActionStates({});
                  }}
                  className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
                  title="Clear chat"
                  aria-label="Clear chat"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
                title="Close"
                aria-label="Close AI Assistant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={listRef}
            className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-left"
          >
            {messages.length === 0 ? (
              <div className="space-y-3 py-4 text-left">
                <p className="text-xs leading-relaxed text-gray-300">
                  Ask me to search your synced movies and series, suggest what
                  to watch next
                  {isAdmin
                    ? ', or review error reports and propose admin actions.'
                    : '.'}
                </p>
                {!preferredLanguage && (
                  <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 p-2.5">
                    <p className="mb-1.5 text-[11px] font-semibold text-indigo-200">
                      Choose your default language (optional):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {['Tamil', 'Hindi', 'Telugu', 'Malayalam', 'Kannada', 'English'].map(
                        (lang) => (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => {
                              updatePreferences({ preferredLanguage: lang });
                              toast.success(`Preferred language set to ${lang}`);
                            }}
                            className="rounded-lg border border-indigo-400/30 bg-indigo-600/20 px-2 py-1 text-[10px] font-semibold text-indigo-200 transition-colors hover:bg-indigo-600/40 hover:text-white"
                          >
                            {lang}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {quickPrompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSend(q)}
                      className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-left text-[11px] font-medium text-gray-300 transition-colors hover:border-indigo-400/40 hover:bg-indigo-500/15 hover:text-white"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  {/* Jira-AI style live activity steps */}
                  {msg.role === 'assistant' &&
                    msg.steps &&
                    msg.steps.length > 0 && (
                      <div className="mb-1.5 w-full rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-left">
                        <div className="space-y-1">
                          {msg.steps.map((step) => (
                            <div
                              key={step.id}
                              className="flex items-center gap-2 text-[11px]"
                            >
                              {step.state === 'running' ? (
                                <Loader2 className="h-3 w-3 flex-shrink-0 animate-spin text-indigo-400" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3 flex-shrink-0 text-emerald-400" />
                              )}
                              <span
                                className={
                                  step.state === 'running'
                                    ? 'text-indigo-200'
                                    : 'text-gray-400'
                                }
                              >
                                {step.label}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Message bubble */}
                  {(msg.content || msg.isStreaming || msg.role === 'user') && (
                    <div
                      className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-left text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-indigo-600 text-white'
                          : 'border border-white/10 bg-white/[0.04] text-gray-200'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <span className="whitespace-pre-wrap">{msg.content}</span>
                      ) : msg.content ? (
                        <>
                          <MarkdownContent content={msg.content} />
                          {msg.isStreaming && (
                            <span className="ml-1 inline-block h-3 w-1.5 animate-pulse rounded-sm bg-indigo-400 align-middle" />
                          )}
                        </>
                      ) : (
                        <div className="flex items-center gap-1.5 py-0.5 text-gray-400">
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.3s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.15s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400" />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Clickable Media Cards */}
                  {msg.mediaCards && msg.mediaCards.length > 0 && (
                    <div className="mt-2 grid w-full grid-cols-2 gap-2">
                      {msg.mediaCards.map((card) => {
                        const img = resolveImageUrl(card.screenshot_uri);
                        const isSeries = Number(card.is_series) === 1;
                        return (
                          <button
                            key={`${isSeries ? 's' : 'm'}-${card.id}`}
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              onSelectMedia(card);
                            }}
                            className="group flex items-center gap-2 overflow-hidden rounded-xl border border-white/10 bg-[#171a28] p-1.5 text-left transition-colors hover:border-indigo-400/50 hover:bg-[#1e2235]"
                          >
                            <div className="h-12 w-9 flex-shrink-0 overflow-hidden rounded-lg bg-black/40">
                              {img ? (
                                <img
                                  src={img}
                                  alt={card.title || card.name || 'Media'}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-gray-500">
                                  {isSeries ? (
                                    <Tv className="h-4 w-4" />
                                  ) : (
                                    <Film className="h-4 w-4" />
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[11px] font-semibold text-white group-hover:text-indigo-300">
                                {card.title || card.name}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-gray-400">
                                <span className="rounded bg-white/10 px-1 py-0.2 text-[9px] font-semibold uppercase text-gray-300">
                                  {isSeries ? 'Series' : 'Movie'}
                                </span>
                                {card.year && <span>{card.year}</span>}
                                {Number(card.rating_imdb) > 0 && (
                                  <span className="flex items-center gap-0.5 text-amber-400">
                                    <Star className="h-2.5 w-2.5 fill-amber-400" />
                                    {card.rating_imdb}
                                  </span>
                                )}
                              </div>
                              {card.categoryName && (
                                <p className="mt-0.5 truncate text-[9px] text-indigo-300/80">
                                  {card.categoryName}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Admin-only Proposed Action Buttons */}
                  {isAdmin &&
                    msg.proposedActions &&
                    msg.proposedActions.length > 0 && (
                      <div className="mt-2 w-full space-y-1.5">
                        {msg.proposedActions.map((act) => {
                          const st = actionStates[act.id] || 'idle';
                          return (
                            <div
                              key={act.id}
                              className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-left"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                                    <ShieldAlert className="h-3.5 w-3.5 flex-shrink-0" />
                                    <span className="truncate">{act.label}</span>
                                  </div>
                                  <p className="mt-0.5 text-[10px] text-gray-300">
                                    {act.description}
                                  </p>
                                  <p className="mt-1 font-mono text-[9px] text-gray-400">
                                    {act.method} {act.endpoint}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={st === 'running' || st === 'done'}
                                  onClick={() => handleRunAction(act)}
                                  className={`flex flex-shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                                    st === 'done'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : st === 'error'
                                        ? 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
                                        : 'bg-amber-500 text-black hover:bg-amber-400 disabled:opacity-60'
                                  }`}
                                >
                                  {st === 'running' ? (
                                    <>
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                      <span>Running</span>
                                    </>
                                  ) : st === 'done' ? (
                                    <>
                                      <CheckCircle2 className="h-3 w-3" />
                                      <span>Done</span>
                                    </>
                                  ) : (
                                    <span>
                                      {st === 'error' ? 'Retry' : 'Approve & Run'}
                                    </span>
                                  )}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                </div>
              ))
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-white/10 bg-[#151826] px-3 py-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Search movies, series, or ask AI..."
              className="flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-base text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none sm:text-xs"
              readOnly={sending}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition-colors hover:bg-indigo-500 disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
