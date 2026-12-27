/**
 * Island 8, Station 3 — سازندهٔ نمودار ستونی (6 levels).
 * Vertical stacked-square bar chart with step scales 1, 2, and 5!
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI8StationStars,
  evaluateI8Attempt,
  generateI8S3Levels,
  getI8S3Hint,
  getIsland8StationMeta,
  type I8S3Level,
} from './logic.js';
import type { Island8StationMountOptions } from './station1-tally.js';

export function mountI8Station3(options: Island8StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland8StationMeta(3);

  let levels = generateI8S3Levels(createSessionSeed('island8-s3'));
  let levelIdx = 0;
  let heights = new Map<string, number>();
  let pickedId: string | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I8S3Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    const l = getLevel();
    heights = new Map<string, number>();
    for (const c of l.cats) {
      heights.set(c.id, l.mode === 'read-bar' ? Math.round(c.count / l.stepScale) : 0);
    }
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
      return getI8S3Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI8S3Levels(createSessionSeed('island8-s3'));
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
      const stars = computeI8StationStars(levels.length, totalMistakes);
      onStationComplete(stars);
      shell.showCelebration({
        stars,
        title: 'استاد نمودار ستونی!',
        message: 'نمودارهای ستونی با گام‌های ۱، ۲ و ۵ را عالی ساختی و تفسیر کردی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok =
      l.mode === 'build-bar'
        ? l.cats.every((c) => (heights.get(c.id) ?? 0) === Math.round(c.count / l.stepScale))
        : pickedId === l.correctId;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 8, correct: ok, usedHint });
    const ev = evaluateI8Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'عالی! نمودار ستونی کاملاً دقیق است!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI8S3Hint(l));
      feedback = 'به راهنمای بالای صفحه نگاه کن!';
    } else {
      feedback = 'ارتفاع ستون‌ها و مقیاس هر خانه را دوباره بررسی کن!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    const dataRow =
      l.mode === 'build-bar'
        ? `<div class="i5-controls-row">${l.cats
            .map((c) => `<span class="i5-readout-pill" style="border-color:${c.color};">${c.label}: ${toPersianDigits(c.count)}</span>`)
            .join('')}</div>`
        : '';

    const cols = l.cats
      .map((c) => {
        const curH = heights.get(c.id) ?? 0;
        const cells = Array.from({ length: l.maxSquares }, (_, i) => {
          const filled = i < curH;
          return `<div class="i8-bar-cell ${filled ? 'is-filled' : ''}" style="${filled ? `background:${c.color};` : ''}" ${l.mode === 'build-bar' ? `data-bar-cell="${c.id}:${i + 1}"` : ''}></div>`;
        }).join('');
        const btns =
          l.mode === 'build-bar'
            ? `<div class="i5-stepper-row">
                <button type="button" class="i5-step-btn" data-bd="${c.id}:-1" aria-label="کوتاه کردن ${c.label}">&#x2212;</button>
                <button type="button" class="i5-step-btn" data-bd="${c.id}:1" aria-label="بلند کردن ${c.label}">+</button>
              </div>`
            : '';
        return `<div class="i8-bar-col">
          <small style="font-weight:900;color:#334155;">${toPersianDigits(curH * l.stepScale)}</small>
          <div class="i8-bar-stack">${cells}</div>
          <strong style="font-size:0.86rem;">${c.label}</strong>
          ${btns}
        </div>`;
      })
      .join('');

    const choices =
      l.mode === 'read-bar' && l.choices
        ? `<div class="i5-choice-grid-2">${l.choices
            .map((c) => `<button type="button" class="word-choice-btn ${pickedId === c.id ? 'is-selected' : ''}" data-pick="${c.id}">${c.label}</button>`)
            .join('')}</div>`
        : '';

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">
        <span class="method-badge">هر خانه = ${toPersianDigits(l.stepScale)}</span>
        ${dataRow}
        <div class="i8-bar-grid">${cols}</div>
      </div>
      ${choices}
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelectorAll<HTMLElement>('[data-bar-cell]').forEach((el) =>
      el.addEventListener('click', () => {
        const [id = '', val = '0'] = (el.getAttribute('data-bar-cell') ?? '').split(':');
        heights.set(id, Number(val));
        sfx.playBeadMove(Number(val));
        render();
      }),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-bd]').forEach((b) =>
      b.addEventListener('click', () => {
        const [id = '', d = '0'] = (b.dataset['bd'] ?? '').split(':');
        const next = Math.max(0, Math.min(l.maxSquares, (heights.get(id) ?? 0) + Number(d)));
        heights.set(id, next);
        sfx.playBeadMove(next);
        render();
      }),
    );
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
