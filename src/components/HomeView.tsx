import { BookOpen, Play, Settings, Trophy, User, CheckCircle2 } from 'lucide-react';
import { GAME_MODE_LIST, HERO_BACKDROP_SRC } from '../config/assets';
import { HeroSnakePreview } from './HeroSnakePreview';
import { soundEngine } from '../audio/soundEngine';
import type {
  DailyChallenge,
  GameModeId,
  GameSettings,
  PlayerProfile,
  ViewRoute,
} from '../types/game';

interface HomeViewProps {
  selectedMode: GameModeId;
  settings: GameSettings;
  profile: PlayerProfile;
  dailyChallenges: DailyChallenge[];
  dailyValues: Record<string, number>;
  onSelectMode: (mode: GameModeId) => void;
  onPlayNow: (mode: GameModeId) => void;
  onNavigate: (route: ViewRoute) => void;
}

export function HomeView({
  selectedMode,
  settings,
  profile,
  dailyChallenges,
  dailyValues,
  onSelectMode,
  onPlayNow,
  onNavigate,
}: HomeViewProps) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      {/* Hero section with generated arena backdrop & scrim */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-slate-950 text-white dark:border-white/10">
        <img
          src={HERO_BACKDROP_SRC}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#06080B]/95 via-[#070B10]/82 to-[#06120B]/88" />

        <div className="relative z-10 grid items-center gap-10 p-6 sm:p-10 lg:grid-cols-12 lg:p-12">
          {/* Left focal column */}
          <div className="lg:col-span-7">
            <h1 className="font-display text-balance text-5xl font-extrabold tracking-tight text-white sm:text-6xl">
              SNAKE ARENA
            </h1>
            <p className="mt-3 text-lg font-medium text-emerald-300">
              Eat. Grow. Survive. Dominate.
            </p>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300">
              Classic Nokia Snake rebuilt for competitive play — responsive 60fps movement, four distinct arena modes, synthesized arcade sound, custom snake skins, and live online leaderboards.
            </p>

            {/* Primary CTA + quiet quick links */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playStart();
                  onPlayNow(selectedMode);
                }}
                className="inline-flex items-center justify-center gap-2.5 whitespace-nowrap rounded-xl bg-emerald-500 px-8 py-3.5 text-base font-bold text-slate-950 transition hover:bg-emerald-400 arena-glow-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                Play Now
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigate('leaderboard');
                }}
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/20 bg-white/5 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
                Leaderboard
              </button>
            </div>

            {/* Quiet utility actions strip */}
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-300">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigate('howto');
                }}
                className="inline-flex items-center gap-1.5 transition hover:text-emerald-300"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                How to Play
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigate('profile');
                }}
                className="inline-flex items-center gap-1.5 transition hover:text-emerald-300"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                Player Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigate('settings');
                }}
                className="inline-flex items-center gap-1.5 transition hover:text-emerald-300"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
                Settings
              </button>
            </div>
          </div>

          {/* Right animated showcase column */}
          <div className="mx-auto w-full max-w-[360px] lg:col-span-5">
            <HeroSnakePreview boardTheme={settings.boardTheme} snakeSkin={settings.snakeSkin} />
          </div>
        </div>
      </section>

      {/* Personal record & lifetime summary strip */}
      <section className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0D1217]">
          <div className="text-xs text-slate-500 dark:text-slate-400">Best Score</div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {profile.bestScore}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0D1217]">
          <div className="text-xs text-slate-500 dark:text-slate-400">Classic Best</div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
            {profile.bestScores.classic}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0D1217]">
          <div className="text-xs text-slate-500 dark:text-slate-400">Games Played</div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
            {profile.totalGames}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0D1217]">
          <div className="text-xs text-slate-500 dark:text-slate-400">Achievements</div>
          <div className="mt-1 font-mono text-3xl font-bold tabular-nums text-purple-600 dark:text-purple-400">
            {profile.achievements.length}/10
          </div>
        </div>
      </section>

      {/* Choose Game Mode section */}
      <section className="mt-10">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Game Modes
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Each mode tracks its own online leaderboard
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GAME_MODE_LIST.map((modeItem) => {
            const active = selectedMode === modeItem.id;
            const best = profile.bestScores[modeItem.id] ?? 0;
            return (
              <div
                key={modeItem.id}
                onClick={() => {
                  soundEngine.playClick();
                  onSelectMode(modeItem.id);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    soundEngine.playClick();
                    onSelectMode(modeItem.id);
                  }
                }}
                className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.09]'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-[#0D1217] dark:hover:border-white/25'
                }`}
              >
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {modeItem.gridSize}×{modeItem.gridSize} · {modeItem.wallWrap ? 'Wrap Walls' : 'Solid Walls'}
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                    {modeItem.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {modeItem.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-200/80 pt-3.5 dark:border-white/10">
                  <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                    Best {best}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      soundEngine.playStart();
                      onPlayNow(modeItem.id);
                    }}
                    className="whitespace-nowrap text-xs font-semibold text-emerald-600 transition hover:text-emerald-500 dark:text-emerald-400 dark:hover:text-emerald-300"
                  >
                    Play mode →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daily Challenges section */}
      <section className="mt-10">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Daily Challenges
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Resets daily at 00:00 UTC
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {dailyChallenges.map((challenge) => {
            const current = Math.min(challenge.target, dailyValues[challenge.id] ?? 0);
            const pct = Math.round((current / challenge.target) * 100);
            const completed = current >= challenge.target;
            return (
              <div
                key={challenge.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0D1217]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {challenge.mode === 'time_challenge'
                        ? 'Time Challenge'
                        : challenge.mode.charAt(0).toUpperCase() + challenge.mode.slice(1)}
                    </span>
                    {completed && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Done
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                    {challenge.title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {challenge.description}
                  </p>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    <span>
                      {current} / {challenge.target}
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        completed ? 'bg-emerald-500' : 'bg-sky-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
