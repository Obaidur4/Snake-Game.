import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Play, Smartphone, Sparkles, Trophy } from 'lucide-react';
import { GAME_MODE_LIST } from '../config/assets';
import { soundEngine } from '../audio/soundEngine';
import type { GameModeId } from '../types/game';

interface HowToPlayViewProps {
  onStartMode: (mode: GameModeId) => void;
}

export function HowToPlayView({ onStartMode }: HowToPlayViewProps) {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 pb-16 pt-6 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
        How to Play
      </h1>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
        Master tight turns, grab golden bonus orbs before they expire, and climb the global rankings.
      </p>

      {/* Controls */}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0D1217]">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Desktop Controls
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Use Arrow Keys or WASD to steer. Inputs are queued cleanly so quick two-key turns never cause accidental self-reversals.
          </p>
          <div className="mt-5 flex flex-col items-center gap-1.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-slate-100 text-slate-800 dark:border-white/15 dark:bg-white/10 dark:text-white">
              <ArrowUp className="h-4 w-4" />
            </div>
            <div className="flex gap-1.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-slate-100 text-slate-800 dark:border-white/15 dark:bg-white/10 dark:text-white">
                <ArrowLeft className="h-4 w-4" />
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-slate-100 text-slate-800 dark:border-white/15 dark:bg-white/10 dark:text-white">
                <ArrowDown className="h-4 w-4" />
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-slate-100 text-slate-800 dark:border-white/15 dark:bg-white/10 dark:text-white">
                <ArrowRight className="h-4 w-4" />
              </div>
            </div>
          </div>
          <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
            Space / P: Pause · R: Instant Restart
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#0D1217]">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-sky-400" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Mobile Controls
            </h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Swipe in any direction directly on the square board or tap the directional buttons underneath. Adjust swipe sensitivity or hide the D-pad inside Settings.
          </p>

          <div className="mt-5 space-y-2.5 border-t border-slate-200 pt-4 text-sm dark:border-white/10">
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
              <span className="h-3 w-3 shrink-0 rounded-full bg-rose-500" />
              <span>Standard Food: +1 point and +1 segment</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
              <span className="h-3 w-3 shrink-0 rotate-45 bg-amber-400" />
              <span>Golden Bonus Orb: +3 points before timer ring empties</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
              <Trophy className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
              <span>Verified Runs: Sign in with Google to save scores online</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
              <Sparkles className="h-4 w-4 shrink-0 text-purple-400" aria-hidden="true" />
              <span>Speed Ramp: Snake accelerates every pickup up to Level 12</span>
            </div>
          </div>
        </div>
      </div>

      {/* Modes breakdown */}
      <h2 className="mt-10 font-display text-2xl font-bold text-slate-900 dark:text-white">
        Arena Modes
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {GAME_MODE_LIST.map((m) => (
          <div
            key={m.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0D1217]"
          >
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {m.gridSize}×{m.gridSize} Grid · {m.wallWrap ? 'Wrap Walls' : 'Solid Walls'}
                {m.timeLimitSec ? ` · ${m.timeLimitSec}s Limit` : ''}
                {m.hasObstacles ? ' · Arena Barriers' : ''}
              </div>
              <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                {m.name}
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{m.description}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playStart();
                onStartMode(m.id);
              }}
              className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-xl bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500 hover:text-slate-950 dark:text-emerald-300 dark:hover:text-slate-950"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              Play {m.shortName}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
