/**
 * Station 1 — باغ شمارش و چوب‌خط (Counting & 5-Bundle Tally Marks, 5 levels).
 * Tactile SVG objects (balls, flowers, butterflies) that kids tap to mark without double-counting,
 * paired with an interactive SVG 5-bundle tally mark board.
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeStationStars,
  decomposeTally,
  evaluateAttempt,
  generateStation1Levels,
  getIsland1StationMeta,
  getStation1Hint,
  type GardenObjectKind,
  type Station1Level,
} from './logic.js';

export interface StationMountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onBackToHub: () => void;
  readonly onStationComplete: (stars: 1 | 2 | 3) => void;
}

function renderObjectGlyph(kind: GardenObjectKind, color: string): string {
  switch (kind) {
    case 'ball':
      return `<circle cx="0" cy="0" r="17" fill="${color}" stroke="#ffffff" stroke-width="2.5"/>
        <path d="M-11 -7 Q0 -14 11 -7" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="3" stroke-linecap="round"/>
        <circle cx="-5" cy="-5" r="3.2" fill="rgba(255,255,255,0.75)"/>`;
    case 'flower':
      return `<g>
        <circle cx="0" cy="-11" r="7.5" fill="${color}"/>
        <circle cx="11" cy="-3" r="7.5" fill="${color}"/>
        <circle cx="7" cy="10" r="7.5" fill="${color}"/>
        <circle cx="-7" cy="10" r="7.5" fill="${color}"/>
        <circle cx="-11" cy="-3" r="7.5" fill="${color}"/>
        <circle cx="0" cy="0" r="7" fill="#fde047" stroke="#ca8a04" stroke-width="1.5"/>
      </g>`;
    case 'butterfly':
      return `<g>
        <ellipse cx="-9" cy="-4" rx="10" ry="8" fill="${color}"/>
        <ellipse cx="9" cy="-4" rx="10" ry="8" fill="${color}"/>
        <ellipse cx="-7" cy="7" rx="7" ry="6" fill="${color}" opacity="0.82"/>
        <ellipse cx="7" cy="7" rx="7" ry="6" fill="${color}" opacity="0.82"/>
        <rect x="-2.5" y="-11" width="5" height="22" rx="2.5" fill="#1e293b"/>
      </g>`;
  }
}

function renderTallyBoardSvg(count: number, showSkipBadges: boolean): string {
  const { bundlesOfFive, remainder } = decomposeTally(count);
  const groups: string[] = [];
  const totalGroups = bundlesOfFive + (remainder > 0 ? 1 : 0);

  for (let g = 0; g < bundlesOfFive; g++) {
    const gx = 16 + g * 88;
    const badge = showSkipBadges
      ? `<text x="${gx + 28}" y="82" text-anchor="middle" class="tally-skip-label">${toPersianDigits((g + 1) * 5)}</text>`
      : '';
    groups.push(`
      <g class="tally-bundle">
        <line x1="${gx + 4}" y1="16" x2="${gx + 4}" y2="62" stroke="#b45309" stroke-width="6" stroke-linecap="round"/>
        <line x1="${gx + 19}" y1="16" x2="${gx + 19}" y2="62" stroke="#b45309" stroke-width="6" stroke-linecap="round"/>
        <line x1="${gx + 34}" y1="16" x2="${gx + 34}" y2="62" stroke="#b45309" stroke-width="6" stroke-linecap="round"/>
        <line x1="${gx + 49}" y1="16" x2="${gx + 49}" y2="62" stroke="#b45309" stroke-width="6" stroke-linecap="round"/>
        <line x1="${gx - 2}" y1="54" x2="${gx + 56}" y2="24" stroke="#ef4444" stroke-width="6.5" stroke-linecap="round"/>
        ${badge}
      </g>
    `);
  }

  if (remainder > 0) {
    const gx = 16 + bundlesOfFive * 88;
    const sticks: string[] = [];
    for (let s = 0; s < remainder; s++) {
      sticks.push(
        `<line x1="${gx + 4 + s * 15}" y1="16" x2="${gx + 4 + s * 15}" y2="62" stroke="#0284c7" stroke-width="6" stroke-linecap="round"/>`,
      );
    }
    const badge = showSkipBadges
      ? `<text x="${gx + Math.max(12, (remainder - 1) * 7.5 + 4)}" y="82" text-anchor="middle" class="tally-skip-label">+${toPersianDigits(remainder)}</text>`
      : '';
    groups.push(`<g class="tally-remainder">${sticks.join('')}${badge}</g>`);
  }

  const width = Math.max(260, totalGroups * 88 + 24);
  return `<svg viewBox="0 0 ${width} 92" class="tally-svg" role="img" aria-label="جدول چوب‌خط با ${toPersianDigits(count)} خط">
    <rect x="2" y="4" width="${width - 4}" height="84" rx="16" fill="#fffbeb" stroke="#fcd34d" stroke-width="2.5"/>
    ${groups.join('')}
  </svg>`;
}

export function mountStation1(options: StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland1StationMeta(1);

  let levels = generateStation1Levels(createSessionSeed('island1-s1'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let showVisualScaffold = false;

  // Per-level interactive state
  let markedIds = new Set<number>();
  let userTally = 0;
  let selectedChoice: number | null = null;
  let advanceTimer: number | null = null;

  const getLevel = (): Station1Level => levels[levelIdx] ?? levels[0]!;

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
      showVisualScaffold = true;
      render();
      return getStation1Hint(getLevel());
    },
  });

  const resetLevelState = (): void => {
    markedIds = new Set<number>();
    userTally = 0;
    selectedChoice = null;
    mistakesOnLevel = 0;
    usedHint = false;
    showVisualScaffold = false;
    shell.hideHint();
  };

  const restartSession = (): void => {
    levels = generateStation1Levels(createSessionSeed('island1-s1'));
    levelIdx = 0;
    totalMistakes = 0;
    resetLevelState();
    render();
  };

  const handleCorrect = (feedbackEl: HTMLElement | null): void => {
    sfx.playSuccess();
    shell.hideHint();
    if (feedbackEl) {
      feedbackEl.textContent = 'آفرین! دقیق و باحوصله شمردی!';
    }
    if (levelIdx + 1 < levels.length) {
      advanceTimer = window.setTimeout(() => {
        levelIdx++;
        resetLevelState();
        render();
      }, 650);
    } else {
      const stars = computeStationStars(levels.length, totalMistakes);
      onStationComplete(stars);
      shell.showCelebration({
        stars,
        title: 'آفرین بر شمارشگر باهوش!',
        message: 'همهٔ ۵ مرحلهٔ باغ شمارش و چوب‌خط را با موفقیت کامل کردی.',
        onReplay: restartSession,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (feedbackEl: HTMLElement | null): void => {
    const level = getLevel();
    const userValue = level.mode === 'read-tally' ? selectedChoice : userTally;
    const isCorrect = userValue === level.count;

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
      handleCorrect(feedbackEl);
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (evalRes.outcome === 'gentle-retry') {
      if (feedbackEl) {
        feedbackEl.textContent =
          level.mode === 'tap-and-tally' && markedIds.size < level.count
            ? 'اول روی همهٔ شکل‌های باغ ضربه بزن تا هیچ‌کدام جا نمانند، بعد چوب‌خط را بساز!'
            : 'خیلی نزدیک شدی! دوباره با آرامش بشمار و امتحان کن.';
      }
    } else {
      usedHint = true;
      showVisualScaffold = true;
      shell.showHint(getStation1Hint(level));
      if (feedbackEl) {
        feedbackEl.textContent = 'بیا با دسته‌های ۵تایی و راهنمای بالا با هم پیدایش کنیم!';
      }
      render();
    }
  };

  const render = (): void => {
    const level = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    let promptHtml = '';
    let gardenHtml = '';
    let tallyHtml = '';
    let controlsHtml = '';

    if (level.mode === 'tap-and-tally') {
      promptHtml = `ابتدا روی همهٔ <strong>${level.objectLabelPlural}‌ها</strong> ضربه بزن تا علامت بخورند، سپس چوب‌خطِ تعدادشان را بساز.`;
      const dotsSvg = level.objects
        .map((obj) => {
          const cx = (obj.x * 460).toFixed(1);
          const cy = (obj.y * 210).toFixed(1);
          const marked = markedIds.has(obj.id);
          const pulseClass = showVisualScaffold && !marked ? 'is-unmarked-hint' : '';
          return `
            <g class="garden-item ${marked ? 'is-marked' : ''} ${pulseClass}"
               transform="translate(${cx}, ${cy})"
               data-obj-id="${obj.id}"
               role="button"
               tabindex="0"
               aria-label="${level.objectLabelPlural} شماره ${toPersianDigits(obj.id + 1)}">
              <circle cx="0" cy="0" r="24" fill="transparent"/>
              ${renderObjectGlyph(obj.kind, obj.color)}
              ${
                marked
                  ? `<circle cx="13" cy="-13" r="10" fill="#16a34a" stroke="#ffffff" stroke-width="2"/>
                     <path d="M9 -13 l3 3 l5 -6" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
                  : ''
              }
            </g>
          `;
        })
        .join('');

      gardenHtml = `
        <div class="garden-meadow-wrap">
          <svg viewBox="0 0 460 210" class="garden-svg" role="group" aria-label="باغ شمارش">
            <rect x="2" y="2" width="456" height="206" rx="20" fill="#ecfdf5" stroke="#86efac" stroke-width="3"/>
            ${dotsSvg}
          </svg>
          <p class="garden-counter">
            علامت‌خورده در باغ: <strong>${toPersianDigits(markedIds.size)}</strong>
            ${markedIds.size === level.count ? ' — عالی! همه را علامت زدی!' : ''}
          </p>
        </div>
      `;
    } else if (level.mode === 'read-tally') {
      promptHtml = 'به دسته‌های ۵تایی چوب‌خط نگاه کن و بگو چه عددی را نشان می‌دهند؟';
    } else {
      promptHtml = `برای عدد <strong>${toPersianDigits(level.count)}</strong> چوب‌خط ۵تایی بساز!`;
    }

    const displayTallyCount = level.mode === 'read-tally' ? level.count : userTally;
    const { bundlesOfFive, remainder } = decomposeTally(displayTallyCount);
    const eqExpr =
      bundlesOfFive > 0
        ? remainder > 0
          ? `${bundlesOfFive * 5} + ${remainder} = ${displayTallyCount}`
          : `${bundlesOfFive * 5}`
        : `${displayTallyCount}`;

    tallyHtml = `
      <div class="tally-board-wrap">
        ${renderTallyBoardSvg(displayTallyCount, showVisualScaffold)}
        ${
          level.mode !== 'read-tally'
            ? `<p class="tally-readout">چوب‌خط‌های تو: ${renderMathExprHtml(eqExpr)}</p>`
            : showVisualScaffold
              ? `<p class="tally-readout">شمارش پنج‌تاپنج‌تا: ${renderMathExprHtml(eqExpr)}</p>`
              : ''
        }
      </div>
    `;

    if (level.mode === 'read-tally') {
      const choices = level.choices ?? [];
      controlsHtml = `
        <div class="choice-grid">
          ${choices
            .map(
              (val) => `
            <button type="button"
              class="choice-tile ${selectedChoice === val ? 'is-selected' : ''}"
              data-choice="${val}"
              aria-pressed="${String(selectedChoice === val)}">
              ${toPersianDigits(val)}
            </button>`,
            )
            .join('')}
        </div>
      `;
    } else {
      controlsHtml = `
        <div class="tally-controls">
          <button type="button" class="tactile-pill-btn is-five" data-tally-delta="5">+۵ دستهٔ چوب‌خط</button>
          <button type="button" class="tactile-pill-btn is-one" data-tally-delta="1">+۱ چوب‌خط</button>
          <button type="button" class="tactile-pill-btn is-minus" data-tally-delta="-1">−۱ پاک کن</button>
        </div>
      `;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${promptHtml}</p></div>
      ${gardenHtml}
      ${tallyHtml}
      ${controlsHtml}
      <div class="preview-submit-row">
        <button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button>
      </div>
      <p class="preview-feedback" role="status" aria-live="polite"></p>
    `;

    const feedbackEl = wrap.querySelector<HTMLElement>('.preview-feedback');

    wrap.querySelectorAll<SVGGElement>('[data-obj-id]').forEach((el) => {
      const toggleObj = (): void => {
        const id = Number(el.getAttribute('data-obj-id'));
        if (markedIds.has(id)) {
          markedIds.delete(id);
          sfx.playClick();
        } else {
          markedIds.add(id);
          sfx.playBeadMove(markedIds.size);
        }
        render();
      };
      el.addEventListener('click', toggleObj);
      el.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleObj();
        }
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-tally-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset['tallyDelta']);
        const next = Math.max(0, Math.min(25, userTally + delta));
        if (next !== userTally) {
          userTally = next;
          sfx.playBeadMove(userTally);
          render();
        }
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedChoice = Number(btn.dataset['choice']);
        sfx.playClick();
        render();
      });
    });

    wrap.querySelector('[data-action="check"]')?.addEventListener('click', () => {
      handleCheck(feedbackEl);
    });

    shell.stage.replaceChildren(wrap);
  };

  render();

  return () => {
    if (advanceTimer !== null) window.clearTimeout(advanceTimer);
    shell.destroy();
  };
}
