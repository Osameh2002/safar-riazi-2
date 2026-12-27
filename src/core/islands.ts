/**
 * Canonical metadata for the 8 islands matching the 8 chapters of
 * Iranian 2nd-grade elementary mathematics.
 */

export type IslandId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type IslandAvailability = 'ready' | 'preview' | 'locked';

export type IslandIconKind =
  | 'abacus'
  | 'blocks'
  | 'shapes'
  | 'hundreds'
  | 'ruler'
  | 'spark'
  | 'pie'
  | 'chart';

export interface IslandMeta {
  readonly id: IslandId;
  readonly slug: string;
  readonly chapter: IslandId;
  readonly title: string;
  readonly subtitle: string;
  readonly availability: IslandAvailability;
  readonly color: string;
  readonly surface: string;
  readonly icon: IslandIconKind;
  readonly stickerId: string;
  readonly stickerTitle: string;
}

export const ISLAND_IDS: readonly IslandId[] = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export const ISLANDS: readonly IslandMeta[] = [
  {
    id: 1,
    slug: 'adad-va-ragham',
    chapter: 1,
    title: 'عدد و رقم',
    subtitle: 'شمارش، چوب‌خط، ارزش مکانی، الگو و ساعت',
    availability: 'ready',
    color: '#e53935',
    surface: '#fff1f0',
    icon: 'abacus',
    stickerId: 'sticker-island-1',
    stickerTitle: 'نشان کاشف عددها',
  },
  {
    id: 2,
    slug: 'jam-tafrigh-2',
    chapter: 2,
    title: 'جمع و تفریق اعداد دو رقمی',
    subtitle: 'پرش ده‌تایی، ۱۰‌سازی، جدول ۱ تا ۹۹، ستونی و ساعت',
    availability: 'ready',
    color: '#0288d1',
    surface: '#edf8ff',
    icon: 'blocks',
    stickerId: 'sticker-island-2',
    stickerTitle: 'نشان قهرمان جمع',
  },
  {
    id: 3,
    slug: 'ashkal-hendesi',
    chapter: 3,
    title: 'اشکال هندسی',
    subtitle: 'چندضلعی‌ها، تانگرام، تقارن، قالیچه‌بافی و ساعت',
    availability: 'ready',
    color: '#2e9d6f',
    surface: '#eefbf4',
    icon: 'shapes',
    stickerId: 'sticker-island-3',
    stickerTitle: 'نشان معمار شکل‌ها',
  },
  {
    id: 4,
    slug: 'adad-3-raghami',
    chapter: 4,
    title: 'عددهای سه رقمی',
    subtitle: 'سکه‌ها، چرتکه، تقریب، پل ۱۰۰ و ساعت گذشت زمان',
    availability: 'ready',
    color: '#e69500',
    surface: '#fff9e6',
    icon: 'hundreds',
    stickerId: 'sticker-island-4',
    stickerTitle: 'نشان گنج صدتایی',
  },
  {
    id: 5,
    slug: 'andazegiri',
    chapter: 5,
    title: 'اندازه‌گیری',
    subtitle: 'واحد، خط‌کش، میلی‌متر، حدس و ساعت',
    availability: 'ready',
    color: '#d81b60',
    surface: '#fff0f6',
    icon: 'ruler',
    stickerId: 'sticker-island-5',
    stickerTitle: 'نشان استاد زمان و متر',
  },
  {
    id: 6,
    slug: 'jam-tafrigh-3',
    chapter: 6,
    title: 'جمع و تفریق اعداد سه رقمی',
    subtitle: 'مقایسه، باز کردن، ستونی، تقریب و زیرمسئله',
    availability: 'ready',
    color: '#3f51b5',
    surface: '#f0f2ff',
    icon: 'spark',
    stickerId: 'sticker-island-6',
    stickerTitle: 'نشان جادوگر هزار',
  },
  {
    id: 7,
    slug: 'kasr-va-ehtemal',
    chapter: 7,
    title: 'کسر و احتمال',
    subtitle: 'قسمت‌های مساوی، کسرها، مقایسه، چرخنده و شانس',
    availability: 'ready',
    color: '#ef6c00',
    surface: '#fff4ea',
    icon: 'pie',
    stickerId: 'sticker-island-7',
    stickerTitle: 'نشان سرآشپز کسرها',
  },
  {
    id: 8,
    slug: 'amar-va-nemoodar',
    chapter: 8,
    title: 'آمار و نمودار',
    subtitle: 'چوب‌خط، تصویری، ستونی، روش نمادین و جشن',
    availability: 'ready',
    color: '#7b2cbf',
    surface: '#f7f0ff',
    icon: 'chart',
    stickerId: 'sticker-island-8',
    stickerTitle: 'نشان کارآگاه نمودار',
  },
] as const;

export function getIslandMeta(id: IslandId): IslandMeta {
  const found = ISLANDS[id - 1];
  if (!found) {
    throw new RangeError(`Unknown island id: ${id}`);
  }
  return found;
}
