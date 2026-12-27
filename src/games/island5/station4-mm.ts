/**
 * Island 5, Station 4 — ذره‌بین میلی‌متری و تبدیل سانتی‌متر و میلی‌متر (6 levels).
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI5StationStars,
  evaluateI5Attempt,
  generateI5S4Levels,
  getI5S4Hint,
  getIsland5StationMeta,
  type I5S4Level,
} from './logic.js';
import type { Island5StationMountOptions } from './station1-units.js';

export function mountI5Station4(options: Island5StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland5StationMeta(4);

  let levels = generateI5S4Levels(createSessionSeed('island5-s4'));
  let levelIdx = 0;
  let pickedId: string | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I5S4Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    pickedId = null;
    mistakes = 0;
    usedHint = false;
    feedback = '';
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
    onSoundToggle: (e) => store.setSoundEnabled(e),
    onHintRequest: () => {
      usedHint = true;
      return getI5S4Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI5S4Levels(createSessionSeed('island5-s4'));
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
        title: 'ذره‌بین‌دار تیزبین!',
        message: 'تبدیل سانتی‌متر و میلی‌متر و تخمین طول را با مهارت یاد گرفتی!',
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
      feedback = 'آفرین! هر ۱ سانتی‌متر دقیقاً ۱۰ میلی‌متر است!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI5S4Hint(l));
      feedback = 'راهنمای بالای صفحه را ببین!';
    } else {
      feedback = 'تعداد خط‌های ریز (میلی‌مترها) را در هر سانتی‌متر دوباره بشمار!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const drawMagnifierSvg = (l: I5S4Level): string => {
    if (l.mode === 'estimate-real') {
      return `<div class="i5-eq-banner">${renderMathExprHtml('۱ cm = ۱۰ mm')}</div>`;
    }
    const maxCm = Math.max(4, Math.ceil(l.totalMm / 10));
    const mmPx = 8;
    const x0 = 24;
    const w = maxCm * 10 * mmPx;
    const ticks: string[] = [];

    for (let m = 0; m <= maxCm * 10; m++) {
      const tx = x0 + m * mmPx;
      const isCm = m % 10 === 0;
      const isHalf = m % 5 === 0 && !isCm;
      ticks.push(`<line x1="${tx}" y1="62" x2="${tx}" y2="${isCm ? 92 : isHalf ? 82 : 74}" stroke="${isCm ? '#065f46' : '#475569'}" stroke-width="${isCm ? 2.6 : 1.2}"/>`);
      if (isCm) {
        ticks.push(`<text x="${tx}" y="110" text-anchor="middle" class="i5-ruler-num">${toPersianDigits(m / 10)}</text>`);
      }
    }

    const barW = l.totalMm * mmPx;
    return `<svg viewBox="0 0 ${w + 48} 130" class="i5-svg-board" role="img" aria-label="ذره‌بین میلی‌متری بزرگ‌نمایی‌شده">
      <rect width="${w + 48}" height="130" rx="16" fill="#ecfdf5" stroke="#10b981" stroke-width="2.5"/>
      <rect x="${x0}" y="24" width="${barW}" height="24" rx="6" fill="#10b981" stroke="#047857" stroke-width="2"/>
      <line x1="${x0 + barW}" y1="18" x2="${x0 + barW}" y2="94" stroke="#e11d48" stroke-width="2.4" stroke-dasharray="4 3"/>
      <rect x="${x0 - 8}" y="62" width="${w + 16}" height="56" rx="8" fill="#ffffff" stroke="#059669" stroke-width="2"/>
      ${ticks.join('')}
    </svg>`;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">
        <span class="method-badge">${renderMathExprHtml('۱ cm = ۱۰ mm')}</span>
        ${drawMagnifierSvg(l)}
      </div>
      <div class="i5-choice-grid-2">${l.choices
        .map(
          (c) => `<button type="button" class="word-choice-btn ${pickedId === c.id ? 'is-selected' : ''}" data-pick="${c.id}">${c.label}</button>`,
        )
        .join('')}</div>
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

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
