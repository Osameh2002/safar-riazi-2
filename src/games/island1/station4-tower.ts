/**
 * Station 4 — برج چینه‌ها (Skip Counting 3,4,5,6,8 & Interactive Number Line, 6 levels).
 * Tactile stacking cube tower + SVG frog-hop forward/backward number line.
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeStationStars,
  evaluateAttempt,
  generateStation4Levels,
  getIsland1StationMeta,
  getStation4Hint,
  type Station4Level,
} from './logic.js';
import type { StationMountOptions } from './station1-tally.js';

const FLOOR_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#0ea5e9', '#8b5cf6'] as const;

function renderTowerSvg(
  level: Station4Level,
  filledAnswers: Map<number, number>,
  activeBlankIdx: number | null,
  showHintJump: boolean,
): string {
  const stepCount = Math.abs(level.step);
  const floors = level.sequence.length;
  const rows: string[] = [];

  for (let i = 0; i < floors; i++) {
    const isBlank = level.blankIndices.includes(i);
    const val = isBlank ? filledAnswers.get(i) : level.sequence[i];
    const isActive = i === activeBlankIdx;
    const isVisible = !isBlank || val !== undefined || isActive;
    const y = 18 + (floors - 1 - i) * 44;
    const color = FLOOR_COLORS[i % FLOOR_COLORS.length] ?? '#0ea5e9';

    if (!isVisible) continue;

    const cubeSize = stepCount >= 8 ? 22 : stepCount >= 6 ? 26 : 30;
    const gap = 5;
    const totalW = stepCount * cubeSize + (stepCount - 1) * gap;
    const startX = 200 - totalW / 2;

    const cubes: string[] = [];
    for (let c = 0; c < stepCount; c++) {
      const cx = startX + c * (cubeSize + gap);
      cubes.push(
        `<rect x="${cx.toFixed(1)}" y="${y}" width="${cubeSize}" height="32" rx="7"
          fill="${val !== undefined ? color : '#e2e8f0'}"
          stroke="${isActive ? '#f59e0b' : '#ffffff'}"
          stroke-width="${isActive ? 2.5 : 2}"
          stroke-dasharray="${val === undefined ? '4 3' : ''}"/>`,
      );
    }

    const labelText = val !== undefined ? toPersianDigits(val) : '؟';
    const jumpNote =
      showHintJump && isActive
        ? `<text x="415" y="${y + 21}" text-anchor="middle" class="tower-jump-hint">+${toPersianDigits(stepCount)}</text>`
        : '';

    rows.push(`
      <g class="tower-floor ${isActive ? 'is-active' : ''}">
        ${cubes.join('')}
        <rect x="336" y="${y + 2}" width="52" height="28" rx="10"
          fill="${val !== undefined ? '#17324d' : '#fef3c7'}"
          stroke="${isActive ? '#f59e0b' : 'none'}" stroke-width="2"/>
        <text x="362" y="${y + 20}" text-anchor="middle" class="tower-num-label"
          fill="${val !== undefined ? '#ffffff' : '#92400e'}">${labelText}</text>
        ${jumpNote}
      </g>
    `);
  }

  return `<svg viewBox="0 0 440 204" class="tower-svg" role="img" aria-label="برج چینه‌ها">
    <rect x="2" y="2" width="436" height="200" rx="20" fill="#f0fdf4" stroke="#86efac" stroke-width="2.5"/>
    <rect x="24" y="190" width="392" height="8" rx="4" fill="#94a3b8"/>
    ${rows.join('')}
  </svg>`;
}

function renderNumberLineSvg(
  level: Station4Level,
  filledAnswers: Map<number, number>,
  activeBlankIdx: number | null,
  showHintJump: boolean,
): string {
  const count = level.sequence.length;
  const xs = Array.from({ length: count }, (_, i) => 52 + i * 86);
  const yAxis = 94;
  const isForward = level.step > 0;
  const stepBadge = `${isForward ? '+' : '−'}${toPersianDigits(Math.abs(level.step))}`;

  const arcs: string[] = [];
  for (let i = 0; i < count - 1; i++) {
    const x1 = xs[i]!;
    const x2 = xs[i + 1]!;
    const mx = (x1 + x2) / 2;
    const highlight = showHintJump && activeBlankIdx === i + 1;
    arcs.push(`
      <path d="M ${x1} ${yAxis - 16} Q ${mx} ${yAxis - 62} ${x2} ${yAxis - 16}"
        fill="none"
        stroke="${highlight ? '#f59e0b' : isForward ? '#10b981' : '#6366f1'}"
        stroke-width="${highlight ? 4 : 3}"
        stroke-dasharray="${highlight ? '' : '6 4'}"
        stroke-linecap="round"/>
      <text x="${mx}" y="${yAxis - 50}" text-anchor="middle" class="axis-step-label"
        fill="${highlight ? '#b45309' : isForward ? '#047857' : '#4338ca'}">${stepBadge}</text>
    `);
  }

  const stops = level.sequence
    .map((num, i) => {
      const x = xs[i]!;
      const isBlank = level.blankIndices.includes(i);
      const val = isBlank ? filledAnswers.get(i) : num;
      const isActive = i === activeBlankIdx;
      return `
        <g>
          <circle cx="${x}" cy="${yAxis}" r="22"
            fill="${val !== undefined ? '#ffffff' : isActive ? '#fef3c7' : '#f1f5f9'}"
            stroke="${isActive ? '#f59e0b' : val !== undefined ? '#0ea5e9' : '#94a3b8'}"
            stroke-width="${isActive ? 4 : 3}"/>
          <text x="${x}" y="${yAxis + 6}" text-anchor="middle" class="axis-num-label"
            fill="${val !== undefined ? '#17324d' : '#92400e'}">${val !== undefined ? toPersianDigits(val) : '؟'}</text>
        </g>
      `;
    })
    .join('');

  return `<svg viewBox="0 0 448 134" class="number-line-svg" role="img" aria-label="محور پرش اعداد">
    <rect x="2" y="2" width="444" height="130" rx="20" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2.5"/>
    <line x1="24" y1="${yAxis}" x2="424" y2="${yAxis}" stroke="#64748b" stroke-width="4" stroke-linecap="round"/>
    ${arcs.join('')}
    ${stops}
  </svg>`;
}

export function mountStation4(options: StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland1StationMeta(4);

  let levels = generateStation4Levels(createSessionSeed('island1-s4'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let showHintJump = false;
  let filledAnswers = new Map<number, number>();
  let feedbackText = '';
  let advanceTimer: number | null = null;

  const getLevel = (): Station4Level => levels[levelIdx] ?? levels[0]!;

  const getActiveBlankIdx = (level: Station4Level): number | null => {
    for (const idx of level.blankIndices) {
      if (!filledAnswers.has(idx)) return idx;
    }
    return null;
  };

  const initLevel = (): void => {
    filledAnswers = new Map<number, number>();
    mistakesOnLevel = 0;
    usedHint = false;
    showHintJump = false;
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
      showHintJump = true;
      const level = getLevel();
      const blankIdx = getActiveBlankIdx(level) ?? level.blankIndices[0] ?? 0;
      render();
      return getStation4Hint(level, blankIdx);
    },
  });

  const restartSession = (): void => {
    levels = generateStation4Levels(createSessionSeed('island1-s4'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const handlePick = (chosenValue: number): void => {
    const level = getLevel();
    const blankIdx = getActiveBlankIdx(level);
    if (blankIdx === null) return;

    const expected = level.sequence[blankIdx];
    const isCorrect = chosenValue === expected;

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
      filledAnswers.set(blankIdx, chosenValue);
      mistakesOnLevel = 0;
      showHintJump = false;
      shell.hideHint();
      sfx.playBeadMove(blankIdx + 2);

      const nextBlank = getActiveBlankIdx(level);
      if (nextBlank === null) {
        sfx.playSuccess();
        feedbackText = 'آفرین! الگو را کامل و دقیق ساختی!';
        render();
        if (levelIdx + 1 < levels.length) {
          advanceTimer = window.setTimeout(() => {
            levelIdx++;
            initLevel();
            render();
          }, 650);
        } else {
          const stars = computeStationStars(levels.length, totalMistakes);
          onStationComplete(stars);
          shell.showCelebration({
            stars,
            title: 'قهرمان برج چینه‌ها!',
            message: 'شمارش چندتاچندتا و پرش روی محور را عالی یاد گرفتی.',
            onReplay: restartSession,
            onExit: onBackToHub,
          });
        }
      } else {
        feedbackText = 'عالی! حالا عدد بعدی را انتخاب کن.';
        render();
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (evalRes.outcome === 'gentle-retry') {
      feedbackText = `یک‌بار دیگر با پرش ${toPersianDigits(Math.abs(level.step))}تایی بشمار و انتخاب کن!`;
    } else {
      usedHint = true;
      showHintJump = true;
      shell.showHint(getStation4Hint(level, blankIdx));
      feedbackText = 'پرش طلایی روی تصویر را ببین و عدد درست را انتخاب کن!';
    }
    render();
  };

  const render = (): void => {
    const level = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    const activeBlank = getActiveBlankIdx(level);
    const absStep = Math.abs(level.step);
    const prevVal = activeBlank !== null ? level.sequence[activeBlank - 1] : undefined;

    const promptHtml =
      level.mode === 'tower'
        ? `هر طبقهٔ برج <strong>${toPersianDigits(absStep)} چینه</strong> دارد. عدد طبقهٔ بعدی برج چند می‌شود؟`
        : level.mode === 'number-line-forward'
          ? `با پرش‌های <strong>${toPersianDigits(absStep)}تا${toPersianDigits(absStep)}تا رو به جلو</strong> روی محور، عدد خالی را پیدا کن!`
          : `با پرش‌های <strong>${toPersianDigits(absStep)}تا${toPersianDigits(absStep)}تا رو به عقب</strong> روی محور، عدد خالی را پیدا کن!`;

    const visualSvg =
      level.mode === 'tower'
        ? renderTowerSvg(level, filledAnswers, activeBlank, showHintJump)
        : renderNumberLineSvg(level, filledAnswers, activeBlank, showHintJump);

    const stepMathHtml =
      prevVal !== undefined
        ? `<p class="tally-readout">گام بعدی: ${renderMathExprHtml(`${prevVal} ${level.step > 0 ? '+' : '-'} ${absStep} = □`)}</p>`
        : '';

    const choices = activeBlank !== null ? (level.choicesByBlank[activeBlank] ?? []) : [];
    const choicesHtml =
      choices.length > 0
        ? `<div class="choice-grid">
            ${choices
              .map(
                (val) =>
                  `<button type="button" class="choice-tile" data-skip-pick="${val}">${toPersianDigits(val)}</button>`,
              )
              .join('')}
          </div>`
        : '';

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${promptHtml}</p></div>
      <div class="visual-stage-card">
        ${visualSvg}
        ${stepMathHtml}
      </div>
      ${choicesHtml}
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-skip-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        handlePick(Number(btn.dataset['skipPick']));
      });
    });

    shell.stage.replaceChildren(wrap);
  };

  initLevel();
  render();

  return () => {
    if (advanceTimer !== null) window.clearTimeout(advanceTimer);
    shell.destroy();
  };
}
