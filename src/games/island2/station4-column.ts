/**
 * Island 2, Station 4 — کارگاه جمع و تفریق ستونی (6 levels).
 * Authentic Iranian 2nd-grade tens-first two-step method with Canvas 2D blocks
 * (ZERO Persian ctx.fillText), visual carry regrouping (10 ones -> 1 ten),
 * interactive ten-opening borrow (1 ten -> 10 ones), and approximate estimation.
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI2StationStars,
  evaluateI2Attempt,
  generateI2Station4Levels,
  getI2Station4Hint,
  getIsland2StationMeta,
  type I2Station4Level,
} from './logic.js';
import type { Island2StationMountOptions } from './station1-frog.js';

function drawColumnBlocksCanvas(
  canvas: HTMLCanvasElement,
  tens: number,
  ones: number,
  highlightGold: boolean,
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = Math.max(280, Math.floor(canvas.clientWidth || 480));
  const cssH = 158;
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
  ctx.moveTo(midX, 12);
  ctx.lineTo(midX, cssH - 12);
  ctx.stroke();
  ctx.setLineDash([]);

  // Tens rods on right side
  const rightStart = midX + 12;
  const rightW = cssW - rightStart - 12;
  const rodStep = Math.min(24, Math.floor(rightW / 9));
  const rodW = Math.min(15, Math.max(9, rodStep - 4));
  const rodH = 104;

  for (let i = 0; i < Math.min(9, tens); i++) {
    const x = rightStart + i * rodStep;
    const y = 26;
    ctx.fillStyle = highlightGold && i === tens - 1 ? '#f59e0b' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(x, y, rodW, rodH, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.2;
    for (let s = 1; s < 10; s++) {
      const sy = y + (rodH / 10) * s;
      ctx.beginPath();
      ctx.moveTo(x + 1.5, sy);
      ctx.lineTo(x + rodW - 1.5, sy);
      ctx.stroke();
    }
  }

  // Ones cubes on left side (supports up to 18 cubes cleanly during borrow/carry display)
  const cols = 6;
  const cell = 21;
  const gridW = (cols - 1) * cell;
  const startX = midX / 2 - gridW / 2;
  const startY = 36;

  for (let i = 0; i < Math.min(18, ones); i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * cell - 8;
    const y = startY + row * 28 - 8;
    ctx.fillStyle = highlightGold && i >= 10 ? '#f59e0b' : '#0ea5e9';
    ctx.beginPath();
    ctx.roundRect(x, y, 16, 16, 4);
    ctx.fill();
  }

  ctx.restore();
}

export function mountI2Station4(options: Island2StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland2StationMeta(4);

  let levels = generateI2Station4Levels(createSessionSeed('island2-s4'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let advanceTimer: number | null = null;

  // Interactive 2-step state
  let tensDone = false;
  let borrowedTen = false;
  let onesDone = false;
  let answerRevealed = false;
  let selectedAnswer: number | null = null;
  let feedbackText = '';
  let activeCanvas: HTMLCanvasElement | null = null;

  const getLevel = (): I2Station4Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    tensDone = false;
    borrowedTen = false;
    onesDone = false;
    answerRevealed = false;
    selectedAnswer = null;
    mistakesOnLevel = 0;
    usedHint = false;
    feedbackText = '';
    shell.hideHint();
  };

  const shell = mountGameShell({
    container,
    title: `ایستگاه ۴: ${meta.title}`,
    subtitle: meta.subtitle,
    accentColor: meta.color,
    totalSteps: levels.length,
    sfx,
    onExit: onBackToHub,
    onSoundToggle: (enabled) => store.setSoundEnabled(enabled),
    onHintRequest: () => {
      usedHint = true;
      const lvl = getLevel();
      if (lvl.mode !== 'estimate') {
        tensDone = true;
        if (lvl.solution.hasBorrow) borrowedTen = true;
        onesDone = true;
        render();
      }
      return getI2Station4Hint(lvl);
    },
  });

  const restart = (): void => {
    levels = generateI2Station4Levels(createSessionSeed('island2-s4'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const getVisualBlocks = (level: I2Station4Level): { tens: number; ones: number; gold: boolean } => {
    const s = level.solution;
    if (level.mode === 'estimate') {
      return { tens: Math.floor(s.estimatedA / 10), ones: 0, gold: false };
    }
    if (!tensDone) {
      return { tens: s.tensA, ones: s.onesA, gold: false };
    }
    if (s.op === '+') {
      if (!onesDone) {
        return { tens: s.tensA + s.tensB, ones: s.onesA, gold: false };
      }
      return {
        tens: Math.floor(s.result / 10),
        ones: s.result % 10,
        gold: s.hasCarry,
      };
    }
    // Subtraction
    const remTens = s.tensA - s.tensB;
    if (!borrowedTen && s.hasBorrow) {
      return { tens: remTens, ones: s.onesA, gold: false };
    }
    if (borrowedTen && !onesDone) {
      return { tens: remTens - 1, ones: s.onesA + 10, gold: true };
    }
    if (!onesDone) {
      return { tens: remTens, ones: s.onesA, gold: false };
    }
    return { tens: Math.floor(s.result / 10), ones: s.result % 10, gold: false };
  };

  const handleResize = (): void => {
    if (activeCanvas) {
      const b = getVisualBlocks(getLevel());
      drawColumnBlocksCanvas(activeCanvas, b.tens, b.ones, b.gold);
    }
  };
  window.addEventListener('resize', handleResize);

  const handleCheck = (): void => {
    const level = getLevel();
    const expected =
      level.mode === 'estimate' ? level.solution.estimatedResult : level.solution.result;
    const isCorrect = selectedAnswer === expected;

    store.recordAttempt({
      skillId: meta.skillId,
      label: meta.skillLabel,
      islandId: 2,
      correct: isCorrect,
      usedHint,
    });

    const evalRes = evaluateI2Attempt(mistakesOnLevel, isCorrect);
    mistakesOnLevel = evalRes.nextMistakes;

    if (evalRes.outcome === 'correct') {
      answerRevealed = true;
      sfx.playSuccess();
      shell.hideHint();
      feedbackText = 'آفرین! محاسبهٔ دو مرحله‌ای را دقیق انجام دادی!';
      render();
      if (levelIdx + 1 < levels.length) {
        advanceTimer = window.setTimeout(() => {
          levelIdx++;
          initLevel();
          render();
        }, 850);
      } else {
        const stars = computeI2StationStars(levels.length, totalMistakes);
        onStationComplete(stars);
        shell.showCelebration({
          stars,
          title: 'استاد جمع و تفریق ستونی!',
          message: 'همهٔ ۶ مرحلهٔ ستونی، انتقال، باز کردن ده‌تایی و تقریب را عالی حل کردی.',
          onReplay: restart,
          onExit: onBackToHub,
        });
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (evalRes.outcome === 'gentle-retry') {
      feedbackText =
        level.mode === 'estimate'
          ? 'اول هر عدد را به نزدیک‌ترین ده‌تایی گرد کن و دوباره حساب کن!'
          : 'دکمه‌های گام ۱ و گام ۲ را بزن تا مکعب‌های ده‌تایی و یکی را ببینی و دوباره پاسخ بده!';
    } else {
      usedHint = true;
      if (level.mode !== 'estimate') {
        tensDone = true;
        if (level.solution.hasBorrow) borrowedTen = true;
        onesDone = true;
      }
      shell.showHint(getI2Station4Hint(level));
      feedbackText = 'با کمک راهنمای مرحله‌به‌مرحله پاسخ درست را انتخاب کن!';
    }
    render();
  };

  const render = (): void => {
    const level = getLevel();
    const s = level.solution;
    shell.setStep(levelIdx + 1, levels.length);

    const opSym = s.op === '+' ? '+' : '−';
    const isEst = level.mode === 'estimate';
    const promptHtml = isEst
      ? `حاصل <strong>تقریبی</strong> این عبارت را با تقریب به نزدیک‌ترین ده‌تایی پیدا کن: ${renderMathExprHtml(`${s.a} ${s.op} ${s.b}`)}`
      : `با روش دو مرحله‌ای (اول ده‌تایی‌ها، بعد یکی‌ها) حساب کن: ${renderMathExprHtml(`${s.a} ${s.op} ${s.b} = □`)}`;

    const columnCardHtml = isEst
      ? `<div class="estimate-card">
          <div>${renderMathExprHtml(`${s.a} ≈ ${s.estimatedA}`)}</div>
          <div>${renderMathExprHtml(`${s.b} ≈ ${s.estimatedB}`)}</div>
          <div class="estimate-eq">${renderMathExprHtml(`${s.estimatedA} ${s.op} ${s.estimatedB} = □`)}</div>
        </div>`
      : `<div class="column-math-card" dir="ltr">
          <div class="col-header-row"><span>دهگان</span><span>یکان</span></div>
          <div class="col-num-row"><span>${toPersianDigits(s.tensA)}</span><span>${toPersianDigits(s.onesA)}</span></div>
          <div class="col-num-row has-op"><span class="col-op">${opSym}</span><span>${toPersianDigits(s.tensB)}</span><span>${toPersianDigits(s.onesB)}</span></div>
          <div class="col-rule"></div>
          <div class="col-result-row ${answerRevealed ? 'is-revealed' : 'is-hidden-answer'}">${answerRevealed ? toPersianDigits(s.result) : '□'}</div>
        </div>`;

    let stepBanner = '';
    let actionButtonsHtml = '';

    if (!isEst) {
      if (!tensDone) {
        stepBanner =
          s.op === '+'
            ? `گام ۱: ابتدا ${toPersianDigits(s.tensB)} دستهٔ ده‌تایی اضافه کن.`
            : `گام ۱: ابتدا ${toPersianDigits(s.tensB)} دستهٔ ده‌تایی کم کن.`;
        actionButtonsHtml = `<button type="button" class="tactile-pill-btn is-five" data-col-step="tens">
          گام ۱: ${s.op === '+' ? `افزودن ${toPersianDigits(s.tensB * 10)}` : `کم کردن ${toPersianDigits(s.tensB * 10)}`}
        </button>`;
      } else if (s.hasBorrow && !borrowedTen) {
        stepBanner = `الان ${toPersianDigits(s.onesA)} یکی داریم که از ${toPersianDigits(s.onesB)} کمتر است! یک دستهٔ ده‌تایی را به ۱۰ یکی باز کن.`;
        actionButtonsHtml = `<button type="button" class="tactile-pill-btn is-five" data-col-step="borrow">
          باز کردن ۱ ده‌تایی به ۱۰ یکی
        </button>`;
      } else if (!onesDone) {
        stepBanner =
          s.op === '+'
            ? `گام ۲: حالا ${toPersianDigits(s.onesB)} یکی اضافه کن${s.hasCarry ? ' (انتقال به ده‌تایی!)' : ''}.`
            : `گام ۲: حالا ${toPersianDigits(s.onesB)} یکی بردار.`;
        actionButtonsHtml = `<button type="button" class="tactile-pill-btn is-one" data-col-step="ones">
          گام ۲: ${s.op === '+' ? `افزودن ${toPersianDigits(s.onesB)} یکی` : `کم کردن ${toPersianDigits(s.onesB)} یکی`}
        </button>`;
      } else {
        stepBanner =
          s.hasCarry
            ? '۱۰ یکی به ۱ ده‌تایی جدید منتقل شد! حالا پاسخ نهایی را انتخاب کن.'
            : s.hasBorrow
              ? 'با باز کردن ده‌تایی تفریق کامل شد! حالا پاسخ نهایی را انتخاب کن.'
              : 'عالی! هر دو گام روی مکعب‌ها انجام شد؛ پاسخ نهایی را انتخاب کن.';
      }
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${promptHtml}</p></div>

      <div class="visual-stage-card">
        ${columnCardHtml}
        ${
          !isEst
            ? `<div class="canvas-col-headers"><span>ستون ده‌تایی‌ها</span><span>مکعب‌های یکی</span></div>
               <canvas class="preview-canvas" aria-label="نمایش مکعب‌های ده‌تایی و یکی"></canvas>
               <p class="regroup-banner">${stepBanner}</p>
               ${actionButtonsHtml ? `<div class="tally-controls">${actionButtonsHtml}</div>` : ''}`
            : ''
        }
      </div>

      <div class="choice-grid">
        ${level.choices
          .map(
            (val) =>
              `<button type="button" class="choice-tile ${selectedAnswer === val ? 'is-selected' : ''}" data-col-ans="${val}">
                ${toPersianDigits(val)}
              </button>`,
          )
          .join('')}
      </div>

      <div class="preview-submit-row">
        <button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button>
      </div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    activeCanvas = wrap.querySelector<HTMLCanvasElement>('.preview-canvas');
    if (activeCanvas) {
      const b = getVisualBlocks(level);
      drawColumnBlocksCanvas(activeCanvas, b.tens, b.ones, b.gold);
    }

    wrap.querySelectorAll<HTMLButtonElement>('[data-col-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const step = btn.dataset['colStep'];
        if (step === 'tens') {
          tensDone = true;
          sfx.playBeadMove(3);
        } else if (step === 'borrow') {
          borrowedTen = true;
          sfx.playSuccess();
        } else if (step === 'ones') {
          onesDone = true;
          sfx.playSuccess();
        }
        feedbackText = '';
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-col-ans]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedAnswer = Number(btn.dataset['colAns']);
        sfx.playClick();
        feedbackText = '';
        render();
      });
    });

    wrap.querySelector('[data-action="check"]')?.addEventListener('click', handleCheck);

    shell.stage.replaceChildren(wrap);
  };

  initLevel();
  render();

  return () => {
    if (advanceTimer !== null) window.clearTimeout(advanceTimer);
    window.removeEventListener('resize', handleResize);
    shell.destroy();
  };
}
