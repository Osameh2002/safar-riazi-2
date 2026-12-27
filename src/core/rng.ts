/**
 * Deterministic PRNG (Mulberry32) and reproducible selection helpers.
 * Pure, DOM-free module for testable math exercise generation.
 */

export interface SeededRng {
  readonly seed: number;
  /** Returns a float uniformly distributed in [0, 1). */
  next(): number;
  /** Returns an integer uniformly distributed in [min, max] (inclusive). */
  nextInt(min: number, max: number): number;
  /** Returns true with the given probability (default 0.5). */
  nextBool(probability?: number): boolean;
  /** Deterministically picks one element from a non-empty array. */
  pick<T>(items: readonly T[]): T;
  /** Returns a new shuffled copy of the array (Fisher-Yates). */
  shuffle<T>(items: readonly T[]): T[];
  /** Returns `count` unique items picked deterministically without mutating input. */
  sample<T>(items: readonly T[], count: number): T[];
  /** Derives an independent deterministic child RNG from a salt. */
  fork(salt: number | string): SeededRng;
}

/**
 * FNV-1a 32-bit hash for converting string seeds into unsigned 32-bit integers.
 */
export function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

let sessionSeedCounter = 0;

/**
 * Generates a fresh, non-repeating unsigned 32-bit session seed for live infinite practice.
 * Combines high-resolution clock time, crypto entropy when available, a monotonic counter,
 * and the caller scope so rapid back-to-back sessions always diverge.
 */
export function createSessionSeed(scope: string): number {
  sessionSeedCounter = (sessionSeedCounter + 1) >>> 0;
  let entropy = 0;
  try {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      globalThis.crypto.getRandomValues(buf);
      entropy = buf[0] ?? 0;
    }
  } catch {
    // Fallback cleanly if crypto is unavailable.
  }
  const timeBits = Date.now() >>> 0;
  const scopeHash = hashSeed(scope);
  const mixed =
    Math.imul(timeBits ^ scopeHash ^ Math.imul(sessionSeedCounter, 0x9e3779b1), 0x85ebca6b) ^
    entropy;
  return (mixed ^ (mixed >>> 13)) >>> 0;
}

/**
 * Mulberry32 generator returning numbers in [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeSeed(seed: number | string): number {
  if (typeof seed === 'string') {
    return hashSeed(seed);
  }
  if (!Number.isFinite(seed)) {
    throw new RangeError('RNG seed must be a finite number or string.');
  }
  return Math.trunc(seed) >>> 0;
}

export function createRng(seed: number | string): SeededRng {
  const normalized = normalizeSeed(seed);
  const rawNext = mulberry32(normalized);

  const next = (): number => rawNext();

  const nextInt = (min: number, max: number): number => {
    if (!Number.isInteger(min) || !Number.isInteger(max)) {
      throw new RangeError('nextInt bounds must be integers.');
    }
    if (min > max) {
      throw new RangeError(`nextInt requires min (${min}) <= max (${max}).`);
    }
    if (min === max) {
      return min;
    }
    const span = max - min + 1;
    return min + Math.floor(rawNext() * span);
  };

  const nextBool = (probability = 0.5): boolean => {
    if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
      throw new RangeError('nextBool probability must be between 0 and 1.');
    }
    return rawNext() < probability;
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new RangeError('Cannot pick from an empty array.');
    }
    const index = Math.floor(rawNext() * items.length);
    const chosen = items[index];
    if (chosen === undefined) {
      throw new RangeError('Unexpected out-of-bounds index in pick.');
    }
    return chosen;
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rawNext() * (i + 1));
      const tmp = copy[i];
      const swap = copy[j];
      if (tmp !== undefined && swap !== undefined) {
        copy[i] = swap;
        copy[j] = tmp;
      }
    }
    return copy;
  };

  const sample = <T>(items: readonly T[], count: number): T[] => {
    if (!Number.isInteger(count) || count < 0 || count > items.length) {
      throw new RangeError(
        `sample count (${count}) must be an integer between 0 and ${items.length}.`,
      );
    }
    return shuffle(items).slice(0, count);
  };

  const fork = (salt: number | string): SeededRng => {
    const saltHash = typeof salt === 'string' ? hashSeed(salt) : (Math.trunc(salt) >>> 0);
    const mixed = (Math.imul(normalized ^ saltHash, 0x9e3779b1) ^ (rawNext() * 0xffffffff)) >>> 0;
    return createRng(mixed);
  };

  return {
    seed: normalized,
    next,
    nextInt,
    nextBool,
    pick,
    shuffle,
    sample,
    fork,
  };
}
