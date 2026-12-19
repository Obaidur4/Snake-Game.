import { DEFAULT_SETTINGS } from '../config/assets';
import type { DailyChallenge, GameModeId, GameSettings, PlayerProfile } from '../types/game';

const SETTINGS_KEY = 'snake_arena_settings_v1';
const GUEST_PROFILE_KEY = 'snake_arena_guest_profile_v1';
const DAILY_PROGRESS_KEY = 'snake_arena_daily_progress_v1';

export function getUtcDayKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getUtcWeekKey(date = new Date()): string {
  const temp = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors.
  }
}

export function createDefaultGuestProfile(): PlayerProfile {
  const now = Date.now();
  return {
    userId: 'guest_local',
    username: 'Guest Viper',
    avatarId: 'viper',
    photoUrl: '',
    country: '',
    totalGames: 0,
    totalFood: 0,
    totalScore: 0,
    bestScore: 0,
    bestScores: {
      classic: 0,
      endless: 0,
      time_challenge: 0,
      hard: 0,
    },
    achievements: [],
    createdAtMs: now,
    updatedAtMs: now,
    isGuest: true,
  };
}

export function loadGuestProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(GUEST_PROFILE_KEY);
    if (!raw) return createDefaultGuestProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const def = createDefaultGuestProfile();
    return {
      ...def,
      ...parsed,
      bestScores: {
        ...def.bestScores,
        ...(parsed.bestScores ?? {}),
      },
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      isGuest: true,
    };
  } catch {
    return createDefaultGuestProfile();
  }
}

export function saveGuestProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify({ ...profile, isGuest: true }));
  } catch {
    // Ignore storage errors.
  }
}

export interface DailyProgressMap {
  dayKey: string;
  values: Record<string, number>;
}

export function getDailyChallenges(dayKey: string): DailyChallenge[] {
  const hash = dayKey.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const classicTarget = 12 + (hash % 4) * 3;
  const blitzTarget = 15 + ((hash >> 1) % 3) * 5;
  const modes: GameModeId[] = ['endless', 'hard', 'classic'];
  const featuredMode = modes[hash % modes.length];

  return [
    {
      id: 'daily_classic_score',
      title: 'Classic Warmup',
      description: `Reach ${classicTarget} points in Classic Mode.`,
      mode: 'classic',
      target: classicTarget,
      metric: 'score',
    },
    {
      id: 'daily_blitz_score',
      title: 'Sixty-Second Surge',
      description: `Score ${blitzTarget} points in Time Challenge.`,
      mode: 'time_challenge',
      target: blitzTarget,
      metric: 'score',
    },
    {
      id: 'daily_featured_games',
      title: 'Arena Regular',
      description: `Complete 3 runs in ${featuredMode === 'endless' ? 'Endless' : featuredMode === 'hard' ? 'Hard' : 'Classic'} Mode.`,
      mode: featuredMode,
      target: 3,
      metric: 'games',
    },
  ];
}

export function loadDailyProgress(dayKey: string): DailyProgressMap {
  try {
    const raw = localStorage.getItem(DAILY_PROGRESS_KEY);
    if (!raw) return { dayKey, values: {} };
    const parsed = JSON.parse(raw) as DailyProgressMap;
    if (parsed.dayKey !== dayKey) return { dayKey, values: {} };
    return parsed;
  } catch {
    return { dayKey, values: {} };
  }
}

export function saveDailyProgress(progress: DailyProgressMap): void {
  try {
    localStorage.setItem(DAILY_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage errors.
  }
}

export function sanitizeUsername(input: string): string {
  return input.trim().replace(/\s+/g, ' ').slice(0, 20);
}

export function computeRunChecksum(
  userId: string,
  mode: GameModeId,
  score: number,
  foodCollected: number,
  bonusFoodCollected: number,
  durationMs: number,
  movesCount: number
): string {
  const raw = `${userId}|${mode}|${score}|${foodCollected}|${bonusFoodCollected}|${durationMs}|${movesCount}`;
  let h = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return min > 0 ? `${min}m ${String(sec).padStart(2, '0')}s` : `${sec}s`;
}
