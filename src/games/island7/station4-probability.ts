/**
 * Island 7, Station 4 — چرخنده و کیسهٔ احتمال (6 levels).
 * Interactive spinning pointer & marble draw-with-replacement with live tally chips.
 */

import { toPersianDigits } from '../../core/persian.js';
import { createRng, createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI7StationStars,
  evaluateI7Attempt,
  generateI7S4Levels,
  getI7S4Hint,
  getIsland7StationMeta,
  PROB_COLOR_META,
  type I7S4Level,
  type ProbColor,
} from './logic.js';
import type { Island7StationMountOptions } from './station1-equal.js';

function expandSlices(items: I7S4Level['items']): ProbColor[] {
  const arr: ProbColor[] = [];
  for (const item of items) {
    for (let i = 0; i < item.count; i++) arr.push(item.color);
  }
  return arr;
}

function drawSpinnerSvg(slices: readonly ProbColor[], pointerDeg: number): string {
  const n = slices.length;
  const cx = 100;
  const cy = 100;
  const r = 82;
  const wedges = slices.map((col, i) => {
    const a0 = ((i * 360) / n - 90) * (Math.PI / 180);
    const a1 = (((i + 1) * 360) / n - 90) * (Math.PI / 180);
    const x0 = (cx + r * Math.cos(a0)).toFixed(1);
    const y0 = (cy + r * Math.sin(a0)).toFixed(1);
    const x1 = (cx + r * Math.cos(a1)).toFixed(1);
    const y1 = (cy + r * Math.sin(a1)).toFixed(1);
    return `<path d="M${cx},${cy} L${x0},${y0} A${r},${r} 0 0,1 ${x1},${y1} Z" fill="${PROB_COLOR_META[col].hex}" stroke="#ffffff" stroke-width="2.5"/>`;
  });
  return `<svg viewBox="0 0 200 200" style="width:190px;max-width:64vw;height:auto;display:block;">
    <circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="#ffffff" stroke="#334155" stroke-width="3"/>
    ${wedges.join('')}
    <g class="i7-spinner-pointer" style="transform:rotate(${pointerDeg}deg)">
      <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - 62}" stroke="#1e293b" stroke-width="6" stroke-linecap="round"/>
      <polygon points="${cx},${cy - 72} ${cx - 8},${cy - 54} ${cx + 8},${cy - 54}" fill="#fbbf24" stroke="#1e293b" stroke-width="2"/>
    </g>
    <circle cx="${cx}" cy="${cy}" r="10" fill="#1e293b" stroke="#ffffff" stroke-width="2.5"/>
  </svg>`;
}

export function mountI7Station4(options: Island7StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland7StationMeta(4);

  let levels = generateI7S4Levels(createSessionSeed('island7-s4'));
  let trialRng = createRng(createSessionSeed('island7-s4-trials'));
  let levelIdx = 0;
  let pickedId: string | null = null;
  let spinDeg = 0;
  let lastOutcome: ProbColor | null = null;
  let tally: Partial<Record<ProbColor, number>> = {};
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I7S4Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    pickedId = null;
    lastOutcome = null;
    tally = {};
    mistakes = 0;
    usedHint = false;
    feedback = '';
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
    onSoundToggle: (e) => store.setSoundEnabled(e),
    onHintRequest: () => {
      usedHint = true;
      return getI7S4Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI7S4Levels(createSessionSeed('island7-s4'));
    trialRng = createRng(createSessionSeed('island7-s4-trials'));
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
      const stars = computeI7StationStars(levels.length, totalMistakes);
      onStationComplete(stars);
      shell.showCelebration({
        stars,
        title: 'استاد بازی شانس و احتمال!',
        message: 'همهٔ چالش‌های چرخنده، کیسه و حتمی/ممکن/غیرممکن را عالی حل کردی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleTrial = (): void => {
    const l = getLevel();
    const pool = expandSlices(l.items);
    const idx = trialRng.nextInt(0, pool.length - 1);
    const chosen = pool[idx] ?? pool[0]!;
    lastOutcome = chosen;
    tally[chosen] = (tally[chosen] ?? 0) + 1;
    if (l.tool === 'spinner') {
      const sliceDeg = 360 / pool.length;
      spinDeg += 720 + idx * sliceDeg + sliceDeg / 2 - (spinDeg % 360);
    }
    sfx.playBeadMove(idx + 1);
    render();
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok = pickedId === l.correctId;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 7, correct: ok, usedHint });
    const ev = evaluateI7Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'آفرین! پیش‌بینی احتمالی‌ات کاملاً درست بود!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI7S4Hint(l));
      feedback = 'به راهنمای بالای صفحه نگاه کن!';
    } else {
      feedback = 'تعداد رنگ‌های داخل چرخنده یا کیسه را دقیق بشمار!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    const pool = expandSlices(l.items);

    const visual =
      l.tool === 'spinner'
        ? `<div class="i7-spinner-wrap">
            ${drawSpinnerSvg(pool, spinDeg)}
            <button type="button" class="i5-unit-btn" data-trial="1">بچرخان!</button>
          </div>`
        : `<div class="i7-spinner-wrap">
            <div class="i7-bag-box" aria-label="کیسهٔ مهره‌های رنگی">
              ${pool.map((c) => `<span class="i7-marble" style="background:${PROB_COLOR_META[c].hex}" title="${PROB_COLOR_META[c].label}"></span>`).join('')}
            </div>
            <button type="button" class="i5-unit-btn is-blue" data-trial="1">کشیدن مهره (با برگرداندن)</button>
          </div>`;

    const tallyEntries = Object.entries(tally) as Array<[ProbColor, number]>;
    const tallyHtml =
      lastOutcome || tallyEntries.length > 0
        ? `<div class="i7-tally-row">
            ${lastOutcome ? `<span class="i5-readout-pill">آخرین نتیجه: ${PROB_COLOR_META[lastOutcome].label}</span>` : ''}
            ${tallyEntries.map(([c, n]) => `<span class="method-badge" style="background:${PROB_COLOR_META[c].hex};color:#fff;">${PROB_COLOR_META[c].label}: ${toPersianDigits(n)}</span>`).join('')}
          </div>`
        : '';

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">${visual}${tallyHtml}</div>
      <div class="i5-choice-grid-2">${l.choices
        .map(
          (c) => `<button type="button" class="word-choice-btn ${pickedId === c.id ? 'is-selected' : ''}" data-pick="${c.id}">${c.label}</button>`,
        )
        .join('')}</div>
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelector('[data-trial]')?.addEventListener('click', handleTrial);
    wrap.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedId = b.dataset['pick'] ?? null;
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
    shell.destroy();
  };
}
