/**
 * Pure, DOM-free deterministic logic for Island 5 ("اندازه‌گیری").
 * Covers all 5 stations: non-standard units, folding paper strip precision,
 * centimeter ruler with zero-alignment check, millimeter magnifier (cm <-> mm),
 * guess-and-check (missing number + farm legs), and Clock Level 5 minute sweep sector.
 */

import { createRng } from '../../core/rng.js';
import { toPersianDigits } from '../../core/persian.js';
import { minuteSweepForward } from '../../engine/clock-widget.js';

export type Island5StationId = 1 | 2 | 3 | 4 | 5;

export interface Island5StationMeta {
  readonly id: Island5StationId;
  readonly title: string;
  readonly subtitle: string;
  readonly skillId: string;
  readonly skillLabel: string;
  readonly totalLevels: number;
  readonly color: string;
  readonly surface: string;
}

export const ISLAND5_STATIONS: readonly Island5StationMeta[] = [
  {
    id: 1,
    title: 'واحدهای غیراستاندارد',
    subtitle: 'اندازه‌گیری مداد، شانه و نی با گیره، پاک‌کن و چینه',
    skillId: 'island5-nonstandard',
    skillLabel: 'اندازه‌گیری با واحد غیراستاندارد',
    totalLevels: 5,
    color: '#d81b60',
    surface: '#fff0f6',
  },
  {
    id: 2,
    title: 'نوار کاغذی تاشو و دقت',
    subtitle: 'تقسیم نوار کاغذی به قسمت‌های کوچک‌تر برای اندازه‌گیری دقیق‌تر',
    skillId: 'island5-paper-strip',
    skillLabel: 'نوار کاغذی تاشو و دقت اندازه‌گیری',
    totalLevels: 5,
    color: '#f59e0b',
    surface: '#fffbeb',
  },
  {
    id: 3,
    title: 'کارگاه خط‌کش سانتی‌متری',
    subtitle: 'تراز کردن لبهٔ جسم روی صفر خط‌کش، خواندن و رسم خط سانتی‌متری',
    skillId: 'island5-cm-ruler',
    skillLabel: 'خط‌کش سانتی‌متری و تراز صفر',
    totalLevels: 6,
    color: '#0288d1',
    surface: '#f0f9ff',
  },
  {
    id: 4,
    title: 'ذره‌بین میلی‌متری',
    subtitle: 'بزرگ‌نمایی سانتی‌متر، تبدیل سانتی‌متر و میلی‌متر و تخمین طول',
    skillId: 'island5-mm-convert',
    skillLabel: 'تبدیل سانتی‌متر و میلی‌متر',
    totalLevels: 6,
    color: '#10b981',
    surface: '#ecfdf5',
  },
  {
    id: 5,
    title: 'کارآگاه حدس و آزمایش و دقیقه و ساعت',
    subtitle: 'جدول حدس عدد گمشده، معمای مزرعه و قطاع حرکت عقربهٔ دقیقه',
    skillId: 'island5-guess-clock5',
    skillLabel: 'حدس و آزمایش و مدت زمان ساعت',
    totalLevels: 5,
    color: '#7c3aed',
    surface: '#f5f3ff',
  },
] as const;

export const getIsland5StationMeta = (id: Island5StationId): Island5StationMeta =>
  ISLAND5_STATIONS[id - 1] ?? ISLAND5_STATIONS[0]!;

export const evaluateI5Attempt = (
  mistakes: number,
  ok: boolean,
): { readonly outcome: 'correct' | 'gentle-retry' | 'guided-hint'; readonly nextMistakes: number } =>
  ok
    ? { outcome: 'correct', nextMistakes: mistakes }
    : { outcome: mistakes + 1 === 1 ? 'gentle-retry' : 'guided-hint', nextMistakes: mistakes + 1 };

export const computeI5StationStars = (total: number, mistakes: number): 1 | 2 | 3 =>
  mistakes <= 1 ? 3 : mistakes <= Math.max(3, Math.ceil(total * 0.8)) ? 2 : 1;

const makeChoices = (
  rng: ReturnType<typeof createRng>,
  ans: number,
  deltas: readonly number[],
  min = 1,
  max = 120,
): number[] => {
  const s = new Set<number>([ans]);
  for (const d of rng.shuffle(deltas)) {
    if (s.size >= 4) break;
    const c = ans + d;
    if (c >= min && c <= max) s.add(c);
  }
  return rng.shuffle(Array.from(s));
};

/* ===== Station 1: Non-Standard Units ===== */
export type NonStandardUnit = 'clip' | 'eraser' | 'cube';
export type MeasureObjectKind = 'pencil' | 'comb' | 'pen' | 'straw';

export const UNIT_LABELS: Record<NonStandardUnit, string> = {
  clip: 'گیره',
  eraser: 'پاک‌کن',
  cube: 'چینه',
};

export const OBJECT_LABELS: Record<MeasureObjectKind, string> = {
  pencil: 'مداد',
  comb: 'شانه',
  pen: 'خودکار',
  straw: 'نی',
};

export interface UnitSpanResult {
  readonly exactUnits: number;
  readonly isBetween: boolean;
  readonly lower: number;
  readonly upper: number;
}

export function measureInNonStandardUnits(objectLenPx: number, unitLenPx: number): UnitSpanResult {
  const ratio = objectLenPx / Math.max(1, unitLenPx);
  const floor = Math.floor(ratio);
  const frac = ratio - floor;
  if (frac < 0.12) return { exactUnits: floor, isBetween: false, lower: floor, upper: floor };
  if (frac > 0.88) return { exactUnits: floor + 1, isBetween: false, lower: floor + 1, upper: floor + 1 };
  return { exactUnits: floor, isBetween: true, lower: floor, upper: floor + 1 };
}

export interface I5S1Level {
  readonly levelNumber: number;
  readonly mode: 'count-units' | 'between-range' | 'why-different';
  readonly objectKind: MeasureObjectKind;
  readonly unit: NonStandardUnit;
  readonly objectPx: number;
  readonly unitPx: number;
  readonly span: UnitSpanResult;
  readonly promptText: string;
  readonly choices?: readonly { readonly id: string; readonly label: string }[];
  readonly correctId?: string;
}

export function generateI5S1Levels(seed: number | string = 'i5-s1'): I5S1Level[] {
  const rng = createRng(seed);
  const o1 = rng.pick<MeasureObjectKind>(['pencil', 'pen']);
  const c1 = rng.nextInt(4, 6);
  const uPx1 = 44;

  const c2 = rng.nextInt(3, 5);
  const uPx2 = 54;

  // Between X and Y
  const bLo = rng.nextInt(3, 5);
  const uPx3 = 48;
  const objPx3 = Math.round((bLo + 0.5) * uPx3);

  const bLo2 = rng.nextInt(4, 6);
  const uPx4 = 42;
  const objPx4 = Math.round((bLo2 + 0.45) * uPx4);

  const rangeChoices = (lo: number) =>
    rng.shuffle([
      { id: `${lo}-${lo + 1}`, label: `بین ${toPersianDigits(lo)} و ${toPersianDigits(lo + 1)}` },
      { id: `${lo - 1}-${lo}`, label: `بین ${toPersianDigits(lo - 1)} و ${toPersianDigits(lo)}` },
      { id: `${lo + 1}-${lo + 2}`, label: `بین ${toPersianDigits(lo + 1)} و ${toPersianDigits(lo + 2)}` },
      { id: `${lo + 2}-${lo + 3}`, label: `بین ${toPersianDigits(lo + 2)} و ${toPersianDigits(lo + 3)}` },
    ]);

  return [
    {
      levelNumber: 1,
      mode: 'count-units',
      objectKind: o1,
      unit: 'clip',
      objectPx: c1 * uPx1,
      unitPx: uPx1,
      span: { exactUnits: c1, isBetween: false, lower: c1, upper: c1 },
      promptText: `با چیدن «گیره کاغذ» کنار ${OBJECT_LABELS[o1]}، طولش را اندازه بگیر!`,
    },
    {
      levelNumber: 2,
      mode: 'count-units',
      objectKind: 'comb',
      unit: 'eraser',
      objectPx: c2 * uPx2,
      unitPx: uPx2,
      span: { exactUnits: c2, isBetween: false, lower: c2, upper: c2 },
      promptText: 'حالا با «پاک‌کن» طول شانه را اندازه بگیر!',
    },
    {
      levelNumber: 3,
      mode: 'between-range',
      objectKind: 'straw',
      unit: 'cube',
      objectPx: objPx3,
      unitPx: uPx3,
      span: measureInNonStandardUnits(objPx3, uPx3),
      promptText: 'چینه‌ها را کنار نی بچین؛ طول نی بین کدام دو عدد است؟',
      choices: rangeChoices(bLo),
      correctId: `${bLo}-${bLo + 1}`,
    },
    {
      levelNumber: 4,
      mode: 'between-range',
      objectKind: 'pencil',
      unit: 'clip',
      objectPx: objPx4,
      unitPx: uPx4,
      span: measureInNonStandardUnits(objPx4, uPx4),
      promptText: 'طول این مداد بیشتر از چند گیره و کمتر از چند گیره است؟',
      choices: rangeChoices(bLo2),
      correctId: `${bLo2}-${bLo2 + 1}`,
    },
    {
      levelNumber: 5,
      mode: 'why-different',
      objectKind: 'pencil',
      unit: 'clip',
      objectPx: 240,
      unitPx: 40,
      span: { exactUnits: 6, isBetween: false, lower: 6, upper: 6 },
      promptText:
        'یک مداد با ۶ گیرهٔ کوچک هم‌اندازه است اما فقط با ۳ پاک‌کن بزرگ هم‌اندازه می‌شود! چرا عددها فرق دارند؟',
      choices: rng.shuffle([
        { id: 'unit-size', label: 'چون اندازهٔ گیره و پاک‌کن با هم فرق دارد' },
        { id: 'pencil-grew', label: 'چون مداد وسط بازی بزرگ‌تر شده است' },
        { id: 'wrong-start', label: 'چون نباید از کنار هم شروع کنیم' },
      ]),
      correctId: 'unit-size',
    },
  ];
}

export const getI5S1Hint = (l: I5S1Level): string =>
  l.mode === 'why-different'
    ? 'وقتی واحد اندازه‌گیری کوچک‌تر باشد (گیره)، تعداد بیشتری لازم است تا به اندازهٔ همان مداد شود!'
    : l.mode === 'between-range'
      ? `واحدها را بچین: طول این ${OBJECT_LABELS[l.objectKind]} از ${toPersianDigits(l.span.lower)} بیشتر و از ${toPersianDigits(l.span.upper)} کمتر است.`
      : `دقیقاً ${toPersianDigits(l.span.exactUnits)} ${UNIT_LABELS[l.unit]} کنار هم برابر طول ${OBJECT_LABELS[l.objectKind]} است.`;

/* ===== Station 2: Folding Paper Strip & Precision ===== */
export interface StripReading {
  readonly bigParts: number;
  readonly smallParts: number;
  readonly subdivisions: 1 | 4 | 10;
}

export function formatStripReading(r: StripReading): string {
  return r.smallParts === 0
    ? `${toPersianDigits(r.bigParts)} قسمت بزرگ`
    : `${toPersianDigits(r.bigParts)} قسمت بزرگ و ${toPersianDigits(r.smallParts)} قسمت کوچک`;
}

export interface I5S2Level {
  readonly levelNumber: number;
  readonly mode: 'fold-read' | 'why-precise';
  readonly bigParts: number;
  readonly smallParts: number;
  readonly subdivisions: 1 | 4 | 10;
  readonly promptText: string;
  readonly choices: readonly { readonly id: string; readonly label: string }[];
  readonly correctId: string;
}

export function generateI5S2Levels(seed: number | string = 'i5-s2'): I5S2Level[] {
  const rng = createRng(seed);

  const mk = (
    levelNumber: number,
    subdivisions: 1 | 4 | 10,
    bigParts: number,
    smallParts: number,
    promptText: string,
  ): I5S2Level => {
    const correctId = `${bigParts}-${smallParts}`;
    const opts = new Map<string, string>([
      [correctId, formatStripReading({ bigParts, smallParts, subdivisions })],
    ]);
    const candidates: Array<[number, number]> = [
      [bigParts + 1, smallParts],
      [Math.max(1, bigParts - 1), smallParts],
      [bigParts, Math.min(subdivisions - 1, smallParts + 1)],
      [bigParts, Math.max(0, smallParts - 1)],
      [bigParts, Math.min(subdivisions - 1, smallParts + 2)],
    ];
    for (const [b, s] of rng.shuffle(candidates)) {
      if (opts.size >= 4) break;
      const k = `${b}-${s}`;
      if (!opts.has(k)) opts.set(k, formatStripReading({ bigParts: b, smallParts: s, subdivisions }));
    }
    return {
      levelNumber,
      mode: 'fold-read',
      bigParts,
      smallParts,
      subdivisions,
      promptText,
      choices: rng.shuffle(Array.from(opts.entries()).map(([id, label]) => ({ id, label }))),
      correctId,
    };
  };

  return [
    mk(1, 1, rng.nextInt(2, 4), 0, 'نوار کاغذی با قسمت‌های بزرگ را ببین! طول این روبان چند قسمت بزرگ است؟'),
    mk(2, 4, rng.nextInt(1, 2), rng.nextInt(1, 3), 'نوار را تا زدیم تا هر بخش بزرگ ۴ قسمت کوچک شود. طول مداد را بخوان!'),
    mk(3, 4, rng.nextInt(2, 3), rng.nextInt(2, 3), 'روی نوار ۴‌قسمتی، طول این خودکار چقدر است؟'),
    mk(4, 10, rng.nextInt(1, 2), rng.nextInt(3, 8), 'حالا هر بخش بزرگ به ۱۰ قسمت مساوی تقسیم شده! طول دقیق را بخوان:'),
    {
      levelNumber: 5,
      mode: 'why-precise',
      bigParts: 2,
      smallParts: 6,
      subdivisions: 10,
      promptText: 'کدام نوار کاغذی اندازه‌گیری دقیق‌تری به ما می‌دهد؟',
      choices: rng.shuffle([
        { id: 'sub-10', label: 'نواری که هر بخشش به ۱۰ قسمت کوچک‌تر تقسیم شده است' },
        { id: 'sub-4', label: 'نواری که هر بخشش فقط به ۴ قسمت تقسیم شده است' },
        { id: 'sub-1', label: 'نواری که اصلاً تا نخورده و قسمت کوچک ندارد' },
      ]),
      correctId: 'sub-10',
    },
  ];
}

export const getI5S2Hint = (l: I5S2Level): string =>
  l.mode === 'why-precise'
    ? 'هرچه واحدهای نوار کوچک‌تر و ریزتر باشند (۱۰ قسمت مساوی)، طول را دقیق‌تر می‌توانیم بخوانیم!'
    : `ابتدا قسمت‌های بزرگ کامل (${toPersianDigits(l.bigParts)}) و بعد قسمت‌های کوچک باقی‌مانده (${toPersianDigits(l.smallParts)}) را بشمار.`;

/* ===== Station 3: Centimeter Ruler Workshop ===== */
export interface RulerCheckResult {
  readonly alignedAtZero: boolean;
  readonly startedAtOne: boolean;
  readonly measuredCm: number;
}

export function checkRulerAlignment(startMarkCm: number, objectLengthCm: number): RulerCheckResult {
  const s = Math.round(startMarkCm);
  return {
    alignedAtZero: s === 0,
    startedAtOne: s === 1,
    measuredCm: objectLengthCm,
  };
}

export interface I5S3Level {
  readonly levelNumber: number;
  readonly mode: 'align-and-read' | 'read-cm' | 'between-cm' | 'draw-line';
  readonly startOffsetCm: number;
  readonly lengthCm: number;
  readonly isBetween?: boolean;
  readonly promptText: string;
  readonly choices?: readonly number[];
  readonly rangeChoices?: readonly { readonly id: string; readonly label: string }[];
  readonly correctId?: string;
}

export function generateI5S3Levels(seed: number | string = 'i5-s3'): I5S3Level[] {
  const rng = createRng(seed);
  const len1 = rng.nextInt(4, 8);
  const len2 = rng.nextInt(5, 9);
  const len3 = rng.nextInt(3, 7);
  const betLo = rng.nextInt(4, 8);
  const draw1 = rng.pick([4, 5, 6]);
  const draw2 = rng.pick([7, 8, 9].filter((n) => n !== draw1));

  return [
    {
      levelNumber: 1,
      mode: 'align-and-read',
      startOffsetCm: 1, // Deliberately starts at 1 so child aligns to 0!
      lengthCm: len1,
      promptText: 'اول خط‌کش را طوری جابه‌جا کن که لبهٔ مداد دقیقاً روی «۰» باشد، بعد طولش را به سانتی‌متر انتخاب کن!',
      choices: makeChoices(rng, len1, [-1, 1, 2, -2], 2, 12),
    },
    {
      levelNumber: 2,
      mode: 'align-and-read',
      startOffsetCm: 2,
      lengthCm: len2,
      promptText: 'دقت کن لبهٔ جسم روی صفر نیست! اول روی صفر تراز کن و طولش را بخوان:',
      choices: makeChoices(rng, len2, [-1, 1, 2, -2], 2, 12),
    },
    {
      levelNumber: 3,
      mode: 'read-cm',
      startOffsetCm: 0,
      lengthCm: len3,
      promptText: 'این خط رنگی از صفر شروع شده است. طول آن چند سانتی‌متر است؟',
      choices: makeChoices(rng, len3, [-1, 1, 2, -2], 1, 12),
    },
    {
      levelNumber: 4,
      mode: 'between-cm',
      startOffsetCm: 0,
      lengthCm: betLo + 0.5,
      isBetween: true,
      promptText: 'سر مداد دقیقاً روی خط عدد نیست! طولش بین کدام دو سانتی‌متر است؟',
      rangeChoices: rng.shuffle([
        { id: `${betLo}-${betLo + 1}`, label: `بین ${toPersianDigits(betLo)} و ${toPersianDigits(betLo + 1)} سانتی‌متر` },
        { id: `${betLo - 1}-${betLo}`, label: `بین ${toPersianDigits(betLo - 1)} و ${toPersianDigits(betLo)} سانتی‌متر` },
        { id: `${betLo + 1}-${betLo + 2}`, label: `بین ${toPersianDigits(betLo + 1)} و ${toPersianDigits(betLo + 2)} سانتی‌متر` },
      ]),
      correctId: `${betLo}-${betLo + 1}`,
    },
    {
      levelNumber: 5,
      mode: 'draw-line',
      startOffsetCm: 0,
      lengthCm: draw1,
      promptText: `با دکمه‌های زیر خطی به طول دقیق ${toPersianDigits(draw1)} سانتی‌متر رسم کن!`,
    },
    {
      levelNumber: 6,
      mode: 'draw-line',
      startOffsetCm: 0,
      lengthCm: draw2,
      promptText: `آفرین! حالا خطی به طول ${toPersianDigits(draw2)} سانتی‌متر بکش!`,
    },
  ];
}

export const getI5S3Hint = (l: I5S3Level, currentStartCm: number): string =>
  currentStartCm !== 0
    ? 'یادت باشد اندازه‌گیری همیشه از «صفر» خط‌کش شروع می‌شود، نه از ۱ یا ۲! دکمهٔ «تراز روی صفر» را بزن.'
    : l.mode === 'draw-line'
      ? `خط را از صفر تا عدد ${toPersianDigits(l.lengthCm)} سانتی‌متر ادامه بده.`
      : `نوک جسم روی عدد ${toPersianDigits(Math.floor(l.lengthCm))} ${l.isBetween ? `تا ${toPersianDigits(Math.ceil(l.lengthCm))}` : ''} قرار دارد.`;

/* ===== Station 4: Millimeter Magnifier & cm <-> mm Conversion ===== */
export const cmToMm = (cm: number, extraMm = 0): number => Math.round(cm * 10 + extraMm);

export function mmToCmAndMm(totalMm: number): { readonly cm: number; readonly mm: number } {
  const safe = Math.max(0, Math.trunc(totalMm));
  return { cm: Math.floor(safe / 10), mm: safe % 10 };
}

export interface I5S4Level {
  readonly levelNumber: number;
  readonly mode: 'dual-read' | 'mm-to-cm' | 'cm-to-mm' | 'estimate-real';
  readonly totalMm: number;
  readonly cm: number;
  readonly mm: number;
  readonly promptText: string;
  readonly choices: readonly { readonly id: string; readonly label: string }[];
  readonly correctId: string;
}

export function generateI5S4Levels(seed: number | string = 'i5-s4'): I5S4Level[] {
  const rng = createRng(seed);
  const d1 = rng.pick([14, 24, 27, 33, 18]);
  const d1p = mmToCmAndMm(d1);

  const m2 = rng.pick([11, 19, 20, 25, 32]);
  const m2p = mmToCmAndMm(m2);

  const c3 = rng.pick([2, 3, 4, 5]);
  const mm3 = cmToMm(c3);

  const c4 = rng.pick([16, 23, 35, 29]);
  const c4p = mmToCmAndMm(c4);

  const estItem = rng.pick([
    { label: 'طول یک پاک‌کن کوچک', ans: 4, alt: 14 },
    { label: 'طول یک مداد نو', ans: 15, alt: 5 },
    { label: 'طول یک گیره کاغذ', ans: 3, alt: 12 },
    { label: 'عرض یک لیوان کوچک', ans: 6, alt: 16 },
  ]);

  const dualLabel = (mm: number) => {
    const p = mmToCmAndMm(mm);
    return p.mm === 0
      ? `${toPersianDigits(p.cm)} سانتی‌متر (${toPersianDigits(mm)} میلی‌متر)`
      : `${toPersianDigits(p.cm)} سانتی‌متر و ${toPersianDigits(p.mm)} میلی‌متر`;
  };

  return [
    {
      levelNumber: 1,
      mode: 'dual-read',
      totalMm: d1,
      cm: d1p.cm,
      mm: d1p.mm,
      promptText: 'در ذره‌بین، هر سانتی‌متر ۱۰ میلی‌متر است! طول نوار رنگی چقدر است؟',
      choices: makeChoices(rng, d1, [-1, 1, 2, -2, 10], 10, 40).map((v) => ({
        id: String(v),
        label: `${toPersianDigits(v)} میلی‌متر`,
      })),
      correctId: String(d1),
    },
    {
      levelNumber: 2,
      mode: 'dual-read',
      totalMm: c4,
      cm: c4p.cm,
      mm: c4p.mm,
      promptText: `طول نوار به دو صورت خوانده می‌شود؛ کدام گزینه برابر ${toPersianDigits(c4)} میلی‌متر است؟`,
      choices: rng.shuffle([
        { id: String(c4), label: dualLabel(c4) },
        { id: String(c4 + 10), label: dualLabel(c4 + 10) },
        { id: String(Math.max(10, c4 - 1)), label: dualLabel(Math.max(10, c4 - 1)) },
        { id: String(c4 + 2), label: dualLabel(c4 + 2) },
      ]),
      correctId: String(c4),
    },
    {
      levelNumber: 3,
      mode: 'cm-to-mm',
      totalMm: mm3,
      cm: c3,
      mm: 0,
      promptText: `${toPersianDigits(c3)} سانتی‌متر برابر با چند میلی‌متر است؟`,
      choices: makeChoices(rng, mm3, [10, -10, 5, -5], 10, 90).map((v) => ({
        id: String(v),
        label: `${toPersianDigits(v)} میلی‌متر`,
      })),
      correctId: String(mm3),
    },
    {
      levelNumber: 4,
      mode: 'mm-to-cm',
      totalMm: m2,
      cm: m2p.cm,
      mm: m2p.mm,
      promptText: `${toPersianDigits(m2)} میلی‌متر یعنی چند سانتی‌متر و چند میلی‌متر؟`,
      choices: rng.shuffle([
        { id: String(m2), label: dualLabel(m2) },
        { id: String(m2 + 10), label: dualLabel(m2 + 10) },
        { id: String(m2 + 3), label: dualLabel(m2 + 3) },
        { id: String(Math.max(5, m2 - 3)), label: dualLabel(Math.max(5, m2 - 3)) },
      ]),
      correctId: String(m2),
    },
    {
      levelNumber: 5,
      mode: 'cm-to-mm',
      totalMm: 10,
      cm: 1,
      mm: 0,
      promptText: 'یادآوری طلایی: ۱ سانتی‌متر دقیقاً چند میلی‌متر است؟',
      choices: rng.shuffle([
        { id: '10', label: '۱۰ میلی‌متر' },
        { id: '5', label: '۵ میلی‌متر' },
        { id: '100', label: '۱۰۰ میلی‌متر' },
        { id: '20', label: '۲۰ میلی‌متر' },
      ]),
      correctId: '10',
    },
    {
      levelNumber: 6,
      mode: 'estimate-real',
      totalMm: estItem.ans * 10,
      cm: estItem.ans,
      mm: 0,
      promptText: `تخمین بزن! ${estItem.label} به کدام طول نزدیک‌تر است؟`,
      choices: rng.shuffle([
        { id: String(estItem.ans), label: `حدود ${toPersianDigits(estItem.ans)} سانتی‌متر` },
        { id: String(estItem.alt), label: `حدود ${toPersianDigits(estItem.alt)} سانتی‌متر` },
      ]),
      correctId: String(estItem.ans),
    },
  ];
}

export const getI5S4Hint = (l: I5S4Level): string =>
  l.mode === 'estimate-real'
    ? `معمولاً ${l.promptText.includes('مداد') ? 'یک مداد نو بلندتر از یک وجب است' : 'این وسیله کوچک است'} — نزدیک به ${toPersianDigits(l.cm)} سانتی‌متر!`
    : `هر ۱ سانتی‌متر = ۱۰ میلی‌متر است؛ پس ${toPersianDigits(l.cm)} سانتی‌متر و ${toPersianDigits(l.mm)} میلی‌متر = ${toPersianDigits(l.totalMm)} میلی‌متر.`;

/* ===== Station 5: Guess-and-Check & Clock Level 5 (Sweep Sector) ===== */
export type GuessFeedback = 'too-low' | 'too-high' | 'exact';

export function evaluateGuess(guess: number, target: number): GuessFeedback {
  if (guess < target) return 'too-low';
  if (guess > target) return 'too-high';
  return 'exact';
}

export const calculateFarmLegs = (twoLegged: number, fourLegged: number): number =>
  twoLegged * 2 + fourLegged * 4;

export interface I5S5Level {
  readonly levelNumber: number;
  readonly mode: 'guess-equation' | 'farm-legs' | 'clock-sweep';
  readonly promptText: string;
  // Equation guess
  readonly addend?: number;
  readonly eqTotal?: number;
  readonly targetNumber?: number;
  // Farm legs
  readonly totalAnimals?: number;
  readonly targetLegs?: number;
  readonly targetBirds?: number;
  readonly targetSheep?: number;
  // Clock Level 5 sweep
  readonly clockHour?: number;
  readonly fromMinute?: number;
  readonly toMinute?: number;
  readonly sweepMinutes?: number;
  readonly choices?: readonly number[];
}

export function generateI5S5Levels(seed: number | string = 'i5-s5'): I5S5Level[] {
  const rng = createRng(seed);

  // L1 & L2: Missing number equation (□ + addend = eqTotal)
  const add1 = rng.pick([17, 14, 18, 23]);
  const ans1 = rng.pick([26, 34, 29, 32]);
  const add2 = rng.pick([15, 22, 19]);
  const ans2 = rng.pick([28, 36, 41]);

  // L3: Farm animals (birds 2 legs + sheep 4 legs)
  const birds = rng.nextInt(2, 4);
  const sheep = rng.nextInt(2, 4);
  const totalAnimals = birds + sheep;
  const targetLegs = calculateFarmLegs(birds, sheep);

  // L4: Clock sweep — e.g. from 2:00 to 2:30 (30 min), or 4:00 to 4:15 (15 min), etc.
  const sweep1 = rng.pick([
    { h: 2, from: 0, to: 30 },
    { h: 5, from: 0, to: 15 },
    { h: 7, from: 15, to: 45 },
  ]);
  const diff1 = minuteSweepForward(sweep1.from, sweep1.to);

  // L5: Quarter-turn / corner of rectangle = 15 minutes
  const sweep2 = rng.pick([
    { h: 3, from: 0, to: 15 },
    { h: 6, from: 15, to: 30 },
    { h: 9, from: 30, to: 45 },
  ]);
  const diff2 = minuteSweepForward(sweep2.from, sweep2.to);

  return [
    {
      levelNumber: 1,
      mode: 'guess-equation',
      addend: add1,
      eqTotal: ans1 + add1,
      targetNumber: ans1,
      promptText: 'با راهبرد «حدس و آزمایش» عدد جای خالی را پیدا کن! بعد از هر حدس به راهنمای جدول نگاه کن:',
    },
    {
      levelNumber: 2,
      mode: 'guess-equation',
      addend: add2,
      eqTotal: ans2 + add2,
      targetNumber: ans2,
      promptText: 'یک معمای دیگر! عدد را حدس بزن تا به حاصل دقیق برسیم:',
    },
    {
      levelNumber: 3,
      mode: 'farm-legs',
      totalAnimals,
      targetLegs,
      targetBirds: birds,
      targetSheep: sheep,
      promptText: `در مزرعه روی هم ${toPersianDigits(totalAnimals)} حیوان (شترمرغ دوپا و گوسفند چهارپا) هستند و مجموع پاهایشان ${toPersianDigits(targetLegs)} است. چند شترمرغ و چند گوسفند داریم؟`,
    },
    {
      levelNumber: 4,
      mode: 'clock-sweep',
      clockHour: sweep1.h,
      fromMinute: sweep1.from,
      toMinute: sweep1.to,
      sweepMinutes: diff1,
      promptText: 'به قطاع رنگی روی ساعت نگاه کن! عقربهٔ بزرگ چند دقیقه چرخیده است؟',
      choices: rng.shuffle([15, 20, 30, 45]),
    },
    {
      levelNumber: 5,
      mode: 'clock-sweep',
      clockHour: sweep2.h,
      fromMinute: sweep2.from,
      toMinute: sweep2.to,
      sweepMinutes: diff2,
      promptText: 'قطاع رنگی به اندازهٔ یک گوشهٔ مستطیل (ربع دایره) است! این حرکت برابر چند دقیقه است؟',
      choices: rng.shuffle([10, 15, 30, 45]),
    },
  ];
}

export const getI5S5Hint = (l: I5S5Level): string =>
  l.mode === 'guess-equation'
    ? `اگر ${toPersianDigits(l.targetNumber ?? 0)} را در جای خالی بگذاریم: ${toPersianDigits(l.targetNumber ?? 0)} + ${toPersianDigits(l.addend ?? 0)} = ${toPersianDigits(l.eqTotal ?? 0)}.`
    : l.mode === 'farm-legs'
      ? `امتحان کن: ${toPersianDigits(l.targetBirds ?? 0)} شترمرغ (${toPersianDigits((l.targetBirds ?? 0) * 2)} پا) + ${toPersianDigits(l.targetSheep ?? 0)} گوسفند (${toPersianDigits((l.targetSheep ?? 0) * 4)} پا) = ${toPersianDigits(l.targetLegs ?? 0)} پا!`
      : `هر شماره روی ساعت ۵ دقیقه است؛ قطاع رنگی برابر ${toPersianDigits(l.sweepMinutes ?? 15)} دقیقه (یک گوشهٔ مستطیل = ۱۵ دقیقه) است.`;
