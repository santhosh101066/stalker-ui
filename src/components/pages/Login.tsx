import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/services/api';
import { toast } from 'react-toastify';
import {
  Loader2,
  RefreshCw,
  KeyRound,
  Mail,
  ShieldAlert,
  User,
  Check,
} from 'lucide-react';
import { isTizenDevice } from '@/utils/helpers';

interface DeviceCodeResponse {
  deviceCode: string;
  userCode: string;
  verificationUrl: string;
  expiresIn: number;
}

export default function Login() {
  const { isLoggedIn, loginWithGoogle, loginWithCredentials } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/';

  // State for credentials login / signup
  const [isSignUp, setIsSignUp] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [credsLoading, setCredsLoading] = useState(false);
  const [credsError, setCredsError] = useState<string | null>(null);
  const [signupSuccess, setSignupSuccess] = useState<string | null>(null);

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredsError(null);
    setSignupSuccess(null);

    if (isSignUp) {
      if (!nameInput.trim() || !emailInput.trim() || !passwordInput) {
        toast.error('Full Name, email and password are required');
        return;
      }
      const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
      if (!passwordRegex.test(passwordInput)) {
        toast.error('Password is not matching its criteria');
        return;
      }
      setCredsLoading(true);
      try {
        const response = await api.post<{ success: boolean; message: string }>(
          '/auth/signup',
          {
            name: nameInput.trim(),
            email: emailInput.trim(),
            password: passwordInput,
          }
        );
        toast.success(response.data.message || 'Signup successful!');
        setSignupSuccess(
          response.data.message ||
            'Signup successful! Please wait for administrator approval.'
        );
        setNameInput('');
        setPasswordInput('');
      } catch (err) {
        const error = err as Error;
        let message = error.message;
        if (message.includes('Request failed:')) {
          message =
            'Signup failed. Email might already be registered or inputs are invalid.';
        }
        setCredsError(message || 'Signup failed');
      } finally {
        setCredsLoading(false);
      }
    } else {
      if (!emailInput.trim() || !passwordInput) {
        toast.error('Email and password are required');
        return;
      }
      setCredsLoading(true);
      try {
        await loginWithCredentials(emailInput.trim(), passwordInput);
        toast.success('Successfully logged in!');
        navigate(redirectPath);
      } catch (err) {
        const error = err as Error;
        let message = error.message;
        if (message.includes('403')) {
          message = 'Your account is pending administrator approval.';
        } else if (message.includes('401')) {
          message = 'Invalid email or password.';
        } else if (message.includes('400')) {
          message = 'Please login using Google Sign-In or contact support.';
        }
        setCredsError(message || 'Invalid email or password');
      } finally {
        setCredsLoading(false);
      }
    }
  };

  const toggleMode = () => {
    setIsSignUp(!isSignUp);
    setCredsError(null);
    setSignupSuccess(null);
    setNameInput('');
    setPasswordInput('');
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredsError(null);
    setSignupSuccess(null);
    if (!emailInput.trim()) {
      toast.error('Email is required');
      return;
    }
    setCredsLoading(true);
    try {
      const res = await api.post<{ success: boolean; message: string }>(
        '/auth/forgot-password',
        {
          email: emailInput.trim(),
        }
      );
      toast.success(res.data.message || 'Reset email sent successfully!');
      setSignupSuccess(
        res.data.message ||
          'If an account exists, a reset link has been sent to your email.'
      );
      setEmailInput('');
    } catch (err) {
      const error = err as { message?: string };
      setCredsError(error.message || 'Failed to request password reset link.');
    } finally {
      setCredsLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredsError(null);
    setSignupSuccess(null);

    const token = searchParams.get('token');
    if (!token) {
      toast.error('Reset token is missing from URL.');
      return;
    }

    const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!passwordRegex.test(passwordInput)) {
      toast.error('Password is not matching its criteria');
      return;
    }

    setCredsLoading(true);
    try {
      const res = await api.post<{ success: boolean; message: string }>(
        '/auth/reset-password',
        {
          token,
          password: passwordInput,
        }
      );
      toast.success(res.data.message || 'Password reset successfully!');
      toast.info('You can now log in with your new password.');
      setPasswordInput('');
      setActiveTab('web');
    } catch (err) {
      const error = err as { message?: string };
      setCredsError(error.message || 'Failed to reset password.');
    } finally {
      setCredsLoading(false);
    }
  };

  // Automatically forward if already logged in
  useEffect(() => {
    if (isLoggedIn) {
      navigate(redirectPath);
    }
  }, [isLoggedIn, navigate, redirectPath]);

  // State to toggle between Web Credentials and TV QR login flows
  const [activeTab, setActiveTab] = useState<'web' | 'tv' | 'forgot' | 'reset'>(
    isTizenDevice() ? 'tv' : 'web'
  );

  // Check for reset token in URL on mount
  useEffect(() => {
    const token = searchParams.get('token');
    if (token) {
      setActiveTab('reset');
    }
  }, [searchParams]);

  // TV Device flow state
  const [deviceFlow, setDeviceFlow] = useState<DeviceCodeResponse | null>(null);
  const [deviceStatus, setDeviceStatus] = useState<
    'pending' | 'expired' | 'loading'
  >('loading');
  const pollIntervalRef = useRef<number | null>(null);

  // Spatial arrow-key keyboard navigation for Login form inputs, tabs, and buttons
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement;
      const focusableSelectors =
        'input, button, [role="button"], a, #google-signin-btn';
      const focusables = Array.from(
        document.querySelectorAll(focusableSelectors)
      ).filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      }) as HTMLElement[];

      if (focusables.length === 0) return;
      const index = focusables.indexOf(active);

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const nextIdx = index + 1 < focusables.length ? index + 1 : 0;
        focusables[nextIdx].focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prevIdx = index - 1 >= 0 ? index - 1 : focusables.length - 1;
        focusables[prevIdx].focus();
      } else if (e.key === 'ArrowLeft' && active.tagName !== 'INPUT') {
        e.preventDefault();
        const prevIdx = index - 1 >= 0 ? index - 1 : focusables.length - 1;
        focusables[prevIdx].focus();
      } else if (e.key === 'ArrowRight' && active.tagName !== 'INPUT') {
        e.preventDefault();
        const nextIdx = index + 1 < focusables.length ? index + 1 : 0;
        focusables[nextIdx].focus();
      } else if (e.key === 'Enter') {
        // If focusing a button or links, trigger click on enter key press
        if (
          active &&
          (active.tagName === 'BUTTON' ||
            active.getAttribute('role') === 'button' ||
            active.tagName === 'A')
        ) {
          e.preventDefault();
          active.click();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, isSignUp, deviceStatus]);

  // Google Sign-In button rendering
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  interface GoogleCredentialResponse {
    credential: string;
  }

  // Handle Google Token Callback
  const handleCredentialResponse = useCallback(
    async (response: GoogleCredentialResponse) => {
      setGoogleLoading(true);
      try {
        await loginWithGoogle(response.credential);
        toast.success('Successfully logged in!');
        navigate(redirectPath);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (err: any) {
        // Extract the exact error message sent from the backend response
        const backendMessage = err.response?.data?.error;
        const defaultMessage =
          err.message ||
          'Authentication failed. Make sure your email is pre-registered.';

        // Prioritize displaying the backend message if it exists
        if (backendMessage) {
          if (
            backendMessage.toLowerCase().includes('pending') ||
            backendMessage.toLowerCase().includes('submitted') ||
            backendMessage.toLowerCase().includes('approval')
          ) {
            toast.info(backendMessage, { autoClose: 8000 });
            setCredsError(null);
            setSignupSuccess(backendMessage);
          } else {
            toast.error(backendMessage);
            setCredsError(backendMessage);
          }
        } else {
          toast.error(defaultMessage);
          setCredsError(defaultMessage);
        }
      } finally {
        setGoogleLoading(false);
      }
    },
    [loginWithGoogle, navigate, redirectPath]
  );

  // Setup Google Sign-in button
  useEffect(() => {
    if (activeTab !== 'web' || isLoggedIn || isSignUp) return;

    const win = window as typeof window & {
      google?: {
        accounts?: {
          id?: {
            initialize: (config: {
              client_id: string;
              callback: (res: GoogleCredentialResponse) => void;
            }) => void;
            renderButton: (
              el: HTMLElement,
              opts: {
                theme: string;
                size: string;
                text: string;
                shape: string;
                width: string;
              }
            ) => void;
          };
        };
      };
    };

    const initGoogle = () => {
      if (win.google?.accounts?.id) {
        clearInterval(checkInterval);
        win.google.accounts.id.initialize({
          client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
          callback: handleCredentialResponse,
        });

        if (googleBtnRef.current) {
          win.google.accounts.id.renderButton(googleBtnRef.current, {
            theme: 'filled_blue',
            size: 'large',
            text: 'signin_with',
            shape: 'rectangular',
            width: '280',
          });
        }
      }
    };

    // Poll for the Google SDK script load
    const checkInterval = setInterval(initGoogle, 100);
    return () => clearInterval(checkInterval);
  }, [activeTab, isLoggedIn, isSignUp, handleCredentialResponse]);

  // Poll server for device authorization status
  const startPolling = useCallback((deviceCode: string) => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);

    pollIntervalRef.current = window.setInterval(async () => {
      try {
        const response = await api.post<{
          status: 'pending' | 'authorized' | 'expired';
          accessToken?: string;
          refreshToken?: string;
          user?: { id: number; email: string; name: string; role: string };
        }>('/auth/device/poll', {
          deviceCode,
        });

        if (response.data) {
          const { status, accessToken, refreshToken, user } = response.data;
          if (status === 'authorized' && accessToken && refreshToken && user) {
            clearInterval(pollIntervalRef.current!);

            // Set context auth state
            localStorage.setItem('auth_token', accessToken);
            localStorage.setItem('refresh_token', refreshToken);
            localStorage.setItem('auth_user', JSON.stringify(user));

            toast.success(`Logged in as ${user.name}`);
            window.location.reload(); // Reload triggers AuthProvider init
          } else if (status === 'expired') {
            clearInterval(pollIntervalRef.current!);
            setDeviceStatus('expired');
          }
        }
      } catch (err) {
        console.error('Device poll error:', err);
      }
    }, 4000);
  }, []);

  // TV Login Device Flow initialization
  const startTVDeviceFlow = useCallback(async () => {
    setDeviceStatus('loading');
    setDeviceFlow(null);
    try {
      const response = await api.post<DeviceCodeResponse>('/auth/device/code');
      if (response.data) {
        setDeviceFlow(response.data);
        setDeviceStatus('pending');
        startPolling(response.data.deviceCode);
      }
    } catch (error) {
      console.error('Failed to start TV device flow:', error);
      toast.error('Failed to generate TV login code.');
      setDeviceStatus('expired');
    }
  }, [startPolling]);

  useEffect(() => {
    if (activeTab === 'tv' && !isLoggedIn) {
      startTVDeviceFlow();
    } else {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    }

    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, [activeTab, isLoggedIn, startTVDeviceFlow]);

  const qrCodeUrl = deviceFlow
    ? `https://api.qrserver.com/v1/create-qr-code/?size=400x400&color=255-255-255&bgcolor=15-23-42&data=${encodeURIComponent(
        deviceFlow.verificationUrl
      )}`
    : '';

  const passChecks = {
    length: passwordInput.length >= 8,
    capital: /[A-Z]/.test(passwordInput),
    number: /\d/.test(passwordInput),
    special: /[^A-Za-z0-9]/.test(passwordInput),
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-gray-950 via-slate-950 to-indigo-950 px-4 font-sans text-gray-200">
      <div
        className={`flex w-full flex-col items-center rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl transition-all duration-300 ${
          activeTab === 'tv' ? 'max-w-lg' : 'max-w-md'
        }`}
      >
        {/* Logo */}
        <div className="mb-6 flex items-center">
          <img
            src="stalker-logo.svg"
            className="w-28 cursor-pointer sm:w-32"
            alt="Stalker Logo"
            onClick={() => navigate('/')}
          />
        </div>

        {/* Tab Switcher */}
        {(activeTab === 'web' || activeTab === 'tv') && (
          <div className="mb-6 flex w-full rounded-2xl border border-slate-800/80 bg-slate-950 p-1.5">
            <button
              onClick={() => setActiveTab('web')}
              className={`flex-1 cursor-pointer rounded-xl py-2.5 text-xs font-bold transition-all duration-300 ${
                activeTab === 'web'
                  ? 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/10'
                  : 'hover:text-gray-255 text-gray-400'
              }`}
            >
              Credentials
            </button>
            <button
              onClick={() => setActiveTab('tv')}
              className={`flex-1 cursor-pointer rounded-xl py-2.5 text-xs font-bold transition-all duration-300 ${
                activeTab === 'tv'
                  ? 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/10'
                  : 'hover:text-gray-255 text-gray-400'
              }`}
            >
              Sign-in via QR
            </button>
          </div>
        )}

        {/* Web Tab Content */}
        {activeTab === 'web' && (
          <div className="flex w-full flex-col py-2 text-left">
            <h2 className="mb-2 text-center text-xl font-bold">
              {isSignUp ? 'Create Account' : 'Welcome Back'}
            </h2>
            <p className="mb-6 text-center text-sm text-gray-400">
              {isSignUp
                ? 'Sign up to request access to the streaming portal.'
                : 'Sign in with your email credentials or Google account.'}
            </p>

            <form
              onSubmit={handleCredentialsSubmit}
              className="w-full space-y-4"
            >
              {isSignUp && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="text-gray-550 absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        setCredsError(null);
                        setSignupSuccess(null);
                      }}
                      placeholder="John Doe"
                      className="hover:border-slate-750 w-full rounded-2xl border border-slate-800 bg-slate-950 py-3 pl-11 pr-4 text-sm text-gray-200 transition-all duration-300 focus:border-indigo-500 focus:outline-none"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="text-gray-550 absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      setCredsError(null);
                      setSignupSuccess(null);
                    }}
                    placeholder="name@example.com"
                    className="hover:border-slate-750 w-full rounded-2xl border border-slate-800 bg-slate-950 py-3 pl-11 pr-4 text-sm text-gray-200 transition-all duration-300 focus:border-indigo-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="text-gray-550 absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
                  <input
                    type="password"
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      setCredsError(null);
                      setSignupSuccess(null);
                    }}
                    placeholder="••••••••"
                    className="hover:border-slate-750 w-full rounded-2xl border border-slate-800 bg-slate-950 py-3 pl-11 pr-4 text-sm text-gray-200 transition-all duration-300 focus:border-indigo-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              {isSignUp && passwordInput.length > 0 && (
                <div className="space-y-1 rounded-2xl border border-slate-800/80 bg-slate-950/40 p-3.5 text-xs">
                  <div className="flex items-center space-x-2">
                    {passChecks.length ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <div className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-600" />
                    )}
                    <span
                      className={
                        passChecks.length ? 'text-gray-300' : 'text-gray-500'
                      }
                    >
                      At least 8 characters
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {passChecks.capital ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <div className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-600" />
                    )}
                    <span
                      className={
                        passChecks.capital ? 'text-gray-300' : 'text-gray-500'
                      }
                    >
                      One capital letter
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {passChecks.number ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <div className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-600" />
                    )}
                    <span
                      className={
                        passChecks.number ? 'text-gray-300' : 'text-gray-500'
                      }
                    >
                      One number
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {passChecks.special ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <div className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-600" />
                    )}
                    <span
                      className={
                        passChecks.special ? 'text-gray-300' : 'text-gray-500'
                      }
                    >
                      One special character
                    </span>
                  </div>
                </div>
              )}

              {credsError && (
                <div className="flex w-full items-start space-x-3 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-left">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                  <span className="text-sm leading-snug text-red-400">
                    {credsError}
                  </span>
                </div>
              )}

              {signupSuccess && (
                <div className="flex w-full items-start space-x-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-left">
                  <span className="text-sm leading-snug text-emerald-400">
                    {signupSuccess}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={credsLoading}
                className="flex w-full cursor-pointer items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 py-3.5 font-semibold text-white shadow-xl shadow-indigo-600/10 transition-all duration-300 hover:from-indigo-400 hover:to-violet-500 hover:shadow-indigo-500/20 disabled:opacity-50"
              >
                {credsLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{isSignUp ? 'Signing Up...' : 'Signing In...'}</span>
                  </>
                ) : (
                  <span>{isSignUp ? 'Request Access' : 'Log In'}</span>
                )}
              </button>
            </form>

            <div className="mt-4 text-center text-sm">
              <span className="text-gray-400">
                {isSignUp
                  ? 'Already have an account?'
                  : "Don't have an account?"}
              </span>
              <button
                onClick={toggleMode}
                className="ml-1 inline cursor-pointer border-none bg-transparent p-0 font-semibold text-indigo-400 underline hover:text-indigo-300 focus:outline-none"
              >
                {isSignUp ? 'Log In' : 'Sign Up'}
              </button>
            </div>

            {!isSignUp && (
              <div className="mt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('forgot');
                    setCredsError(null);
                    setSignupSuccess(null);
                  }}
                  className="duration-250 cursor-pointer text-xs text-gray-400 transition-colors hover:text-indigo-400"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {!isSignUp && (
              <>
                <div className="relative flex w-full items-center py-5">
                  <div className="flex-grow border-t border-slate-800/80"></div>
                  <span className="mx-4 flex-shrink text-xs font-semibold uppercase tracking-wider text-gray-500">
                    or sign in with
                  </span>
                  <div className="flex-grow border-t border-slate-800/80"></div>
                </div>

                {googleLoading ? (
                  <div className="flex w-full flex-col items-center space-y-3 py-2">
                    <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
                    <span className="text-xs text-gray-500">
                      Verifying credentials...
                    </span>
                  </div>
                ) : (
                  <div
                    ref={googleBtnRef}
                    id="google-signin-btn"
                    className="flex min-h-[44px] w-full justify-center"
                  ></div>
                )}
              </>
            )}
          </div>
        )}

        {/* TV Tab Content */}
        {activeTab === 'tv' && (
          <div className="flex w-full flex-col items-center py-2">
            <h2 className="mb-2 text-xl font-bold">Sign In via QR Code</h2>
            <p className="mb-6 text-center text-sm text-gray-400">
              Scan the QR code or visit the link on another device to authorize
              this browser session.
            </p>

            {deviceStatus === 'loading' && (
              <div className="flex flex-col items-center space-y-4 py-10">
                <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
                <span className="text-sm text-gray-500">
                  Generating authorization codes...
                </span>
              </div>
            )}

            {deviceStatus === 'pending' && deviceFlow && (
              <div className="flex w-full flex-col items-center space-y-6">
                {/* QR Code Container */}
                <div className="rounded-3xl border border-slate-800/80 bg-slate-950 p-5 shadow-2xl ring-1 ring-white/5">
                  {qrCodeUrl && (
                    <img
                      src={qrCodeUrl}
                      alt="QR Code to scan"
                      className="h-[260px] w-[260px] rounded-2xl sm:h-[280px] sm:w-[280px]"
                    />
                  )}
                </div>

                {/* User Authorization Code */}
                <div className="w-full rounded-2xl border border-slate-800/80 bg-slate-950 py-4 text-center">
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Authorization Code
                  </div>
                  <div className="select-all font-mono text-3xl font-extrabold tracking-widest text-indigo-400 sm:text-4xl">
                    {deviceFlow.userCode}
                  </div>
                </div>

                <div className="flex items-center space-x-2 text-xs text-gray-400">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                  <span>Waiting for authorization from mobile/browser...</span>
                </div>
              </div>
            )}

            {deviceStatus === 'expired' && (
              <div className="flex flex-col items-center space-y-4 py-8 text-center">
                <p className="text-sm text-red-400">
                  The authorization code has expired.
                </p>
                <button
                  onClick={startTVDeviceFlow}
                  data-focusable="true"
                  className="flex items-center space-x-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-600/10 transition-all duration-300 hover:bg-indigo-500"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Generate New Code</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Forgot Password View */}
        {activeTab === 'forgot' && (
          <div className="animate-in fade-in flex w-full flex-col py-2 text-left duration-200">
            <h2 className="mb-2 text-center text-xl font-bold">
              Reset Password
            </h2>
            <p className="mb-6 text-center text-sm text-gray-400">
              Enter your email address to request a secure password reset link.
            </p>
            <form
              onSubmit={handleForgotPasswordSubmit}
              className="w-full space-y-4"
            >
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="text-gray-550 absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      setCredsError(null);
                      setSignupSuccess(null);
                    }}
                    placeholder="name@example.com"
                    className="hover:border-slate-750 w-full rounded-2xl border border-slate-800 bg-slate-950 py-3 pl-11 pr-4 text-sm text-gray-200 transition-all duration-300 focus:border-indigo-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              {credsError && (
                <div className="flex w-full items-start space-x-3 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-left">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                  <span className="text-sm leading-snug text-red-400">
                    {credsError}
                  </span>
                </div>
              )}

              {signupSuccess && (
                <div className="flex w-full items-start space-x-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-left">
                  <span className="text-sm leading-snug text-emerald-400">
                    {signupSuccess}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={credsLoading}
                className="flex w-full cursor-pointer items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 py-3.5 text-sm font-semibold text-white shadow-xl shadow-indigo-600/10 transition-all duration-300 hover:from-indigo-400 hover:to-violet-500 hover:shadow-indigo-500/20 disabled:opacity-50"
              >
                {credsLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sending Reset Link...</span>
                  </>
                ) : (
                  <span>Send Reset Link</span>
                )}
              </button>
            </form>

            <div className="mt-6 text-center text-sm">
              <button
                onClick={() => {
                  setActiveTab('web');
                  setCredsError(null);
                  setSignupSuccess(null);
                }}
                className="inline cursor-pointer border-none bg-transparent p-0 font-semibold text-indigo-400 underline hover:text-indigo-300 focus:outline-none"
              >
                Back to Login
              </button>
            </div>
          </div>
        )}

        {/* Reset Password View */}
        {activeTab === 'reset' && (
          <div className="animate-in fade-in flex w-full flex-col py-2 text-left duration-200">
            <h2 className="mb-2 text-center text-xl font-bold">
              Create New Password
            </h2>
            <p className="mb-6 text-center text-sm text-gray-400">
              Enter your new secure password below to finalize your reset.
            </p>
            <form
              onSubmit={handleResetPasswordSubmit}
              className="w-full space-y-4"
            >
              <div className="space-y-1">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  New Password
                </label>
                <div className="relative">
                  <KeyRound className="text-gray-555 absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
                  <input
                    type="password"
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      setCredsError(null);
                      setSignupSuccess(null);
                    }}
                    placeholder="••••••••"
                    className="hover:border-slate-750 w-full rounded-2xl border border-slate-800 bg-slate-950 py-3 pl-11 pr-4 text-sm text-gray-200 transition-all duration-300 focus:border-indigo-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              {passwordInput.length > 0 && (
                <div className="space-y-1 rounded-2xl border border-slate-800/80 bg-slate-950/40 p-3.5 text-xs">
                  <div className="flex items-center space-x-2">
                    {passChecks.length ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <div className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-600" />
                    )}
                    <span
                      className={
                        passChecks.length ? 'text-gray-300' : 'text-gray-500'
                      }
                    >
                      At least 8 characters
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {passChecks.capital ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <div className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-600" />
                    )}
                    <span
                      className={
                        passChecks.capital ? 'text-gray-300' : 'text-gray-500'
                      }
                    >
                      One capital letter
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {passChecks.number ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <div className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-600" />
                    )}
                    <span
                      className={
                        passChecks.number ? 'text-gray-300' : 'text-gray-500'
                      }
                    >
                      One number
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {passChecks.special ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <div className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-600" />
                    )}
                    <span
                      className={
                        passChecks.special ? 'text-gray-300' : 'text-gray-500'
                      }
                    >
                      One special character
                    </span>
                  </div>
                </div>
              )}

              {credsError && (
                <div className="flex w-full items-start space-x-3 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-left">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                  <span className="text-sm leading-snug text-red-400">
                    {credsError}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={credsLoading}
                className="flex w-full cursor-pointer items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 py-3.5 text-sm font-semibold text-white shadow-xl shadow-indigo-600/10 transition-all duration-300 hover:from-indigo-400 hover:to-violet-500 hover:shadow-indigo-500/20 disabled:opacity-50"
              >
                {credsLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Resetting Password...</span>
                  </>
                ) : (
                  <span>Reset Password</span>
                )}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
