/**
 * Island 2, Station 2 — آزمایشگاه دوقلوها و ۱۰‌سازی (6 levels).
 * Interactive twin bead trays for doubles (6+6 .. 9+9) and tactile 10-frame
 * bead transfer (e.g. 7 + 6 -> slide 3 beads to make 10 -> 10 + 3 = 13).
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI2StationStars,
  evaluateI2Attempt,
  generateI2Station2Levels,
  getI2Station2Hint,
  getIsland2StationMeta,
  type I2Station2Level,
} from './logic.js';
import type { Island2StationMountOptions } from './station1-frog.js';

function renderTenFrame(
  baseCount: number,
  movedCount: number,
  variant: 'primary' | 'secondary',
): string {
  const cells: string[] = [];
  for (let i = 0; i < 10; i++) {
    let dotClass = '';
    if (variant === 'primary') {
      if (i < baseCount) dotClass = 'is-coral';
      else if (i < baseCount + movedCount) dotClass = 'is-sky-moved';
    } else {
      if (i < baseCount) dotClass = 'is-sky';
    }
    cells.push(
      `<div class="tenframe-cell">${dotClass ? `<span class="tenframe-dot ${dotClass}"></span>` : ''}</div>`,
    );
  }
  const isFullTen = variant === 'primary' && baseCount + movedCount === 10;
  return `<div class="tenframe-box ${isFullTen ? 'is-ten-complete' : ''}">
    <div class="tenframe-grid">${cells.join('')}</div>
    <span class="tenframe-count">${toPersianDigits(variant === 'primary' ? baseCount + movedCount : baseCount)}</span>
  </div>`;
}

export function mountI2Station2(options: Island2StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland2StationMeta(2);

  let levels = generateI2Station2Levels(createSessionSeed('island2-s2'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let advanceTimer: number | null = null;

  let movedToTen = 0;
  let selectedSum: number | null = null;
  let feedbackText = '';

  const getLevel = (): I2Station2Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    movedToTen = 0;
    selectedSum = null;
    mistakesOnLevel = 0;
    usedHint = false;
    feedbackText = '';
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
      const lvl = getLevel();
      if (movedToTen < lvl.needToTen) {
        movedToTen = lvl.needToTen;
        render();
      }
      return getI2Station2Hint(lvl);
    },
  });

  const restart = (): void => {
    levels = generateI2Station2Levels(createSessionSeed('island2-s2'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const handleCheck = (): void => {
    const level = getLevel();
    const isCorrect = selectedSum === level.sum;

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
      feedbackText = 'عالی! با ساختن بستهٔ ۱۰تایی خیلی سریع جمع زدی!';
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
          title: 'دانشمند دوقلوها و ۱۰‌سازی!',
          message: 'همهٔ ۶ آزمایش دوقلو و ساختن ۱۰ را با موفقیت کامل کردی.',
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
        movedToTen < level.needToTen
          ? 'اول چند مهره را با دکمهٔ «انتقال ۱ مهره» به سبد اول ببر تا ۱۰ کامل شود!'
          : 'بستهٔ ۱۰تایی کامل شده! حالا ۱۰ را با مهره‌های باقی‌مانده جمع بزن.';
    } else {
      usedHint = true;
      movedToTen = level.needToTen;
      shell.showHint(getI2Station2Hint(level));
      feedbackText = 'ببین! بستهٔ ۱۰تایی برایت ساخته شد؛ حالا جمع ۱۰ و باقی‌مانده را انتخاب کن.';
    }
    render();
  };

  const render = (): void => {
    const level = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    const frameACount = level.a + movedToTen;
    const frameBCount = level.b - movedToTen;
    const madeTen = frameACount === 10;

    const promptHtml =
      level.mode === 'doubles'
        ? `جمع دوقلو را پیدا کن: ${renderMathExprHtml(`${level.a} + ${level.b} = □`)} (می‌توانی با انتقال مهره‌ها ۱۰‌سازی هم بکنی!)`
        : `برای پیدا کردن حاصل ${renderMathExprHtml(`${level.a} + ${level.b} = □`)}، چند مهره از سبد دوم به سبد اول ببر تا ۱۰ کامل شود!`;

    const liveEq = madeTen
      ? `۱۰‌سازی کامل شد: ${renderMathExprHtml(`${level.a} + ${level.b} = 10 + ${frameBCount}`)}`
      : `تعداد مهره‌ها در دو سبد: ${renderMathExprHtml(`${frameACount} + ${frameBCount}`)}`;

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${promptHtml}</p></div>

      <div class="visual-stage-card">
        <div class="tenframes-pair">
          ${renderTenFrame(level.a, movedToTen, 'primary')}
          ${renderTenFrame(frameBCount, 0, 'secondary')}
        </div>
        <p class="tally-readout">${liveEq}</p>
        ${madeTen ? `<p class="regroup-banner">آفرین! سبد اول دقیقاً ۱۰ تا شد! حالا حاصل را انتخاب کن.</p>` : ''}
        <div class="tally-controls">
          <button type="button" class="tactile-pill-btn is-five" data-move="1" ${madeTen ? 'disabled' : ''}>
            انتقال ۱ مهره برای ۱۰‌سازی
          </button>
          <button type="button" class="tactile-pill-btn is-minus" data-move="-1" ${movedToTen === 0 ? 'disabled' : ''}>
            برگرداندن مهره
          </button>
        </div>
      </div>

      <div class="choice-grid">
        ${level.choices
          .map(
            (val) =>
              `<button type="button" class="choice-tile ${selectedSum === val ? 'is-selected' : ''}" data-sum="${val}">
                ${toPersianDigits(val)}
              </button>`,
          )
          .join('')}
      </div>

      <div class="preview-submit-row">
        <button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button>
      </div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-move]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset['move']);
        const next = Math.max(0, Math.min(level.needToTen, movedToTen + delta));
        if (next !== movedToTen) {
          movedToTen = next;
          if (level.a + movedToTen === 10) sfx.playSuccess();
          else sfx.playBeadMove(movedToTen + 2);
          feedbackText = '';
          render();
        }
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-sum]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedSum = Number(btn.dataset['sum']);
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
