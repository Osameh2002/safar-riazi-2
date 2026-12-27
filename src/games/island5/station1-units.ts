/**
 * Island 5, Station 1 — واحدهای غیراستاندارد (5 levels).
 * Tactile alignment of paperclips, erasers, and linking cubes along a shared baseline.
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI5StationStars,
  evaluateI5Attempt,
  generateI5S1Levels,
  getI5S1Hint,
  getIsland5StationMeta,
  OBJECT_LABELS,
  UNIT_LABELS,
  type I5S1Level,
  type MeasureObjectKind,
  type NonStandardUnit,
} from './logic.js';

export interface Island5StationMountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onBackToHub: () => void;
  readonly onStationComplete: (stars: 1 | 2 | 3) => void;
}

function drawObjectSvg(kind: MeasureObjectKind, startX: number, width: number, y: number): string {
  if (kind === 'comb') {
    const teeth: string[] = [];
    for (let tx = 8; tx < width - 8; tx += 12) {
      teeth.push(`<line x1="${startX + tx}" y1="${y + 12}" x2="${startX + tx}" y2="${y + 28}" stroke="#db2777" stroke-width="3.2" stroke-linecap="round"/>`);
    }
    return `<rect x="${startX}" y="${y}" width="${width}" height="14" rx="7" fill="#ec4899" stroke="#9d174d" stroke-width="2"/>${teeth.join('')}`;
  }
  if (kind === 'straw') {
    return `<rect x="${startX}" y="${y + 6}" width="${width}" height="16" rx="8" fill="#38bdf8" stroke="#0369a1" stroke-width="2"/>
      <path d="M${startX + 18},${y + 6} l8,16 M${startX + 46},${y + 6} l8,16 M${startX + 74},${y + 6} l8,16 M${startX + 102},${y + 6} l8,16" stroke="#e0f2fe" stroke-width="4"/>`;
  }
  if (kind === 'pen') {
    return `<rect x="${startX}" y="${y + 4}" width="${width - 18}" height="20" rx="6" fill="#2563eb" stroke="#1e3a8a" stroke-width="2"/>
      <polygon points="${startX + width - 18},${y + 6} ${startX + width},${y + 14} ${startX + width - 18},${y + 22}" fill="#e2e8f0" stroke="#475569" stroke-width="1.5"/>
      <rect x="${startX + 8}" y="${y + 2}" width="26" height="5" rx="2.5" fill="#93c5fd"/>`;
  }
  // pencil
  return `<rect x="${startX}" y="${y + 4}" width="18" height="20" rx="4" fill="#fb7185" stroke="#be123c" stroke-width="2"/>
    <rect x="${startX + 18}" y="${y + 4}" width="${width - 42}" height="20" fill="#fbbf24" stroke="#b45309" stroke-width="2"/>
    <polygon points="${startX + width - 24},${y + 4} ${startX + width},${y + 14} ${startX + width - 24},${y + 24}" fill="#fde68a" stroke="#b45309" stroke-width="2"/>
    <polygon points="${startX + width - 8},${y + 11} ${startX + width},${y + 14} ${startX + width - 8},${y + 17}" fill="#1e293b"/>`;
}

function drawUnitSvg(unit: NonStandardUnit, x: number, y: number, w: number): string {
  if (unit === 'clip') {
    return `<rect x="${x + 2}" y="${y + 6}" width="${w - 4}" height="18" rx="9" fill="none" stroke="#64748b" stroke-width="4"/>
      <rect x="${x + 9}" y="${y + 11}" width="${w - 18}" height="8" rx="4" fill="none" stroke="#94a3b8" stroke-width="2.6"/>`;
  }
  if (unit === 'eraser') {
    return `<rect x="${x + 1}" y="${y + 4}" width="${w - 2}" height="22" rx="6" fill="#fda4af" stroke="#e11d48" stroke-width="2"/>
      <rect x="${x + 1}" y="${y + 4}" width="${Math.max(10, Math.round(w * 0.36))}" height="22" rx="5" fill="#93c5fd" stroke="#1d4ed8" stroke-width="2"/>`;
  }
  return `<rect x="${x + 1}" y="${y + 2}" width="${w - 2}" height="26" rx="6" fill="#34d399" stroke="#047857" stroke-width="2"/>
    <circle cx="${x + w / 2}" cy="${y + 15}" r="5" fill="#a7f3d0" stroke="#047857" stroke-width="1.5"/>`;
}

export function mountI5Station1(options: Island5StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland5StationMeta(1);

  let levels = generateI5S1Levels(createSessionSeed('island5-s1'));
  let levelIdx = 0;
  let placed = 0;
  let pickedId: string | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I5S1Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    placed = 0;
    pickedId = null;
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
      return getI5S1Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI5S1Levels(createSessionSeed('island5-s1'));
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
        title: 'استاد اندازه‌گیری با واحدهای ساده!',
        message: 'فهمیدی با گیره، پاک‌کن و چینه چطور طول اشیا را دقیق کنار هم مقایسه کنی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok = l.mode === 'count-units' ? placed === l.span.exactUnits : pickedId === l.correctId;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 5, correct: ok, usedHint });
    const ev = evaluateI5Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'آفرین! دقیق و تمیز اندازه گرفتی!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI5S1Hint(l));
      feedback = 'به راهنمای بالای صفحه نگاه کن و دوباره امتحان کن!';
    } else {
      feedback =
        l.mode === 'count-units'
          ? placed < l.span.exactUnits
            ? 'هنوز کمی جا خالی مانده؛ یک واحد دیگر اضافه کن!'
            : 'واحدها از سر جسم جلوتر رفته‌اند؛ یکی بردار!'
          : 'واحدها را تا انتهای جسم بچین و دوباره گزینهٔ درست را انتخاب کن!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const renderBoard = (l: I5S1Level): string => {
    const startX = 24;
    if (l.mode === 'why-different') {
      const clips = Array.from({ length: 6 }, (_, i) => drawUnitSvg('clip', startX + i * 40, 62, 40)).join('');
      const erasers = Array.from({ length: 3 }, (_, i) => drawUnitSvg('eraser', startX + i * 80, 102, 80)).join('');
      return `<svg viewBox="0 0 320 144" class="i5-svg-board" role="img" aria-label="مقایسه ۶ گیره و ۳ پاک‌کن برای یک مداد">
        <rect width="320" height="144" rx="16" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
        <line x1="${startX}" y1="14" x2="${startX}" y2="132" stroke="#d81b60" stroke-width="2.5" stroke-dasharray="4 3"/>
        ${drawObjectSvg('pencil', startX, 240, 22)}
        ${clips}
        ${erasers}
      </svg>`;
    }

    const unitsSvg = Array.from({ length: placed }, (_, i) =>
      drawUnitSvg(l.unit, startX + i * l.unitPx, 78, l.unitPx),
    ).join('');
    const maxW = Math.max(360, startX + Math.max(l.objectPx, placed * l.unitPx) + 32);
    return `<svg viewBox="0 0 ${maxW} 130" class="i5-svg-board" role="img" aria-label="تراز ${OBJECT_LABELS[l.objectKind]} با ${UNIT_LABELS[l.unit]}">
      <rect width="${maxW}" height="130" rx="16" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
      <line x1="${startX}" y1="16" x2="${startX}" y2="116" stroke="#d81b60" stroke-width="2.5" stroke-dasharray="4 3"/>
      ${drawObjectSvg(l.objectKind, startX, l.objectPx, 28)}
      <line x1="${startX}" y1="68" x2="${maxW - 20}" y2="68" stroke="#cbd5e1" stroke-width="1.5"/>
      ${unitsSvg}
    </svg>`;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    const maxUnits = Math.max(l.span.upper + 2, 7);

    const unitControls =
      l.mode !== 'why-different'
        ? `<div class="i5-controls-row">
            <button type="button" class="i5-unit-btn is-secondary" data-unit-d="-1" ${placed <= 0 ? 'disabled' : ''}>&#x2212; برداشتن ${UNIT_LABELS[l.unit]}</button>
            <span class="i5-readout-pill">${toPersianDigits(placed)} ${UNIT_LABELS[l.unit]}</span>
            <button type="button" class="i5-unit-btn" data-unit-d="1" ${placed >= maxUnits ? 'disabled' : ''}>+ گذاشتن ${UNIT_LABELS[l.unit]}</button>
          </div>`
        : '';

    const choicesHtml = l.choices
      ? `<div class="word-choice-grid">${l.choices
          .map(
            (c) => `<button type="button" class="word-choice-btn ${pickedId === c.id ? 'is-selected' : ''}" data-pick="${c.id}">${c.label}</button>`,
          )
          .join('')}</div>`
      : '';

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">${renderBoard(l)}${unitControls}</div>
      ${choicesHtml}
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelectorAll<HTMLButtonElement>('[data-unit-d]').forEach((b) =>
      b.addEventListener('click', () => {
        const d = Number(b.dataset['unitD']);
        const next = Math.max(0, Math.min(maxUnits, placed + d));
        if (next !== placed) {
          placed = next;
          sfx.playBeadMove(placed);
          render();
        }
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
