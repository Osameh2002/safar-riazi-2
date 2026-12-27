/**
 * Local progress persistence for the 8 islands, stars, stickers, and weakness analytics.
 * Uses an injectable StorageLike interface so all logic is 100% unit-testable in Node.
 */

import { ISLAND_IDS, type IslandId } from './islands.js';

export const DEFAULT_STORAGE_KEY = 'safar-riazi-2:progress:v1';
export const MAX_STARS_PER_ISLAND = 3;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface IslandProgress {
  readonly islandId: IslandId;
  readonly unlocked: boolean;
  readonly stars: number;
  readonly completedRounds: number;
  readonly lastPlayedAt: string | null;
}

export interface SkillStat {
  readonly skillId: string;
  readonly label: string;
  readonly islandId: IslandId;
  readonly attempts: number;
  readonly correct: number;
  readonly hintsUsed: number;
}

export interface WeakSkillReport extends SkillStat {
  readonly accuracy: number;
}

export interface ProgressState {
  readonly version: 1;
  readonly soundEnabled: boolean;
  readonly islands: Record<IslandId, IslandProgress>;
  readonly stations: Record<string, number>;
  readonly stickers: readonly string[];
  readonly skills: Record<string, SkillStat>;
}

export interface AttemptInput {
  readonly skillId: string;
  readonly label: string;
  readonly islandId: IslandId;
  readonly correct: boolean;
  readonly usedHint?: boolean;
}

export function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key: string, value: string): void {
      map.set(key, value);
    },
    removeItem(key: string): void {
      map.delete(key);
    },
  };
}

export function createDefaultProgressState(): ProgressState {
  const islands = {} as Record<IslandId, IslandProgress>;
  for (const id of ISLAND_IDS) {
    islands[id] = {
      islandId: id,
      unlocked: id === 1,
      stars: 0,
      completedRounds: 0,
      lastPlayedAt: null,
    };
  }
  return {
    version: 1,
    soundEnabled: true,
    islands,
    stations: {},
    stickers: [],
    skills: {},
  };
}

function clampStars(stars: number): number {
  if (!Number.isFinite(stars)) {
    return 0;
  }
  return Math.max(0, Math.min(MAX_STARS_PER_ISLAND, Math.trunc(stars)));
}

function isIslandId(value: unknown): value is IslandId {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 8;
}

function sanitizeState(raw: unknown): ProgressState {
  const base = createDefaultProgressState();
  if (!raw || typeof raw !== 'object') {
    return base;
  }

  const obj = raw as Record<string, unknown>;
  if (obj['version'] !== 1) {
    return base;
  }

  const soundEnabled = typeof obj['soundEnabled'] === 'boolean' ? obj['soundEnabled'] : true;

  const islands = { ...base.islands };
  const rawIslands = obj['islands'];
  if (rawIslands && typeof rawIslands === 'object') {
    const map = rawIslands as Record<string, unknown>;
    for (const id of ISLAND_IDS) {
      const entry = map[String(id)];
      if (entry && typeof entry === 'object') {
        const rec = entry as Record<string, unknown>;
        const completedRounds =
          typeof rec['completedRounds'] === 'number' && Number.isFinite(rec['completedRounds'])
            ? Math.max(0, Math.trunc(rec['completedRounds']))
            : 0;
        const lastPlayedAt = typeof rec['lastPlayedAt'] === 'string' ? rec['lastPlayedAt'] : null;
        islands[id] = {
          islandId: id,
          unlocked: id === 1 ? true : rec['unlocked'] === true,
          stars: clampStars(typeof rec['stars'] === 'number' ? rec['stars'] : 0),
          completedRounds,
          lastPlayedAt,
        };
      }
    }
  }

  const stickersSet = new Set<string>();
  const rawStickers = obj['stickers'];
  if (Array.isArray(rawStickers)) {
    for (const item of rawStickers) {
      if (typeof item === 'string' && item.trim().length > 0) {
        stickersSet.add(item.trim());
      }
    }
  }

  const skills: Record<string, SkillStat> = {};
  const rawSkills = obj['skills'];
  if (rawSkills && typeof rawSkills === 'object') {
    for (const [key, value] of Object.entries(rawSkills as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue;
      const rec = value as Record<string, unknown>;
      const islandId = rec['islandId'];
      if (!isIslandId(islandId)) continue;
      const label = typeof rec['label'] === 'string' && rec['label'].trim() ? rec['label'] : key;
      const attempts =
        typeof rec['attempts'] === 'number' && Number.isFinite(rec['attempts'])
          ? Math.max(0, Math.trunc(rec['attempts']))
          : 0;
      const correct =
        typeof rec['correct'] === 'number' && Number.isFinite(rec['correct'])
          ? Math.max(0, Math.min(attempts, Math.trunc(rec['correct'])))
          : 0;
      const hintsUsed =
        typeof rec['hintsUsed'] === 'number' && Number.isFinite(rec['hintsUsed'])
          ? Math.max(0, Math.trunc(rec['hintsUsed']))
          : 0;
      skills[key] = {
        skillId: key,
        label,
        islandId,
        attempts,
        correct,
        hintsUsed,
      };
    }
  }

  const stations: Record<string, number> = {};
  const rawStations = obj['stations'];
  if (rawStations && typeof rawStations === 'object') {
    for (const [key, value] of Object.entries(rawStations as Record<string, unknown>)) {
      if (/^[1-8]-[1-9]\d*$/.test(key) && typeof value === 'number') {
        stations[key] = clampStars(value);
      }
    }
  }

  return {
    version: 1,
    soundEnabled,
    islands,
    stations,
    stickers: Array.from(stickersSet),
    skills,
  };
}

function cloneState(state: ProgressState): ProgressState {
  const islands = {} as Record<IslandId, IslandProgress>;
  for (const id of ISLAND_IDS) {
    islands[id] = { ...state.islands[id] };
  }
  const skills: Record<string, SkillStat> = {};
  for (const [k, v] of Object.entries(state.skills)) {
    skills[k] = { ...v };
  }
  return {
    version: 1,
    soundEnabled: state.soundEnabled,
    islands,
    stations: { ...state.stations },
    stickers: state.stickers.slice(),
    skills,
  };
}

export interface ProgressStore {
  getState(): ProgressState;
  save(state: ProgressState): boolean;
  recordIslandResult(islandId: IslandId, stars: number, playedAt?: string): ProgressState;
  recordStationResult(
    islandId: IslandId,
    stationIndex: number,
    stars: number,
    totalStations?: number,
    playedAt?: string,
  ): ProgressState;
  getStationStars(islandId: IslandId, stationIndex: number): number;
  getIslandStationSummary(
    islandId: IslandId,
    totalStations: number,
  ): { completedCount: number; totalStars: number; maxStars: number; isIslandComplete: boolean };
  awardSticker(stickerId: string): ProgressState;
  recordAttempt(input: AttemptInput): ProgressState;
  getWeakSkills(limit?: number): WeakSkillReport[];
  getTotalStars(): number;
  setSoundEnabled(enabled: boolean): ProgressState;
  reset(): ProgressState;
}

function resolveDefaultStorage(): StorageLike {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Fallback to memory storage when localStorage is unavailable or blocked.
  }
  return createMemoryStorage();
}

export function createProgressStore(
  storage: StorageLike = resolveDefaultStorage(),
  storageKey: string = DEFAULT_STORAGE_KEY,
): ProgressStore {
  const load = (): ProgressState => {
    try {
      const raw = storage.getItem(storageKey);
      if (!raw) {
        return createDefaultProgressState();
      }
      return sanitizeState(JSON.parse(raw));
    } catch {
      return createDefaultProgressState();
    }
  };

  let state: ProgressState = load();

  const persist = (nextState: ProgressState): boolean => {
    state = nextState;
    try {
      storage.setItem(storageKey, JSON.stringify(nextState));
      return true;
    } catch {
      return false;
    }
  };

  const getState = (): ProgressState => cloneState(state);

  const save = (nextState: ProgressState): boolean => persist(sanitizeState(nextState));

  const recordIslandResult = (
    islandId: IslandId,
    stars: number,
    playedAt: string = new Date().toISOString(),
  ): ProgressState => {
    const safeStars = clampStars(stars);
    const current = state.islands[islandId];
    const nextIslands = { ...state.islands };

    nextIslands[islandId] = {
      islandId,
      unlocked: true,
      stars: Math.max(current.stars, safeStars),
      completedRounds: current.completedRounds + 1,
      lastPlayedAt: playedAt,
    };

    if (safeStars >= 1 && islandId < 8) {
      const nextId = (islandId + 1) as IslandId;
      const nextIsland = nextIslands[nextId];
      nextIslands[nextId] = {
        ...nextIsland,
        unlocked: true,
      };
    }

    persist({
      ...state,
      islands: nextIslands,
    });
    return cloneState(state);
  };

  const getStationStars = (islandId: IslandId, stationIndex: number): number => {
    const key = `${islandId}-${Math.trunc(stationIndex)}`;
    return state.stations[key] ?? 0;
  };

  const getIslandStationSummary = (
    islandId: IslandId,
    totalStations: number,
  ): { completedCount: number; totalStars: number; maxStars: number; isIslandComplete: boolean } => {
    const safeTotal = Math.max(1, Math.trunc(totalStations));
    let completedCount = 0;
    let totalStars = 0;
    for (let i = 1; i <= safeTotal; i++) {
      const s = state.stations[`${islandId}-${i}`] ?? 0;
      if (s > 0) completedCount++;
      totalStars += s;
    }
    return {
      completedCount,
      totalStars,
      maxStars: safeTotal * MAX_STARS_PER_ISLAND,
      isIslandComplete: completedCount >= safeTotal,
    };
  };

  const recordStationResult = (
    islandId: IslandId,
    stationIndex: number,
    stars: number,
    totalStations = 5,
    playedAt: string = new Date().toISOString(),
  ): ProgressState => {
    const safeIndex = Math.max(1, Math.trunc(stationIndex));
    const safeTotal = Math.max(1, Math.trunc(totalStations));
    const safeStars = clampStars(stars);
    const key = `${islandId}-${safeIndex}`;

    const nextStations: Record<string, number> = {
      ...state.stations,
      [key]: Math.max(state.stations[key] ?? 0, safeStars),
    };

    let completedCount = 0;
    let sumStars = 0;
    for (let i = 1; i <= safeTotal; i++) {
      const s = nextStations[`${islandId}-${i}`] ?? 0;
      if (s > 0) completedCount++;
      sumStars += s;
    }

    const avgStars =
      completedCount === 0
        ? 0
        : Math.max(1, Math.min(MAX_STARS_PER_ISLAND, Math.round(sumStars / safeTotal)));

    const current = state.islands[islandId];
    const nextIslands = { ...state.islands };
    nextIslands[islandId] = {
      islandId,
      unlocked: true,
      stars: Math.max(current.stars, avgStars),
      completedRounds: current.completedRounds + 1,
      lastPlayedAt: playedAt,
    };

    // Automatically unlock the next island once all stations of this island are completed.
    if (completedCount >= safeTotal && islandId < 8) {
      const nextId = (islandId + 1) as IslandId;
      nextIslands[nextId] = {
        ...nextIslands[nextId],
        unlocked: true,
      };
    }

    persist({
      ...state,
      islands: nextIslands,
      stations: nextStations,
    });
    return cloneState(state);
  };

  const awardSticker = (stickerId: string): ProgressState => {
    const trimmed = stickerId.trim();
    if (!trimmed || state.stickers.includes(trimmed)) {
      return cloneState(state);
    }
    persist({
      ...state,
      stickers: [...state.stickers, trimmed],
    });
    return cloneState(state);
  };

  const recordAttempt = (input: AttemptInput): ProgressState => {
    const key = input.skillId.trim();
    if (!key) {
      throw new RangeError('skillId must be a non-empty string.');
    }
    const prev = state.skills[key];
    const nextStat: SkillStat = {
      skillId: key,
      label: input.label,
      islandId: input.islandId,
      attempts: (prev?.attempts ?? 0) + 1,
      correct: (prev?.correct ?? 0) + (input.correct ? 1 : 0),
      hintsUsed: (prev?.hintsUsed ?? 0) + (input.usedHint ? 1 : 0),
    };
    persist({
      ...state,
      skills: {
        ...state.skills,
        [key]: nextStat,
      },
    });
    return cloneState(state);
  };

  const getWeakSkills = (limit = 5): WeakSkillReport[] => {
    const reports: WeakSkillReport[] = [];
    for (const stat of Object.values(state.skills)) {
      if (stat.attempts === 0) continue;
      reports.push({
        ...stat,
        accuracy: stat.correct / stat.attempts,
      });
    }
    reports.sort((a, b) => {
      if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
      if (b.hintsUsed !== a.hintsUsed) return b.hintsUsed - a.hintsUsed;
      return b.attempts - a.attempts;
    });
    return reports.slice(0, Math.max(0, limit));
  };

  const getTotalStars = (): number => {
    let total = 0;
    for (const id of ISLAND_IDS) {
      total += state.islands[id].stars;
    }
    return total;
  };

  const setSoundEnabled = (enabled: boolean): ProgressState => {
    persist({
      ...state,
      soundEnabled: enabled,
    });
    return cloneState(state);
  };

  const reset = (): ProgressState => {
    const fresh = createDefaultProgressState();
    try {
      storage.removeItem(storageKey);
    } catch {
      // Ignore storage removal errors.
    }
    persist(fresh);
    return cloneState(state);
  };

  return {
    getState,
    save,
    recordIslandResult,
    recordStationResult,
    getStationStars,
    getIslandStationSummary,
    awardSticker,
    recordAttempt,
    getWeakSkills,
    getTotalStars,
    setSoundEnabled,
    reset,
  };
}
