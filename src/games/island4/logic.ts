/**
 * Pure, DOM-free deterministic logic for Island 4 ("عددهای سه رقمی و بازار سکه‌ها").
 * Reuses `numberToPersianWords` from `src/core/persian.ts` and `addElapsedTime` from clock-widget.
 */

import { createRng } from '../../core/rng.js';
import { numberToPersianWords, toPersianDigits } from '../../core/persian.js';
import {
  addElapsedTime,
  formatClockLabel,
  formatDigitalTimePersian,
  formatElapsedDurationFa,
  type ClockTime,
} from '../../engine/clock-widget.js';

export type Island4StationId = 1 | 2 | 3 | 4 | 5;

export interface Island4StationMeta {
  readonly id: Island4StationId;
  readonly title: string;
  readonly subtitle: string;
  readonly skillId: string;
  readonly skillLabel: string;
  readonly totalLevels: number;
  readonly color: string;
  readonly surface: string;
}

export const ISLAND4_STATIONS: readonly Island4StationMeta[] = [
  {
    id: 1,
    title: 'صرافی سکه‌ها و کامل‌کننده‌های ۱۰۰',
    subtitle: 'تبدیل سکه‌های ۱، ۱۰ و ۱۰۰ ریالی، مکمل‌های ۱۰۰ و ساخت مبلغ',
    skillId: 'island4-coins-100',
    skillLabel: 'سکه‌های ریالی و مکمل‌های ۱۰۰',
    totalLevels: 5,
    color: '#d97706',
    surface: '#fffbeb',
  },
  {
    id: 2,
    title: 'چرتکه و کارخانهٔ صدتایی‌ها',
    subtitle: 'چرتکهٔ سه‌میله‌ای، تبدیل خودکار، صفر میانی/یکان و حروف فارسی',
    skillId: 'island4-abacus-3d',
    skillLabel: 'چرتکه و ارزش مکانی سه‌رقمی',
    totalLevels: 6,
    color: '#0288d1',
    surface: '#f0f9ff',
  },
  {
    id: 3,
    title: 'محور صدتایی‌ها و تقریب سه‌رقمی',
    subtitle: 'الگوهای یکی، ده‌تا و صدتا + تقریب با حذف یکان، دهگان و نزدیک‌ترین ده‌تایی',
    skillId: 'island4-axis-round',
    skillLabel: 'الگو و تقریب اعداد سه‌رقمی',
    totalLevels: 5,
    color: '#10b981',
    surface: '#ecfdf5',
  },
  {
    id: 4,
    title: 'پل عبور از ۱۰۰',
    subtitle: 'جمع و تفریق روی مرز ۱۰۰، صدتایی‌های کامل و مسائل امتیازی',
    skillId: 'island4-bridge-100',
    skillLabel: 'عبور از ۱۰۰ و جمع/تفریق صدتایی',
    totalLevels: 6,
    color: '#e11d48',
    surface: '#fff1f2',
  },
  {
    id: 5,
    title: 'کارآگاه حذف حالت‌ها و ساعت گذشت زمان',
    subtitle: 'ساخت عددهای سه‌رقمی (با شرط صفر)، حذف نامطلوب‌ها و ساعت سطح ۴',
    skillId: 'island4-filter-clock4',
    skillLabel: 'حذف حالت‌های نامطلوب و گذشت زمان',
    totalLevels: 5,
    color: '#7c3aed',
    surface: '#f5f3ff',
  },
] as const;

export const getIsland4StationMeta = (id: Island4StationId): Island4StationMeta =>
  ISLAND4_STATIONS[id - 1] ?? ISLAND4_STATIONS[0]!;

export const evaluateI4Attempt = (
  mistakes: number,
  ok: boolean,
): { readonly outcome: 'correct' | 'gentle-retry' | 'guided-hint'; readonly nextMistakes: number } =>
  ok
    ? { outcome: 'correct', nextMistakes: mistakes }
    : { outcome: mistakes + 1 === 1 ? 'gentle-retry' : 'guided-hint', nextMistakes: mistakes + 1 };

export const computeI4StationStars = (total: number, mistakes: number): 1 | 2 | 3 =>
  mistakes <= 1 ? 3 : mistakes <= Math.max(3, Math.ceil(total * 0.8)) ? 2 : 1;

const makeNumChoices = (
  rng: ReturnType<typeof createRng>,
  ans: number,
  deltas: readonly number[],
  min = 0,
  max = 999,
): number[] => {
  const set = new Set<number>([ans]);
  for (const d of rng.shuffle(deltas)) {
    if (set.size >= 4) break;
    const c = ans + d;
    if (c >= min && c <= max) set.add(c);
  }
  return rng.shuffle(Array.from(set));
};

/* ===== Station 1: Coins & 100-Complements ===== */
export interface CoinBag {
  readonly c1: number;
  readonly c10: number;
  readonly c50: number;
  readonly c100: number;
}

export function exchangeCoins(bag: { c1: number; c10: number; c100: number }): {
  readonly c1: number;
  readonly c10: number;
  readonly c100: number;
  readonly swapsTo10: number;
  readonly swapsTo100: number;
} {
  let c1 = Math.max(0, Math.trunc(bag.c1));
  let c10 = Math.max(0, Math.trunc(bag.c10));
  let c100 = Math.max(0, Math.trunc(bag.c100));
  const swapsTo10 = Math.floor(c1 / 10);
  c1 %= 10;
  c10 += swapsTo10;
  const swapsTo100 = Math.floor(c10 / 10);
  c10 %= 10;
  c100 += swapsTo100;
  return { c1, c10, c100, swapsTo10, swapsTo100 };
}

export const calculateCoinTotal = (b: Partial<CoinBag>): number =>
  (b.c1 ?? 0) + (b.c10 ?? 0) * 10 + (b.c50 ?? 0) * 50 + (b.c100 ?? 0) * 100;

export interface I4S1Level {
  readonly levelNumber: number;
  readonly mode: 'exchange-1-10' | 'exchange-10-100' | 'count-coins' | 'complement-100' | 'build-50-100';
  readonly promptText: string;
  readonly target: number;
  readonly initBag: CoinBag;
  readonly eqExpr?: string;
  readonly choices?: readonly number[];
}

export function generateI4S1Levels(seed: number | string = 'i4-s1'): I4S1Level[] {
  const rng = createRng(seed);
  const t1 = 10 + rng.nextInt(2, 5);
  const t2 = 100 + rng.pick([10, 20, 30]);
  const c100 = rng.nextInt(1, 3);
  const c10 = rng.nextInt(2, 6);
  const c1 = rng.nextInt(1, 8);
  const countVal = c100 * 100 + c10 * 10 + c1;
  const compA = rng.pick([20, 30, 40, 60, 70]);
  const isSubComp = rng.nextBool(0.5);
  const compAns = 100 - compA;
  const buildAmt = rng.pick([250, 300, 350, 400]);

  return [
    {
      levelNumber: 1,
      mode: 'exchange-1-10',
      promptText: `در صرافی سکهٔ ۱ ریالی اضافه کن تا مبلغ ${toPersianDigits(t1)} ریال ساخته شود و تبدیل ۱۰ سکهٔ ۱ به ۱ سکهٔ ۱۰ را ببینی!`,
      target: t1,
      initBag: { c1: 8, c10: 0, c50: 0, c100: 0 },
    },
    {
      levelNumber: 2,
      mode: 'exchange-10-100',
      promptText: `سکهٔ ۱۰ ریالی اضافه کن تا مبلغ ${toPersianDigits(t2)} ریال ساخته شود (۱۰ سکهٔ ۱۰ = ۱ سکهٔ ۱۰۰)!`,
      target: t2,
      initBag: { c1: 0, c10: 8, c50: 0, c100: 0 },
    },
    {
      levelNumber: 3,
      mode: 'count-coins',
      promptText: 'ارزش کل این سکه‌های صدتایی، ده‌تایی و یکی چند ریال است؟',
      target: countVal,
      initBag: { c1, c10, c50: 0, c100 },
      choices: makeNumChoices(rng, countVal, [10, -10, 100, -100, 1, -1], 100, 999),
    },
    {
      levelNumber: 4,
      mode: 'complement-100',
      promptText: 'کامل‌کنندهٔ ۱۰۰ را روی نوار ببین و جای خالی را پیدا کن:',
      target: compAns,
      initBag: { c1: 0, c10: compA / 10, c50: 0, c100: 0 },
      eqExpr: isSubComp ? `100 - ${compA} = □` : `${compA} + □ = 100`,
      choices: makeNumChoices(rng, compAns, [10, -10, 20, -20], 10, 90),
    },
    {
      levelNumber: 5,
      mode: 'build-50-100',
      promptText: `با سکه‌های ۱۰۰ ریالی و ۵۰ ریالی دقیقاً ${toPersianDigits(buildAmt)} ریال بساز!`,
      target: buildAmt,
      initBag: { c1: 0, c10: 0, c50: 0, c100: 0 },
    },
  ];
}

export const getI4S1Hint = (l: I4S1Level): string =>
  l.mode === 'complement-100'
    ? `نوار ۱۰۰ را ببین: ${toPersianDigits(100 - l.target)} + ${toPersianDigits(l.target)} = ۱۰۰.`
    : l.mode === 'build-50-100'
      ? `هر دو سکهٔ ۵۰ ریالی یک ۱۰۰ ریالی است؛ هدف ما ${toPersianDigits(l.target)} ریال است.`
      : `هر ۱۰ سکهٔ کوچک تبدیل به ۱ سکهٔ بزرگ‌تر می‌شود تا برسی به ${toPersianDigits(l.target)} ریال.`;

/* ===== Station 2: 3-Rod Abacus & Hundreds Factory ===== */
export interface Place3 {
  readonly hundreds: number;
  readonly tens: number;
  readonly ones: number;
  readonly regroupedTo10: number;
  readonly regroupedTo100: number;
}

export function regroupThreeDigit(h: number, t: number, o: number): Place3 {
  let ones = Math.max(0, Math.trunc(o));
  let tens = Math.max(0, Math.trunc(t));
  let hundreds = Math.max(0, Math.trunc(h));
  const regroupedTo10 = Math.floor(ones / 10);
  ones %= 10;
  tens += regroupedTo10;
  const regroupedTo100 = Math.floor(tens / 10);
  tens %= 10;
  hundreds += regroupedTo100;
  return { hundreds, tens, ones, regroupedTo10, regroupedTo100 };
}

export function expandThreeDigit(n: number): {
  readonly hundreds: number;
  readonly tens: number;
  readonly ones: number;
  readonly expr: string;
} {
  const safe = Math.max(0, Math.min(999, Math.trunc(n)));
  const h = Math.floor(safe / 100) * 100;
  const t = Math.floor((safe % 100) / 10) * 10;
  const o = safe % 10;
  return { hundreds: h, tens: t, ones: o, expr: `${h} + ${t} + ${o} = ${safe}` };
}

export interface I4S2Level {
  readonly levelNumber: number;
  readonly mode: 'build-zero-tens' | 'build-zero-ones' | 'build-regroup' | 'expanded-form' | 'num-to-words' | 'words-to-abacus';
  readonly target: number;
  readonly initH: number;
  readonly initT: number;
  readonly initO: number;
  readonly promptText: string;
  readonly exprChoices?: readonly string[];
  readonly wordChoices?: readonly string[];
}

export function generateI4S2Levels(seed: number | string = 'i4-s2'): I4S2Level[] {
  const rng = createRng(seed);
  const zeroTens = rng.pick([205, 409, 709, 304, 608]);
  const zeroOnes = rng.pick([250, 300, 460, 520, 700]);
  const regroupTarget = 100 + rng.nextInt(1, 5);
  const expNum = rng.nextInt(2, 8) * 100 + rng.nextInt(1, 9) * 10 + rng.nextInt(1, 9);
  const wordNum = rng.pick([205, 409, 340, 564, 709, 812]);
  const buildWordNum = rng.pick([306, 409, 520, 205, 614].filter((n) => n !== wordNum));

  const expChoicesSet = new Set<string>([expandThreeDigit(expNum).expr]);
  const ex = expandThreeDigit(expNum);
  const altNums = [
    expNum + 10,
    expNum - 10,
    (ex.ones * 100) + ex.tens + (ex.hundreds / 100),
    expNum + 100,
    expNum - 100,
  ];
  for (const a of rng.shuffle(altNums)) {
    if (expChoicesSet.size >= 4) break;
    if (a >= 100 && a <= 999) {
      const ae = expandThreeDigit(a);
      expChoicesSet.add(`${ae.hundreds} + ${ae.tens} + ${ae.ones} = ${expNum}`);
    }
  }

  const wordSet = new Set<string>([numberToPersianWords(wordNum)]);
  for (const d of rng.shuffle([-10, 10, 100, -100, 1, -1, 9, -9])) {
    if (wordSet.size >= 4) break;
    const c = wordNum + d;
    if (c >= 100 && c <= 999) wordSet.add(numberToPersianWords(c));
  }

  return [
    {
      levelNumber: 1,
      mode: 'build-zero-tens',
      target: zeroTens,
      initH: 0,
      initT: 0,
      initO: 0,
      promptText: `عدد ${toPersianDigits(zeroTens)} را روی چرتکه بساز! (به صفرِ میلهٔ دهگان دقت کن)`,
    },
    {
      levelNumber: 2,
      mode: 'build-zero-ones',
      target: zeroOnes,
      initH: 0,
      initT: 0,
      initO: 0,
      promptText: `عدد ${toPersianDigits(zeroOnes)} را روی چرتکه و تختهٔ صدتایی‌ها بساز!`,
    },
    {
      levelNumber: 3,
      mode: 'build-regroup',
      target: regroupTarget,
      initH: 0,
      initT: 9,
      initO: 8,
      promptText: `الان ۹۸ روی چرتکه است! آن‌قدر یکی اضافه کن تا تبدیل آبشاری به ${toPersianDigits(regroupTarget)} را ببینی!`,
    },
    {
      levelNumber: 4,
      mode: 'expanded-form',
      target: expNum,
      initH: Math.floor(expNum / 100),
      initT: Math.floor((expNum % 100) / 10),
      initO: expNum % 10,
      promptText: `شکل بازشدهٔ درستِ عدد ${toPersianDigits(expNum)} کدام است؟`,
      exprChoices: rng.shuffle(Array.from(expChoicesSet)),
    },
    {
      levelNumber: 5,
      mode: 'num-to-words',
      target: wordNum,
      initH: Math.floor(wordNum / 100),
      initT: Math.floor((wordNum % 100) / 10),
      initO: wordNum % 10,
      promptText: `عدد ${toPersianDigits(wordNum)} به حروف چگونه خوانده می‌شود؟`,
      wordChoices: rng.shuffle(Array.from(wordSet)),
    },
    {
      levelNumber: 6,
      mode: 'words-to-abacus',
      target: buildWordNum,
      initH: 0,
      initT: 0,
      initO: 0,
      promptText: `این عدد را بخوان و روی چرتکه بساز: «${numberToPersianWords(buildWordNum)}»`,
    },
  ];
}

export const getI4S2Hint = (l: I4S2Level): string => {
  const h = Math.floor(l.target / 100);
  const t = Math.floor((l.target % 100) / 10);
  const o = l.target % 10;
  return `عدد ${toPersianDigits(l.target)} («${numberToPersianWords(l.target)}»): ${toPersianDigits(h)} صدتایی، ${toPersianDigits(t)} ده‌تایی و ${toPersianDigits(o)} یکی.`;
};

/* ===== Station 3: Hundreds Axis & 3-Digit Rounding ===== */
export const truncateOnes = (n: number): number => Math.floor(n / 10) * 10;
export const truncateTensAndOnes = (n: number): number => Math.floor(n / 100) * 100;
export const nearestTenThreeDigit = (n: number): number => Math.floor((n + 5) / 10) * 10;

export interface I4S3Level {
  readonly levelNumber: number;
  readonly mode: 'axis-pattern' | 'round-drop-ones' | 'round-drop-tens-ones' | 'round-nearest-ten';
  readonly methodBadge: string;
  readonly promptText: string;
  readonly sequence?: readonly number[];
  readonly step?: number;
  readonly value?: number;
  readonly target: number;
  readonly choices: readonly number[];
}

export function generateI4S3Levels(seed: number | string = 'i4-s3'): I4S3Level[] {
  const rng = createRng(seed);

  const s1 = rng.nextInt(103, 108);
  const seq1 = Array.from({ length: 5 }, (_, i) => s1 + i);

  const use100 = rng.nextBool(0.5);
  const step2 = use100 ? 100 : 10;
  const start2 = use100 ? rng.pick([200, 300, 400]) : rng.pick([230, 250, 270]);
  const seq2 = Array.from({ length: 5 }, (_, i) => start2 + i * step2);

  const drop1Val = rng.pick([731, 596, 483, 629, 854]);
  const drop2Val = rng.pick([124, 417, 682, 349, 576]);
  const nearVal = rng.pick([278, 342, 617, 463, 829]);
  const nearLo = truncateOnes(nearVal);
  const nearHi = nearLo + 10;

  return [
    {
      levelNumber: 1,
      mode: 'axis-pattern',
      methodBadge: 'الگوی یکی‌یکی',
      promptText: 'روی محور اعداد، یکی‌یکی جلو برو و عدد جای خالی را پیدا کن:',
      sequence: seq1,
      step: 1,
      target: seq1[4]!,
      choices: makeNumChoices(rng, seq1[4]!, [-2, -1, 1, 2, 10], 100, 120),
    },
    {
      levelNumber: 2,
      mode: 'axis-pattern',
      methodBadge: use100 ? 'الگوی صدتاصدتا' : 'الگوی ده‌تاده‌تا',
      promptText: use100
        ? 'صدتاصدتا جلو برو و جای خالی روی محور را کامل کن:'
        : 'ده‌تاده‌تا جلو برو و جای خالی روی محور را کامل کن:',
      sequence: seq2,
      step: step2,
      target: seq2[4]!,
      choices: makeNumChoices(rng, seq2[4]!, [-step2, step2, -2 * step2, 2 * step2], 100, 999),
    },
    {
      levelNumber: 3,
      mode: 'round-drop-ones',
      methodBadge: 'روش: حذف یکان',
      promptText: `عدد ${toPersianDigits(drop1Val)} را با روش «حذف یکان» تقریب بزن!`,
      value: drop1Val,
      target: truncateOnes(drop1Val),
      choices: makeNumChoices(
        rng,
        truncateOnes(drop1Val),
        [10, -10, 1, -truncateOnes(drop1Val) + truncateTensAndOnes(drop1Val)],
        100,
        990,
      ),
    },
    {
      levelNumber: 4,
      mode: 'round-drop-tens-ones',
      methodBadge: 'روش: حذف یکان و دهگان',
      promptText: `عدد ${toPersianDigits(drop2Val)} را با روش «حذف یکان و دهگان» تقریب بزن!`,
      value: drop2Val,
      target: truncateTensAndOnes(drop2Val),
      choices: makeNumChoices(rng, truncateTensAndOnes(drop2Val), [100, -100, 200, 10], 100, 900),
    },
    {
      levelNumber: 5,
      mode: 'round-nearest-ten',
      methodBadge: 'روش: نزدیک‌ترین ده‌تایی',
      promptText: `روی محور ببین عدد ${toPersianDigits(nearVal)} به کدام ده‌تایی نزدیک‌تر است؟`,
      value: nearVal,
      target: nearestTenThreeDigit(nearVal),
      choices: rng.shuffle([nearLo, nearHi]),
    },
  ];
}

export const getI4S3Hint = (l: I4S3Level): string =>
  l.mode === 'round-drop-ones'
    ? `در «حذف یکان»، رقم یکان را صفر می‌کنیم: ${toPersianDigits(l.value ?? 0)} ← ${toPersianDigits(l.target)}.`
    : l.mode === 'round-drop-tens-ones'
      ? `در «حذف یکان و دهگان»، هر دو رقم یکان و دهگان را صفر می‌کنیم: ${toPersianDigits(l.value ?? 0)} ← ${toPersianDigits(l.target)}.`
      : l.mode === 'round-nearest-ten'
        ? `فاصلهٔ ${toPersianDigits(l.value ?? 0)} تا ${toPersianDigits(l.target)} روی محور کمتر است!`
        : `هر قدم +${toPersianDigits(l.step ?? 1)} است؛ عدد آخر می‌شود ${toPersianDigits(l.target)}.`;

/* ===== Station 4: Bridge Across 100 ===== */
export interface BridgePlan {
  readonly a: number;
  readonly b: number;
  readonly op: '+' | '-';
  readonly toHundred: number;
  readonly rest: number;
  readonly result: number;
}

export function bridgeHundredPlan(a: number, b: number, op: '+' | '-'): BridgePlan {
  const result = op === '+' ? a + b : a - b;
  const toHundred = Math.abs(100 - a);
  const rest = Math.max(0, b - toHundred);
  return { a, b, op, toHundred, rest, result };
}

export interface I4S4Level {
  readonly levelNumber: number;
  readonly mode: 'bridge' | 'hundreds' | 'story';
  readonly promptText: string;
  readonly plan: BridgePlan;
  readonly choices: readonly number[];
}

export function generateI4S4Levels(seed: number | string = 'i4-s4'): I4S4Level[] {
  const rng = createRng(seed);

  const b1 = bridgeHundredPlan(rng.pick([97, 98, 96]), rng.pick([5, 6, 7]), '+');
  const b2 = bridgeHundredPlan(rng.pick([93, 94, 95]), rng.pick([8, 9]), '+');
  const b3 = bridgeHundredPlan(rng.pick([105, 104, 102]), rng.pick([7, 8, 9]), '-');

  const hA = rng.pick([200, 300, 400]);
  const hB = rng.pick([200, 300, 500]);
  const hAdd = bridgeHundredPlan(hA, hB, '+');

  const hSubA = rng.pick([700, 800, 900]);
  const hSubB = rng.pick([300, 400, 500]);
  const hSub = bridgeHundredPlan(hSubA, hSubB, '-');

  const stA = rng.pick([96, 97, 98]);
  const stB = rng.pick([6, 7, 8]);
  const stPlan = bridgeHundredPlan(stA, stB, '+');

  return [
    {
      levelNumber: 1,
      mode: 'bridge',
      promptText: 'روی پل عبور از ۱۰۰ بپر: اول تا ۱۰۰ برو و بعد باقی‌مانده را اضافه کن!',
      plan: b1,
      choices: makeNumChoices(rng, b1.result, [-1, 1, -2, 2, 10], 90, 115),
    },
    {
      levelNumber: 2,
      mode: 'bridge',
      promptText: 'یک عبور دیگر از مرز ۱۰۰! با محور ۹۰ تا ۱۱۰ حاصل را پیدا کن:',
      plan: b2,
      choices: makeNumChoices(rng, b2.result, [-1, 1, -2, 2, 10], 90, 115),
    },
    {
      levelNumber: 3,
      mode: 'bridge',
      promptText: 'حالا عقب برگرد! از بالای ۱۰۰، اول به ۱۰۰ برگرد و بعد بقیه را کم کن:',
      plan: b3,
      choices: makeNumChoices(rng, b3.result, [-1, 1, -2, 2, -10], 85, 105),
    },
    {
      levelNumber: 4,
      mode: 'hundreds',
      promptText: 'صدتایی‌های کامل را مثل واحدهای ساده با هم جمع بزن:',
      plan: hAdd,
      choices: makeNumChoices(rng, hAdd.result, [100, -100, 200, -200], 100, 900),
    },
    {
      levelNumber: 5,
      mode: 'hundreds',
      promptText: 'تفریق صدتایی‌های کامل را حساب کن:',
      plan: hSub,
      choices: makeNumChoices(rng, hSub.result, [100, -100, 200, -200], 100, 800),
    },
    {
      levelNumber: 6,
      mode: 'story',
      promptText: `نازنین در مسابقه ${toPersianDigits(stA)} امتیاز داشت و در مرحلهٔ آخر ${toPersianDigits(stB)} امتیاز دیگر گرفت. امتیاز کل او چند شد؟`,
      plan: stPlan,
      choices: makeNumChoices(rng, stPlan.result, [-1, 1, -2, 2, 10], 95, 115),
    },
  ];
}

export const getI4S4Hint = (l: I4S4Level): string =>
  l.mode === 'hundreds'
    ? `${toPersianDigits(l.plan.a / 100)} صدتایی ${l.plan.op === '+' ? 'به اضافهٔ' : 'منهای'} ${toPersianDigits(l.plan.b / 100)} صدتایی = ${toPersianDigits(l.plan.result)}.`
    : l.plan.op === '+'
      ? `از ${toPersianDigits(l.plan.a)}، اول +${toPersianDigits(l.plan.toHundred)} تا ۱۰۰ و بعد +${toPersianDigits(l.plan.rest)} تا ${toPersianDigits(l.plan.result)}!`
      : `از ${toPersianDigits(l.plan.a)}، اول −${toPersianDigits(l.plan.toHundred)} تا ۱۰۰ و بعد −${toPersianDigits(l.plan.rest)} تا ${toPersianDigits(l.plan.result)}!`;

/* ===== Station 5: Elimination Strategy & Clock Level 4 (Elapsed Time) ===== */
export function generateValidThreeDigitNumbers(d1: number, d2: number, d3: number): number[] {
  const digits = [d1, d2, d3];
  const out = new Set<number>();
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (j === i) continue;
      for (let k = 0; k < 3; k++) {
        if (k === i || k === j) continue;
        const h = digits[i]!;
        if (h === 0) continue; // Zero cannot occupy the hundreds place!
        out.add(h * 100 + digits[j]! * 10 + digits[k]!);
      }
    }
  }
  return Array.from(out).sort((a, b) => a - b);
}

export type FilterRuleKind = 'smallest' | 'ones-lt-tens' | 'ones-plus-h-eq-t' | 'ones-eq';

export function filterThreeDigitNumbers(
  nums: readonly number[],
  rule: FilterRuleKind,
  targetOnes?: number,
): number[] {
  if (rule === 'smallest') {
    const minVal = Math.min(...nums);
    return nums.filter((n) => n === minVal);
  }
  return nums.filter((n) => {
    const h = Math.floor(n / 100);
    const t = Math.floor((n % 100) / 10);
    const o = n % 10;
    if (rule === 'ones-lt-tens') return o < t;
    if (rule === 'ones-plus-h-eq-t') return o + h === t;
    return o === (targetOnes ?? 0);
  });
}

export interface I4S5Level {
  readonly levelNumber: number;
  readonly mode: 'build-with-zero' | 'eliminate-filter' | 'clock-elapsed-read' | 'clock-elapsed-set';
  readonly promptText: string;
  readonly cards?: readonly [number, number, number];
  readonly validNumbers?: readonly number[];
  readonly matchedNumbers?: readonly number[];
  readonly ruleDesc?: string;
  readonly startTime?: ClockTime;
  readonly elapsedMinutes?: number;
  readonly targetTime?: ClockTime;
  readonly clockChoices?: readonly ClockTime[];
}

export function generateI4S5Levels(seed: number | string = 'i4-s5'): I4S5Level[] {
  const rng = createRng(seed);

  const nonZeroPair: [number, number] = rng.pick([
    [3, 7],
    [2, 5],
    [4, 6],
    [3, 8],
  ]);
  const cards1: [number, number, number] = [0, nonZeroPair[0], nonZeroPair[1]];
  const valid1 = generateValidThreeDigitNumbers(cards1[0], cards1[1], cards1[2]);

  // Level 2: Elimination with rule (ones < tens) or (ones === specific)
  const cards2: [number, number, number] = [0, nonZeroPair[0], nonZeroPair[1]];
  const valid2 = generateValidThreeDigitNumbers(cards2[0], cards2[1], cards2[2]);
  const useOnesLt = rng.nextBool(0.5);
  const targetOne = nonZeroPair[0];
  const matched2 = useOnesLt
    ? filterThreeDigitNumbers(valid2, 'ones-lt-tens')
    : filterThreeDigitNumbers(valid2, 'ones-eq', targetOne);

  // Level 3: Rule (ones + hundreds === tens) using e.g. 2, 5, 3 (2+3=5 -> 253, 352)
  const triple3: [number, number, number] = rng.pick([
    [2, 5, 3],
    [1, 5, 4],
    [2, 6, 4],
    [3, 7, 4],
  ]);
  const valid3 = generateValidThreeDigitNumbers(triple3[0], triple3[1], triple3[2]);
  const matched3 = filterThreeDigitNumbers(valid3, 'ones-plus-h-eq-t');

  // Level 4: Elapsed time READ (e.g. 10 min after 10:05, 15 min after 7:45)
  const readScenario = rng.pick([
    { start: { hour: 10, minute: 5 }, delta: 10 },
    { start: { hour: 7, minute: 45 }, delta: 15 },
    { start: { hour: 4, minute: 20 }, delta: 15 },
  ]);
  const readTarget = addElapsedTime(readScenario.start, readScenario.delta);
  const rChoices: ClockTime[] = [readTarget];
  for (const dm of rng.shuffle([-5, 5, 10, 15, -10, 60])) {
    if (rChoices.length >= 4) break;
    const alt = addElapsedTime(readTarget, dm);
    if (!rChoices.some((c) => c.hour === alt.hour && c.minute === alt.minute)) rChoices.push(alt);
  }

  // Level 5: Elapsed time SET (e.g. 30 min after 3:30 -> 4:00, 15 min after 6:45 -> 7:00)
  const setScenario = rng.pick([
    { start: { hour: 3, minute: 30 }, delta: 30 },
    { start: { hour: 6, minute: 45 }, delta: 15 },
    { start: { hour: 9, minute: 15 }, delta: 30 },
  ]);
  const setTarget = addElapsedTime(setScenario.start, setScenario.delta);

  return [
    {
      levelNumber: 1,
      mode: 'build-with-zero',
      promptText: `با ۳ کارت ${toPersianDigits(cards1[0])}، ${toPersianDigits(cards1[1])} و ${toPersianDigits(cards1[2])} همهٔ ۴ عدد سه‌رقمی ممکن را بساز! (صفر نمی‌تواند در صدگان باشد)`,
      cards: cards1,
      validNumbers: valid1,
      matchedNumbers: valid1,
    },
    {
      levelNumber: 2,
      mode: 'eliminate-filter',
      promptText: useOnesLt
        ? 'از میان عددهای زیر، آن‌هایی را نگه دار که «رقم یکانشان کوچک‌تر از دهگان» است و بقیه را خط بزن!'
        : `از میان عددهای زیر، فقط آن‌هایی را انتخاب کن که «رقم یکانشان برابر ${toPersianDigits(targetOne)}» است!`,
      cards: cards2,
      validNumbers: valid2,
      matchedNumbers: matched2,
      ruleDesc: useOnesLt ? 'یکان < دهگان' : `یکان = ${toPersianDigits(targetOne)}`,
    },
    {
      levelNumber: 3,
      mode: 'eliminate-filter',
      promptText: 'کارآگاه باش! فقط عددهایی را انتخاب کن که «جمع یکان و صدگانشان برابر دهگان» باشد:',
      cards: triple3,
      validNumbers: valid3,
      matchedNumbers: matched3,
      ruleDesc: 'یکان + صدگان = دهگان',
    },
    {
      levelNumber: 4,
      mode: 'clock-elapsed-read',
      promptText: `ساعت شروع روی تصویر ${formatClockLabel(readScenario.start.hour, readScenario.start.minute)} است. ${formatElapsedDurationFa(readScenario.delta)} بعد، ساعت چند می‌شود؟`,
      startTime: readScenario.start,
      elapsedMinutes: readScenario.delta,
      targetTime: readTarget,
      clockChoices: rng.shuffle(rChoices),
    },
    {
      levelNumber: 5,
      mode: 'clock-elapsed-set',
      promptText: `عقربه‌های خاکستری ساعت شروع (${formatDigitalTimePersian(setScenario.start.hour, setScenario.start.minute)}) را نشان می‌دهند. عقربه‌ها را برای «${formatElapsedDurationFa(setScenario.delta)} بعد» تنظیم کن!`,
      startTime: setScenario.start,
      elapsedMinutes: setScenario.delta,
      targetTime: setTarget,
    },
  ];
}

export const getI4S5Hint = (l: I4S5Level): string =>
  l.mode === 'build-with-zero'
    ? 'صفر را هرگز در صدگان نگذار؛ فقط ۲ رقم دیگر می‌توانند صدگان شوند، پس دقیقاً ۴ عدد سه‌رقمی داریم.'
    : l.mode === 'eliminate-filter'
      ? `عددهایی که شرط «${l.ruleDesc ?? ''}» را دارند این‌ها هستند: ${(l.matchedNumbers ?? []).map(toPersianDigits).join('، ')}.`
      : l.targetTime
        ? `از ساعت شروع به اندازهٔ ${formatElapsedDurationFa(l.elapsedMinutes ?? 15)} جلو برو تا برسی به ${formatClockLabel(l.targetTime.hour, l.targetTime.minute)} (${formatDigitalTimePersian(l.targetTime.hour, l.targetTime.minute)}).`
        : 'دقت کن و قدم‌به‌قدم جلو برو!';
