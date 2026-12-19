import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  VALIDATION_CONSTANTS,
  type AvatarId,
  type GameModeId,
  type ModeBestScores,
  type PlayerProfile,
  type RunSummary,
} from '../types/game';
import { db, handleFirestoreError, isFirebaseConfigured, OperationType } from './firebase';
import { sanitizeUsername } from '../utils/storage';

const VALID_AVATARS = new Set<AvatarId>(['viper', 'cobalt', 'orchid', 'gold', 'retro', 'google']);

export function validateUsername(raw: string): string | null {
  const clean = sanitizeUsername(raw);
  if (clean.length < VALIDATION_CONSTANTS.USERNAME_MIN_LENGTH) {
    return `Username must be at least ${VALIDATION_CONSTANTS.USERNAME_MIN_LENGTH} characters.`;
  }
  if (clean.length > VALIDATION_CONSTANTS.USERNAME_MAX_LENGTH) {
    return `Username must be ${VALIDATION_CONSTANTS.USERNAME_MAX_LENGTH} characters or fewer.`;
  }
  if (!VALIDATION_CONSTANTS.USERNAME_REGEX.test(clean)) {
    return 'Use only letters, numbers, spaces, hyphens, or underscores.';
  }
  return null;
}

export function validateCountry(raw: string): string | null {
  const clean = raw.trim();
  if (clean.length > VALIDATION_CONSTANTS.COUNTRY_MAX_LENGTH) {
    return `Country must be ${VALIDATION_CONSTANTS.COUNTRY_MAX_LENGTH} characters or fewer.`;
  }
  if (!VALIDATION_CONSTANTS.COUNTRY_REGEX.test(clean)) {
    return 'Country contains invalid characters.';
  }
  return null;
}

function defaultUsernameFromUser(user: User): string {
  const source = user.displayName || user.email?.split('@')[0] || 'Arena Player';
  const stripped = source.replace(/[^a-zA-Z0-9_ -]/g, '').trim().slice(0, 20);
  if (stripped.length >= 3) return stripped;
  return `Player_${user.uid.slice(0, 5)}`;
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export async function ensurePlayerProfile(user: User): Promise<PlayerProfile> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase is not configured.');
  }
  const path = `players/${user.uid}`;
  const profileRef = doc(db, 'players', user.uid);
  const privateRef = doc(db, 'players', user.uid, 'private', 'account');

  let snap;
  try {
    snap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    const data = snap.data();
    const bestScores: ModeBestScores = {
      classic: Number(data.bestScores?.classic ?? 0),
      endless: Number(data.bestScores?.endless ?? 0),
      time_challenge: Number(data.bestScores?.time_challenge ?? 0),
      hard: Number(data.bestScores?.hard ?? 0),
    };
    return {
      userId: String(data.userId ?? user.uid),
      username: String(data.username ?? defaultUsernameFromUser(user)),
      avatarId: VALID_AVATARS.has(data.avatarId) ? data.avatarId : 'viper',
      photoUrl: String(data.photoUrl ?? ''),
      country: String(data.country ?? ''),
      totalGames: Number(data.totalGames ?? 0),
      totalFood: Number(data.totalFood ?? 0),
      totalScore: Number(data.totalScore ?? 0),
      bestScore: Number(data.bestScore ?? 0),
      bestScores,
      achievements: Array.isArray(data.achievements) ? data.achievements.map(String) : [],
      createdAtMs: timestampToMs(data.createdAt),
      updatedAtMs: timestampToMs(data.updatedAt),
      isGuest: false,
    };
  }

  const initialUsername = defaultUsernameFromUser(user);
  const initialPhoto = (user.photoURL || '').slice(0, VALIDATION_CONSTANTS.PHOTO_URL_MAX_LENGTH);
  const initialAvatar: AvatarId = initialPhoto ? 'google' : 'viper';
  const email = (user.email || '').slice(0, VALIDATION_CONSTANTS.EMAIL_MAX_LENGTH);

  const batch = writeBatch(db);
  batch.set(profileRef, {
    userId: user.uid,
    username: initialUsername,
    avatarId: initialAvatar,
    photoUrl: initialPhoto,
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(privateRef, {
    userId: user.uid,
    email,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const now = Date.now();
  return {
    userId: user.uid,
    username: initialUsername,
    avatarId: initialAvatar,
    photoUrl: initialPhoto,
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
    isGuest: false,
  };
}

export async function updatePlayerIdentity(
  profile: PlayerProfile,
  username: string,
  avatarId: AvatarId,
  country: string
): Promise<PlayerProfile> {
  const cleanName = sanitizeUsername(username);
  const cleanCountry = country.trim().slice(0, VALIDATION_CONSTANTS.COUNTRY_MAX_LENGTH);
  const errName = validateUsername(cleanName);
  if (errName) throw new Error(errName);
  const errCountry = validateCountry(cleanCountry);
  if (errCountry) throw new Error(errCountry);

  const safeAvatar: AvatarId = VALID_AVATARS.has(avatarId) ? avatarId : 'viper';
  const path = `players/${profile.userId}`;
  try {
    await updateDoc(doc(db, 'players', profile.userId), {
      username: cleanName,
      avatarId: safeAvatar,
      country: cleanCountry,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  // Keep existing leaderboard_best display info synchronized (best-effort)
  const modes: GameModeId[] = ['classic', 'endless', 'time_challenge', 'hard'];
  await Promise.all(
    modes.map(async (mode) => {
      if ((profile.bestScores[mode] ?? 0) <= 0) return;
      const entryRef = doc(db, 'leaderboard_best', `${mode}_${profile.userId}`);
      try {
        const snap = await getDoc(entryRef);
        if (snap.exists()) {
          await updateDoc(entryRef, {
            username: cleanName,
            avatarId: safeAvatar,
            country: cleanCountry,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Ignore if user has no entry yet or network hiccup on secondary sync.
      }
    })
  );

  return {
    ...profile,
    username: cleanName,
    avatarId: safeAvatar,
    country: cleanCountry,
    updatedAtMs: Date.now(),
  };
}

export async function recordCompletedRunToProfile(
  profile: PlayerProfile,
  run: RunSummary,
  mergedAchievements: string[]
): Promise<PlayerProfile> {
  const boundedAchievements = Array.from(new Set(mergedAchievements)).slice(
    0,
    VALIDATION_CONSTANTS.MAX_ACHIEVEMENTS
  );
  const nextBestScores: ModeBestScores = {
    ...profile.bestScores,
    [run.mode]: Math.max(profile.bestScores[run.mode] ?? 0, run.score),
  };
  const nextBestScore = Math.max(
    profile.bestScore,
    nextBestScores.classic,
    nextBestScores.endless,
    nextBestScores.time_challenge,
    nextBestScores.hard
  );
  const nextTotalGames = profile.totalGames + 1;
  const nextTotalFood = profile.totalFood + run.foodCollected;
  const nextTotalScore = profile.totalScore + run.score;

  const path = `players/${profile.userId}`;
  try {
    await updateDoc(doc(db, 'players', profile.userId), {
      totalGames: nextTotalGames,
      totalFood: nextTotalFood,
      totalScore: nextTotalScore,
      bestScore: nextBestScore,
      bestScores: nextBestScores,
      achievements: boundedAchievements,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return {
    ...profile,
    totalGames: nextTotalGames,
    totalFood: nextTotalFood,
    totalScore: nextTotalScore,
    bestScore: nextBestScore,
    bestScores: nextBestScores,
    achievements: boundedAchievements,
    updatedAtMs: Date.now(),
  };
}

export async function grantAchievementToProfile(
  profile: PlayerProfile,
  achievementId: string
): Promise<PlayerProfile> {
  if (profile.achievements.includes(achievementId)) return profile;
  const bounded = Array.from(new Set([...profile.achievements, achievementId])).slice(
    0,
    VALIDATION_CONSTANTS.MAX_ACHIEVEMENTS
  );
  const path = `players/${profile.userId}`;
  try {
    await setDoc(
      doc(db, 'players', profile.userId),
      {
        achievements: bounded,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return {
    ...profile,
    achievements: bounded,
    updatedAtMs: Date.now(),
  };
}
