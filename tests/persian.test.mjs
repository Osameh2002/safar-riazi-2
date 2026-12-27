import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatMathExpr,
  hasArabicChars,
  isValidPersianDigits,
  normalizePersian,
  numberToPersianWords,
  renderFractionMathML,
  renderMathExprHtml,
  toPersianDigits,
  toWesternDigits,
  validatePersianText,
} from '../dist/js/core/persian.js';
import { ISLANDS } from '../dist/js/core/islands.js';

describe('persian.ts — Persian digits, BiDi math, MathML, and 0..999 words', () => {
  it('converts Western and Arabic-Indic digits to authentic Persian digits and back', () => {
    assert.equal(toPersianDigits(0), '۰');
    assert.equal(toPersianDigits(205), '۲۰۵');
    assert.equal(toPersianDigits('0123456789'), '۰۱۲۳۴۵۶۷۸۹');
    assert.equal(toPersianDigits('٠١٢٣٤٥٦٧٨٩'), '۰۱۲۳۴۵۶۷۸۹');
    assert.equal(toWesternDigits('۰۱۲۳۴۵۶۷۸۹'), '0123456789');
    assert.equal(isValidPersianDigits('۴۰۹'), true);
    assert.equal(isValidPersianDigits('−۱۲'), true);
    assert.equal(isValidPersianDigits('409'), false);
    assert.equal(isValidPersianDigits('٤٠٩'), false);
  });

  it('detects and normalizes forbidden Arabic Yeh (ي), Kaf (ك), and Arabic-Indic digits', () => {
    const badText = 'رياضي كلاس ٢';
    assert.equal(hasArabicChars(badText), true);
    const checkBad = validatePersianText(badText);
    assert.equal(checkBad.ok, false);
    assert.ok(checkBad.issues.length >= 3);

    const fixed = normalizePersian(badText);
    assert.equal(fixed, 'ریاضی کلاس ۲');
    assert.equal(hasArabicChars(fixed), false);
    assert.equal(validatePersianText(fixed).ok, true);
  });

  it('formats math expressions with Persian digits, typographic operators, and BiDi isolation', () => {
    assert.equal(formatMathExpr('12+5=17'), '۱۲ + ۵ = ۱۷');
    assert.equal(formatMathExpr('45-18=27'), '۴۵ − ۱۸ = ۲۷');
    assert.equal(formatMathExpr('3*4=12'), '۳ × ۴ = ۱۲');
    assert.equal(formatMathExpr('20/5=4'), '۲۰ ÷ ۵ = ۴');
    assert.equal(formatMathExpr('-5 + 8 = 3'), '−۵ + ۸ = ۳');

    assert.equal(
      renderMathExprHtml('14 < 29'),
      '<bdi dir="ltr" class="math-expr">۱۴ &lt; ۲۹</bdi>',
    );
    assert.equal(
      renderMathExprHtml('35 - 12 = 23'),
      '<bdi dir="ltr" class="math-expr">۳۵ − ۱۲ = ۲۳</bdi>',
    );
  });

  it('emits semantic MathML Core fractions with Persian digits', () => {
    assert.equal(
      renderFractionMathML(3, 4),
      '<math dir="ltr" class="math-fraction"><mfrac><mn>۳</mn><mn>۴</mn></mfrac></math>',
    );
  });

  it('converts 28+ boundary numbers in 0..999 to exact Iranian 2nd-grade Persian words', () => {
    const cases = [
      [0, 'صفر'],
      [1, 'یک'],
      [2, 'دو'],
      [9, 'نه'],
      [10, 'ده'],
      [11, 'یازده'],
      [12, 'دوازده'],
      [19, 'نوزده'],
      [20, 'بیست'],
      [21, 'بیست و یک'],
      [30, 'سی'],
      [45, 'چهل و پنج'],
      [99, 'نود و نه'],
      [100, 'صد'],
      [101, 'صد و یک'],
      [110, 'صد و ده'],
      [115, 'صد و پانزده'],
      [120, 'صد و بیست'],
      [123, 'صد و بیست و سه'],
      [200, 'دویست'],
      [205, 'دویست و پنج'],
      [300, 'سیصد'],
      [314, 'سیصد و چهارده'],
      [409, 'چهارصد و نه'],
      [500, 'پانصد'],
      [600, 'ششصد'],
      [707, 'هفتصد و هفت'],
      [880, 'هشتصد و هشتاد'],
      [900, 'نهصد'],
      [909, 'نهصد و نه'],
      [990, 'نهصد و نود'],
      [999, 'نهصد و نود و نه'],
    ];

    for (const [num, expected] of cases) {
      const actual = numberToPersianWords(num);
      assert.equal(actual, expected, `Mismatch for ${num}`);
      assert.equal(hasArabicChars(actual), false, `Arabic char found in ${num}: ${actual}`);
    }
  });

  it('produces valid Arabic-free Persian words for every single integer 0..999', () => {
    for (let n = 0; n <= 999; n++) {
      const word = numberToPersianWords(n);
      assert.ok(word.length > 0, `Empty word for ${n}`);
      assert.equal(hasArabicChars(word), false, `Forbidden Arabic char in ${n}: ${word}`);
      assert.equal(validatePersianText(word).ok, true, `Validation failed for ${n}: ${word}`);
    }
  });

  it('rejects out-of-range or non-integer values in numberToPersianWords', () => {
    assert.throws(() => numberToPersianWords(-1), RangeError);
    assert.throws(() => numberToPersianWords(1000), RangeError);
    assert.throws(() => numberToPersianWords(12.5), RangeError);
    assert.throws(() => numberToPersianWords(Number.NaN), RangeError);
  });

  it('ensures all 8 island titles, subtitles, and stickers use clean Persian Unicode', () => {
    assert.equal(ISLANDS.length, 8);
    for (const island of ISLANDS) {
      for (const field of [island.title, island.subtitle, island.stickerTitle]) {
        const res = validatePersianText(field);
        assert.equal(res.ok, true, `Island ${island.id} issue in "${field}": ${res.issues.join(', ')}`);
      }
    }
  });
});
