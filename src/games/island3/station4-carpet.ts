/**
 * Island 3, Station 4 — قالی‌چه‌بافی: تقارن چهارقسمتی (5 levels).
 * Persian carpet weaving loom with both vertical and horizontal symmetry lines.
 * Kids paint the 3 remaining quadrants to create full 4-way carpet symmetry.
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI3StationStars,
  evaluateI3Attempt,
  generateI3Station4Levels,
  getI3Station4Hint,
  getIsland3StationMeta,
  validateFourWaySymmetry,
  type I3Station4Level,
} from './logic.js';
import type { Island3StationMountOptions } from './station1-polygons.js';

export function mountI3Station4(options: Island3StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland3StationMeta(4);

  let levels = generateI3Station4Levels(createSessionSeed('island3-s4'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let showGuide = false;
  let advanceTimer: number | null = null;

  let grid: (string | null)[][] = [];
  let activeColorId: string | null = 'p1';
  let feedbackText = '';

  const getLevel = (): I3Station4Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    const level = getLevel();
    grid = level.initialGrid.map((row) => row.slice());
    activeColorId = level.palette[0]?.id ?? 'p1';
    mistakesOnLevel = 0;
    usedHint = false;
    showGuide = false;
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
      showGuide = true;
      render();
      return getI3Station4Hint();
    },
  });

  const restart = (): void => {
    levels = generateI3Station4Levels(createSessionSeed('island3-s4'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const handleCheck = (): void => {
    const check = validateFourWaySymmetry(grid);
    const isCorrect = check.isComplete && check.isSymmetric;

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
      feedbackText = 'چه قالیچهٔ باشکوهی! هر ۴ قسمت کاملاً قرینه بافته شدند!';
      render();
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
          title: 'استاد قالی‌چه‌بافی ایرانی!',
          message: 'همهٔ ۵ قالیچهٔ چهارقسمتی را با تقارن کامل بافتی.',
          onReplay: restart,
          onExit: onBackToHub,
        });
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    showGuide = true;
    if (ev.outcome === 'gentle-retry') {
      feedbackText = 'به گره‌های چشمک‌زن نگاه کن! هر ۴ ربع قالیچه باید قرینهٔ دقیق هم باشند.';
    } else {
      usedHint = true;
      shell.showHint(getI3Station4Hint());
      feedbackText = 'گره‌های چشمک‌زن نشان می‌دهند کدام خانه‌ها را باید اصلاح یا رنگ کنی!';
    }
    render();
  };

  const render = (): void => {
    const level = getLevel();
    const size = level.size;
    const half = size / 2;
    shell.setStep(levelIdx + 1, levels.length);

    const colorMap = new Map(level.palette.map((c) => [c.id, c.hex]));
    const check = validateFourWaySymmetry(grid);
    const warnKeys = new Set<string>();
    if (showGuide) {
      for (const m of check.mismatchedCells) {
        warnKeys.add(`${m.row},${m.col}`);
        warnKeys.add(`${m.mirrorRow},${m.mirrorCol}`);
      }
    }

    const cellsHtml: string[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const isTemplate = r < half && c < half;
        const colorId = grid[r]?.[c] ?? null;
        const hex = colorId ? colorMap.get(colorId) : undefined;
        const isWarn = warnKeys.has(`${r},${c}`);

        cellsHtml.push(`
          <button type="button"
            class="sym-cell carpet-cell ${isTemplate ? 'is-template' : 'is-paintable'} ${isWarn ? 'is-conflict' : ''}"
            style="${hex ? `background:${hex}; border-color:${hex};` : ''}"
            data-cr="${r}" data-cc="${c}"
            ${isTemplate ? 'disabled' : ''}
            aria-label="گره ردیف ${toPersianDigits(r + 1)} ستون ${toPersianDigits(c + 1)}">
          </button>
        `);
      }
    }

    const paletteHtml = level.palette
      .map(
        (p) => `<button type="button" class="color-chip ${activeColorId === p.id ? 'is-selected' : ''}" data-cpal="${p.id}">
          <i style="background:${p.hex}"></i>${p.label}
        </button>`,
      )
      .join('');

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${level.promptText}</p></div>

      <div class="visual-stage-card">
        <div class="carpet-frame" dir="ltr">
          <div class="sym-grid-inner">
            <div class="sym-grid carpet-grid size-${size}" style="grid-template-columns: repeat(${size}, minmax(0, 1fr));">
              ${cellsHtml.join('')}
            </div>
            <div class="sym-axis-overlay is-vertical" aria-hidden="true"></div>
            <div class="sym-axis-overlay is-horizontal" aria-hidden="true"></div>
          </div>
        </div>
        <div class="tally-controls">
          ${paletteHtml}
          <button type="button" class="color-chip is-eraser ${activeColorId === null ? 'is-selected' : ''}" data-cpal="erase">پاک‌کن</button>
        </div>
      </div>

      <div class="preview-submit-row">
        <button type="button" class="btn-primary" data-action="check">بررسی قالیچه</button>
      </div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-cpal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset['cpal'];
        activeColorId = val === 'erase' ? null : (val ?? null);
        sfx.playClick();
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-cr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = Number(btn.dataset['cr']);
        const c = Number(btn.dataset['cc']);
        const row = grid[r];
        if (!row) return;
        row[c] = row[c] === activeColorId ? null : activeColorId;
        showGuide = false;
        feedbackText = '';
        sfx.playBeadMove((r + c) % 5);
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
