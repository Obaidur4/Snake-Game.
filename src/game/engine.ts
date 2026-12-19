import {
  BOARD_THEMES,
  GAME_MODES,
  HARD_MODE_OBSTACLES,
  SNAKE_SKINS,
  SPEED_PRESET_MULTIPLIER,
} from '../config/assets';
import type {
  BoardThemeConfig,
  Direction,
  GameModeConfig,
  GameModeId,
  GameSettings,
  GameStatus,
  LiveGameHud,
  Point,
  RunSummary,
  SnakeSkinConfig,
} from '../types/game';
import { computeRunChecksum, getUtcDayKey, getUtcWeekKey } from '../utils/storage';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
}

interface BonusFood {
  x: number;
  y: number;
  spawnedAt: number;
  ttlMs: number;
}

export interface EngineCallbacks {
  onHudChange: (hud: LiveGameHud) => void;
  onFoodEaten: (isBonus: boolean, score: number, foodCount: number, speedLevel: number) => void;
  onGameOver: (summary: RunSummary) => void;
}

const OPPOSITE: Record<Direction, Direction> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

const DELTA: Record<Direction, Point> = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

export class SnakeGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private modeId: GameModeId = 'classic';
  private settings: GameSettings;
  private userId = 'guest_local';
  private currentPersonalBest = 0;

  private status: GameStatus = 'idle';
  private snake: Point[] = [];
  private prevSnake: Point[] = [];
  private obstacles: Point[] = [];
  private food: Point = { x: 12, y: 10 };
  private bonusFood: BonusFood | null = null;
  private direction: Direction = 'RIGHT';
  private directionQueue: Direction[] = [];

  private score = 0;
  private foodCollected = 0;
  private bonusFoodCollected = 0;
  private movesCount = 0;
  private maxSpeedLevel = 1;
  private activePlayMs = 0;
  private accumulatorMs = 0;
  private lastFrameTime = 0;
  private rafId: number | null = null;

  private particles: Particle[] = [];
  private popups: FloatingPopup[] = [];
  private shakeTime = 0;
  private deathFlash = 0;
  private lastHudPushTime = 0;
  private lastTickMs = 145;

  private cssSize = 480;
  private dpr = 1;
  private foodPulse = 0;

  constructor(canvas: HTMLCanvasElement, settings: GameSettings, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable.');
    this.ctx = context;
    this.settings = settings;
    this.callbacks = callbacks;

    this.resize();
    this.resetState('classic', 'idle');
    this.startLoop();
  }

  public setMode(mode: GameModeId): void {
    this.modeId = mode;
    this.resetState(mode, 'idle');
  }

  public setSettings(settings: GameSettings): void {
    this.settings = settings;
    if (this.status === 'idle' || this.status === 'gameover' || this.status === 'paused') {
      this.render(1);
    }
  }

  public setPlayerContext(userId: string, personalBest: number): void {
    this.userId = userId;
    this.currentPersonalBest = personalBest;
  }

  public start(mode?: GameModeId): void {
    if (mode) this.modeId = mode;
    this.resetState(this.modeId, 'playing');
    this.pushHud(true);
  }

  public togglePause(): boolean {
    if (this.status === 'playing') {
      this.status = 'paused';
      this.pushHud(true);
      return true;
    }
    if (this.status === 'paused') {
      this.status = 'playing';
      this.lastFrameTime = performance.now();
      this.pushHud(true);
      return true;
    }
    return false;
  }

  public setPaused(paused: boolean): void {
    if (paused && this.status === 'playing') {
      this.status = 'paused';
      this.pushHud(true);
    } else if (!paused && this.status === 'paused') {
      this.status = 'playing';
      this.lastFrameTime = performance.now();
      this.pushHud(true);
    }
  }

  public queueDirection(nextDir: Direction): void {
    if (this.status === 'idle') {
      this.start(this.modeId);
    }
    if (this.status !== 'playing') return;

    const lastPlanned =
      this.directionQueue.length > 0
        ? this.directionQueue[this.directionQueue.length - 1]
        : this.direction;

    if (nextDir === lastPlanned || nextDir === OPPOSITE[lastPlanned]) return;
    if (this.directionQueue.length < 2) {
      this.directionQueue.push(nextDir);
    }
  }

  public getStatus(): GameStatus {
    return this.status;
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const size = Math.max(220, Math.floor(Math.min(rect.width, rect.height || rect.width)));
    this.cssSize = size;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(size * this.dpr);
    this.canvas.height = Math.floor(size * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.render(1);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private getModeConfig(): GameModeConfig {
    return GAME_MODES[this.modeId];
  }

  private getTheme(): BoardThemeConfig {
    return BOARD_THEMES[this.settings.boardTheme];
  }

  private getSkin(): SnakeSkinConfig {
    return SNAKE_SKINS[this.settings.snakeSkin];
  }

  private computeTickMs(): number {
    const cfg = this.getModeConfig();
    const presetMult = SPEED_PRESET_MULTIPLIER[this.settings.speedPreset];
    const raw = cfg.baseTickMs - this.foodCollected * cfg.speedStepMs;
    const clamped = Math.max(cfg.minTickMs, raw);
    return Math.max(42, Math.round(clamped * presetMult));
  }

  private computeSpeedLevel(): number {
    return Math.min(12, 1 + Math.floor(this.foodCollected / 4));
  }

  private resetState(mode: GameModeId, nextStatus: GameStatus): void {
    this.modeId = mode;
    const cfg = this.getModeConfig();
    const mid = Math.floor(cfg.gridSize / 2);

    this.status = nextStatus;
    this.snake = [
      { x: mid, y: mid },
      { x: mid - 1, y: mid },
      { x: mid - 2, y: mid },
    ];
    this.prevSnake = this.snake.map((p) => ({ ...p }));
    this.obstacles = cfg.hasObstacles ? HARD_MODE_OBSTACLES.map((o) => ({ ...o })) : [];
    this.direction = 'RIGHT';
    this.directionQueue = [];
    this.score = 0;
    this.foodCollected = 0;
    this.bonusFoodCollected = 0;
    this.movesCount = 0;
    this.maxSpeedLevel = 1;
    this.activePlayMs = 0;
    this.accumulatorMs = 0;
    this.bonusFood = null;
    this.particles = [];
    this.popups = [];
    this.shakeTime = 0;
    this.deathFlash = 0;
    this.lastTickMs = this.computeTickMs();
    this.lastFrameTime = performance.now();

    this.food = this.spawnFreeCell();
    this.pushHud(true);
    this.render(1);
  }

  private isOccupied(x: number, y: number): boolean {
    if (this.snake.some((s) => s.x === x && s.y === y)) return true;
    if (this.obstacles.some((o) => o.x === x && o.y === y)) return true;
    if (this.food.x === x && this.food.y === y) return true;
    if (this.bonusFood && this.bonusFood.x === x && this.bonusFood.y === y) return true;
    return false;
  }

  private spawnFreeCell(): Point {
    const size = this.getModeConfig().gridSize;
    const free: Point[] = [];
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (
          !this.snake.some((s) => s.x === x && s.y === y) &&
          !this.obstacles.some((o) => o.x === x && o.y === y) &&
          !(this.bonusFood && this.bonusFood.x === x && this.bonusFood.y === y)
        ) {
          free.push({ x, y });
        }
      }
    }
    if (free.length === 0) return { x: 0, y: 0 };
    return free[Math.floor(Math.random() * free.length)];
  }

  private maybeSpawnBonusFood(): void {
    if (this.bonusFood) return;
    const chance = this.modeId === 'time_challenge' ? 0.34 : 0.22;
    if (this.foodCollected > 0 && (this.foodCollected % 5 === 0 || Math.random() < chance)) {
      const cell = this.spawnFreeCell();
      if (!this.isOccupied(cell.x, cell.y)) {
        this.bonusFood = {
          x: cell.x,
          y: cell.y,
          spawnedAt: performance.now(),
          ttlMs: this.modeId === 'time_challenge' ? 6500 : 8000,
        };
      }
    }
  }

  private emitParticles(cellX: number, cellY: number, color: string, count = 12): void {
    const cellSize = this.cssSize / this.getModeConfig().gridSize;
    const cx = (cellX + 0.5) * cellSize;
    const cy = (cellY + 0.5) * cellSize;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = 40 + Math.random() * 110;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.2,
        size: 2.5 + Math.random() * 3,
        color,
      });
    }
  }

  private emitPopup(cellX: number, cellY: number, text: string, color: string): void {
    const cellSize = this.cssSize / this.getModeConfig().gridSize;
    this.popups.push({
      x: (cellX + 0.5) * cellSize,
      y: (cellY + 0.35) * cellSize,
      text,
      life: 0,
      maxLife: 0.72,
      color,
    });
  }

  private stepSimulation(): void {
    const cfg = this.getModeConfig();
    const theme = this.getTheme();

    this.prevSnake = this.snake.map((p) => ({ ...p }));

    if (this.directionQueue.length > 0) {
      const next = this.directionQueue.shift()!;
      if (next !== OPPOSITE[this.direction]) {
        this.direction = next;
        this.movesCount += 1;
      }
    }

    const head = this.snake[0];
    const delta = DELTA[this.direction];
    let nextX = head.x + delta.x;
    let nextY = head.y + delta.y;

    if (cfg.wallWrap) {
      if (nextX < 0) nextX = cfg.gridSize - 1;
      else if (nextX >= cfg.gridSize) nextX = 0;
      if (nextY < 0) nextY = cfg.gridSize - 1;
      else if (nextY >= cfg.gridSize) nextY = 0;
    } else if (nextX < 0 || nextX >= cfg.gridSize || nextY < 0 || nextY >= cfg.gridSize) {
      this.triggerGameOver('wall');
      return;
    }

    if (this.obstacles.some((o) => o.x === nextX && o.y === nextY)) {
      this.triggerGameOver('obstacle');
      return;
    }

    const willEatNormal = nextX === this.food.x && nextY === this.food.y;
    const willEatBonus =
      this.bonusFood !== null && nextX === this.bonusFood.x && nextY === this.bonusFood.y;
    const bodyToCheck =
      willEatNormal || willEatBonus ? this.snake : this.snake.slice(0, this.snake.length - 1);

    if (bodyToCheck.some((s) => s.x === nextX && s.y === nextY)) {
      this.triggerGameOver('self');
      return;
    }

    this.snake.unshift({ x: nextX, y: nextY });

    if (willEatNormal) {
      this.foodCollected += 1;
      this.score += 1;
      const spd = this.computeSpeedLevel();
      if (spd > this.maxSpeedLevel) this.maxSpeedLevel = spd;
      this.lastTickMs = this.computeTickMs();

      this.emitParticles(nextX, nextY, theme.foodColor, 12);
      this.emitPopup(nextX, nextY, '+1', theme.foodColor);
      this.food = this.spawnFreeCell();
      this.maybeSpawnBonusFood();
      this.callbacks.onFoodEaten(false, this.score, this.foodCollected, spd);
      this.pushHud(true);
    } else if (willEatBonus && this.bonusFood) {
      this.foodCollected += 1;
      this.bonusFoodCollected += 1;
      this.score += 3;
      const spd = this.computeSpeedLevel();
      if (spd > this.maxSpeedLevel) this.maxSpeedLevel = spd;
      this.lastTickMs = this.computeTickMs();

      this.emitParticles(nextX, nextY, theme.bonusColor, 18);
      this.emitPopup(nextX, nextY, '+3', theme.bonusColor);
      this.bonusFood = null;
      this.callbacks.onFoodEaten(true, this.score, this.foodCollected, spd);
      this.pushHud(true);
    } else {
      this.snake.pop();
    }
  }

  private triggerGameOver(reason: RunSummary['deathReason']): void {
    this.status = 'gameover';
    this.shakeTime = 0.28;
    this.deathFlash = 0.5;
    const skin = this.getSkin();
    const head = this.snake[0];
    if (head) {
      this.emitParticles(head.x, head.y, skin.headColor, 24);
    }

    const durationMs = Math.max(0, Math.round(this.activePlayMs));
    const isNewPersonalBest = this.score > this.currentPersonalBest && this.score > 0;
    const summary: RunSummary = {
      mode: this.modeId,
      score: this.score,
      foodCollected: this.foodCollected,
      bonusFoodCollected: this.bonusFoodCollected,
      durationMs,
      maxSpeedLevel: this.maxSpeedLevel,
      movesCount: this.movesCount,
      deathReason: reason,
      isNewPersonalBest,
      previousBest: this.currentPersonalBest,
      unlockedAchievements: [],
      dayKey: getUtcDayKey(),
      weekKey: getUtcWeekKey(),
      checksum: computeRunChecksum(
        this.userId,
        this.modeId,
        this.score,
        this.foodCollected,
        this.bonusFoodCollected,
        durationMs,
        this.movesCount
      ),
    };
    this.pushHud(true);
    this.callbacks.onGameOver(summary);
  }

  private pushHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudPushTime < 120) return;
    this.lastHudPushTime = now;

    const cfg = this.getModeConfig();
    const timeLeftSec =
      cfg.timeLimitSec !== null
        ? Math.max(0, Math.ceil((cfg.timeLimitSec * 1000 - this.activePlayMs) / 1000))
        : null;

    this.callbacks.onHudChange({
      status: this.status,
      score: this.score,
      foodCollected: this.foodCollected,
      bonusFoodCollected: this.bonusFoodCollected,
      speedLevel: this.computeSpeedLevel(),
      ticksPerSec: Number((1000 / Math.max(1, this.lastTickMs)).toFixed(1)),
      timeLeftSec,
      elapsedSec: Math.floor(this.activePlayMs / 1000),
    });
  }

  private startLoop(): void {
    this.lastFrameTime = performance.now();
    const tick = (now: number) => {
      const rawDt = now - this.lastFrameTime;
      this.lastFrameTime = now;
      const dtMs = Math.min(rawDt, 64);
      const dtSec = dtMs / 1000;

      this.foodPulse += dtSec * 4.5;

      // Update visual FX even on gameover for smooth shatter animation
      this.updateEffects(dtSec);

      if (this.status === 'playing') {
        this.activePlayMs += dtMs;

        const cfg = this.getModeConfig();
        if (cfg.timeLimitSec !== null && this.activePlayMs >= cfg.timeLimitSec * 1000) {
          this.activePlayMs = cfg.timeLimitSec * 1000;
          this.triggerGameOver('time_up');
        } else {
          if (this.bonusFood && now - this.bonusFood.spawnedAt > this.bonusFood.ttlMs) {
            this.bonusFood = null;
          }

          this.accumulatorMs += dtMs;
          let steps = 0;
          while (this.accumulatorMs >= this.lastTickMs && steps < 3 && this.status === 'playing') {
            this.accumulatorMs -= this.lastTickMs;
            this.stepSimulation();
            steps += 1;
          }
          this.pushHud(false);
        }
      }

      const alpha =
        this.status === 'playing' ? Math.min(1, this.accumulatorMs / Math.max(1, this.lastTickMs)) : 1;
      this.render(alpha);

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private updateEffects(dtSec: number): void {
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dtSec);
    if (this.deathFlash > 0) this.deathFlash = Math.max(0, this.deathFlash - dtSec * 2.1);

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life += dtSec;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      } else {
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const pop = this.popups[i];
      pop.life += dtSec;
      if (pop.life >= pop.maxLife) {
        this.popups.splice(i, 1);
      } else {
        pop.y -= 28 * dtSec;
      }
    }
  }

  private lerpCoord(prev: number, curr: number, alpha: number, gridSize: number): number {
    // Avoid interpolating across screen wraps
    if (Math.abs(curr - prev) > 1.5) return curr;
    const val = prev + (curr - prev) * alpha;
    return Math.max(0, Math.min(gridSize - 1, val));
  }

  private render(alpha: number): void {
    const ctx = this.ctx;
    const size = this.cssSize;
    const cfg = this.getModeConfig();
    const theme = this.getTheme();
    const skin = this.getSkin();
    const grid = cfg.gridSize;
    const cell = size / grid;

    ctx.save();

    if (this.shakeTime > 0) {
      const intensity = this.shakeTime * 16;
      ctx.translate((Math.random() - 0.5) * intensity, (Math.random() - 0.5) * intensity);
    }

    // 1. Board background
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle checkerboard depth
    ctx.fillStyle = theme.cellAlt;
    for (let y = 0; y < grid; y += 1) {
      for (let x = 0; x < grid; x += 1) {
        if ((x + y) % 2 === 0) {
          ctx.fillRect(x * cell, y * cell, cell, cell);
        }
      }
    }

    // Subtle grid lines
    ctx.strokeStyle = theme.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < grid; i += 1) {
      const pos = Math.round(i * cell) + 0.5;
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
    }
    ctx.stroke();

    // Inner arena frame indicator (dashed for wall-wrap modes)
    ctx.save();
    ctx.strokeStyle = theme.wallColor;
    ctx.lineWidth = cfg.wallWrap ? 2 : 3;
    if (cfg.wallWrap) {
      ctx.setLineDash([8, 8]);
    }
    ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
    ctx.restore();

    // 2. Hard mode obstacles
    if (this.obstacles.length > 0) {
      for (const obs of this.obstacles) {
        const ox = obs.x * cell + 2;
        const oy = obs.y * cell + 2;
        const os = cell - 4;
        ctx.fillStyle = theme.obstacleFill;
        ctx.strokeStyle = theme.obstacleStroke;
        ctx.lineWidth = 1.5;
        this.roundRect(ctx, ox, oy, os, os, Math.max(3, cell * 0.16));
        ctx.fill();
        ctx.stroke();

        // Diagonal hazard bevel
        ctx.beginPath();
        ctx.moveTo(ox + 4, oy + os - 4);
        ctx.lineTo(ox + os - 4, oy + 4);
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.stroke();
      }
    }

    // 3. Normal food orb
    const pulseScale = 1 + Math.sin(this.foodPulse) * 0.08;
    const fx = (this.food.x + 0.5) * cell;
    const fy = (this.food.y + 0.5) * cell;
    const fRadius = cell * 0.31 * pulseScale;

    ctx.save();
    if (skin.pixelated) {
      const pSize = cell * 0.62 * pulseScale;
      ctx.shadowColor = theme.foodGlow;
      ctx.shadowBlur = 10;
      ctx.fillStyle = theme.foodColor;
      ctx.fillRect(fx - pSize / 2, fy - pSize / 2, pSize, pSize);
    } else {
      ctx.shadowColor = theme.foodGlow;
      ctx.shadowBlur = 14;
      ctx.fillStyle = theme.foodColor;
      ctx.beginPath();
      ctx.arc(fx, fy, fRadius, 0, Math.PI * 2);
      ctx.fill();

      // Highlight dot
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(fx - fRadius * 0.3, fy - fRadius * 0.3, fRadius * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 4. Bonus golden food orb with countdown ring
    if (this.bonusFood) {
      const elapsed = performance.now() - this.bonusFood.spawnedAt;
      const remainingRatio = Math.max(0, 1 - elapsed / this.bonusFood.ttlMs);
      const bx = (this.bonusFood.x + 0.5) * cell;
      const by = (this.bonusFood.y + 0.5) * cell;
      const br = cell * 0.34 * (1 + Math.sin(this.foodPulse * 1.8) * 0.09);

      ctx.save();
      ctx.shadowColor = theme.bonusGlow;
      ctx.shadowBlur = 18;
      ctx.fillStyle = theme.bonusColor;
      ctx.beginPath();
      // Diamond/star shape
      ctx.moveTo(bx, by - br);
      ctx.lineTo(bx + br, by);
      ctx.lineTo(bx, by + br);
      ctx.lineTo(bx - br, by);
      ctx.closePath();
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = theme.bonusColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        bx,
        by,
        cell * 0.44,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * remainingRatio
      );
      ctx.stroke();
      ctx.restore();
    }

    // 5. Snake body & head with smooth gradient & interpolation
    const len = this.snake.length;
    for (let i = len - 1; i >= 0; i -= 1) {
      const seg = this.snake[i];
      const prev = this.prevSnake[i] ?? seg;
      const ix = this.lerpCoord(prev.x, seg.x, alpha, grid);
      const iy = this.lerpCoord(prev.y, seg.y, alpha, grid);

      const isHead = i === 0;
      const t = len > 1 ? i / (len - 1) : 0;
      const segPad = isHead ? cell * 0.08 : cell * (0.1 + t * 0.08);
      const sx = ix * cell + segPad;
      const sy = iy * cell + segPad;
      const sw = cell - segPad * 2;
      const radius = skin.pixelated ? 2 : isHead ? Math.max(5, cell * 0.32) : Math.max(4, cell * 0.25);

      ctx.save();
      if (isHead) {
        ctx.shadowColor = skin.glowColor;
        ctx.shadowBlur = this.status === 'gameover' ? 6 : 16;
        ctx.fillStyle = skin.headColor;
      } else {
        ctx.shadowColor = skin.glowColor;
        ctx.shadowBlur = skin.pixelated ? 2 : Math.max(2, 10 - t * 8);
        ctx.fillStyle = this.mixHex(skin.bodyStart, skin.bodyEnd, t);
      }

      if (this.status === 'gameover') {
        ctx.globalAlpha = 0.72;
      }

      this.roundRect(ctx, sx, sy, sw, sw, radius);
      ctx.fill();

      // Subtle glossy ridge on non-pixel skins
      if (!skin.pixelated && i < len - 1) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        this.roundRect(ctx, sx + 2, sy + 2, sw - 4, sw * 0.32, Math.max(2, radius * 0.6));
        ctx.fill();
      }

      // Draw expressive eyes on the head oriented toward movement direction
      if (isHead) {
        ctx.shadowBlur = 0;
        const cx = (ix + 0.5) * cell;
        const cy = (iy + 0.5) * cell;
        const eyeOffset = cell * 0.17;
        const forward = cell * 0.14;
        let e1: Point = { x: cx + forward, y: cy - eyeOffset };
        let e2: Point = { x: cx + forward, y: cy + eyeOffset };

        if (this.direction === 'LEFT') {
          e1 = { x: cx - forward, y: cy - eyeOffset };
          e2 = { x: cx - forward, y: cy + eyeOffset };
        } else if (this.direction === 'UP') {
          e1 = { x: cx - eyeOffset, y: cy - forward };
          e2 = { x: cx + eyeOffset, y: cy - forward };
        } else if (this.direction === 'DOWN') {
          e1 = { x: cx - eyeOffset, y: cy + forward };
          e2 = { x: cx + eyeOffset, y: cy + forward };
        }

        const eyeR = Math.max(1.8, cell * 0.085);
        ctx.fillStyle = skin.eyeColor;
        ctx.beginPath();
        ctx.arc(e1.x, e1.y, eyeR, 0, Math.PI * 2);
        ctx.arc(e2.x, e2.y, eyeR, 0, Math.PI * 2);
        ctx.fill();

        // Eye glint
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(e1.x - 0.6, e1.y - 0.6, eyeR * 0.35, 0, Math.PI * 2);
        ctx.arc(e2.x - 0.6, e2.y - 0.6, eyeR * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Particles
    for (const p of this.particles) {
      const alphaP = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = alphaP;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alphaP, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Score popups
    for (const pop of this.popups) {
      const alphaP = 1 - pop.life / pop.maxLife;
      ctx.save();
      ctx.globalAlpha = alphaP;
      ctx.fillStyle = pop.color;
      ctx.font = `700 ${Math.max(12, Math.round(cell * 0.56))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // 8. Collision flash
    if (this.deathFlash > 0) {
      ctx.fillStyle = `rgba(244, 63, 94, ${this.deathFlash * 0.28})`;
      ctx.fillRect(0, 0, size, size);
    }

    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  private mixHex(a: string, b: string, t: number): string {
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    const ar = (pa >> 16) & 255;
    const ag = (pa >> 8) & 255;
    const ab = pa & 255;
    const br = (pb >> 16) & 255;
    const bg = (pb >> 8) & 255;
    const bb = pb & 255;
    const rr = Math.round(ar + (br - ar) * t);
    const rg = Math.round(ag + (bg - ag) * t);
    const rb = Math.round(ab + (bb - ab) * t);
    return `rgb(${rr}, ${rg}, ${rb})`;
  }
}
