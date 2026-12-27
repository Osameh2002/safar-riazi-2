/**
 * Island 3, Station 5 — کارآگاه الگویابی و ساعت سطح ۳: نیم و ربع (5 levels).
 * 3 visual pattern challenges (triangular dot stacks + growing-step numeric arcs)
 * + 2 Clock Level 3 challenges (:15 quarter, :30 half, :45 quarter-to & analog-to-digital).
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import {
  formatClockQuarterPhrase,
  formatDigitalTimePersian,
  isClockEqual,
  mountClockWidget,
  type ClockWidgetController,
} from '../../engine/clock-widget.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI3StationStars,
  evaluateI3Attempt,
  generateI3Station5Levels,
  getI3Station5Hint,
  getIsland3StationMeta,
  type I3Station5Level,
} from './logic.js';
import type { Island3StationMountOptions } from './station1-polygons.js';

function renderTriangularDotsSvg(seq: readonly number[], showSteps: boolean): string {
  const shown = seq.slice(0, -1); // all terms before the missing last one
  const colW = 88;
  const totalW = (shown.length + 1) * colW + 24;
  const groups: string[] = [];

  shown.forEach((total, stageIdx) => {
    const cx = 12 + stageIdx * colW + colW / 2;
    const rows = stageIdx + 1;
    const dots: string[] = [];
    for (let r = 0; r < rows; r++) {
      const countInRow = r + 1;
      const y = 26 + r * 17;
      const rowW = (countInRow - 1) * 16;
      for (let d = 0; d < countInRow; d++) {
        const x = cx - rowW / 2 + d * 16;
        dots.push(`<circle cx="${x.toFixed(1)}" cy="${y}" r="6" fill="#7c3aed" stroke="#ffffff" stroke-width="1.5"/>`);
      }
    }
    groups.push(`
      <g>
        ${dots.join('')}
        <text x="${cx}" y="114" text-anchor="middle" class="axis-num-label" fill="#17324d">${toPersianDigits(total)}</text>
      </g>
    `);
  });

  const qx = 12 + shown.length * colW + colW / 2;
  const stepNote = showSteps
    ? `<text x="${qx}" y="38" text-anchor="middle" class="axis-step-label" fill="#b45309">+${toPersianDigits(seq.length)}</text>`
    : '';
  groups.push(`
    <g>
      <rect x="${qx - 26}" y="48" width="52" height="44" rx="14" fill="#fef3c7" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="5 3"/>
      <text x="${qx}" y="76" text-anchor="middle" class="axis-num-label" fill="#92400e">؟</text>
      ${stepNote}
    </g>
  `);

  return `<svg viewBox="0 0 ${totalW} 130" class="number-line-svg" role="img" aria-label="الگوی مثلث دایره‌ها">
    <rect x="2" y="2" width="${totalW - 4}" height="126" rx="20" fill="#faf5ff" stroke="#ddd6fe" stroke-width="2.5"/>
    ${groups.join('')}
  </svg>`;
}

function renderGrowingArcsSvg(
  seq: readonly number[],
  steps: readonly number[],
  showLastStep: boolean,
): string {
  const xs = seq.map((_, i) => 46 + i * 88);
  const y = 86;
  const arcs = steps.map((st, i) => {
    const x1 = xs[i]!;
    const x2 = xs[i + 1]!;
    const mx = (x1 + x2) / 2;
    const isLast = i === steps.length - 1;
    const label = !isLast || showLastStep ? `+${toPersianDigits(st)}` : '+؟';
    return `<path d="M ${x1} ${y - 20} Q ${mx} ${y - 60} ${x2} ${y - 20}" fill="none"
        stroke="${isLast ? '#f59e0b' : '#7c3aed'}" stroke-width="3" stroke-linecap="round"/>
      <text x="${mx}" y="${y - 46}" text-anchor="middle" class="axis-step-label"
        fill="${isLast ? '#b45309' : '#6d28d9'}">${label}</text>`;
  });

  const nodes = seq.map((val, i) => {
    const isMissing = i === seq.length - 1;
    const x = xs[i]!;
    return `<g>
      <circle cx="${x}" cy="${y}" r="22"
        fill="${isMissing ? '#fef3c7' : '#ffffff'}"
        stroke="${isMissing ? '#f59e0b' : '#7c3aed'}" stroke-width="3"/>
      <text x="${x}" y="${y + 6}" text-anchor="middle" class="axis-num-label"
        fill="${isMissing ? '#92400e' : '#17324d'}">${isMissing ? '؟' : toPersianDigits(val)}</text>
    </g>`;
  });

  return `<svg viewBox="0 0 444 126" class="number-line-svg" role="img" aria-label="الگوی عددی">
    <rect x="2" y="2" width="440" height="122" rx="20" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2.5"/>
    ${arcs.join('')}
    ${nodes.join('')}
  </svg>`;
}

export function mountI3Station5(options: Island3StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland3StationMeta(5);

  let levels = generateI3Station5Levels(createSessionSeed('island3-s5'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let showGuide = false;
  let advanceTimer: number | null = null;
  let activeClock: ClockWidgetController | null = null;

  let selectedNum: number | null = null;
  let selectedClockKey: string | null = null;
  let feedbackText = '';

  const getLevel = (): I3Station5Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    activeClock?.destroy();
    activeClock = null;
    selectedNum = null;
    selectedClockKey = null;
    mistakesOnLevel = 0;
    usedHint = false;
    showGuide = false;
    feedbackText = '';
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
    onSoundToggle: (enabled) => store.setSoundEnabled(enabled),
    onHintRequest: () => {
      usedHint = true;
      showGuide = true;
      const lvl = getLevel();
      if (lvl.mode === 'clock-quarter-read' || lvl.mode === 'clock-quarter-set') {
        activeClock?.setMinuteBadgesVisible(true);
        if (lvl.targetHour !== undefined && lvl.targetMinute !== undefined) {
          activeClock?.highlightTarget(lvl.targetHour, lvl.targetMinute);
        }
      } else {
        render();
      }
      return getI3Station5Hint(lvl);
    },
  });

  const restart = (): void => {
    levels = generateI3Station5Levels(createSessionSeed('island3-s5'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const handleCheck = (): void => {
    const level = getLevel();
    let isCorrect = false;
    if (level.mode === 'pattern-triangular' || level.mode === 'pattern-growing') {
      isCorrect = selectedNum === level.expectedAnswer;
    } else if (level.mode === 'clock-quarter-read') {
      isCorrect = selectedClockKey === `${level.targetHour}:${level.targetMinute}`;
    } else if (level.mode === 'clock-quarter-set') {
      const cur = activeClock?.getTime() ?? { hour: 12, minute: 0 };
      isCorrect = isClockEqual(cur, {
        hour: level.targetHour ?? 3,
        minute: level.targetMinute ?? 30,
      });
    }

    store.recordAttempt({
      skillId: meta.skillId,
      label: meta.skillLabel,
      islandId: 3,
      correct: isCorrect,
      usedHint,
    });

    const ev = evaluateI3Attempt(mistakesOnLevel, isCorrect);
    mistakesOnLevel = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      sfx.playSuccess();
      shell.hideHint();
      feedbackText = 'آفرین کارآگاه! الگو و ساعت را عالی تشخیص دادی!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedbackText;
      if (levelIdx + 1 < levels.length) {
        advanceTimer = window.setTimeout(() => {
          levelIdx++;
          initLevel();
          render();
        }, 650);
      } else {
        const stars = computeI3StationStars(levels.length, totalMistakes);
        onStationComplete(stars);
        shell.showCelebration({
          stars,
          title: 'کارآگاه الگویابی و زمان!',
          message: 'الگوهای مثلثی، عددی و ساعت‌های ربع و نیم را کامل یاد گرفتی.',
          onReplay: restart,
          onExit: onBackToHub,
        });
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'gentle-retry') {
      feedbackText =
        level.mode.startsWith('clock')
          ? 'به عقربهٔ دقیقه روی ۳ (ربع)، ۶ (نیم) و ۹ (یک ربع مانده) دقت کن!'
          : 'دوباره ببین از هر عدد به عدد بعدی چقدر اضافه شده است!';
    } else {
      usedHint = true;
      showGuide = true;
      shell.showHint(getI3Station5Hint(level));
      if (level.mode.startsWith('clock')) {
        activeClock?.setMinuteBadgesVisible(true);
        if (level.targetHour !== undefined && level.targetMinute !== undefined) {
          activeClock?.highlightTarget(level.targetHour, level.targetMinute);
        }
      } else {
        render();
      }
      feedbackText = 'راهنمای بالای صفحه و نشانگرها کمکت می‌کنند!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedbackText;
  };

  const render = (): void => {
    const level = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    activeClock?.destroy();
    activeClock = null;

    let bodyHtml = '';
    if (level.mode === 'pattern-triangular' && level.sequence) {
      bodyHtml = `
        <div class="visual-stage-card">
          ${renderTriangularDotsSvg(level.sequence, showGuide)}
        </div>
        <div class="choice-grid">
          ${(level.choices ?? [])
            .map(
              (v) => `<button type="button" class="choice-tile ${selectedNum === v ? 'is-selected' : ''}" data-pnum="${v}">
                ${toPersianDigits(v)}
              </button>`,
            )
            .join('')}
        </div>
      `;
    } else if (level.mode === 'pattern-growing' && level.sequence && level.stepLabels) {
      bodyHtml = `
        <div class="visual-stage-card">
          ${renderGrowingArcsSvg(level.sequence, level.stepLabels, showGuide)}
        </div>
        <div class="choice-grid">
          ${(level.choices ?? [])
            .map(
              (v) => `<button type="button" class="choice-tile ${selectedNum === v ? 'is-selected' : ''}" data-pnum="${v}">
                ${toPersianDigits(v)}
              </button>`,
            )
            .join('')}
        </div>
      `;
    } else {
      const choicesHtml =
        level.mode === 'clock-quarter-read' && level.clockChoices
          ? `<div class="choice-grid i2-two-col">
              ${level.clockChoices
                .map((c) => {
                  const key = `${c.hour}:${c.minute}`;
                  return `<button type="button" class="choice-tile ${selectedClockKey === key ? 'is-selected' : ''}" data-qclk="${key}">
                    ${formatClockQuarterPhrase(c.hour, c.minute)}
                    <small class="clk-choice-sub">${renderMathExprHtml(formatDigitalTimePersian(c.hour, c.minute))}</small>
                  </button>`;
                })
                .join('')}
            </div>`
          : '';
      bodyHtml = `
        <div class="clock-host"></div>
        ${choicesHtml}
      `;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${level.promptText}</p></div>
      ${bodyHtml}
      <div class="preview-submit-row">
        <button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button>
      </div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    shell.stage.replaceChildren(wrap);

    if (level.mode === 'clock-quarter-read' || level.mode === 'clock-quarter-set') {
      const host = wrap.querySelector<HTMLElement>('.clock-host');
      if (host) {
        activeClock = mountClockWidget({
          container: host,
          mode: level.mode === 'clock-quarter-set' ? 'set' : 'read',
          precision: 'quarter-hour',
          showMinuteBadges: level.mode === 'clock-quarter-set',
          initialHour:
            level.mode === 'clock-quarter-read'
              ? (level.targetHour ?? 8)
              : (level.initialHour ?? 12),
          initialMinute:
            level.mode === 'clock-quarter-read'
              ? (level.targetMinute ?? 15)
              : (level.initialMinute ?? 0),
          sfx,
        });
      }
    }

    wrap.querySelectorAll<HTMLButtonElement>('[data-pnum]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedNum = Number(btn.dataset['pnum']);
        sfx.playClick();
        feedbackText = '';
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-qclk]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedClockKey = btn.dataset['qclk'] ?? null;
        sfx.playClick();
        feedbackText = '';
        render();
      });
    });

    wrap.querySelector('[data-action="check"]')?.addEventListener('click', handleCheck);
  };

  initLevel();
  render();

  return () => {
    if (advanceTimer !== null) window.clearTimeout(advanceTimer);
    activeClock?.destroy();
    shell.destroy();
  };
}
