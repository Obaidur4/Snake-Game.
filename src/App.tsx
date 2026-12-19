import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Award, Menu, X } from 'lucide-react';
import { ACHIEVEMENTS, AVATAR_OPTIONS } from './config/assets';
import { auth, googleProvider, isFirebaseConfigured, isQuotaExceededError } from './services/firebase';
import {
  ensurePlayerProfile,
  grantAchievementToProfile,
  recordCompletedRunToProfile,
  updatePlayerIdentity,
} from './services/playerService';
import { submitVerifiedScore } from './services/leaderboardService';
import { soundEngine } from './audio/soundEngine';
import {
  getDailyChallenges,
  getUtcDayKey,
  loadDailyProgress,
  loadGuestProfile,
  loadSettings,
  saveDailyProgress,
  saveGuestProfile,
  saveSettings,
} from './utils/storage';
import type {
  AvatarId,
  GameModeId,
  GameSettings,
  PlayerProfile,
  RunSummary,
  ViewRoute,
} from './types/game';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameplayView } from './components/GameplayView';
import { HomeView } from './components/HomeView';
import { HowToPlayView } from './components/HowToPlayView';
import { LeaderboardView } from './components/LeaderboardView';
import { PlayerAvatar } from './components/PlayerAvatar';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';

interface ToastItem {
  id: number;
  title: string;
  subtitle?: string;
  kind: 'info' | 'achievement' | 'best';
}

function SnakeArenaApp() {
  const [booting, setBooting] = useState(true);
  const [route, setRoute] = useState<ViewRoute>('home');
  const [selectedMode, setSelectedMode] = useState<GameModeId>('classic');
  const [leaderboardMode, setLeaderboardMode] = useState<GameModeId>('classic');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile>(() => loadGuestProfile());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [lastRunSummary, setLastRunSummary] = useState<RunSummary | null>(null);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'submitting' | 'saved' | 'guest' | 'error'>('idle');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeqRef = useRef(0);
  const liveRunAchievementsRef = useRef<Set<string>>(new Set());

  const dayKey = useMemo(() => getUtcDayKey(), []);
  const dailyChallenges = useMemo(() => getDailyChallenges(dayKey), [dayKey]);
  const [dailyValues, setDailyValues] = useState<Record<string, number>>(
    () => loadDailyProgress(dayKey).values
  );

  // Brief animated boot splash
  useEffect(() => {
    const timer = window.setTimeout(() => setBooting(false), 620);
    return () => window.clearTimeout(timer);
  }, []);

  // Sync Tailwind v4 dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Sync settings to localStorage & Web Audio engine
  useEffect(() => {
    saveSettings(settings);
    soundEngine.configure(settings.sfxEnabled, settings.musicEnabled, settings.vibrationEnabled);
  }, [settings]);

  const pushToast = useCallback((title: string, subtitle?: string, kind: ToastItem['kind'] = 'info') => {
    toastSeqRef.current += 1;
    const id = toastSeqRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, title, subtitle, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (!user) {
        setProfile(loadGuestProfile());
        return;
      }
      try {
        const cloudProfile = await ensurePlayerProfile(user);
        setProfile(cloudProfile);
      } catch (err) {
        if (isQuotaExceededError(err)) {
          pushToast('Daily quota reached', 'Falling back to local profile until midnight Pacific.');
        } else {
          pushToast('Could not load cloud profile', 'Playing with local profile for now.');
        }
        setProfile(loadGuestProfile());
      }
    });
    return unsubscribe;
  }, [pushToast]);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const navigate = useCallback((next: ViewRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handlePlayNow = useCallback((mode: GameModeId) => {
    setSelectedMode(mode);
    setLastRunSummary(null);
    setSubmitStatus('idle');
    setSubmitError(null);
    liveRunAchievementsRef.current = new Set();
    navigate('play');
  }, [navigate]);

  const handleGoogleSignIn = useCallback(async () => {
    if (!isFirebaseConfigured) return;
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const cloudProfile = await ensurePlayerProfile(cred.user);
      setProfile(cloudProfile);
      setAuthModalOpen(false);
      pushToast('Signed in', `Welcome back, ${cloudProfile.username}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Could not complete Google sign-in. Please allow popups and try again.');
      }
    } finally {
      setIsSigningIn(false);
    }
  }, [pushToast]);

  const handleSignOut = useCallback(async () => {
    if (!isFirebaseConfigured) return;
    try {
      await signOut(auth);
      setProfile(loadGuestProfile());
      pushToast('Signed out', 'Switched to local Guest mode.');
    } catch {
      pushToast('Sign out failed', 'Please try again.');
    }
  }, [pushToast]);

  const handleSaveIdentity = useCallback(
    async (username: string, avatarId: AvatarId, country: string) => {
      setSavingProfile(true);
      try {
        if (profile.isGuest) {
          const next: PlayerProfile = {
            ...profile,
            username: username.trim(),
            avatarId,
            country: country.trim(),
            updatedAtMs: Date.now(),
          };
          saveGuestProfile(next);
          setProfile(next);
        } else {
          const updated = await updatePlayerIdentity(profile, username, avatarId, country);
          setProfile(updated);
        }
        pushToast('Profile saved');
      } finally {
        setSavingProfile(false);
      }
    },
    [profile, pushToast]
  );

  const announceAchievement = useCallback(
    (achId: string) => {
      const def = ACHIEVEMENTS.find((a) => a.id === achId);
      if (!def) return;
      soundEngine.playAchievement();
      pushToast(`Achievement: ${def.title}`, def.description, 'achievement');
    },
    [pushToast]
  );

  // Live milestone checks during play (sound + achievement notification)
  const handleFoodEaten = useCallback(
    (isBonus: boolean, score: number, foodCount: number, speedLevel: number) => {
      if (isBonus) {
        soundEngine.playBonusEat();
      } else {
        soundEngine.playEat();
      }
      soundEngine.playGrow();

      const liveChecks: Array<[string, boolean]> = [
        ['first_bite', foodCount >= 1],
        ['growing_snake', score >= 10],
        ['snake_master', score >= 50],
        ['legendary_snake', score >= 100],
        ['speed_demon', speedLevel >= 8],
      ];

      for (const [id, met] of liveChecks) {
        if (
          met &&
          !profile.achievements.includes(id) &&
          !liveRunAchievementsRef.current.has(id)
        ) {
          liveRunAchievementsRef.current.add(id);
          announceAchievement(id);
        }
      }
    },
    [profile.achievements, announceAchievement]
  );

  const handleRunFinished = useCallback(
    (summary: RunSummary) => {
      // Determine newly earned achievements
      const nextAch = new Set<string>(profile.achievements);
      const earnedThisRun: string[] = [];
      const grant = (id: string, condition: boolean) => {
        if (condition && !nextAch.has(id)) {
          nextAch.add(id);
          earnedThisRun.push(id);
          if (!liveRunAchievementsRef.current.has(id)) {
            announceAchievement(id);
          }
        }
      };

      grant('first_bite', summary.foodCollected >= 1);
      grant('growing_snake', summary.score >= 10);
      grant('snake_master', summary.score >= 50);
      grant('legendary_snake', summary.score >= 100);
      grant('survivor', summary.durationMs >= 300000);
      grant('speed_demon', summary.maxSpeedLevel >= 8);
      grant('hard_core', summary.mode === 'hard' && summary.score >= 20);
      grant('time_ace', summary.mode === 'time_challenge' && summary.score >= 25);
      grant('collector', profile.totalFood + summary.foodCollected >= 100);

      liveRunAchievementsRef.current = new Set();

      if (summary.isNewPersonalBest) {
        soundEngine.playNewHighScore();
        pushToast('New Personal Best', `${summary.score} pts in ${summary.mode.replace('_', ' ')}`, 'best');
      } else {
        soundEngine.playGameOver();
      }

      const enriched: RunSummary = {
        ...summary,
        unlockedAchievements: earnedThisRun,
      };
      setLastRunSummary(enriched);

      // Update Daily Challenge progress locally
      setDailyValues((prev) => {
        const nextVals = { ...prev };
        for (const ch of dailyChallenges) {
          if (ch.mode !== summary.mode) continue;
          const prevVal = nextVals[ch.id] ?? 0;
          if (ch.metric === 'score') {
            nextVals[ch.id] = Math.max(prevVal, summary.score);
          } else if (ch.metric === 'food') {
            nextVals[ch.id] = prevVal + summary.foodCollected;
          } else if (ch.metric === 'games') {
            nextVals[ch.id] = prevVal + 1;
          }
        }
        saveDailyProgress({ dayKey, values: nextVals });
        return nextVals;
      });

      const mergedAch = Array.from(nextAch);

      if (profile.isGuest) {
        const nextBestScores = {
          ...profile.bestScores,
          [summary.mode]: Math.max(profile.bestScores[summary.mode] ?? 0, summary.score),
        };
        const nextGuest: PlayerProfile = {
          ...profile,
          totalGames: profile.totalGames + 1,
          totalFood: profile.totalFood + summary.foodCollected,
          totalScore: profile.totalScore + summary.score,
          bestScore: Math.max(profile.bestScore, summary.score),
          bestScores: nextBestScores,
          achievements: mergedAch,
          updatedAtMs: Date.now(),
          isGuest: true,
        };
        saveGuestProfile(nextGuest);
        setProfile(nextGuest);
        setSubmitStatus('guest');
        setSubmitError(null);
        return;
      }

      // Persist online to Cloud Firestore
      setSubmitStatus('submitting');
      setSubmitError(null);

      void (async () => {
        try {
          const updatedProfile = await recordCompletedRunToProfile(profile, enriched, mergedAch);
          setProfile(updatedProfile);

          if (summary.score > 0 && summary.foodCollected > 0) {
            const res = await submitVerifiedScore(updatedProfile, enriched);
            if (res.submitted) {
              setSubmitStatus('saved');
            } else {
              setSubmitStatus('error');
              setSubmitError('Run did not pass verification limits.');
            }
          } else {
            setSubmitStatus('saved');
          }
        } catch (err) {
          setSubmitStatus('error');
          setSubmitError(
            isQuotaExceededError(err)
              ? 'Daily Firestore quota exceeded.'
              : 'Could not sync run to the online leaderboard.'
          );
        }
      })();
    },
    [profile, dailyChallenges, dayKey, announceAchievement, pushToast]
  );

  const handleTopTenAchieved = useCallback(() => {
    if (profile.isGuest || profile.achievements.includes('champion')) return;
    void grantAchievementToProfile(profile, 'champion').then((updated) => {
      setProfile(updated);
      announceAchievement('champion');
    });
  }, [profile, announceAchievement]);

  const handleViewLeaderboard = useCallback(
    (mode: GameModeId) => {
      setLeaderboardMode(mode);
      navigate('leaderboard');
    },
    [navigate]
  );

  const navItems: Array<{ id: ViewRoute; label: string }> = [
    { id: 'play', label: 'Play' },
    { id: 'leaderboard', label: 'Leaderboard' },
    { id: 'profile', label: 'Profile' },
    { id: 'howto', label: 'How to Play' },
    { id: 'settings', label: 'Settings' },
  ];

  if (booting) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#07090C] px-4 text-white">
        <img
          src={AVATAR_OPTIONS[0].src}
          alt="Snake Arena"
          referrerPolicy="no-referrer"
          className="h-16 w-16 rounded-2xl border border-emerald-500/40 object-cover arena-glow-green"
        />
        <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight">SNAKE ARENA</h1>
        <p className="mt-1 text-sm text-emerald-400">Eat. Grow. Survive. Dominate.</p>
        <div className="mt-6 h-1 w-44 overflow-hidden rounded-full bg-white/10">
          <div className="animate-arena-splash h-full w-full rounded-full bg-emerald-500" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-[#07090C] dark:text-slate-100">
      {/* Strictly 3-zone single-row header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-white/10 dark:bg-[#07090C]/85">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              navigate('home');
            }}
            className="font-display whitespace-nowrap shrink-0 text-lg font-extrabold tracking-tight text-slate-900 transition hover:text-emerald-600 dark:text-white dark:hover:text-emerald-400"
          >
            SNAKE ARENA
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden items-center gap-6 md:flex" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    navigate(item.id);
                  }}
                  className={`whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium transition ${
                    active
                      ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                      : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action button */}
          <div className="flex shrink-0 items-center gap-2">
            {profile.isGuest ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setAuthError(null);
                  setAuthModalOpen(true);
                }}
                className="whitespace-nowrap shrink-0 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                Sign In
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  navigate('profile');
                }}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 py-1 pl-1 pr-3 text-xs font-semibold text-slate-900 transition hover:border-emerald-500/40 dark:border-white/10 dark:bg-white/[0.06] dark:text-white"
              >
                <PlayerAvatar
                  avatarId={profile.avatarId}
                  photoUrl={profile.photoUrl}
                  username={profile.username}
                  size="sm"
                  className="h-7 w-7 rounded-lg"
                />
                <span className="max-w-[96px] truncate">{profile.username}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 md:hidden dark:border-white/10 dark:text-slate-200"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <nav
            className="border-t border-slate-200 bg-white px-4 py-3 md:hidden dark:border-white/10 dark:bg-[#0B0F14]"
            aria-label="Mobile navigation"
          >
            <div className="flex flex-col gap-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    navigate(item.id);
                  }}
                  className={`rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                    route === item.id
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/5'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </nav>
        )}
      </header>

      {/* Main view outlet */}
      <main className="flex-1">
        {route === 'home' && (
          <HomeView
            selectedMode={selectedMode}
            settings={settings}
            profile={profile}
            dailyChallenges={dailyChallenges}
            dailyValues={dailyValues}
            onSelectMode={setSelectedMode}
            onPlayNow={handlePlayNow}
            onNavigate={navigate}
          />
        )}

        {route === 'play' && (
          <GameplayView
            mode={selectedMode}
            settings={settings}
            profile={profile}
            lastRunSummary={lastRunSummary}
            submitStatus={submitStatus}
            submitError={submitError}
            onModeChange={(nextMode) => {
              setSelectedMode(nextMode);
              setLastRunSummary(null);
              setSubmitStatus('idle');
            }}
            onToggleSfx={() => updateSettings({ sfxEnabled: !settings.sfxEnabled })}
            onToggleMusic={() => {
              soundEngine.unlock();
              updateSettings({ musicEnabled: !settings.musicEnabled });
            }}
            onExitHome={() => navigate('home')}
            onViewLeaderboard={handleViewLeaderboard}
            onSignInPrompt={() => setAuthModalOpen(true)}
            onFoodEaten={handleFoodEaten}
            onRunFinished={handleRunFinished}
            onClearRunSummary={() => {
              setLastRunSummary(null);
              setSubmitStatus('idle');
              setSubmitError(null);
            }}
            onNotify={(text) => pushToast(text)}
          />
        )}

        {route === 'leaderboard' && (
          <LeaderboardView
            initialMode={leaderboardMode}
            profile={profile}
            onPlayMode={handlePlayNow}
            onSignInPrompt={() => setAuthModalOpen(true)}
            onTopTenAchieved={handleTopTenAchieved}
          />
        )}

        {route === 'profile' && (
          <ProfileView
            profile={profile}
            userEmail={authUser?.email ?? null}
            saving={savingProfile}
            onSaveIdentity={handleSaveIdentity}
            onSignInPrompt={() => setAuthModalOpen(true)}
            onSignOut={() => void handleSignOut()}
          />
        )}

        {route === 'howto' && <HowToPlayView onStartMode={handlePlayNow} />}

        {route === 'settings' && (
          <SettingsView settings={settings} onUpdateSettings={updateSettings} />
        )}
      </main>

      {/* Quiet minimal footer */}
      <footer className="border-t border-slate-200/80 py-6 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
        Snake Arena · Eat. Grow. Survive. Dominate.
      </footer>

      {/* Auth Modal */}
      <AuthModal
        open={authModalOpen}
        isSigningIn={isSigningIn}
        errorMessage={authError}
        firebaseReady={isFirebaseConfigured}
        onClose={() => setAuthModalOpen(false)}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onContinueGuest={() => {
          soundEngine.playClick();
          setAuthModalOpen(false);
          pushToast('Guest mode active', 'Scores save locally on this device.');
        }}
      />

      {/* Non-blocking Toast Notifications */}
      <div
        className="pointer-events-none fixed right-4 top-20 z-50 flex w-full max-w-xs flex-col gap-2"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`animate-arena-toast pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-xl backdrop-blur-md ${
              toast.kind === 'achievement'
                ? 'border-amber-400/50 bg-[#14120B]/95 text-white'
                : toast.kind === 'best'
                ? 'border-emerald-400/50 bg-[#0A1710]/95 text-white'
                : 'border-slate-200 bg-white/95 text-slate-900 dark:border-white/15 dark:bg-[#0E141B]/95 dark:text-white'
            }`}
          >
            {toast.kind === 'achievement' || toast.kind === 'best' ? (
              <Award
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  toast.kind === 'achievement' ? 'text-amber-400' : 'text-emerald-400'
                }`}
                aria-hidden="true"
              />
            ) : null}
            <div className="min-w-0">
              <div className="text-sm font-bold leading-tight">{toast.title}</div>
              {toast.subtitle && (
                <div className="mt-0.5 text-xs text-slate-400">{toast.subtitle}</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SnakeArenaApp />
    </ErrorBoundary>
  );
}
