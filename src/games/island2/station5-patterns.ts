/**
 * Island 2, Station 5 — کارآگاه الگوسازی منظم و ساعت سطح ۲ (5 levels).
 * 3 systematic enumeration challenges (2×2 and 2×3 color pairs + ordered addition pairs)
 * + 2 Level-2 5-minute clock challenges using the upgraded shared `clock-widget.ts`.
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import {
  formatClockLabel,
  formatDigitalTimePersian,
  isClockEqual,
  mountClockWidget,
  type ClockWidgetController,
} from '../../engine/clock-widget.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI2StationStars,
  evaluateI2Attempt,
  generateI2Station5Levels,
  getI2Station5Hint,
  getIsland2StationMeta,
  type ColorOption,
  type I2Station5Level,
} from './logic.js';
import type { Island2StationMountOptions } from './station1-frog.js';

function renderShapePairSvg(triHex: string, sqHex: string, size = 48): string {
  return `<svg viewBox="0 0 84 44" width="${size * 1.7}" height="${size}" aria-hidden="true">
    <polygon points="22,6 38,38 6,38" fill="${triHex}" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="46" y="8" width="30" height="30" rx="6" fill="${sqHex}" stroke="#ffffff" stroke-width="2.5"/>
  </svg>`;
}

export function mountI2Station5(options: Island2StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland2StationMeta(5);

  let levels = generateI2Station5Levels(createSessionSeed('island2-s5'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let advanceTimer: number | null = null;
  let activeClock: ClockWidgetController | null = null;

  // Interactive states
  let pickedTri: ColorOption | null = null;
  let pickedSq: ColorOption | null = null;
  let foundCombos = new Set<string>();
  let pickedA: number | null = null;
  let pickedB: number | null = null;
  let foundSums = new Set<string>();
  let selectedClockKey: string | null = null;
  let feedbackText = '';

  const getLevel = (): I2Station5Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    activeClock?.destroy();
    activeClock = null;
    const lvl = getLevel();
    pickedTri = lvl.triangleColors?.[0] ?? null;
    pickedSq = lvl.squareColors?.[0] ?? null;
    foundCombos = new Set<string>();
    pickedA = null;
    pickedB = null;
    foundSums = new Set<string>();
    selectedClockKey = null;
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
      const lvl = getLevel();
      if (lvl.mode === 'clock-read-5min' || lvl.mode === 'clock-set-5min') {
        activeClock?.setMinuteBadgesVisible(true);
        if (lvl.targetHour !== undefined && lvl.targetMinute !== undefined) {
          activeClock?.highlightTarget(lvl.targetHour, lvl.targetMinute);
        }
      }
      return getI2Station5Hint(lvl);
    },
  });

  const restart = (): void => {
    levels = generateI2Station5Levels(createSessionSeed('island2-s5'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const completeCurrentLevel = (): void => {
    sfx.playSuccess();
    shell.hideHint();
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
        title: 'کارآگاه منظم و زمان‌شناس!',
        message: 'الگوسازی منظم و خواندن و تنظیم ساعت‌های ۵تا۵تا را عالی یاد گرفتی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleRegisterColorCombo = (): void => {
    const level = getLevel();
    if (!pickedTri || !pickedSq) return;
    const key = `${pickedTri.id}-${pickedSq.id}`;
    if (foundCombos.has(key)) {
      sfx.playGentleHint();
      feedbackText = `حالت «مثلث ${pickedTri.label} و مربع ${pickedSq.label}» را قبلاً ثبت کرده‌ای؛ یک ترکیب جدید بساز!`;
      render();
      return;
    }

    foundCombos.add(key);
    sfx.playBeadMove(foundCombos.size);
    const totalExpected = level.expectedCombos?.length ?? 4;
    feedbackText = `عالی! ${toPersianDigits(foundCombos.size)} از ${toPersianDigits(totalExpected)} حالت ساخته شد.`;

    if (foundCombos.size >= totalExpected) {
      store.recordAttempt({
        skillId: meta.skillId,
        label: meta.skillLabel,
        islandId: 2,
        correct: true,
        usedHint,
      });
      feedbackText = 'آفرین! همهٔ حالت‌های ممکن را به‌طور منظم پیدا کردی!';
      render();
      completeCurrentLevel();
      return;
    }
    render();
  };

  const handleRegisterSumPair = (): void => {
    const level = getLevel();
    const target = level.targetSum ?? 6;
    if (pickedA === null || pickedB === null) {
      sfx.playGentleHint();
      feedbackText = 'اول هر دو عدد جمع را انتخاب کن!';
      render();
      return;
    }

    if (pickedA + pickedB !== target) {
      totalMistakes++;
      const ev = evaluateI2Attempt(mistakesOnLevel, false);
      mistakesOnLevel = ev.nextMistakes;
      sfx.playGentleHint();
      store.recordAttempt({
        skillId: meta.skillId,
        label: meta.skillLabel,
        islandId: 2,
        correct: false,
        usedHint,
      });
      if (ev.outcome === 'guided-hint') {
        usedHint = true;
        shell.showHint(getI2Station5Hint(level));
      }
      feedbackText = `جمع ${toPersianDigits(pickedA)} و ${toPersianDigits(pickedB)} می‌شود ${toPersianDigits(pickedA + pickedB)}؛ ما به دنبال حاصل ${toPersianDigits(target)} هستیم!`;
      render();
      return;
    }

    const key = `${pickedA}+${pickedB}`;
    if (foundSums.has(key)) {
      sfx.playGentleHint();
      feedbackText = 'این جمع را قبلاً نوشته‌ای؛ عدد اول را یکی بالا ببر و حالت بعدی را بساز!';
      render();
      return;
    }

    foundSums.add(key);
    pickedA = null;
    pickedB = null;
    sfx.playBeadMove(foundSums.size + 1);
    const totalExpected = level.expectedPairs?.length ?? target - 1;
    feedbackText = `عالی! ${toPersianDigits(foundSums.size)} از ${toPersianDigits(totalExpected)} جمع پیدا شد.`;

    if (foundSums.size >= totalExpected) {
      store.recordAttempt({
        skillId: meta.skillId,
        label: meta.skillLabel,
        islandId: 2,
        correct: true,
        usedHint,
      });
      feedbackText = 'هورا! همهٔ جمع‌های ممکن را منظم و کامل نوشتی!';
      render();
      completeCurrentLevel();
      return;
    }
    render();
  };

  const handleCheckClock = (): void => {
    const level = getLevel();
    const targetH = level.targetHour ?? 4;
    const targetM = level.targetMinute ?? 15;
    let isCorrect = false;

    if (level.mode === 'clock-read-5min') {
      isCorrect = selectedClockKey === `${targetH}:${targetM}`;
    } else if (level.mode === 'clock-set-5min') {
      const current = activeClock?.getTime() ?? { hour: 12, minute: 0 };
      isCorrect = isClockEqual(current, { hour: targetH, minute: targetM });
    }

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
      feedbackText = `آفرین! دقیقاً ${formatClockLabel(targetH, targetM)} است!`;
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedbackText;
      completeCurrentLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (evalRes.outcome === 'gentle-retry') {
      feedbackText = 'عقربهٔ آبی دقیقه را از ۱۲ پنج‌تاپنج‌تا بشمار و دوباره امتحان کن!';
    } else {
      usedHint = true;
      activeClock?.setMinuteBadgesVisible(true);
      activeClock?.highlightTarget(targetH, targetM);
      shell.showHint(getI2Station5Hint(level));
      feedbackText = 'اعداد دقیقه‌شمار ۵تا۵تا دور ساعت روشن شدند؛ دوباره امتحان کن!';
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
    if (level.mode === 'pattern-colors' && level.triangleColors && level.squareColors && level.expectedCombos) {
      const gallery = level.expectedCombos
        .map((combo, i) => {
          const found = foundCombos.has(combo.key);
          return `<div class="pattern-slot ${found ? 'is-found' : ''}">
            ${found ? renderShapePairSvg(combo.triangleColor.hex, combo.squareColor.hex, 30) : `حالت ${toPersianDigits(i + 1)}`}
          </div>`;
        })
        .join('');

      const triBtns = level.triangleColors
        .map(
          (c) =>
            `<button type="button" class="color-chip ${pickedTri?.id === c.id ? 'is-selected' : ''}" data-tri="${c.id}">
              <i style="background:${c.hex}"></i>${c.label}
            </button>`,
        )
        .join('');

      const sqBtns = level.squareColors
        .map(
          (c) =>
            `<button type="button" class="color-chip ${pickedSq?.id === c.id ? 'is-selected' : ''}" data-sq="${c.id}">
              <i style="background:${c.hex}"></i>${c.label}
            </button>`,
        )
        .join('');

      bodyHtml = `
        <div class="pattern-gallery">${gallery}</div>
        <div class="visual-stage-card">
          ${renderShapePairSvg(pickedTri?.hex ?? '#ef4444', pickedSq?.hex ?? '#f59e0b', 54)}
          <div class="color-picker-group">
            <span class="color-picker-label">رنگ مثلث:</span>
            <div class="tally-controls">${triBtns}</div>
          </div>
          <div class="color-picker-group">
            <span class="color-picker-label">رنگ مربع:</span>
            <div class="tally-controls">${sqBtns}</div>
          </div>
          <button type="button" class="btn-primary" data-reg-combo="1">ثبت این حالت</button>
        </div>
      `;
    } else if (level.mode === 'pattern-sums' && level.targetSum && level.expectedPairs) {
      const maxDigit = level.targetSum - 1;
      const gallery = level.expectedPairs
        .map((pair, i) => {
          const found = foundSums.has(pair.key);
          return `<div class="pattern-slot ${found ? 'is-found' : ''}">
            ${found ? renderMathExprHtml(`${pair.first} + ${pair.second} = ${level.targetSum}`) : `جمع ${toPersianDigits(i + 1)}`}
          </div>`;
        })
        .join('');

      const numRowA = Array.from({ length: maxDigit }, (_, i) => i + 1)
        .map(
          (n) =>
            `<button type="button" class="keypad-btn ${pickedA === n ? 'is-selected' : ''}" data-pa="${n}">${toPersianDigits(n)}</button>`,
        )
        .join('');
      const numRowB = Array.from({ length: maxDigit }, (_, i) => i + 1)
        .map(
          (n) =>
            `<button type="button" class="keypad-btn ${pickedB === n ? 'is-selected' : ''}" data-pb="${n}">${toPersianDigits(n)}</button>`,
        )
        .join('');

      bodyHtml = `
        <div class="pattern-gallery">${gallery}</div>
        <div class="visual-stage-card">
          <p class="tally-readout">
            جمع انتخابی تو: ${renderMathExprHtml(`${pickedA ?? '□'} + ${pickedB ?? '□'} = ${level.targetSum}`)}
          </p>
          <div class="color-picker-group">
            <span class="color-picker-label">عدد اول:</span>
            <div class="tally-controls">${numRowA}</div>
          </div>
          <div class="color-picker-group">
            <span class="color-picker-label">عدد دوم:</span>
            <div class="tally-controls">${numRowB}</div>
          </div>
          <button type="button" class="btn-primary" data-reg-sum="1">ثبت جمع</button>
        </div>
      `;
    } else {
      const choicesHtml =
        level.mode === 'clock-read-5min' && level.clockChoices
          ? `<div class="choice-grid i2-two-col">
              ${level.clockChoices
                .map((c) => {
                  const key = `${c.hour}:${c.minute}`;
                  return `<button type="button" class="choice-tile ${selectedClockKey === key ? 'is-selected' : ''}" data-clk-choice="${key}">
                    ${formatClockLabel(c.hour, c.minute)}
                    <small class="clk-choice-sub">${renderMathExprHtml(formatDigitalTimePersian(c.hour, c.minute))}</small>
                  </button>`;
                })
                .join('')}
            </div>`
          : '';
      bodyHtml = `
        <div class="clock-host"></div>
        ${choicesHtml}
        <div class="preview-submit-row">
          <button type="button" class="btn-primary" data-check-clock="1">بررسی ساعت</button>
        </div>
      `;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${level.promptText}</p></div>
      ${bodyHtml}
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    shell.stage.replaceChildren(wrap);

    if (level.mode === 'clock-read-5min' || level.mode === 'clock-set-5min') {
      const host = wrap.querySelector<HTMLElement>('.clock-host');
      if (host) {
        activeClock = mountClockWidget({
          container: host,
          mode: level.mode === 'clock-set-5min' ? 'set' : 'read',
          precision: 'five-minute',
          showMinuteBadges: level.mode === 'clock-set-5min',
          initialHour:
            level.mode === 'clock-read-5min'
              ? (level.targetHour ?? 4)
              : (level.initialHour ?? 12),
          initialMinute:
            level.mode === 'clock-read-5min'
              ? (level.targetMinute ?? 15)
              : (level.initialMinute ?? 0),
          sfx,
        });
      }
    }

    wrap.querySelectorAll<HTMLButtonElement>('[data-tri]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pickedTri = level.triangleColors?.find((c) => c.id === btn.dataset['tri']) ?? pickedTri;
        sfx.playClick();
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-sq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pickedSq = level.squareColors?.find((c) => c.id === btn.dataset['sq']) ?? pickedSq;
        sfx.playClick();
        render();
      });
    });

    wrap.querySelector('[data-reg-combo]')?.addEventListener('click', handleRegisterColorCombo);

    wrap.querySelectorAll<HTMLButtonElement>('[data-pa]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pickedA = Number(btn.dataset['pa']);
        sfx.playClick();
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-pb]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pickedB = Number(btn.dataset['pb']);
        sfx.playClick();
        render();
      });
    });

    wrap.querySelector('[data-reg-sum]')?.addEventListener('click', handleRegisterSumPair);

    wrap.querySelectorAll<HTMLButtonElement>('[data-clk-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedClockKey = btn.dataset['clkChoice'] ?? null;
        sfx.playClick();
        render();
      });
    });

    wrap.querySelector('[data-check-clock]')?.addEventListener('click', handleCheckClock);
  };

  initLevel();
  render();

  return () => {
    if (advanceTimer !== null) window.clearTimeout(advanceTimer);
    activeClock?.destroy();
    shell.destroy();
  };
}
