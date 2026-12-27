/**
 * Island 2, Station 3 — قطار جدول ۱ تا ۹۹ (5 levels).
 * Interactive 1..99 number chart where kids drive a cheerful math train:
 * down/up rows for tens (+10/-10) and forward/back columns for ones (+1/-1)
 * using big >= 52x52px tactile train buttons (zero sub-48px controls).
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI2StationStars,
  evaluateI2Attempt,
  generateI2Station3Levels,
  getI2Station3Hint,
  getIsland2StationMeta,
  type I2Station3Level,
} from './logic.js';
import type { Island2StationMountOptions } from './station1-frog.js';

export function mountI2Station3(options: Island2StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland2StationMeta(3);

  let levels = generateI2Station3Levels(createSessionSeed('island2-s3'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let showGuidePath = false;
  let advanceTimer: number | null = null;

  let trainPos = 1;
  let trail: number[] = [];
  let feedbackText = '';

  const getLevel = (): I2Station3Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    const level = getLevel();
    trainPos = level.a;
    trail = [level.a];
    mistakesOnLevel = 0;
    usedHint = false;
    showGuidePath = false;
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
      showGuidePath = true;
      render();
      return getI2Station3Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI2Station3Levels(createSessionSeed('island2-s3'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const moveTrain = (delta: number): void => {
    const next = trainPos + delta;
    if (next < 1 || next > 99) {
      sfx.playGentleHint();
      return;
    }
    trainPos = next;
    trail = [...trail, next];
    feedbackText = '';
    sfx.playBeadMove(Math.abs(delta) === 10 ? Math.floor(next / 10) : next % 10);
    render();
  };

  const handleCheck = (): void => {
    const level = getLevel();
    const isCorrect = trainPos === level.plan.target;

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
      sfx.playSuccess();
      shell.hideHint();
      feedbackText = `آفرین رانندهٔ قطار! دقیق به ایستگاه ${toPersianDigits(level.plan.target)} رسیدی!`;
      render();
      if (levelIdx + 1 < levels.length) {
        advanceTimer = window.setTimeout(() => {
          levelIdx++;
          initLevel();
          render();
        }, 650);
      } else {
        const stars = computeI2StationStars(levels.length, totalMistakes);
        onStationComplete(stars);
        shell.showCelebration({
          stars,
          title: 'کاپیتان قطار جدول ۱ تا ۹۹!',
          message: 'حرکت سطری برای ده‌تایی و ستونی برای یکی را کامل یاد گرفتی.',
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
        level.op === '+'
          ? `الان روی ${toPersianDigits(trainPos)} هستی! دوباره تعداد ردیف‌های پایین (+۱۰) و خانه‌های جلو (+۱) را بشمار.`
          : `الان روی ${toPersianDigits(trainPos)} هستی! دوباره تعداد ردیف‌های بالا (−۱۰) و خانه‌های عقب (−۱) را بشمار.`;
    } else {
      usedHint = true;
      showGuidePath = true;
      shell.showHint(getI2Station3Hint(level));
      feedbackText = 'مسیر طلایی روی جدول را دنبال کن تا به ایستگاه درست برسی!';
    }
    render();
  };

  const render = (): void => {
    const level = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    const trailSet = new Set(trail);
    const guideSet = new Set(showGuidePath ? level.plan.path : []);

    // Render full 1..99 table (10 columns per row, RTL reading order: 1..10 right-to-left)
    const cells: string[] = [];
    for (let n = 1; n <= 99; n++) {
      const isCurrent = n === trainPos;
      const isStart = n === level.a;
      const isTrail = trailSet.has(n);
      const isGuide = guideSet.has(n);
      cells.push(
        `<div class="chart-cell ${isCurrent ? 'is-train' : ''} ${isStart ? 'is-start' : ''} ${isTrail && !isCurrent ? 'is-trail' : ''} ${isGuide && !isCurrent ? 'is-guide' : ''}">${toPersianDigits(n)}</div>`,
      );
    }

    const opText = level.op === '+' ? 'اضافه کن' : 'کم کن';
    const promptHtml = `قطار از خانهٔ <strong>${toPersianDigits(level.a)}</strong> حرکت می‌کند. ${renderMathExprHtml(`${level.a} ${level.op} ${level.b} = □`)} را روی جدول حساب کن (ابتدا ده‌تایی و سپس یکی را ${opText}).`;

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${promptHtml}</p></div>

      <div class="visual-stage-card">
        <div class="hundred-chart" role="img" aria-label="جدول اعداد ۱ تا ۹۹ — موقعیت قطار روی ${toPersianDigits(trainPos)}">
          ${cells.join('')}
        </div>
        <p class="tally-readout">
          شروع: ${renderMathExprHtml(`${level.a}`)} &nbsp;|&nbsp;
          ایستگاه فعلی قطار: ${renderMathExprHtml(`${trainPos}`)}
        </p>
      </div>

      <div class="train-pad">
        <button type="button" class="tactile-pill-btn is-five" data-train="10">↓ پایین (+۱۰)</button>
        <button type="button" class="tactile-pill-btn is-one" data-train="-10">↑ بالا (−۱۰)</button>
        <button type="button" class="tactile-pill-btn is-five" data-train="1">← جلو (+۱)</button>
        <button type="button" class="tactile-pill-btn is-one" data-train="-1">→ عقب (−۱)</button>
        <button type="button" class="tactile-pill-btn is-minus" data-train="0">شروع مجدد</button>
      </div>

      <div class="preview-submit-row">
        <button type="button" class="btn-primary" data-action="check">بررسی ایستگاه قطار</button>
      </div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-train]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = Number(btn.dataset['train']);
        if (d === 0) {
          trainPos = level.a;
          trail = [level.a];
          sfx.playClick();
          render();
        } else {
          moveTrain(d);
        }
      });
    });

    wrap.querySelector('[data-action="check"]')?.addEventListener('click', handleCheck);

    shell.stage.replaceChildren(wrap);
  };

  initLevel();
  render();

  return () => {
    if (advanceTimer !== null) window.clearTimeout(advanceTimer);
    shell.destroy();
  };
}
