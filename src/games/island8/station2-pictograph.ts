/**
 * Island 8, Station 2 — نمودار تصویری زنده (5 levels).
 * Supports scale 1, 2, and 10 (including half-icon = 5, aligned with Chapter 8 p. 137!).
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI8StationStars,
  evaluateI8Attempt,
  generateI8S2Levels,
  getI8S2Hint,
  getIsland8StationMeta,
  iconCountForValue,
  type I8S2Level,
} from './logic.js';
import type { Island8StationMountOptions } from './station1-tally.js';

type PictoKind = 'bird' | 'house' | 'tree' | 'star';

function pictoKindForLabel(label: string): PictoKind {
  if (/کبوتر|گنجشک|پرستو|پرنده/.test(label)) return 'bird';
  if (/خیابان|خانه/.test(label)) return 'house';
  if (/بوستان|درخت/.test(label)) return 'tree';
  return 'star';
}

function drawPictoIcon(color: string, half: boolean, kind: PictoKind): string {
  const shape =
    kind === 'bird'
      ? `<path d="M5 17c2-6 8-10 15-8 2-2 4-2 5-1l-3 3c-1 5-6 9-12 9-3 0-5-1-5-3z" fill="${color}" stroke="#1e293b" stroke-width="1.5" stroke-linejoin="round"/><path d="M11 13c2-2 5-2 6 0" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/><circle cx="19" cy="11" r="1.2" fill="#0f172a"/>`
      : kind === 'tree'
        ? `<rect x="12" y="18" width="4" height="7" rx="1" fill="#78350f"/><circle cx="14" cy="12" r="8" fill="${color}" stroke="#1e293b" stroke-width="1.5"/>`
        : kind === 'house'
          ? `<path d="M14 3l11 9h-3v12H6V12H3L14 3z" fill="${color}" stroke="#1e293b" stroke-width="1.5" stroke-linejoin="round"/>`
          : `<path d="M14 3l3.2 6.5 7.2 1-5.2 5 1.2 7.2L14 19.2 7.6 22.7l1.2-7.2-5.2-5 7.2-1L14 3z" fill="${color}" stroke="#1e293b" stroke-width="1.4" stroke-linejoin="round"/>`;

  const lbl = half ? 'نیم‌شکل' : kind === 'bird' ? 'پرنده' : kind === 'tree' ? 'درخت' : kind === 'house' ? 'خانه' : 'شکل';
  if (half) {
    const cid = `hc-${kind}-${color.slice(1)}`;
    return `<svg viewBox="0 0 28 28" width="26" height="26" aria-label="${lbl}">
      <defs><clipPath id="${cid}"><rect x="0" y="0" width="14" height="28"/></clipPath></defs>
      <g opacity="0.22">${shape}</g>
      <g clip-path="url(#${cid})">${shape}</g>
      <line x1="14" y1="3" x2="14" y2="25" stroke="#475569" stroke-width="1.2" stroke-dasharray="2 2"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 28 28" width="26" height="26" aria-label="${lbl}">${shape}</svg>`;
}

export function mountI8Station2(options: Island8StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland8StationMeta(2);

  let levels = generateI8S2Levels(createSessionSeed('island8-s2'));
  let levelIdx = 0;
  let placed = new Map<string, number>();
  let pickedNum: number | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I8S2Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    placed = new Map<string, number>();
    for (const c of getLevel().cats) placed.set(c.id, 0);
    pickedNum = null;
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
      return getI8S2Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI8S2Levels(createSessionSeed('island8-s2'));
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
        title: 'طراح نمودار تصویری!',
        message: 'همهٔ نمودارهای تصویری با مقیاس‌های ۱، ۲ و ۱۰ را دقیق ساختی و خواندی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok =
      l.mode === 'build-picto'
        ? l.cats.every((c) => (placed.get(c.id) ?? 0) === Math.round(c.count / l.scale))
        : pickedNum === l.correctNum;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 8, correct: ok, usedHint });
    const ev = evaluateI8Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'آفرین! نمودار تصویری دقیقاً درست است!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI8S2Hint(l));
      feedback = 'راهنمای بالای صفحه کمکت می‌کند!';
    } else {
      feedback = 'به کلید راهنمای هر شکل (مقیاس نمودار) دوباره دقت کن!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    const legend = `هر شکل کامل = ${toPersianDigits(l.scale)} تا${l.scale === 10 && l.mode === 'read-picto' ? ' | نیم‌شکل = ۵ تا' : ''}`;

    const rows = l.cats
      .map((c) => {
        const kind = pictoKindForLabel(c.label);
        if (l.mode === 'build-picto') {
          const n = placed.get(c.id) ?? 0;
          const icons = Array.from({ length: n }, () => drawPictoIcon(c.color, false, kind)).join('');
          return `<div class="i8-picto-row">
            <div><strong>${c.label}</strong><br/><small>هدف: ${toPersianDigits(c.count)}</small></div>
            <div class="i8-picto-icons">${icons || '<small style="color:#94a3b8;">خالی</small>'}</div>
            <div class="i5-stepper-row">
              <button type="button" class="i5-step-btn" data-pd="${c.id}:-1" aria-label="کم کردن شکل">&#x2212;</button>
              <button type="button" class="i5-step-btn" data-pd="${c.id}:1" aria-label="افزودن شکل">+</button>
            </div>
          </div>`;
        }
        const ic = iconCountForValue(c.count, l.scale);
        const icons =
          Array.from({ length: ic.full }, () => drawPictoIcon(c.color, false, kind)).join('') +
          (ic.half ? drawPictoIcon(c.color, true, kind) : '');
        return `<div class="i8-picto-row">
          <strong>${c.label}</strong>
          <div class="i8-picto-icons">${icons}</div>
          <span class="method-badge">؟</span>
        </div>`;
      })
      .join('');

    const choices =
      l.mode === 'read-picto' && l.choices
        ? `<div class="choice-grid">${l.choices
            .map((n) => `<button type="button" class="choice-tile ${pickedNum === n ? 'is-selected' : ''}" data-pick="${n}">${toPersianDigits(n)}</button>`)
            .join('')}</div>`
        : '';

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">
        <span class="method-badge">${legend}</span>
        ${rows}
      </div>
      ${choices}
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelectorAll<HTMLButtonElement>('[data-pd]').forEach((b) =>
      b.addEventListener('click', () => {
        const [id = '', dStr = '0'] = (b.dataset['pd'] ?? '').split(':');
        const next = Math.max(0, Math.min(8, (placed.get(id) ?? 0) + Number(dStr)));
        placed.set(id, next);
        sfx.playBeadMove(next);
        render();
      }),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedNum = Number(b.dataset['pick']);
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
