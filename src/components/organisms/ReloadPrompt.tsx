import React from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, Sparkles, X } from 'lucide-react';

export const ReloadPrompt: React.FC = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      if (r) {
        // Check for updates every 1 hour automatically
        setInterval(
          () => {
            r.update().catch(() => {});
          },
          60 * 60 * 1000
        );
      }
    },
    onRegisterError(error) {
      console.error('SW registration error', error);
    },
  });

  const close = () => {
    setNeedRefresh(false);
  };

  if (!needRefresh) {
    return null;
  }

  return (
    <div className="fixed bottom-6 right-6 z-[99999] flex max-w-sm items-center gap-4 rounded-2xl border border-blue-500/30 bg-slate-900/95 p-4 text-white shadow-2xl backdrop-blur-xl transition-all duration-300">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400">
        <Sparkles className="h-5 w-5 animate-pulse text-blue-400" />
      </div>

      <div className="flex-1">
        <h4 className="text-sm font-bold tracking-wide text-white">
          Update Available
        </h4>
        <p className="text-xs text-slate-300">
          A new version of the app is available.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => updateServiceWorker(true)}
          data-focusable="true"
          className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg transition-all duration-200 hover:bg-blue-500 active:scale-95 focus:ring-2 focus:ring-blue-400 [&.focused]:ring-2 [&.focused]:ring-blue-400"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Update</span>
        </button>

        <button
          onClick={close}
          data-focusable="true"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus:ring-1 focus:ring-slate-500 [&.focused]:bg-slate-800 [&.focused]:text-white"
          title="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default ReloadPrompt;
