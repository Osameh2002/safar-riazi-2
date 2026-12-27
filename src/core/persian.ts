/**
 * Persian typography, genuine Unicode digits, BiDi-isolated math formatting,
 * MathML Core fraction helpers, and 0..999 number-to-words conversion.
 * Pure, DOM-free module.
 */

export const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'] as const;
export const ZWNJ = '\u200c';
export const MATH_MINUS = '\u2212';

const ARABIC_YEH = '\u064a'; // ي (forbidden)
const ARABIC_KAF = '\u0643'; // ك (forbidden)
const PERSIAN_YEH = '\u06cc'; // ی
const PERSIAN_KAF = '\u06a9'; // ک

const ONES = [
  'صفر',
  'یک',
  'دو',
  'سه',
  'چهار',
  'پنج',
  'شش',
  'هفت',
  'هشت',
  'نه',
] as const;

const TEENS = [
  'ده',
  'یازده',
  'دوازده',
  'سیزده',
  'چهارده',
  'پانزده',
  'شانزده',
  'هفده',
  'هجده',
  'نوزده',
] as const;

const TENS = [
  '',
  '',
  'بیست',
  'سی',
  'چهل',
  'پنجاه',
  'شصت',
  'هفتاد',
  'هشتاد',
  'نود',
] as const;

const HUNDREDS = [
  '',
  'صد',
  'دویست',
  'سیصد',
  'چهارصد',
  'پانصد',
  'ششصد',
  'هفتصد',
  'هشتصد',
  'نهصد',
] as const;

/**
 * Converts Western (0-9) and Arabic-Indic (٠-٩) digits to genuine Persian digits (۰-۹).
 */
export function toPersianDigits(value: number | string): string {
  const input = String(value);
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code >= 0x30 && code <= 0x39) {
      out += PERSIAN_DIGITS[code - 0x30] ?? input[i] ?? '';
    } else if (code >= 0x0660 && code <= 0x0669) {
      out += PERSIAN_DIGITS[code - 0x0660] ?? input[i] ?? '';
    } else {
      out += input[i] ?? '';
    }
  }
  return out;
}

/**
 * Converts Persian (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII (0-9).
 */
export function toWesternDigits(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code >= 0x06f0 && code <= 0x06f9) {
      out += String(code - 0x06f0);
    } else if (code >= 0x0660 && code <= 0x0669) {
      out += String(code - 0x0660);
    } else {
      out += value[i] ?? '';
    }
  }
  return out;
}

/**
 * Returns true if the text contains Arabic Yeh (ي), Arabic Kaf (ك), or Arabic-Indic digits (٠-٩).
 */
export function hasArabicChars(text: string): boolean {
  return /[\u064a\u0643\u0660-\u0669]/.test(text);
}

/**
 * Normalizes Arabic Yeh/Kaf and any non-Persian digits to standard Persian Unicode.
 */
export function normalizePersian(text: string): string {
  return toPersianDigits(
    text.replaceAll(ARABIC_YEH, PERSIAN_YEH).replaceAll(ARABIC_KAF, PERSIAN_KAF),
  );
}

/**
 * Validates that a numeric string uses only genuine Persian digits (optional leading minus).
 */
export function isValidPersianDigits(text: string): boolean {
  return /^[\-\u2212]?[\u06f0-\u06f9]+$/.test(text.trim());
}

export interface PersianValidationResult {
  readonly ok: boolean;
  readonly issues: readonly string[];
}

/**
 * Checks Persian prose for forbidden Arabic letters/digits or raw ASCII digits.
 */
export function validatePersianText(text: string): PersianValidationResult {
  const issues: string[] = [];
  if (text.includes(ARABIC_YEH)) {
    issues.push('Contains Arabic Yeh (U+064A); use Persian Yeh (U+06CC).');
  }
  if (text.includes(ARABIC_KAF)) {
    issues.push('Contains Arabic Kaf (U+0643); use Persian Kaf (U+06A9).');
  }
  if (/[\u0660-\u0669]/.test(text)) {
    issues.push('Contains Arabic-Indic digits (U+0660-U+0669); use Persian digits (U+06F0-U+06F9).');
  }
  if (/[0-9]/.test(text)) {
    issues.push('Contains ASCII digits (0-9); convert with toPersianDigits().');
  }
  return { ok: issues.length === 0, issues };
}

/**
 * Escapes HTML special characters for safe template insertion.
 */
export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Formats an elementary math expression with genuine Persian digits,
 * typographic operators (+, −, ×, ÷, =, <, >), and clean spacing.
 * Always render the returned string inside `<bdi dir="ltr" class="math-expr">`.
 */
export function formatMathExpr(expr: string): string {
  let formatted = normalizePersian(expr)
    .replaceAll('*', '×')
    .replaceAll('/', '÷')
    .replaceAll('-', MATH_MINUS)
    .replace(/\s+/g, ' ')
    .trim();

  // Ensure single spaces around binary operators.
  formatted = formatted.replace(/\s*([+×÷=<>≤≥≠])\s*/g, ' $1 ');

  // Normalize subtraction spacing when minus sits between operands/closing parens.
  formatted = formatted.replace(
    /([\u06f0-\u06f9)\]]|□|\?)\s*\u2212\s*([\u06f0-\u06f9([]|□|\?)/g,
    `$1 ${MATH_MINUS} $2`,
  );

  // Keep unary minus tight after start, opening paren, or comparison/equals.
  formatted = formatted.replace(/(^|[(=<>≤≥≠])\s*\u2212\s+([\u06f0-\u06f9])/g, `$1${MATH_MINUS}$2`);

  return formatted.replace(/\s+/g, ' ').trim();
}

/**
 * Wraps a formatted math expression in a BiDi-isolated LTR `<bdi>` element.
 */
export function renderMathExprHtml(expr: string): string {
  return `<bdi dir="ltr" class="math-expr">${escapeHtml(formatMathExpr(expr))}</bdi>`;
}

/**
 * Emits a semantic MathML Core fraction using genuine Persian digits.
 */
export function renderFractionMathML(
  numerator: number | string,
  denominator: number | string,
): string {
  const num = escapeHtml(toPersianDigits(numerator));
  const den = escapeHtml(toPersianDigits(denominator));
  return `<math dir="ltr" class="math-fraction"><mfrac><mn>${num}</mn><mn>${den}</mn></mfrac></math>`;
}

/**
 * Converts an integer in [0, 999] into exact Iranian 2nd-grade Persian words.
 * Examples:
 * - 0   -> 'صفر'
 * - 100 -> 'صد'
 * - 205 -> 'دویست و پنج'
 * - 409 -> 'چهارصد و نه'
 * - 999 -> 'نهصد و نود و نه'
 */
export function numberToPersianWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999) {
    throw new RangeError(`numberToPersianWords supports integers 0..999; received ${n}.`);
  }

  if (n === 0) {
    return ONES[0];
  }

  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const remainder = n % 100;

  if (hundreds > 0) {
    const hWord = HUNDREDS[hundreds];
    if (hWord) {
      parts.push(hWord);
    }
  }

  if (remainder > 0) {
    if (remainder < 10) {
      const oWord = ONES[remainder];
      if (oWord) {
        parts.push(oWord);
      }
    } else if (remainder < 20) {
      const teenWord = TEENS[remainder - 10];
      if (teenWord) {
        parts.push(teenWord);
      }
    } else {
      const tens = Math.floor(remainder / 10);
      const ones = remainder % 10;
      const tWord = TENS[tens];
      if (tWord) {
        parts.push(tWord);
      }
      if (ones > 0) {
        const oWord = ONES[ones];
        if (oWord) {
          parts.push(oWord);
        }
      }
    }
  }

  return parts.join(' و ');
}
