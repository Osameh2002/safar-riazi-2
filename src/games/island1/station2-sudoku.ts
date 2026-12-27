/**
 * Station 2 — جدول شگفت‌انگیز (Kids' Colorful 3x3 & 4x4 Latin Square, 5 levels).
 * Tapping empty cells + colorful Persian number tiles. Duplicate rows/columns pulse gently
 * so the child self-discovers conflicts with zero stress.
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeStationStars,
  evaluateAttempt,
  generateStation2Levels,
  getIsland1StationMeta,
  getMagicGridHint,
  validateMagicGrid,
  type MagicGridCell,
  type Station2Level,
} from './logic.js';
import type { StationMountOptions } from './station1-tally.js';

const NUM_TILE_COLORS: Record<number, { bg: string; border: string; ink: string }> = {
  1: { bg: '#fee2e2', border: '#ef4444', ink: '#991b1b' },
  2: { bg: '#e0f2fe', border: '#0284c7', ink: '#075985' },
  3: { bg: '#dcfce7', border: '#16a34a', ink: '#166534' },
  4: { bg: '#fef3c7', border: '#d97706', ink: '#92400e' },
};

export function mountStation2(options: StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland1StationMeta(2);

  let levels = generateStation2Levels(createSessionSeed('island1-s2'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let advanceTimer: number | null = null;

  let grid: (number | null)[][] = [];
  let selectedCell: MagicGridCell | null = null;
  let hintCell: MagicGridCell | null = null;
  let statusMessage = '';

  const getLevel = (): Station2Level => levels[levelIdx] ?? levels[0]!;

  const findFirstEmpty = (puzzle: readonly (readonly (number | null)[])[]): MagicGridCell | null => {
    for (let r = 0; r < puzzle.length; r++) {
      const row = puzzle[r];
      if (!row) continue;
      for (let c = 0; c < row.length; c++) {
        if (row[c] === null) return { row: r, col: c };
      }
    }
    return null;
  };

  const initLevel = (): void => {
    const level = getLevel();
    grid = level.puzzle.map((row) => row.slice());
    selectedCell = findFirstEmpty(grid);
    hintCell = null;
    mistakesOnLevel = 0;
    usedHint = false;
    statusMessage = '';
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
    onSoundToggle: (enabled) => store.setSoundEnabled(enabled),
    onHintRequest: () => {
      usedHint = true;
      const hint = getMagicGridHint(getLevel(), grid);
      if (hint) {
        hintCell = hint.cell;
        selectedCell = hint.cell;
        render();
        return hint.message;
      }
      return 'همهٔ خانه‌ها درست پر شده‌اند! دکمهٔ بررسی پاسخ را بزن.';
    },
  });

  const restartSession = (): void => {
    levels = generateStation2Levels(createSessionSeed('island1-s2'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const placeNumber = (val: number | null): void => {
    const level = getLevel();
    if (!selectedCell) {
      selectedCell = findFirstEmpty(grid);
    }
    if (!selectedCell) return;
    const { row, col } = selectedCell;
    // Never overwrite fixed clue cells.
    if (level.puzzle[row]?.[col] !== null) return;

    const targetRow = grid[row];
    if (!targetRow) return;
    targetRow[col] = val;
    statusMessage = '';

    if (val !== null) {
      const check = validateMagicGrid(grid);
      if (!check.isValid) {
        sfx.playGentleHint();
        statusMessage = 'دقت کن! در سطر یا ستون چشمک‌زن، یک عدد تکراری شده است.';
      } else {
        sfx.playBeadMove(val);
        // Move focus smoothly to the next empty cell.
        const nextEmpty = findFirstEmpty(grid);
        if (nextEmpty) selectedCell = nextEmpty;
      }
    } else {
      sfx.playClick();
    }
    render();
  };

  const handleCheck = (): void => {
    const level = getLevel();
    const validation = validateMagicGrid(grid);
    const isCorrect = validation.isComplete && validation.isValid;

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
      statusMessage = 'فوق‌العاده! هیچ عدد تکراری در جدول نیست!';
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
          title: 'استاد جدول شگفت‌انگیز!',
          message: 'همهٔ جدول‌های ۳×۳ و ۴×۴ را بدون تکرار کامل کردی.',
          onReplay: restartSession,
          onExit: onBackToHub,
        });
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (!validation.isComplete) {
      statusMessage = 'هنوز چند خانهٔ خالی مانده است؛ آن‌ها را با عدد مناسب پر کن!';
    } else if (evalRes.outcome === 'gentle-retry') {
      statusMessage = 'به خانه‌های چشمک‌زن نگاه کن؛ در هر سطر و ستون هر عدد فقط یک‌بار می‌آید.';
    } else {
      usedHint = true;
      const hint = getMagicGridHint(level, grid);
      if (hint) {
        hintCell = hint.cell;
        selectedCell = hint.cell;
        shell.showHint(hint.message);
      }
      statusMessage = 'راهنمای بالای صفحه را ببین و خانهٔ طلایی را اصلاح کن!';
    }
    render();
  };

  const render = (): void => {
    const level = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    const validation = validateMagicGrid(grid);
    const conflictSet = new Set(validation.conflicts.map((c) => `${c.row},${c.col}`));
    const dupRowSet = new Set(validation.duplicateRows);
    const dupColSet = new Set(validation.duplicateCols);

    const cellsHtml: string[] = [];
    for (let r = 0; r < level.size; r++) {
      for (let c = 0; c < level.size; c++) {
        const isFixed = level.puzzle[r]?.[c] !== null;
        const val = grid[r]?.[c] ?? null;
        const isSelected = selectedCell?.row === r && selectedCell?.col === c;
        const isHint = hintCell?.row === r && hintCell?.col === c;
        const isConflict = conflictSet.has(`${r},${c}`);
        const inDupLine = dupRowSet.has(r) || dupColSet.has(c);
        const palette = val !== null ? NUM_TILE_COLORS[val] : undefined;
        const styleAttr = palette
          ? `style="background:${palette.bg}; border-color:${palette.border}; color:${palette.ink};"`
          : '';

        cellsHtml.push(`
          <button type="button"
            class="magic-cell ${isFixed ? 'is-fixed' : 'is-editable'} ${isSelected ? 'is-selected' : ''} ${isConflict ? 'is-conflict' : ''} ${inDupLine && !isConflict ? 'is-line-warn' : ''} ${isHint ? 'is-hint-cell' : ''}"
            ${styleAttr}
            data-cell-r="${r}"
            data-cell-c="${c}"
            ${isFixed ? 'disabled' : ''}
            aria-label="ردیف ${toPersianDigits(r + 1)} ستون ${toPersianDigits(c + 1)} ${val !== null ? `عدد ${toPersianDigits(val)}` : 'خالی'}">
            ${val !== null ? toPersianDigits(val) : '؟'}
          </button>
        `);
      }
    }

    const numButtons = Array.from({ length: level.size }, (_, i) => i + 1)
      .map((n) => {
        const pal = NUM_TILE_COLORS[n]!;
        return `<button type="button"
          class="magic-picker-btn"
          style="background:${pal.bg}; border-color:${pal.border}; color:${pal.ink};"
          data-pick-num="${n}"
          aria-label="قرار دادن عدد ${toPersianDigits(n)}">
          ${toPersianDigits(n)}
        </button>`;
      })
      .join('');

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card">
        <p class="station-prompt-text">
          خانه‌های خالی را با عددهای <strong>${toPersianDigits(1)} تا ${toPersianDigits(level.size)}</strong> طوری پر کن که در هیچ سطر و ستونی عدد تکراری نباشد!
        </p>
      </div>

      <div class="magic-grid size-${level.size}" role="grid" aria-label="جدول شگفت‌انگیز ${toPersianDigits(level.size)} در ${toPersianDigits(level.size)}">
        ${cellsHtml.join('')}
      </div>

      <div class="magic-picker-row">
        ${numButtons}
        <button type="button" class="magic-picker-btn is-clear" data-pick-clear="1" aria-label="پاک کردن خانه">پاک</button>
      </div>

      <div class="preview-submit-row">
        <button type="button" class="btn-primary" data-action="check">بررسی جدول</button>
      </div>

      <p class="preview-feedback" role="status" aria-live="polite">${statusMessage}</p>
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-cell-r]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCell = {
          row: Number(btn.dataset['cellR']),
          col: Number(btn.dataset['cellC']),
        };
        sfx.playClick();
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-pick-num]').forEach((btn) => {
      btn.addEventListener('click', () => {
        placeNumber(Number(btn.dataset['pickNum']));
      });
    });

    wrap.querySelector('[data-pick-clear]')?.addEventListener('click', () => {
      placeNumber(null);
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
