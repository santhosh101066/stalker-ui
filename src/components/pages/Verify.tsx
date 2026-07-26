import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/services/api';
import { toast } from 'react-toastify';
import {
  KeyRound,
  Loader2,
  CheckCircle2,
  ShieldAlert,
  Camera,
  ScanLine,
  X,
} from 'lucide-react';
import { Html5QrcodeScanner } from 'html5-qrcode';

export default function Verify() {
  const { isLoggedIn, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const codeParam = searchParams.get('code') || '';

  const [userCode, setUserCode] = useState(codeParam);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scanParam = searchParams.get('scan') === 'true';

  // Scanner state
  const [showScanner, setShowScanner] = useState(scanParam);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  // If not logged in, redirect to login page with this page as redirect target
  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      const scanQuery = scanParam ? '&scan=true' : '';
      const redirectUrl = encodeURIComponent(
        `/verify?code=${userCode}${scanQuery}`
      );
      toast.info('Please sign in first to authorize devices.');
      navigate(`/login?redirect=${redirectUrl}`);
    }
  }, [isLoggedIn, authLoading, navigate, userCode, scanParam]);

  const handleAuthorize = useCallback(
    async (codeToUse?: string) => {
      const finalCode = (codeToUse || userCode).trim();
      if (!finalCode) {
        toast.error('Please enter a valid authorization code');
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const response = await api.post<{ success: boolean; message?: string }>(
          '/auth/device/authorize',
          {
            userCode: finalCode,
          }
        );

        if (response.data?.success) {
          setSuccess(true);
          toast.success('Device authorized successfully!');
        } else {
          setError('Failed to authorize device. Please check the code.');
        }
      } catch (err) {
        console.error(err);
        const errorVal = err as Error;
        setError(
          errorVal.message ||
            'Verification failed. The code may be invalid or expired.'
        );
      } finally {
        setLoading(false);
      }
    },
    [userCode]
  );

  // Handle manual/normal form submit
  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleAuthorize();
  };

  // Automatically submit if code is in query parameter and logged in
  useEffect(() => {
    if (isLoggedIn && codeParam && !success && !loading && !error) {
      handleAuthorize(codeParam);
    }
  }, [isLoggedIn, codeParam, success, loading, error, handleAuthorize]);

  // Clean up scanner on unmount or close
  const stopScanner = useCallback(() => {
    if (scannerRef.current) {
      scannerRef.current.clear().catch((err) => {
        console.warn('Failed to clear scanner:', err);
      });
      scannerRef.current = null;
    }
    setShowScanner(false);
  }, []);

  useEffect(() => {
    if (showScanner) {
      // Small timeout to let the container render in DOM
      const timer = setTimeout(() => {
        try {
          const scanner = new Html5QrcodeScanner(
            'reader',
            {
              fps: 10,
              qrbox: { width: 250, height: 250 },
            },
            /* verbose= */ false
          );

          scanner.render(
            (decodedText) => {
              // Successfully decoded
              try {
                let code = null;
                
                // Extract code from hash routing query string (e.g. /#/verify?code=XYZ)
                const hashIndex = decodedText.indexOf('#');
                if (hashIndex !== -1) {
                  const hashPart = decodedText.substring(hashIndex);
                  const searchIndex = hashPart.indexOf('?');
                  if (searchIndex !== -1) {
                    const hashParams = new URLSearchParams(hashPart.substring(searchIndex));
                    code = hashParams.get('code');
                  }
                }

                // Fallback to standard URL search params if not found in hash
                if (!code) {
                  const url = new URL(decodedText);
                  code = url.searchParams.get('code');
                }

                if (code) {
                  setUserCode(code);
                  stopScanner();
                  handleAuthorize(code);
                } else {
                  // Fallback if URL parsed but no code parameter found
                  setUserCode(decodedText);
                  stopScanner();
                  handleAuthorize(decodedText);
                }
              } catch {
                // If not a valid URL, treat decoded text as raw code
                setUserCode(decodedText);
                stopScanner();
                handleAuthorize(decodedText);
              }
            },
            () => {
              // Can ignore noise scanner frame failures
            }
          );

          scannerRef.current = scanner;
        } catch (err) {
          console.error('Failed to initialize QR scanner:', err);
          toast.error('Could not open camera scanner');
          setShowScanner(false);
        }
      }, 100);

      return () => {
        clearTimeout(timer);
        if (scannerRef.current) {
          scannerRef.current.clear().catch(() => {});
          scannerRef.current = null;
        }
      };
    }
  }, [showScanner, stopScanner, handleAuthorize]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-gray-950 via-slate-950 to-indigo-950 font-sans text-gray-200">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-gray-950 via-slate-950 to-indigo-950 px-4 font-sans text-gray-200">
      <div className="flex w-full max-w-md flex-col items-center rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        {/* Logo */}
        <div className="mb-8 flex items-center">
          <img
            src="stalker-logo.svg"
            className="w-28 cursor-pointer sm:w-32"
            alt="Stalker Logo"
            onClick={() => navigate('/')}
          />
        </div>

        {success ? (
          /* Success Screen */
          <div className="flex w-full flex-col items-center space-y-6 py-6 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full border border-green-500/20 bg-green-500/10 text-green-400">
              <CheckCircle2 className="h-12 w-12" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-white">TV Authorized!</h2>
              <p className="max-w-xs text-sm text-gray-400">
                Your Smart TV is now logged in as{' '}
                <span className="font-semibold text-indigo-400">
                  {user?.name}
                </span>
                .
              </p>
            </div>
            <p className="text-xs text-gray-500">
              You can close this tab now. The TV screen will update
              automatically.
            </p>
            <button
              onClick={() => navigate('/')}
              className="hover:bg-slate-750 border-slate-750 mt-4 w-full rounded-xl border bg-slate-800 py-3.5 font-bold text-gray-300 transition-all duration-300"
            >
              Go to Web Portal
            </button>
          </div>
        ) : showScanner ? (
          /* Live Scanner Container */
          <div className="flex w-full flex-col items-center">
            <div className="mb-4 flex w-full items-center justify-between">
              <div className="flex items-center space-x-2 font-bold text-indigo-400">
                <ScanLine className="h-5 w-5 animate-pulse" />
                <span>Scanning QR Code</span>
              </div>
              <button
                onClick={stopScanner}
                className="hover:bg-slate-750 rounded-xl bg-slate-800 p-1.5 text-gray-400 transition-colors hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div
              id="reader"
              className="border-slate-850 aspect-square w-full overflow-hidden rounded-2xl border-2 bg-black shadow-inner"
            ></div>
            <p className="mt-4 text-center text-xs text-gray-500">
              Align the QR code from your TV screen inside the scanning area
            </p>
          </div>
        ) : (
          /* Entry Screen */
          <div className="flex w-full flex-col items-center">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-400">
              <KeyRound className="h-8 w-8" />
            </div>

            <h2 className="mb-2 text-center text-xl font-bold">
              Authorize Smart TV
            </h2>
            <p className="mb-6 text-center text-sm text-gray-400">
              Logged in as{' '}
              <span className="font-semibold text-indigo-400">
                {user?.email}
              </span>
              . Confirm the 6-character code on your TV screen to pair the
              device.
            </p>

            {/* In-app Scanner Toggle Button */}
            <button
              onClick={() => setShowScanner(true)}
              className="mb-6 flex w-full items-center justify-center space-x-2.5 rounded-2xl border border-indigo-500/20 bg-indigo-600/20 py-3.5 font-bold text-indigo-400 transition-all hover:border-indigo-500/30 hover:bg-indigo-600/30"
            >
              <Camera className="h-5 w-5" />
              <span>Scan QR Code with Camera</span>
            </button>

            <div className="relative mb-4 flex w-full items-center py-2">
              <div className="flex-grow border-t border-slate-800"></div>
              <span className="mx-4 flex-shrink text-xs font-semibold uppercase tracking-wider text-slate-500">
                or enter manually
              </span>
              <div className="flex-grow border-t border-slate-800"></div>
            </div>

            <form onSubmit={onSubmit} className="w-full space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  TV Authorization Code
                </label>
                <input
                  type="text"
                  value={userCode}
                  onChange={(e) => setUserCode(e.target.value)}
                  placeholder="e.g. AB-CDE"
                  maxLength={10}
                  className="w-full rounded-2xl border border-slate-800 bg-slate-950 py-4 text-center font-mono text-2xl font-extrabold tracking-widest text-indigo-400 transition-all duration-300 hover:border-indigo-500/30 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {error && (
                <div className="flex w-full items-start space-x-3 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-left">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                  <span className="text-sm leading-snug text-red-400">
                    {error}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 py-4 font-semibold text-white shadow-xl shadow-indigo-600/10 transition-all duration-300 hover:from-indigo-400 hover:to-violet-500 hover:shadow-indigo-500/20 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Authorizing Device...</span>
                  </>
                ) : (
                  <span>Authorize TV Device</span>
                )}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
