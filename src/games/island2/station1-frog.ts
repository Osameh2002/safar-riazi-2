/**
 * Island 2, Station 1 — پرش ده‌تایی و تقریب روی محور (5 levels).
 * Interactive frog hopping by tens (+10 / -10) on a 0..100 SVG axis
 * + zoomed two-digit rounding axis with midpoint rule (25 -> 30).
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI2StationStars,
  evaluateI2Attempt,
  generateI2Station1Levels,
  getI2Station1Hint,
  getIsland2StationMeta,
  type I2Station1Level,
} from './logic.js';

export interface Island2StationMountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onBackToHub: () => void;
  readonly onStationComplete: (stars: 1 | 2 | 3) => void;
}

function renderTensAxisSvg(
  start: number,
  currentPos: number,
  hopHistory: readonly number[],
  showHintTarget: number | null,
): string {
  const yAxis = 98;
  const xFor = (val: number): number => 28 + (val / 100) * 404;

  const arcs: string[] = [];
  for (let i = 0; i < hopHistory.length - 1; i++) {
    const from = hopHistory[i]!;
    const to = hopHistory[i + 1]!;
    const x1 = xFor(from);
    const x2 = xFor(to);
    const mx = (x1 + x2) / 2;
    const isForward = to > from;
    arcs.push(`
      <path d="M ${x1.toFixed(1)} ${yAxis - 10} Q ${mx.toFixed(1)} ${yAxis - 52} ${x2.toFixed(1)} ${yAxis - 10}"
        fill="none" stroke="${isForward ? '#10b981' : '#f97316'}" stroke-width="3" stroke-linecap="round"/>
      <text x="${mx.toFixed(1)}" y="${yAxis - 42}" text-anchor="middle" class="axis-step-label"
        fill="${isForward ? '#047857' : '#c2410c'}">${isForward ? '+۱۰' : '−۱۰'}</text>
    `);
  }

  const ticks: string[] = [];
  for (let v = 0; v <= 100; v += 10) {
    const x = xFor(v);
    const isCurrent = v === currentPos;
    const isStart = v === start;
    const isHint = showHintTarget !== null && v === showHintTarget;
    ticks.push(`
      <line x1="${x.toFixed(1)}" y1="${yAxis - 8}" x2="${x.toFixed(1)}" y2="${yAxis + 8}"
        stroke="${isCurrent ? '#0284c7' : '#64748b'}" stroke-width="${isCurrent ? 4 : 2.2}"/>
      ${
        isHint
          ? `<circle cx="${x.toFixed(1)}" cy="${yAxis}" r="14" fill="#fde68a" stroke="#f59e0b" stroke-width="2.5"/>`
          : ''
      }
      <text x="${x.toFixed(1)}" y="${yAxis + 27}" text-anchor="middle" class="i2-axis-tick"
        fill="${isCurrent ? '#0369a1' : isStart ? '#047857' : '#334155'}">${toPersianDigits(v)}</text>
    `);
  }

  const frogX = xFor(currentPos);
  return `<svg viewBox="0 0 460 138" class="number-line-svg" role="img" aria-label="محور پرش ده‌تایی از ۰ تا ۱۰۰">
    <rect x="2" y="2" width="456" height="134" rx="20" fill="#f0f9ff" stroke="#bae6fd" stroke-width="2.5"/>
    <line x1="20" y1="${yAxis}" x2="440" y2="${yAxis}" stroke="#0284c7" stroke-width="4" stroke-linecap="round"/>
    ${arcs.join('')}
    ${ticks.join('')}
    <g transform="translate(${frogX.toFixed(1)}, ${yAxis - 22})">
      <circle cx="0" cy="0" r="13" fill="#22c55e" stroke="#15803d" stroke-width="2.5"/>
      <circle cx="-4" cy="-5" r="3" fill="#ffffff"/><circle cx="4" cy="-5" r="3" fill="#ffffff"/>
      <circle cx="-4" cy="-5" r="1.4" fill="#0f172a"/><circle cx="4" cy="-5" r="1.4" fill="#0f172a"/>
      <path d="M-5 3 Q0 7 5 3" fill="none" stroke="#14532d" stroke-width="2" stroke-linecap="round"/>
    </g>
  </svg>`;
}

function renderRoundingAxisSvg(
  num: number,
  lower: number,
  upper: number,
  showHint: boolean,
): string {
  const yAxis = 84;
  const xFor = (v: number): number => 48 + ((v - lower) / 10) * 364;
  const target = num % 10 >= 5 ? upper : lower;

  const ticks: string[] = [];
  for (let v = lower; v <= upper; v++) {
    const x = xFor(v);
    const isEnd = v === lower || v === upper;
    const isPin = v === num;
    ticks.push(`
      <line x1="${x.toFixed(1)}" y1="${yAxis - (isEnd ? 12 : 7)}" x2="${x.toFixed(1)}" y2="${yAxis + (isEnd ? 12 : 7)}"
        stroke="${isEnd ? '#0284c7' : '#94a3b8'}" stroke-width="${isEnd ? 3.5 : 2}"/>
      ${
        isEnd || v === lower + 5 || isPin
          ? `<text x="${x.toFixed(1)}" y="${yAxis + 30}" text-anchor="middle" class="i2-axis-tick"
              fill="${isPin ? '#dc2626' : isEnd ? '#0369a1' : '#64748b'}">${toPersianDigits(v)}</text>`
          : ''
      }
    `);
  }

  const pinX = xFor(num);
  const guideArc = showHint
    ? `<path d="M ${pinX.toFixed(1)} ${yAxis - 16} Q ${((pinX + xFor(target)) / 2).toFixed(1)} ${yAxis - 56} ${xFor(target).toFixed(1)} ${yAxis - 16}"
        fill="none" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>`
    : '';

  return `<svg viewBox="0 0 460 128" class="number-line-svg" role="img" aria-label="محور تقریب عدد ${toPersianDigits(num)}">
    <rect x="2" y="2" width="456" height="124" rx="20" fill="#fffbeb" stroke="#fde68a" stroke-width="2.5"/>
    <line x1="36" y1="${yAxis}" x2="424" y2="${yAxis}" stroke="#64748b" stroke-width="4" stroke-linecap="round"/>
    ${guideArc}
    ${ticks.join('')}
    <circle cx="${pinX.toFixed(1)}" cy="${yAxis}" r="9" fill="#ef4444" stroke="#ffffff" stroke-width="2.5"/>
  </svg>`;
}

export function mountI2Station1(options: Island2StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland2StationMeta(1);

  let levels = generateI2Station1Levels(createSessionSeed('island2-s1'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let showGuide = false;
  let advanceTimer: number | null = null;

  let frogPos = 0;
  let hopHistory: number[] = [];
  let selectedRound: number | null = null;
  let feedbackText = '';

  const getLevel = (): I2Station1Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    const level = getLevel();
    frogPos = level.start;
    hopHistory = [level.start];
    selectedRound = null;
    mistakesOnLevel = 0;
    usedHint = false;
    showGuide = false;
    feedbackText = '';
    shell.hideHint();
  };

  const shell = mountGameShell({
    container,
    title: `ایستگاه ۱: ${meta.title}`,
    subtitle: meta.subtitle,
    accentColor: meta.color,
    totalSteps: levels.length,
    sfx,
    onExit: onBackToHub,
    onSoundToggle: (enabled) => store.setSoundEnabled(enabled),
    onHintRequest: () => {
      usedHint = true;
      showGuide = true;
      render();
      return getI2Station1Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI2Station1Levels(createSessionSeed('island2-s1'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const handleCheck = (): void => {
    const level = getLevel();
    const answer = level.mode === 'round-nearest' ? selectedRound : frogPos;
    const isCorrect = answer === level.target;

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
      feedbackText = 'آفرین! پرش و تقریب را دقیق انجام دادی!';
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
          title: 'قهرمان پرش ده‌تایی!',
          message: 'جمع و تفریق ده‌تایی‌ها و تقریب روی محور را عالی یاد گرفتی.',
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
        level.mode === 'round-nearest'
          ? 'یک‌بار دیگر فاصلهٔ نقطهٔ قرمز را تا هر دو ده‌تایی روی محور ببین!'
          : 'تعداد پرش‌های ده‌تایی قورباغه را دوباره بشمار و امتحان کن!';
    } else {
      usedHint = true;
      showGuide = true;
      shell.showHint(getI2Station1Hint(level));
      feedbackText = 'با کمک نشانگر طلایی روی محور پاسخ درست را بساز!';
    }
    render();
  };

  const render = (): void => {
    const level = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    let promptHtml = '';
    let visualHtml = '';
    let controlsHtml = '';

    if (level.mode === 'round-nearest') {
      const lo = level.lowerTen ?? 20;
      const hi = level.upperTen ?? 30;
      promptHtml = `عدد <strong>${toPersianDigits(level.start)}</strong> به کدام ده‌تایی نزدیک‌تر است؟
        ${level.isMidpoint ? '<br/><small>(یادت هست عددهای وسط با رقم ۵ به کدام سمت می‌روند؟)</small>' : ''}`;
      visualHtml = renderRoundingAxisSvg(level.start, lo, hi, showGuide);
      controlsHtml = `
        <div class="choice-grid i2-two-col">
          <button type="button" class="choice-tile ${selectedRound === lo ? 'is-selected' : ''}" data-round="${lo}">
            ${toPersianDigits(lo)}
          </button>
          <button type="button" class="choice-tile ${selectedRound === hi ? 'is-selected' : ''}" data-round="${hi}">
            ${toPersianDigits(hi)}
          </button>
        </div>
      `;
    } else {
      const opChar = level.delta > 0 ? '+' : '-';
      const absDelta = Math.abs(level.delta);
      promptHtml = `قورباغه را با پرش‌های ده‌تایی حرکت بده و حاصل را پیدا کن: ${renderMathExprHtml(`${level.start} ${opChar} ${absDelta} = □`)}`;
      visualHtml = `${renderTensAxisSvg(level.start, frogPos, hopHistory, showGuide ? level.target : null)}
        <p class="tally-readout">جای فعلی قورباغه: ${renderMathExprHtml(`${frogPos}`)}</p>`;
      controlsHtml = `
        <div class="tally-controls">
          <button type="button" class="tactile-pill-btn is-one" data-hop="10">پرش جلو (+۱۰)</button>
          <button type="button" class="tactile-pill-btn is-five" data-hop="-10">پرش عقب (−۱۰)</button>
          <button type="button" class="tactile-pill-btn is-minus" data-hop="0">برگشت به شروع</button>
        </div>
      `;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${promptHtml}</p></div>
      <div class="visual-stage-card">${visualHtml}</div>
      ${controlsHtml}
      <div class="preview-submit-row">
        <button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button>
      </div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-hop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = Number(btn.dataset['hop']);
        if (d === 0) {
          frogPos = level.start;
          hopHistory = [level.start];
          sfx.playClick();
        } else {
          const next = frogPos + d;
          if (next >= 0 && next <= 100) {
            frogPos = next;
            hopHistory = [...hopHistory, next];
            sfx.playBeadMove(next / 10);
          }
        }
        feedbackText = '';
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-round]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedRound = Number(btn.dataset['round']);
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
    shell.destroy();
  };
}
