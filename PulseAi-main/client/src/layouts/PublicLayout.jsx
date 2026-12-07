import { Link, Outlet, useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

export default function PublicLayout() {
  const location = useLocation();
  const isSignup = location.pathname === '/signup';
  const envLabel = import.meta.env.VITE_APP_ENV || 'development';

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Persistent System Banner */}
      <div className="border-b border-slate-800 bg-slate-900 px-4 py-1.5 text-center text-xs font-medium tracking-wide text-slate-200">
        PulseWorks AI | {envLabel}
      </div>

      {/* Main Centered Auth Area */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">PulseWorks AI</h1>
          <p className="mt-1 text-sm text-slate-500">
            Intelligent task orchestration & document workspace
          </p>
        </div>

        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {/* Login / Signup Navigation Tabs */}
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <Link
              to="/login"
              className={`rounded-lg py-2 text-center text-sm font-medium transition ${
                !isSignup
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              className={`rounded-lg py-2 text-center text-sm font-medium transition ${
                isSignup
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create account
            </Link>
          </div>

          <Outlet />
        </div>
      </main>
    </div>
  );
}
