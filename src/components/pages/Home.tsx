import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import {
  Play,
  Shield,
  Tv,
  Sparkles,
  ChevronRight,
  Bug,
  Rocket,
  AlertCircle,
} from 'lucide-react';
import { isTizenDevice } from '@/utils/helpers';

export default function Home() {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isTizenDevice()) {
      navigate('/login');
    }
  }, [navigate]);

  const handleLaunch = () => {
    if (isLoggedIn) {
      navigate('/');
    } else {
      navigate('/login');
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-gradient-to-br from-gray-950 via-slate-950 to-indigo-950 text-gray-100 selection:bg-indigo-500 selection:text-white">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-gray-800/40 px-6 py-5 backdrop-blur-md">
        <div className="flex items-center">
          <img
            src="stalker-logo.svg"
            className="w-24 cursor-pointer sm:w-28 md:w-36"
            alt="Stalker Logo"
            onClick={() => navigate('/')}
          />
        </div>

        <div>
          {isLoggedIn ? (
            <button
              onClick={() => navigate('/')}
              className="flex items-center space-x-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-md shadow-indigo-600/10 transition-all duration-300 hover:scale-[1.02] hover:bg-indigo-500 hover:shadow-indigo-500/20"
            >
              <span>TV Portal</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={() => navigate('/login')}
              className="rounded-xl border border-gray-700/50 bg-gray-800 px-5 py-2.5 text-sm font-medium text-gray-200 transition-all duration-300 hover:scale-[1.02] hover:bg-gray-700/80"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <main className="mx-auto flex w-full max-w-6xl flex-grow items-center px-6 py-16">
        <div className="grid w-full items-center gap-12 md:grid-cols-12">
          <div className="space-y-8 text-left md:col-span-7">
            <div className="inline-flex items-center space-x-2 rounded-full border border-indigo-500/20 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Next-Gen IPTV Client</span>
            </div>

            <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              A Premium Hub for{' '}
              <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
                Stalker Streams
              </span>
            </h1>

            <p className="max-w-xl text-lg leading-relaxed text-gray-400">
              Connect your Stalker middleware or Xtream codes provider and enjoy
              seamless live television, high-definition movies, and serials in a
              responsive, gorgeous, and dynamic interface optimized for both Web
              and Smart TVs.
            </p>

            <div className="flex flex-col gap-4 pt-2 sm:flex-row">
              <button
                onClick={handleLaunch}
                className="flex cursor-pointer items-center justify-center space-x-3 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 px-8 py-4 text-base font-semibold text-white shadow-xl shadow-indigo-500/20 transition-all duration-300 hover:scale-[1.03] hover:from-indigo-400 hover:to-violet-500 hover:shadow-indigo-500/30"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>
                  {isLoggedIn ? 'Launch TV Portal' : 'Start Watching Now'}
                </span>
              </button>

              {!isLoggedIn && (
                <button
                  onClick={() => navigate('/verify')}
                  className="border-gray-850 flex cursor-pointer items-center justify-center space-x-2 rounded-2xl border bg-gray-900/60 px-8 py-4 text-base font-semibold text-gray-200 transition-all duration-300 hover:scale-[1.02] hover:bg-gray-800/80"
                >
                  <span>Authorize TV Device</span>
                </button>
              )}
            </div>
          </div>

          <div className="relative hidden md:col-span-5 md:block">
            <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-indigo-500 to-violet-600 opacity-20 blur-2xl"></div>
            <div className="relative flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-3xl border border-gray-800 bg-gray-900/60 p-6 shadow-2xl backdrop-blur-md">
              <div className="border-gray-850 flex items-center justify-between border-b pb-4">
                <div className="flex space-x-2">
                  <div className="h-3.5 w-3.5 rounded-full bg-red-500/80"></div>
                  <div className="h-3.5 w-3.5 rounded-full bg-yellow-500/80"></div>
                  <div className="h-3.5 w-3.5 rounded-full bg-green-500/80"></div>
                </div>
                <div className="h-3 w-16 rounded-full bg-gray-800"></div>
              </div>

              <div className="flex flex-grow items-center justify-center">
                <div className="space-y-3 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-indigo-500/20 bg-indigo-500/10 text-indigo-400">
                    <Tv className="h-8 w-8" />
                  </div>
                  <div className="text-sm font-semibold tracking-wide text-gray-300">
                    Smart TV Ready
                  </div>
                  <div className="max-w-[200px] text-xs text-gray-500">
                    Optimized keyboard and remote controller navigation.
                  </div>
                </div>
              </div>

              <div className="border-gray-850 flex items-center justify-between border-t pt-4 text-xs text-gray-500">
                <span>Cloud Sync Enabled</span>
                <span>Active Profile</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Features List */}
      <section className="border-t border-gray-900/80 bg-gray-950/40 px-6 py-16">
        <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-3">
          <div className="border-gray-850 space-y-4 rounded-2xl border bg-gray-900/40 p-6 text-left">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-400">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold">Cloud Synchronization</h3>
            <p className="text-sm leading-relaxed text-gray-400">
              Your favorites list, channel recents, and watch progress are
              synced on the fly to your personal user account.
            </p>
          </div>

          <div className="border-gray-850 space-y-4 rounded-2xl border bg-gray-900/40 p-6 text-left">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10 text-violet-400">
              <Tv className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold">QR Device Authorization</h3>
            <p className="text-sm leading-relaxed text-gray-400">
              No tedious passwords typing on TV screens. Simply scan the
              generated QR code with your mobile device and log in instantly.
            </p>
          </div>

          <div className="border-gray-850 space-y-4 rounded-2xl border bg-gray-900/40 p-6 text-left">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-fuchsia-500/20 bg-fuchsia-500/10 text-fuchsia-400">
              <Shield className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold">Unified Media Center</h3>
            <p className="text-sm leading-relaxed text-gray-400">
              Consolidate your Stalker middleware and Xtream Codes TV streams
              and VOD libraries in one single, high-performance platform.
            </p>
          </div>
        </div>
      </section>

      {/* Tracker: Known Bugs & Upcoming Features */}
      <section className="border-t border-gray-900 bg-gray-950/80 px-6 py-16">
        <div className="mx-auto grid max-w-6xl gap-12 md:grid-cols-2">
          {/* Known Bugs Column */}
          <div className="space-y-6 text-left">
            <div className="border-gray-850 flex items-center space-x-3 border-b pb-3">
              <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-2 text-rose-400">
                <Bug className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold tracking-wide">
                Known System Bugs
              </h2>
            </div>

            <div className="space-y-3.5">
              <div className="border-gray-850/60 flex items-start space-x-3 rounded-xl border bg-slate-900/30 p-4">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <p className="text-sm leading-normal text-gray-400">
                  <strong className="text-gray-200">
                    Continue Watching Delay:
                  </strong>{' '}
                  Progress tiles may occasionally ghost or cache incorrectly
                  under edge network loops.
                </p>
              </div>

              <div className="border-gray-850/60 flex items-start space-x-3 rounded-xl border bg-slate-900/30 p-4">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <p className="text-sm leading-normal text-gray-400">
                  <strong className="text-gray-200">History Reset Flow:</strong>{' '}
                  Clear Data trigger does not completely scrub the interactive
                  Continue Watching active cache files.
                </p>
              </div>

              <div className="border-gray-850/60 flex items-start space-x-3 rounded-xl border bg-slate-900/30 p-4">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <p className="text-sm leading-normal text-gray-400">
                  <strong className="text-gray-200">
                    Category Sorting & Desync:
                  </strong>{' '}
                  Last viewed category configurations are pulled from local
                  storage and may not accurately match state changes across
                  multi-device logins.
                </p>
              </div>

              <div className="border-gray-850/60 flex items-start space-x-3 rounded-xl border bg-slate-900/30 p-4">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <p className="text-sm leading-normal text-gray-400">
                  <strong className="text-gray-200">
                    Google Registration Warning:
                  </strong>{' '}
                  New non-pre-registered email log-ins show up with generic
                  error styling rather than an explicit access submission
                  confirmation state.
                </p>
              </div>

              <div className="border-gray-850/60 flex items-start space-x-3 rounded-xl border bg-slate-900/30 p-4">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <p className="text-sm leading-normal text-gray-400">
                  <strong className="text-gray-200">
                    Autoplay Hook initialization:
                  </strong>{' '}
                  Next episode auto-progression loop fails on content launched
                  from Continue Watching unless the first chapter is selected
                  manually.
                </p>
              </div>
            </div>
          </div>

          {/* Upcoming Features Column */}
          <div className="space-y-6 text-left">
            <div className="border-gray-850 flex items-center space-x-3 border-b pb-3">
              <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2 text-emerald-400">
                <Rocket className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold tracking-wide">
                Upcoming Features
              </h2>
            </div>

            <div className="space-y-4">
              <div className="relative space-y-1 border-l-2 border-indigo-500/30 pl-6">
                <div className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.8)]"></div>
                <h4 className="text-sm font-semibold text-gray-200">
                  Advanced Multi-Device Sync
                </h4>
                <p className="text-xs leading-relaxed text-gray-400">
                  Migrating local storage arrays into cloud configurations for
                  instantaneous state replication.
                </p>
              </div>

              <div className="relative space-y-1 border-l-2 border-indigo-500/30 pl-6">
                <div className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-indigo-400"></div>
                <h4 className="text-sm font-semibold text-gray-200">
                  Expanded TV Browser Support
                </h4>
                <p className="text-xs leading-relaxed text-gray-400">
                  Optimizing responsive controls and layouts for generic
                  internal web applications on smart televisions.
                </p>
              </div>

              <div className="relative space-y-1 border-l-2 border-indigo-500/30 pl-6">
                <div className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-indigo-400"></div>
                <h4 className="text-sm font-semibold text-gray-200">
                  User Feature Request Pipeline
                </h4>
                <p className="text-xs leading-relaxed text-gray-400">
                  Direct community implementation board allowing viewers to
                  submit and upvote client modifications.
                </p>
              </div>

              <div className="relative space-y-1 border-l-2 border-indigo-500/30 pl-6">
                <div className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-indigo-400"></div>
                <h4 className="text-sm font-semibold text-gray-200">
                  Centralized Bug Report Collection
                </h4>
                <p className="text-xs leading-relaxed text-gray-400">
                  Automated exception logging to capture interface issues and
                  improve application stability.
                </p>
              </div>

              <div className="relative space-y-1 border-l-2 border-indigo-500/30 pl-6">
                <div className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-indigo-400"></div>
                <h4 className="text-sm font-semibold text-gray-200">
                  Push Notification Engine
                </h4>
                <p className="text-xs leading-relaxed text-gray-400">
                  Real-time inside-app banners and notifications regarding admin
                  approvals, maintenance logs, or fresh updates.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-900 bg-gray-950 py-6 text-center text-xs text-gray-500">
        <p>
          &copy; {new Date().getFullYear()} Stalker VOD Portal. All Rights
          Reserved.
        </p>
      </footer>
    </div>
  );
}
