/**
 * Island 5, Station 3 — کارگاه خط‌کش سانتی‌متری (6 levels).
 * Interactive SVG centimeter ruler with align-to-zero guardrail, reading, and line drawing.
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  checkRulerAlignment,
  computeI5StationStars,
  evaluateI5Attempt,
  generateI5S3Levels,
  getI5S3Hint,
  getIsland5StationMeta,
  type I5S3Level,
} from './logic.js';
import type { Island5StationMountOptions } from './station1-units.js';

export function mountI5Station3(options: Island5StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland5StationMeta(3);

  let levels = generateI5S3Levels(createSessionSeed('island5-s3'));
  let levelIdx = 0;
  let startCm = 0;
  let drawnCm = 0;
  let pickedNum: number | null = null;
  let pickedId: string | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I5S3Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    const l = getLevel();
    startCm = l.startOffsetCm;
    drawnCm = 0;
    pickedNum = null;
    pickedId = null;
    mistakes = 0;
    usedHint = false;
    feedback = '';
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
    onSoundToggle: (e) => store.setSoundEnabled(e),
    onHintRequest: () => {
      usedHint = true;
      return getI5S3Hint(getLevel(), startCm);
    },
  });

  const restart = (): void => {
    levels = generateI5S3Levels(createSessionSeed('island5-s3'));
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
        title: 'استاد خط‌کش سانتی‌متری!',
        message: 'حالا همیشه از صفر شروع می‌کنی و طول‌ها را با دقت می‌خوانی و می‌کشی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    let ok = false;
    if (l.mode === 'draw-line') {
      ok = drawnCm === l.lengthCm;
    } else {
      const align = checkRulerAlignment(startCm, l.lengthCm);
      if (!align.alignedAtZero) {
        totalMistakes++;
        mistakes++;
        sfx.playGentleHint();
        feedback = align.startedAtOne
          ? 'دقت کن! لبهٔ جسم روی ۱ است؛ اندازه‌گیری همیشه از «صفر» خط‌کش شروع می‌شود!'
          : 'اول لبهٔ جسم را دقیقاً روی «۰» خط‌کش تراز کن!';
        const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
        if (fb) fb.textContent = feedback;
        return;
      }
      ok = l.mode === 'between-cm' ? pickedId === l.correctId : pickedNum === l.lengthCm;
    }

    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 5, correct: ok, usedHint });
    const ev = evaluateI5Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'دقیق و عالی! کار با خط‌کش را مثل یک مهندس بلدی!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI5S3Hint(l, startCm));
      feedback = 'به عدد انتهای خط یا راهنمای بالا نگاه کن!';
    } else {
      feedback =
        l.mode === 'draw-line'
          ? drawnCm < l.lengthCm
            ? 'خط هنوز کوتاه‌تر از اندازهٔ خواسته‌شده است!'
            : 'خط از اندازهٔ خواسته‌شده بلندتر شده است!'
          : 'شمارهٔ روی خط‌کش در انتهای جسم را دوباره بررسی کن!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const drawRulerSvg = (l: I5S3Level): string => {
    const x0 = 24;
    const cmPx = 30;
    const totalCm = 12;
    const ticks: string[] = [];

    for (let cm = 0; cm <= totalCm; cm++) {
      const tx = x0 + cm * cmPx;
      ticks.push(`<line x1="${tx}" y1="68" x2="${tx}" y2="90" stroke="${cm === 0 ? '#0284c7' : '#1e293b'}" stroke-width="${cm === 0 ? 3 : 2}"/>`);
      ticks.push(`<text x="${tx}" y="109" text-anchor="middle" class="i5-ruler-num" fill="${cm === 0 ? '#0284c7' : '#1e293b'}">${toPersianDigits(cm)}</text>`);
      if (cm < totalCm) {
        for (let mm = 1; mm < 10; mm++) {
          const mx = tx + mm * (cmPx / 10);
          ticks.push(`<line x1="${mx.toFixed(1)}" y1="68" x2="${mx.toFixed(1)}" y2="${mm === 5 ? 82 : 76}" stroke="#64748b" stroke-width="1"/>`);
        }
      }
    }

    const activeX = x0 + startCm * cmPx;
    const activeW = (l.mode === 'draw-line' ? drawnCm : l.lengthCm) * cmPx;
    const bar =
      l.mode === 'draw-line'
        ? `<line x1="${x0}" y1="42" x2="${x0 + activeW}" y2="42" stroke="#e11d48" stroke-width="8" stroke-linecap="round"/>
           <circle cx="${x0 + activeW}" cy="42" r="7" fill="#fbbf24" stroke="#b45309" stroke-width="2"/>`
        : `<rect x="${activeX}" y="28" width="${activeW - 16}" height="20" rx="5" fill="#fbbf24" stroke="#b45309" stroke-width="2"/>
           <polygon points="${activeX + activeW - 16},28 ${activeX + activeW},38 ${activeX + activeW - 16},48" fill="#fde68a" stroke="#b45309" stroke-width="2"/>`;

    const startGuide = `<line x1="${x0}" y1="16" x2="${x0}" y2="68" stroke="#0284c7" stroke-width="2" stroke-dasharray="4 3"/>`;
    return `<svg viewBox="0 0 408 130" class="i5-svg-board" role="img" aria-label="خط‌کش سانتی‌متری تعاملی از صفر تا ۱۲">
      <rect width="408" height="130" rx="16" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
      ${startGuide}
      ${bar}
      <rect x="10" y="68" width="388" height="50" rx="8" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/>
      ${ticks.join('')}
    </svg>`;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    let controls = '';
    if (l.mode === 'align-and-read') {
      controls = `<div class="i5-controls-row">
        <button type="button" class="i5-unit-btn is-secondary" data-shift="-1" ${startCm <= 0 ? 'disabled' : ''}>← حرکت به صفر</button>
        <span class="i5-readout-pill">شروع از: ${toPersianDigits(startCm)}</span>
        <button type="button" class="i5-unit-btn is-blue" data-align0="1">تراز روی صفر</button>
      </div>`;
    } else if (l.mode === 'draw-line') {
      controls = `<div class="i5-controls-row">
        <button type="button" class="i5-unit-btn is-secondary" data-draw-d="-1" ${drawnCm <= 0 ? 'disabled' : ''}>−۱ سانتی‌متر</button>
        <span class="i5-readout-pill">طول خط: ${toPersianDigits(drawnCm)} سانتی‌متر</span>
        <button type="button" class="i5-unit-btn is-green" data-draw-d="1" ${drawnCm >= 12 ? 'disabled' : ''}>+۱ سانتی‌متر</button>
      </div>`;
    }

    let choicesHtml = '';
    if (l.mode === 'between-cm' && l.rangeChoices) {
      choicesHtml = `<div class="word-choice-grid">${l.rangeChoices
        .map(
          (c) => `<button type="button" class="word-choice-btn ${pickedId === c.id ? 'is-selected' : ''}" data-pick-id="${c.id}">${c.label}</button>`,
        )
        .join('')}</div>`;
    } else if (l.choices) {
      choicesHtml = `<div class="choice-grid">${l.choices
        .map(
          (n) => `<button type="button" class="choice-tile i5-cm-choice ${pickedNum === n ? 'is-selected' : ''}" data-pick-n="${n}">${toPersianDigits(n)} <small>سانتی‌متر</small></button>`,
        )
        .join('')}</div>`;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">${drawRulerSvg(l)}${controls}</div>
      ${choicesHtml}
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelector('[data-shift]')?.addEventListener('click', () => {
      startCm = Math.max(0, startCm - 1);
      sfx.playBeadMove(startCm);
      render();
    });
    wrap.querySelector('[data-align0]')?.addEventListener('click', () => {
      startCm = 0;
      sfx.playBeadMove(0);
      feedback = 'عالی! حالا لبهٔ مداد دقیقاً روی صفر است؛ طولش را انتخاب کن!';
      render();
    });
    wrap.querySelectorAll<HTMLButtonElement>('[data-draw-d]').forEach((b) =>
      b.addEventListener('click', () => {
        const d = Number(b.dataset['drawD']);
        drawnCm = Math.max(0, Math.min(12, drawnCm + d));
        sfx.playBeadMove(drawnCm);
        render();
      }),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-pick-n]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedNum = Number(b.dataset['pickN']);
        sfx.playClick();
        render();
      }),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-pick-id]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedId = b.dataset['pickId'] ?? null;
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
