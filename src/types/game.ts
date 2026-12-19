export type GameModeId = 'classic' | 'endless' | 'time_challenge' | 'hard';

export type GameStatus = 'idle' | 'playing' | 'paused' | 'gameover';

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type ViewRoute = 'home' | 'play' | 'leaderboard' | 'profile' | 'howto' | 'settings';

export type AvatarId = 'viper' | 'cobalt' | 'orchid' | 'gold' | 'retro' | 'google';

export type BoardThemeId = 'emerald' | 'retro_lcd' | 'cobalt' | 'midnight_violet';

export type SnakeSkinId = 'neon_viper' | 'electric_cobra' | 'orchid_python' | 'solar_gold' | 'classic_pixel';

export type SpeedPresetId = 'chill' | 'standard' | 'turbo';

export type SensitivityId = 'low' | 'medium' | 'high';

export type DpadVisibility = 'auto' | 'always' | 'off';

export type LeaderboardTimeframe = 'all_time' | 'weekly' | 'daily';

export interface Point {
  x: number;
  y: number;
}

export interface GameModeConfig {
  id: GameModeId;
  name: string;
  shortName: string;
  description: string;
  gridSize: number;
  wallWrap: boolean;
  timeLimitSec: number | null;
  baseTickMs: number;
  minTickMs: number;
  speedStepMs: number;
  hasObstacles: boolean;
  accentClass: string;
  accentHex: string;
}

export interface BoardThemeConfig {
  id: BoardThemeId;
  name: string;
  description: string;
  bg: string;
  cellAlt: string;
  gridLine: string;
  borderGlow: string;
  wallColor: string;
  obstacleFill: string;
  obstacleStroke: string;
  foodColor: string;
  foodGlow: string;
  bonusColor: string;
  bonusGlow: string;
  textColor: string;
}

export interface SnakeSkinConfig {
  id: SnakeSkinId;
  name: string;
  description: string;
  headColor: string;
  bodyStart: string;
  bodyEnd: string;
  glowColor: string;
  eyeColor: string;
  pixelated?: boolean;
}

export interface AvatarOption {
  id: Exclude<AvatarId, 'google'>;
  name: string;
  src: string;
  accent: string;
}

export interface GameSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  vibrationEnabled: boolean;
  speedPreset: SpeedPresetId;
  boardTheme: BoardThemeId;
  snakeSkin: SnakeSkinId;
  theme: 'dark' | 'light';
  sensitivity: SensitivityId;
  dpadMode: DpadVisibility;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  iconName: 'apple' | 'trending' | 'crown' | 'trophy' | 'clock' | 'zap' | 'shield' | 'flame' | 'star' | 'layers';
}

export interface RunSummary {
  mode: GameModeId;
  score: number;
  foodCollected: number;
  bonusFoodCollected: number;
  durationMs: number;
  maxSpeedLevel: number;
  movesCount: number;
  deathReason: 'wall' | 'self' | 'obstacle' | 'time_up';
  isNewPersonalBest: boolean;
  previousBest: number;
  unlockedAchievements: string[];
  dayKey: string;
  weekKey: string;
  checksum: string;
}

export interface ModeBestScores {
  classic: number;
  endless: number;
  time_challenge: number;
  hard: number;
}

export interface PlayerProfile {
  userId: string;
  username: string;
  avatarId: AvatarId;
  photoUrl: string;
  country: string;
  totalGames: number;
  totalFood: number;
  totalScore: number;
  bestScore: number;
  bestScores: ModeBestScores;
  achievements: string[];
  createdAtMs: number;
  updatedAtMs: number;
  isGuest: boolean;
}

export interface LeaderboardEntry {
  id: string;
  userId: string;
  username: string;
  avatarId: AvatarId;
  photoUrl: string;
  country: string;
  mode: GameModeId;
  score: number;
  foodCollected: number;
  bonusFoodCollected: number;
  durationMs: number;
  dayKey: string;
  weekKey: string;
  createdAtMs: number;
}

export interface LiveGameHud {
  status: GameStatus;
  score: number;
  foodCollected: number;
  bonusFoodCollected: number;
  speedLevel: number;
  ticksPerSec: number;
  timeLeftSec: number | null;
  elapsedSec: number;
}

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  mode: GameModeId;
  target: number;
  metric: 'score' | 'food' | 'games';
}

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const VALIDATION_CONSTANTS = {
  USERNAME_MIN_LENGTH: 3,
  USERNAME_MAX_LENGTH: 20,
  USERNAME_REGEX: /^[a-zA-Z0-9_ -]+$/,
  COUNTRY_MAX_LENGTH: 32,
  COUNTRY_REGEX: /^[a-zA-Z .'-]*$/,
  PHOTO_URL_MAX_LENGTH: 500,
  EMAIL_MAX_LENGTH: 160,
  MAX_FOOD_PER_RUN: 600,
  MAX_BONUS_FOOD_PER_RUN: 200,
  MAX_SCORE_PER_RUN: 1000,
  MIN_MS_PER_FOOD: 60,
  MAX_TIME_CHALLENGE_MS: 63000,
  MAX_DURATION_MS: 3600000,
  MAX_ACHIEVEMENTS: 20,
  DAY_KEY_REGEX: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  WEEK_KEY_REGEX: /^[0-9]{4}-W[0-9]{2}$/,
  DOC_ID_REGEX: /^[a-zA-Z0-9_-]+$/,
} as const;
