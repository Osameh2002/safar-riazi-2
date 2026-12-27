---
trigger: glob
globs: "*.html, *.css, *.ts"
description: Five mandatory Persian RTL, BiDi math, MathML, Unicode, and child-UX engineering rules for Safar-e Riazi-ye Dovvom.
---

# Persian RTL & Elementary Math Engineering Rules

Follow all five rules without exception whenever editing `.html`, `.css`, or `.ts` files:

1. **HTML5 DOM for Persian Text — Never `ctx.fillText` or `arabic-reshaper`**
   - Render all Persian labels, instructions, feedback, and headings in HTML5 DOM elements under `lang="fa" dir="rtl"`.
   - Never call Canvas 2D `ctx.fillText()` for Persian sentences, and never import or apply `arabic-reshaper` or manual glyph reversal.

2. **Strict BiDi Isolation for Every Math Expression**
   - Wrap every mathematical expression, equation, number comparison, or signed operation in `<bdi dir="ltr" class="math-expr">` styled with `unicode-bidi: isolate; direction: ltr;`.
   - Always format expressions through `formatMathExpr()` (and `renderMathExprHtml()`) from `src/core/persian.ts` so operators (`+`, `−`, `×`, `÷`, `=`, `<`, `>`) and Persian digits stay in canonical left-to-right order inside RTL prose.

3. **Semantic MathML Core for Fractions**
   - Represent fractions exclusively with MathML Core (`<math dir="ltr" class="math-fraction"><mfrac><mn>...</mn><mn>...</mn></mfrac></math>`) using Persian Unicode digits (`۰–۹`).
   - Do not fake fractions with ASCII `/` inside Persian sentences or fragile absolute-positioned CSS lines.

4. **Authentic Persian Unicode Digits, Letters, and ZWNJ**
   - Convert all user-facing numbers via `toPersianDigits()` to genuine Persian Unicode digits (`۰۱۲۳۴۵۶۷۸۹`, `U+06F0–U+06F9`).
   - Use standard Persian `ی` (`U+06CC`) and `ک` (`U+06A9`); never emit Arabic `ي` (`U+064A`) or `ك` (`U+0643`).
   - Use real Zero-Width Non-Joiner (`\u200c`) in Persian compound words and prefixes (`اندازه‌گیری`, `می‌توانی`, `به‌زودی`, `سه‌رقمی`).

5. **Local Vazirmatn Font & Tactile Child-Safe UI**
   - Load only the local subsetted `Vazirmatn` WOFF2 font from `assets/fonts/` (`< 90 KB` total) — never reference external font CDNs.
   - Ensure interactive buttons and manipulatives are at least `48×48px`, with comfortable line-height (`>= 1.6`), high contrast, zero horizontal overflow on `390×844`, and gentle, stress-free visual hints on mistakes.
