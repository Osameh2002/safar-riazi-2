/**
 * Island 5, Station 5 — کارآگاه حدس و آزمایش و ساعت سطح ۵ (5 levels).
 * L1–L2: Missing-number guess-and-check with live feedback table (کمتر / بیشتر از هدف).
 * L3: Farm animals legs riddle (ostrich 2 legs + sheep 4 legs) with live counter.
 * L4–L5: Clock Level 5 colored minute-hand sweep sector (including quarter-turn corner = 15 min).
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import {
  formatDigitalTimePersian,
  mountClockWidget,
  type ClockWidgetController,
} from '../../engine/clock-widget.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  calculateFarmLegs,
  computeI5StationStars,
  evaluateGuess,
  evaluateI5Attempt,
  generateI5S5Levels,
  getI5S5Hint,
  getIsland5StationMeta,
  type GuessFeedback,
  type I5S5Level,
} from './logic.js';
import type { Island5StationMountOptions } from './station1-units.js';

interface GuessRow {
  readonly guess: number;
  readonly sum: number;
  readonly status: GuessFeedback;
}

const parseGuessNumber = (raw: string): number => {
  const ascii = raw
    .trim()
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660));
  const n = Number(ascii);
  return Number.isFinite(n) && ascii !== '' ? Math.trunc(n) : NaN;
};

export function mountI5Station5(options: Island5StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland5StationMeta(5);

  let levels = generateI5S5Levels(createSessionSeed('island5-s5'));
  let levelIdx = 0;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;
  let activeClock: ClockWidgetController | null = null;

  let guessHistory: GuessRow[] = [];
  let birds = 0;
  let sheep = 0;
  let pickedMin: number | null = null;

  const getLevel = (): I5S5Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    activeClock?.destroy();
    activeClock = null;
    guessHistory = [];
    birds = 0;
    sheep = 0;
    pickedMin = null;
    mistakes = 0;
    usedHint = false;
    feedback = '';
    shell.hideHint();
  };

  const shell = mountGameShell({
    container,
    title: `ایستگاه ۵: ${meta.title}`,
    subtitle: meta.subtitle,
    accentColor: meta.color,
    totalSteps: levels.length,
    sfx,
    onExit: onBackToHub,
    onSoundToggle: (e) => store.setSoundEnabled(e),
    onHintRequest: () => {
      usedHint = true;
      return getI5S5Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI5S5Levels(createSessionSeed('island5-s5'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const completeLevel = (): void => {
    sfx.playSuccess();
    shell.hideHint();
    if (levelIdx + 1 < levels.length) {
      timer = window.setTimeout(() => {
        levelIdx++;
        initLevel();
        render();
      }, 650);
    } else {
      const stars = computeI5StationStars(levels.length, totalMistakes);
      onStationComplete(stars);
      shell.showCelebration({
        stars,
        title: 'کارآگاه حدس و زمان!',
        message: 'همهٔ معماهای جدول حدس، مزرعه و قطاع دقیقه و ساعت را حل کردی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const recordFailure = (l: I5S5Level, gentleMsg: string): void => {
    totalMistakes++;
    const ev = evaluateI5Attempt(mistakes, false);
    mistakes = ev.nextMistakes;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI5S5Hint(l));
      feedback = 'به راهنمای بالای صفحه نگاه کن!';
    } else {
      feedback = gentleMsg;
    }
  };

  const handleGuessSubmit = (): void => {
    const l = getLevel();
    const input = shell.stage.querySelector<HTMLInputElement>('#i5-guess-field');
    const val = parseGuessNumber(input?.value ?? '');
    if (!Number.isFinite(val) || val < 0 || val > 99) {
      sfx.playGentleHint();
      feedback = 'یک عدد بین ۰ تا ۹۹ وارد کن!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      return;
    }
    const target = l.targetNumber ?? 0;
    const sum = val + (l.addend ?? 0);
    const status = evaluateGuess(val, target);
    guessHistory.unshift({ guess: val, sum, status });
    const ok = status === 'exact';
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 5, correct: ok, usedHint });

    if (ok) {
      feedback = `آفرین! ${toPersianDigits(val)} عدد گمشده بود!`;
      render();
      completeLevel();
      return;
    }
    recordFailure(
      l,
      status === 'too-low'
        ? 'حدست کمتر از هدف است؛ این بار عدد بزرگ‌تری امتحان کن!'
        : 'حدست بیشتر از هدف است؛ این بار عدد کوچک‌تری امتحان کن!',
    );
    render();
  };

  const handleCheck = (): void => {
    const l = getLevel();
    let ok = false;
    if (l.mode === 'farm-legs') {
      ok =
        birds + sheep === (l.totalAnimals ?? 0) &&
        calculateFarmLegs(birds, sheep) === (l.targetLegs ?? 0);
    } else if (l.mode === 'clock-sweep') {
      ok = pickedMin === l.sweepMinutes;
    }
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 5, correct: ok, usedHint });

    if (ok) {
      feedback = 'هورا! دقیق و هوشمندانه حل کردی!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    const msg =
      l.mode === 'farm-legs'
        ? 'تعداد کل حیوان‌ها و مجموع پاها را با هدف مقایسه کن و دوباره تنظیم کن!'
        : 'شماره‌های روی قطاع رنگی را ۵تا۵تا بشمار!';
    recordFailure(l, msg);
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    activeClock?.destroy();
    activeClock = null;

    let body = '';
    if (l.mode === 'guess-equation') {
      const rows = guessHistory
        .map((r) => {
          const cls = r.status === 'exact' ? 'is-exact' : r.status === 'too-low' ? 'is-low' : 'is-high';
          const lbl =
            r.status === 'exact' ? 'دقیق!' : r.status === 'too-low' ? 'کمتر از هدف' : 'بیشتر از هدف';
          return `<tr>
            <td>${toPersianDigits(r.guess)}</td>
            <td>${renderMathExprHtml(`${toPersianDigits(r.guess)} + ${toPersianDigits(l.addend ?? 0)} = ${toPersianDigits(r.sum)}`)}</td>
            <td><span class="i5-status-pill ${cls}">${lbl}</span></td>
          </tr>`;
        })
        .join('');
      body = `<div class="visual-stage-card">
          <div class="i5-eq-banner">${renderMathExprHtml(`□ + ${toPersianDigits(l.addend ?? 0)} = ${toPersianDigits(l.eqTotal ?? 0)}`)}</div>
          <div class="i5-guess-form">
            <input id="i5-guess-field" name="guess" type="text" inputmode="numeric" class="i5-guess-input" placeholder="عدد حدسی" aria-label="عدد حدسی برای جای خالی"/>
            <button type="button" class="btn-primary" data-submit-guess="1">ثبت حدس</button>
          </div>
          ${rows ? `<table class="i5-guess-table"><thead><tr><th>حدس</th><th>جمع</th><th>راهنما</th></tr></thead><tbody>${rows}</tbody></table>` : ''}
        </div>`;
    } else if (l.mode === 'farm-legs') {
      const curAnimals = birds + sheep;
      const curLegs = calculateFarmLegs(birds, sheep);
      body = `<div class="visual-stage-card">
          <div class="i5-farm-grid">
            <div class="i5-farm-card">
              <p class="i5-farm-title">شترمرغ</p>
              <p class="i5-farm-sub">${toPersianDigits(2)} پا</p>
              <div class="i5-stepper-row">
                <button type="button" class="i5-step-btn" data-bird="-1" aria-label="کم کردن شترمرغ">−</button>
                <span class="i5-step-val">${toPersianDigits(birds)}</span>
                <button type="button" class="i5-step-btn" data-bird="1" aria-label="افزودن شترمرغ">+</button>
              </div>
            </div>
            <div class="i5-farm-card">
              <p class="i5-farm-title">گوسفند</p>
              <p class="i5-farm-sub">${toPersianDigits(4)} پا</p>
              <div class="i5-stepper-row">
                <button type="button" class="i5-step-btn" data-sheep="-1" aria-label="کم کردن گوسفند">−</button>
                <span class="i5-step-val">${toPersianDigits(sheep)}</span>
                <button type="button" class="i5-step-btn" data-sheep="1" aria-label="افزودن گوسفند">+</button>
              </div>
            </div>
          </div>
          <div class="i5-farm-summary">
            <span class="i5-readout-pill">حیوان‌ها: ${toPersianDigits(curAnimals)} از ${toPersianDigits(l.totalAnimals ?? 0)}</span>
            <span class="i5-readout-pill">پاها: ${toPersianDigits(curLegs)} از ${toPersianDigits(l.targetLegs ?? 0)}</span>
          </div>
        </div>
        <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>`;
    } else {
      const h = l.clockHour ?? 2;
      const fromM = l.fromMinute ?? 0;
      const toM = l.toMinute ?? 30;
      const choices = (l.choices ?? [])
        .map(
          (m) => `<button type="button" class="choice-tile ${pickedMin === m ? 'is-selected' : ''}" data-pick-m="${m}">${toPersianDigits(m)} دقیقه</button>`,
        )
        .join('');
      body = `<div class="visual-stage-card">
          <span class="method-badge">از ${renderMathExprHtml(formatDigitalTimePersian(h, fromM))} تا ${renderMathExprHtml(formatDigitalTimePersian(h, toM))}</span>
          <div class="clock-host"></div>
        </div>
        <div class="choice-grid">${choices}</div>
        <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>`;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      ${body}<p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    if (l.mode === 'clock-sweep') {
      const host = wrap.querySelector<HTMLElement>('.clock-host');
      if (host) {
        activeClock = mountClockWidget({
          container: host,
          mode: 'read',
          precision: 'five-minute',
          showMinuteBadges: true,
          initialHour: l.clockHour ?? 2,
          initialMinute: l.toMinute ?? 30,
          sweepSector: { fromMinute: l.fromMinute ?? 0, toMinute: l.toMinute ?? 30 },
          sfx,
        });
      }
    }

    wrap.querySelector('[data-submit-guess]')?.addEventListener('click', handleGuessSubmit);
    wrap.querySelector<HTMLInputElement>('#i5-guess-field')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleGuessSubmit();
    });
    wrap.querySelectorAll<HTMLButtonElement>('[data-bird]').forEach((b) =>
      b.addEventListener('click', () => {
        birds = Math.max(0, Math.min(10, birds + Number(b.dataset['bird'])));
        sfx.playBeadMove(birds);
        render();
      }),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-sheep]').forEach((b) =>
      b.addEventListener('click', () => {
        sheep = Math.max(0, Math.min(10, sheep + Number(b.dataset['sheep'])));
        sfx.playBeadMove(sheep);
        render();
      }),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-pick-m]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedMin = Number(b.dataset['pickM']);
        sfx.playClick();
        render();
      }),
    );
    wrap.querySelector('[data-action="check"]')?.addEventListener('click', handleCheck);
  };

  initLevel();
  render();

  return () => {
    if (timer !== null) window.clearTimeout(timer);
    activeClock?.destroy();
    shell.destroy();
  };
}
