/**
 * Island 4, Station 1 — صرافی سکه‌ها و کامل‌کننده‌های ۱۰۰ (5 levels).
 * Tactile Iranian-style coin exchange (10×1 -> 1×10, 10×10 -> 1×100),
 * coin counting, 100-complement bar, and 50/100 Rial amount builder.
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  calculateCoinTotal,
  computeI4StationStars,
  evaluateI4Attempt,
  exchangeCoins,
  generateI4S1Levels,
  getI4S1Hint,
  getIsland4StationMeta,
  type CoinBag,
  type I4S1Level,
} from './logic.js';

export interface Island4StationMountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onBackToHub: () => void;
  readonly onStationComplete: (stars: 1 | 2 | 3) => void;
}

function renderCoinPile(value: 1 | 10 | 50 | 100, count: number): string {
  if (count <= 0) return '';
  const cls = `rial-coin is-c${value}`;
  return Array.from({ length: count })
    .map(() => `<span class="${cls}" aria-hidden="true">${toPersianDigits(value)}</span>`)
    .join('');
}

function renderHundredBarSvg(filled: number): string {
  const wFilled = Math.max(0, Math.min(100, filled)) * 3.6;
  const blocks = Array.from({ length: 10 }, (_, i) => {
    const isA = i < filled / 10;
    return `<rect x="${20 + i * 36}" y="22" width="33" height="36" rx="6"
      fill="${isA ? '#0ea5e9' : '#f1f5f9'}" stroke="${isA ? '#0284c7' : '#94a3b8'}" stroke-width="2"/>`;
  }).join('');
  return `<svg viewBox="0 0 400 84" class="number-line-svg" role="img" aria-label="نوار کامل‌کننده ۱۰۰">
    <rect x="2" y="2" width="396" height="80" rx="18" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2.5"/>
    ${blocks}
    <text x="${20 + wFilled / 2}" y="72" text-anchor="middle" class="i2-axis-tick" fill="#0369a1">${toPersianDigits(filled)}</text>
    <text x="${20 + wFilled + (360 - wFilled) / 2}" y="72" text-anchor="middle" class="i2-axis-tick" fill="#64748b">؟</text>
  </svg>`;
}

export function mountI4Station1(options: Island4StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland4StationMeta(1);

  let levels = generateI4S1Levels(createSessionSeed('island4-s1'));
  let levelIdx = 0;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let timer: number | null = null;

  let bag: CoinBag = { c1: 0, c10: 0, c50: 0, c100: 0 };
  let swapMsg = '';
  let selectedChoice: number | null = null;
  let feedback = '';

  const getLevel = (): I4S1Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    const l = getLevel();
    bag = { ...l.initBag };
    swapMsg = '';
    selectedChoice = null;
    mistakes = 0;
    usedHint = false;
    feedback = '';
    shell.hideHint();
  };

  const shell = mountGameShell({
    container,
    title: `ایستگاه ۱: ${meta.title}`,
    subtitle: meta.subtitle,
    accentColor: meta.color,
    totalSteps: levels.length,
    sfx,
    onExit: onBackToHub,
    onSoundToggle: (e) => store.setSoundEnabled(e),
    onHintRequest: () => {
      usedHint = true;
      return getI4S1Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI4S1Levels(createSessionSeed('island4-s1'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const addCoin = (denom: 1 | 10 | 50 | 100, delta: number): void => {
    const next = { ...bag };
    const key = `c${denom}` as keyof CoinBag;
    next[key] = Math.max(0, Math.min(12, next[key] + delta));

    if (denom === 1 || denom === 10) {
      const ex = exchangeCoins({ c1: next.c1, c10: next.c10, c100: next.c100 });
      bag = { c1: ex.c1, c10: ex.c10, c50: next.c50, c100: ex.c100 };
      if (ex.swapsTo10 > 0) {
        swapMsg = 'صرافی! ۱۰ سکهٔ ۱ ریالی شد ۱ سکهٔ ۱۰ ریالی!';
        sfx.playSuccess();
      } else if (ex.swapsTo100 > 0) {
        swapMsg = 'صرافی! ۱۰ سکهٔ ۱۰ ریالی شد ۱ سکهٔ ۱۰۰ ریالی!';
        sfx.playSuccess();
      } else {
        swapMsg = '';
        sfx.playBeadMove(denom === 1 ? 1 : 3);
      }
    } else {
      bag = next;
      swapMsg = '';
      sfx.playBeadMove(denom === 50 ? 4 : 5);
    }
    feedback = '';
    render();
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const userVal =
      l.mode === 'count-coins' || l.mode === 'complement-100'
        ? selectedChoice
        : calculateCoinTotal(bag);
    const ok = userVal === l.target;

    store.recordAttempt({
      skillId: meta.skillId,
      label: meta.skillLabel,
      islandId: 4,
      correct: ok,
      usedHint,
    });

    const ev = evaluateI4Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      sfx.playSuccess();
      shell.hideHint();
      feedback = 'آفرین صراف کوچک! مبلغ دقیق ساخته شد!';
      render();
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
          title: 'استاد صرافی سکه‌ها!',
          message: 'تبدیل سکه‌های ۱، ۱۰، ۵۰ و ۱۰۰ ریالی و مکمل‌های ۱۰۰ را عالی یاد گرفتی.',
          onReplay: restart,
          onExit: onBackToHub,
        });
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'gentle-retry') {
      feedback = 'ارزش سکه‌ها را دوباره جمع بزن و امتحان کن!';
    } else {
      usedHint = true;
      shell.showHint(getI4S1Hint(l));
      feedback = 'با کمک راهنمای بالا دوباره امتحان کن!';
    }
    render();
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    const total = calculateCoinTotal(bag);

    let visual = '';
    let controls = '';

    if (l.mode === 'complement-100') {
      visual = `${renderHundredBarSvg(100 - l.target)}
        <p class="tally-readout">${renderMathExprHtml(l.eqExpr ?? '50 + □ = 100')}</p>`;
      controls = `<div class="choice-grid">${(l.choices ?? [])
        .map(
          (v) =>
            `<button type="button" class="choice-tile ${selectedChoice === v ? 'is-selected' : ''}" data-c="${v}">${toPersianDigits(v)}</button>`,
        )
        .join('')}</div>`;
    } else {
      visual = `<div class="coin-tray">
          ${renderCoinPile(100, bag.c100)}
          ${renderCoinPile(50, bag.c50)}
          ${renderCoinPile(10, bag.c10)}
          ${renderCoinPile(1, bag.c1)}
          ${total === 0 ? '<span class="detective-placeholder">سکه اضافه کن!</span>' : ''}
        </div>
        ${l.mode !== 'count-coins' ? `<p class="tally-readout">مجموع سینی: ${renderMathExprHtml(`${total}`)} ریال</p>` : ''}
        ${swapMsg ? `<p class="regroup-banner">${swapMsg}</p>` : ''}`;

      if (l.mode === 'count-coins') {
        controls = `<div class="choice-grid">${(l.choices ?? [])
          .map(
            (v) =>
              `<button type="button" class="choice-tile ${selectedChoice === v ? 'is-selected' : ''}" data-c="${v}">${toPersianDigits(v)}</button>`,
          )
          .join('')}</div>`;
      } else if (l.mode === 'build-50-100') {
        controls = `<div class="tally-controls">
          <button type="button" class="tactile-pill-btn is-five" data-coin="100">+ سکهٔ ۱۰۰</button>
          <button type="button" class="tactile-pill-btn is-one" data-coin="50">+ سکهٔ ۵۰</button>
          <button type="button" class="tactile-pill-btn is-minus" data-coin-reset="1">خالی کن</button>
        </div>`;
      } else if (l.mode === 'exchange-1-10') {
        controls = `<div class="tally-controls">
          <button type="button" class="tactile-pill-btn is-one" data-coin="1">+۱ ریال</button>
          <button type="button" class="tactile-pill-btn is-minus" data-coin-sub="1">−۱ ریال</button>
        </div>`;
      } else {
        controls = `<div class="tally-controls">
          <button type="button" class="tactile-pill-btn is-five" data-coin="10">+۱۰ ریال</button>
          <button type="button" class="tactile-pill-btn is-minus" data-coin-sub="10">−۱۰ ریال</button>
        </div>`;
      }
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">${visual}</div>
      ${controls}
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-coin]').forEach((b) =>
      b.addEventListener('click', () => addCoin(Number(b.dataset['coin']) as 1 | 10 | 50 | 100, 1)),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-coin-sub]').forEach((b) =>
      b.addEventListener('click', () =>
        addCoin(Number(b.dataset['coinSub']) as 1 | 10 | 50 | 100, -1),
      ),
    );
    wrap.querySelector('[data-coin-reset]')?.addEventListener('click', () => {
      bag = { c1: 0, c10: 0, c50: 0, c100: 0 };
      sfx.playClick();
      render();
    });
    wrap.querySelectorAll<HTMLButtonElement>('[data-c]').forEach((b) =>
      b.addEventListener('click', () => {
        selectedChoice = Number(b.dataset['c']);
        sfx.playClick();
        render();
      }),
    );
    wrap.querySelector('[data-action="check"]')?.addEventListener('click', handleCheck);

    shell.stage.replaceChildren(wrap);
  };

  initLevel();
  render();

  return () => {
    if (timer !== null) window.clearTimeout(timer);
    shell.destroy();
  };
}
