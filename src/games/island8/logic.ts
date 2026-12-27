/**
 * Pure, DOM-free deterministic logic for Island 8 ("آمار و نمودار") + End-of-Year Finale.
 * Aligned with Iranian Grade 2 Chapter 8 (printed pp. 128–143):
 * 1) Data collection & 5-bundle tally table ("سرشماری و جدول چوب‌خط")
 * 2) Scaled Pictograph (scale 1, 2, 10 with half-icon = 5)
 * 3) Vertical stacked-square Bar Chart (scale 1, 2, 5)
 * 4) Chapter 8 strategies: "نوشتن تساوی و جای خالی" (p.134) & "روش نمادین" (p.135)
 * 5) End-of-Year Celebration: 8 dynamic questions covering Chapters 1..8!
 */

import { createRng } from '../../core/rng.js';
import { toPersianDigits } from '../../core/persian.js';

export type Island8StationId = 1 | 2 | 3 | 4 | 5;

export interface Island8StationMeta {
  readonly id: Island8StationId;
  readonly title: string;
  readonly subtitle: string;
  readonly skillId: string;
  readonly skillLabel: string;
  readonly totalLevels: number;
  readonly color: string;
  readonly surface: string;
}

export const ISLAND8_STATIONS: readonly Island8StationMeta[] = [
  {
    id: 1,
    title: 'خبرنگار کلاس و جدول چوب‌خط',
    subtitle: 'شمارش لمسی اشیا، ثبت در چوب‌خط ۵تایی و خواندن جدول داده',
    skillId: 'island8-tally',
    skillLabel: 'سرشماری و جدول چوب‌خط',
    totalLevels: 5,
    color: '#7b2cbf',
    surface: '#f7f0ff',
  },
  {
    id: 2,
    title: 'نمودار تصویری زنده',
    subtitle: 'ساخت و خواندن نمودار تصویری با مقیاس‌های ۱، ۲ و ۱۰ (و نیم‌شکل)',
    skillId: 'island8-pictograph',
    skillLabel: 'نمودار تصویری و مقیاس',
    totalLevels: 5,
    color: '#0288d1',
    surface: '#f0f9ff',
  },
  {
    id: 3,
    title: 'سازندهٔ نمودار ستونی',
    subtitle: 'رنگ کردن ستون‌های مربعی نمودار با گام ۱، ۲ و ۵ و مقایسهٔ آن‌ها',
    skillId: 'island8-barchart',
    skillLabel: 'نمودار ستونی',
    totalLevels: 6,
    color: '#10b981',
    surface: '#ecfdf5',
  },
  {
    id: 4,
    title: 'کارآگاه روش نمادین و تساوی',
    subtitle: 'تساوی با جای خالی، مسیرها با نقطه و خط و ماشین ورودی/خروجی',
    skillId: 'island8-symbolic',
    skillLabel: 'روش نمادین و تساوی',
    totalLevels: 5,
    color: '#f59e0b',
    surface: '#fffbeb',
  },
  {
    id: 5,
    title: 'جشن پایان سال: آزمون ۸ جزیره',
    subtitle: 'یک چالش شاد از هرکدام از ۸ فصل برای گرفتن مدال طلایی قهرمان ریاضی دوم',
    skillId: 'island8-finale',
    skillLabel: 'آزمون ترکیبی کل سال',
    totalLevels: 8,
    color: '#e11d48',
    surface: '#fff1f2',
  },
] as const;

export const getIsland8StationMeta = (id: Island8StationId): Island8StationMeta =>
  ISLAND8_STATIONS[id - 1] ?? ISLAND8_STATIONS[0]!;

export const evaluateI8Attempt = (
  mistakes: number,
  ok: boolean,
): { readonly outcome: 'correct' | 'gentle-retry' | 'guided-hint'; readonly nextMistakes: number } =>
  ok
    ? { outcome: 'correct', nextMistakes: mistakes }
    : { outcome: mistakes + 1 === 1 ? 'gentle-retry' : 'guided-hint', nextMistakes: mistakes + 1 };

export const computeI8StationStars = (total: number, mistakes: number): 1 | 2 | 3 =>
  mistakes <= 1 ? 3 : mistakes <= Math.max(3, Math.ceil(total * 0.8)) ? 2 : 1;

const makeNumChoices = (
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
  let k = 1;
  while (s.size < 4) {
    const c = ans + k <= max ? ans + k : ans - k;
    if (c >= min && c <= max) s.add(c);
    k++;
  }
  return rng.shuffle(Array.from(s));
};

/* ===== Shared Chart Helpers ===== */
export interface StatCategory {
  readonly id: string;
  readonly label: string;
  readonly color: string;
  readonly count: number;
}

export function decomposeTally5(count: number): { readonly bundles: number; readonly rem: number } {
  const safe = Math.max(0, Math.trunc(count));
  return { bundles: Math.floor(safe / 5), rem: safe % 5 };
}

export function iconCountForValue(value: number, scale: 1 | 2 | 10): { readonly full: number; readonly half: boolean } {
  const safe = Math.max(0, Math.trunc(value));
  const full = Math.floor(safe / scale);
  const rem = safe % scale;
  return { full, half: scale >= 2 && rem >= scale / 2 };
}

export function getChartStats(cats: readonly StatCategory[]): {
  readonly maxCat: StatCategory;
  readonly minCat: StatCategory;
  readonly diff: number;
  readonly total: number;
} {
  const sorted = [...cats].sort((a, b) => b.count - a.count);
  const maxCat = sorted[0]!;
  const minCat = sorted[sorted.length - 1]!;
  return {
    maxCat,
    minCat,
    diff: maxCat.count - minCat.count,
    total: cats.reduce((acc, c) => acc + c.count, 0),
  };
}

/* ===== Station 1: Tally Table ===== */
export interface I8S1Level {
  readonly levelNumber: number;
  readonly mode: 'collect-tally' | 'read-tally';
  readonly cats: readonly StatCategory[];
  readonly scatteredItems?: readonly { readonly catId: string; readonly color: string; readonly idx: number }[];
  readonly promptText: string;
  readonly choices?: readonly { readonly id: string; readonly label: string }[];
  readonly correctId?: string;
}

export function generateI8S1Levels(seed: number | string = 'i8-s1'): I8S1Level[] {
  const rng = createRng(seed);
  const mkCats = (labels: readonly [string, string, string], counts: readonly [number, number, number]): StatCategory[] => [
    { id: 'c1', label: labels[0], color: '#ef4444', count: counts[0] },
    { id: 'c2', label: labels[1], color: '#f59e0b', count: counts[1] },
    { id: 'c3', label: labels[2], color: '#10b981', count: counts[2] },
  ];

  const scatter = (cats: readonly StatCategory[]) => {
    const arr: Array<{ catId: string; color: string; idx: number }> = [];
    let idx = 0;
    for (const c of cats) {
      for (let i = 0; i < c.count; i++) arr.push({ catId: c.id, color: c.color, idx: idx++ });
    }
    return rng.shuffle(arr);
  };

  const c1 = mkCats(['سیب', 'پرتقال', 'گلابی'], [rng.nextInt(4, 6), rng.nextInt(2, 3), rng.nextInt(5, 7)]);
  const c2 = mkCats(['توپ', 'ستاره', 'ماشین'], [rng.nextInt(3, 5), rng.nextInt(5, 7), rng.nextInt(2, 3)]);

  // Ensure strictly distinct counts for max/min/diff questions
  const distinct3 = () => {
    const pool = rng.shuffle([2, 3, 5, 6, 7, 8, 9]);
    return [pool[0]!, pool[1]!, pool[2]!] as [number, number, number];
  };
  const d3 = distinct3();
  const c3 = mkCats(['بهار', 'تابستان', 'پاییز'], d3);
  const s3 = getChartStats(c3);

  const d4 = distinct3();
  const c4 = mkCats(['قرمز', 'آبی', 'سبز'], d4);
  const s4 = getChartStats(c4);

  const d5 = distinct3();
  const c5 = mkCats(['داستان', 'شعر', 'علمی'], d5);
  const s5 = getChartStats(c5);

  return [
    {
      levelNumber: 1,
      mode: 'collect-tally',
      cats: c1,
      scatteredItems: scatter(c1),
      promptText: 'روی تک‌تک میوه‌ها بزن تا در جدول چوب‌خط ۵تایی شمرده شوند!',
    },
    {
      levelNumber: 2,
      mode: 'collect-tally',
      cats: c2,
      scatteredItems: scatter(c2),
      promptText: 'همهٔ وسایل بازی را با لمس کردن در جدول چوب‌خط ثبت کن:',
    },
    {
      levelNumber: 3,
      mode: 'read-tally',
      cats: c3,
      promptText: 'از روی جدول چوب‌خط بگو کدام فصل بیشترین تعداد را دارد؟',
      choices: rng.shuffle(c3.map((c) => ({ id: c.id, label: c.label }))),
      correctId: s3.maxCat.id,
    },
    {
      levelNumber: 4,
      mode: 'read-tally',
      cats: c4,
      promptText: 'کدام رنگ کمترین چوب‌خط را در جدول دارد؟',
      choices: rng.shuffle(c4.map((c) => ({ id: c.id, label: c.label }))),
      correctId: s4.minCat.id,
    },
    {
      levelNumber: 5,
      mode: 'read-tally',
      cats: c5,
      promptText: 'اختلاف تعداد بیشترین و کمترین دسته چقدر است؟',
      choices: makeNumChoices(rng, s5.diff, [-1, 1, 2, -2], 1, 12).map((n) => ({ id: String(n), label: toPersianDigits(n) })),
      correctId: String(s5.diff),
    },
  ];
}

export const getI8S1Hint = (l: I8S1Level): string => {
  if (l.mode === 'collect-tally') return 'هر دستهٔ چوب‌خط ۵تایی یعنی ۴ خط عمودی و ۱ خط مورب روی آن‌ها؛ روی همهٔ شکل‌های باقی‌مانده بزن.';
  const st = getChartStats(l.cats);
  return `بیشترین: ${st.maxCat.label} (${toPersianDigits(st.maxCat.count)}) — کمترین: ${st.minCat.label} (${toPersianDigits(st.minCat.count)}) — اختلاف: ${toPersianDigits(st.diff)}.`;
};

/* ===== Station 2: Scaled Pictograph (1, 2, 10 with half = 5) ===== */
export interface I8S2Level {
  readonly levelNumber: number;
  readonly mode: 'build-picto' | 'read-picto';
  readonly scale: 1 | 2 | 10;
  readonly cats: readonly StatCategory[];
  readonly promptText: string;
  readonly targetCatId?: string;
  readonly choices?: readonly number[];
  readonly correctNum?: number;
}

export function generateI8S2Levels(seed: number | string = 'i8-s2'): I8S2Level[] {
  const rng = createRng(seed);
  const c1: StatCategory[] = [
    { id: 'p1', label: 'کبوتر', color: '#0284c7', count: rng.nextInt(2, 4) },
    { id: 'p2', label: 'گنجشک', color: '#f59e0b', count: rng.nextInt(3, 5) },
    { id: 'p3', label: 'پرستو', color: '#10b981', count: rng.nextInt(1, 3) },
  ];
  const c2: StatCategory[] = [
    { id: 'p1', label: 'کلاس اول', color: '#ef4444', count: rng.pick([4, 6, 8]) },
    { id: 'p2', label: 'کلاس دوم', color: '#0284c7', count: rng.pick([6, 8, 10]) },
    { id: 'p3', label: 'کلاس سوم', color: '#10b981', count: rng.pick([2, 4]) },
  ];
  const c3: StatCategory[] = [
    { id: 'p1', label: 'خیابان بهار', color: '#f59e0b', count: rng.pick([20, 30, 40]) },
    { id: 'p2', label: 'خیابان مهر', color: '#7b2cbf', count: rng.pick([30, 50]) },
    { id: 'p3', label: 'خیابان سرو', color: '#10b981', count: rng.pick([10, 20, 40]) },
  ];
  const halfVal = rng.pick([25, 35, 45]);
  const c4: StatCategory[] = [
    { id: 'p1', label: 'بوستان گل', color: '#ec4899', count: 30 },
    { id: 'p2', label: 'بوستان چنار', color: '#0284c7', count: halfVal },
    { id: 'p3', label: 'بوستان لاله', color: '#10b981', count: 20 },
  ];
  const c5a = rng.pick([40, 50]);
  const c5b = rng.pick([20, 30]);
  const c5: StatCategory[] = [
    { id: 'p1', label: 'گروه خورشید', color: '#f59e0b', count: c5a },
    { id: 'p2', label: 'گروه باران', color: '#0284c7', count: c5b },
  ];

  return [
    {
      levelNumber: 1,
      mode: 'build-picto',
      scale: 1,
      cats: c1,
      promptText: 'هر شکل برابر ۱ پرنده است! با زدن دکمه‌ها نمودار تصویری را مطابق جدول بساز:',
    },
    {
      levelNumber: 2,
      mode: 'build-picto',
      scale: 2,
      cats: c2,
      promptText: 'دقت کن! هر شکل برابر ۲ دانش‌آموز است. برای هر کلاس چند شکل لازم است؟',
    },
    {
      levelNumber: 3,
      mode: 'build-picto',
      scale: 10,
      cats: c3,
      promptText: 'اینجا هر شکل خانه برابر ۱۰ خانه است! نمودار تصویری خیابان‌ها را کامل کن:',
    },
    {
      levelNumber: 4,
      mode: 'read-picto',
      scale: 10,
      cats: c4,
      targetCatId: 'p2',
      promptText: 'هر شکل کامل = ۱۰ و نیم‌شکل = ۵ است! بوستان چنار چند درخت دارد؟',
      choices: makeNumChoices(rng, halfVal, [-5, 5, 10, -10], 10, 60),
      correctNum: halfVal,
    },
    {
      levelNumber: 5,
      mode: 'read-picto',
      scale: 10,
      cats: c5,
      promptText: 'هر شکل = ۱۰ امتیاز است. اختلاف امتیاز گروه خورشید و گروه باران چقدر است؟',
      choices: makeNumChoices(rng, c5a - c5b, [10, -10, 5, 20], 5, 50),
      correctNum: c5a - c5b,
    },
  ];
}

export const getI8S2Hint = (l: I8S2Level): string =>
  l.mode === 'build-picto'
    ? `مقدار هر ردیف را بر مقیاس (${toPersianDigits(l.scale)}) تقسیم کن تا تعداد شکل‌های آن ردیف به دست بیاید.`
    : `تعداد شکل‌های کامل × ${toPersianDigits(l.scale)} (و نیم‌شکل = ${toPersianDigits(l.scale / 2)}) را حساب کن. پاسخ: ${toPersianDigits(l.correctNum ?? 0)}.`;

/* ===== Station 3: Vertical Stacked-Square Bar Chart ===== */
export interface I8S3Level {
  readonly levelNumber: number;
  readonly mode: 'build-bar' | 'read-bar';
  readonly stepScale: 1 | 2 | 5;
  readonly maxSquares: number;
  readonly cats: readonly StatCategory[];
  readonly ask?: 'max' | 'sum2' | 'diff';
  readonly promptText: string;
  readonly choices?: readonly { readonly id: string; readonly label: string }[];
  readonly correctId?: string;
}

export function generateI8S3Levels(seed: number | string = 'i8-s3'): I8S3Level[] {
  const rng = createRng(seed);
  const c1: StatCategory[] = [
    { id: 'b1', label: 'آبی', color: '#0284c7', count: rng.nextInt(3, 5) },
    { id: 'b2', label: 'سبز', color: '#10b981', count: rng.nextInt(2, 6) },
    { id: 'b3', label: 'قرمز', color: '#ef4444', count: rng.nextInt(1, 4) },
  ];
  const c2: StatCategory[] = [
    { id: 'b1', label: 'شنبه', color: '#7b2cbf', count: rng.pick([4, 6, 8]) },
    { id: 'b2', label: 'یکشنبه', color: '#f59e0b', count: rng.pick([6, 8, 10]) },
    { id: 'b3', label: 'دوشنبه', color: '#0284c7', count: rng.pick([2, 4, 6]) },
  ];
  const c3: StatCategory[] = [
    { id: 'b1', label: 'موز', color: '#f59e0b', count: rng.pick([10, 15, 20]) },
    { id: 'b2', label: 'سیب', color: '#ef4444', count: rng.pick([15, 25]) },
    { id: 'b3', label: 'انار', color: '#be123c', count: rng.pick([5, 10, 20]) },
  ];
  const p4 = rng.shuffle([2, 4, 6]);
  const c4: StatCategory[] = [
    { id: 'b1', label: 'پسرها', color: '#0284c7', count: p4[0]! },
    { id: 'b2', label: 'دخترها', color: '#ec4899', count: p4[1]! },
    { id: 'b3', label: 'مربی‌ها', color: '#10b981', count: p4[2]! },
  ];
  const s4 = getChartStats(c4);

  const v5a = rng.pick([4, 6]);
  const v5b = rng.pick([2, 4]);
  const c5: StatCategory[] = [
    { id: 'b1', label: 'کیف', color: '#f59e0b', count: v5a },
    { id: 'b2', label: 'دفتر', color: '#0284c7', count: v5b },
    { id: 'b3', label: 'مداد', color: '#10b981', count: 8 },
  ];

  const p6 = rng.shuffle([5, 15, 25]);
  const c6: StatCategory[] = [
    { id: 'b1', label: 'گروه ۱', color: '#7b2cbf', count: p6[0]! },
    { id: 'b2', label: 'گروه ۲', color: '#10b981', count: p6[1]! },
    { id: 'b3', label: 'گروه ۳', color: '#ef4444', count: p6[2]! },
  ];
  const s6 = getChartStats(c6);

  return [
    { levelNumber: 1, mode: 'build-bar', stepScale: 1, maxSquares: 6, cats: c1, promptText: 'هر خانه = ۱ است! ستون‌ها را مطابق جدول بالا ببر:' },
    { levelNumber: 2, mode: 'build-bar', stepScale: 2, maxSquares: 6, cats: c2, promptText: 'هر خانه = ۲ ساعت است! ستون‌های نمودار را با گام ۲تایی بساز:' },
    { levelNumber: 3, mode: 'build-bar', stepScale: 5, maxSquares: 6, cats: c3, promptText: 'هر خانه = ۵ میوه است! نمودار ستونی را دقیق رنگ کن:' },
    {
      levelNumber: 4,
      mode: 'read-bar',
      stepScale: 1,
      maxSquares: 6,
      cats: c4,
      ask: 'max',
      promptText: 'روی نمودار ستونی کدام ستون بلندتر است (بیشترین مقدار)؟',
      choices: rng.shuffle(c4.map((c) => ({ id: c.id, label: c.label }))),
      correctId: s4.maxCat.id,
    },
    {
      levelNumber: 5,
      mode: 'read-bar',
      stepScale: 2,
      maxSquares: 5,
      cats: c5,
      ask: 'sum2',
      promptText: 'مجموع ستون «کیف» و «دفتر» چند تا است؟ (دقت کن هر خانه = ۲)',
      choices: makeNumChoices(rng, v5a + v5b, [-2, 2, 4, -4], 2, 20).map((n) => ({ id: String(n), label: toPersianDigits(n) })),
      correctId: String(v5a + v5b),
    },
    {
      levelNumber: 6,
      mode: 'read-bar',
      stepScale: 5,
      maxSquares: 6,
      cats: c6,
      ask: 'diff',
      promptText: 'اختلاف بلندترین و کوتاه‌ترین ستون چقدر است؟ (هر خانه = ۵)',
      choices: makeNumChoices(rng, s6.diff, [-5, 5, 10, -10], 5, 35).map((n) => ({ id: String(n), label: toPersianDigits(n) })),
      correctId: String(s6.diff),
    },
  ];
}

export const getI8S3Hint = (l: I8S3Level): string => {
  if (l.mode === 'build-bar') return `هر خانه برابر ${toPersianDigits(l.stepScale)} است؛ تعداد خانه‌های هر ستون = مقدار آن تقسیم بر ${toPersianDigits(l.stepScale)}.`;
  return `به مقیاس (هر خانه = ${toPersianDigits(l.stepScale)}) دقت کن؛ پاسخ درست ${l.choices?.find((c) => c.id === l.correctId)?.label ?? ''} است.`;
};

/* ===== Station 4: Chapter 8 Strategies (Equation Box + Symbolic Paths + Rule Machine) ===== */
export interface I8S4Level {
  readonly levelNumber: number;
  readonly mode: 'eq-box' | 'symbolic-paths' | 'rule-machine' | 'scaled-total';
  readonly promptText: string;
  readonly expr?: string;
  readonly rule?: number;
  readonly inputs?: readonly number[];
  readonly askIdx?: number;
  readonly pathCount?: number;
  readonly cats?: readonly StatCategory[];
  readonly choices: readonly number[];
  readonly answer: number;
}

export function countDistinctParkPaths(middleNodes: number): number {
  // 1 direct bridge + middleNodes routes through a single midpoint hut
  return 1 + Math.max(0, middleNodes);
}

export function applyRuleMachine(value: number, delta: number): number {
  return value + delta;
}

export function generateI8S4Levels(seed: number | string = 'i8-s4'): I8S4Level[] {
  const rng = createRng(seed);
  const b1 = rng.pick([27, 24, 19, 32]);
  const x1 = rng.pick([26, 29, 34, 25]);
  const c1 = x1 + b1;

  const notebook = rng.pick([300, 350, 400]);
  const eraser = rng.pick([120, 150, 200]);
  const paid = notebook + eraser;

  const mids = rng.pick([2, 3]);
  const paths = countDistinctParkPaths(mids);

  const rule = rng.pick([4, -3, 5, -2]);
  const ins = rule > 0 ? [1, 2, 3, 4] : [6, 7, 8, 9];
  const askIdx = 3;
  const outAns = applyRuleMachine(ins[askIdx]!, rule);

  const cA = rng.pick([20, 30, 40]);
  const cB = rng.pick([30, 40, 50]);

  return [
    {
      levelNumber: 1,
      mode: 'eq-box',
      promptText: `عددی را پیدا کن که اگر با ${toPersianDigits(b1)} جمع شود، حاصل ${toPersianDigits(c1)} شود!`,
      expr: `□ + ${toPersianDigits(b1)} = ${toPersianDigits(c1)}`,
      choices: makeNumChoices(rng, x1, [-1, 1, 10, -10], 5, 90),
      answer: x1,
    },
    {
      levelNumber: 2,
      mode: 'eq-box',
      promptText: `مریم یک دفتر ${toPersianDigits(notebook)} ریالی و یک پاک‌کن خرید و روی هم ${toPersianDigits(paid)} ریال داد. قیمت پاک‌کن چند ریال است؟`,
      expr: `${toPersianDigits(notebook)} + □ = ${toPersianDigits(paid)}`,
      choices: makeNumChoices(rng, eraser, [-10, 10, 20, 50], 50, 400),
      answer: eraser,
    },
    {
      levelNumber: 3,
      mode: 'symbolic-paths',
      pathCount: paths,
      promptText: 'روش نمادین: به جای ایستگاه‌های پارک نقطه و به جای پل‌ها خط گذاشته‌ایم. بدون تکرار هیچ پلی، از نقطهٔ شروع تا پایان چند راه مختلف وجود دارد؟',
      choices: makeNumChoices(rng, paths, [-1, 1, 2], 1, 7),
      answer: paths,
    },
    {
      levelNumber: 4,
      mode: 'rule-machine',
      rule,
      inputs: ins,
      askIdx,
      promptText: `ماشین عددها را طبق قاعدهٔ «${rule > 0 ? `+${toPersianDigits(rule)}` : `−${toPersianDigits(Math.abs(rule))}`}» عوض می‌کند! خروجی آخری چه عددی است؟`,
      choices: makeNumChoices(rng, outAns, [-1, 1, 2, -2], 0, 20),
      answer: outAns,
    },
    {
      levelNumber: 5,
      mode: 'scaled-total',
      cats: [
        { id: 't1', label: 'کتابخانه', color: '#0284c7', count: cA },
        { id: 't2', label: 'مدرسه', color: '#10b981', count: cB },
      ],
      promptText: 'در نمودار مقیاس ۱۰، جمع کل تعداد کتاب‌های دو ستون چقدر است؟',
      choices: makeNumChoices(rng, cA + cB, [-10, 10, 20, -20], 20, 120),
      answer: cA + cB,
    },
  ];
}

export const getI8S4Hint = (l: I8S4Level): string => {
  if (l.mode === 'eq-box') return `در جای خالی عدد ${toPersianDigits(l.answer)} قرار می‌گیرد.`;
  if (l.mode === 'symbolic-paths') return `۱ مسیر مستقیم + ${toPersianDigits(l.answer - 1)} مسیر از ایستگاه‌های میانی = ${toPersianDigits(l.answer)} راه مختلف.`;
  if (l.mode === 'rule-machine') return `عدد ${toPersianDigits(l.inputs?.[l.askIdx ?? 0] ?? 0)} را با قاعده حساب کن تا به ${toPersianDigits(l.answer)} برسی.`;
  return `${toPersianDigits(l.cats?.[0]?.count ?? 0)} + ${toPersianDigits(l.cats?.[1]?.count ?? 0)} = ${toPersianDigits(l.answer)}.`;
};

/* ===== Station 5: End-of-Year Finale (8 Dynamic Questions — Chapters 1..8) ===== */
export interface FinaleQuestion {
  readonly chapter: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  readonly chapterTitle: string;
  readonly promptText: string;
  readonly mathExpr?: string;
  readonly fraction?: { readonly num: number; readonly den: number };
  readonly miniBars?: readonly StatCategory[];
  readonly choices: readonly { readonly id: string; readonly label: string }[];
  readonly correctId: string;
  readonly hintText: string;
}

export function generateI8S5Finale(seed: number | string = 'i8-finale'): FinaleQuestion[] {
  const rng = createRng(seed);

  // Ch 1: Place value 2-digit
  const t1 = rng.nextInt(3, 8);
  const o1 = rng.nextInt(1, 9);
  const n1 = t1 * 10 + o1;

  // Ch 2: 2-digit add
  const a2 = rng.nextInt(24, 48);
  const b2 = rng.nextInt(15, 34);
  const ans2 = a2 + b2;

  // Ch 3: Polygon corners
  const poly = rng.pick([
    { name: 'مثلث', sides: 3 },
    { name: 'مربع', sides: 4 },
    { name: 'پنج‌ضلعی', sides: 5 },
    { name: 'شش‌ضلعی', sides: 6 },
  ]);

  // Ch 4: 3-digit coins
  const h4 = rng.nextInt(2, 6);
  const t4 = rng.nextInt(1, 5);
  const o4 = rng.nextInt(1, 8);
  const ans4 = h4 * 100 + t4 * 10 + o4;

  // Ch 5: cm -> mm
  const cm5 = rng.nextInt(2, 7);
  const mm5 = cm5 * 10;

  // Ch 6: 3-digit sub/add
  const a6 = rng.nextInt(4, 7) * 100 + rng.nextInt(1, 4) * 10 + 5;
  const b6 = rng.nextInt(1, 2) * 100 + rng.nextInt(1, 3) * 10 + 2;
  const ans6 = a6 - b6;

  // Ch 7: Fraction MathML Core
  const frac7 = rng.pick([
    { num: 1, den: 2, label: 'نصف (یک‌دوم)' },
    { num: 1, den: 3, label: 'ثلث (یک‌سوم)' },
    { num: 1, den: 4, label: 'ربع (یک‌چهارم)' },
  ]);

  // Ch 8: Mini scaled bar chart (scale 2)
  const v8a = rng.pick([4, 6]);
  const v8b = rng.pick([8, 10]);
  const diff8 = v8b - v8a;

  return [
    {
      chapter: 1,
      chapterTitle: 'فصل ۱: عدد و رقم',
      promptText: `عددی که ${toPersianDigits(t1)} ده‌تایی و ${toPersianDigits(o1)} یکی دارد کدام است؟`,
      choices: makeNumChoices(rng, n1, [10, -10, o1 * 10 + t1 - n1, 1], 10, 99).map((n) => ({ id: String(n), label: toPersianDigits(n) })),
      correctId: String(n1),
      hintText: `دهگان = ${toPersianDigits(t1)} و یکان = ${toPersianDigits(o1)} یعنی ${toPersianDigits(n1)}.`,
    },
    {
      chapter: 2,
      chapterTitle: 'فصل ۲: جمع و تفریق دو رقمی',
      promptText: 'حاصل این جمع را سریع به دست بیاور:',
      mathExpr: `${toPersianDigits(a2)} + ${toPersianDigits(b2)} = □`,
      choices: makeNumChoices(rng, ans2, [-10, 10, 1, -1], 20, 99).map((n) => ({ id: String(n), label: toPersianDigits(n) })),
      correctId: String(ans2),
      hintText: `ابتدا ده‌تایی‌ها و بعد یکی‌ها را جمع بزن: ${toPersianDigits(ans2)}.`,
    },
    {
      chapter: 3,
      chapterTitle: 'فصل ۳: اشکال هندسی',
      promptText: `یک «${poly.name}» چند گوشه دارد؟`,
      choices: rng.shuffle([3, 4, 5, 6]).map((n) => ({ id: String(n), label: `${toPersianDigits(n)} گوشه` })),
      correctId: String(poly.sides),
      hintText: `تعداد ضلع‌ها و گوشه‌های چندضلعی برابر است: ${toPersianDigits(poly.sides)}.`,
    },
    {
      chapter: 4,
      chapterTitle: 'فصل ۴: عددهای سه رقمی',
      promptText: `${toPersianDigits(h4)} سکهٔ ۱۰۰ ریالی، ${toPersianDigits(t4)} سکهٔ ۱۰ ریالی و ${toPersianDigits(o4)} سکهٔ ۱ ریالی روی هم چند ریال می‌شود؟`,
      choices: makeNumChoices(rng, ans4, [-10, 10, 100, -100], 100, 999).map((n) => ({ id: String(n), label: toPersianDigits(n) })),
      correctId: String(ans4),
      hintText: `صدگان = ${toPersianDigits(h4)}، دهگان = ${toPersianDigits(t4)}، یکان = ${toPersianDigits(o4)}.`,
    },
    {
      chapter: 5,
      chapterTitle: 'فصل ۵: اندازه‌گیری',
      promptText: `${toPersianDigits(cm5)} سانتی‌متر برابر با چند میلی‌متر است؟`,
      mathExpr: `${toPersianDigits(cm5)} cm = □ mm`,
      choices: makeNumChoices(rng, mm5, [10, -10, 5, -5], 10, 90).map((n) => ({ id: String(n), label: `${toPersianDigits(n)} میلی‌متر` })),
      correctId: String(mm5),
      hintText: `هر ۱ سانتی‌متر = ۱۰ میلی‌متر؛ پس ${toPersianDigits(mm5)} میلی‌متر.`,
    },
    {
      chapter: 6,
      chapterTitle: 'فصل ۶: جمع و تفریق سه رقمی',
      promptText: 'حاصل تفریق سه‌رقمی را پیدا کن:',
      mathExpr: `${toPersianDigits(a6)} − ${toPersianDigits(b6)} = □`,
      choices: makeNumChoices(rng, ans6, [-10, 10, 100, -100], 50, 900).map((n) => ({ id: String(n), label: toPersianDigits(n) })),
      correctId: String(ans6),
      hintText: `صدتایی‌ها، ده‌تایی‌ها و یکی‌ها را کم کن: ${toPersianDigits(ans6)}.`,
    },
    {
      chapter: 7,
      chapterTitle: 'فصل ۷: کسر و احتمال',
      promptText: 'نام فارسی این کسر چیست؟',
      fraction: { num: frac7.num, den: frac7.den },
      choices: rng.shuffle([
        { id: '1/2', label: 'نصف (یک‌دوم)' },
        { id: '1/3', label: 'ثلث (یک‌سوم)' },
        { id: '1/4', label: 'ربع (یک‌چهارم)' },
        { id: '1/5', label: 'یک‌پنجم' },
      ]),
      correctId: `${frac7.num}/${frac7.den}`,
      hintText: `این کسر «${frac7.label}» نام دارد.`,
    },
    {
      chapter: 8,
      chapterTitle: 'فصل ۸: آمار و نمودار',
      promptText: 'روی نمودار، اختلاف ستون سبز و ستون آبی چقدر است؟',
      miniBars: [
        { id: 'a', label: 'آبی', color: '#0284c7', count: v8a },
        { id: 'b', label: 'سبز', color: '#10b981', count: v8b },
      ],
      choices: makeNumChoices(rng, diff8, [-2, 2, 1, 4], 1, 10).map((n) => ({ id: String(n), label: toPersianDigits(n) })),
      correctId: String(diff8),
      hintText: `${toPersianDigits(v8b)} − ${toPersianDigits(v8a)} = ${toPersianDigits(diff8)}.`,
    },
  ];
}
