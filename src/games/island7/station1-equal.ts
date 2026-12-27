/**
 * Island 7, Station 1 — کارگاه قسمت‌های مساوی (5 levels).
 * Identify equal vs unequal divisions and interactively slice circle, rect, or strip into 2..6 equal parts.
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI7StationStars,
  evaluateI7Attempt,
  generateI7S1Levels,
  getI7S1Hint,
  getIsland7StationMeta,
  isEqualPartsCount,
  type CutShapeKind,
  type I7S1Level,
} from './logic.js';

export interface Island7StationMountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onBackToHub: () => void;
  readonly onStationComplete: (stars: 1 | 2 | 3) => void;
}

export function drawDividedSvg(
  shape: CutShapeKind,
  parts: number,
  equal: boolean,
  fills: readonly boolean[] = [],
  interactive = false,
): string {
  const safeP = Math.max(1, Math.min(6, parts));
  if (shape === 'circle') {
    const cx = 80;
    const cy = 80;
    const r = 64;
    if (safeP === 1) {
      return `<svg viewBox="0 0 160 160" class="i7-frac-svg"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fef3c7" stroke="#92400e" stroke-width="3"/></svg>`;
    }
    if (!equal) {
      // Deliberately unequal chord/offset lines so equal vs unequal is crystal clear!
      const cuts = safeP === 2
        ? `<line x1="22" y1="54" x2="138" y2="54" stroke="#92400e" stroke-width="3"/>`
        : `<line x1="22" y1="48" x2="138" y2="48" stroke="#92400e" stroke-width="3"/><line x1="20" y1="96" x2="140" y2="96" stroke="#92400e" stroke-width="3"/>`;
      return `<svg viewBox="0 0 160 160" class="i7-frac-svg"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fde68a" stroke="#92400e" stroke-width="3"/>${cuts}</svg>`;
    }
    const wedges: string[] = [];
    for (let i = 0; i < safeP; i++) {
      const a0 = ((i * 360) / safeP - 90) * (Math.PI / 180);
      const a1 = (((i + 1) * 360) / safeP - 90) * (Math.PI / 180);
      const x0 = (cx + r * Math.cos(a0)).toFixed(1);
      const y0 = (cy + r * Math.sin(a0)).toFixed(1);
      const x1 = (cx + r * Math.cos(a1)).toFixed(1);
      const y1 = (cy + r * Math.sin(a1)).toFixed(1);
      const fill = fills[i] ? '#ec4899' : '#fef3c7';
      const cls = interactive ? 'i7-frac-slice' : '';
      const attr = interactive ? `data-slice="${i}" role="button" tabindex="0" aria-label="برش ${toPersianDigits(i + 1)}"` : '';
      wedges.push(`<path class="${cls}" ${attr} d="M${cx},${cy} L${x0},${y0} A${r},${r} 0 0,1 ${x1},${y1} Z" fill="${fill}" stroke="#92400e" stroke-width="2.6"/>`);
    }
    return `<svg viewBox="0 0 160 160" class="i7-frac-svg">${wedges.join('')}</svg>`;
  }

  const h = shape === 'strip' ? 48 : 88;
  const w = 180;
  const x0 = 10;
  const y0 = shape === 'strip' ? 26 : 16;
  const vh = shape === 'strip' ? 100 : 120;
  const widths: number[] = [];
  if (equal) {
    for (let i = 0; i < safeP; i++) widths.push(w / safeP);
  } else {
    const raw = safeP === 2 ? [0.28, 0.72] : safeP === 3 ? [0.2, 0.55, 0.25] : [0.15, 0.42, 0.18, 0.25];
    for (const frac of raw.slice(0, safeP)) widths.push(frac * w);
  }
  let curX = x0;
  const rects = widths.map((rw, i) => {
    const fill = fills[i] ? '#ec4899' : '#fef3c7';
    const cls = interactive ? 'i7-frac-slice' : '';
    const attr = interactive ? `data-slice="${i}" role="button" tabindex="0" aria-label="قسمت ${toPersianDigits(i + 1)}"` : '';
    const out = `<rect class="${cls}" ${attr} x="${curX.toFixed(1)}" y="${y0}" width="${rw.toFixed(1)}" height="${h}" fill="${fill}" stroke="#92400e" stroke-width="2.6"/>`;
    curX += rw;
    return out;
  });
  return `<svg viewBox="0 0 200 ${vh}" class="i7-frac-svg">${rects.join('')}</svg>`;
}

export function mountI7Station1(options: Island7StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland7StationMeta(1);

  let levels = generateI7S1Levels(createSessionSeed('island7-s1'));
  let levelIdx = 0;
  let pickedFirst: boolean | null = null;
  let parts = 2;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I7S1Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    pickedFirst = null;
    parts = 2;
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
      return getI7S1Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI7S1Levels(createSessionSeed('island7-s1'));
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
      const stars = computeI7StationStars(levels.length, totalMistakes);
      onStationComplete(stars);
      shell.showCelebration({
        stars,
        title: 'استاد تقسیم مساوی!',
        message: 'حالا فرق برش مساوی و نامساوی را دقیق می‌شناسی و عالی برش می‌زنی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok =
      l.mode === 'identify-equal'
        ? pickedFirst === Boolean(l.equalIsFirst)
        : isEqualPartsCount(parts, l.targetParts);
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 7, correct: ok, usedHint });
    const ev = evaluateI7Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'آفرین! دقیق و مساوی تقسیم کردی!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI7S1Hint(l));
      feedback = 'به راهنمای بالای صفحه نگاه کن!';
    } else {
      feedback = l.mode === 'identify-equal' ? 'اندازهٔ همهٔ تکه‌ها را با چشم مقایسه کن!' : 'تعداد قسمت‌ها را دوباره با دکمه‌ها تنظیم کن!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    let body = '';
    if (l.mode === 'identify-equal') {
      const eqFirst = Boolean(l.equalIsFirst);
      body = `<div class="i7-pair-grid">
          <button type="button" class="i7-shape-btn ${pickedFirst === true ? 'is-selected' : ''}" data-pick="1">
            ${drawDividedSvg(l.shape, l.targetParts, eqFirst)}
            <span>شکل اول</span>
          </button>
          <button type="button" class="i7-shape-btn ${pickedFirst === false ? 'is-selected' : ''}" data-pick="0">
            ${drawDividedSvg(l.shape, l.targetParts, !eqFirst)}
            <span>شکل دوم</span>
          </button>
        </div>`;
    } else {
      body = `${drawDividedSvg(l.shape, parts, true)}
        <div class="i5-controls-row">
          <button type="button" class="i5-unit-btn is-secondary" data-cut="-1" ${parts <= 1 ? 'disabled' : ''}>&#x2212; برش</button>
          <span class="i5-readout-pill">${toPersianDigits(parts)} قسمت مساوی</span>
          <button type="button" class="i5-unit-btn" data-cut="1" ${parts >= 6 ? 'disabled' : ''}>+ برش</button>
        </div>`;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">${body}</div>
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedFirst = b.dataset['pick'] === '1';
        sfx.playClick();
        render();
      }),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-cut]').forEach((b) =>
      b.addEventListener('click', () => {
        const next = Math.max(1, Math.min(6, parts + Number(b.dataset['cut'])));
        if (next !== parts) {
          parts = next;
          sfx.playBeadMove(parts);
          render();
        }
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
