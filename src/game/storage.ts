import { TOTAL_LEVELS, type Difficulty } from './puzzle';
import { isLanguageCode, type LanguageCode } from './i18n';

export type TextureMode = 'classic' | 'numbered';

export interface StoredStats {
  currentLevel: number;
  solvedCount: number;
  totalChocolates: number;
  streak: number;
  bestStreak: number;
  muted: boolean;
  musicEnabled: boolean;
  textureMode: TextureMode;
  language: LanguageCode;
  lastDifficulty?: Difficulty;
  lastMediumTimed?: boolean;
  bestTimes?: Partial<Record<Difficulty, number>>;
}

const STORAGE_KEY = 'numerik_bulmaca_stats_v1';
const LEVEL_RESET_KEY = 'numerik_bulmaca_restart_l1_v3';

const DEFAULT_STATS: StoredStats = {
  currentLevel: 1,
  solvedCount: 0,
  totalChocolates: 0,
  streak: 0,
  bestStreak: 0,
  muted: false,
  musicEnabled: true,
  textureMode: 'classic',
  language: 'tr',
  bestTimes: {},
};

export function loadStats(): StoredStats {
  if (typeof window === 'undefined') return DEFAULT_STATS;
  try {
    const shouldResetToLevelOne = window.localStorage.getItem(LEVEL_RESET_KEY) !== '1';
    if (shouldResetToLevelOne) {
      window.localStorage.setItem(LEVEL_RESET_KEY, '1');
    }

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<StoredStats>;
    const lastDifficulty: Difficulty | undefined =
      parsed.lastDifficulty === 'easy' ||
      parsed.lastDifficulty === 'medium' ||
      parsed.lastDifficulty === 'hard'
        ? parsed.lastDifficulty
        : undefined;
    const rawBest = parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {};
    const bestTimes: Partial<Record<Difficulty, number>> = {};
    for (const key of ['easy', 'medium', 'hard'] as const) {
      const val = rawBest[key];
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        bestTimes[key] = Math.floor(val);
      }
    }
    const language: LanguageCode = isLanguageCode(parsed.language) ? parsed.language : 'tr';
    if (shouldResetToLevelOne) {
      return {
        ...DEFAULT_STATS,
        muted: typeof parsed.muted === 'boolean' ? parsed.muted : false,
        musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : true,
        textureMode: parsed.textureMode === 'numbered' ? 'numbered' : 'classic',
        language,
      };
    }
    const solvedCount =
      typeof parsed.solvedCount === 'number' && parsed.solvedCount >= 0
        ? Math.floor(parsed.solvedCount)
        : 0;
    const rawLevel =
      typeof parsed.currentLevel === 'number' && Number.isFinite(parsed.currentLevel)
        ? Math.floor(parsed.currentLevel)
        : solvedCount + 1;
    const currentLevel = Math.max(1, Math.min(TOTAL_LEVELS, rawLevel));
    const totalChocolates =
      typeof parsed.totalChocolates === 'number' && Number.isFinite(parsed.totalChocolates) && parsed.totalChocolates >= 0
        ? Math.floor(parsed.totalChocolates)
        : 0;
    return {
      currentLevel,
      solvedCount,
      totalChocolates,
      streak: typeof parsed.streak === 'number' && parsed.streak >= 0 ? parsed.streak : 0,
      bestStreak: typeof parsed.bestStreak === 'number' && parsed.bestStreak >= 0 ? parsed.bestStreak : 0,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : false,
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : true,
      textureMode: parsed.textureMode === 'numbered' ? 'numbered' : 'classic',
      language,
      lastDifficulty,
      lastMediumTimed: typeof parsed.lastMediumTimed === 'boolean' ? parsed.lastMediumTimed : undefined,
      bestTimes,
    };
  } catch {
    return DEFAULT_STATS;
  }
}

export function saveStats(stats: StoredStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}
