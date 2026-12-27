/**
 * Pure, DOM-free deterministic game logic for Island 2 ("جمع و تفریق اعداد دو رقمی").
 * Covers all 5 stations, seeded Mulberry32 generation, rounding to nearest ten,
 * doubles & make-ten decomposition, 1..99 number chart navigation, tens-first two-digit
 * column addition/subtraction (with carry, borrow, and estimation), systematic pattern
 * enumeration, and Level 2 5-minute clock challenges.
 */

import { createRng } from '../../core/rng.js';
import { toPersianDigits } from '../../core/persian.js';
import { formatClockLabel, formatDigitalTimePersian } from '../../engine/clock-widget.js';

export type Island2StationId = 1 | 2 | 3 | 4 | 5;

export interface Island2StationMeta {
  readonly id: Island2StationId;
  readonly title: string;
  readonly subtitle: string;
  readonly skillId: string;
  readonly skillLabel: string;
  readonly totalLevels: number;
  readonly color: string;
  readonly surface: string;
}

export const ISLAND2_STATIONS: readonly Island2StationMeta[] = [
  {
    id: 1,
    title: 'پرش ده‌تایی و تقریب روی محور',
    subtitle: 'جمع و تفریق ده‌تایی‌ها با پرش قورباغه و تقریب اعداد دو رقمی',
    skillId: 'island2-tens-rounding',
    skillLabel: 'جمع و تفریق ده‌تایی‌ها و تقریب',
    totalLevels: 5,
    color: '#0288d1',
    surface: '#edf8ff',
  },
  {
    id: 2,
    title: 'آزمایشگاه دوقلوها و ۱۰‌سازی',
    subtitle: 'جمع‌های دوقلو و ساختن بستهٔ ۱۰تایی با جابه‌جایی مهره‌ها',
    skillId: 'island2-doubles-maketen',
    skillLabel: 'جمع دوقلوها و راهبرد ۱۰‌سازی',
    totalLevels: 6,
    color: '#f59e0b',
    surface: '#fffbeb',
  },
  {
    id: 3,
    title: 'قطار جدول ۱ تا ۹۹',
    subtitle: 'حرکت هوشمند روی جدول اعداد: سطرها برای ده‌تایی و ستون‌ها برای یکی',
    skillId: 'island2-grid-train',
    skillLabel: 'جمع و تفریق روی جدول ۱ تا ۹۹',
    totalLevels: 5,
    color: '#10b981',
    surface: '#ecfdf5',
  },
  {
    id: 4,
    title: 'کارگاه جمع و تفریق ستونی',
    subtitle: 'روش دو مرحله‌ای: اول ده‌تایی‌ها و بعد یکی‌ها (با انتقال، باز کردن و تقریب)',
    skillId: 'island2-column-ops',
    skillLabel: 'جمع و تفریق ستونی دو رقمی',
    totalLevels: 6,
    color: '#ef4444',
    surface: '#fff1f2',
  },
  {
    id: 5,
    title: 'کارآگاه الگوسازی منظم و ساعت',
    subtitle: 'پیدا کردن منظم همهٔ حالت‌ها بدون جا افتادن + ساعت‌های ۵تا۵تا',
    skillId: 'island2-pattern-clock2',
    skillLabel: 'الگوسازی منظم و ساعت دقیقه‌ای',
    totalLevels: 5,
    color: '#8b5cf6',
    surface: '#f5f3ff',
  },
] as const;

export function getIsland2StationMeta(id: Island2StationId): Island2StationMeta {
  const found = ISLAND2_STATIONS[id - 1];
  if (!found) {
    throw new RangeError(`Unknown Island 2 station id: ${id}`);
  }
  return found;
}

export type I2AttemptOutcome = 'correct' | 'gentle-retry' | 'guided-hint';

export function evaluateI2Attempt(
  mistakesOnLevel: number,
  isCorrect: boolean,
): { readonly outcome: I2AttemptOutcome; readonly nextMistakes: number } {
  if (isCorrect) return { outcome: 'correct', nextMistakes: mistakesOnLevel };
  const nextMistakes = Math.max(0, Math.trunc(mistakesOnLevel)) + 1;
  return { outcome: nextMistakes === 1 ? 'gentle-retry' : 'guided-hint', nextMistakes };
}

export function computeI2StationStars(totalLevels: number, totalMistakes: number): 1 | 2 | 3 {
  const m = Math.max(0, Math.trunc(totalMistakes));
  if (m <= 1) return 3;
  if (m <= Math.max(3, Math.ceil(totalLevels * 0.8))) return 2;
  return 1;
}

/* ============================================================================
 * Station 1 — پرش ده‌تایی و تقریب روی محور (5 Levels)
 * ========================================================================== */

/**
 * Rounds an integer in 0..99 to the nearest ten using the Iranian 2nd-grade midpoint rule:
 * ones digit 0..4 rounds down, ones digit 5..9 rounds up (e.g. 23 -> 20, 25 -> 30, 95 -> 100).
 */
export function roundToNearestTen(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 99) {
    throw new RangeError(`roundToNearestTen supports integers 0..99; received ${n}.`);
  }
  const lower = Math.floor(n / 10) * 10;
  const ones = n % 10;
  return ones >= 5 ? lower + 10 : lower;
}

export function getSurroundingTens(n: number): { readonly lower: number; readonly upper: number } {
  if (!Number.isInteger(n) || n < 0 || n > 99) {
    throw new RangeError(`getSurroundingTens supports integers 0..99; received ${n}.`);
  }
  const lower = Math.floor(n / 10) * 10;
  return { lower, upper: lower + 10 };
}

export type I2Station1Mode = 'tens-add' | 'tens-sub' | 'round-nearest';

export interface I2Station1Level {
  readonly levelNumber: number;
  readonly mode: I2Station1Mode;
  readonly start: number;
  readonly delta: number; // +tens or -tens for frog hops; 0 for rounding
  readonly target: number;
  readonly lowerTen?: number;
  readonly upperTen?: number;
  readonly isMidpoint?: boolean;
}

export function generateI2Station1Levels(seed: number | string = 'i2-s1'): I2Station1Level[] {
  const rng = createRng(seed);

  const a1 = rng.pick([20, 30, 40]);
  const d1 = rng.pick([20, 30]);

  const a2 = rng.pick([60, 70, 80]);
  const d2 = rng.pick([20, 30, 40]);

  // Non-midpoint rounding (ones in 1,2,3,4,6,7,8,9)
  const r3Ten = rng.pick([20, 30, 40, 50, 60, 70]);
  const r3Ones = rng.pick([2, 3, 4, 6, 7, 8]);
  const r3Num = r3Ten + r3Ones;

  // Exact midpoint rule (25 -> 30, 45 -> 50, 65 -> 70)
  const r4Num = rng.pick([25, 35, 45, 65, 75]);

  // Larger tens mix
  const isAdd5 = rng.nextBool(0.5);
  const a5 = isAdd5 ? rng.pick([40, 50]) : rng.pick([80, 90]);
  const d5 = isAdd5 ? rng.pick([30, 40]) : rng.pick([40, 50]);

  return [
    {
      levelNumber: 1,
      mode: 'tens-add',
      start: a1,
      delta: d1,
      target: a1 + d1,
    },
    {
      levelNumber: 2,
      mode: 'tens-sub',
      start: a2,
      delta: -d2,
      target: a2 - d2,
    },
    {
      levelNumber: 3,
      mode: 'round-nearest',
      start: r3Num,
      delta: 0,
      target: roundToNearestTen(r3Num),
      lowerTen: r3Ten,
      upperTen: r3Ten + 10,
      isMidpoint: false,
    },
    {
      levelNumber: 4,
      mode: 'round-nearest',
      start: r4Num,
      delta: 0,
      target: roundToNearestTen(r4Num),
      lowerTen: Math.floor(r4Num / 10) * 10,
      upperTen: Math.floor(r4Num / 10) * 10 + 10,
      isMidpoint: true,
    },
    {
      levelNumber: 5,
      mode: isAdd5 ? 'tens-add' : 'tens-sub',
      start: a5,
      delta: isAdd5 ? d5 : -d5,
      target: isAdd5 ? a5 + d5 : a5 - d5,
    },
  ];
}

export function getI2Station1Hint(level: I2Station1Level): string {
  if (level.mode === 'round-nearest') {
    if (level.isMidpoint) {
      return `عدد ${toPersianDigits(level.start)} دقیقاً وسط ${toPersianDigits(level.lowerTen ?? 20)} و ${toPersianDigits(level.upperTen ?? 30)} است؛ در ریاضی رقم ۵ همیشه به ده‌تایی بزرگ‌تر یعنی ${toPersianDigits(level.target)} نزدیک می‌شود!`;
    }
    return `به فاصلهٔ ${toPersianDigits(level.start)} روی محور نگاه کن: به ${toPersianDigits(level.target)} خیلی نزدیک‌تر است!`;
  }
  const hops = Math.abs(level.delta) / 10;
  return level.delta > 0
    ? `از ${toPersianDigits(level.start)}، ${toPersianDigits(hops)} پرش ده‌تایی به جلو بزن تا برسی به ${toPersianDigits(level.target)}.`
    : `از ${toPersianDigits(level.start)}، ${toPersianDigits(hops)} پرش ده‌تایی به عقب برگرد تا برسی به ${toPersianDigits(level.target)}.`;
}

/* ============================================================================
 * Station 2 — آزمایشگاه دوقلوها و ۱۰‌سازی (6 Levels)
 * ========================================================================== */

export interface MakeTenPlan {
  readonly a: number;
  readonly b: number;
  readonly needToTen: number;
  readonly remainder: number;
  readonly sum: number;
}

/**
 * Decomposes `a + b` (where 5 <= a <= 9 and a + b > 10) into `10 + remainder` by moving `10 - a` from `b`.
 */
export function makeTenDecomposition(a: number, b: number): MakeTenPlan {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || a > 9 || b < 1 || b > 9) {
    throw new RangeError(`makeTenDecomposition expects single digits 1..9; received (${a}, ${b}).`);
  }
  if (a + b <= 10) {
    throw new RangeError(`makeTenDecomposition expects a + b > 10; received ${a} + ${b}.`);
  }
  const needToTen = 10 - a;
  const remainder = b - needToTen;
  return { a, b, needToTen, remainder, sum: 10 + remainder };
}

export type I2Station2Mode = 'doubles' | 'make-ten';

export interface I2Station2Level {
  readonly levelNumber: number;
  readonly mode: I2Station2Mode;
  readonly a: number;
  readonly b: number;
  readonly sum: number;
  readonly needToTen: number;
  readonly remainder: number;
  readonly choices: readonly number[];
}

export function generateI2Station2Levels(seed: number | string = 'i2-s2'): I2Station2Level[] {
  const rng = createRng(seed);

  const makeChoices = (sum: number): number[] => {
    const set = new Set<number>([sum]);
    for (const d of rng.shuffle([-2, -1, 1, 2, 3, -3])) {
      if (set.size >= 4) break;
      const cand = sum + d;
      if (cand >= 8 && cand <= 20) set.add(cand);
    }
    return rng.shuffle(Array.from(set));
  };

  const doubleBases = rng.sample([6, 7, 8, 9], 2);
  const makeTenPairs: Array<[number, number]> = rng.sample(
    [
      [9, 4],
      [9, 5],
      [8, 5],
      [8, 6],
      [7, 5],
      [7, 6],
      [8, 7],
      [9, 6],
    ],
    4,
  );
  // Guarantee classic 7 + 6 appears in the 4 make-ten challenges if not already picked
  if (!makeTenPairs.some(([x, y]) => x === 7 && y === 6)) {
    makeTenPairs[1] = [7, 6];
  }

  const levels: I2Station2Level[] = [];

  doubleBases.forEach((n, idx) => {
    const plan = makeTenDecomposition(n, n);
    levels.push({
      levelNumber: idx + 1,
      mode: 'doubles',
      a: n,
      b: n,
      sum: plan.sum,
      needToTen: plan.needToTen,
      remainder: plan.remainder,
      choices: makeChoices(plan.sum),
    });
  });

  makeTenPairs.forEach(([a, b], idx) => {
    const plan = makeTenDecomposition(a, b);
    levels.push({
      levelNumber: idx + 3,
      mode: 'make-ten',
      a,
      b,
      sum: plan.sum,
      needToTen: plan.needToTen,
      remainder: plan.remainder,
      choices: makeChoices(plan.sum),
    });
  });

  return levels;
}

export function getI2Station2Hint(level: I2Station2Level): string {
  if (level.mode === 'doubles') {
    return `جمع دوقلو: دو دستهٔ ${toPersianDigits(level.a)}تایی کنار هم می‌شوند ${toPersianDigits(level.sum)} (می‌توانی ${toPersianDigits(level.needToTen)} تا به دستهٔ اول بدهی تا ۱۰ شود و ${toPersianDigits(level.remainder)} تا بماند).`;
  }
  return `از سبد دوم ${toPersianDigits(level.needToTen)} مهره بردار و به ${toPersianDigits(level.a)} بده تا ۱۰ کامل شود؛ بعد ۱۰ را با ${toPersianDigits(level.remainder)} مهرهٔ باقی‌مانده جمع کن تا بشود ${toPersianDigits(level.sum)}!`;
}

/* ============================================================================
 * Station 3 — قطار جدول ۱ تا ۹۹ (5 Levels)
 * ========================================================================== */

export interface GridTrainPath {
  readonly start: number;
  readonly delta: number;
  readonly tensSteps: number; // positive = down rows (+10), negative = up rows (-10)
  readonly onesSteps: number; // positive = forward (+1), negative = backward (-1)
  readonly intermediate: number;
  readonly target: number;
  readonly path: readonly number[];
}

/**
 * Computes the exact two-phase path on a 1..99 chart:
 * first move vertically by tens (+10/-10), then horizontally by ones (+1/-1).
 */
export function computeGridPath(start: number, delta: number): GridTrainPath {
  if (!Number.isInteger(start) || !Number.isInteger(delta)) {
    throw new RangeError('computeGridPath requires integer start and delta.');
  }
  const target = start + delta;
  if (start < 1 || start > 99 || target < 1 || target > 99) {
    throw new RangeError(`Grid path must stay within 1..99 (${start} -> ${target}).`);
  }

  const sign = delta >= 0 ? 1 : -1;
  const absDelta = Math.abs(delta);
  const tensSteps = sign * Math.floor(absDelta / 10);
  const onesSteps = sign * (absDelta % 10);

  const path: number[] = [start];
  let cur = start;

  for (let i = 0; i < Math.abs(tensSteps); i++) {
    cur += sign * 10;
    path.push(cur);
  }
  const intermediate = cur;

  for (let i = 0; i < Math.abs(onesSteps); i++) {
    cur += sign;
    path.push(cur);
  }

  return {
    start,
    delta,
    tensSteps,
    onesSteps,
    intermediate,
    target,
    path,
  };
}

export interface I2Station3Level {
  readonly levelNumber: number;
  readonly op: '+' | '-';
  readonly a: number;
  readonly b: number;
  readonly plan: GridTrainPath;
}

export function generateI2Station3Levels(seed: number | string = 'i2-s3'): I2Station3Level[] {
  const rng = createRng(seed);

  // Level 1: simple 2-digit add (no ones carry)
  const a1 = rng.pick([21, 24, 32]);
  const b1 = rng.pick([23, 32, 34]);

  // Level 2: simple 2-digit add
  const a2 = rng.pick([13, 15, 22]);
  const b2 = rng.pick([43, 45, 54]);

  // Level 3: simple 2-digit sub (no borrow)
  const a3 = rng.pick([68, 76, 87]);
  const b3 = rng.pick([24, 25, 32]);

  // Level 4: 2-digit add crossing row boundary (ones carry)
  const a4 = rng.pick([27, 28, 36]);
  const b4 = rng.pick([25, 35, 27]);

  // Level 5: 2-digit sub crossing row boundary backward (ones borrow)
  const a5 = rng.pick([72, 63, 84]);
  const b5 = rng.pick([26, 27, 38]);

  const raw: Array<['+' | '-', number, number]> = [
    ['+', a1, b1],
    ['+', a2, b2],
    ['-', a3, b3],
    ['+', a4, b4],
    ['-', a5, b5],
  ];

  return raw.map(([op, a, b], idx) => ({
    levelNumber: idx + 1,
    op,
    a,
    b,
    plan: computeGridPath(a, op === '+' ? b : -b),
  }));
}

export function getI2Station3Hint(level: I2Station3Level): string {
  const tensAbs = Math.abs(level.plan.tensSteps);
  const onesAbs = Math.abs(level.plan.onesSteps);
  if (level.op === '+') {
    return `از خانهٔ ${toPersianDigits(level.a)}، ابتدا ${toPersianDigits(tensAbs)} ردیف پایین برو (به ${toPersianDigits(level.plan.intermediate)}) و بعد ${toPersianDigits(onesAbs)} خانه جلو برو تا برسی به ${toPersianDigits(level.plan.target)}!`;
  }
  return `از خانهٔ ${toPersianDigits(level.a)}، ابتدا ${toPersianDigits(tensAbs)} ردیف بالا برگرد (به ${toPersianDigits(level.plan.intermediate)}) و بعد ${toPersianDigits(onesAbs)} خانه عقب برگرد تا برسی به ${toPersianDigits(level.plan.target)}!`;
}

/* ============================================================================
 * Station 4 — کارگاه جمع و تفریق ستونی (Tens-First, Carry, Borrow, Estimate — 6 Levels)
 * ========================================================================== */

export interface TwoDigitColumnSolution {
  readonly a: number;
  readonly b: number;
  readonly op: '+' | '-';
  readonly tensA: number;
  readonly onesA: number;
  readonly tensB: number;
  readonly onesB: number;
  /** Result after combining tens first (Iranian 2nd-grade method). */
  readonly afterTensValue: number;
  readonly hasCarry: boolean;
  readonly hasBorrow: boolean;
  readonly result: number;
  readonly estimatedA: number;
  readonly estimatedB: number;
  readonly estimatedResult: number;
}

/**
 * Solves two-digit column addition/subtraction strictly following Iranian 2nd-grade
 * tens-first pedagogy (first tens, then ones — with carry or ten-opening borrow).
 */
export function solveTwoDigitColumn(a: number, b: number, op: '+' | '-'): TwoDigitColumnSolution {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 10 || a > 99 || b < 10 || b > 99) {
    throw new RangeError(`solveTwoDigitColumn expects two-digit integers 10..99; received (${a}, ${b}).`);
  }
  if (op === '-' && a < b) {
    throw new RangeError(`Subtraction requires a >= b; received ${a} - ${b}.`);
  }
  if (op === '+' && a + b > 99) {
    throw new RangeError(`Island 2 addition stays under 100; received ${a} + ${b}.`);
  }

  const tensA = Math.floor(a / 10);
  const onesA = a % 10;
  const tensB = Math.floor(b / 10);
  const onesB = b % 10;

  const afterTensValue = op === '+' ? (tensA + tensB) * 10 : (tensA - tensB) * 10 + onesA;
  const hasCarry = op === '+' && onesA + onesB >= 10;
  const hasBorrow = op === '-' && onesA < onesB;
  const result = op === '+' ? a + b : a - b;

  const estimatedA = roundToNearestTen(a);
  const estimatedB = roundToNearestTen(b);
  const estimatedResult = op === '+' ? estimatedA + estimatedB : estimatedA - estimatedB;

  return {
    a,
    b,
    op,
    tensA,
    onesA,
    tensB,
    onesB,
    afterTensValue,
    hasCarry,
    hasBorrow,
    result,
    estimatedA,
    estimatedB,
    estimatedResult,
  };
}

export type I2Station4Mode = 'column-add' | 'column-sub' | 'estimate';

export interface I2Station4Level {
  readonly levelNumber: number;
  readonly mode: I2Station4Mode;
  readonly solution: TwoDigitColumnSolution;
  readonly choices: readonly number[];
}

export function generateI2Station4Levels(seed: number | string = 'i2-s4'): I2Station4Level[] {
  const rng = createRng(seed);

  const makeChoices = (answer: number, stepBias = 10): number[] => {
    const set = new Set<number>([answer]);
    const deltas = [stepBias, -stepBias, 1, -1, 2, -2, 10, -10];
    for (const d of rng.shuffle(deltas)) {
      if (set.size >= 4) break;
      const cand = answer + d;
      if (cand >= 5 && cand <= 100) set.add(cand);
    }
    return rng.shuffle(Array.from(set));
  };

  // L1: Simple column add (guaranteed no carry: ones sum <= 8) e.g. 34 + 23
  const l1 = solveTwoDigitColumn(rng.pick([34, 42, 25]), rng.pick([23, 32, 31]), '+');
  // L2: Simple column sub (no borrow) e.g. 47 - 22
  const l2 = solveTwoDigitColumn(rng.pick([47, 58, 69]), rng.pick([22, 24, 35]), '-');
  // L3: Column add with carry e.g. 24 + 37
  const l3 = solveTwoDigitColumn(rng.pick([24, 27, 36]), rng.pick([37, 28, 29]), '+');
  // L4: Column sub with ten-opening borrow e.g. 35 - 17
  const l4 = solveTwoDigitColumn(rng.pick([35, 43, 52]), rng.pick([17, 18, 26]), '-');
  // L5: Column add with carry (larger)
  const l5 = solveTwoDigitColumn(rng.pick([48, 39, 46]), rng.pick([36, 27, 38]), '+');
  // L6: Approximate estimation by rounding each number to nearest ten
  const estOp: '+' | '-' = rng.nextBool(0.6) ? '+' : '-';
  const l6 =
    estOp === '+'
      ? solveTwoDigitColumn(rng.pick([28, 39, 18]), rng.pick([31, 42, 48]), '+')
      : solveTwoDigitColumn(rng.pick([78, 69, 82]), rng.pick([29, 31, 38]), '-');

  return [
    { levelNumber: 1, mode: 'column-add', solution: l1, choices: makeChoices(l1.result, 10) },
    { levelNumber: 2, mode: 'column-sub', solution: l2, choices: makeChoices(l2.result, 10) },
    { levelNumber: 3, mode: 'column-add', solution: l3, choices: makeChoices(l3.result, 10) },
    { levelNumber: 4, mode: 'column-sub', solution: l4, choices: makeChoices(l4.result, 10) },
    { levelNumber: 5, mode: 'column-add', solution: l5, choices: makeChoices(l5.result, 10) },
    {
      levelNumber: 6,
      mode: 'estimate',
      solution: l6,
      choices: makeChoices(l6.estimatedResult, 10),
    },
  ];
}

export function getI2Station4Hint(level: I2Station4Level): string {
  const s = level.solution;
  if (level.mode === 'estimate') {
    const opWord = s.op === '+' ? 'به اضافهٔ' : 'منهای';
    return `اول هر عدد را به نزدیک‌ترین ده‌تایی تقریب بزن: ${toPersianDigits(s.a)} ≈ ${toPersianDigits(s.estimatedA)} و ${toPersianDigits(s.b)} ≈ ${toPersianDigits(s.estimatedB)}. پس حاصل تقریبی یعنی ${toPersianDigits(s.estimatedA)} ${opWord} ${toPersianDigits(s.estimatedB)} می‌شود ${toPersianDigits(s.estimatedResult)}.`;
  }
  if (s.op === '+') {
    return s.hasCarry
      ? `اول ده‌تایی‌ها: ${toPersianDigits(s.tensA * 10)} + ${toPersianDigits(s.tensB * 10)} = ${toPersianDigits(s.afterTensValue)}. بعد یکی‌ها: ${toPersianDigits(s.onesA)} + ${toPersianDigits(s.onesB)} = ${toPersianDigits(s.onesA + s.onesB)} (یک ده‌تایی جدید ساخته می‌شود!) -> پاسخ ${toPersianDigits(s.result)}.`
      : `اول ده‌تایی‌ها (${toPersianDigits(s.afterTensValue)}) و بعد یکی‌ها (${toPersianDigits(s.onesA + s.onesB)}) را جمع کن تا بشود ${toPersianDigits(s.result)}.`;
  }
  return s.hasBorrow
    ? `اول ده‌تایی را کم کن (می‌ماند ${toPersianDigits(s.afterTensValue)}). حالا چون ${toPersianDigits(s.onesA)} از ${toPersianDigits(s.onesB)} کمتر است، یک دستهٔ ده‌تایی را به ۱۰ یکی باز کن و بعد ${toPersianDigits(s.onesB)} یکی بردار -> پاسخ ${toPersianDigits(s.result)}!`
    : `اول ده‌تایی‌ها را کم کن و بعد از ${toPersianDigits(s.onesA)} یکی، ${toPersianDigits(s.onesB)} تا بردار تا بماند ${toPersianDigits(s.result)}.`;
}

/* ============================================================================
 * Station 5 — کارآگاه الگوسازی منظم و ساعت سطح ۲ (5 Levels)
 * ========================================================================== */

export interface ColorOption {
  readonly id: string;
  readonly label: string;
  readonly hex: string;
}

export const PATTERN_COLORS: Record<string, ColorOption> = {
  red: { id: 'red', label: 'قرمز', hex: '#ef4444' },
  blue: { id: 'blue', label: 'آبی', hex: '#0ea5e9' },
  green: { id: 'green', label: 'سبز', hex: '#10b981' },
  yellow: { id: 'yellow', label: 'زرد', hex: '#f59e0b' },
  purple: { id: 'purple', label: 'بنفش', hex: '#8b5cf6' },
};

export interface ColorCombo {
  readonly key: string;
  readonly triangleColor: ColorOption;
  readonly squareColor: ColorOption;
}

/**
 * Generates the systematic ordered Cartesian product of triangle × square colors.
 */
export function generateColorPairs(
  triangleColors: readonly ColorOption[],
  squareColors: readonly ColorOption[],
): ColorCombo[] {
  const out: ColorCombo[] = [];
  for (const t of triangleColors) {
    for (const s of squareColors) {
      out.push({ key: `${t.id}-${s.id}`, triangleColor: t, squareColor: s });
    }
  }
  return out;
}

export interface AdditionPair {
  readonly key: string;
  readonly first: number;
  readonly second: number;
}

/**
 * Generates all systematic ordered positive addition pairs (a, b) with a + b === targetSum.
 */
export function generateOrderedAdditionPairs(targetSum: number): AdditionPair[] {
  if (!Number.isInteger(targetSum) || targetSum < 2 || targetSum > 18) {
    throw new RangeError(`targetSum must be an integer in 2..18; received ${targetSum}.`);
  }
  const out: AdditionPair[] = [];
  for (let a = 1; a < targetSum; a++) {
    const b = targetSum - a;
    out.push({ key: `${a}+${b}`, first: a, second: b });
  }
  return out;
}

export type I2Station5Mode =
  | 'pattern-colors'
  | 'pattern-sums'
  | 'clock-read-5min'
  | 'clock-set-5min';

export interface I2Station5Level {
  readonly levelNumber: number;
  readonly mode: I2Station5Mode;
  readonly promptText: string;
  readonly triangleColors?: readonly ColorOption[];
  readonly squareColors?: readonly ColorOption[];
  readonly expectedCombos?: readonly ColorCombo[];
  readonly targetSum?: number;
  readonly expectedPairs?: readonly AdditionPair[];
  readonly targetHour?: number;
  readonly targetMinute?: number;
  readonly initialHour?: number;
  readonly initialMinute?: number;
  readonly clockChoices?: readonly { readonly hour: number; readonly minute: number }[];
}

export function generateI2Station5Levels(seed: number | string = 'i2-s5'): I2Station5Level[] {
  const rng = createRng(seed);

  const tri2 = [PATTERN_COLORS['red']!, PATTERN_COLORS['blue']!];
  const sq2 = [PATTERN_COLORS['yellow']!, PATTERN_COLORS['green']!];
  const sq3 = [PATTERN_COLORS['yellow']!, PATTERN_COLORS['green']!, PATTERN_COLORS['purple']!];

  const sumTarget = rng.pick([6, 7]);

  // Level 4: Read 5-minute clock (e.g. 4:15, 7:20, 3:25, 8:40)
  const readHour = rng.pick([3, 4, 7, 8, 10]);
  const readMinute = rng.pick([15, 20, 25, 35, 40]);

  const clockChoices: Array<{ hour: number; minute: number }> = [
    { hour: readHour, minute: readMinute },
  ];
  const altOffsets = rng.shuffle([
    { dh: 0, dm: 5 },
    { dh: 0, dm: -5 },
    { dh: 1, dm: 0 },
    { dh: 0, dm: 15 },
    { dh: -1, dm: 10 },
  ]);
  for (const off of altOffsets) {
    if (clockChoices.length >= 4) break;
    const h = (((readHour - 1 + off.dh) % 12) + 12) % 12 + 1;
    const m = (((readMinute + off.dm) % 60) + 60) % 60;
    if (m === 0) continue;
    if (!clockChoices.some((c) => c.hour === h && c.minute === m)) {
      clockChoices.push({ hour: h, minute: m });
    }
  }

  // Level 5: Set 5-minute clock (e.g. 7:20 or 4:15)
  const setHour = rng.pick([4, 5, 7, 9].filter((h) => h !== readHour));
  const setMinute = rng.pick([15, 20, 25, 35].filter((m) => m !== readMinute));

  return [
    {
      levelNumber: 1,
      mode: 'pattern-colors',
      promptText:
        'برای مثلث ۲ رنگ و برای مربع ۲ رنگ داریم. با الگوسازی منظم همهٔ ۴ حالت رنگ‌آمیزی مختلف را بساز!',
      triangleColors: tri2,
      squareColors: sq2,
      expectedCombos: generateColorPairs(tri2, sq2),
    },
    {
      levelNumber: 2,
      mode: 'pattern-colors',
      promptText:
        'حالا مثلث ۲ رنگ و مربع ۳ رنگ دارد! منظم جلو برو تا همهٔ ۶ حالت رنگ‌آمیزی را بدون جا انداختن بسازی.',
      triangleColors: tri2,
      squareColors: sq3,
      expectedCombos: generateColorPairs(tri2, sq3),
    },
    {
      levelNumber: 3,
      mode: 'pattern-sums',
      promptText: `همهٔ جمع‌های دو عددی که حاصلشان ${toPersianDigits(sumTarget)} می‌شود را به‌صورت منظم (از ۱ به بالا) بساز!`,
      targetSum: sumTarget,
      expectedPairs: generateOrderedAdditionPairs(sumTarget),
    },
    {
      levelNumber: 4,
      mode: 'clock-read-5min',
      promptText:
        'عقربهٔ بزرگ را ۵تا۵تا از ۱۲ بشمار! ساعت چند و چند دقیقه است؟',
      targetHour: readHour,
      targetMinute: readMinute,
      clockChoices: rng.shuffle(clockChoices),
    },
    {
      levelNumber: 5,
      mode: 'clock-set-5min',
      promptText: `عقربه‌های ساعت را طوری تنظیم کن که ${formatClockLabel(setHour, setMinute)} (${formatDigitalTimePersian(setHour, setMinute)}) را نشان دهد!`,
      targetHour: setHour,
      targetMinute: setMinute,
      initialHour: ((setHour + 3) % 12) + 1,
      initialMinute: 0,
    },
  ];
}

export function getI2Station5Hint(level: I2Station5Level): string {
  if (level.mode === 'pattern-colors') {
    return 'برای اینکه هیچ حالتی جا نیفتد، اول یک رنگ ثابت برای مثلث انتخاب کن و همهٔ رنگ‌های مربع را با آن بساز؛ بعد برو سراغ رنگ دوم مثلث!';
  }
  if (level.mode === 'pattern-sums' && level.targetSum) {
    return `منظم شروع کن: عدد اول را از ۱ تا ${toPersianDigits(level.targetSum - 1)} یکی‌یکی بالا ببر و عدد دوم را طوری انتخاب کن که جمعشان ${toPersianDigits(level.targetSum)} شود.`;
  }
  if (level.mode === 'clock-read-5min' && level.targetHour !== undefined && level.targetMinute !== undefined) {
    const tick = level.targetMinute / 5;
    return `عقربهٔ کوچک بعد از ${toPersianDigits(level.targetHour)} است و عقربهٔ بزرگ روی ${toPersianDigits(tick)} یعنی ${toPersianDigits(level.targetMinute)} دقیقه: ${formatClockLabel(level.targetHour, level.targetMinute)}.`;
  }
  if (level.mode === 'clock-set-5min' && level.targetHour !== undefined && level.targetMinute !== undefined) {
    return `ابتدا ساعت را روی ${toPersianDigits(level.targetHour)} و سپس با دکمهٔ +۵ دقیقه یا کشیدن عقربهٔ آبی، دقیقه را روی ${toPersianDigits(level.targetMinute)} تنظیم کن.`;
  }
  return 'با آرامش مرحله‌به‌مرحله جلو برو!';
}
