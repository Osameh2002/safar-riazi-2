/**
 * Station 5 — کارآگاه رسم شکل و ساعت (Visual Problem-Solving + Shared Clock Engine, 5 levels).
 * 3 tactile visual story problems (draw bundles, hop on number line, fill boxes with beads)
 * + 2 whole-hour analog clock challenges powered by `src/engine/clock-widget.ts`.
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import {
  formatClockLabel,
  isClockEqual,
  mountClockWidget,
  type ClockWidgetController,
} from '../../engine/clock-widget.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeStationStars,
  evaluateAttempt,
  generateStation5Levels,
  getIsland1StationMeta,
  getStation5Hint,
  type Station5Level,
} from './logic.js';
import type { StationMountOptions } from './station1-tally.js';

function renderStoryHopsSvg(start: number, step: number, maxHops: number, currentHops: number): string {
  const stops = Array.from({ length: maxHops + 1 }, (_, i) => start + i * step);
  const xs = stops.map((_, i) => 56 + i * 108);
  const yAxis = 88;

  const arcs: string[] = [];
  for (let i = 0; i < currentHops; i++) {
    const x1 = xs[i]!;
    const x2 = xs[i + 1]!;
    const mx = (x1 + x2) / 2;
    arcs.push(`
      <path d="M ${x1} ${yAxis - 16} Q ${mx} ${yAxis - 62} ${x2} ${yAxis - 16}"
        fill="none" stroke="#8b5cf6" stroke-width="3.5" stroke-linecap="round"/>
      <text x="${mx}" y="${yAxis - 48}" text-anchor="middle" class="axis-step-label" fill="#6d28d9">+${toPersianDigits(step)}</text>
    `);
  }

  const bunnyX = xs[currentHops] ?? xs[0]!;
  const circles = stops
    .map((val, i) => {
      const x = xs[i]!;
      const reached = i <= currentHops;
      return `<g>
        <circle cx="${x}" cy="${yAxis}" r="21"
          fill="${reached ? '#ffffff' : '#f1f5f9'}"
          stroke="${i === currentHops ? '#8b5cf6' : reached ? '#10b981' : '#cbd5e1'}"
          stroke-width="${i === currentHops ? 4 : 2.5}"/>
        <text x="${x}" y="${yAxis + 6}" text-anchor="middle" class="axis-num-label"
          fill="${reached ? '#17324d' : '#94a3b8'}">${reached ? toPersianDigits(val) : '؟'}</text>
      </g>`;
    })
    .join('');

  return `<svg viewBox="0 0 436 124" class="number-line-svg" role="img" aria-label="محور پرش خرگوش">
    <rect x="2" y="2" width="432" height="120" rx="20" fill="#faf5ff" stroke="#ddd6fe" stroke-width="2.5"/>
    <line x1="28" y1="${yAxis}" x2="408" y2="${yAxis}" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
    ${arcs.join('')}
    ${circles}
    <circle cx="${bunnyX}" cy="${yAxis - 29}" r="8" fill="#f97316" stroke="#ffffff" stroke-width="2"/>
  </svg>`;
}

export function mountStation5(options: StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland1StationMeta(5);

  let levels = generateStation5Levels(createSessionSeed('island1-s5'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let advanceTimer: number | null = null;
  let activeClock: ClockWidgetController | null = null;

  // Interactive manipulative state per level
  let drawnBundles = 0;
  let drawnSingles = 0;
  let currentHops = 0;
  let filledBoxes = new Set<number>();
  let selectedChoice: number | null = null;
  let feedbackText = '';

  const getLevel = (): Station5Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    activeClock?.destroy();
    activeClock = null;
    drawnBundles = 0;
    drawnSingles = 0;
    currentHops = 0;
    filledBoxes = new Set<number>();
    selectedChoice = null;
    mistakesOnLevel = 0;
    usedHint = false;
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
      const level = getLevel();
      if (level.mode === 'clock-set' && level.targetHour !== undefined) {
        activeClock?.highlightTarget(level.targetHour);
      }
      return getStation5Hint(level);
    },
  });

  const restartSession = (): void => {
    levels = generateStation5Levels(createSessionSeed('island1-s5'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const handleCheck = (): void => {
    const level = getLevel();
    let isCorrect = false;

    if (level.mode === 'clock-set') {
      const current = activeClock?.getTime() ?? { hour: 12, minute: 0 };
      isCorrect = isClockEqual(current, { hour: level.targetHour ?? 12, minute: 0 });
    } else {
      isCorrect = selectedChoice === level.expectedAnswer;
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
      sfx.playSuccess();
      shell.hideHint();
      feedbackText = 'آفرین کارآگاه! دقیق و هوشمندانه حلش کردی!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedbackText;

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
          title: 'کارآگاه برتر جزیرهٔ ۱!',
          message: 'همهٔ مسئله‌های رسم شکل و چالش‌های ساعت را عالی حل کردی!',
          onReplay: restartSession,
          onExit: onBackToHub,
        });
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (evalRes.outcome === 'gentle-retry') {
      feedbackText =
        level.mode === 'clock-set'
          ? 'به عقربهٔ کوچک (قرمز) نگاه کن و دوباره امتحان کن!'
          : 'از ابزار رسم شکل بالا کمک بگیر و دوباره بشمار!';
    } else {
      usedHint = true;
      shell.showHint(getStation5Hint(level));
      if (level.mode === 'clock-set' && level.targetHour !== undefined) {
        activeClock?.highlightTarget(level.targetHour);
      }
      feedbackText = 'راهنمای بالای صفحه را ببین و پاسخ درست را بزن!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedbackText;
  };

  const render = (): void => {
    const level = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    activeClock?.destroy();
    activeClock = null;

    let workspaceHtml = '';
    if (level.mode === 'story-bundles') {
      const drawnTotal = drawnBundles * 5 + drawnSingles;
      const bundlePills = Array.from({ length: drawnBundles })
        .map(
          () =>
            `<div class="detective-bundle" aria-label="دسته پنج‌تایی">
              <span>●</span><span>●</span><span>●</span><span>●</span><span>●</span>
            </div>`,
        )
        .join('');
      const singlePills = Array.from({ length: drawnSingles })
        .map(() => `<span class="detective-single" aria-label="مهره تکی">●</span>`)
        .join('');

      workspaceHtml = `
        <div class="detective-board">
          <div class="detective-canvas-area">
            ${bundlePills}${singlePills}
            ${drawnTotal === 0 ? '<span class="detective-placeholder">دکمه‌های زیر را بزن تا گل‌ها را رسم کنی!</span>' : ''}
          </div>
          <p class="tally-readout">
            شکل رسم‌شده: ${renderMathExprHtml(`${drawnBundles * 5} + ${drawnSingles} = ${drawnTotal}`)}
          </p>
          <div class="tally-controls">
            <button type="button" class="tactile-pill-btn is-five" data-draw="bundle">+ دستهٔ ۵تایی</button>
            <button type="button" class="tactile-pill-btn is-one" data-draw="single">+ ۱ مهره</button>
            <button type="button" class="tactile-pill-btn is-minus" data-draw="clear">پاک کن</button>
          </div>
        </div>
      `;
    } else if (level.mode === 'story-hops') {
      const start = level.hopStart ?? 4;
      const step = level.hopStep ?? 4;
      const maxHops = level.hopCount ?? 3;
      workspaceHtml = `
        <div class="detective-board">
          ${renderStoryHopsSvg(start, step, maxHops, currentHops)}
          <div class="tally-controls">
            <button type="button" class="tactile-pill-btn is-five" data-hop="forward">
              پرش خرگوش (+${toPersianDigits(step)})
            </button>
            <button type="button" class="tactile-pill-btn is-minus" data-hop="reset">از اول</button>
          </div>
        </div>
      `;
    } else if (level.mode === 'story-boxes') {
      const boxCount = level.boxCount ?? 3;
      const perBox = level.itemsPerBox ?? 3;
      const boxesHtml = Array.from({ length: boxCount }, (_, i) => {
        const filled = filledBoxes.has(i);
        const beads = filled
          ? Array.from({ length: perBox })
              .map(() => '<span class="box-bead">●</span>')
              .join('')
          : '<span class="box-tap-hint">بزن!</span>';
        return `<button type="button" class="detective-box ${filled ? 'is-filled' : ''}" data-box="${i}">
          <span class="box-label">جعبه ${toPersianDigits(i + 1)}</span>
          <div class="box-beads">${beads}</div>
        </button>`;
      }).join('');
      const totalDrawn = filledBoxes.size * perBox;
      workspaceHtml = `
        <div class="detective-board">
          <div class="detective-boxes-grid">${boxesHtml}</div>
          <p class="tally-readout">
            مهره‌های داخل جعبه‌ها: ${renderMathExprHtml(`${filledBoxes.size} * ${perBox} = ${totalDrawn}`)}
          </p>
        </div>
      `;
    } else {
      workspaceHtml = `<div class="clock-host"></div>`;
    }

    const choicesHtml =
      level.mode !== 'clock-set' && level.choices
        ? `<div class="choice-grid">
            ${level.choices
              .map((val) => {
                const label =
                  level.mode === 'clock-read' ? formatClockLabel(val, 0) : toPersianDigits(val);
                return `<button type="button"
                  class="choice-tile ${selectedChoice === val ? 'is-selected' : ''}"
                  data-s5-choice="${val}">
                  ${label}
                </button>`;
              })
              .join('')}
          </div>`
        : '';

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${level.storyText}</p></div>
      ${workspaceHtml}
      ${choicesHtml}
      <div class="preview-submit-row">
        <button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button>
      </div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    shell.stage.replaceChildren(wrap);

    if (level.mode === 'clock-read' || level.mode === 'clock-set') {
      const clockHost = wrap.querySelector<HTMLElement>('.clock-host');
      if (clockHost) {
        activeClock = mountClockWidget({
          container: clockHost,
          mode: level.mode === 'clock-set' ? 'set' : 'read',
          initialHour:
            level.mode === 'clock-read' ? (level.targetHour ?? 4) : (level.initialClockHour ?? 12),
          initialMinute: 0,
          sfx,
        });
      }
    }

    wrap.querySelectorAll<HTMLButtonElement>('[data-draw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset['draw'];
        if (kind === 'bundle' && drawnBundles < 5) {
          drawnBundles++;
          sfx.playBeadMove(drawnBundles + 2);
        } else if (kind === 'single' && drawnSingles < 9) {
          drawnSingles++;
          sfx.playBeadMove(drawnSingles);
        } else if (kind === 'clear') {
          drawnBundles = 0;
          drawnSingles = 0;
          sfx.playClick();
        }
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-hop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset['hop'];
        const maxHops = level.hopCount ?? 3;
        if (act === 'forward' && currentHops < maxHops) {
          currentHops++;
          sfx.playBeadMove(currentHops + 1);
        } else if (act === 'reset') {
          currentHops = 0;
          sfx.playClick();
        }
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-box]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset['box']);
        if (!filledBoxes.has(idx)) {
          filledBoxes.add(idx);
          sfx.playBeadMove(filledBoxes.size + 1);
        } else {
          filledBoxes.delete(idx);
          sfx.playClick();
        }
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-s5-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedChoice = Number(btn.dataset['s5Choice']);
        sfx.playClick();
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
