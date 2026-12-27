/**
 * Island 6, Station 2 — ماشین باز کردن صدتایی و ده‌تایی (5 levels).
 * Tactile mutual conversion: 100 <-> 10 tens and 10 <-> 10 ones while keeping total value constant.
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  applyExchangeAction,
  computeI6StationStars,
  evaluateI6Attempt,
  generateI6S2Levels,
  getI6S2Hint,
  getIsland6StationMeta,
  isI6S2GoalMet,
  trayValue,
  type BlockTray,
  type ExchangeAction,
  type I6S2Level,
} from './logic.js';
import type { Island6StationMountOptions } from './station1-compare.js';

export function mountI6Station2(options: Island6StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland6StationMeta(2);

  let levels = generateI6S2Levels(createSessionSeed('island6-s2'));
  let levelIdx = 0;
  let tray: BlockTray = levels[0]!.initial;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I6S2Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    tray = { ...getLevel().initial };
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
      return getI6S2Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI6S2Levels(createSessionSeed('island6-s2'));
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
      const stars = computeI6StationStars(levels.length, totalMistakes);
      onStationComplete(stars);
      shell.showCelebration({
        stars,
        title: 'استاد باز کردن و بسته‌بندی!',
        message: 'حالا آمادهٔ جمع و تفریق سه‌رقمی با انتقال و قرض هستی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const doExchange = (action: ExchangeAction): void => {
    const res = applyExchangeAction(tray, action);
    if (!res.ok) {
      sfx.playGentleHint();
      feedback = 'برای این تبدیل به اندازهٔ کافی مهره نداریم!';
      render();
      return;
    }
    tray = res.state;
    sfx.playBeadMove(tray.t + tray.o);
    const l = getLevel();
    if (isI6S2GoalMet(tray, l)) {
      store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 6, correct: true, usedHint });
      feedback = `عالی! مقدار کل همچنان ${toPersianDigits(trayValue(tray))} است!`;
      render();
      completeLevel();
      return;
    }
    feedback = 'عالی! یک گام دیگر تا رسیدن به هدف مانده است.';
    render();
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok = isI6S2GoalMet(tray, l);
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 6, correct: ok, usedHint });
    const ev = evaluateI6Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;
    if (ev.outcome === 'correct') {
      feedback = 'آفرین! تبدیل را دقیق انجام دادی!';
      render();
      completeLevel();
      return;
    }
    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI6S2Hint(l));
      feedback = 'راهنمای بالای صفحه کمکت می‌کند!';
    } else {
      feedback = 'دکمه‌های باز کردن یا بسته‌بندی را بزن تا به هدف برسی!';
    }
    render();
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    const hToks = Array.from({ length: tray.h }, () => `<span class="i6-tok-h"></span>`).join('');
    const tToks = Array.from({ length: Math.min(tray.t, 16) }, () => `<span class="i6-tok-t"></span>`).join('');
    const oToks = Array.from({ length: Math.min(tray.o, 18) }, () => `<span class="i6-tok-o"></span>`).join('');

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">
        <span class="i5-readout-pill">ارزش کل عدد (ثابت می‌ماند): ${toPersianDigits(trayValue(tray))}</span>
        <div class="i6-exchange-grid">
          <div class="i6-tray-col is-h">
            <span class="i6-tray-label">صدتایی</span>
            <span class="i6-tray-count">${toPersianDigits(tray.h)}</span>
            <div class="i6-tray-tokens">${hToks}</div>
          </div>
          <div class="i6-tray-col is-t">
            <span class="i6-tray-label">ده‌تایی</span>
            <span class="i6-tray-count">${toPersianDigits(tray.t)}</span>
            <div class="i6-tray-tokens">${tToks}</div>
          </div>
          <div class="i6-tray-col is-o">
            <span class="i6-tray-label">یکی</span>
            <span class="i6-tray-count">${toPersianDigits(tray.o)}</span>
            <div class="i6-tray-tokens">${oToks}</div>
          </div>
        </div>
        <div class="i5-controls-row">
          <button type="button" class="i5-unit-btn is-blue" data-ex="open-100" ${tray.h < 1 ? 'disabled' : ''}>باز کردن صدتایی</button>
          <button type="button" class="i5-unit-btn is-green" data-ex="open-10" ${tray.t < 1 ? 'disabled' : ''}>باز کردن ده‌تایی</button>
          <button type="button" class="i5-unit-btn is-secondary" data-ex="pack-10" ${tray.o < 10 ? 'disabled' : ''}>بسته‌بندی ۱۰ یکی</button>
          <button type="button" class="i5-unit-btn" data-ex="pack-100" ${tray.t < 10 ? 'disabled' : ''}>بسته‌بندی ۱۰ ده‌تایی</button>
        </div>
      </div>
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelectorAll<HTMLButtonElement>('[data-ex]').forEach((b) =>
      b.addEventListener('click', () => doExchange(b.dataset['ex'] as ExchangeAction)),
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
