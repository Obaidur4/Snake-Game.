import { useEffect, useState } from 'react';
import {
  Apple,
  Check,
  Clock,
  Crown,
  Flame,
  Layers,
  LogOut,
  Shield,
  Star,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENTS, AVATAR_OPTIONS, GAME_MODE_LIST } from '../config/assets';
import { fetchPlayerBestRank } from '../services/leaderboardService';
import { validateCountry, validateUsername } from '../services/playerService';
import { PlayerAvatar } from './PlayerAvatar';
import { soundEngine } from '../audio/soundEngine';
import type { AchievementDef, AvatarId, PlayerProfile } from '../types/game';

interface ProfileViewProps {
  profile: PlayerProfile;
  userEmail: string | null;
  saving: boolean;
  onSaveIdentity: (username: string, avatarId: AvatarId, country: string) => Promise<void>;
  onSignInPrompt: () => void;
  onSignOut: () => void;
}

function renderAchievementIcon(name: AchievementDef['iconName']) {
  const cls = 'h-5 w-5';
  switch (name) {
    case 'apple':
      return <Apple className={cls} aria-hidden="true" />;
    case 'trending':
      return <TrendingUp className={cls} aria-hidden="true" />;
    case 'crown':
      return <Crown className={cls} aria-hidden="true" />;
    case 'trophy':
      return <Trophy className={cls} aria-hidden="true" />;
    case 'clock':
      return <Clock className={cls} aria-hidden="true" />;
    case 'zap':
      return <Zap className={cls} aria-hidden="true" />;
    case 'shield':
      return <Shield className={cls} aria-hidden="true" />;
    case 'flame':
      return <Flame className={cls} aria-hidden="true" />;
    case 'star':
      return <Star className={cls} aria-hidden="true" />;
    case 'layers':
      return <Layers className={cls} aria-hidden="true" />;
  }
}

export function ProfileView({
  profile,
  userEmail,
  saving,
  onSaveIdentity,
  onSignInPrompt,
  onSignOut,
}: ProfileViewProps) {
  const [username, setUsername] = useState(profile.username);
  const [avatarId, setAvatarId] = useState<AvatarId>(profile.avatarId);
  const [country, setCountry] = useState(profile.country);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);
  const [bestRank, setBestRank] = useState<number | null>(null);

  useEffect(() => {
    setUsername(profile.username);
    setAvatarId(profile.avatarId);
    setCountry(profile.country);
  }, [profile.username, profile.avatarId, profile.country]);

  useEffect(() => {
    let mounted = true;
    if (profile.isGuest) {
      setBestRank(null);
      return;
    }
    void fetchPlayerBestRank(profile.userId).then((rank) => {
      if (mounted) setBestRank(rank);
    });
    return () => {
      mounted = false;
    };
  }, [profile.isGuest, profile.userId, profile.bestScore]);

  const avgScore =
    profile.totalGames > 0 ? Math.round((profile.totalScore / profile.totalGames) * 10) / 10 : 0;

  const createdDate = new Date(profile.createdAtMs).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    setFormError(null);
    setSavedFlag(false);

    const errU = validateUsername(username);
    if (errU) {
      setFormError(errU);
      return;
    }
    const errC = validateCountry(country);
    if (errC) {
      setFormError(errC);
      return;
    }

    try {
      await onSaveIdentity(username, avatarId, country);
      setSavedFlag(true);
      window.setTimeout(() => setSavedFlag(false), 2200);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  return (
    <section className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">
      {/* Header banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0D1217] sm:p-8">
        <div className="flex items-center gap-4">
          <PlayerAvatar
            avatarId={avatarId}
            photoUrl={profile.photoUrl}
            username={profile.username}
            size="xl"
          />
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {profile.username}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {profile.isGuest
                ? 'Guest Profile · Local device storage only'
                : `Online Account · Joined ${createdDate}${userEmail ? ` · ${userEmail}` : ''}`}
            </p>
            {profile.country && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{profile.country}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {profile.isGuest ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onSignInPrompt();
              }}
              className="whitespace-nowrap rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              Sign in with Google
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onSignOut();
              }}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-transparent px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Log Out
            </button>
          )}
        </div>
      </div>

      {/* Stats grid */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#0D1217]">
          <div className="text-xs text-slate-500 dark:text-slate-400">Highest Score</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {profile.bestScore}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#0D1217]">
          <div className="text-xs text-slate-500 dark:text-slate-400">Games Played</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {profile.totalGames}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#0D1217]">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Food</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
            {profile.totalFood}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#0D1217]">
          <div className="text-xs text-slate-500 dark:text-slate-400">Average Score</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-purple-600 dark:text-purple-400">
            {avgScore}
          </div>
        </div>
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#0D1217] sm:col-span-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Best Ranking</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-500 dark:text-amber-400">
            {bestRank ? `#${bestRank}` : '—'}
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Edit identity form */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0D1217] lg:col-span-6"
        >
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Customize Identity
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Changes appear on your profile and future leaderboard entries.
          </p>

          <div className="mt-5">
            <label
              htmlFor="profile-username"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Username
            </label>
            <input
              id="profile-username"
              type="text"
              maxLength={20}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
            />
          </div>

          <div className="mt-4">
            <label
              htmlFor="profile-country"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Country (optional)
            </label>
            <input
              id="profile-country"
              type="text"
              maxLength={32}
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="e.g. Bangladesh, United States, Japan"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
            />
          </div>

          <div className="mt-5">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select Avatar
            </span>
            <div className="mt-2.5 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {AVATAR_OPTIONS.map((opt) => {
                const active = avatarId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setAvatarId(opt.id);
                    }}
                    aria-label={`Select ${opt.name} avatar`}
                    className={`relative overflow-hidden rounded-xl border-2 p-0.5 transition ${
                      active
                        ? 'border-emerald-500 shadow-sm'
                        : 'border-transparent hover:border-slate-300 dark:hover:border-white/25'
                    }`}
                  >
                    <img
                      src={opt.src}
                      alt={opt.name}
                      referrerPolicy="no-referrer"
                      className="aspect-square w-full rounded-lg object-cover"
                    />
                  </button>
                );
              })}

              {!profile.isGuest && profile.photoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setAvatarId('google');
                  }}
                  aria-label="Use Google account photo"
                  className={`relative overflow-hidden rounded-xl border-2 p-0.5 transition ${
                    avatarId === 'google'
                      ? 'border-emerald-500 shadow-sm'
                      : 'border-transparent hover:border-slate-300 dark:hover:border-white/25'
                  }`}
                >
                  <img
                    src={profile.photoUrl}
                    alt="Google photo"
                    referrerPolicy="no-referrer"
                    className="aspect-square w-full rounded-lg object-cover"
                  />
                </button>
              )}
            </div>
          </div>

          {formError && (
            <p role="alert" className="mt-4 text-xs font-medium text-rose-500">
              {formError}
            </p>
          )}

          <div className="mt-6 flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
            {savedFlag && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Check className="h-4 w-4" aria-hidden="true" /> Saved
              </span>
            )}
          </div>
        </form>

        {/* Per-mode bests */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0D1217] lg:col-span-6">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Personal Bests by Mode
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Highest verified score recorded in each arena ruleset.
          </p>

          <div className="mt-5 space-y-3">
            {GAME_MODE_LIST.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {m.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {m.gridSize}×{m.gridSize} Grid · {m.wallWrap ? 'Wrap Walls' : 'Solid Walls'}
                  </div>
                </div>
                <div className="font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {profile.bestScores[m.id] ?? 0}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Achievements gallery */}
      <div className="mt-8">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Achievements
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {profile.achievements.length} / {ACHIEVEMENTS.length} unlocked
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = profile.achievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`flex items-start gap-3.5 rounded-2xl border p-4 transition ${
                  unlocked
                    ? 'border-emerald-500/40 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08]'
                    : 'border-slate-200 bg-white opacity-70 dark:border-white/10 dark:bg-[#0D1217]'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    unlocked
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-200 text-slate-500 dark:bg-white/10 dark:text-slate-400'
                  }`}
                >
                  {renderAchievementIcon(ach.iconName)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {ach.title}
                    </h3>
                    {unlocked && (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        Unlocked
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {ach.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
