import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Medal, RefreshCw, Search, Trophy } from 'lucide-react';
import { GAME_MODES, GAME_MODE_LIST } from '../config/assets';
import { fetchLeaderboard } from '../services/leaderboardService';
import { isFirebaseConfigured, isQuotaExceededError } from '../services/firebase';
import { PlayerAvatar } from './PlayerAvatar';
import { soundEngine } from '../audio/soundEngine';
import type {
  GameModeId,
  LeaderboardEntry,
  LeaderboardTimeframe,
  PlayerProfile,
} from '../types/game';
import { formatDuration } from '../utils/storage';

interface LeaderboardViewProps {
  initialMode: GameModeId;
  profile: PlayerProfile;
  onPlayMode: (mode: GameModeId) => void;
  onSignInPrompt: () => void;
  onTopTenAchieved: () => void;
}

const PAGE_SIZE = 15;

export function LeaderboardView({
  initialMode,
  profile,
  onPlayMode,
  onSignInPrompt,
  onTopTenAchieved,
}: LeaderboardViewProps) {
  const [mode, setMode] = useState<GameModeId>(initialMode);
  const [timeframe, setTimeframe] = useState<LeaderboardTimeframe>('all_time');
  const [searchQuery, setSearchQuery] = useState('');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    setError(null);
    setPage(1);

    if (!isFirebaseConfigured) {
      setEntries([]);
      setLoading(false);
      setError('Firebase is not configured. Play in guest mode or configure Firebase to load live rankings.');
      return;
    }

    try {
      const data = await fetchLeaderboard(mode, timeframe, 100);
      setEntries(data);

      if (!profile.isGuest) {
        const myIdx = data.findIndex((item) => item.userId === profile.userId);
        if (myIdx !== -1 && myIdx < 10) {
          onTopTenAchieved();
        }
      }
    } catch (err) {
      if (isQuotaExceededError(err)) {
        setError('Daily Firestore quota reached. Rankings will reset at midnight Pacific.');
      } else {
        setError('Could not load online leaderboard right now. Please try again.');
      }
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [mode, timeframe, profile.isGuest, profile.userId, onTopTenAchieved]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  const rankedEntries = useMemo(
    () => entries.map((entry, idx) => ({ entry, rank: idx + 1 })),
    [entries]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rankedEntries;
    return rankedEntries.filter(
      ({ entry }) =>
        entry.username.toLowerCase().includes(q) ||
        entry.country.toLowerCase().includes(q)
    );
  }, [rankedEntries, searchQuery]);

  const myRanking = useMemo(() => {
    if (profile.isGuest) return null;
    return rankedEntries.find(({ entry }) => entry.userId === profile.userId) ?? null;
  }, [rankedEntries, profile.isGuest, profile.userId]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredEntries.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const rankRowClass = (rank: number, isSelf: boolean) => {
    if (isSelf) {
      return 'bg-emerald-500/10 border-emerald-500/40';
    }
    if (rank === 1) {
      return 'bg-amber-500/[0.08] border-amber-400/35';
    }
    if (rank === 2) {
      return 'bg-slate-400/[0.09] border-slate-300/40 dark:border-slate-400/30';
    }
    if (rank === 3) {
      return 'bg-orange-500/[0.08] border-orange-400/30';
    }
    return 'bg-white border-slate-200 dark:bg-[#0D1217] dark:border-white/10';
  };

  const renderRankIcon = (rank: number) => {
    if (rank === 1) return <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />;
    if (rank === 2) return <Medal className="h-4 w-4 text-slate-400 dark:text-slate-300" aria-hidden="true" />;
    if (rank === 3) return <Medal className="h-4 w-4 text-orange-400" aria-hidden="true" />;
    return null;
  };

  return (
    <section className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Global Leaderboard
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Live verified rankings powered by Cloud Firestore · {GAME_MODES[mode].name}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            void loadEntries();
          }}
          disabled={loading}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:border-emerald-500/40 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {/* Filters bar: Mode + Timeframe + Search */}
      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Leaderboard mode"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-white/[0.04]"
          >
            {GAME_MODE_LIST.map((m) => (
              <button
                key={m.id}
                role="tab"
                type="button"
                aria-selected={mode === m.id}
                onClick={() => {
                  soundEngine.playClick();
                  setMode(m.id);
                }}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  mode === m.id
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {m.shortName}
              </button>
            ))}
          </div>

          <div
            role="tablist"
            aria-label="Leaderboard timeframe"
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-white/[0.04]"
          >
            {(
              [
                { id: 'all_time', label: 'All-Time' },
                { id: 'weekly', label: 'Weekly' },
                { id: 'daily', label: 'Daily' },
              ] as const
            ).map((tf) => (
              <button
                key={tf.id}
                role="tab"
                type="button"
                aria-selected={timeframe === tf.id}
                onClick={() => {
                  soundEngine.playClick();
                  setTimeframe(tf.id);
                }}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  timeframe === tf.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-[#17202B] dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full lg:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search player or country"
            aria-label="Search leaderboard"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-white/10 dark:bg-[#0D1217] dark:text-slate-100"
          />
        </div>
      </div>

      {/* Current player status strip */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#0D1217]">
        {profile.isGuest ? (
          <>
            <div className="text-sm text-slate-600 dark:text-slate-300">
              You are browsing in Guest mode. Sign in with Google to post verified scores to the online leaderboard.
            </div>
            <button
              type="button"
              onClick={onSignInPrompt}
              className="whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              Sign in with Google
            </button>
          </>
        ) : myRanking ? (
          <>
            <div className="flex items-center gap-3">
              <PlayerAvatar
                avatarId={profile.avatarId}
                photoUrl={profile.photoUrl}
                username={profile.username}
                size="sm"
              />
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Your Position: <span className="font-mono text-emerald-600 dark:text-emerald-400">#{myRanking.rank}</span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {profile.username} · {myRanking.entry.foodCollected} pickups · {formatDuration(myRanking.entry.durationMs)}
                </div>
              </div>
            </div>
            <div className="font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {myRanking.entry.score}
            </div>
          </>
        ) : (
          <>
            <div className="text-sm text-slate-600 dark:text-slate-300">
              You have no recorded {timeframe === 'all_time' ? 'All-Time' : timeframe === 'weekly' ? 'Weekly' : 'Daily'} entry in {GAME_MODES[mode].name} yet.
            </div>
            <button
              type="button"
              onClick={() => onPlayMode(mode)}
              className="whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              Play {GAME_MODES[mode].shortName}
            </button>
          </>
        )}
      </div>

      {/* Table / Rows */}
      <div className="mt-5 space-y-2">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-16 w-full animate-pulse rounded-2xl border border-slate-200 bg-slate-100 dark:border-white/5 dark:bg-white/[0.04]"
            />
          ))
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center text-sm text-rose-600 dark:text-rose-300">
            {error}
          </div>
        ) : pageItems.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-white/10 dark:bg-[#0D1217]">
            <Trophy className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
            <h2 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-white">
              {searchQuery.trim() ? 'No matching players' : 'No scores recorded yet'}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {searchQuery.trim()
                ? 'Try a different username or country.'
                : `Be the first signed-in player to set a verified ${GAME_MODES[mode].name} score${
                    timeframe === 'daily' ? ' today' : timeframe === 'weekly' ? ' this week' : ''
                  }.`}
            </p>
            {!searchQuery.trim() && (
              <button
                type="button"
                onClick={() => onPlayMode(mode)}
                className="mt-5 inline-flex items-center justify-center rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                Play Now
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Column labels */}
            <div className="grid grid-cols-12 items-center px-4 pb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              <div className="col-span-2 sm:col-span-1">Rank</div>
              <div className="col-span-6 sm:col-span-6">Player</div>
              <div className="hidden sm:col-span-3 sm:block">Country / Run</div>
              <div className="col-span-4 text-right sm:col-span-2">Score</div>
            </div>

            {pageItems.map(({ entry, rank }) => {
              const isSelf = !profile.isGuest && entry.userId === profile.userId;
              return (
                <div
                  key={entry.id}
                  className={`grid grid-cols-12 items-center rounded-2xl border px-4 py-3 transition ${rankRowClass(
                    rank,
                    isSelf
                  )}`}
                >
                  <div className="col-span-2 flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums sm:col-span-1 text-slate-900 dark:text-white">
                    {renderRankIcon(rank)}
                    <span>{rank}</span>
                  </div>

                  <div className="col-span-6 flex min-w-0 items-center gap-3 sm:col-span-6">
                    <PlayerAvatar
                      avatarId={entry.avatarId}
                      photoUrl={entry.photoUrl}
                      username={entry.username}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {entry.username}
                        {isSelf && (
                          <span className="ml-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            (You)
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400 sm:hidden">
                        {entry.country ? `${entry.country} · ` : ''}
                        {entry.foodCollected} food
                      </div>
                    </div>
                  </div>

                  <div className="hidden min-w-0 text-xs text-slate-500 dark:text-slate-400 sm:col-span-3 sm:block">
                    <div className="truncate text-slate-700 dark:text-slate-300">
                      {entry.country || '—'}
                    </div>
                    <div className="font-mono tabular-nums">
                      {entry.foodCollected} food · {formatDuration(entry.durationMs)}
                    </div>
                  </div>

                  <div className="col-span-4 text-right font-mono text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400 sm:col-span-2">
                    {entry.score}
                  </div>
                </div>
              );
            })}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-4">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Page {safePage} of {totalPages} · {filteredEntries.length} players
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-white/10 dark:bg-[#0D1217] dark:text-slate-200"
                  >
                    <ChevronLeft className="h-4 w-4" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-white/10 dark:bg-[#0D1217] dark:text-slate-200"
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
