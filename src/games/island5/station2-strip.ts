/**
 * Island 5, Station 2 — نوار کاغذی تاشو و دقت اندازه‌گیری (5 levels).
 * Interactive folding toggle revealing 4 or 10 equal subdivisions per big section.
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI5StationStars,
  evaluateI5Attempt,
  generateI5S2Levels,
  getI5S2Hint,
  getIsland5StationMeta,
  type I5S2Level,
} from './logic.js';
import type { Island5StationMountOptions } from './station1-units.js';

export function mountI5Station2(options: Island5StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland5StationMeta(2);

  let levels = generateI5S2Levels(createSessionSeed('island5-s2'));
  let levelIdx = 0;
  let showFolds = true;
  let pickedId: string | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I5S2Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    showFolds = true;
    pickedId = null;
    mistakes = 0;
    usedHint = false;
    feedback = '';
    shell.hideHint();
  };

  const shell = mountGameShell({
    container,
    title: `ایستگاه ۲: ${meta.title}`,
    subtitle: meta.subtitle,
    accentColor: meta.color,
    totalSteps: levels.length,
    sfx,
    onExit: onBackToHub,
    onSoundToggle: (e) => store.setSoundEnabled(e),
    onHintRequest: () => {
      usedHint = true;
      showFolds = true;
      render();
      return getI5S2Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI5S2Levels(createSessionSeed('island5-s2'));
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
        title: 'مهندس دقت اندازه‌گیری!',
        message: 'کشف کردی تا زدن نوار کاغذی به قسمت‌های کوچک‌تر اندازه‌گیری را دقیق‌تر می‌کند!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok = pickedId === l.correctId;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 5, correct: ok, usedHint });
    const ev = evaluateI5Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'عالی! طول روی نوار تاشو را دقیق خواندی!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      showFolds = true;
      shell.showHint(getI5S2Hint(l));
      feedback = 'خط‌های تا را باز کردم تا راحت‌تر بشماری!';
      render();
      return;
    }
    feedback = 'اول بخش‌های بزرگ کامل را بشمار و بعد بخش‌های کوچک اضافه را!';
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const drawStripSvg = (l: I5S2Level): string => {
    const x0 = 20;
    const bigW = 80;
    const totalBig = l.mode === 'why-precise' ? 3 : 4;
    const stripW = totalBig * bigW;
    const ribbonW = (l.bigParts + l.smallParts / l.subdivisions) * bigW;

    const grid: string[] = [];
    for (let b = 0; b < totalBig; b++) {
      const bx = x0 + b * bigW;
      if (showFolds && l.subdivisions > 1) {
        const subW = bigW / l.subdivisions;
        for (let s = 1; s < l.subdivisions; s++) {
          grid.push(`<line x1="${(bx + s * subW).toFixed(1)}" y1="62" x2="${(bx + s * subW).toFixed(1)}" y2="98" stroke="#f59e0b" stroke-width="${s === l.subdivisions / 2 ? 1.8 : 1.1}" stroke-dasharray="${l.subdivisions === 10 ? '' : '3 2'}"/>`);
        }
      }
      grid.push(`<line x1="${bx}" y1="56" x2="${bx}" y2="104" stroke="#92400e" stroke-width="2.6"/>`);
      grid.push(`<text x="${bx + bigW / 2}" y="119" text-anchor="middle" class="i5-ruler-num">${toPersianDigits(b + 1)}</text>`);
    }
    grid.push(`<line x1="${x0 + stripW}" y1="56" x2="${x0 + stripW}" y2="104" stroke="#92400e" stroke-width="2.6"/>`);

    return `<svg viewBox="0 0 ${stripW + 40} 134" class="i5-svg-board" role="img" aria-label="نوار کاغذی تاشو با ${toPersianDigits(l.subdivisions)} قسمت کوچک">
      <rect width="${stripW + 40}" height="134" rx="16" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
      <rect x="${x0}" y="22" width="${ribbonW.toFixed(1)}" height="24" rx="8" fill="#0ea5e9" stroke="#0369a1" stroke-width="2"/>
      <line x1="${x0 + ribbonW}" y1="18" x2="${x0 + ribbonW}" y2="102" stroke="#e11d48" stroke-width="2" stroke-dasharray="4 3"/>
      <rect x="${x0}" y="62" width="${stripW}" height="36" rx="4" fill="#fef3c7" stroke="#92400e" stroke-width="2"/>
      ${grid.join('')}
    </svg>`;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    const foldToggle =
      l.subdivisions > 1
        ? `<div class="i5-controls-row">
            <button type="button" class="i5-toggle-btn ${showFolds ? 'is-active' : ''}" data-fold="1">
              ${showFolds ? `خط‌های تا باز است (${toPersianDigits(l.subdivisions)} قسمت)` : `تا زدن نوار به ${toPersianDigits(l.subdivisions)} قسمت کوچک`}
            </button>
          </div>`
        : '';

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">${drawStripSvg(l)}${foldToggle}</div>
      <div class="word-choice-grid">${l.choices
        .map(
          (c) => `<button type="button" class="word-choice-btn ${pickedId === c.id ? 'is-selected' : ''}" data-pick="${c.id}">${c.label}</button>`,
        )
        .join('')}</div>
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelector('[data-fold]')?.addEventListener('click', () => {
      showFolds = !showFolds;
      sfx.playBeadMove(showFolds ? 4 : 1);
      render();
    });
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
