/**
 * Pure, DOM-free deterministic game logic for Island 1 ("عدد و رقم").
 * Covers all 5 stations, seeded Mulberry32 generation, zero-punishment scaffolding,
 * regrouping (10 ones -> 1 ten), Magic Grid validation, skip-counting, and visual word problems.
 */

import { createRng, type SeededRng } from '../../core/rng.js';
import { numberToPersianWords, toPersianDigits } from '../../core/persian.js';

export type Island1StationId = 1 | 2 | 3 | 4 | 5;

export interface StationMeta {
  readonly id: Island1StationId;
  readonly title: string;
  readonly subtitle: string;
  readonly skillId: string;
  readonly skillLabel: string;
  readonly totalLevels: number;
  readonly color: string;
  readonly surface: string;
}

export const ISLAND1_STATIONS: readonly StationMeta[] = [
  {
    id: 1,
    title: 'باغ شمارش و چوب‌خط',
    subtitle: 'ضربه بزن و بشمار، سپس با دسته‌های ۵تایی چوب‌خط بساز',
    skillId: 'island1-counting-tally',
    skillLabel: 'شمارش دقیق و چوب‌خط ۵تایی',
    totalLevels: 5,
    color: '#ef4444',
    surface: '#fff1f2',
  },
  {
    id: 2,
    title: 'جدول شگفت‌انگیز',
    subtitle: 'جدول رنگی بدون عدد تکراری در هر سطر و ستون',
    skillId: 'island1-magic-grid',
    skillLabel: 'جدول شگفت‌انگیز (استدلال منطقی)',
    totalLevels: 5,
    color: '#f59e0b',
    surface: '#fffbeb',
  },
  {
    id: 3,
    title: 'کارگاه ده‌تایی و یکی',
    subtitle: 'تبدیل ۱۰ یکی به ۱ ده‌تایی، جدول ارزش مکانی و کارت رقم',
    skillId: 'island1-place-value',
    skillLabel: 'ارزش مکانی یکان و دهگان',
    totalLevels: 6,
    color: '#0ea5e9',
    surface: '#f0f9ff',
  },
  {
    id: 4,
    title: 'برج چینه‌ها',
    subtitle: 'شمارش ۳تا۳تا تا ۸تا۸تا و پرش روی محور اعداد',
    skillId: 'island1-skip-counting',
    skillLabel: 'شمارش چندتاچندتا و الگوی عددی',
    totalLevels: 6,
    color: '#10b981',
    surface: '#ecfdf5',
  },
  {
    id: 5,
    title: 'کارآگاه رسم شکل و ساعت',
    subtitle: 'حل مسئله با رسم مهره و پرش + خواندن و تنظیم ساعت کامل',
    skillId: 'island1-problem-clock',
    skillLabel: 'راهبرد رسم شکل و خواندن ساعت',
    totalLevels: 5,
    color: '#8b5cf6',
    surface: '#f5f3ff',
  },
] as const;

export function getIsland1StationMeta(id: Island1StationId): StationMeta {
  const found = ISLAND1_STATIONS[id - 1];
  if (!found) {
    throw new RangeError(`Unknown Island 1 station id: ${id}`);
  }
  return found;
}

/* ============================================================================
 * Zero-Punishment Scaffolding & Star Scoring
 * ========================================================================== */

export type AttemptOutcome = 'correct' | 'gentle-retry' | 'guided-hint';

export interface AttemptEvaluation {
  readonly outcome: AttemptOutcome;
  readonly nextMistakes: number;
}

/**
 * First mistake -> soft audio/visual nudge; second+ mistake -> step-by-step visual guide.
 */
export function evaluateAttempt(mistakesOnLevel: number, isCorrect: boolean): AttemptEvaluation {
  if (isCorrect) {
    return { outcome: 'correct', nextMistakes: mistakesOnLevel };
  }
  const nextMistakes = Math.max(0, Math.trunc(mistakesOnLevel)) + 1;
  return {
    outcome: nextMistakes === 1 ? 'gentle-retry' : 'guided-hint',
    nextMistakes,
  };
}

/**
 * Completing a station always grants 1..3 stars (never punitive zero stars).
 */
export function computeStationStars(totalLevels: number, totalMistakes: number): 1 | 2 | 3 {
  const safeMistakes = Math.max(0, Math.trunc(totalMistakes));
  if (safeMistakes <= 1) return 3;
  if (safeMistakes <= Math.max(3, Math.ceil(totalLevels * 0.8))) return 2;
  return 1;
}

/* ============================================================================
 * Station 1 — باغ شمارش و چوب‌خط (5 Levels)
 * ========================================================================== */

export type GardenObjectKind = 'ball' | 'flower' | 'butterfly';

export interface ScatteredObject {
  readonly id: number;
  readonly kind: GardenObjectKind;
  readonly x: number; // 0.12..0.88 normalized
  readonly y: number; // 0.18..0.82 normalized
  readonly color: string;
}

export type Station1Mode = 'tap-and-tally' | 'read-tally' | 'build-tally';

export interface Station1Level {
  readonly levelNumber: number;
  readonly mode: Station1Mode;
  readonly count: number;
  readonly objectKind: GardenObjectKind;
  readonly objectLabelPlural: string;
  readonly objects: readonly ScatteredObject[];
  readonly choices?: readonly number[];
}

export interface TallyDecomposition {
  readonly bundlesOfFive: number;
  readonly remainder: number;
}

export function decomposeTally(count: number): TallyDecomposition {
  const safe = Math.max(0, Math.trunc(count));
  return {
    bundlesOfFive: Math.floor(safe / 5),
    remainder: safe % 5,
  };
}

const OBJECT_COLORS: Record<GardenObjectKind, readonly string[]> = {
  ball: ['#ef4444', '#f97316', '#0ea5e9', '#8b5cf6', '#10b981'],
  flower: ['#ec4899', '#f59e0b', '#a855f7', '#fb7185', '#38bdf8'],
  butterfly: ['#6366f1', '#f97316', '#14b8a6', '#ec4899', '#eab308'],
};

const OBJECT_LABELS: Record<GardenObjectKind, string> = {
  ball: 'توپ',
  flower: 'گل',
  butterfly: 'پروانه',
};

export function generateScatteredObjects(
  rng: SeededRng,
  count: number,
  kind: GardenObjectKind,
): ScatteredObject[] {
  const items: ScatteredObject[] = [];
  const palette = OBJECT_COLORS[kind];
  const minDist = count >= 14 ? 0.13 : 0.16;

  for (let i = 0; i < count; i++) {
    let bestX = 0.5;
    let bestY = 0.5;
    let placed = false;

    for (let attempt = 0; attempt < 80; attempt++) {
      const x = 0.12 + rng.next() * 0.76;
      const y = 0.18 + rng.next() * 0.64;
      const farEnough = items.every((other) => {
        const dx = other.x - x;
        const dy = (other.y - y) * 0.75;
        return Math.hypot(dx, dy) >= minDist;
      });
      if (farEnough) {
        bestX = x;
        bestY = y;
        placed = true;
        break;
      }
    }

    if (!placed) {
      // Deterministic grid fallback guarantees zero overlap even on dense counts.
      const cols = Math.ceil(Math.sqrt(count * 1.4));
      const rows = Math.ceil(count / cols);
      const col = i % cols;
      const row = Math.floor(i / cols);
      bestX = 0.14 + (col + 0.5) * (0.72 / cols);
      bestY = 0.18 + (row + 0.5) * (0.64 / rows);
    }

    items.push({
      id: i,
      kind,
      x: Number(bestX.toFixed(3)),
      y: Number(bestY.toFixed(3)),
      color: palette[i % palette.length] ?? '#ef4444',
    });
  }

  return items;
}

export function generateStation1Levels(seed: number | string = 'island1-s1'): Station1Level[] {
  const rng = createRng(seed);
  const c1 = rng.nextInt(5, 7);
  const c2 = rng.nextInt(8, 10);
  const c3 = rng.nextInt(11, 15);
  const c4 = rng.nextInt(12, 16);
  const c5 = rng.nextInt(16, 20);

  const buildChoices = (target: number): number[] => {
    const set = new Set<number>([target]);
    const offsets = [-2, -1, 1, 2, -5, 5];
    for (const off of rng.shuffle(offsets)) {
      if (set.size >= 4) break;
      const cand = target + off;
      if (cand >= 5 && cand <= 25) set.add(cand);
    }
    return rng.shuffle(Array.from(set));
  };

  return [
    {
      levelNumber: 1,
      mode: 'tap-and-tally',
      count: c1,
      objectKind: 'ball',
      objectLabelPlural: OBJECT_LABELS.ball,
      objects: generateScatteredObjects(rng.fork('l1'), c1, 'ball'),
    },
    {
      levelNumber: 2,
      mode: 'tap-and-tally',
      count: c2,
      objectKind: 'flower',
      objectLabelPlural: OBJECT_LABELS.flower,
      objects: generateScatteredObjects(rng.fork('l2'), c2, 'flower'),
    },
    {
      levelNumber: 3,
      mode: 'read-tally',
      count: c3,
      objectKind: 'ball',
      objectLabelPlural: OBJECT_LABELS.ball,
      objects: [],
      choices: buildChoices(c3),
    },
    {
      levelNumber: 4,
      mode: 'tap-and-tally',
      count: c4,
      objectKind: 'butterfly',
      objectLabelPlural: OBJECT_LABELS.butterfly,
      objects: generateScatteredObjects(rng.fork('l4'), c4, 'butterfly'),
    },
    {
      levelNumber: 5,
      mode: 'build-tally',
      count: c5,
      objectKind: 'flower',
      objectLabelPlural: OBJECT_LABELS.flower,
      objects: [],
    },
  ];
}

export function getStation1Hint(level: Station1Level): string {
  const { bundlesOfFive, remainder } = decomposeTally(level.count);
  if (level.mode === 'read-tally') {
    const skipStr = Array.from({ length: bundlesOfFive }, (_, i) => toPersianDigits((i + 1) * 5)).join('، ');
    return remainder > 0
      ? `هر دستهٔ بسته ۵ تاست (${skipStr}) و ${toPersianDigits(remainder)} خط آزاد هم اضافه کن تا بشود ${toPersianDigits(level.count)}.`
      : `هر دستهٔ بسته ۵ تاست: ${skipStr}. پس پاسخ می‌شود ${toPersianDigits(level.count)}.`;
  }
  return `تعداد کل ${toPersianDigits(level.count)} تاست: یعنی ${toPersianDigits(bundlesOfFive)} دستهٔ ۵تایی و ${toPersianDigits(remainder)} خط تکی بساز.`;
}

/* ============================================================================
 * Station 2 — جدول شگفت‌انگیز (Kids' Colorful Latin Square, 5 Levels)
 * ========================================================================== */

export interface MagicGridCell {
  readonly row: number;
  readonly col: number;
}

export interface MagicGridValidation {
  readonly isComplete: boolean;
  readonly isValid: boolean;
  readonly duplicateRows: readonly number[];
  readonly duplicateCols: readonly number[];
  readonly conflicts: readonly MagicGridCell[];
}

export interface Station2Level {
  readonly levelNumber: number;
  readonly size: 3 | 4;
  readonly solution: readonly (readonly number[])[];
  readonly puzzle: readonly (readonly (number | null)[])[];
  readonly blankCount: number;
}

export function validateMagicGrid(grid: readonly (readonly (number | null)[])[]): MagicGridValidation {
  const size = grid.length;
  const dupRows = new Set<number>();
  const dupCols = new Set<number>();
  const conflictKeys = new Set<string>();
  const conflicts: MagicGridCell[] = [];
  let isComplete = true;

  const markConflict = (row: number, col: number): void => {
    const key = `${row},${col}`;
    if (!conflictKeys.has(key)) {
      conflictKeys.add(key);
      conflicts.push({ row, col });
    }
  };

  for (let r = 0; r < size; r++) {
    const seen = new Map<number, number[]>();
    const rowArr = grid[r];
    if (!rowArr) continue;
    for (let c = 0; c < size; c++) {
      const val = rowArr[c] ?? null;
      if (val === null) {
        isComplete = false;
        continue;
      }
      if (val < 1 || val > size) {
        dupRows.add(r);
        markConflict(r, c);
        continue;
      }
      const cols = seen.get(val) ?? [];
      cols.push(c);
      seen.set(val, cols);
    }
    for (const cols of seen.values()) {
      if (cols.length > 1) {
        dupRows.add(r);
        for (const c of cols) markConflict(r, c);
      }
    }
  }

  for (let c = 0; c < size; c++) {
    const seen = new Map<number, number[]>();
    for (let r = 0; r < size; r++) {
      const val = grid[r]?.[c] ?? null;
      if (val === null) continue;
      const rows = seen.get(val) ?? [];
      rows.push(r);
      seen.set(val, rows);
    }
    for (const rows of seen.values()) {
      if (rows.length > 1) {
        dupCols.add(c);
        for (const r of rows) markConflict(r, c);
      }
    }
  }

  return {
    isComplete,
    isValid: conflicts.length === 0,
    duplicateRows: Array.from(dupRows).sort((a, b) => a - b),
    duplicateCols: Array.from(dupCols).sort((a, b) => a - b),
    conflicts,
  };
}

function generateLatinSquare(rng: SeededRng, size: 3 | 4): number[][] {
  const base: number[][] =
    size === 3
      ? [
          [1, 2, 3],
          [2, 3, 1],
          [3, 1, 2],
        ]
      : [
          [1, 2, 3, 4],
          [2, 1, 4, 3],
          [3, 4, 1, 2],
          [4, 3, 2, 1],
        ];

  const rowOrder = rng.shuffle(Array.from({ length: size }, (_, i) => i));
  const colOrder = rng.shuffle(Array.from({ length: size }, (_, i) => i));
  const symMap = rng.shuffle(Array.from({ length: size }, (_, i) => i + 1));

  return rowOrder.map((r) =>
    colOrder.map((c) => {
      const orig = base[r]?.[c] ?? 1;
      return symMap[orig - 1] ?? orig;
    }),
  );
}

export function generateStation2Levels(seed: number | string = 'island1-s2'): Station2Level[] {
  const rng = createRng(seed);
  const specs: Array<{ size: 3 | 4; blanks: number }> = [
    { size: 3, blanks: 2 },
    { size: 3, blanks: 3 },
    { size: 4, blanks: 3 },
    { size: 4, blanks: 4 },
    { size: 4, blanks: 6 },
  ];

  return specs.map((spec, idx) => {
    const levelRng = rng.fork(`grid-${idx + 1}`);
    const solution = generateLatinSquare(levelRng, spec.size);
    const puzzle: (number | null)[][] = solution.map((row) => row.slice());

    // Choose blanks spread across rows & columns so each empty cell is easy to deduce visually.
    const allCells: MagicGridCell[] = [];
    for (let r = 0; r < spec.size; r++) {
      for (let c = 0; c < spec.size; c++) {
        allCells.push({ row: r, col: c });
      }
    }
    const chosen: MagicGridCell[] = [];
    const rowBlankCounts = new Array<number>(spec.size).fill(0);
    const colBlankCounts = new Array<number>(spec.size).fill(0);
    const maxPerLine = spec.size === 3 ? 1 : 2;

    for (const cell of levelRng.shuffle(allCells)) {
      if (chosen.length >= spec.blanks) break;
      if (
        (rowBlankCounts[cell.row] ?? 0) < maxPerLine &&
        (colBlankCounts[cell.col] ?? 0) < maxPerLine
      ) {
        chosen.push(cell);
        rowBlankCounts[cell.row] = (rowBlankCounts[cell.row] ?? 0) + 1;
        colBlankCounts[cell.col] = (colBlankCounts[cell.col] ?? 0) + 1;
      }
    }

    for (const cell of chosen) {
      const targetRow = puzzle[cell.row];
      if (targetRow) targetRow[cell.col] = null;
    }

    return {
      levelNumber: idx + 1,
      size: spec.size,
      solution,
      puzzle,
      blankCount: chosen.length,
    };
  });
}

export interface MagicGridHintResult {
  readonly cell: MagicGridCell;
  readonly expectedValue: number;
  readonly message: string;
}

export function getMagicGridHint(
  level: Station2Level,
  currentGrid: readonly (readonly (number | null)[])[],
): MagicGridHintResult | null {
  for (let r = 0; r < level.size; r++) {
    for (let c = 0; c < level.size; c++) {
      const expected = level.solution[r]?.[c];
      const actual = currentGrid[r]?.[c] ?? null;
      if (expected !== undefined && actual !== expected) {
        return {
          cell: { row: r, col: c },
          expectedValue: expected,
          message: `در ردیف ${toPersianDigits(r + 1)} و ستون ${toPersianDigits(c + 1)}، عدد ${toPersianDigits(expected)} کم است تا هیچ عددی تکراری نباشد.`,
        };
      }
    }
  }
  return null;
}

/* ============================================================================
 * Station 3 — کارگاه ده‌تایی و یکی (Place Value, 6 Levels)
 * ========================================================================== */

export interface RegroupResult {
  readonly tens: number;
  readonly ones: number;
  readonly regroupedCount: number;
}

/**
 * Automatically converts every 10 ones into +1 ten (e.g., 1 ten + 13 ones -> 2 tens + 3 ones).
 */
export function regroupTensOnes(tens: number, ones: number): RegroupResult {
  const safeTens = Math.max(0, Math.trunc(tens));
  const safeOnes = Math.max(0, Math.trunc(ones));
  if (safeOnes < 10) {
    return { tens: safeTens, ones: safeOnes, regroupedCount: 0 };
  }
  const regroupedCount = Math.floor(safeOnes / 10);
  return {
    tens: safeTens + regroupedCount,
    ones: safeOnes % 10,
    regroupedCount,
  };
}

/**
 * Returns all valid sorted two-digit numbers (>= 10) constructible from two digit cards.
 */
export function getAllTwoDigitNumbersFromDigits(
  digitA: number,
  digitB: number,
  allowRepeat = true,
): number[] {
  const dA = Math.trunc(digitA);
  const dB = Math.trunc(digitB);
  if (dA < 0 || dA > 9 || dB < 0 || dB > 9) {
    throw new RangeError('Digit cards must be integers in 0..9.');
  }
  const results = new Set<number>();
  const pairs: Array<[number, number]> = allowRepeat
    ? [
        [dA, dA],
        [dA, dB],
        [dB, dA],
        [dB, dB],
      ]
    : [
        [dA, dB],
        [dB, dA],
      ];

  for (const [t, o] of pairs) {
    if (t >= 1) {
      results.add(t * 10 + o);
    }
  }
  return Array.from(results).sort((a, b) => a - b);
}

export type Station3Mode =
  | 'build-blocks'
  | 'build-blocks-regroup'
  | 'read-place-table'
  | 'number-to-words'
  | 'words-to-blocks'
  | 'two-digit-cards';

export interface Station3Level {
  readonly levelNumber: number;
  readonly mode: Station3Mode;
  readonly target: number;
  readonly initialTens: number;
  readonly initialOnes: number;
  readonly wordChoices?: readonly string[];
  readonly digitCards?: readonly [number, number];
  readonly expectedNumbers?: readonly number[];
}

export function generateStation3Levels(seed: number | string = 'island1-s3'): Station3Level[] {
  const rng = createRng(seed);

  const t1 = rng.nextInt(2, 4) * 10 + rng.nextInt(2, 8);
  const t2 = 20 + rng.nextInt(2, 5); // Starting at 1 ten + 8 ones -> adding 4..7 ones crosses 10!
  const t3 = rng.nextInt(3, 7) * 10 + rng.nextInt(1, 9);
  const t4 = rng.nextInt(2, 8) * 10 + rng.nextInt(1, 9);
  const t5 = rng.nextInt(4, 9) * 10 + rng.nextInt(1, 8);

  const wordDistractors = new Set<string>([numberToPersianWords(t4)]);
  const swapped = (t4 % 10) * 10 + Math.floor(t4 / 10);
  if (swapped >= 10 && swapped <= 99) wordDistractors.add(numberToPersianWords(swapped));
  for (const delta of rng.shuffle([-10, 10, -1, 1, 2, -2])) {
    if (wordDistractors.size >= 4) break;
    const cand = t4 + delta;
    if (cand >= 11 && cand <= 99) wordDistractors.add(numberToPersianWords(cand));
  }

  // Two distinct non-zero digit cards (classic example: 3 and 7)
  const cardPair: [number, number] = rng.pick([
    [3, 7],
    [2, 5],
    [4, 8],
    [3, 6],
  ]);

  return [
    {
      levelNumber: 1,
      mode: 'build-blocks',
      target: t1,
      initialTens: 0,
      initialOnes: 0,
    },
    {
      levelNumber: 2,
      mode: 'build-blocks-regroup',
      target: t2,
      initialTens: 1,
      initialOnes: 8,
    },
    {
      levelNumber: 3,
      mode: 'read-place-table',
      target: t3,
      initialTens: Math.floor(t3 / 10),
      initialOnes: t3 % 10,
    },
    {
      levelNumber: 4,
      mode: 'number-to-words',
      target: t4,
      initialTens: Math.floor(t4 / 10),
      initialOnes: t4 % 10,
      wordChoices: rng.shuffle(Array.from(wordDistractors)),
    },
    {
      levelNumber: 5,
      mode: 'words-to-blocks',
      target: t5,
      initialTens: 0,
      initialOnes: 0,
    },
    {
      levelNumber: 6,
      mode: 'two-digit-cards',
      target: cardPair[0] * 10 + cardPair[1],
      initialTens: 0,
      initialOnes: 0,
      digitCards: cardPair,
      expectedNumbers: getAllTwoDigitNumbersFromDigits(cardPair[0], cardPair[1], true),
    },
  ];
}

export function getStation3Hint(level: Station3Level): string {
  if (level.mode === 'two-digit-cards' && level.digitCards) {
    const [a, b] = level.digitCards;
    return `هر بار یکی از کارت‌های ${toPersianDigits(a)} یا ${toPersianDigits(b)} را در دهگان بگذار و بار دیگر هر دو را در یکان امتحان کن تا هر ۴ عدد را بسازی!`;
  }
  const tens = Math.floor(level.target / 10);
  const ones = level.target % 10;
  if (level.mode === 'build-blocks-regroup') {
    return `وقتی تعداد مکعب‌های یکی به ۱۰ برسد، خودشان با هم یک ستون ده‌تایی می‌سازند! هدف ما ${toPersianDigits(tens)} ده‌تایی و ${toPersianDigits(ones)} یکی است.`;
  }
  if (level.mode === 'number-to-words') {
    return `عدد ${toPersianDigits(level.target)} یعنی ${toPersianDigits(tens)} ده‌تایی و ${toPersianDigits(ones)} یکی: «${numberToPersianWords(level.target)}».`;
  }
  return `عدد ${toPersianDigits(level.target)} از ${toPersianDigits(tens)} ستون ده‌تایی و ${toPersianDigits(ones)} مکعب یکی ساخته می‌شود.`;
}

/* ============================================================================
 * Station 4 — برج چینه‌ها (Skip Counting 3,4,5,6,8 + Number Line, 6 Levels)
 * ========================================================================== */

/**
 * Generates an arithmetic skip-counting sequence (forward when step > 0, backward when step < 0).
 */
export function generateSkipSequence(start: number, step: number, length: number): number[] {
  if (!Number.isInteger(start) || !Number.isInteger(step) || step === 0) {
    throw new RangeError('generateSkipSequence requires integer start and non-zero integer step.');
  }
  if (!Number.isInteger(length) || length < 2) {
    throw new RangeError('generateSkipSequence requires integer length >= 2.');
  }
  return Array.from({ length }, (_, i) => start + i * step);
}

export type Station4Mode = 'tower' | 'number-line-forward' | 'number-line-backward';

export interface Station4Level {
  readonly levelNumber: number;
  readonly mode: Station4Mode;
  readonly step: number;
  readonly sequence: readonly number[];
  readonly blankIndices: readonly number[];
  readonly choicesByBlank: Record<number, readonly number[]>;
}

export function generateStation4Levels(seed: number | string = 'island1-s4'): Station4Level[] {
  const rng = createRng(seed);

  const makeChoices = (answer: number, stepMag: number): number[] => {
    const set = new Set<number>([answer]);
    const deltas = [stepMag, -stepMag, 1, -1, 2, -2, stepMag * 2];
    for (const d of rng.shuffle(deltas)) {
      if (set.size >= 4) break;
      const cand = answer + d;
      if (cand > 0 && cand <= 99) set.add(cand);
    }
    return rng.shuffle(Array.from(set));
  };

  const makeLevel = (
    levelNumber: number,
    mode: Station4Mode,
    start: number,
    step: number,
    length: number,
    blankIndices: readonly number[],
  ): Station4Level => {
    const sequence = generateSkipSequence(start, step, length);
    const choicesByBlank: Record<number, readonly number[]> = {};
    for (const idx of blankIndices) {
      const val = sequence[idx];
      if (val !== undefined) {
        choicesByBlank[idx] = makeChoices(val, Math.abs(step));
      }
    }
    return { levelNumber, mode, step, sequence, blankIndices, choicesByBlank };
  };

  const forwardStart5 = rng.pick([5, 10, 15]);
  const backwardStep = rng.pick([-5, -4]);
  const backwardStart = backwardStep === -5 ? rng.pick([30, 35, 40]) : rng.pick([24, 28, 32]);

  return [
    makeLevel(1, 'tower', 3, 3, 4, [2, 3]),
    makeLevel(2, 'tower', 4, 4, 4, [2, 3]),
    makeLevel(3, 'number-line-forward', forwardStart5, 5, 5, [3, 4]),
    makeLevel(4, 'tower', 6, 6, 4, [2, 3]),
    makeLevel(5, 'tower', 8, 8, 4, [2, 3]),
    makeLevel(6, 'number-line-backward', backwardStart, backwardStep, 5, [3, 4]),
  ];
}

export function getStation4Hint(level: Station4Level, blankIndex: number): string {
  const prev = level.sequence[blankIndex - 1];
  const expected = level.sequence[blankIndex];
  const absStep = Math.abs(level.step);
  if (prev === undefined || expected === undefined) {
    return `هر بار ${toPersianDigits(absStep)} تا ${level.step > 0 ? 'اضافه کن' : 'کم کن'}.`;
  }
  return level.step > 0
    ? `از ${toPersianDigits(prev)}، به اندازهٔ ${toPersianDigits(absStep)} تا جلو برو تا برسی به ${toPersianDigits(expected)}.`
    : `از ${toPersianDigits(prev)}، به اندازهٔ ${toPersianDigits(absStep)} تا عقب برگرد تا برسی به ${toPersianDigits(expected)}.`;
}

/* ============================================================================
 * Station 5 — کارآگاه رسم شکل و ساعت (3 Story Problems + 2 Clocks, 5 Levels)
 * ========================================================================== */

export type Station5Mode =
  | 'story-bundles'
  | 'story-hops'
  | 'story-boxes'
  | 'clock-read'
  | 'clock-set';

export interface Station5Level {
  readonly levelNumber: number;
  readonly mode: Station5Mode;
  readonly storyText: string;
  readonly expectedAnswer: number;
  // Story manipulative parameters
  readonly bundles?: number;
  readonly bundleSize?: number;
  readonly extraUnits?: number;
  readonly hopStart?: number;
  readonly hopStep?: number;
  readonly hopCount?: number;
  readonly boxCount?: number;
  readonly itemsPerBox?: number;
  // Clock parameters
  readonly targetHour?: number;
  readonly initialClockHour?: number;
  readonly choices?: readonly number[];
}

export function generateStation5Levels(seed: number | string = 'island1-s5'): Station5Level[] {
  const rng = createRng(seed);

  // Level 1: Story with 5-bundles + loose flowers
  const bundles = rng.nextInt(2, 3);
  const extra = rng.nextInt(2, 4);
  const total1 = bundles * 5 + extra;

  // Level 2: Story with forward hops on number line
  const hopStart = rng.nextInt(2, 6);
  const hopStep = rng.pick([3, 4, 5]);
  const hopCount = 3;
  const total2 = hopStart + hopStep * hopCount;

  // Level 3: Story with equal boxes of beads
  const boxCount = rng.nextInt(3, 4);
  const itemsPerBox = rng.nextInt(3, 4);
  const total3 = boxCount * itemsPerBox;

  // Level 4: Read whole-hour clock
  const readHour = rng.pick([2, 3, 4, 5, 7, 8, 9, 10]);
  const readChoicesSet = new Set<number>([readHour]);
  for (const offset of rng.shuffle([-2, -1, 1, 2, 3])) {
    if (readChoicesSet.size >= 4) break;
    const h = ((readHour - 1 + offset) % 12 + 12) % 12 + 1;
    readChoicesSet.add(h);
  }

  // Level 5: Set whole-hour clock
  const setHour = rng.pick([3, 5, 6, 8, 9, 11].filter((h) => h !== readHour));
  const initialClockHour = ((setHour + 4) % 12) + 1;

  const makeNumChoices = (target: number): number[] => {
    const set = new Set<number>([target]);
    for (const d of rng.shuffle([-3, -2, -1, 1, 2, 3, 4])) {
      if (set.size >= 4) break;
      const cand = target + d;
      if (cand > 1 && cand <= 40) set.add(cand);
    }
    return rng.shuffle(Array.from(set));
  };

  return [
    {
      levelNumber: 1,
      mode: 'story-bundles',
      storyText: `سارا در باغچه ${toPersianDigits(bundles)} دستهٔ ۵تایی گل و ${toPersianDigits(extra)} گل دیگر چید. با رسم مهره‌ها پیدا کن سارا چند گل دارد؟`,
      expectedAnswer: total1,
      bundles,
      bundleSize: 5,
      extraUnits: extra,
      choices: makeNumChoices(total1),
    },
    {
      levelNumber: 2,
      mode: 'story-hops',
      storyText: `خرگوش کوچولو روی عدد ${toPersianDigits(hopStart)} است و ${toPersianDigits(hopCount)} پرش ${toPersianDigits(hopStep)}تایی به جلو می‌پرد. روی محور بپر تا ببینی روی چه عددی می‌ایستد!`,
      expectedAnswer: total2,
      hopStart,
      hopStep,
      hopCount,
      choices: makeNumChoices(total2),
    },
    {
      levelNumber: 3,
      mode: 'story-boxes',
      storyText: `امیر در هر جعبه ${toPersianDigits(itemsPerBox)} مهرهٔ رنگی گذاشت. او ${toPersianDigits(boxCount)} جعبه دارد. روی هر جعبه بزن تا مهره‌ها را بکشی و جمع کل را پیدا کنی!`,
      expectedAnswer: total3,
      boxCount,
      itemsPerBox,
      choices: makeNumChoices(total3),
    },
    {
      levelNumber: 4,
      mode: 'clock-read',
      storyText: 'به عقربهٔ کوچک (قرمز) و عقربهٔ بزرگ (آبی روی ۱۲) نگاه کن. ساعت چند است؟',
      expectedAnswer: readHour,
      targetHour: readHour,
      choices: rng.shuffle(Array.from(readChoicesSet)),
    },
    {
      levelNumber: 5,
      mode: 'clock-set',
      storyText: `عقربهٔ کوچک ساعت را بچرخان یا روی عددش بزن تا ساعت ${toPersianDigits(setHour)} را نشان دهد!`,
      expectedAnswer: setHour,
      targetHour: setHour,
      initialClockHour,
    },
  ];
}

export function getStation5Hint(level: Station5Level): string {
  switch (level.mode) {
    case 'story-bundles':
      return `ابتدا ${toPersianDigits(level.bundles ?? 2)} دستهٔ ۵تایی و ${toPersianDigits(level.extraUnits ?? 2)} مهرهٔ تکی رسم کن؛ با شمارش پنج‌تاپنج‌تا به ${toPersianDigits(level.expectedAnswer)} می‌رسی.`;
    case 'story-hops':
      return `دکمهٔ «پرش خرگوش» را ${toPersianDigits(level.hopCount ?? 3)} بار بزن تا هر بار ${toPersianDigits(level.hopStep ?? 4)} تا جلو برود و روی ${toPersianDigits(level.expectedAnswer)} بایستد.`;
    case 'story-boxes':
      return `روی هر ${toPersianDigits(level.boxCount ?? 3)} جعبه بزن تا در هرکدام ${toPersianDigits(level.itemsPerBox ?? 3)} مهره بیفتد، سپس همه را با هم بشمار (${toPersianDigits(level.expectedAnswer)}).`;
    case 'clock-read':
      return `عقربهٔ بزرگ روی ۱۲ است؛ پس عددِ روبه‌روی عقربهٔ کوچک (قرمز) یعنی ساعت ${toPersianDigits(level.expectedAnswer)} پاسخ ماست.`;
    case 'clock-set':
      return `روی عدد ${toPersianDigits(level.expectedAnswer)} روی صفحهٔ ساعت بزن یا عقربهٔ قرمز را تا ${toPersianDigits(level.expectedAnswer)} بچرخان.`;
  }
}
