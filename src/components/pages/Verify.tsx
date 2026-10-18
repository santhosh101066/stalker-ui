import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/services/api';
import { toast } from 'react-toastify';
import {
  KeyRound,
  Loader2,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';

export default function Verify() {
  const { isLoggedIn, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const codeParam = searchParams.get('code') || '';

  const [userCode, setUserCode] = useState(codeParam);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // If not logged in, redirect to login page with this page as redirect target
  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      const redirectUrl = encodeURIComponent(`/verify?code=${userCode}`);
      toast.info('Please sign in first to authorize devices.');
      navigate(`/login?redirect=${redirectUrl}`);
    }
  }, [isLoggedIn, authLoading, navigate, userCode]);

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

  // Handle manual form submit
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
              . Enter the exact case-sensitive code (including the hyphen "-") shown on your TV screen to pair the device.
            </p>

            <form onSubmit={onSubmit} className="w-full space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  TV Authorization Code
                </label>
                <input
                  type="text"
                  value={userCode}
                  onChange={(e) => setUserCode(e.target.value.toUpperCase())}
                  placeholder="e.g. ABC-D12"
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
