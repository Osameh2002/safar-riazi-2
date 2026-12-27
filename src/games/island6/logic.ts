/**
 * Pure, DOM-free deterministic logic for Island 6 ("جمع و تفریق اعداد سه رقمی").
 * Pedagogically aligned with Iranian Grade 2 Chapter 6:
 * 1) 3-digit comparison (hundreds -> tens -> ones)
 * 2) Mutual regrouping machine (100 <-> 10 <-> 1)
 * 3) Columnar 3-digit addition (no carry, single/double carry, zero-tens)
 * 4) Columnar 3-digit subtraction (no borrow, single borrow, zero-tens, double-zero)
 * 5) Rounding estimate (nearest 100 / nearest 10) + multi-step sub-problem strategy ("زیرمسئله")
 */

import { createRng } from '../../core/rng.js';
import { toPersianDigits } from '../../core/persian.js';

export type Island6StationId = 1 | 2 | 3 | 4 | 5;

export interface Island6StationMeta {
  readonly id: Island6StationId;
  readonly title: string;
  readonly subtitle: string;
  readonly skillId: string;
  readonly skillLabel: string;
  readonly totalLevels: number;
  readonly color: string;
  readonly surface: string;
}

export const ISLAND6_STATIONS: readonly Island6StationMeta[] = [
  {
    id: 1,
    title: 'دوئل مقایسهٔ اعداد سه‌رقمی',
    subtitle: 'مقایسهٔ گام‌به‌گام از صدگان، سپس دهگان و در آخر یکان',
    skillId: 'island6-compare',
    skillLabel: 'مقایسهٔ اعداد سه‌رقمی',
    totalLevels: 5,
    color: '#3f51b5',
    surface: '#eef2ff',
  },
  {
    id: 2,
    title: 'ماشین باز کردن صدتایی و ده‌تایی',
    subtitle: 'تبدیل متقابل ۱ صدتایی به ۱۰ ده‌تایی و ۱ ده‌تایی به ۱۰ یکی',
    skillId: 'island6-exchange',
    skillLabel: 'باز کردن و بسته‌بندی ۱۰۰ و ۱۰ و ۱',
    totalLevels: 5,
    color: '#0288d1',
    surface: '#f0f9ff',
  },
  {
    id: 3,
    title: 'کارگاه جمع سه‌رقمی ستونی',
    subtitle: 'جمع در جدول ارزش مکانی با انتقال و صفر در دهگان',
    skillId: 'island6-add3',
    skillLabel: 'جمع سه‌رقمی ستونی',
    totalLevels: 6,
    color: '#10b981',
    surface: '#ecfdf5',
  },
  {
    id: 4,
    title: 'کارگاه تفریق سه‌رقمی ستونی',
    subtitle: 'تفریق با باز کردن ده‌تایی، صدتایی و چالش صفر در دهگان',
    skillId: 'island6-sub3',
    skillLabel: 'تفریق سه‌رقمی ستونی',
    totalLevels: 6,
    color: '#e11d48',
    surface: '#fff1f2',
  },
  {
    id: 5,
    title: 'تقریب و فروشگاه زیرمسئله',
    subtitle: 'جمع و تفریق تقریبی سه‌رقمی و خرید دومرحله‌ای با راهبرد زیرمسئله',
    skillId: 'island6-subproblem',
    skillLabel: 'تقریب و راهبرد زیرمسئله',
    totalLevels: 5,
    color: '#f59e0b',
    surface: '#fffbeb',
  },
] as const;

export const getIsland6StationMeta = (id: Island6StationId): Island6StationMeta =>
  ISLAND6_STATIONS[id - 1] ?? ISLAND6_STATIONS[0]!;

export const evaluateI6Attempt = (
  mistakes: number,
  ok: boolean,
): { readonly outcome: 'correct' | 'gentle-retry' | 'guided-hint'; readonly nextMistakes: number } =>
  ok
    ? { outcome: 'correct', nextMistakes: mistakes }
    : { outcome: mistakes + 1 === 1 ? 'gentle-retry' : 'guided-hint', nextMistakes: mistakes + 1 };

export const computeI6StationStars = (total: number, mistakes: number): 1 | 2 | 3 =>
  mistakes <= 1 ? 3 : mistakes <= Math.max(3, Math.ceil(total * 0.8)) ? 2 : 1;

const makeChoices = (
  rng: ReturnType<typeof createRng>,
  ans: number,
  deltas: readonly number[],
  min = 0,
  max = 999,
): number[] => {
  const s = new Set<number>([ans]);
  for (const d of rng.shuffle(deltas)) {
    if (s.size >= 4) break;
    const c = ans + d;
    if (c >= min && c <= max) s.add(c);
  }
  let step = 10;
  while (s.size < 4) {
    const c = ans + step <= max ? ans + step : ans - step;
    if (c >= min && c <= max) s.add(c);
    step += 10;
  }
  return rng.shuffle(Array.from(s));
};

export const splitHTO = (n: number): { readonly h: number; readonly t: number; readonly o: number } => {
  const safe = Math.max(0, Math.min(999, Math.trunc(n)));
  return { h: Math.floor(safe / 100), t: Math.floor((safe % 100) / 10), o: safe % 10 };
};

/* ===== Station 1: 3-Digit Comparison ===== */
export type CompareSign = '<' | '>' | '=';
export type CompareDecider = 'hundreds' | 'tens' | 'ones' | 'equal';

export interface CompareResult {
  readonly sign: CompareSign;
  readonly decidedBy: CompareDecider;
}

export function compareThreeDigit(a: number, b: number): CompareResult {
  const pa = splitHTO(a);
  const pb = splitHTO(b);
  const sign: CompareSign = a < b ? '<' : a > b ? '>' : '=';
  if (pa.h !== pb.h) return { sign, decidedBy: 'hundreds' };
  if (pa.t !== pb.t) return { sign, decidedBy: 'tens' };
  if (pa.o !== pb.o) return { sign, decidedBy: 'ones' };
  return { sign: '=', decidedBy: 'equal' };
}

export interface I6S1Level {
  readonly levelNumber: number;
  readonly a: number;
  readonly b: number;
  readonly expected: CompareResult;
  readonly promptText: string;
}

export function generateI6S1Levels(seed: number | string = 'i6-s1'): I6S1Level[] {
  const rng = createRng(seed);
  const h1a = rng.nextInt(2, 6);
  const h1b = h1a + rng.pick([1, 2]);
  const a1 = h1a * 100 + rng.nextInt(1, 3) * 10 + rng.nextInt(1, 5);
  const b1 = h1b * 100 + rng.nextInt(6, 9) * 10 + rng.nextInt(1, 8);
  const pair1 = rng.nextBool() ? [a1, b1] : [b1, a1];

  const h2 = rng.nextInt(2, 7);
  const t2a = rng.nextInt(1, 4);
  const t2b = t2a + rng.nextInt(2, 4);
  const a2 = h2 * 100 + t2a * 10 + rng.nextInt(6, 9);
  const b2 = h2 * 100 + t2b * 10 + rng.nextInt(1, 4);
  const pair2 = rng.nextBool() ? [a2, b2] : [b2, a2];

  const h3 = rng.nextInt(2, 8);
  const t3 = rng.nextInt(1, 7);
  const o3a = rng.nextInt(1, 4);
  const o3b = o3a + rng.nextInt(2, 4);
  const pair3 = rng.nextBool() ? [h3 * 100 + t3 * 10 + o3a, h3 * 100 + t3 * 10 + o3b] : [h3 * 100 + t3 * 10 + o3b, h3 * 100 + t3 * 10 + o3a];

  const eqH = rng.nextInt(2, 7);
  const eqVal = eqH * 100 + rng.nextInt(1, 9);

  const zH = rng.nextInt(3, 8);
  const zD = rng.nextInt(2, 8);
  const pair5 = rng.nextBool() ? [zH * 100 + zD, zH * 100 + zD * 10] : [zH * 100 + zD * 10, zH * 100 + zD];

  const mk = (levelNumber: number, a: number, b: number, promptText: string): I6S1Level => ({
    levelNumber,
    a,
    b,
    expected: compareThreeDigit(a, b),
    promptText,
  });

  return [
    mk(1, pair1[0]!, pair1[1]!, 'اول صدگان‌ها را مقایسه کن! کدام علامت در دایره قرار می‌گیرد؟'),
    mk(2, pair2[0]!, pair2[1]!, 'صدگان‌ها برابرند! حالا به دهگان‌ها نگاه کن و علامت درست را بزن:'),
    mk(3, pair3[0]!, pair3[1]!, 'صدگان و دهگان برابرند! از روی یکان‌ها تصمیم بگیر:'),
    mk(4, eqVal, eqVal, 'خوب دقت کن؛ هر سه رقم دو عدد را با هم مقایسه کن!'),
    mk(5, pair5[0]!, pair5[1]!, 'مواظب جای صفر باش! کدام عدد بزرگ‌تر است؟'),
  ];
}

export const getI6S1Hint = (l: I6S1Level): string => {
  const { decidedBy, sign } = l.expected;
  if (decidedBy === 'hundreds') return `صدگان دو عدد فرق دارد؛ پس بدون توجه به دهگان و یکان علامت «${sign}» درست است.`;
  if (decidedBy === 'tens') return `صدگان‌ها برابرند؛ دهگان‌ها را مقایسه کن تا به علامت «${sign}» برسی.`;
  if (decidedBy === 'ones') return `صدگان و دهگان برابرند؛ یکان‌ها تصمیم می‌گیرند! علامت درست «${sign}» است.`;
  return 'صدگان، دهگان و یکان هر دو عدد دقیقاً برابرند؛ علامت «=» بگذار.';
};

/* ===== Station 2: Mutual Regrouping Machine (100 <-> 10 <-> 1) ===== */
export interface BlockTray {
  readonly h: number;
  readonly t: number;
  readonly o: number;
}

export type ExchangeAction = 'open-100' | 'open-10' | 'pack-10' | 'pack-100';

export const trayValue = (tr: BlockTray): number => tr.h * 100 + tr.t * 10 + tr.o;

export function applyExchangeAction(
  tr: BlockTray,
  action: ExchangeAction,
): { readonly state: BlockTray; readonly ok: boolean } {
  if (action === 'open-100') {
    return tr.h >= 1 ? { state: { h: tr.h - 1, t: tr.t + 10, o: tr.o }, ok: true } : { state: tr, ok: false };
  }
  if (action === 'open-10') {
    return tr.t >= 1 ? { state: { h: tr.h, t: tr.t - 1, o: tr.o + 10 }, ok: true } : { state: tr, ok: false };
  }
  if (action === 'pack-10') {
    return tr.o >= 10 ? { state: { h: tr.h, t: tr.t + 1, o: tr.o - 10 }, ok: true } : { state: tr, ok: false };
  }
  return tr.t >= 10 ? { state: { h: tr.h + 1, t: tr.t - 10, o: tr.o }, ok: true } : { state: tr, ok: false };
}

export interface I6S2Level {
  readonly levelNumber: number;
  readonly initial: BlockTray;
  readonly goalKind: 'min-tens-10' | 'min-ones-10' | 'pack-ones' | 'pack-tens';
  readonly promptText: string;
}

export function isI6S2GoalMet(tr: BlockTray, level: I6S2Level): boolean {
  if (trayValue(tr) !== trayValue(level.initial)) return false;
  if (level.goalKind === 'min-tens-10') return tr.t >= 10;
  if (level.goalKind === 'min-ones-10') return tr.o >= 10;
  if (level.goalKind === 'pack-ones') return tr.o < 10;
  return tr.t < 10;
}

export function generateI6S2Levels(seed: number | string = 'i6-s2'): I6S2Level[] {
  const rng = createRng(seed);
  return [
    {
      levelNumber: 1,
      initial: { h: rng.nextInt(2, 4), t: rng.nextInt(1, 3), o: rng.nextInt(2, 5) },
      goalKind: 'min-tens-10',
      promptText: 'یک بستهٔ صدتایی را باز کن تا حداقل ۱۰ تا ده‌تایی داشته باشیم (مقدار کل ثابت بماند)!',
    },
    {
      levelNumber: 2,
      initial: { h: rng.nextInt(1, 3), t: rng.nextInt(3, 5), o: rng.nextInt(1, 4) },
      goalKind: 'min-ones-10',
      promptText: 'یک دستهٔ ده‌تایی را باز کن تا حداقل ۱۰ تا یکی داشته باشیم!',
    },
    {
      levelNumber: 3,
      initial: { h: rng.nextInt(3, 5), t: 0, o: rng.nextInt(2, 5) },
      goalKind: 'min-ones-10',
      promptText: 'دهگان صفر است! اول صدتایی را باز کن، بعد یک ده‌تایی را به ۱۰ یکی تبدیل کن:',
    },
    {
      levelNumber: 4,
      initial: { h: rng.nextInt(1, 3), t: rng.nextInt(2, 4), o: rng.nextInt(12, 16) },
      goalKind: 'pack-ones',
      promptText: 'بیش از ۱۰ تا یکی داریم! ۱۰ یکی را بسته‌بندی کن تا یک ده‌تایی تازه بسازیم:',
    },
    {
      levelNumber: 5,
      initial: { h: rng.nextInt(1, 2), t: rng.nextInt(11, 15), o: rng.nextInt(2, 6) },
      goalKind: 'pack-tens',
      promptText: 'بیش از ۱۰ تا ده‌تایی داریم! ۱۰ ده‌تایی را بسته‌بندی کن تا یک صدتایی بسازیم:',
    },
  ];
}

export const getI6S2Hint = (l: I6S2Level): string => {
  if (l.goalKind === 'min-tens-10') return 'دکمهٔ «باز کردن صدتایی (۱۰۰ ← ۱۰×۱۰)» را بزن.';
  if (l.goalKind === 'min-ones-10') {
    return l.initial.t === 0
      ? 'اول «باز کردن صدتایی» را بزن تا دهگان ۱۰ شود، سپس «باز کردن ده‌تایی» را بزن.'
      : 'دکمهٔ «باز کردن ده‌تایی (۱۰ ← ۱۰×۱)» را بزن.';
  }
  if (l.goalKind === 'pack-ones') return 'دکمهٔ «بسته‌بندی یکی‌ها (۱۰×۱ ← ۱۰)» را بزن.';
  return 'دکمهٔ «بسته‌بندی ده‌تایی‌ها (۱۰×۱۰ ← ۱۰۰)» را بزن.';
};

/* ===== Station 3: Columnar 3-Digit Addition ===== */
export interface ColumnAdd3Info {
  readonly total: number;
  readonly carryToTen: number;
  readonly carryToHundred: number;
  readonly stepH: number;
  readonly stepHT: number;
}

export function computeColumnAdd3(a: number, b: number): ColumnAdd3Info {
  const pa = splitHTO(a);
  const pb = splitHTO(b);
  const carryToTen = pa.o + pb.o >= 10 ? 1 : 0;
  const carryToHundred = pa.t + pb.t + carryToTen >= 10 ? 1 : 0;
  const stepH = a + pb.h * 100;
  const stepHT = stepH + pb.t * 10;
  return { total: a + b, carryToTen, carryToHundred, stepH, stepHT };
}

export interface I6S3Level {
  readonly levelNumber: number;
  readonly a: number;
  readonly b: number;
  readonly info: ColumnAdd3Info;
  readonly choices: readonly number[];
  readonly tag: string;
  readonly promptText: string;
}

export function generateI6S3Levels(seed: number | string = 'i6-s3'): I6S3Level[] {
  const rng = createRng(seed);
  const mk = (levelNumber: number, a: number, b: number, tag: string, promptText: string): I6S3Level => {
    const info = computeColumnAdd3(a, b);
    return {
      levelNumber,
      a,
      b,
      info,
      choices: makeChoices(rng, info.total, [-10, 10, -100, 100, 1, -1, 11], 100, 999),
      tag,
      promptText,
    };
  };

  // L1: no carry
  const l1a = rng.nextInt(1, 3) * 100 + rng.nextInt(1, 3) * 10 + rng.nextInt(1, 4);
  const l1b = rng.nextInt(2, 4) * 100 + rng.nextInt(1, 4) * 10 + rng.nextInt(1, 4);
  // L2: zero tens no carry
  const l2a = rng.nextInt(2, 5) * 100 + rng.nextInt(1, 4);
  const l2b = rng.nextInt(1, 3) * 100 + rng.nextInt(1, 4);
  // L3: carry ones -> tens
  const l3oA = rng.nextInt(5, 8);
  const l3oB = rng.nextInt(11 - l3oA, 9);
  const l3a = rng.nextInt(1, 3) * 100 + rng.nextInt(1, 3) * 10 + l3oA;
  const l3b = rng.nextInt(1, 3) * 100 + rng.nextInt(1, 3) * 10 + l3oB;
  // L4: carry tens -> hundreds
  const l4tA = rng.nextInt(5, 8);
  const l4tB = rng.nextInt(11 - l4tA, 8);
  const l4a = rng.nextInt(1, 3) * 100 + l4tA * 10 + rng.nextInt(1, 4);
  const l4b = rng.nextInt(1, 3) * 100 + l4tB * 10 + rng.nextInt(1, 4);
  // L5: double carry
  const l5oA = rng.nextInt(6, 9);
  const l5oB = rng.nextInt(11 - l5oA, 8);
  const l5tA = rng.nextInt(5, 8);
  const l5tB = rng.nextInt(10 - l5tA, 7);
  const l5a = rng.nextInt(1, 2) * 100 + l5tA * 10 + l5oA;
  const l5b = rng.nextInt(1, 2) * 100 + l5tB * 10 + l5oB;
  // L6: zero tens with carry
  const l6oA = rng.nextInt(5, 8);
  const l6oB = rng.nextInt(11 - l6oA, 9);
  const l6a = rng.nextInt(2, 4) * 100 + l6oA;
  const l6b = rng.nextInt(1, 3) * 100 + rng.nextInt(2, 5) * 10 + l6oB;

  return [
    mk(1, l1a, l1b, 'بدون انتقال', 'حاصل جمع ستونی را پیدا کن:'),
    mk(2, l2a, l2b, 'صفر در دهگان', 'مواظب صفر در دهگان باش و حاصل را به دست بیاور:'),
    mk(3, l3a, l3b, 'انتقال یکان به دهگان', 'جمع یکی‌ها ۱۰ یا بیشتر می‌شود؛ یادت باشد ۱ به دهگان اضافه کنی!'),
    mk(4, l4a, l4b, 'انتقال دهگان به صدگان', 'جمع ده‌تایی‌ها ۱۰ یا بیشتر می‌شود؛ ۱ صدتایی به صدگان منتقل می‌شود!'),
    mk(5, l5a, l5b, 'انتقال دوگانه', 'هم یکان به دهگان و هم دهگان به صدگان انتقال دارد!'),
    mk(6, l6a, l6b, 'صفر در دهگان + انتقال', 'یکان از ۱۰ می‌گذرد و به صفرِ دهگان اضافه می‌شود!'),
  ];
}

export const getI6S3Hint = (l: I6S3Level): string => {
  if (l.info.carryToTen === 0 && l.info.carryToHundred === 0) {
    return `ابتدا صدتایی‌ها (${toPersianDigits(l.info.stepH)})، سپس ده‌تایی‌ها (${toPersianDigits(l.info.stepHT)}) و در آخر یکی‌ها: ${toPersianDigits(l.info.total)}.`;
  }
  return `از یکان شروع کن: انتقال به دهگان = ${toPersianDigits(l.info.carryToTen)} و انتقال به صدگان = ${toPersianDigits(l.info.carryToHundred)}. حاصل نهایی: ${toPersianDigits(l.info.total)}.`;
};

/* ===== Station 4: Columnar 3-Digit Subtraction ===== */
export interface ColumnSub3Info {
  readonly diff: number;
  readonly borrowTenToOne: boolean;
  readonly borrowHundredToTen: boolean;
  readonly zeroInTens: boolean;
}

export function computeColumnSub3(a: number, b: number): ColumnSub3Info {
  const pa = splitHTO(a);
  const pb = splitHTO(b);
  const borrowTenToOne = pa.o < pb.o;
  const tensLeft = pa.t - (borrowTenToOne ? 1 : 0);
  const borrowHundredToTen = tensLeft < pb.t;
  return {
    diff: a - b,
    borrowTenToOne,
    borrowHundredToTen,
    zeroInTens: pa.t === 0,
  };
}

export interface I6S4Level {
  readonly levelNumber: number;
  readonly a: number;
  readonly b: number;
  readonly info: ColumnSub3Info;
  readonly choices: readonly number[];
  readonly tag: string;
  readonly promptText: string;
}

export function generateI6S4Levels(seed: number | string = 'i6-s4'): I6S4Level[] {
  const rng = createRng(seed);
  const mk = (levelNumber: number, a: number, b: number, tag: string, promptText: string): I6S4Level => {
    const info = computeColumnSub3(a, b);
    return {
      levelNumber,
      a,
      b,
      info,
      choices: makeChoices(rng, info.diff, [-10, 10, -100, 100, 1, -1, 9], 50, 950),
      tag,
      promptText,
    };
  };

  // L1: no borrow
  const l1a = rng.nextInt(4, 7) * 100 + rng.nextInt(5, 8) * 10 + rng.nextInt(5, 9);
  const l1b = rng.nextInt(1, 3) * 100 + rng.nextInt(1, 4) * 10 + rng.nextInt(1, 4);
  // L2: no borrow zero tens
  const l2a = rng.nextInt(6, 9) * 100 + rng.nextInt(5, 9);
  const l2b = rng.nextInt(2, 4) * 100 + rng.nextInt(1, 4);
  // L3: borrow ten -> one
  const l3a = rng.nextInt(4, 7) * 100 + rng.nextInt(4, 7) * 10 + rng.nextInt(1, 4);
  const l3b = rng.nextInt(1, 3) * 100 + rng.nextInt(1, 2) * 10 + rng.nextInt(6, 9);
  // L4: borrow hundred -> ten
  const l4a = rng.nextInt(5, 8) * 100 + rng.nextInt(1, 3) * 10 + rng.nextInt(6, 9);
  const l4b = rng.nextInt(1, 3) * 100 + rng.nextInt(5, 8) * 10 + rng.nextInt(1, 4);
  // L5: zero in tens (classic 405 - 128 style)
  const l5a = rng.nextInt(4, 7) * 100 + rng.nextInt(2, 5);
  const l5b = rng.nextInt(1, 2) * 100 + rng.nextInt(2, 6) * 10 + rng.nextInt(6, 9);
  // L6: double-zero hundreds (800 - 125 style)
  const l6a = rng.nextInt(6, 9) * 100;
  const l6b = rng.nextInt(1, 3) * 100 + rng.nextInt(2, 6) * 10 + rng.pick([5, 4, 6, 8]);

  return [
    mk(1, l1a, l1b, 'بدون باز کردن', 'ابتدا صدتایی، بعد ده‌تایی و در آخر یکی‌ها را کم کن:'),
    mk(2, l2a, l2b, 'صفر در دهگان (ساده)', 'تفریق را با دقت در ستون‌ها انجام بده:'),
    mk(3, l3a, l3b, 'باز کردن ده‌تایی به یکی', 'یکان بالا کوچک‌تر است؛ یک ده‌تایی به ۱۰ یکی باز کن!'),
    mk(4, l4a, l4b, 'باز کردن صدتایی به دهگان', 'دهگان بالا کم است؛ یک صدتایی را به ۱۰ ده‌تایی باز کن!'),
    mk(5, l5a, l5b, 'چالش صفر در دهگان', 'دهگان صفر است! اول صدتایی را باز کن تا ۹ ده‌تایی و ۱۰ یکی بگیری!'),
    mk(6, l6a, l6b, 'صدتایی کامل', 'عدد بالا دو صفر دارد؛ مرحله‌به‌مرحله باز کن و باقی‌مانده را بیاب!'),
  ];
}

export const getI6S4Hint = (l: I6S4Level): string => {
  if (l.info.zeroInTens && l.info.borrowTenToOne) {
    return `چون دهگان صفر است: ۱ صدتایی باز می‌شود به ۹ ده‌تایی و ۱۰ یکی. باقی‌مانده برابر ${toPersianDigits(l.info.diff)} است.`;
  }
  return `از یکان تا صدگان با باز کردن پیش برو: ${toPersianDigits(l.a)} − ${toPersianDigits(l.b)} = ${toPersianDigits(l.info.diff)}.`;
};

/* ===== Station 5: 3-Digit Rounding & Sub-Problem Strategy ("زیرمسئله") ===== */
export const roundToNearestHundred = (n: number): number => Math.round(n / 100) * 100;
export const roundToNearestTen = (n: number): number => Math.round(n / 10) * 10;

export function approxAddSub(
  a: number,
  b: number,
  op: '+' | '-',
  mode: 'hundred' | 'ten',
): { readonly ra: number; readonly rb: number; readonly result: number } {
  const ra = mode === 'hundred' ? roundToNearestHundred(a) : roundToNearestTen(a);
  const rb = mode === 'hundred' ? roundToNearestHundred(b) : roundToNearestTen(b);
  return { ra, rb, result: op === '+' ? ra + rb : ra - rb };
}

export interface I6S5Level {
  readonly levelNumber: number;
  readonly mode: 'approx' | 'subproblem';
  readonly promptText: string;
  // approx
  readonly a?: number;
  readonly b?: number;
  readonly op?: '+' | '-';
  readonly roundMode?: 'hundred' | 'ten';
  readonly approxAns?: { readonly ra: number; readonly rb: number; readonly result: number };
  readonly choices?: readonly number[];
  // subproblem ("زیرمسئله")
  readonly coins?: { readonly c100: number; readonly c10: number; readonly c1: number };
  readonly stepAPrompt?: string;
  readonly stepAExpr?: string;
  readonly stepAAns?: number;
  readonly stepAChoices?: readonly number[];
  readonly stepBPrompt?: string;
  readonly stepBExpr?: string;
  readonly stepBAns?: number;
  readonly stepBChoices?: readonly number[];
}

export function generateI6S5Levels(seed: number | string = 'i6-s5'): I6S5Level[] {
  const rng = createRng(seed);

  // L1: Nearest hundred approx
  const a1 = rng.pick([289, 312, 394, 418]);
  const b1 = rng.pick([208, 305, 192, 287]);
  const app1 = approxAddSub(a1, b1, '+', 'hundred');

  // L2: Nearest ten approx
  const a2 = rng.pick([542, 638, 481, 569]);
  const b2 = rng.pick([218, 229, 141, 212]);
  const app2 = approxAddSub(a2, b2, '-', 'ten');

  // L3: Sub-problem 1 — Buying two items then subtracting from wallet
  const item1 = rng.pick([140, 160, 180]);
  const item2 = rng.pick([130, 150, 120]);
  const spent = item1 + item2;
  const wallet = spent + rng.pick([120, 150, 210]);
  const rem3 = wallet - spent;

  // L4: Sub-problem 2 — Piggy bank coins (100/10/1) then charity donation
  const c100 = rng.nextInt(5, 7);
  const c10 = rng.nextInt(2, 5);
  const c1 = rng.nextInt(2, 6);
  const saved = c100 * 100 + c10 * 10 + c1;
  const donate = rng.pick([215, 225, 310]);
  const rem4 = saved - donate;

  // L5: Sub-problem 3 — Game points over 3 rounds
  const p1 = rng.pick([210, 230, 240]);
  const p2 = rng.pick([150, 170, 180]);
  const sum5 = p1 + p2;
  const lost = rng.pick([60, 80, 90]);
  const rem5 = sum5 - lost;

  return [
    {
      levelNumber: 1,
      mode: 'approx',
      a: a1,
      b: b1,
      op: '+',
      roundMode: 'hundred',
      approxAns: app1,
      choices: makeChoices(rng, app1.result, [-100, 100, 200, -200], 100, 900),
      promptText: 'هر عدد را به نزدیک‌ترین صدتایی تقریب بزن و حاصل تقریبی جمع را انتخاب کن:',
    },
    {
      levelNumber: 2,
      mode: 'approx',
      a: a2,
      b: b2,
      op: '-',
      roundMode: 'ten',
      approxAns: app2,
      choices: makeChoices(rng, app2.result, [-10, 10, -20, 20, 100], 100, 900),
      promptText: 'هر عدد را به نزدیک‌ترین ده‌تایی تقریب بزن و حاصل تقریبی تفریق را بیاب:',
    },
    {
      levelNumber: 3,
      mode: 'subproblem',
      promptText: `سارا ${toPersianDigits(wallet)} ریال پول داشت. یک قایق اسباب‌بازی ${toPersianDigits(item1)} ریالی و یک جعبه مدادرنگی ${toPersianDigits(item2)} ریالی خرید. چقدر پول برایش باقی ماند؟`,
      stepAPrompt: 'زیرمسئلهٔ الف) اول حساب کن روی هم چقدر خرج کرده است:',
      stepAExpr: `${toPersianDigits(item1)} + ${toPersianDigits(item2)} = □`,
      stepAAns: spent,
      stepAChoices: makeChoices(rng, spent, [-10, 10, 20, -20, 100], 100, 700),
      stepBPrompt: 'زیرمسئلهٔ ب) حالا باقی‌ماندهٔ پول سارا را پیدا کن:',
      stepBExpr: `${toPersianDigits(wallet)} − ${toPersianDigits(spent)} = □`,
      stepBAns: rem3,
      stepBChoices: makeChoices(rng, rem3, [-10, 10, 30, -30, 100], 50, 500),
    },
    {
      levelNumber: 4,
      mode: 'subproblem',
      coins: { c100, c10, c1 },
      promptText: `امیر ${toPersianDigits(c100)} سکهٔ ۱۰۰ ریالی، ${toPersianDigits(c10)} سکهٔ ۱۰ ریالی و ${toPersianDigits(c1)} سکهٔ ۱ ریالی در قلک داشت. او ${toPersianDigits(donate)} ریال به صندوق کمک به دانش‌آموزان هدیه داد. چقدر در قلکش ماند؟`,
      stepAPrompt: 'زیرمسئلهٔ الف) کل پول توی قلک امیر چند ریال بود؟',
      stepAExpr: `${toPersianDigits(c100 * 100)} + ${toPersianDigits(c10 * 10)} + ${toPersianDigits(c1)} = □`,
      stepAAns: saved,
      stepAChoices: makeChoices(rng, saved, [-10, 10, -1, 1, 100], 200, 999),
      stepBPrompt: 'زیرمسئلهٔ ب) حالا باقی‌ماندهٔ پول قلک را حساب کن:',
      stepBExpr: `${toPersianDigits(saved)} − ${toPersianDigits(donate)} = □`,
      stepBAns: rem4,
      stepBChoices: makeChoices(rng, rem4, [-10, 10, 5, -5, 100], 100, 800),
    },
    {
      levelNumber: 5,
      mode: 'subproblem',
      promptText: `آرش در دور اول بازی ${toPersianDigits(p1)} امتیاز و در دور دوم ${toPersianDigits(p2)} امتیاز گرفت. در دور سوم ${toPersianDigits(lost)} امتیاز از او کم شد. اکنون چند امتیاز دارد؟`,
      stepAPrompt: 'زیرمسئلهٔ الف) مجموع امتیاز دور اول و دوم را به دست بیاور:',
      stepAExpr: `${toPersianDigits(p1)} + ${toPersianDigits(p2)} = □`,
      stepAAns: sum5,
      stepAChoices: makeChoices(rng, sum5, [-10, 10, 20, -20, 100], 150, 700),
      stepBPrompt: 'زیرمسئلهٔ ب) حالا امتیاز باقی‌مانده بعد از دور سوم را پیدا کن:',
      stepBExpr: `${toPersianDigits(sum5)} − ${toPersianDigits(lost)} = □`,
      stepBAns: rem5,
      stepBChoices: makeChoices(rng, rem5, [-10, 10, 20, -20, 100], 100, 600),
    },
  ];
}

export const getI6S5Hint = (l: I6S5Level, activeSub: 'a' | 'b' = 'a'): string => {
  if (l.mode === 'approx' && l.approxAns) {
    return `${toPersianDigits(l.approxAns.ra)} ${l.op === '+' ? '+' : '−'} ${toPersianDigits(l.approxAns.rb)} = ${toPersianDigits(l.approxAns.result)}.`;
  }
  return activeSub === 'a'
    ? `پاسخ زیرمسئلهٔ الف برابر ${toPersianDigits(l.stepAAns ?? 0)} است.`
    : `پاسخ زیرمسئلهٔ ب برابر ${toPersianDigits(l.stepBAns ?? 0)} است.`;
};
