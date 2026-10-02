import React, { useState, useEffect, useCallback } from 'react';
import { Loader2 } from 'lucide-react';
import { BASE_URL } from '@/services/api';
import { ErrorReportModal } from '@/components/molecules/ErrorReportModal';

interface ServerConnectionGuardProps {
  children: React.ReactNode;
}

export const ServerConnectionGuard: React.FC<ServerConnectionGuardProps> = ({
  children,
}) => {
  const [serverConnected, setServerConnected] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(true);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [focusedButton, setFocusedButton] = useState<'retry' | 'exit'>('retry');
  const [focusedConfirmButton, setFocusedConfirmButton] = useState<
    'yes' | 'no'
  >('no');

  const checkConnection = useCallback(async () => {
    setChecking(true);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`${BASE_URL}/auth/health`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        setServerConnected(true);
      } else {
        setServerConnected(false);
      }
    } catch {
      setServerConnected(false);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  // Handle remote keys/arrows for navigation when disconnected
  useEffect(() => {
    if (serverConnected === false) {
      const handleKeyDown = (e: KeyboardEvent) => {
        // Exit/Back key: 10009 (Tizen Back), 8 (Backspace), 27 (Escape)
        if (e.keyCode === 10009 || e.keyCode === 8 || e.keyCode === 27) {
          e.preventDefault();
          if (showExitConfirm) {
            setShowExitConfirm(false);
          } else {
            setShowExitConfirm(true);
            setFocusedConfirmButton('no');
          }
          return;
        }

        // Left / Right keys: 37 (Left), 39 (Right)
        if (e.keyCode === 37 || e.keyCode === 39) {
          e.preventDefault();
          if (showExitConfirm) {
            setFocusedConfirmButton((prev) => (prev === 'yes' ? 'no' : 'yes'));
          } else {
            setFocusedButton((prev) => (prev === 'retry' ? 'exit' : 'retry'));
          }
          return;
        }

        // Enter key: 13
        if (e.keyCode === 13) {
          e.preventDefault();
          if (showExitConfirm) {
            if (focusedConfirmButton === 'yes') {
              // Exit application
              const tizenWin = window as unknown as {
                tizen?: {
                  application?: {
                    getCurrentApplication: () => { exit: () => void };
                  };
                };
              };
              if (tizenWin.tizen && tizenWin.tizen.application) {
                try {
                  tizenWin.tizen.application.getCurrentApplication().exit();
                } catch (err) {
                  console.error('Failed to exit Tizen app:', err);
                }
              } else {
                window.close();
              }
            } else {
              setShowExitConfirm(false);
            }
          } else {
            if (focusedButton === 'retry') {
              checkConnection();
            } else {
              setShowExitConfirm(true);
              setFocusedConfirmButton('no');
            }
          }
          return;
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [
    serverConnected,
    showExitConfirm,
    focusedButton,
    focusedConfirmButton,
    checkConnection,
  ]);

  if (checking) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-gray-950 via-slate-950 to-indigo-950 font-sans text-gray-200">
        <Loader2 className="mb-4 h-12 w-12 animate-spin text-indigo-500" />
        <p className="animate-pulse text-lg text-slate-400">
          Connecting to server...
        </p>
      </div>
    );
  }

  if (serverConnected === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-gray-950 to-zinc-900 p-6 font-sans text-gray-200">
        <div className="flex w-full max-w-md flex-col items-center rounded-3xl border border-white/10 bg-white/5 p-8 text-center shadow-2xl backdrop-blur-xl">
          <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/10 text-red-500">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="h-8 w-8"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
              />
            </svg>
          </div>
          <h1 className="mb-2 text-2xl font-bold text-white">
            Connection Failed
          </h1>
          <p className="mb-8 text-sm leading-relaxed text-slate-400">
            Unable to connect to the Stalker backend server. Please make sure
            you are connected to the network.
          </p>

          <div className="flex w-full flex-col gap-3 sm:flex-row">
            <button
              onClick={() => checkConnection()}
              onMouseEnter={() => setFocusedButton('retry')}
              className={`flex-1 rounded-2xl border px-6 py-3 font-medium transition-all duration-200 ${
                focusedButton === 'retry'
                  ? 'scale-[1.03] border-indigo-500 bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'border-white/10 bg-white/5 text-slate-300'
              }`}
            >
              Retry Connection
            </button>
            <button
              onClick={() => setShowReportModal(true)}
              className="flex-1 rounded-2xl border border-red-500/30 bg-red-500/10 px-6 py-3 font-medium text-red-400 transition-all duration-200 hover:bg-red-500/20 hover:text-red-300"
            >
              Report Issue
            </button>
            <button
              onClick={() => {
                setShowExitConfirm(true);
                setFocusedConfirmButton('no');
              }}
              onMouseEnter={() => setFocusedButton('exit')}
              className={`flex-1 rounded-2xl border px-6 py-3 font-medium transition-all duration-200 ${
                focusedButton === 'exit'
                  ? 'scale-[1.03] border-rose-500/50 bg-rose-600/25 text-rose-400 shadow-lg shadow-rose-600/10'
                  : 'border-white/10 bg-white/5 text-slate-300'
              }`}
            >
              Exit
            </button>
          </div>
        </div>

        <ErrorReportModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          defaultError="Backend server connection failure (Health check failed)"
          mediaInfo={{
            title: 'Server Connection Failure',
            type: 'Network Connectivity',
          }}
        />

        {showExitConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6 backdrop-blur-md">
            <div className="flex w-full max-w-sm flex-col items-center rounded-3xl border border-slate-800 bg-[#0d0f17] p-8 text-center shadow-2xl">
              <h2 className="mb-3 text-xl font-bold text-white">
                Exit Application
              </h2>
              <p className="mb-8 text-sm text-slate-400">
                Are you sure you want to exit the application?
              </p>
              <div className="flex w-full gap-4">
                <button
                  onClick={() => {
                    const tizenWin = window as unknown as {
                      tizen?: {
                        application?: {
                          getCurrentApplication: () => { exit: () => void };
                        };
                      };
                    };
                    if (tizenWin.tizen && tizenWin.tizen.application) {
                      try {
                        tizenWin.tizen.application
                          .getCurrentApplication()
                          .exit();
                      } catch (err) {
                        console.error('Failed to exit Tizen app:', err);
                      }
                    } else {
                      window.close();
                    }
                  }}
                  onMouseEnter={() => setFocusedConfirmButton('yes')}
                  className={`flex-1 rounded-2xl border py-3 font-medium transition-all duration-200 ${
                    focusedConfirmButton === 'yes'
                      ? 'scale-[1.03] border-rose-500 bg-rose-600 text-white shadow-lg shadow-rose-600/30'
                      : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  Yes, Exit
                </button>
                <button
                  onClick={() => setShowExitConfirm(false)}
                  onMouseEnter={() => setFocusedConfirmButton('no')}
                  className={`flex-1 rounded-2xl border py-3 font-medium transition-all duration-200 ${
                    focusedConfirmButton === 'no'
                      ? 'scale-[1.03] border-slate-600 bg-slate-700 text-white shadow-lg shadow-slate-700/30'
                      : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  No, Stay
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return <>{children}</>;
};
