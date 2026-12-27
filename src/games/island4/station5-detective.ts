/**
 * Island 4, Station 5 — کارآگاه حذف حالت‌های نامطلوب و ساعت سطح ۴ (5 levels).
 * 3 elimination strategy levels (3-digit card builder with zero restriction + conditional filters)
 * + 2 Clock Level 4 elapsed-time levels using the upgraded shared `clock-widget.ts`.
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
  computeI4StationStars,
  evaluateI4Attempt,
  generateI4S5Levels,
  getI4S5Hint,
  getIsland4StationMeta,
  type I4S5Level,
} from './logic.js';
import type { Island4StationMountOptions } from './station1-coins.js';

export function mountI4Station5(options: Island4StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland4StationMeta(5);

  let levels = generateI4S5Levels(createSessionSeed('island4-s5'));
  let levelIdx = 0;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let timer: number | null = null;
  let activeClock: ClockWidgetController | null = null;

  let slot: number[] = [];
  let builtNums = new Set<number>();
  let keptNums = new Set<number>();
  let pickedClockKey: string | null = null;
  let feedback = '';

  const getLevel = (): I4S5Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    activeClock?.destroy();
    activeClock = null;
    slot = [];
    builtNums = new Set<number>();
    keptNums = new Set<number>();
    pickedClockKey = null;
    mistakes = 0;
    usedHint = false;
    feedback = '';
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
    onSoundToggle: (e) => store.setSoundEnabled(e),
    onHintRequest: () => {
      usedHint = true;
      const l = getLevel();
      if (l.mode.startsWith('clock') && l.targetTime) {
        activeClock?.setMinuteBadgesVisible(true);
        activeClock?.highlightTarget(l.targetTime.hour, l.targetTime.minute);
      }
      return getI4S5Hint(l);
    },
  });

  const restart = (): void => {
    levels = generateI4S5Levels(createSessionSeed('island4-s5'));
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
      const stars = computeI4StationStars(levels.length, totalMistakes);
      onStationComplete(stars);
      shell.showCelebration({
        stars,
        title: 'کارآگاه حذف حالت‌ها و زمان!',
        message: 'همهٔ چالش‌های کارت رقم، شرط‌های فیلتر و ساعت گذشت زمان را عالی حل کردی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleSubmitBuilt = (): void => {
    const l = getLevel();
    if (slot.length < 3) {
      sfx.playGentleHint();
      feedback = 'ابتدا هر ۳ کارت رقم را بچین!';
      render();
      return;
    }
    if (slot[0] === 0) {
      totalMistakes++;
      sfx.playGentleHint();
      feedback = 'یادت باشد! صفر نمی‌تواند در صدگان بنشیند؛ این حالت نامطلوب حذف می‌شود!';
      slot = [];
      render();
      return;
    }
    const num = slot[0]! * 100 + slot[1]! * 10 + slot[2]!;
    slot = [];
    if (builtNums.has(num)) {
      sfx.playGentleHint();
      feedback = `عدد ${toPersianDigits(num)} را قبلاً ساخته‌ای!`;
      render();
      return;
    }
    builtNums.add(num);
    sfx.playBeadMove(builtNums.size);
    const total = l.validNumbers?.length ?? 4;
    feedback = `عالی! ${toPersianDigits(builtNums.size)} از ${toPersianDigits(total)} عدد سه‌رقمی ساخته شد.`;
    if (builtNums.size >= total) {
      store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 4, correct: true, usedHint });
      render();
      completeLevel();
      return;
    }
    render();
  };

  const handleCheck = (): void => {
    const l = getLevel();
    let ok = false;
    if (l.mode === 'eliminate-filter') {
      const expected = l.matchedNumbers ?? [];
      ok = keptNums.size === expected.length && expected.every((n) => keptNums.has(n));
    } else if (l.mode === 'clock-elapsed-read' && l.targetTime) {
      ok = pickedClockKey === `${l.targetTime.hour}:${l.targetTime.minute}`;
    } else if (l.mode === 'clock-elapsed-set' && l.targetTime) {
      const cur = activeClock?.getTime() ?? { hour: 12, minute: 0 };
      ok = isClockEqual(cur, l.targetTime);
    }

    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 4, correct: ok, usedHint });
    const ev = evaluateI4Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'آفرین کارآگاه! دقیق و بدون اشتباه پیدا کردی!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI4S5Hint(l));
      if (l.mode.startsWith('clock') && l.targetTime) {
        activeClock?.setMinuteBadgesVisible(true);
        activeClock?.highlightTarget(l.targetTime.hour, l.targetTime.minute);
      }
      feedback = 'راهنمای بالای صفحه کمکت می‌کند!';
    } else {
      feedback = 'یک‌بار دیگر شرط سؤال یا حرکت عقربه‌ها را بررسی کن!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    activeClock?.destroy();
    activeClock = null;

    let body = '';
    if (l.mode === 'build-with-zero' && l.cards && l.validNumbers) {
      const slots = l.validNumbers
        .map((n, i) => `<div class="treasure-slot ${builtNums.has(n) ? 'is-found' : ''}">${builtNums.has(n) ? toPersianDigits(n) : `عدد ${toPersianDigits(i + 1)}`}</div>`)
        .join('');
      const displaySlot = [0, 1, 2]
        .map((i) => `<span class="pv-slot-val">${slot[i] !== undefined ? toPersianDigits(slot[i]!) : '؟'}</span>`)
        .join('');
      const btns = l.cards
        .map(
          (d, idx) => `<button type="button" class="digit-card-btn" data-dcard="${d}" ${slot.includes(d) && l.cards!.indexOf(d) === idx ? 'disabled' : ''}>کارت ${toPersianDigits(d)}</button>`,
        )
        .join('');
      body = `<div class="treasure-slots-row">${slots}</div>
        <div class="visual-stage-card">
          <div class="slot-3-display" dir="ltr">${displaySlot}</div>
          <div class="digit-cards-row">${btns}<button type="button" class="btn-secondary" data-clear-s="1">پاک</button></div>
          <button type="button" class="btn-primary" data-sub-built="1">ثبت عدد</button>
        </div>`;
    } else if (l.mode === 'eliminate-filter' && l.validNumbers) {
      const cards = l.validNumbers
        .map(
          (n) => `<button type="button" class="choice-tile ${keptNums.has(n) ? 'is-selected' : ''}" data-keep="${n}">${toPersianDigits(n)}</button>`,
        )
        .join('');
      body = `<div class="visual-stage-card">
          <span class="method-badge">شرط: ${l.ruleDesc ?? ''}</span>
          <div class="choice-grid">${cards}</div>
        </div>
        <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>`;
    } else {
      const choices =
        l.mode === 'clock-elapsed-read' && l.clockChoices
          ? `<div class="choice-grid i2-two-col">${l.clockChoices
              .map((c) => {
                const k = `${c.hour}:${c.minute}`;
                return `<button type="button" class="choice-tile ${pickedClockKey === k ? 'is-selected' : ''}" data-ec="${k}">
                  ${formatClockLabel(c.hour, c.minute)}
                  <small class="clk-choice-sub">${renderMathExprHtml(formatDigitalTimePersian(c.hour, c.minute))}</small>
                </button>`;
              })
              .join('')}</div>`
          : '';
      body = `<div class="clock-host"></div>${choices}
        <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی ساعت</button></div>`;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      ${body}<p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    if (l.mode.startsWith('clock') && l.startTime) {
      const host = wrap.querySelector<HTMLElement>('.clock-host');
      if (host) {
        activeClock = mountClockWidget({
          container: host,
          mode: l.mode === 'clock-elapsed-set' ? 'set' : 'read',
          precision: 'five-minute',
          showMinuteBadges: l.mode === 'clock-elapsed-set',
          initialHour: l.startTime.hour,
          initialMinute: l.startTime.minute,
          referenceTime: l.mode === 'clock-elapsed-set' ? l.startTime : undefined,
          sfx,
        });
      }
    }

    wrap.querySelectorAll<HTMLButtonElement>('[data-dcard]').forEach((b) =>
      b.addEventListener('click', () => {
        const d = Number(b.dataset['dcard']);
        if (slot.length < 3 && !slot.includes(d)) {
          slot.push(d);
          sfx.playBeadMove(slot.length);
          render();
        }
      }),
    );
    wrap.querySelector('[data-clear-s]')?.addEventListener('click', () => {
      slot = [];
      sfx.playClick();
      render();
    });
    wrap.querySelector('[data-sub-built]')?.addEventListener('click', handleSubmitBuilt);
    wrap.querySelectorAll<HTMLButtonElement>('[data-keep]').forEach((b) =>
      b.addEventListener('click', () => {
        const n = Number(b.dataset['keep']);
        if (keptNums.has(n)) keptNums.delete(n);
        else keptNums.add(n);
        sfx.playClick();
        render();
      }),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-ec]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedClockKey = b.dataset['ec'] ?? null;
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
    activeClock?.destroy();
    shell.destroy();
  };
}
