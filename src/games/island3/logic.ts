/**
 * Pure, DOM-free deterministic game logic for Island 3 ("اشکال هندسی").
 * Covers all 5 stations: Polygons (sides & corners), 7-Piece Tangram & Iranian Tessellation,
 * 2-Way Mirror Symmetry, 4-Way Carpet Symmetry, and Pattern Detective + Clock Level 3 (Quarter/Half).
 */

import { createRng } from '../../core/rng.js';
import { toPersianDigits } from '../../core/persian.js';
import {
  formatClockQuarterPhrase,
  formatDigitalTimePersian,
} from '../../engine/clock-widget.js';

export type Island3StationId = 1 | 2 | 3 | 4 | 5;

export interface Island3StationMeta {
  readonly id: Island3StationId;
  readonly title: string;
  readonly subtitle: string;
  readonly skillId: string;
  readonly skillLabel: string;
  readonly totalLevels: number;
  readonly color: string;
  readonly surface: string;
}

export const ISLAND3_STATIONS: readonly Island3StationMeta[] = [
  {
    id: 1,
    title: 'کارخانهٔ چندضلعی‌ها',
    subtitle: 'لمس ضلع‌ها و گوشه‌ها، کشف چندضلعی‌ها و تفاوت مربع و مستطیل',
    skillId: 'island3-polygons',
    skillLabel: 'شناخت چندضلعی‌ها، ضلع و گوشه',
    totalLevels: 5,
    color: '#2e9d6f',
    surface: '#eefbf4',
  },
  {
    id: 2,
    title: 'تانگرام ۷‌تکه و کاشی‌کاری ایرانی',
    subtitle: 'چسباندن قطعات هندسی با چرخش و پر کردن کاشی‌کاری بدون فاصله',
    skillId: 'island3-tangram-tile',
    skillLabel: 'تانگرام، چرخش شکل و کاشی‌کاری',
    totalLevels: 5,
    color: '#0ea5e9',
    surface: '#f0f9ff',
  },
  {
    id: 3,
    title: 'نقاش آینه‌ای: تقارن دونیمه‌ای',
    subtitle: 'ساخت قرینهٔ رنگی در خط تقارن عمودی و افقی + تشخیص بی‌تقارن‌ها',
    skillId: 'island3-symmetry-half',
    skillLabel: 'تقارن دونیمه‌ای و خط تقارن',
    totalLevels: 5,
    color: '#ec4899',
    surface: '#fdf2f8',
  },
  {
    id: 4,
    title: 'قالی‌چه‌بافی: تقارن چهارقسمتی',
    subtitle: 'بافتن طرح قالیچهٔ ایرانی با دو خط تقارن عمودی و افقی',
    skillId: 'island3-symmetry-quad',
    skillLabel: 'تقارن چهارقسمتی (دو خط تقارن)',
    totalLevels: 5,
    color: '#d97706',
    surface: '#fffbeb',
  },
  {
    id: 5,
    title: 'کارآگاه الگویابی و ساعت نیم و ربع',
    subtitle: 'الگوهای شکلی مثلثی و عددی + ساعت‌های ربع، نیم و ربع مانده',
    skillId: 'island3-patterns-clock3',
    skillLabel: 'الگویابی شکلی و ساعت نیم و ربع',
    totalLevels: 5,
    color: '#7c3aed',
    surface: '#f5f3ff',
  },
] as const;

export function getIsland3StationMeta(id: Island3StationId): Island3StationMeta {
  const found = ISLAND3_STATIONS[id - 1];
  if (!found) {
    throw new RangeError(`Unknown Island 3 station id: ${id}`);
  }
  return found;
}

export type I3AttemptOutcome = 'correct' | 'gentle-retry' | 'guided-hint';

export function evaluateI3Attempt(
  mistakesOnLevel: number,
  isCorrect: boolean,
): { readonly outcome: I3AttemptOutcome; readonly nextMistakes: number } {
  if (isCorrect) return { outcome: 'correct', nextMistakes: mistakesOnLevel };
  const nextMistakes = Math.max(0, Math.trunc(mistakesOnLevel)) + 1;
  return { outcome: nextMistakes === 1 ? 'gentle-retry' : 'guided-hint', nextMistakes };
}

export function computeI3StationStars(totalLevels: number, totalMistakes: number): 1 | 2 | 3 {
  const m = Math.max(0, Math.trunc(totalMistakes));
  if (m <= 1) return 3;
  if (m <= Math.max(3, Math.ceil(totalLevels * 0.8))) return 2;
  return 1;
}

/* ============================================================================
 * Station 1 — کارخانهٔ چندضلعی‌ها (5 Levels)
 * ========================================================================== */

export type ShapeKind = 'triangle' | 'square' | 'rectangle' | 'pentagon' | 'hexagon' | 'circle';

export interface PolygonInfo {
  readonly kind: ShapeKind;
  readonly nameFa: string;
  readonly sides: number;
  readonly corners: number;
  readonly isPolygon: boolean;
  readonly color: string;
  readonly note: string;
}

export const POLYGON_CATALOG: Record<ShapeKind, PolygonInfo> = {
  triangle: {
    kind: 'triangle',
    nameFa: 'مثلث',
    sides: 3,
    corners: 3,
    isPolygon: true,
    color: '#ef4444',
    note: '۳ ضلع راست و ۳ گوشه دارد.',
  },
  square: {
    kind: 'square',
    nameFa: 'مربع',
    sides: 4,
    corners: 4,
    isPolygon: true,
    color: '#0ea5e9',
    note: '۴ ضلع کاملاً مساوی و ۴ گوشه دارد.',
  },
  rectangle: {
    kind: 'rectangle',
    nameFa: 'مستطیل',
    sides: 4,
    corners: 4,
    isPolygon: true,
    color: '#10b981',
    note: '۴ ضلع و ۴ گوشه دارد و ضلع‌های روبه‌رو با هم مساوی‌اند.',
  },
  pentagon: {
    kind: 'pentagon',
    nameFa: 'پنج‌ضلعی',
    sides: 5,
    corners: 5,
    isPolygon: true,
    color: '#f59e0b',
    note: '۵ ضلع راست و ۵ گوشه دارد.',
  },
  hexagon: {
    kind: 'hexagon',
    nameFa: 'شش‌ضلعی',
    sides: 6,
    corners: 6,
    isPolygon: true,
    color: '#8b5cf6',
    note: '۶ ضلع راست و ۶ گوشه دارد.',
  },
  circle: {
    kind: 'circle',
    nameFa: 'دایره',
    sides: 0,
    corners: 0,
    isPolygon: false,
    color: '#ec4899',
    note: 'خط خمیده دارد؛ ضلع راست و گوشه ندارد، پس چندضلعی نیست!',
  },
};

export function getPolygonInfo(kind: ShapeKind): PolygonInfo {
  return POLYGON_CATALOG[kind];
}

export function isPolygonShape(kind: ShapeKind): boolean {
  return POLYGON_CATALOG[kind].isPolygon;
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

/**
 * Generates clean SVG polygon vertex points centered at (cx, cy).
 */
export function getShapeVertices(kind: ShapeKind, cx = 140, cy = 110, r = 74): Point2D[] {
  if (kind === 'circle') return [];
  if (kind === 'square') {
    const h = 58;
    return [
      { x: cx - h, y: cy - h },
      { x: cx + h, y: cy - h },
      { x: cx + h, y: cy + h },
      { x: cx - h, y: cy + h },
    ];
  }
  if (kind === 'rectangle') {
    return [
      { x: cx - 84, y: cy - 48 },
      { x: cx + 84, y: cy - 48 },
      { x: cx + 84, y: cy + 48 },
      { x: cx - 84, y: cy + 48 },
    ];
  }
  const n = POLYGON_CATALOG[kind].sides;
  return Array.from({ length: n }, (_, i) => {
    const angle = (i * 2 * Math.PI) / n - Math.PI / 2;
    return {
      x: Number((cx + r * Math.cos(angle)).toFixed(1)),
      y: Number((cy + r * Math.sin(angle)).toFixed(1)),
    };
  });
}

export type I3Station1Mode = 'inspect-polygon' | 'non-polygon-pick' | 'square-vs-rect';

export interface I3Station1Level {
  readonly levelNumber: number;
  readonly mode: I3Station1Mode;
  readonly targetShape: ShapeKind;
  readonly promptText: string;
  readonly shapeChoices?: readonly ShapeKind[];
  readonly questionChoices?: readonly { readonly id: string; readonly label: string }[];
  readonly correctChoiceId?: string;
}

export function generateI3Station1Levels(seed: number | string = 'i3-s1'): I3Station1Level[] {
  const rng = createRng(seed);
  const polyPool: ShapeKind[] = ['triangle', 'square', 'rectangle', 'pentagon', 'hexagon'];
  const picked3 = rng.sample(polyPool, 3);
  if (!picked3.includes('pentagon') && !picked3.includes('hexagon')) {
    picked3[2] = rng.pick(['pentagon', 'hexagon']);
  }

  const makeNameChoices = (target: ShapeKind): ShapeKind[] => {
    const set = new Set<ShapeKind>([target]);
    for (const cand of rng.shuffle(polyPool)) {
      if (set.size >= 4) break;
      set.add(cand);
    }
    return rng.shuffle(Array.from(set));
  };

  const askDiff = rng.nextBool(0.5);
  const compareChoices = askDiff
    ? rng.shuffle([
        { id: 'all-equal', label: 'در مربع هر ۴ ضلع مساوی‌اند، اما در مستطیل ضلع‌های روبه‌رو مساوی‌اند' },
        { id: 'diff-corners', label: 'مربع ۵ گوشه دارد ولی مستطیل ۴ گوشه دارد' },
        { id: 'curved', label: 'مستطیل ضلع خمیده دارد ولی مربع ضلع راست دارد' },
      ])
    : rng.shuffle([
        { id: 'both-4', label: 'هر دو ۴ ضلع راست و ۴ گوشه دارند' },
        { id: 'both-3', label: 'هر دو ۳ ضلع و ۳ گوشه دارند' },
        { id: 'both-circle', label: 'هر دو مثل دایره هیچ گوشه‌ای ندارند' },
      ]);

  return [
    ...picked3.map((shape, i): I3Station1Level => ({
      levelNumber: i + 1,
      mode: 'inspect-polygon',
      targetShape: shape,
      promptText:
        'روی همهٔ ضلع‌ها و گوشه‌های این شکل ضربه بزن تا بشماری، بعد نام دقیقش را انتخاب کن!',
      shapeChoices: makeNameChoices(shape),
    })),
    {
      levelNumber: 4,
      mode: 'non-polygon-pick',
      targetShape: 'circle',
      promptText: 'کدام شکل چندضلعی نیست (ضلع راست و گوشه ندارد)؟ روی آن بزن!',
      shapeChoices: rng.shuffle(['circle', ...rng.sample(polyPool, 3)]),
    },
    {
      levelNumber: 5,
      mode: 'square-vs-rect',
      targetShape: 'square',
      promptText: askDiff
        ? 'مربع و مستطیل را اندازه‌گیری کن! چه تفاوتی با هم دارند؟'
        : 'مربع و مستطیل را اندازه‌گیری کن! چه شباهتی با هم دارند؟',
      questionChoices: compareChoices,
      correctChoiceId: askDiff ? 'all-equal' : 'both-4',
    },
  ];
}

export function getI3Station1Hint(level: I3Station1Level): string {
  if (level.mode === 'non-polygon-pick') {
    return 'چندضلعی‌ها فقط از خط‌های راست و گوشه ساخته می‌شوند؛ اما دایره خط خمیده دارد و گوشه ندارد!';
  }
  if (level.mode === 'square-vs-rect') {
    return 'دکمهٔ «اندازه‌گیری ضلع‌ها» را بزن! هر دو ۴ ضلع و ۴ گوشه دارند؛ ولی در مربع هر ۴ ضلع هم‌اندازه‌اند و در مستطیل فقط ضلع‌های روبه‌رو مساوی‌اند.';
  }
  const info = getPolygonInfo(level.targetShape);
  return `این شکل ${toPersianDigits(info.sides)} ضلع و ${toPersianDigits(info.corners)} گوشه دارد (در هر چندضلعی تعداد ضلع و گوشه برابر است)، پس نامش «${info.nameFa}» است.`;
}

/* ============================================================================
 * Station 2 — تانگرام ۷‌تکه و کاشی‌کاری ایرانی (5 Levels)
 * ========================================================================== */

export function normalizeAngle360(deg: number): number {
  return ((Math.round(deg) % 360) + 360) % 360;
}

export interface TangramSnapResult {
  readonly snapped: boolean;
  readonly distance: number;
  readonly rotationMatches: boolean;
}

/**
 * Pure magnetic snap validator checking both spatial distance and allowed symmetry angles.
 */
export function checkTangramSnap(
  piecePos: Point2D,
  targetPos: Point2D,
  pieceRotation: number,
  allowedRotations: readonly number[],
  snapRadius = 42,
): TangramSnapResult {
  const distance = Math.hypot(piecePos.x - targetPos.x, piecePos.y - targetPos.y);
  const normRot = normalizeAngle360(pieceRotation);
  const rotationMatches = allowedRotations.some((a) => normalizeAngle360(a) === normRot);
  return {
    snapped: distance <= snapRadius && rotationMatches,
    distance,
    rotationMatches,
  };
}

export type TileShapeKind = 'triangle' | 'square' | 'hexagon' | 'circle';

/**
 * Regular triangles, squares, and hexagons tile the plane with zero gaps; circles always leave gaps.
 */
export function canTileWithoutGaps(shape: TileShapeKind): boolean {
  return shape !== 'circle';
}

export interface TangramPieceSpec {
  readonly id: string;
  readonly labelFa: string;
  readonly color: string;
  /** Local polygon vertices centered around (0, 0) in SVG units. */
  readonly localPoints: readonly Point2D[];
  readonly target: Point2D;
  readonly allowedRotations: readonly number[];
  readonly initialRotation: number;
  readonly prePlaced: boolean;
}

export interface I3Station2Level {
  readonly levelNumber: number;
  readonly mode: 'tangram' | 'tessellation' | 'tessellation-quiz';
  readonly promptText: string;
  readonly pieces?: readonly TangramPieceSpec[];
  readonly tileKind?: 'square' | 'hexagon';
  readonly tileCount?: number;
  readonly tileChoices?: readonly { readonly kind: TileShapeKind; readonly label: string }[];
}

export function generateI3Station2Levels(seed: number | string = 'i3-s2'): I3Station2Level[] {
  const rng = createRng(seed);
  const rot45 = rng.pick([45, 90, 135, 180]);
  const rot90 = rng.pick([90, 180, 270]);

  // Level 1: 3-piece cheerful house (square base + roof triangle + side small triangle)
  const housePieces: TangramPieceSpec[] = [
    {
      id: 'base-sq',
      labelFa: 'مربع پایه',
      color: '#f59e0b',
      localPoints: [
        { x: -34, y: -34 },
        { x: 34, y: -34 },
        { x: 34, y: 34 },
        { x: -34, y: 34 },
      ],
      target: { x: 150, y: 144 },
      allowedRotations: [0, 90, 180, 270],
      initialRotation: 45,
      prePlaced: false,
    },
    {
      id: 'roof-tri',
      labelFa: 'مثلث سقف',
      color: '#ef4444',
      localPoints: [
        { x: 0, y: -36 },
        { x: 46, y: 20 },
        { x: -46, y: 20 },
      ],
      target: { x: 150, y: 90 },
      allowedRotations: [0],
      initialRotation: rot90,
      prePlaced: false,
    },
    {
      id: 'tree-tri',
      labelFa: 'مثلث درخت',
      color: '#10b981',
      localPoints: [
        { x: 0, y: -30 },
        { x: 26, y: 24 },
        { x: -26, y: 24 },
      ],
      target: { x: 226, y: 154 },
      allowedRotations: [0],
      initialRotation: 180,
      prePlaced: false,
    },
  ];

  // Level 2: 4-piece boat/rocket tangram
  const boatPieces: TangramPieceSpec[] = [
    {
      id: 'hull-sq',
      labelFa: 'بدنهٔ مربع',
      color: '#0ea5e9',
      localPoints: [
        { x: -32, y: -32 },
        { x: 32, y: -32 },
        { x: 32, y: 32 },
        { x: -32, y: 32 },
      ],
      target: { x: 150, y: 150 },
      allowedRotations: [0, 90, 180, 270],
      initialRotation: 0,
      prePlaced: true,
    },
    {
      id: 'bow-tri',
      labelFa: 'مثلث جلو',
      color: '#ef4444',
      localPoints: [
        { x: -24, y: -32 },
        { x: 34, y: -32 },
        { x: -24, y: 32 },
      ],
      target: { x: 206, y: 150 },
      allowedRotations: [0],
      initialRotation: rot90,
      prePlaced: false,
    },
    {
      id: 'stern-tri',
      labelFa: 'مثلث عقب',
      color: '#f59e0b',
      localPoints: [
        { x: 24, y: -32 },
        { x: 24, y: 32 },
        { x: -34, y: -32 },
      ],
      target: { x: 94, y: 150 },
      allowedRotations: [0],
      initialRotation: 180,
      prePlaced: false,
    },
    {
      id: 'sail-tri',
      labelFa: 'بادبان بزرگ',
      color: '#8b5cf6',
      localPoints: [
        { x: 0, y: -44 },
        { x: 40, y: 26 },
        { x: -40, y: 26 },
      ],
      target: { x: 150, y: 92 },
      allowedRotations: [0],
      initialRotation: rot45,
      prePlaced: false,
    },
  ];

  // Level 3: Classic 7-piece Tangram square (140x140 centered at 150,115 -> x:80..220, y:45..185)
  // Exact canonical 7-piece subdivision! 3 pieces anchored, 4 key pieces interactive to rotate & snap.
  const classic7Pieces: TangramPieceSpec[] = [
    {
      id: 't7-large1',
      labelFa: 'مثلث بزرگ ۱',
      color: '#ef4444',
      localPoints: [
        { x: -46.7, y: -23.3 },
        { x: 23.3, y: -23.3 },
        { x: -46.7, y: 46.7 },
      ],
      target: { x: 126.7, y: 68.3 },
      allowedRotations: [0],
      initialRotation: 0,
      prePlaced: true,
    },
    {
      id: 't7-large2',
      labelFa: 'مثلث بزرگ ۲',
      color: '#f97316',
      localPoints: [
        { x: -23.3, y: -46.7 },
        { x: -23.3, y: 93.3 },
        { x: 46.7, y: 23.3 },
      ],
      target: { x: 103.3, y: 91.7 },
      allowedRotations: [0],
      initialRotation: 0,
      prePlaced: true,
    },
    {
      id: 't7-med',
      labelFa: 'مثلث متوسط',
      color: '#10b981',
      localPoints: [
        { x: 23.3, y: -23.3 },
        { x: 23.3, y: 46.7 },
        { x: -46.7, y: 46.7 },
      ],
      target: { x: 196.7, y: 138.3 },
      allowedRotations: [0],
      initialRotation: 90,
      prePlaced: false,
    },
    {
      id: 't7-sq',
      labelFa: 'مربع میانی',
      color: '#f59e0b',
      localPoints: [
        { x: 0, y: -35 },
        { x: 35, y: 0 },
        { x: 0, y: 35 },
        { x: -35, y: 0 },
      ],
      target: { x: 185, y: 115 },
      allowedRotations: [0, 90, 180, 270],
      initialRotation: 45,
      prePlaced: false,
    },
    {
      id: 't7-small1',
      labelFa: 'مثلث کوچک ۱',
      color: '#0ea5e9',
      localPoints: [
        { x: 11.7, y: -35 },
        { x: 11.7, y: 35 },
        { x: -23.3, y: 0 },
      ],
      target: { x: 208.3, y: 80 },
      allowedRotations: [0],
      initialRotation: 180,
      prePlaced: false,
    },
    {
      id: 't7-small2',
      labelFa: 'مثلث کوچک ۲',
      color: '#8b5cf6',
      localPoints: [
        { x: 0, y: -23.3 },
        { x: 35, y: 11.7 },
        { x: -35, y: 11.7 },
      ],
      target: { x: 150, y: 138.3 },
      allowedRotations: [0],
      initialRotation: 0,
      prePlaced: true,
    },
    {
      id: 't7-para',
      labelFa: 'متوازی‌الاضلاع',
      color: '#ec4899',
      localPoints: [
        { x: -52.5, y: 17.5 },
        { x: 17.5, y: 17.5 },
        { x: 52.5, y: -17.5 },
        { x: -17.5, y: -17.5 },
      ],
      target: { x: 132.5, y: 167.5 },
      allowedRotations: [0, 180],
      initialRotation: 90,
      prePlaced: false,
    },
  ];

  return [
    {
      levelNumber: 1,
      mode: 'tangram',
      promptText:
        'قطعه را انتخاب کن، با دکمهٔ چرخش مرتبش کن و روی سایهٔ مناسب بگذار تا خانه ساخته شود!',
      pieces: housePieces,
    },
    {
      levelNumber: 2,
      mode: 'tangram',
      promptText: 'قایق رنگی را با چرخش و چسباندن قطعات مثلثی کامل کن!',
      pieces: boatPieces,
    },
    {
      levelNumber: 3,
      mode: 'tangram',
      promptText:
        'پازل مشهور تانگرام ۷‌تکه! ۴ قطعهٔ باقی‌مانده را بچرخان و روی سایه‌ها بچسبان تا مربع کامل شود.',
      pieces: classic7Pieces,
    },
    {
      levelNumber: 4,
      mode: 'tessellation',
      promptText:
        'کاشی‌کاری ایرانی! روی همهٔ خانه‌های خالی بزن تا سطح دیوار با کاشی‌های فیروزه‌ای بدون فاصله پر شود.',
      tileKind: rng.pick(['square', 'hexagon']),
      tileCount: 9,
    },
    {
      levelNumber: 5,
      mode: 'tessellation-quiz',
      promptText:
        'روی کدام شکل نمی‌توان کاشی‌کاری بدون فاصله انجام داد (بین آن‌ها همیشه جای خالی می‌ماند)؟',
      tileChoices: rng.shuffle([
        { kind: 'triangle', label: 'مثلث' },
        { kind: 'square', label: 'مربع' },
        { kind: 'hexagon', label: 'شش‌ضلعی' },
        { kind: 'circle', label: 'دایره' },
      ]),
    },
  ];
}

export function getI3Station2Hint(level: I3Station2Level): string {
  if (level.mode === 'tangram') {
    return 'اول یک قطعه را از سینی پایین انتخاب کن؛ اگر زاویه‌اش با سایه فرق داشت، با دکمه‌های «چرخش ۴۵°» یا «چرخش ۹۰°» بچرخان و بعد روی سایهٔ هم‌شکلش بزن!';
  }
  if (level.mode === 'tessellation') {
    return 'روی همهٔ خانه‌های خالی ضربه بزن تا هیچ فضای خالی بین کاشی‌های رنگی نماند.';
  }
  return 'مثلث، مربع و شش‌ضلعی لبه‌های صاف دارند و کامل کنار هم جفت می‌شوند؛ اما بین دایره‌ها همیشه فضای خالی می‌ماند!';
}

/* ============================================================================
 * Station 3 — نقاش آینه‌ای: تقارن دونیمه‌ای (5 Levels)
 * ========================================================================== */

export type SymmetryAxis = 'vertical' | 'horizontal';

export interface GridCoord {
  readonly row: number;
  readonly col: number;
}

export function mirrorCell(
  row: number,
  col: number,
  rows: number,
  cols: number,
  axis: SymmetryAxis,
): GridCoord {
  return axis === 'vertical'
    ? { row, col: cols - 1 - col }
    : { row: rows - 1 - row, col };
}

export interface SymmetryValidation {
  readonly isComplete: boolean;
  readonly isSymmetric: boolean;
  readonly mismatchedCells: readonly {
    readonly row: number;
    readonly col: number;
    readonly mirrorRow: number;
    readonly mirrorCol: number;
  }[];
}

export function validateHalfSymmetry(
  grid: readonly (readonly (string | null)[])[],
  axis: SymmetryAxis,
): SymmetryValidation {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const mismatchedCells: Array<{
    row: number;
    col: number;
    mirrorRow: number;
    mirrorCol: number;
  }> = [];
  let isComplete = true;

  const rLimit = axis === 'horizontal' ? Math.floor(rows / 2) : rows;
  const cLimit = axis === 'vertical' ? Math.floor(cols / 2) : cols;

  for (let r = 0; r < rLimit; r++) {
    for (let c = 0; c < cLimit; c++) {
      const m = mirrorCell(r, c, rows, cols, axis);
      const a = grid[r]?.[c] ?? null;
      const b = grid[m.row]?.[m.col] ?? null;
      if (a !== null && b === null) {
        isComplete = false;
      }
      if (a !== b) {
        mismatchedCells.push({ row: r, col: c, mirrorRow: m.row, mirrorCol: m.col });
      }
    }
  }

  return {
    isComplete,
    isSymmetric: mismatchedCells.length === 0,
    mismatchedCells,
  };
}

export interface MirrorPaletteColor {
  readonly id: string;
  readonly label: string;
  readonly hex: string;
}

export const MIRROR_COLORS: readonly MirrorPaletteColor[] = [
  { id: 'c1', label: 'اناری', hex: '#ef4444' },
  { id: 'c2', label: 'فیروزه‌ای', hex: '#0ea5e9' },
  { id: 'c3', label: 'طلایی', hex: '#f59e0b' },
] as const;

export interface I3Station3Level {
  readonly levelNumber: number;
  readonly mode: 'mirror-paint' | 'asymmetry-detect';
  readonly axis?: SymmetryAxis;
  readonly rows?: number;
  readonly cols?: number;
  /** Template grid with only one half painted (the other half starts null). */
  readonly initialGrid?: readonly (readonly (string | null)[])[];
  readonly palette?: readonly MirrorPaletteColor[];
  readonly shapes?: readonly { readonly id: string; readonly label: string; readonly symmetric: boolean }[];
  readonly promptText: string;
}

function buildHalfTemplate(
  seed: number,
  rows: number,
  cols: number,
  axis: SymmetryAxis,
  colorIds: readonly string[],
  paintCount: number,
): (string | null)[][] {
  const rng = createRng(seed);
  const grid: (string | null)[][] = Array.from({ length: rows }, () =>
    new Array<string | null>(cols).fill(null),
  );
  const coords: GridCoord[] = [];
  const rLimit = axis === 'horizontal' ? rows / 2 : rows;
  const cLimit = axis === 'vertical' ? cols / 2 : cols;

  for (let r = 0; r < rLimit; r++) {
    for (let c = 0; c < cLimit; c++) {
      coords.push({ row: r, col: c });
    }
  }
  const chosen = rng.sample(coords, Math.min(paintCount, coords.length));
  chosen.forEach((pos, idx) => {
    const color = colorIds[idx % colorIds.length] ?? colorIds[0]!;
    const rowArr = grid[pos.row];
    if (rowArr) rowArr[pos.col] = color;
  });
  return grid;
}

export function generateI3Station3Levels(seed: number | string = 'i3-s3'): I3Station3Level[] {
  const rng = createRng(seed);
  const pal2 = [MIRROR_COLORS[0]!, MIRROR_COLORS[1]!];
  const pal3 = [MIRROR_COLORS[0]!, MIRROR_COLORS[1]!, MIRROR_COLORS[2]!];

  return [
    {
      levelNumber: 1,
      mode: 'mirror-paint',
      axis: 'vertical',
      rows: 4,
      cols: 4,
      palette: pal2,
      initialGrid: buildHalfTemplate(rng.nextInt(1, 99999), 4, 4, 'vertical', ['c1', 'c2'], 4),
      promptText: 'نیمهٔ دیگر جدول را دقیقاً مثل آینه نسبت به خط تقارن عمودی رنگ کن!',
    },
    {
      levelNumber: 2,
      mode: 'mirror-paint',
      axis: 'vertical',
      rows: 4,
      cols: 6,
      palette: pal3,
      initialGrid: buildHalfTemplate(rng.nextInt(1, 99999), 4, 6, 'vertical', ['c1', 'c2', 'c3'], 6),
      promptText: 'به فاصلهٔ هر خانهٔ رنگی تا خط تقارن عمودی دقت کن و قرینه‌اش را رنگ بزن!',
    },
    {
      levelNumber: 3,
      mode: 'mirror-paint',
      axis: 'horizontal',
      rows: 4,
      cols: 4,
      palette: pal2,
      initialGrid: buildHalfTemplate(rng.nextInt(1, 99999), 4, 4, 'horizontal', ['c1', 'c2'], 4),
      promptText: 'حالا خط تقارن افقی است! پایین خط را دقیقاً قرینهٔ بالا رنگ کن.',
    },
    {
      levelNumber: 4,
      mode: 'mirror-paint',
      axis: 'horizontal',
      rows: 6,
      cols: 4,
      palette: pal3,
      initialGrid: buildHalfTemplate(rng.nextInt(1, 99999), 6, 4, 'horizontal', ['c1', 'c2', 'c3'], 5),
      promptText: 'قرینهٔ طرح بالا را در نیمهٔ پایین خط تقارن افقی کامل کن!',
    },
    {
      levelNumber: 5,
      mode: 'asymmetry-detect',
      promptText: 'کدام شکل هیچ خط تقارنی ندارد (اگر تا بزنیم دو نیمه‌اش روی هم نمی‌افتند)؟',
      shapes: rng.shuffle([
        { id: 'butterfly', label: 'پروانه', symmetric: true },
        { id: 'heart', label: 'قلب', symmetric: true },
        { id: 'house', label: 'خانه', symmetric: true },
        { id: 'crooked-flag', label: 'پرچم کج', symmetric: false },
      ]),
    },
  ];
}

export function getI3Station3Hint(level: I3Station3Level): string {
  if (level.mode === 'asymmetry-detect') {
    return 'پروانه، قلب و خانه را می‌توان از وسط تا زد تا دو نیمه‌شان دقیق روی هم بیفتد؛ اما «پرچم کج» هیچ خط تقارنی ندارد!';
  }
  return 'فاصلهٔ هر خانهٔ رنگی تا خط تقارن را بشمار و در سمت روبه‌رو با همان فاصله و همان رنگ نقاشی کن (خانه‌های چشمک‌زن راهنمای تو هستند).';
}

/* ============================================================================
 * Station 4 — قالی‌چه‌بافی: تقارن چهارقسمتی (5 Levels)
 * ========================================================================== */

export function getFourWayMirrors(row: number, col: number, size: number): GridCoord[] {
  const mr = size - 1 - row;
  const mc = size - 1 - col;
  return [
    { row, col },
    { row, col: mc },
    { row: mr, col },
    { row: mr, col: mc },
  ];
}

export function validateFourWaySymmetry(
  grid: readonly (readonly (string | null)[])[],
): SymmetryValidation {
  const size = grid.length;
  const half = Math.floor(size / 2);
  const mismatchedCells: Array<{
    row: number;
    col: number;
    mirrorRow: number;
    mirrorCol: number;
  }> = [];
  let isComplete = true;

  for (let r = 0; r < half; r++) {
    for (let c = 0; c < half; c++) {
      const ref = grid[r]?.[c] ?? null;
      const mirrors = getFourWayMirrors(r, c, size);
      for (let i = 1; i < mirrors.length; i++) {
        const m = mirrors[i]!;
        const val = grid[m.row]?.[m.col] ?? null;
        if (ref !== null && val === null) isComplete = false;
        if (val !== ref) {
          mismatchedCells.push({ row: r, col: c, mirrorRow: m.row, mirrorCol: m.col });
        }
      }
    }
  }

  return {
    isComplete,
    isSymmetric: mismatchedCells.length === 0,
    mismatchedCells,
  };
}

export interface I3Station4Level {
  readonly levelNumber: number;
  readonly size: 4 | 6;
  readonly palette: readonly MirrorPaletteColor[];
  readonly initialGrid: readonly (readonly (string | null)[])[];
  readonly promptText: string;
}

const CARPET_PALETTE: readonly MirrorPaletteColor[] = [
  { id: 'p1', label: 'اناری', hex: '#dc2626' },
  { id: 'p2', label: 'لاجوردی', hex: '#1d4ed8' },
  { id: 'p3', label: 'طلایی', hex: '#f59e0b' },
] as const;

export function generateI3Station4Levels(seed: number | string = 'i3-s4'): I3Station4Level[] {
  const rng = createRng(seed);
  const specs: Array<{ size: 4 | 6; paints: number; colors: number }> = [
    { size: 4, paints: 2, colors: 2 },
    { size: 4, paints: 3, colors: 2 },
    { size: 6, paints: 3, colors: 2 },
    { size: 6, paints: 4, colors: 3 },
    { size: 6, paints: 5, colors: 3 },
  ];

  return specs.map((spec, idx) => {
    const subRng = rng.fork(`carpet-${idx + 1}`);
    const half = spec.size / 2;
    const grid: (string | null)[][] = Array.from({ length: spec.size }, () =>
      new Array<string | null>(spec.size).fill(null),
    );
    const palette = CARPET_PALETTE.slice(0, spec.colors);
    const qCells: GridCoord[] = [];
    for (let r = 0; r < half; r++) {
      for (let c = 0; c < half; c++) {
        qCells.push({ row: r, col: c });
      }
    }
    const chosen = subRng.sample(qCells, Math.min(spec.paints, qCells.length));
    chosen.forEach((pos, i) => {
      const colId = palette[i % palette.length]?.id ?? 'p1';
      const rowArr = grid[pos.row];
      if (rowArr) rowArr[pos.col] = colId;
    });

    return {
      levelNumber: idx + 1,
      size: spec.size,
      palette,
      initialGrid: grid,
      promptText:
        'سه قسمت دیگر این قالیچهٔ ایرانی را طوری بباف که نسبت به هر دو خط تقارن عمودی و افقی کاملاً قرینه باشد!',
    };
  });
}

export function getI3Station4Hint(): string {
  return 'هر گرهٔ رنگی در ربع اول باید دقیقاً ۳ قرینه در ۳ ربع دیگر (روبه‌روی افقی، روبه‌روی عمودی و گوشهٔ روبه‌رو) داشته باشد!';
}

/* ============================================================================
 * Station 5 — کارآگاه الگویابی و ساعت سطح ۳: نیم و ربع (5 Levels)
 * ========================================================================== */

/**
 * Generates triangular numbers: 1, 3, 6, 10, 15, ...
 */
export function generateTriangularNumbers(count: number): number[] {
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError('count must be a positive integer.');
  }
  return Array.from({ length: count }, (_, i) => ((i + 1) * (i + 2)) / 2);
}

/**
 * Generates an increasing sequence whose step increases by `stepDelta` each term.
 * Example: (1, 1, 1, 5) -> [1, 2, 4, 7, 11] (steps +1, +2, +3, +4).
 */
export function generateGrowingStepSequence(
  start: number,
  initialStep: number,
  stepDelta: number,
  length: number,
): number[] {
  if (!Number.isInteger(length) || length < 2) {
    throw new RangeError('length must be >= 2.');
  }
  const out = [start];
  let cur = start;
  let step = initialStep;
  for (let i = 1; i < length; i++) {
    cur += step;
    out.push(cur);
    step += stepDelta;
  }
  return out;
}

export type I3Station5Mode =
  | 'pattern-triangular'
  | 'pattern-growing'
  | 'clock-quarter-read'
  | 'clock-quarter-set';

export interface I3Station5Level {
  readonly levelNumber: number;
  readonly mode: I3Station5Mode;
  readonly promptText: string;
  readonly sequence?: readonly number[];
  readonly stepLabels?: readonly number[];
  readonly expectedAnswer: number;
  readonly choices?: readonly number[];
  readonly targetHour?: number;
  readonly targetMinute?: 0 | 15 | 30 | 45;
  readonly initialHour?: number;
  readonly initialMinute?: 0 | 15 | 30 | 45;
  readonly clockChoices?: readonly { readonly hour: number; readonly minute: 0 | 15 | 30 | 45 }[];
}

export function generateI3Station5Levels(seed: number | string = 'i3-s5'): I3Station5Level[] {
  const rng = createRng(seed);

  const makeChoices = (ans: number): number[] => {
    const set = new Set<number>([ans]);
    for (const d of rng.shuffle([-3, -2, -1, 1, 2, 3, 4])) {
      if (set.size >= 4) break;
      const c = ans + d;
      if (c > 0 && c <= 60) set.add(c);
    }
    return rng.shuffle(Array.from(set));
  };

  // Level 1: Triangular dots (1, 3, 6, 10, ?) -> 15  OR  (1, 3, 6, ?) -> 10
  const triLen = rng.pick([4, 5]);
  const triSeq = generateTriangularNumbers(triLen);
  const triAns = triSeq[triSeq.length - 1]!;

  // Level 2: Variable growing step e.g. 1, 2, 4, 7, ? (+1, +2, +3, +4 -> 11)
  const gStart = rng.nextInt(1, 4);
  const gSeq = generateGrowingStepSequence(gStart, 1, 1, 5);
  const gAns = gSeq[gSeq.length - 1]!;
  const gSteps = [1, 2, 3, 4];

  // Level 3: Growing step +2,+3,+4,+5 OR constant step +3/+4/+6
  const useGrowing3 = rng.nextBool(0.5);
  const s3Start = rng.nextInt(2, 6);
  const s3Seq = useGrowing3
    ? generateGrowingStepSequence(s3Start, 2, 1, 5)
    : generateGrowingStepSequence(s3Start, rng.pick([3, 4, 6]), 0, 5);
  const s3Steps = s3Seq.slice(1).map((v, i) => v - s3Seq[i]!);
  const s3Ans = s3Seq[s3Seq.length - 1]!;

  // Level 4: Read analog clock (:15, :30, :45) & match Persian quarter phrase + digital time
  const qMinutes: readonly (15 | 30 | 45)[] = [15, 30, 45];
  const readH = rng.pick([2, 3, 4, 6, 8, 9, 10]);
  const readM = rng.pick(qMinutes);

  const clockChoices: Array<{ hour: number; minute: 0 | 15 | 30 | 45 }> = [
    { hour: readH, minute: readM },
  ];
  const candidateAlts = rng.shuffle([
    { hour: readH, minute: (readM === 15 ? 30 : 15) as 0 | 15 | 30 | 45 },
    { hour: readH, minute: (readM === 45 ? 30 : 45) as 0 | 15 | 30 | 45 },
    { hour: ((readH % 12) + 1), minute: readM },
    { hour: readH, minute: 0 as const },
  ]);
  for (const alt of candidateAlts) {
    if (clockChoices.length >= 4) break;
    if (!clockChoices.some((c) => c.hour === alt.hour && c.minute === alt.minute)) {
      clockChoices.push(alt);
    }
  }

  // Level 5: Set analog clock to quarter/half/quarter-to target
  const setH = rng.pick([3, 5, 7, 8, 11].filter((h) => h !== readH));
  const setM = rng.pick(qMinutes.filter((m) => m !== readM));
  const initH = ((setH + 4) % 12) + 1;

  return [
    {
      levelNumber: 1,
      mode: 'pattern-triangular',
      promptText:
        'به شکل مثلث دایره‌ها نگاه کن! در هر مرحله یک ردیف جدید به پایین اضافه می‌شود. شکل بعدی چند دایره دارد؟',
      sequence: triSeq,
      stepLabels: triSeq.slice(1).map((v, i) => v - triSeq[i]!),
      expectedAnswer: triAns,
      choices: makeChoices(triAns),
    },
    {
      levelNumber: 2,
      mode: 'pattern-growing',
      promptText:
        'الگوی افزایش قدم‌ها را کشف کن! عدد بعدی این الگوی شگفت‌انگیز چند می‌شود؟',
      sequence: gSeq,
      stepLabels: gSteps,
      expectedAnswer: gAns,
      choices: makeChoices(gAns),
    },
    {
      levelNumber: 3,
      mode: 'pattern-growing',
      promptText: 'رابطهٔ بین عددها را پیدا کن و عدد جای خالی را انتخاب کن!',
      sequence: s3Seq,
      stepLabels: s3Steps,
      expectedAnswer: s3Ans,
      choices: makeChoices(s3Ans),
    },
    {
      levelNumber: 4,
      mode: 'clock-quarter-read',
      promptText: 'به ساعت عقربه‌ای نگاه کن! کدام ساعت دیجیتال و عبارت فارسی با آن برابر است؟',
      expectedAnswer: readH * 100 + readM,
      targetHour: readH,
      targetMinute: readM,
      clockChoices: rng.shuffle(clockChoices),
    },
    {
      levelNumber: 5,
      mode: 'clock-quarter-set',
      promptText: `عقربه‌ها را روی «${formatClockQuarterPhrase(setH, setM)}» (${formatDigitalTimePersian(setH, setM)}) تنظیم کن!`,
      expectedAnswer: setH * 100 + setM,
      targetHour: setH,
      targetMinute: setM,
      initialHour: initH,
      initialMinute: 0,
    },
  ];
}

export function getI3Station5Hint(level: I3Station5Level): string {
  if (level.mode === 'pattern-triangular' && level.sequence) {
    const prev = level.sequence[level.sequence.length - 2] ?? 6;
    const addRow = level.sequence.length;
    return `در مرحلهٔ قبل ${toPersianDigits(prev)} دایره داشتیم و حالا یک ردیف ${toPersianDigits(addRow)}تایی به پایین اضافه می‌شود: ${toPersianDigits(prev)} + ${toPersianDigits(addRow)} = ${toPersianDigits(level.expectedAnswer)}.`;
  }
  if (level.mode === 'pattern-growing' && level.sequence && level.stepLabels) {
    const prev = level.sequence[level.sequence.length - 2] ?? 0;
    const lastStep = level.stepLabels[level.stepLabels.length - 1] ?? 1;
    return `قدم آخر +${toPersianDigits(lastStep)} است؛ پس از ${toPersianDigits(prev)} به اندازهٔ ${toPersianDigits(lastStep)} تا جلو برو تا برسی به ${toPersianDigits(level.expectedAnswer)}.`;
  }
  if (level.targetHour !== undefined && level.targetMinute !== undefined) {
    return `عقربهٔ دقیقه روی ${toPersianDigits(level.targetMinute === 15 ? 3 : level.targetMinute === 30 ? 6 : 9)} یعنی ${toPersianDigits(level.targetMinute)} دقیقه است: ${formatClockQuarterPhrase(level.targetHour, level.targetMinute)} (${formatDigitalTimePersian(level.targetHour, level.targetMinute)}).`;
  }
  return 'قدم به قدم الگو را بررسی کن!';
}
