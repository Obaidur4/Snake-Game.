import { X, ShieldCheck, UserCheck } from 'lucide-react';
import { AVATAR_OPTIONS } from '../config/assets';

interface AuthModalProps {
  open: boolean;
  isSigningIn: boolean;
  errorMessage: string | null;
  firebaseReady: boolean;
  onClose: () => void;
  onGoogleSignIn: () => void;
  onContinueGuest: () => void;
}

export function AuthModal({
  open,
  isSigningIn,
  errorMessage,
  firebaseReady,
  onClose,
  onGoogleSignIn,
  onContinueGuest,
}: AuthModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-arena-gameover relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-slate-900 shadow-2xl dark:border-white/10 dark:bg-[#0D1217] dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <img
            src={AVATAR_OPTIONS[0].src}
            alt="Snake Arena emblem"
            referrerPolicy="no-referrer"
            className="h-11 w-11 rounded-xl border border-emerald-500/30 object-cover"
          />
          <div>
            <h2 id="auth-modal-title" className="font-display text-2xl font-bold tracking-tight">
              Player Account
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Sign in or create an account to save rankings online.
            </p>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
            <span>
              Google sign-in automatically creates your Snake Arena profile, syncs achievements, and unlocks Daily, Weekly, and All-Time leaderboards.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
            <span>
              Guest players can play immediately, though guest scores remain stored locally on this device and are not linked to online rankings.
            </span>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-600 dark:text-rose-300"
          >
            {errorMessage}
          </div>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            disabled={isSigningIn || !firebaseReady}
            onClick={onGoogleSignIn}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#052E16"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            {isSigningIn ? 'Signing in...' : 'Continue with Google'}
          </button>

          <button
            type="button"
            onClick={onContinueGuest}
            className="flex w-full items-center justify-center rounded-xl border border-slate-300 bg-transparent px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            Continue as Guest
          </button>
        </div>

        {!firebaseReady && (
          <p className="mt-4 text-center text-xs text-amber-600 dark:text-amber-400">
            Online authentication is unavailable right now. Guest mode remains fully playable.
          </p>
        )}
      </div>
    </div>
  );
}
