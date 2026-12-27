/**
 * Pure, DOM-free deterministic logic for Island 7 ("کسر و احتمال").
 * Aligned with Iranian Grade 2 Chapter 7:
 * 1) Equal vs unequal parts & cutting shapes (2..6 equal parts)
 * 2) Reading & building simple fractions with Persian names + MathML Core
 * 3) Comparing visual fraction bars (<, =, >)
 * 4) Probability spinner & marble bag (حتمی / ممکن / غیرممکن & more/less/equal chance)
 * 5) Chapter 7 problem-solving strategy: "حل مسئلهٔ ساده‌تر" (simpler numbers/cases, 1/4 clock, bag size)
 */

import { createRng } from '../../core/rng.js';
import { toPersianDigits } from '../../core/persian.js';

export type Island7StationId = 1 | 2 | 3 | 4 | 5;

export interface Island7StationMeta {
  readonly id: Island7StationId;
  readonly title: string;
  readonly subtitle: string;
  readonly skillId: string;
  readonly skillLabel: string;
  readonly totalLevels: number;
  readonly color: string;
  readonly surface: string;
}

export const ISLAND7_STATIONS: readonly Island7StationMeta[] = [
  {
    id: 1,
    title: 'کارگاه قسمت‌های مساوی',
    subtitle: 'تشخیص تقسیم مساوی از نامساوی و برش دایره، مستطیل و نوار',
    skillId: 'island7-equal-parts',
    skillLabel: 'تقسیم به قسمت‌های مساوی',
    totalLevels: 5,
    color: '#ef6c00',
    surface: '#fff4ea',
  },
  {
    id: 2,
    title: 'شیرینی‌فروشی کسرها',
    subtitle: 'رنگ‌آمیزی برش‌ها و خواندن کسر با نام فارسی و نماد کسری',
    skillId: 'island7-fractions',
    skillLabel: 'ساخت و خواندن کسر ساده',
    totalLevels: 6,
    color: '#d81b60',
    surface: '#fff0f6',
  },
  {
    id: 3,
    title: 'مقایسه و ترازوی کسرها',
    subtitle: 'مقایسهٔ تصویری دو نوار کسری هم‌اندازه با علامت‌های مقایسه',
    skillId: 'island7-compare-frac',
    skillLabel: 'مقایسهٔ کسرها',
    totalLevels: 5,
    color: '#0288d1',
    surface: '#f0f9ff',
  },
  {
    id: 4,
    title: 'چرخنده و کیسهٔ احتمال',
    subtitle: 'چرخاندن چرخنده، کشیدن مهره و تشخیص حتمی، ممکن و غیرممکن',
    skillId: 'island7-probability',
    skillLabel: 'مفهوم احتمال و شانس',
    totalLevels: 6,
    color: '#7c3aed',
    surface: '#f5f3ff',
  },
  {
    id: 5,
    title: 'کارآگاه حل مسئلهٔ ساده‌تر',
    subtitle: 'راهبرد حل مسئلهٔ ساده‌تر، کسر روی ساعت و مقایسهٔ شانس دو کیسه',
    skillId: 'island7-simpler-problem',
    skillLabel: 'راهبرد حل مسئلهٔ ساده‌تر',
    totalLevels: 5,
    color: '#10b981',
    surface: '#ecfdf5',
  },
] as const;

export const getIsland7StationMeta = (id: Island7StationId): Island7StationMeta =>
  ISLAND7_STATIONS[id - 1] ?? ISLAND7_STATIONS[0]!;

export const evaluateI7Attempt = (
  mistakes: number,
  ok: boolean,
): { readonly outcome: 'correct' | 'gentle-retry' | 'guided-hint'; readonly nextMistakes: number } =>
  ok
    ? { outcome: 'correct', nextMistakes: mistakes }
    : { outcome: mistakes + 1 === 1 ? 'gentle-retry' : 'guided-hint', nextMistakes: mistakes + 1 };

export const computeI7StationStars = (total: number, mistakes: number): 1 | 2 | 3 =>
  mistakes <= 1 ? 3 : mistakes <= Math.max(3, Math.ceil(total * 0.8)) ? 2 : 1;

/* ===== Station 1: Equal Parts ===== */
export type CutShapeKind = 'circle' | 'rect' | 'strip';

export interface I7S1Level {
  readonly levelNumber: number;
  readonly mode: 'identify-equal' | 'cut-shape';
  readonly shape: CutShapeKind;
  readonly targetParts: number;
  readonly equalIsFirst?: boolean;
  readonly promptText: string;
}

export function isEqualPartsCount(currentParts: number, targetParts: number): boolean {
  return currentParts === targetParts && targetParts >= 2 && targetParts <= 6;
}

export function generateI7S1Levels(seed: number | string = 'i7-s1'): I7S1Level[] {
  const rng = createRng(seed);
  const p1 = rng.pick([2, 4]);
  const p2 = rng.pick([3, 4]);
  const c1 = rng.pick([2, 3]);
  const c2 = rng.pick([4, 5]);
  const c3 = rng.pick([5, 6].filter((n) => n !== c2));

  return [
    {
      levelNumber: 1,
      mode: 'identify-equal',
      shape: 'circle',
      targetParts: p1,
      equalIsFirst: rng.nextBool(),
      promptText: 'کدام پیتزا به قسمت‌های مساوی تقسیم شده است؟',
    },
    {
      levelNumber: 2,
      mode: 'identify-equal',
      shape: 'strip',
      targetParts: p2,
      equalIsFirst: rng.nextBool(),
      promptText: 'کدام نوار شکلاتی برش‌های کاملاً مساوی دارد؟',
    },
    {
      levelNumber: 3,
      mode: 'cut-shape',
      shape: 'circle',
      targetParts: c1,
      promptText: `این کیک گرد را با دکمه‌ها دقیقاً به ${toPersianDigits(c1)} قسمت مساوی برش بزن!`,
    },
    {
      levelNumber: 4,
      mode: 'cut-shape',
      shape: 'rect',
      targetParts: c2,
      promptText: `این شیرینی مستطیلی را به ${toPersianDigits(c2)} قسمت مساوی تقسیم کن!`,
    },
    {
      levelNumber: 5,
      mode: 'cut-shape',
      shape: 'strip',
      targetParts: c3,
      promptText: `این نوار رنگی را دقیقاً به ${toPersianDigits(c3)} قسمت مساوی برش بزن!`,
    },
  ];
}

export const getI7S1Hint = (l: I7S1Level): string =>
  l.mode === 'identify-equal'
    ? 'در تقسیم مساوی باید اندازهٔ همهٔ تکه‌ها دقیقاً برابر باشد؛ تکه‌های کوچک و بزرگ یعنی نامساوی.'
    : `دکمهٔ «+ برش» یا «− برش» را بزن تا عدد قسمت‌ها برابر ${toPersianDigits(l.targetParts)} شود.`;

/* ===== Station 2: Simple Fractions & MathML Core ===== */
export interface FractionVal {
  readonly num: number;
  readonly den: number;
}

const DEN_WORD: Record<number, string> = {
  2: 'دوم',
  3: 'سوم',
  4: 'چهارم',
  5: 'پنجم',
  6: 'ششم',
};

const NUM_WORD: Record<number, string> = {
  1: 'یک',
  2: 'دو',
  3: 'سه',
  4: 'چهار',
  5: 'پنج',
  6: 'شش',
};

export function fractionNameFa(num: number, den: number): string {
  if (num === den) return `کل شکل (${toPersianDigits(num)} قسمت از ${toPersianDigits(den)})`;
  if (num === 1 && den === 2) return 'نصف (یک‌دوم)';
  if (num === 1 && den === 3) return 'ثلث (یک‌سوم)';
  if (num === 1 && den === 4) return 'ربع (یک‌چهارم)';
  const nw = NUM_WORD[num] ?? toPersianDigits(num);
  const dw = DEN_WORD[den] ?? toPersianDigits(den);
  return `${nw}\u200c${dw}`;
}

export interface I7S2Level {
  readonly levelNumber: number;
  readonly mode: 'paint-fraction' | 'read-fraction';
  readonly shape: CutShapeKind;
  readonly target: FractionVal;
  readonly choices?: readonly FractionVal[];
  readonly promptText: string;
}

export function generateI7S2Levels(seed: number | string = 'i7-s2'): I7S2Level[] {
  const rng = createRng(seed);
  const mkChoices = (ans: FractionVal): FractionVal[] => {
    const out: FractionVal[] = [ans];
    const seen = new Set([`${ans.num}/${ans.den}`]);
    const pool: FractionVal[] = [
      { num: Math.max(1, ans.num - 1), den: ans.den },
      { num: Math.min(ans.den, ans.num + 1), den: ans.den },
      { num: ans.num, den: Math.max(2, ans.den === 6 ? 5 : ans.den + 1) },
      { num: Math.min(ans.den, Math.max(1, ans.den - ans.num)), den: ans.den },
      { num: 1, den: ans.den === 2 ? 4 : 2 },
    ];
    for (const c of rng.shuffle(pool)) {
      const k = `${c.num}/${c.den}`;
      if (out.length < 4 && !seen.has(k) && c.num >= 1 && c.num <= c.den) {
        seen.add(k);
        out.push(c);
      }
    }
    return rng.shuffle(out);
  };

  const t1: FractionVal = rng.pick([{ num: 1, den: 2 }, { num: 1, den: 3 }]);
  const t2: FractionVal = rng.pick([{ num: 1, den: 4 }, { num: 1, den: 5 }]);
  const t3: FractionVal = rng.pick([{ num: 2, den: 3 }, { num: 3, den: 4 }]);
  const t4: FractionVal = { num: 4, den: 4 };
  const t5: FractionVal = rng.pick([{ num: 2, den: 5 }, { num: 3, den: 5 }, { num: 4, den: 6 }]);
  const t6: FractionVal = rng.pick([{ num: 5, den: 6 }, { num: 3, den: 6 }, { num: 4, den: 5 }]);

  return [
    {
      levelNumber: 1,
      mode: 'paint-fraction',
      shape: 'circle',
      target: t1,
      promptText: `به اندازهٔ ${fractionNameFa(t1.num, t1.den)} از شیرینی را با لمس برش‌ها رنگ کن!`,
    },
    {
      levelNumber: 2,
      mode: 'paint-fraction',
      shape: 'strip',
      target: t2,
      promptText: `روی نوار، ${fractionNameFa(t2.num, t2.den)} (${toPersianDigits(t2.num)} از ${toPersianDigits(t2.den)} قسمت مساوی) را رنگ کن!`,
    },
    {
      levelNumber: 3,
      mode: 'paint-fraction',
      shape: 'rect',
      target: t3,
      promptText: `این بار ${fractionNameFa(t3.num, t3.den)} از کیک را رنگ‌آمیزی کن!`,
    },
    {
      levelNumber: 4,
      mode: 'paint-fraction',
      shape: 'circle',
      target: t4,
      promptText: 'می‌خواهیم کل شکل (همهٔ ۴ قسمت مساوی) را رنگ کنیم! چند برش باید رنگی شوند؟',
    },
    {
      levelNumber: 5,
      mode: 'read-fraction',
      shape: 'strip',
      target: t5,
      choices: mkChoices(t5),
      promptText: 'چه کسری از این نوار رنگ شده است؟ نماد درست را انتخاب کن:',
    },
    {
      levelNumber: 6,
      mode: 'read-fraction',
      shape: 'circle',
      target: t6,
      choices: mkChoices(t6),
      promptText: 'کدام کسر نشان‌دهندهٔ قسمت رنگی شیرینی است؟',
    },
  ];
}

export const getI7S2Hint = (l: I7S2Level): string =>
  `عدد بالا (صورت) = ${toPersianDigits(l.target.num)} قسمت رنگی و عدد پایین (مخرج) = ${toPersianDigits(l.target.den)} قسمت مساوی کل.`;

/* ===== Station 3: Fraction Comparison ===== */
export type FracSign = '<' | '>' | '=';

export function compareFractions(a: FractionVal, b: FractionVal): FracSign {
  const lhs = a.num * b.den;
  const rhs = b.num * a.den;
  if (lhs < rhs) return '<';
  if (lhs > rhs) return '>';
  return '=';
}

export interface I7S3Level {
  readonly levelNumber: number;
  readonly left: FractionVal;
  readonly right: FractionVal;
  readonly expected: FracSign;
  readonly promptText: string;
}

export function generateI7S3Levels(seed: number | string = 'i7-s3'): I7S3Level[] {
  const rng = createRng(seed);
  const flip = (a: FractionVal, b: FractionVal): [FractionVal, FractionVal] =>
    rng.nextBool() ? [a, b] : [b, a];

  const [l1, r1] = flip({ num: 1, den: 2 }, { num: 1, den: 4 });
  const [l2, r2] = flip({ num: 2, den: 4 }, { num: 1, den: 2 });
  const [l3, r3] = flip({ num: 2, den: 5 }, { num: 4, den: 5 });
  const [l4, r4] = flip({ num: 1, den: 3 }, { num: 1, den: 6 });
  const [l5, r5] = flip({ num: 3, den: 6 }, { num: 1, den: 2 });

  const mk = (levelNumber: number, left: FractionVal, right: FractionVal, promptText: string): I7S3Level => ({
    levelNumber,
    left,
    right,
    expected: compareFractions(left, right),
    promptText,
  });

  return [
    mk(1, l1, r1, 'طول قسمت رنگی دو نوار هم‌اندازه را مقایسه کن!'),
    mk(2, l2, r2, 'خوب نگاه کن؛ آیا این دو مقدار رنگی با هم برابرند؟'),
    mk(3, l3, r3, 'هر دو نوار به ۵ قسمت مساوی تقسیم شده‌اند؛ کدام کسر بزرگ‌تر است؟'),
    mk(4, l4, r4, 'بین دو برش از یک کیک مساوی، کدام تکه بزرگ‌تر است؟'),
    mk(5, l5, r5, 'این دو نوار را دقیق کنار هم مقایسه کن و علامت درست را بزن:'),
  ];
}

export const getI7S3Hint = (l: I7S3Level): string =>
  l.expected === '='
    ? 'طول قسمت رنگی هر دو نوار کاملاً برابر است؛ پس علامت «=» درست است!'
    : `با نگاه به طول رنگی از چپ به راست، علامت درست «${l.expected}» است.`;

/* ===== Station 4: Probability Spinner & Marble Bag ===== */
export type ChanceLabel = 'certain' | 'possible' | 'impossible';
export type ProbColor = 'red' | 'blue' | 'green' | 'yellow';

export const PROB_COLOR_META: Record<ProbColor, { readonly label: string; readonly hex: string }> = {
  red: { label: 'قرمز', hex: '#ef4444' },
  blue: { label: 'آبی', hex: '#0284c7' },
  green: { label: 'سبز', hex: '#10b981' },
  yellow: { label: 'زرد', hex: '#f59e0b' },
};

export function classifyEventChance(favCount: number, totalCount: number): ChanceLabel {
  if (favCount <= 0) return 'impossible';
  if (favCount >= totalCount) return 'certain';
  return 'possible';
}

export function getDominantColor(counts: readonly { readonly color: ProbColor; readonly count: number }[]): ProbColor | 'equal' {
  const sorted = [...counts].sort((a, b) => b.count - a.count);
  if (sorted.length === 0) return 'equal';
  if (sorted.length >= 2 && sorted[0]!.count === sorted[1]!.count) return 'equal';
  return sorted[0]!.color;
}

export function getLeastColor(counts: readonly { readonly color: ProbColor; readonly count: number }[]): ProbColor | 'equal' {
  const present = counts.filter((c) => c.count > 0).sort((a, b) => a.count - b.count);
  if (present.length === 0) return 'equal';
  if (present.length >= 2 && present[0]!.count === present[1]!.count) return 'equal';
  return present[0]!.color;
}

export interface I7S4Level {
  readonly levelNumber: number;
  readonly tool: 'spinner' | 'bag';
  readonly ask: 'most' | 'least' | 'equal' | 'classify';
  readonly items: readonly { readonly color: ProbColor; readonly count: number }[];
  readonly targetColor?: ProbColor;
  readonly correctId: string;
  readonly choices: readonly { readonly id: string; readonly label: string }[];
  readonly promptText: string;
}

export function generateI7S4Levels(seed: number | string = 'i7-s4'): I7S4Level[] {
  const rng = createRng(seed);
  const cMain = rng.pick<ProbColor>(['blue', 'red', 'green']);
  const cOther = rng.pick<ProbColor>((['blue', 'red', 'green', 'yellow'] as ProbColor[]).filter((c) => c !== cMain));
  const cMinor = rng.pick<ProbColor>((['blue', 'red', 'green', 'yellow'] as ProbColor[]).filter((c) => c !== cMain && c !== cOther));

  const spin1 = [{ color: cMain, count: 4 }, { color: cOther, count: 2 }, { color: cMinor, count: 1 }];
  const spin5 = [{ color: cMain, count: 4 }, { color: cOther, count: 3 }, { color: cMinor, count: 1 }];
  const bag2 = [{ color: cMain, count: 4 }, { color: cOther, count: 2 }];
  const bag3 = [{ color: cMain, count: 5 }];
  const bag4 = [{ color: cMain, count: 3 }, { color: cOther, count: 3 }];
  const spin6 = [{ color: cMain, count: 3 }, { color: cOther, count: 3 }];

  const classChoices = () =>
    rng.shuffle([
      { id: 'certain', label: 'حتمی' },
      { id: 'possible', label: 'ممکن' },
      { id: 'impossible', label: 'غیرممکن' },
    ]);

  return [
    {
      levelNumber: 1,
      tool: 'spinner',
      ask: 'most',
      items: spin1,
      correctId: cMain,
      choices: rng.shuffle(spin1.map((x) => ({ id: x.color, label: PROB_COLOR_META[x.color].label }))),
      promptText: 'چرخنده را بچرخان! عقربه با شانس بیشتری روی کدام رنگ می‌ایستد؟',
    },
    {
      levelNumber: 2,
      tool: 'bag',
      ask: 'classify',
      items: bag2,
      targetColor: cMinor,
      correctId: classifyEventChance(0, 6),
      choices: classChoices(),
      promptText: `از این کیسه یک مهره بکش! بیرون آمدن مهرهٔ «${PROB_COLOR_META[cMinor].label}» چطور است؟`,
    },
    {
      levelNumber: 3,
      tool: 'bag',
      ask: 'classify',
      items: bag3,
      targetColor: cMain,
      correctId: classifyEventChance(5, 5),
      choices: classChoices(),
      promptText: `همهٔ مهره‌های کیسه «${PROB_COLOR_META[cMain].label}» هستند! بیرون آمدن مهرهٔ ${PROB_COLOR_META[cMain].label} چیست؟`,
    },
    {
      levelNumber: 4,
      tool: 'bag',
      ask: 'classify',
      items: bag4,
      targetColor: cOther,
      correctId: classifyEventChance(3, 6),
      choices: classChoices(),
      promptText: `در کیسه هم ${PROB_COLOR_META[cMain].label} داریم هم ${PROB_COLOR_META[cOther].label}. بیرون آمدن مهرهٔ «${PROB_COLOR_META[cOther].label}» چیست؟`,
    },
    {
      levelNumber: 5,
      tool: 'spinner',
      ask: 'least',
      items: spin5,
      correctId: cMinor,
      choices: rng.shuffle(spin5.map((x) => ({ id: x.color, label: PROB_COLOR_META[x.color].label }))),
      promptText: 'چرخنده را بچرخان! کدام رنگ شانس کمتری دارد؟',
    },
    {
      levelNumber: 6,
      tool: 'spinner',
      ask: 'equal',
      items: spin6,
      correctId: 'equal',
      choices: rng.shuffle([
        { id: cMain, label: `${PROB_COLOR_META[cMain].label} بیشتر است` },
        { id: cOther, label: `${PROB_COLOR_META[cOther].label} بیشتر است` },
        { id: 'equal', label: 'شانس هر دو برابر است' },
      ]),
      promptText: 'تعداد خانه‌های دو رنگ را بشمار؛ شانس کدام رنگ بیشتر است؟',
    },
  ];
}

export const getI7S4Hint = (l: I7S4Level): string =>
  l.correctId === 'impossible'
    ? 'این رنگ اصلاً در کیسه وجود ندارد؛ پس غیرممکن است!'
    : l.correctId === 'certain'
      ? 'همهٔ مهره‌ها همین رنگ هستند؛ پس حتماً همین رنگ بیرون می‌آید!'
      : l.correctId === 'possible'
        ? 'این رنگ در کیسه هست ولی رنگ دیگری هم هست؛ پس ممکن است!'
        : l.correctId === 'equal'
          ? 'تعداد خانه‌های هر دو رنگ برابر است؛ پس شانسشان مساوی است.'
          : l.ask === 'most'
            ? 'رنگی که خانه‌های بیشتری دارد، شانس بیشتری دارد.'
            : 'رنگی که کمترین تعداد خانه را دارد، شانس کمتری دارد.';

/* ===== Station 5: Chapter 7 Strategy — "حل مسئلهٔ ساده‌تر" ===== */
export interface I7S5Level {
  readonly levelNumber: number;
  readonly mode: 'simpler-op' | 'simpler-polygon' | 'clock-quarter' | 'bag-compare';
  readonly promptText: string;
  readonly helperText?: string;
  // simpler-op
  readonly simplerExpr?: string;
  readonly opAnswer?: '+' | '-';
  readonly exactAns?: number;
  readonly numChoices?: readonly number[];
  // generic choices
  readonly choices?: readonly { readonly id: string; readonly label: string }[];
  readonly correctId?: string;
  // clock-quarter
  readonly clockHour?: number;
  readonly fromMin?: number;
  readonly toMin?: number;
  // bag-compare
  readonly smallBagTotal?: number;
  readonly bigBagTotal?: number;
}

export function generateI7S5Levels(seed: number | string = 'i7-s5'): I7S5Level[] {
  const rng = createRng(seed);

  // L1: Simpler-number subtraction (height shorter)
  const h1 = rng.pick([148, 152, 146]);
  const d1 = rng.pick([12, 14, 11]);
  const ans1 = h1 - d1;

  // L2: Simpler-number addition (ribbon longer)
  const r2 = rng.pick([134, 145, 162]);
  const d2 = rng.pick([15, 13, 18]);
  const ans2 = r2 + d2;

  // L3: Simpler related case (polygon corners)
  const bigN = rng.pick([50, 80, 100]);

  // L4: Quarter-turn clock fraction = 1/4
  const cHour = rng.pick([2, 4, 7, 9]);
  const fromM = rng.pick([0, 15, 30]);
  const toM = fromM + 15;

  // L5: Bag size probability comparison (p. 123 concept!)
  const smallBag = rng.pick([4, 5, 6]);
  const bigBag = rng.pick([12, 20, 40]);

  return [
    {
      levelNumber: 1,
      mode: 'simpler-op',
      promptText: `قد نیما ${toPersianDigits(h1)} سانتی‌متر است. برادرش ${toPersianDigits(d1)} سانتی‌متر از او کوتاه‌تر است. با «حل مسئلهٔ ساده‌تر» قد برادرش چند سانتی‌متر است؟`,
      helperText: `عددهای ساده‌تر بگذار: به جای ${toPersianDigits(h1)} عدد ۱۵۰ و به جای ${toPersianDigits(d1)} عدد ۱۰ را تصور کن!`,
      simplerExpr: '۱۵۰ − ۱۰',
      opAnswer: '-',
      exactAns: ans1,
      numChoices: rng.shuffle([ans1, h1 + d1, ans1 + 10, ans1 - 2]),
    },
    {
      levelNumber: 2,
      mode: 'simpler-op',
      promptText: `یک طناب ${toPersianDigits(r2)} سانتی‌متری داریم. طناب دوم ${toPersianDigits(d2)} سانتی‌متر بلندتر از آن است. طول طناب دوم چقدر است؟`,
      helperText: 'عدد ساده‌تر بگذار: مثلاً طناب اول ۱۴۰ و دوم ۱۰ سانتی‌متر بلندتر! جمع می‌شود یا تفریق؟',
      simplerExpr: '۱۴۰ + ۱۰',
      opAnswer: '+',
      exactAns: ans2,
      numChoices: rng.shuffle([ans2, r2 - d2, ans2 + 10, ans2 - 1]),
    },
    {
      levelNumber: 3,
      mode: 'simpler-polygon',
      promptText: `بدون رسم شکل حدس بزن: آیا تعداد گوشه‌های یک ${toPersianDigits(bigN)}‌ضلعی از یک ${toPersianDigits(bigN - 1)}‌ضلعی بیشتر است؟`,
      helperText: 'حالت ساده‌تر را ببین: مثلث ۳ گوشه، چهارضلعی ۴ گوشه، پنج‌ضلعی ۵ گوشه!',
      choices: rng.shuffle([
        { id: 'yes-more', label: 'بله، دقیقاً ۱ گوشه بیشتر دارد' },
        { id: 'no-equal', label: 'نه، تعداد گوشه‌ها برابر است' },
        { id: 'no-less', label: 'نه، گوشه‌هایش کمتر می‌شود' },
      ]),
      correctId: 'yes-more',
    },
    {
      levelNumber: 4,
      mode: 'clock-quarter',
      clockHour: cHour,
      fromMin: fromM,
      toMin: toM,
      promptText: 'عقربهٔ بزرگ ۱۵ دقیقه حرکت کرده است! این قطاع رنگی چه کسری از کل صفحهٔ ساعت است؟',
      helperText: 'کل ساعت ۶۰ دقیقه و مساوی ۴ ربع ۱۵‌دقیقه‌ای است.',
      correctId: '1/4',
      choices: [
        { id: '1/4', label: '1/4' },
        { id: '1/2', label: '1/2' },
        { id: '1/3', label: '1/3' },
        { id: '3/4', label: '3/4' },
      ],
    },
    {
      levelNumber: 5,
      mode: 'bag-compare',
      smallBagTotal: smallBag,
      bigBagTotal: bigBag,
      promptText: `در هر دو کیسه فقط ۱ مهرهٔ طلایی و بقیه سفید هستند! در کدام کیسه شانس بیرون آمدن مهرهٔ طلایی بیشتر است؟`,
      helperText: `کیسهٔ کوچک‌تر (${toPersianDigits(smallBag)} مهره) یا کیسهٔ بزرگ‌تر (${toPersianDigits(bigBag)} مهره)؟`,
      choices: [
        { id: 'small', label: `کیسهٔ ${toPersianDigits(smallBag)} مهره‌ای` },
        { id: 'big', label: `کیسهٔ ${toPersianDigits(bigBag)} مهره‌ای` },
        { id: 'equal', label: 'شانس هر دو برابر است' },
      ],
      correctId: 'small',
    },
  ];
}

export const getI7S5Hint = (l: I7S5Level): string => {
  if (l.mode === 'simpler-op') return `با عددهای ساده، عمل «${l.opAnswer === '+' ? 'جمع' : 'تفریق'}» لازم است و پاسخ دقیق ${toPersianDigits(l.exactAns ?? 0)} می‌شود.`;
  if (l.mode === 'simpler-polygon') return 'هرچه تعداد ضلع‌ها ۱ واحد بیشتر شود، تعداد گوشه‌ها هم ۱ واحد بیشتر می‌شود!';
  if (l.mode === 'clock-quarter') return '۱۵ دقیقه یک ربع یعنی ۱ قسمت از ۴ قسمت مساوی صفحهٔ ساعت.';
  return `وقتی فقط ۱ مهرهٔ طلایی داریم، در کیسهٔ کوچک‌تر (${toPersianDigits(l.smallBagTotal ?? 4)} مهره) شانس آن خیلی بیشتر است!`;
};
