# AGENTS.md — سفر ریاضی دوم (Safar-e Riazi-ye Dovvom)

Open-source, mobile-first, ultra-lightweight PWA teaching **Iranian 2nd-grade elementary mathematics** to 7–8-year-olds through playful, tactile mini-games (never dry quiz forms).

## 1. Legal & Copyright Guardrail
- NEVER commit textbook PDFs, scans, artwork, or verbatim passages.
- `.gitignore` MUST block `*.pdf`, `docs/reference_private/`, `qa_artifacts/`, `.env*`, and keys.
- All art, copy, and generators must be original and MIT-compatible.

## 2. Dual-Layer Ultra-Lightweight Architecture
- **Stack:** Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) → native ES Modules; no heavy frameworks (React/Angular/Unity/Godot/Phaser); offline sandbox compatible.
- **Layer 1 — Text & UI (DOM):** Root `lang="fa" dir="rtl"`; wrap every math expression in `<bdi dir="ltr" class="math-expr">` (`unicode-bidi: isolate; direction: ltr;`) via `formatMathExpr()`; fractions via semantic **MathML Core**.
- **Layer 2 — Graphics (Canvas 2D & SVG):** Never call `ctx.fillText` for Persian sentences or use `arabic-reshaper`.
- **Persian Hygiene:** Genuine Persian digits (`۰–۹`), letters `ی` (`U+06CC`) / `ک` (`U+06A9`), never `ي`/`ك`, and real ZWNJ (`\u200c`).
- **Audio & Fonts:** 100% procedural Web Audio (`src/audio/sfx.ts`, **0 B** audio files); local subsetted `Vazirmatn` WOFF2 in `assets/fonts/` (**< 90 KB**, **0 CDNs**).

## 3. Size Budgets (`scripts/check-budget.mjs`)
- **Per mini-game / island bundle:** `<= 35 KB` Gzip.
- **Vazirmatn WOFF2 total:** `<= 90 KB` raw.
- **Audio files:** `0 B`.

## 4. Testability, Infinite Practice & Anti-Cheat
- Pure DOM-free logic & `Mulberry32` PRNG (`src/core/rng.ts`) tested via `node --test` (`< 1s`).
- **Infinite Practice Engine (Islands 1–8):** Live stations MUST initialize and replay with `createSessionSeed(scope)` and expose «دور جدید با تمرین‌های تازه»; `logic.ts` generators retain optional `seed` for deterministic tests.
- **Anti-Cheat:** NEVER weaken, delete, or skip assertions to pass tests.

## 5. UX & Verification Gate (`/browser`)
- Touch targets `>= 48×48px`, Zero-Punishment Scaffolding (no harsh timers/penalties).
- Every UI phase must pass: `typecheck` (0 errors), `node --test` (100%), `check-budget.mjs`, and live `/browser` at `390×844` + `1280×800` (0 console errors, 0 404s, 0 horizontal scroll).

## 6. End-of-Phase QA Artifact Package & Cleanup (Mandatory)
- Keep `qa_artifacts/` ignored in `.gitignore`.
- At the end of every phase (`N >= 2`), output inside `qa_artifacts/phase_<N>/` strictly these **2 main deliverables** (max 3 if the QA sheet is split for readability):
  1. `phase_<N>_bundle.zip`: ONE flat archive (no nested ZIPs) containing `dist/`, `screenshots/` (full-res `390×844` & `1280×800` `*.png`s), and `phase_<N>_report.txt` (`typecheck`, `node --test`, `check-budget.mjs`). Verify with `tar -tf`.
  2. `phase_<N>_qa_sheet.png`: High-res (~`2400px` wide) labeled contact sheet displaying all key screenshots & prior-phase fixes (split into `qa_desktop` / `qa_mobile` only if cluttered). Visually verify legibility.
- **Mandatory Pruning:** Once verified, delete ALL older phase folders in `qa_artifacts/`, redundant loose `screenshots/` / report files outside the ZIP, and temp scripts so only `qa_artifacts/phase_<N>/` delivery files remain.
- **Final Delivery Block:** End every report with **«فایل‌های نهایی برای ارسال به مدیر پروژه»** listing exact paths, byte sizes, ZIP entry count, and cleanup proof.
