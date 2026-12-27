/**
 * Island 3, Station 3 — نقاش آینه‌ای: تقارن دونیمه‌ای (5 levels).
 * Interactive vertical & horizontal mirror pixel grids where kids paint the empty half,
 * with gentle pulse highlighting on mismatched mirror pairs + asymmetry detection.
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI3StationStars,
  evaluateI3Attempt,
  generateI3Station3Levels,
  getI3Station3Hint,
  getIsland3StationMeta,
  MIRROR_COLORS,
  validateHalfSymmetry,
  type I3Station3Level,
} from './logic.js';
import type { Island3StationMountOptions } from './station1-polygons.js';

const COLOR_HEX_MAP = new Map(MIRROR_COLORS.map((c) => [c.id, c.hex]));

function renderSymmetryCandidateSvg(id: string, showAxisHint: boolean): string {
  const axisLine = showAxisHint
    ? `<line x1="40" y1="6" x2="40" y2="58" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="4 3"/>`
    : '';
  switch (id) {
    case 'butterfly':
      return `<svg viewBox="0 0 80 64" width="72" height="58" aria-hidden="true">
        <ellipse cx="26" cy="24" rx="14" ry="11" fill="#ec4899"/><ellipse cx="54" cy="24" rx="14" ry="11" fill="#ec4899"/>
        <ellipse cx="28" cy="40" rx="10" ry="8" fill="#f472b6"/><ellipse cx="52" cy="40" rx="10" ry="8" fill="#f472b6"/>
        <rect x="37" y="14" width="6" height="36" rx="3" fill="#1e293b"/>
        ${axisLine}
      </svg>`;
    case 'heart':
      return `<svg viewBox="0 0 80 64" width="72" height="58" aria-hidden="true">
        <path d="M40 54 C20 40 12 28 16 18 C20 10 32 10 40 20 C48 10 60 10 64 18 C68 28 60 40 40 54 Z" fill="#ef4444"/>
        ${axisLine}
      </svg>`;
    case 'house':
      return `<svg viewBox="0 0 80 64" width="72" height="58" aria-hidden="true">
        <polygon points="40,10 66,30 14,30" fill="#f59e0b"/>
        <rect x="20" y="30" width="40" height="24" rx="3" fill="#0ea5e9"/>
        <rect x="34" y="39" width="12" height="15" rx="2" fill="#ffffff"/>
        ${axisLine}
      </svg>`;
    default:
      // Clearly asymmetric crooked flag
      return `<svg viewBox="0 0 80 64" width="72" height="58" aria-hidden="true">
        <rect x="18" y="10" width="6" height="46" rx="3" fill="#475569"/>
        <polygon points="24,12 66,18 46,32 24,34" fill="#8b5cf6"/>
        <circle cx="54" cy="48" r="8" fill="#10b981"/>
      </svg>`;
  }
}

export function mountI3Station3(options: Island3StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland3StationMeta(3);

  let levels = generateI3Station3Levels(createSessionSeed('island3-s3'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let showMismatchGuide = false;
  let advanceTimer: number | null = null;

  let grid: (string | null)[][] = [];
  let activeColorId: string | null = 'c1';
  let selectedAsymId: string | null = null;
  let feedbackText = '';

  const getLevel = (): I3Station3Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    const level = getLevel();
    grid = (level.initialGrid ?? []).map((row) => row.slice());
    activeColorId = level.palette?.[0]?.id ?? 'c1';
    selectedAsymId = null;
    mistakesOnLevel = 0;
    usedHint = false;
    showMismatchGuide = false;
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
      showMismatchGuide = true;
      render();
      return getI3Station3Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI3Station3Levels(createSessionSeed('island3-s3'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const handleCheck = (): void => {
    const level = getLevel();
    let isCorrect = false;
    if (level.mode === 'mirror-paint' && level.axis) {
      const check = validateHalfSymmetry(grid, level.axis);
      isCorrect = check.isComplete && check.isSymmetric;
    } else if (level.mode === 'asymmetry-detect') {
      const chosen = level.shapes?.find((s) => s.id === selectedAsymId);
      isCorrect = chosen !== undefined && !chosen.symmetric;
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
      feedbackText = 'عالی! نقاشی آینه‌ای تو کاملاً قرینه و دقیق است!';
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
          title: 'نقاش آینه‌ای برتر!',
          message: 'همهٔ ۵ مرحلهٔ تقارن دونیمه‌ای و تشخیص خط تقارن را کامل کردی.',
          onReplay: restart,
          onExit: onBackToHub,
        });
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    showMismatchGuide = true;
    if (ev.outcome === 'gentle-retry') {
      feedbackText =
        level.mode === 'mirror-paint'
          ? 'به خانه‌های چشمک‌زن نگاه کن! فاصله و رنگ قرینه‌ها باید دقیقاً مثل آینه باشد.'
          : 'دوباره فکر کن: کدام شکل را اگر از وسط تا بزنیم دو طرفش روی هم نمی‌افتد؟';
    } else {
      usedHint = true;
      shell.showHint(getI3Station3Hint(level));
      feedbackText = 'خانه‌های چشمک‌زن و راهنمای بالا کمکت می‌کنند قرینه را کامل کنی!';
    }
    render();
  };

  const render = (): void => {
    const level = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    let bodyHtml = '';
    if (level.mode === 'mirror-paint' && level.axis && level.rows && level.cols) {
      const rows = level.rows;
      const cols = level.cols;
      const axis = level.axis;
      const valRes = validateHalfSymmetry(grid, axis);
      const mismatchKeys = new Set<string>();
      if (showMismatchGuide) {
        for (const m of valRes.mismatchedCells) {
          mismatchKeys.add(`${m.row},${m.col}`);
          mismatchKeys.add(`${m.mirrorRow},${m.mirrorCol}`);
        }
      }

      const cellsHtml: string[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const isTemplate =
            axis === 'vertical' ? c < cols / 2 : r < rows / 2;
          const colorId = grid[r]?.[c] ?? null;
          const hex = colorId ? COLOR_HEX_MAP.get(colorId) : undefined;
          const isWarn = mismatchKeys.has(`${r},${c}`);

          cellsHtml.push(`
            <button type="button"
              class="sym-cell ${isTemplate ? 'is-template' : 'is-paintable'} ${isWarn ? 'is-conflict' : ''}"
              style="${hex ? `background:${hex}; border-color:${hex};` : ''}"
              data-sr="${r}" data-sc="${c}"
              ${isTemplate ? 'disabled' : ''}
              aria-label="ردیف ${toPersianDigits(r + 1)} ستون ${toPersianDigits(c + 1)}">
            </button>
          `);
        }
      }

      const paletteHtml = (level.palette ?? [])
        .map(
          (p) => `<button type="button" class="color-chip ${activeColorId === p.id ? 'is-selected' : ''}" data-pal="${p.id}">
            <i style="background:${p.hex}"></i>${p.label}
          </button>`,
        )
        .join('');

      bodyHtml = `
        <div class="visual-stage-card">
          <div class="sym-grid-wrap" dir="ltr">
            <div class="sym-grid-inner">
              <div class="sym-grid" style="grid-template-columns: repeat(${cols}, minmax(0, 1fr));">
                ${cellsHtml.join('')}
              </div>
              <div class="sym-axis-overlay is-${axis}" aria-hidden="true"></div>
            </div>
          </div>
          <div class="tally-controls">
            ${paletteHtml}
            <button type="button" class="color-chip is-eraser ${activeColorId === null ? 'is-selected' : ''}" data-pal="erase">پاک‌کن</button>
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="shape-card-grid">
          ${(level.shapes ?? [])
            .map(
              (s) => `<button type="button" class="shape-pick-card ${selectedAsymId === s.id ? 'is-selected' : ''}" data-asym="${s.id}">
                ${renderSymmetryCandidateSvg(s.id, showMismatchGuide && s.symmetric)}
                <strong>${s.label}</strong>
              </button>`,
            )
            .join('')}
        </div>
      `;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${level.promptText}</p></div>
      ${bodyHtml}
      <div class="preview-submit-row">
        <button type="button" class="btn-primary" data-action="check">بررسی تقارن</button>
      </div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-pal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset['pal'];
        activeColorId = val === 'erase' ? null : (val ?? null);
        sfx.playClick();
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-sr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = Number(btn.dataset['sr']);
        const c = Number(btn.dataset['sc']);
        const row = grid[r];
        if (!row) return;
        row[c] = row[c] === activeColorId ? null : activeColorId;
        showMismatchGuide = false;
        feedbackText = '';
        sfx.playBeadMove((r + c) % 5);
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-asym]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedAsymId = btn.dataset['asym'] ?? null;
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
