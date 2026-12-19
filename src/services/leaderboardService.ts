import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  VALIDATION_CONSTANTS,
  type AvatarId,
  type GameModeId,
  type LeaderboardEntry,
  type LeaderboardTimeframe,
  type PlayerProfile,
  type RunSummary,
} from '../types/game';
import { db, handleFirestoreError, isFirebaseConfigured, OperationType } from './firebase';
import { getUtcDayKey, getUtcWeekKey } from '../utils/storage';

const VALID_AVATARS = new Set<AvatarId>(['viper', 'cobalt', 'orchid', 'gold', 'retro', 'google']);

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function isRunPlausible(run: RunSummary): boolean {
  if (run.score <= 0 || run.score > VALIDATION_CONSTANTS.MAX_SCORE_PER_RUN) return false;
  if (run.foodCollected <= 0 || run.foodCollected > VALIDATION_CONSTANTS.MAX_FOOD_PER_RUN) return false;
  if (run.bonusFoodCollected < 0 || run.bonusFoodCollected > VALIDATION_CONSTANTS.MAX_BONUS_FOOD_PER_RUN) {
    return false;
  }
  if (run.score < run.foodCollected) return false;
  if (run.score > run.foodCollected + run.bonusFoodCollected * 2) return false;
  if (run.durationMs < run.foodCollected * VALIDATION_CONSTANTS.MIN_MS_PER_FOOD) return false;
  if (run.durationMs > VALIDATION_CONSTANTS.MAX_DURATION_MS) return false;
  if (run.mode === 'time_challenge' && run.durationMs > VALIDATION_CONSTANTS.MAX_TIME_CHALLENGE_MS) {
    return false;
  }
  return true;
}

export interface SubmitScoreResult {
  submitted: boolean;
  isNewGlobalBest: boolean;
  reason?: string;
}

export async function submitVerifiedScore(
  profile: PlayerProfile,
  run: RunSummary
): Promise<SubmitScoreResult> {
  if (!isFirebaseConfigured || profile.isGuest) {
    return { submitted: false, isNewGlobalBest: false, reason: 'guest' };
  }
  if (!isRunPlausible(run)) {
    return { submitted: false, isNewGlobalBest: false, reason: 'invalid_run' };
  }

  const safeUsername = profile.username.slice(0, VALIDATION_CONSTANTS.USERNAME_MAX_LENGTH);
  const safePhoto = profile.photoUrl.slice(0, VALIDATION_CONSTANTS.PHOTO_URL_MAX_LENGTH);
  const safeCountry = profile.country.slice(0, VALIDATION_CONSTANTS.COUNTRY_MAX_LENGTH);
  const safeAvatar: AvatarId = VALID_AVATARS.has(profile.avatarId) ? profile.avatarId : 'viper';

  // 1. Write immutable game session for Daily / Weekly leaderboards
  const scoresPath = 'scores';
  try {
    await addDoc(collection(db, scoresPath), {
      userId: profile.userId,
      username: safeUsername,
      avatarId: safeAvatar,
      photoUrl: safePhoto,
      country: safeCountry,
      mode: run.mode,
      score: Math.floor(run.score),
      foodCollected: Math.floor(run.foodCollected),
      bonusFoodCollected: Math.floor(run.bonusFoodCollected),
      durationMs: Math.floor(run.durationMs),
      movesCount: Math.max(0, Math.floor(run.movesCount)),
      dayKey: run.dayKey,
      weekKey: run.weekKey,
      checksum: run.checksum,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, scoresPath);
  }

  // 2. Update All-Time personal best document (one entry per player per mode)
  const bestDocId = `${run.mode}_${profile.userId}`;
  const bestPath = `leaderboard_best/${bestDocId}`;
  const bestRef = doc(db, 'leaderboard_best', bestDocId);
  let existingBest = -1;
  let docExists = false;

  try {
    const snap = await getDoc(bestRef);
    if (snap.exists()) {
      docExists = true;
      existingBest = Number(snap.data().score ?? 0);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, bestPath);
  }

  if (!docExists) {
    try {
      await setDoc(bestRef, {
        userId: profile.userId,
        username: safeUsername,
        avatarId: safeAvatar,
        photoUrl: safePhoto,
        country: safeCountry,
        mode: run.mode,
        score: Math.floor(run.score),
        foodCollected: Math.floor(run.foodCollected),
        bonusFoodCollected: Math.floor(run.bonusFoodCollected),
        durationMs: Math.floor(run.durationMs),
        dayKey: run.dayKey,
        weekKey: run.weekKey,
        checksum: run.checksum,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { submitted: true, isNewGlobalBest: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, bestPath);
    }
  }

  if (run.score > existingBest) {
    try {
      await updateDoc(bestRef, {
        username: safeUsername,
        avatarId: safeAvatar,
        photoUrl: safePhoto,
        country: safeCountry,
        score: Math.floor(run.score),
        foodCollected: Math.floor(run.foodCollected),
        bonusFoodCollected: Math.floor(run.bonusFoodCollected),
        durationMs: Math.floor(run.durationMs),
        dayKey: run.dayKey,
        weekKey: run.weekKey,
        checksum: run.checksum,
        updatedAt: serverTimestamp(),
      });
      return { submitted: true, isNewGlobalBest: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, bestPath);
    }
  }

  return { submitted: true, isNewGlobalBest: false };
}

function mapDocToEntry(id: string, data: Record<string, unknown>): LeaderboardEntry {
  const avatarRaw = String(data.avatarId ?? 'viper') as AvatarId;
  return {
    id,
    userId: String(data.userId ?? ''),
    username: String(data.username ?? 'Player'),
    avatarId: VALID_AVATARS.has(avatarRaw) ? avatarRaw : 'viper',
    photoUrl: String(data.photoUrl ?? ''),
    country: String(data.country ?? ''),
    mode: (String(data.mode ?? 'classic') as GameModeId),
    score: Number(data.score ?? 0),
    foodCollected: Number(data.foodCollected ?? 0),
    bonusFoodCollected: Number(data.bonusFoodCollected ?? 0),
    durationMs: Number(data.durationMs ?? 0),
    dayKey: String(data.dayKey ?? ''),
    weekKey: String(data.weekKey ?? ''),
    createdAtMs: tsToMs(data.updatedAt ?? data.createdAt),
  };
}

function dedupeHighestPerUser(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  const map = new Map<string, LeaderboardEntry>();
  for (const entry of entries) {
    const prev = map.get(entry.userId);
    if (
      !prev ||
      entry.score > prev.score ||
      (entry.score === prev.score && entry.durationMs < prev.durationMs)
    ) {
      map.set(entry.userId, entry);
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.durationMs - b.durationMs;
  });
}

export async function fetchLeaderboard(
  mode: GameModeId,
  timeframe: LeaderboardTimeframe,
  maxItems = 100
): Promise<LeaderboardEntry[]> {
  if (!isFirebaseConfigured) return [];

  const todayKey = getUtcDayKey();
  const currentWeekKey = getUtcWeekKey();

  if (timeframe === 'all_time') {
    const path = 'leaderboard_best';
    try {
      // Single-field where query avoids composite index requirement; sort deterministically client-side
      const q = query(collection(db, path), where('mode', '==', mode), limit(maxItems));
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => mapDocToEntry(d.id, d.data()));
      return rows.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.durationMs - b.durationMs;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  // Daily or Weekly leaderboard sourced from immutable /scores documents
  const path = 'scores';
  const periodField = timeframe === 'daily' ? 'dayKey' : 'weekKey';
  const periodValue = timeframe === 'daily' ? todayKey : currentWeekKey;

  try {
    const q = query(
      collection(db, path),
      where(periodField, '==', periodValue),
      orderBy('score', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    const rows = snap.docs
      .map((d) => mapDocToEntry(d.id, d.data()))
      .filter((r) => r.mode === mode);
    return dedupeHighestPerUser(rows);
  } catch (err) {
    // Fallback without orderBy in case composite index is still building
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('index') || msg.toLowerCase().includes('failed-precondition')) {
      try {
        const fallbackQ = query(
          collection(db, path),
          where(periodField, '==', periodValue),
          limit(maxItems)
        );
        const snap = await getDocs(fallbackQ);
        const rows = snap.docs
          .map((d) => mapDocToEntry(d.id, d.data()))
          .filter((r) => r.mode === mode);
        return dedupeHighestPerUser(rows);
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPlayerBestRank(userId: string): Promise<number | null> {
  if (!isFirebaseConfigured || !userId) return null;
  const modes: GameModeId[] = ['classic', 'endless', 'time_challenge', 'hard'];
  let bestRank: number | null = null;

  for (const mode of modes) {
    try {
      const rows = await fetchLeaderboard(mode, 'all_time', 100);
      const idx = rows.findIndex((r) => r.userId === userId);
      if (idx !== -1) {
        const rank = idx + 1;
        if (bestRank === null || rank < bestRank) {
          bestRank = rank;
        }
      }
    } catch {
      // Ignore individual mode lookup error while computing best rank
    }
  }
  return bestRank;
}
