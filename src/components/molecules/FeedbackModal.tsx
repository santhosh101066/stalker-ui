import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  MessageSquarePlus,
  Lightbulb,
  Star,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Tv,
  Monitor
} from 'lucide-react';
import { submitFeedback, type FeedbackPayload } from '@/services/services';
import { isTizenDevice } from '@/utils/helpers';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose }) => {
  const [type, setType] = useState<'feedback' | 'idea' | 'rating'>('feedback');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const firstInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setIsSuccess(false);
      setError(null);
      setSubject('');
      setMessage('');
      setRating(5);
      setType('feedback');
      setTimeout(() => {
        firstInputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape' || e.keyCode === 27 || e.keyCode === 10009) {
        // 10009 is Tizen / WebOS Return key
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setError('Please provide a message or detailed description.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const isTV = isTizenDevice();
    const payload: FeedbackPayload = {
      type,
      rating: type === 'rating' ? rating : undefined,
      subject: subject.trim() || undefined,
      message: message.trim(),
      deviceInfo: {
        platform: isTV ? 'Samsung Tizen TV / Smart TV' : navigator.platform || 'Web Browser',
        userAgent: navigator.userAgent,
        screenResolution: `${window.screen.width}x${window.screen.height}`,
        isTizen: isTV,
        timestamp: new Date().toISOString()
      }
    };

    try {
      const response = await submitFeedback(payload);
      if (response.success) {
        setIsSuccess(true);
        setTimeout(() => {
          onClose();
        }, 2200);
      } else {
        setError(response.message || 'Failed to submit feedback. Please try again.');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to submit feedback. Check your connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div
        className="relative w-full max-w-lg bg-zinc-900 border border-zinc-700/60 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-modal-title"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
              {type === 'feedback' && <MessageSquarePlus className="w-5 h-5" />}
              {type === 'idea' && <Lightbulb className="w-5 h-5 text-amber-400" />}
              {type === 'rating' && <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />}
            </div>
            <div>
              <h2 id="feedback-modal-title" className="text-lg font-bold text-zinc-100">
                Feedback & Suggestions
              </h2>
              <p className="text-xs text-zinc-400">Help us improve your streaming experience</p>
            </div>
          </div>
          <button
            onClick={onClose}
            data-focusable="true"
            className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
          {isSuccess ? (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-4 animate-fade-in">
              <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-500/10">
                <CheckCircle2 className="w-10 h-10 animate-bounce" />
              </div>
              <h3 className="text-xl font-bold text-white">Thank You!</h3>
              <p className="text-sm text-zinc-300 max-w-xs">
                Your feedback has been sent directly to the development team. We appreciate your support!
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Type Category Buttons */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                  Category
                </label>
                <div className="grid grid-cols-3 gap-2 p-1 bg-zinc-950/60 rounded-xl border border-zinc-800">
                  <button
                    type="button"
                    data-focusable="true"
                    onClick={() => setType('feedback')}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium transition-all ${
                      type === 'feedback'
                        ? 'bg-purple-600 text-white shadow-md'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
                    }`}
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    Feedback
                  </button>
                  <button
                    type="button"
                    data-focusable="true"
                    onClick={() => setType('idea')}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium transition-all ${
                      type === 'idea'
                        ? 'bg-amber-600 text-white shadow-md'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
                    }`}
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    Feature Idea
                  </button>
                  <button
                    type="button"
                    data-focusable="true"
                    onClick={() => setType('rating')}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium transition-all ${
                      type === 'rating'
                        ? 'bg-yellow-600 text-white shadow-md'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" />
                    Rating
                  </button>
                </div>
              </div>

              {/* Star Rating Section (If Rating Type or Feedback) */}
              {type === 'rating' && (
                <div className="space-y-2 p-4 rounded-xl bg-zinc-950/40 border border-zinc-800/80 flex flex-col items-center justify-center">
                  <span className="text-xs font-semibold text-zinc-400">
                    How would you rate Stalker Portal?
                  </span>
                  <div className="flex items-center gap-2 mt-1">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = (hoverRating || rating) >= star;
                      return (
                        <button
                          key={star}
                          type="button"
                          data-focusable="true"
                          onClick={() => setRating(star)}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(null)}
                          className="p-1 rounded-lg text-zinc-600 hover:scale-110 transition-transform focus:outline-none focus:ring-2 focus:ring-yellow-400"
                          aria-label={`${star} Stars`}
                        >
                          <Star
                            className={`w-7 h-7 transition-colors ${
                              active
                                ? 'text-yellow-400 fill-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.4)]'
                                : 'text-zinc-600'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-xs text-yellow-400/90 font-medium mt-1">
                    {rating === 5 && '🌟 Excellent / Love it!'}
                    {rating === 4 && '👍 Great / Very good'}
                    {rating === 3 && '👌 Average / Works fine'}
                    {rating === 2 && '👎 Needs improvement'}
                    {rating === 1 && '⚠️ Poor / Found issues'}
                  </span>
                </div>
              )}

              {/* Subject Line */}
              <div className="space-y-1.5">
                <label htmlFor="feedback-subject" className="text-xs font-semibold text-zinc-400">
                  {type === 'idea' ? 'Idea Title' : 'Subject (Optional)'}
                </label>
                <input
                  id="feedback-subject"
                  ref={firstInputRef}
                  type="text"
                  data-focusable="true"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={
                    type === 'idea'
                      ? 'e.g., Add personalized watchlist recommendations'
                      : type === 'rating'
                      ? 'e.g., Great app performance'
                      : 'e.g., Audio sync question or UI suggestion'
                  }
                  className="w-full px-3.5 py-2.5 bg-zinc-950/80 border border-zinc-800 rounded-xl text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500/70 transition-colors"
                />
              </div>

              {/* Message Details */}
              <div className="space-y-1.5">
                <label htmlFor="feedback-message" className="text-xs font-semibold text-zinc-400">
                  {type === 'idea' ? 'Detailed Suggestion' : type === 'rating' ? 'Review & Experience' : 'Details / Description'} <span className="text-red-400">*</span>
                </label>
                <textarea
                  id="feedback-message"
                  required
                  rows={4}
                  data-focusable="true"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    type === 'idea'
                      ? 'Describe your idea and why it would be useful...'
                      : type === 'rating'
                      ? 'Tell us what you like or what could be better...'
                      : 'What feedback or issue would you like to share?'
                  }
                  className="w-full px-3.5 py-2.5 bg-zinc-950/80 border border-zinc-800 rounded-xl text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500/70 transition-colors resize-none custom-scrollbar"
                />
              </div>

              {/* Device context pill */}
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-950/40 border border-zinc-800/60 text-[11px] text-zinc-400">
                {isTizenDevice() ? (
                  <Tv className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" />
                ) : (
                  <Monitor className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" />
                )}
                <span>
                  Sending from: <strong className="text-zinc-300">{isTizenDevice() ? 'Smart TV' : 'Web Device'}</strong> ({window.screen.width}x{window.screen.height})
                </span>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-3 border-t border-zinc-800/80">
                <button
                  type="button"
                  data-focusable="true"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800/60 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-focusable="true"
                  disabled={isSubmitting || !message.trim()}
                  className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl font-medium text-sm shadow-lg shadow-purple-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Submit Feedback
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
