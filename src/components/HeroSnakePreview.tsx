import { useEffect, useRef } from 'react';
import { BOARD_THEMES, SNAKE_SKINS } from '../config/assets';
import type { BoardThemeId, SnakeSkinId } from '../types/game';

interface HeroSnakePreviewProps {
  boardTheme: BoardThemeId;
  snakeSkin: SnakeSkinId;
}

/**
 * Lightweight autonomous looping snake canvas for the Home screen.
 * Gives instant live arcade energy without allocating gameplay listeners.
 */
export function HeroSnakePreview({ boardTheme, snakeSkin }: HeroSnakePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const theme = BOARD_THEMES[boardTheme];
    const skin = SNAKE_SKINS[snakeSkin];
    const grid = 14;

    // Closed infinity-style showcase loop
    const loopPath: Array<{ x: number; y: number }> = [
      { x: 2, y: 3 }, { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 3 },
      { x: 7, y: 3 }, { x: 8, y: 3 }, { x: 9, y: 3 }, { x: 10, y: 3 }, { x: 11, y: 3 },
      { x: 11, y: 4 }, { x: 11, y: 5 }, { x: 11, y: 6 },
      { x: 10, y: 6 }, { x: 9, y: 6 }, { x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 },
      { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 },
      { x: 2, y: 7 }, { x: 2, y: 8 }, { x: 2, y: 9 }, { x: 2, y: 10 },
      { x: 3, y: 10 }, { x: 4, y: 10 }, { x: 5, y: 10 }, { x: 6, y: 10 }, { x: 7, y: 10 },
      { x: 8, y: 10 }, { x: 9, y: 10 }, { x: 10, y: 10 }, { x: 11, y: 10 },
      { x: 11, y: 9 }, { x: 11, y: 8 }, { x: 11, y: 7 },
      { x: 11, y: 6 }, { x: 11, y: 5 }, { x: 11, y: 4 }, { x: 11, y: 3 },
      { x: 10, y: 2 }, { x: 9, y: 2 }, { x: 8, y: 2 }, { x: 7, y: 2 },
      { x: 6, y: 2 }, { x: 5, y: 2 }, { x: 4, y: 2 }, { x: 3, y: 2 }, { x: 2, y: 2 },
    ];
    const cleanPath = loopPath.filter((p) => p.y >= 2 && p.y <= 11);

    const snakeLen = 11;
    let rafId = 0;
    let stepFloat = 0;
    let last = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const size = Math.max(200, Math.floor(parent.clientWidth));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return size;
    };

    let size = resize() ?? 360;
    const onResize = () => {
      size = resize() ?? size;
    };
    window.addEventListener('resize', onResize);

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!prefersReduced) {
        stepFloat += dt * 7.2;
      }

      const cell = size / grid;
      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, size, size);

      ctx.fillStyle = theme.cellAlt;
      for (let y = 0; y < grid; y += 1) {
        for (let x = 0; x < grid; x += 1) {
          if ((x + y) % 2 === 0) {
            ctx.fillRect(x * cell, y * cell, cell, cell);
          }
        }
      }

      ctx.strokeStyle = theme.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < grid; i += 1) {
        const p = Math.round(i * cell) + 0.5;
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
      }
      ctx.stroke();

      // Food beacons ahead of snake head
      const baseIdx = Math.floor(stepFloat) % cleanPath.length;
      const foodIdx = (baseIdx + 6) % cleanPath.length;
      const foodPt = cleanPath[foodIdx];
      const fx = (foodPt.x + 0.5) * cell;
      const fy = (foodPt.y + 0.5) * cell;
      const pulse = 1 + Math.sin(now * 0.006) * 0.14;

      ctx.save();
      ctx.shadowColor = theme.foodGlow;
      ctx.shadowBlur = 16;
      ctx.fillStyle = theme.foodColor;
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.28 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const bonusIdx = (baseIdx + 18) % cleanPath.length;
      const bonusPt = cleanPath[bonusIdx];
      const bx = (bonusPt.x + 0.5) * cell;
      const by = (bonusPt.y + 0.5) * cell;
      const br = cell * 0.28;
      ctx.save();
      ctx.shadowColor = theme.bonusGlow;
      ctx.shadowBlur = 14;
      ctx.fillStyle = theme.bonusColor;
      ctx.beginPath();
      ctx.moveTo(bx, by - br);
      ctx.lineTo(bx + br, by);
      ctx.lineTo(bx, by + br);
      ctx.lineTo(bx - br, by);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Smoothly trailing showcase snake
      const frac = stepFloat - Math.floor(stepFloat);
      for (let i = snakeLen - 1; i >= 0; i -= 1) {
        const idxA = (baseIdx - i + cleanPath.length * 4) % cleanPath.length;
        const idxB = (idxA + 1) % cleanPath.length;
        const a = cleanPath[idxA];
        const b = cleanPath[idxB];
        const jump = Math.abs(b.x - a.x) + Math.abs(b.y - a.y) > 1.5;
        const ix = jump ? b.x : a.x + (b.x - a.x) * frac;
        const iy = jump ? b.y : a.y + (b.y - a.y) * frac;

        const isHead = i === 0;
        const t = i / (snakeLen - 1);
        const pad = isHead ? cell * 0.1 : cell * (0.12 + t * 0.08);
        const sx = ix * cell + pad;
        const sy = iy * cell + pad;
        const sw = cell - pad * 2;
        const r = skin.pixelated ? 2 : cell * 0.26;

        ctx.save();
        ctx.shadowColor = skin.glowColor;
        ctx.shadowBlur = isHead ? 18 : Math.max(2, 10 - t * 8);
        ctx.fillStyle = isHead ? skin.headColor : i % 2 === 0 ? skin.bodyStart : skin.bodyEnd;
        ctx.beginPath();
        ctx.roundRect(sx, sy, sw, sw, r);
        ctx.fill();
        ctx.restore();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [boardTheme, snakeSkin]);

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 arena-board-glow-light dark:arena-board-glow">
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="Animated Snake Arena preview" />
    </div>
  );
}
