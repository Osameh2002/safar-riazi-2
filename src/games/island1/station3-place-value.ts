/**
 * Station 3 — کارگاه ده‌تایی و یکی (Place Value Workshop, 6 progressive levels).
 * Features Canvas 2D tens-rods & ones-cubes (ZERO Persian ctx.fillText),
 * animated 10-ones -> 1-ten auto-regrouping, interactive place-value table,
 * Persian word matching, and two-digit card builder.
 */

import {
  numberToPersianWords,
  renderMathExprHtml,
  toPersianDigits,
} from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeStationStars,
  evaluateAttempt,
  generateStation3Levels,
  getIsland1StationMeta,
  getStation3Hint,
  regroupTensOnes,
  type Station3Level,
} from './logic.js';
import type { StationMountOptions } from './station1-tally.js';

function drawPlaceValueCanvas(
  canvas: HTMLCanvasElement,
  tens: number,
  ones: number,
  highlightGold: boolean,
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = Math.max(280, Math.floor(canvas.clientWidth || 480));
  const cssH = 166;
  if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);

  const midX = cssW / 2;

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(midX, 14);
  ctx.lineTo(midX, cssH - 14);
  ctx.stroke();
  ctx.setLineDash([]);

  // Draw tens rods on right half (RTL tens column)
  const rightStart = midX + 14;
  const rightW = cssW - rightStart - 14;
  const rodStep = Math.min(26, Math.floor(rightW / 9));
  const rodW = Math.min(16, Math.max(10, rodStep - 5));
  const rodH = 110;

  for (let i = 0; i < Math.min(9, tens); i++) {
    const x = rightStart + i * rodStep;
    const y = 28;
    const isNewestGold = highlightGold && i === tens - 1;
    ctx.fillStyle = isNewestGold ? '#f59e0b' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(x, y, rodW, rodH, 5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.3;
    for (let s = 1; s < 10; s++) {
      const sy = y + (rodH / 10) * s;
      ctx.beginPath();
      ctx.moveTo(x + 1.5, sy);
      ctx.lineTo(x + rodW - 1.5, sy);
      ctx.stroke();
    }
  }

  // Draw ones cubes on left half (5-column grid so up to 10 cubes fit cleanly during regroup flash)
  const cols = 5;
  const cell = 24;
  const gridW = (cols - 1) * cell;
  const startX = midX / 2 - gridW / 2;
  const startY = 58;

  for (let i = 0; i < Math.min(10, ones); i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * cell - 9;
    const y = startY + row * 32 - 9;

    ctx.fillStyle = highlightGold ? '#fbbf24' : '#0ea5e9';
    ctx.beginPath();
    ctx.roundRect(x, y, 18, 18, 5);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 3, 6, 6, 2);
    ctx.fill();
  }

  ctx.restore();
}

export function mountStation3(options: StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland1StationMeta(3);

  let levels = generateStation3Levels(createSessionSeed('island1-s3'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let timers: number[] = [];

  // Per-level interactive states
  let tens = 0;
  let ones = 0;
  let regroupFlashing = false;
  let regroupBanner = '';
  let tableTens: number | null = null;
  let tableOnes: number | null = null;
  let activeTableSlot: 'tens' | 'ones' = 'tens';
  let selectedWord: string | null = null;
  let cardTens: number | null = null;
  let cardOnes: number | null = null;
  let discoveredNumbers = new Set<number>();
  let feedbackText = '';

  const getLevel = (): Station3Level => levels[levelIdx] ?? levels[0]!;

  const schedule = (fn: () => void, ms: number): void => {
    const id = window.setTimeout(fn, ms);
    timers.push(id);
  };

  const clearTimers = (): void => {
    for (const id of timers) window.clearTimeout(id);
    timers = [];
  };

  const initLevel = (): void => {
    const level = getLevel();
    tens = level.initialTens;
    ones = level.initialOnes;
    regroupFlashing = false;
    regroupBanner = '';
    tableTens = null;
    tableOnes = null;
    activeTableSlot = 'tens';
    selectedWord = null;
    cardTens = null;
    cardOnes = null;
    discoveredNumbers = new Set<number>();
    mistakesOnLevel = 0;
    usedHint = false;
    feedbackText = '';
    shell.hideHint();
  };

  const shell = mountGameShell({
    container,
    title: `ایستگاه ۳: ${meta.title}`,
    subtitle: meta.subtitle,
    accentColor: meta.color,
    totalSteps: levels.length,
    sfx,
    onExit: onBackToHub,
    onSoundToggle: (enabled) => store.setSoundEnabled(enabled),
    onHintRequest: () => {
      usedHint = true;
      return getStation3Hint(getLevel());
    },
  });

  const restartSession = (): void => {
    clearTimers();
    levels = generateStation3Levels(createSessionSeed('island1-s3'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const advanceOrCelebrate = (): void => {
    sfx.playSuccess();
    shell.hideHint();
    if (levelIdx + 1 < levels.length) {
      schedule(() => {
        levelIdx++;
        initLevel();
        render();
      }, 650);
    } else {
      const stars = computeStationStars(levels.length, totalMistakes);
      onStationComplete(stars);
      shell.showCelebration({
        stars,
        title: 'مهندس ده‌تایی و یکی!',
        message: 'همهٔ ۶ مرحلهٔ ارزش مکانی و کارت‌های رقم را عالی انجام دادی.',
        onReplay: restartSession,
        onExit: onBackToHub,
      });
    }
  };

  const triggerAddOne = (): void => {
    if (regroupFlashing) return;
    if (tens >= 9 && ones >= 9) return;
    ones++;
    feedbackText = '';

    if (ones >= 10) {
      // Animated 10 ones -> 1 ten regrouping!
      regroupFlashing = true;
      regroupBanner = 'جادوی ده‌تایی! ۱۰ مکعب یکی با هم شدند ۱ ستون ده‌تایی!';
      sfx.playSuccess();
      render();
      schedule(() => {
        const res = regroupTensOnes(tens, ones);
        tens = Math.min(9, res.tens);
        ones = res.ones;
        regroupFlashing = false;
        render();
      }, 520);
    } else {
      regroupBanner = '';
      sfx.playBeadMove(ones);
      render();
    }
  };

  const handleCheck = (): void => {
    const level = getLevel();
    let isCorrect = false;

    if (
      level.mode === 'build-blocks' ||
      level.mode === 'build-blocks-regroup' ||
      level.mode === 'words-to-blocks'
    ) {
      isCorrect = tens * 10 + ones === level.target;
    } else if (level.mode === 'read-place-table') {
      isCorrect = tableTens === Math.floor(level.target / 10) && tableOnes === level.target % 10;
    } else if (level.mode === 'number-to-words') {
      isCorrect = selectedWord === numberToPersianWords(level.target);
    } else if (level.mode === 'two-digit-cards') {
      const expected = level.expectedNumbers ?? [];
      isCorrect =
        expected.length > 0 && expected.every((num) => discoveredNumbers.has(num));
    }

    store.recordAttempt({
      skillId: meta.skillId,
      label: meta.skillLabel,
      islandId: 1,
      correct: isCorrect,
      usedHint,
    });

    const evalRes = evaluateAttempt(mistakesOnLevel, isCorrect);
    mistakesOnLevel = evalRes.nextMistakes;

    if (evalRes.outcome === 'correct') {
      feedbackText = 'آفرین! ارزش مکانی را دقیق ساختی!';
      render();
      advanceOrCelebrate();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (evalRes.outcome === 'gentle-retry') {
      feedbackText = 'دوباره به دهگان و یکان نگاه کن؛ خیلی نزدیک هستی!';
    } else {
      usedHint = true;
      shell.showHint(getStation3Hint(level));
      // Guided auto-scaffold on 2nd mistake for regrouping mode if user has >=10 ones
      const reg = regroupTensOnes(tens, ones);
      if (reg.regroupedCount > 0) {
        tens = reg.tens;
        ones = reg.ones;
      }
      feedbackText = 'با کمک راهنمای بالا دوباره امتحان کن!';
    }
    render();
  };

  const handleRegisterCardCombo = (): void => {
    const level = getLevel();
    if (cardTens === null || cardOnes === null) {
      sfx.playGentleHint();
      feedbackText = 'اول یک کارت برای دهگان و یک کارت برای یکان انتخاب کن!';
      render();
      return;
    }
    const built = cardTens * 10 + cardOnes;
    if (discoveredNumbers.has(built)) {
      sfx.playGentleHint();
      feedbackText = `عدد ${toPersianDigits(built)} را قبلاً پیدا کرده‌ای! یک ترکیب دیگر امتحان کن.`;
    } else {
      discoveredNumbers.add(built);
      sfx.playSuccess();
      feedbackText = `عالی! عدد ${toPersianDigits(built)} («${numberToPersianWords(built)}») کشف شد!`;
      cardTens = null;
      cardOnes = null;

      const expected = level.expectedNumbers ?? [];
      if (expected.length > 0 && expected.every((n) => discoveredNumbers.has(n))) {
        store.recordAttempt({
          skillId: meta.skillId,
          label: meta.skillLabel,
          islandId: 1,
          correct: true,
          usedHint,
        });
        render();
        advanceOrCelebrate();
        return;
      }
    }
    render();
  };

  let activeCanvas: HTMLCanvasElement | null = null;
  const handleResize = (): void => {
    if (activeCanvas) {
      drawPlaceValueCanvas(activeCanvas, tens, ones, regroupFlashing);
    }
  };
  window.addEventListener('resize', handleResize);

  const render = (): void => {
    const level = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    const showCanvas = level.mode !== 'two-digit-cards';
    const totalVal = tens * 10 + ones;

    let promptHtml = '';
    let interactionHtml = '';

    if (level.mode === 'build-blocks') {
      promptHtml = `عدد <strong>${toPersianDigits(level.target)}</strong> («${numberToPersianWords(level.target)}») را با ستون‌های ده‌تایی و مکعب‌های یکی بساز.`;
    } else if (level.mode === 'build-blocks-regroup') {
      promptHtml = `الان <strong>${toPersianDigits(level.initialTens * 10 + level.initialOnes)}</strong> داریم. آن‌قدر مکعب یکی اضافه کن تا عدد <strong>${toPersianDigits(level.target)}</strong> ساخته شود و تبدیل ۱۰ یکی به ۱ ده‌تایی را ببینی!`;
    } else if (level.mode === 'read-place-table') {
      promptHtml = 'ستون‌های ده‌تایی و مکعب‌های یکی را بشمار و جدول ارزش مکانی (دهگان و یکان) را پر کن!';
    } else if (level.mode === 'number-to-words') {
      promptHtml = `عدد <strong>${toPersianDigits(level.target)}</strong> را به حروف چگونه می‌خوانیم؟`;
    } else if (level.mode === 'words-to-blocks') {
      promptHtml = `این عدد را بخوان و با مهره‌های ده‌تایی و یکی بساز: <strong>«${numberToPersianWords(level.target)}»</strong>`;
    } else if (level.mode === 'two-digit-cards' && level.digitCards) {
      const [a, b] = level.digitCards;
      promptHtml = `با کارت‌های رقم <strong>${toPersianDigits(a)}</strong> و <strong>${toPersianDigits(b)}</strong> (با تکرار مجاز) همهٔ ۴ عدد دو رقمی ممکن را بساز!`;
    }

    if (
      level.mode === 'build-blocks' ||
      level.mode === 'build-blocks-regroup' ||
      level.mode === 'words-to-blocks'
    ) {
      interactionHtml = `
        <div class="preview-controls-grid">
          <div class="bead-control-group">
            <p class="bead-group-title">ستون ده‌تایی (۱۰)</p>
            <div class="bead-btn-row">
              <button type="button" class="tactile-btn is-tens" data-pv="tens-add" aria-label="افزودن یک ده‌تایی">+</button>
              <span class="bead-count-badge">${toPersianDigits(tens)}</span>
              <button type="button" class="tactile-btn is-minus" data-pv="tens-sub" aria-label="کم کردن یک ده‌تایی">−</button>
            </div>
          </div>
          <div class="bead-control-group">
            <p class="bead-group-title">مکعب یکی (۱)</p>
            <div class="bead-btn-row">
              <button type="button" class="tactile-btn is-ones" data-pv="ones-add" aria-label="افزودن یک یکی">+</button>
              <span class="bead-count-badge">${toPersianDigits(ones)}</span>
              <button type="button" class="tactile-btn is-minus" data-pv="ones-sub" aria-label="کم کردن یک یکی">−</button>
            </div>
          </div>
        </div>
      `;
    } else if (level.mode === 'read-place-table') {
      const keypad = Array.from({ length: 10 }, (_, d) => d)
        .map(
          (d) =>
            `<button type="button" class="keypad-btn" data-kp="${d}">${toPersianDigits(d)}</button>`,
        )
        .join('');
      interactionHtml = `
        <div class="pv-table" role="group" aria-label="جدول ارزش مکانی">
          <button type="button" class="pv-slot ${activeTableSlot === 'tens' ? 'is-active' : ''}" data-slot="tens">
            <span class="pv-slot-label">دهگان</span>
            <strong class="pv-slot-val">${tableTens !== null ? toPersianDigits(tableTens) : '؟'}</strong>
          </button>
          <button type="button" class="pv-slot ${activeTableSlot === 'ones' ? 'is-active' : ''}" data-slot="ones">
            <span class="pv-slot-label">یکان</span>
            <strong class="pv-slot-val">${tableOnes !== null ? toPersianDigits(tableOnes) : '؟'}</strong>
          </button>
        </div>
        <div class="keypad-grid">${keypad}</div>
      `;
    } else if (level.mode === 'number-to-words') {
      const choices = level.wordChoices ?? [];
      interactionHtml = `
        <div class="word-choice-grid">
          ${choices
            .map(
              (word) => `
            <button type="button"
              class="word-choice-btn ${selectedWord === word ? 'is-selected' : ''}"
              data-word="${word}">
              ${word}
            </button>`,
            )
            .join('')}
        </div>
      `;
    } else if (level.mode === 'two-digit-cards' && level.digitCards) {
      const [a, b] = level.digitCards;
      const expected = level.expectedNumbers ?? [];
      const slotsHtml = expected
        .map((num, idx) => {
          const found = discoveredNumbers.has(num);
          return `<div class="treasure-slot ${found ? 'is-found' : ''}">
            ${found ? toPersianDigits(num) : `عدد ${toPersianDigits(idx + 1)}`}
          </div>`;
        })
        .join('');

      interactionHtml = `
        <div class="treasure-slots-row">${slotsHtml}</div>
        <div class="card-builder-panel">
          <div class="pv-table">
            <div class="pv-slot ${cardTens === null ? 'is-active' : ''}">
              <span class="pv-slot-label">دهگان (سمت چپ)</span>
              <strong class="pv-slot-val">${cardTens !== null ? toPersianDigits(cardTens) : '؟'}</strong>
            </div>
            <div class="pv-slot ${cardTens !== null && cardOnes === null ? 'is-active' : ''}">
              <span class="pv-slot-label">یکان (سمت راست)</span>
              <strong class="pv-slot-val">${cardOnes !== null ? toPersianDigits(cardOnes) : '؟'}</strong>
            </div>
          </div>
          <div class="digit-cards-row">
            <button type="button" class="digit-card-btn" data-card="${a}">کارت ${toPersianDigits(a)}</button>
            <button type="button" class="digit-card-btn" data-card="${b}">کارت ${toPersianDigits(b)}</button>
            <button type="button" class="btn-secondary" data-card-clear="1">پاک کن</button>
          </div>
          <div class="preview-submit-row">
            <button type="button" class="btn-primary" data-card-submit="1">ثبت عدد ساخته‌شده</button>
          </div>
        </div>
      `;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${promptHtml}</p></div>
      ${
        showCanvas
          ? `<div class="preview-canvas-wrap">
              <div class="canvas-col-headers">
                <span>ستون ده‌تایی‌ها</span>
                <span>مکعب‌های یکی</span>
              </div>
              <canvas class="preview-canvas" aria-label="تخته ده‌تایی و یکی"></canvas>
              ${
                level.mode === 'read-place-table'
                  ? `<p class="preview-equation-line">تعداد ستون‌ها و مکعب‌ها را در جدول زیر بنویس</p>`
                  : `<p class="preview-equation-line">عدد روی تخته: ${renderMathExprHtml(`${tens * 10} + ${ones} = ${totalVal}`)}</p>`
              }
              ${regroupBanner ? `<p class="regroup-banner">${regroupBanner}</p>` : ''}
            </div>`
          : ''
      }
      ${interactionHtml}
      ${
        level.mode !== 'two-digit-cards'
          ? `<div class="preview-submit-row">
              <button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button>
            </div>`
          : ''
      }
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    activeCanvas = wrap.querySelector<HTMLCanvasElement>('.preview-canvas');
    if (activeCanvas) {
      drawPlaceValueCanvas(activeCanvas, tens, ones, regroupFlashing);
    }

    wrap.querySelectorAll<HTMLButtonElement>('[data-pv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset['pv'];
        if (act === 'tens-add' && tens < 9) {
          tens++;
          regroupBanner = '';
          sfx.playBeadMove(tens);
          render();
        } else if (act === 'tens-sub' && tens > 0) {
          tens--;
          regroupBanner = '';
          sfx.playBeadMove(tens);
          render();
        } else if (act === 'ones-add') {
          triggerAddOne();
        } else if (act === 'ones-sub' && ones > 0) {
          ones--;
          regroupBanner = '';
          sfx.playBeadMove(ones);
          render();
        }
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTableSlot = btn.dataset['slot'] === 'ones' ? 'ones' : 'tens';
        sfx.playClick();
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-kp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = Number(btn.dataset['kp']);
        if (activeTableSlot === 'tens') {
          tableTens = d;
          activeTableSlot = 'ones';
        } else {
          tableOnes = d;
        }
        sfx.playBeadMove(d);
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-word]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedWord = btn.dataset['word'] ?? null;
        sfx.playClick();
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset['card']);
        if (cardTens === null) {
          cardTens = val;
        } else if (cardOnes === null) {
          cardOnes = val;
        } else {
          cardTens = val;
          cardOnes = null;
        }
        sfx.playBeadMove(val);
        feedbackText = '';
        render();
      });
    });

    wrap.querySelector('[data-card-clear]')?.addEventListener('click', () => {
      cardTens = null;
      cardOnes = null;
      sfx.playClick();
      render();
    });

    wrap.querySelector('[data-card-submit]')?.addEventListener('click', handleRegisterCardCombo);
    wrap.querySelector('[data-action="check"]')?.addEventListener('click', handleCheck);

    shell.stage.replaceChildren(wrap);
  };

  initLevel();
  render();

  return () => {
    clearTimers();
    window.removeEventListener('resize', handleResize);
    shell.destroy();
  };
}
