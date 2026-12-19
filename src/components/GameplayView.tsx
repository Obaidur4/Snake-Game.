import { useEffect, useRef, useState, type TouchEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Home,
  Music,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GAME_MODES, GAME_MODE_LIST, SENSITIVITY_SWIPE_PX } from '../config/assets';
import { SnakeGameEngine } from '../game/engine';
import { soundEngine } from '../audio/soundEngine';
import type {
  Direction,
  GameModeId,
  GameSettings,
  LiveGameHud,
  PlayerProfile,
  RunSummary,
} from '../types/game';
import { formatDuration } from '../utils/storage';

interface GameplayViewProps {
  mode: GameModeId;
  settings: GameSettings;
  profile: PlayerProfile;
  lastRunSummary: RunSummary | null;
  submitStatus: 'idle' | 'submitting' | 'saved' | 'guest' | 'error';
  submitError: string | null;
  onModeChange: (mode: GameModeId) => void;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onExitHome: () => void;
  onViewLeaderboard: (mode: GameModeId) => void;
  onSignInPrompt: () => void;
  onFoodEaten: (isBonus: boolean, score: number, foodCount: number, speedLevel: number) => void;
  onRunFinished: (summary: RunSummary) => void;
  onClearRunSummary: () => void;
  onNotify: (text: string) => void;
}

const INITIAL_HUD: LiveGameHud = {
  status: 'idle',
  score: 0,
  foodCollected: 0,
  bonusFoodCollected: 0,
  speedLevel: 1,
  ticksPerSec: 6.9,
  timeLeftSec: null,
  elapsedSec: 0,
};

export function GameplayView({
  mode,
  settings,
  profile,
  lastRunSummary,
  submitStatus,
  submitError,
  onModeChange,
  onToggleSfx,
  onToggleMusic,
  onExitHome,
  onViewLeaderboard,
  onSignInPrompt,
  onFoodEaten,
  onRunFinished,
  onClearRunSummary,
  onNotify,
}: GameplayViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SnakeGameEngine | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [hud, setHud] = useState<LiveGameHud>(INITIAL_HUD);
  const [sharedCopied, setSharedCopied] = useState(false);

  const callbacksRef = useRef({ onFoodEaten, onRunFinished });
  callbacksRef.current = { onFoodEaten, onRunFinished };

  const modeCfg = GAME_MODES[mode];
  const modeBest = profile.bestScores[mode] ?? 0;

  // Mount game engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new SnakeGameEngine(canvas, settings, {
      onHudChange: (nextHud) => setHud(nextHud),
      onFoodEaten: (isBonus, score, foodCount, speedLevel) => {
        callbacksRef.current.onFoodEaten(isBonus, score, foodCount, speedLevel);
      },
      onGameOver: (summary) => {
        callbacksRef.current.onRunFinished(summary);
      },
    });
    engine.setMode(mode);
    engine.setPlayerContext(profile.userId, profile.bestScores[mode] ?? 0);
    engineRef.current = engine;

    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);

    const resizeObserver = new ResizeObserver(() => engine.resize());
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    return () => {
      window.removeEventListener('resize', onResize);
      resizeObserver.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep engine synced with settings changes
  useEffect(() => {
    engineRef.current?.setSettings(settings);
  }, [settings]);

  // Keep engine synced with player identity & best score
  useEffect(() => {
    engineRef.current?.setPlayerContext(profile.userId, profile.bestScores[mode] ?? 0);
  }, [profile.userId, profile.bestScores, mode]);

  // Keep engine synced when switching game modes
  useEffect(() => {
    onClearRunSummary();
    engineRef.current?.setMode(mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Keyboard controls (Arrows, WASD, Space/P pause, R restart)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      const key = e.key.toLowerCase();
      let dir: Direction | null = null;

      if (key === 'arrowup' || key === 'w') dir = 'UP';
      else if (key === 'arrowdown' || key === 's') dir = 'DOWN';
      else if (key === 'arrowleft' || key === 'a') dir = 'LEFT';
      else if (key === 'arrowright' || key === 'd') dir = 'RIGHT';

      if (dir) {
        e.preventDefault();
        soundEngine.unlock();
        const engine = engineRef.current;
        if (!engine) return;
        if (engine.getStatus() === 'idle') {
          onClearRunSummary();
          soundEngine.playStart();
        }
        engine.queueDirection(dir);
        return;
      }

      if (key === ' ' || key === 'p' || key === 'escape') {
        e.preventDefault();
        const engine = engineRef.current;
        if (!engine) return;
        const st = engine.getStatus();
        if (st === 'playing' || st === 'paused') {
          soundEngine.playPause();
          engine.togglePause();
        } else if (st === 'idle' && key === ' ') {
          onClearRunSummary();
          soundEngine.playStart();
          engine.start(mode);
        }
        return;
      }

      if (key === 'r' && engineRef.current && engineRef.current.getStatus() !== 'idle') {
        e.preventDefault();
        onClearRunSummary();
        soundEngine.playStart();
        engineRef.current.start(mode);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, onClearRunSummary]);

  const handleStartOrRestart = () => {
    soundEngine.playStart();
    onClearRunSummary();
    setSharedCopied(false);
    engineRef.current?.start(mode);
  };

  const handleTogglePause = () => {
    soundEngine.playPause();
    engineRef.current?.togglePause();
  };

  const handleDirectionInput = (dir: Direction) => {
    soundEngine.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.getStatus() === 'idle') {
      onClearRunSummary();
      soundEngine.playStart();
    }
    engine.queueDirection(dir);
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 0) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || e.changedTouches.length === 0) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    const threshold = SENSITIVITY_SWIPE_PX[settings.sensitivity];
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      handleDirectionInput(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      handleDirectionInput(dy > 0 ? 'DOWN' : 'UP');
    }
  };

  const handleShareScore = async () => {
    if (!lastRunSummary) return;
    soundEngine.playClick();
    const text = `I scored ${lastRunSummary.score} points in Snake Arena (${GAME_MODES[lastRunSummary.mode].name}) with ${lastRunSummary.foodCollected} pickups!`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Snake Arena Score', text });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setSharedCopied(true);
        onNotify('Score copied to clipboard.');
        window.setTimeout(() => setSharedCopied(false), 2000);
      }
    } catch {
      // User dismissed native share dialog.
    }
  };

  const deathReasonLabel = (reason: RunSummary['deathReason']) => {
    switch (reason) {
      case 'wall':
        return 'Hit the arena wall';
      case 'obstacle':
        return 'Collided with a barrier';
      case 'self':
        return 'Crossed your own trail';
      case 'time_up':
        return 'Time expired';
    }
  };

  const showDpad =
    settings.dpadMode === 'always'
      ? 'flex'
      : settings.dpadMode === 'off'
      ? 'hidden'
      : 'flex md:hidden';

  const displayedBest = Math.max(modeBest, hud.score);

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 pb-10 pt-4 sm:px-6">
      {/* Top mode switcher & compact utility controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Game mode"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-white/[0.04]"
        >
          {GAME_MODE_LIST.map((item) => {
            const active = item.id === mode;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  soundEngine.playClick();
                  onModeChange(item.id);
                }}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {item.shortName}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSfx}
            aria-label={settings.sfxEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            title={settings.sfxEnabled ? 'Sound On' : 'Sound Off'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-emerald-500/40 hover:text-emerald-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:text-emerald-400"
          >
            {settings.sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={settings.musicEnabled ? 'Disable background music' : 'Enable background music'}
            title={settings.musicEnabled ? 'Music On' : 'Music Off'}
            className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
              settings.musicEnabled
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'border-slate-200 bg-white text-slate-500 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Music className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleTogglePause}
            disabled={hud.status === 'idle' || hud.status === 'gameover'}
            aria-label={hud.status === 'paused' ? 'Resume game' : 'Pause game'}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition hover:border-emerald-500/40 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            {hud.status === 'paused' ? (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" /> Resume
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" /> Pause
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleStartOrRestart}
            aria-label="Restart run"
            title="Restart (R)"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-emerald-500/40 hover:text-emerald-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:text-emerald-400"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onExitHome();
            }}
            aria-label="Exit to home menu"
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/10"
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" /> Exit
          </button>
        </div>
      </div>

      {/* Main layout: Centered square game board + sleek HUD bar */}
      <div className="mx-auto flex w-full max-w-[600px] flex-col items-center gap-4">
        {/* Crisp single-elevation HUD row */}
        <div className="grid w-full grid-cols-4 gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-[#0C1116]">
          <div className="text-center">
            <div className="text-xs text-slate-500 dark:text-slate-400">Score</div>
            <div className="font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {hud.score}
            </div>
          </div>

          <div className="text-center border-l border-slate-200 dark:border-white/10">
            <div className="text-xs text-slate-500 dark:text-slate-400">Best</div>
            <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {displayedBest}
            </div>
          </div>

          <div className="text-center border-l border-slate-200 dark:border-white/10">
            <div className="text-xs text-slate-500 dark:text-slate-400">Speed</div>
            <div className="font-mono text-2xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
              L{hud.speedLevel}
            </div>
          </div>

          <div className="text-center border-l border-slate-200 dark:border-white/10">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {modeCfg.timeLimitSec !== null ? 'Time' : 'Food'}
            </div>
            <div
              className={`font-mono text-2xl font-bold tabular-nums ${
                modeCfg.timeLimitSec !== null && (hud.timeLeftSec ?? 60) <= 10
                  ? 'text-rose-500'
                  : 'text-purple-600 dark:text-purple-400'
              }`}
            >
              {modeCfg.timeLimitSec !== null ? `${hud.timeLeftSec ?? modeCfg.timeLimitSec}s` : hud.foodCollected}
            </div>
          </div>
        </div>

        {/* Square Game Board Canvas */}
        <div
          className="relative aspect-square w-full touch-none select-none overflow-hidden rounded-2xl border border-slate-300 dark:border-emerald-500/25 arena-board-glow-light dark:arena-board-glow"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <canvas
            ref={canvasRef}
            className="block h-full w-full"
            aria-label={`Snake Arena ${modeCfg.name} board`}
          />

          {/* Ready / Idle Overlay */}
          {hud.status === 'idle' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 p-6 text-center backdrop-blur-[2px]">
              <div className="max-w-sm">
                <h2 className="font-display text-3xl font-bold tracking-tight text-white">
                  {modeCfg.name}
                </h2>
                <p className="mt-2 text-sm text-slate-200">{modeCfg.description}</p>
                <div className="mt-4 text-xs text-slate-300">
                  {modeCfg.gridSize}×{modeCfg.gridSize} Grid · {modeCfg.wallWrap ? 'Wrap Walls' : 'Solid Walls'} · Arrow Keys, WASD, or Swipe
                </div>
                <button
                  type="button"
                  onClick={handleStartOrRestart}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-7 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 arena-glow-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  Start Match
                </button>
              </div>
            </div>
          )}

          {/* Paused Overlay */}
          {hud.status === 'paused' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 p-6 text-center backdrop-blur-sm">
              <h2 className="font-display text-3xl font-bold tracking-tight text-white">Paused</h2>
              <p className="mt-1 text-sm text-slate-300">Score {hud.score} · Speed L{hud.speedLevel}</p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" /> Resume
                </button>
                <button
                  type="button"
                  onClick={handleStartOrRestart}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> Restart
                </button>
                <button
                  type="button"
                  onClick={onExitHome}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-transparent px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  <Home className="h-4 w-4" aria-hidden="true" /> Menu
                </button>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {hud.status === 'gameover' && lastRunSummary && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/78 p-4 backdrop-blur-sm sm:p-6">
              <div className="animate-arena-gameover w-full max-w-sm rounded-2xl border border-white/15 bg-[#0C1117]/95 p-6 text-center text-white shadow-2xl">
                {lastRunSummary.isNewPersonalBest && (
                  <div className="mb-1 text-xs font-semibold text-amber-400">
                    New Personal Best
                  </div>
                )}
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
                  Game Over
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  {deathReasonLabel(lastRunSummary.deathReason)} · {formatDuration(lastRunSummary.durationMs)}
                </p>

                <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3">
                  <div>
                    <div className="text-xs text-slate-400">Final</div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-emerald-400">
                      {lastRunSummary.score}
                    </div>
                  </div>
                  <div className="border-l border-white/10">
                    <div className="text-xs text-slate-400">Best</div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-white">
                      {Math.max(modeBest, lastRunSummary.score)}
                    </div>
                  </div>
                  <div className="border-l border-white/10">
                    <div className="text-xs text-slate-400">Food</div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-sky-400">
                      {lastRunSummary.foodCollected}
                    </div>
                  </div>
                </div>

                {/* Online submission state */}
                <div className="mt-3 text-xs">
                  {submitStatus === 'submitting' && (
                    <span className="text-slate-400">Verifying and saving score online...</span>
                  )}
                  {submitStatus === 'saved' && (
                    <span className="text-emerald-400">Score saved to online leaderboard.</span>
                  )}
                  {submitStatus === 'error' && (
                    <span className="text-rose-400">
                      {submitError || 'Could not sync score online.'}
                    </span>
                  )}
                  {submitStatus === 'guest' && (
                    <span className="text-slate-300">
                      Playing as Guest —{' '}
                      <button
                        type="button"
                        onClick={onSignInPrompt}
                        className="font-semibold text-emerald-400 underline underline-offset-2 hover:text-emerald-300"
                      >
                        sign in with Google
                      </button>{' '}
                      to rank online.
                    </span>
                  )}
                </div>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleStartOrRestart}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Play Again
                  </button>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onViewLeaderboard(mode)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
                    >
                      <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      Leaderboard
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareScore()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
                    >
                      {sharedCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Share Score
                        </>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onExitHome}
                    className="rounded-xl py-2 text-xs font-medium text-slate-400 transition hover:text-white"
                  >
                    Main Menu
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Quiet keyboard controls legend on desktop */}
        <p className="hidden text-center text-xs text-slate-500 dark:text-slate-400 md:block">
          Move: Arrow keys or WASD · Pause: Space or P · Restart: R · Bonus golden orbs grant +3 points
        </p>

        {/* Responsive tactile D-Pad controller */}
        <div className={`${showDpad} flex-col items-center gap-2 pt-1 select-none`} aria-label="Directional controls">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              handleDirectionInput('UP');
            }}
            aria-label="Move Up"
            className="flex h-14 w-16 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-900 shadow-sm active:scale-95 active:bg-emerald-500 active:text-slate-950 dark:border-white/15 dark:bg-[#111820] dark:text-slate-100 dark:active:bg-emerald-500 dark:active:text-slate-950"
          >
            <ArrowUp className="h-6 w-6" />
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleDirectionInput('LEFT');
              }}
              aria-label="Move Left"
              className="flex h-14 w-16 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-900 shadow-sm active:scale-95 active:bg-emerald-500 active:text-slate-950 dark:border-white/15 dark:bg-[#111820] dark:text-slate-100 dark:active:bg-emerald-500 dark:active:text-slate-950"
            >
              <ArrowLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleDirectionInput('DOWN');
              }}
              aria-label="Move Down"
              className="flex h-14 w-16 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-900 shadow-sm active:scale-95 active:bg-emerald-500 active:text-slate-950 dark:border-white/15 dark:bg-[#111820] dark:text-slate-100 dark:active:bg-emerald-500 dark:active:text-slate-950"
            >
              <ArrowDown className="h-6 w-6" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleDirectionInput('RIGHT');
              }}
              aria-label="Move Right"
              className="flex h-14 w-16 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-900 shadow-sm active:scale-95 active:bg-emerald-500 active:text-slate-950 dark:border-white/15 dark:bg-[#111820] dark:text-slate-100 dark:active:bg-emerald-500 dark:active:text-slate-950"
            >
              <ArrowRight className="h-6 w-6" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
