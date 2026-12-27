/**
 * Island 6, Station 1 — دوئل مقایسهٔ اعداد سه‌رقمی (5 levels).
 * Side-by-side base-10 block visualization with step-by-step hundreds -> tens -> ones comparison.
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI6StationStars,
  evaluateI6Attempt,
  generateI6S1Levels,
  getI6S1Hint,
  getIsland6StationMeta,
  splitHTO,
  type CompareSign,
  type I6S1Level,
} from './logic.js';

export interface Island6StationMountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onBackToHub: () => void;
  readonly onStationComplete: (stars: 1 | 2 | 3) => void;
}

function drawBlocksMini(n: number): string {
  const { h, t, o } = splitHTO(n);
  const hs = h > 0 ? `<span class="i6-tok-group">${Array.from({ length: h }, () => `<span class="i6-tok-h" title="صدتایی"></span>`).join('')}</span>` : '';
  const ts = t > 0 ? `<span class="i6-tok-group">${Array.from({ length: t }, () => `<span class="i6-tok-t" title="ده‌تایی"></span>`).join('')}</span>` : '';
  const os = o > 0 ? `<span class="i6-tok-group">${Array.from({ length: o }, () => `<span class="i6-tok-o" title="یکی"></span>`).join('')}</span>` : '';
  return `<div class="i6-tray-tokens i6-grouped-tokens" dir="ltr">${hs}${ts}${os}</div>`;
}

export function mountI6Station1(options: Island6StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland6StationMeta(1);

  let levels = generateI6S1Levels(createSessionSeed('island6-s1'));
  let levelIdx = 0;
  let picked: CompareSign | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I6S1Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    picked = null;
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
      return getI6S1Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI6S1Levels(createSessionSeed('island6-s1'));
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
        title: 'قهرمان مقایسهٔ سه‌رقمی‌ها!',
        message: 'حالا خیلی سریع از صدگان به دهگان و یکان مقایسه می‌کنی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok = picked === l.expected.sign;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 6, correct: ok, usedHint });
    const ev = evaluateI6Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'آفرین! علامت مقایسه کاملاً درست است!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI6S1Hint(l));
      feedback = 'به راهنمای بالای صفحه نگاه کن!';
    } else {
      feedback = 'اول صدگان‌ها را ببین؛ اگر مساوی بودند برو سراغ دهگان و بعد یکان!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    const signs: CompareSign[] = ['<', '=', '>'];
    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">
        <div class="i6-compare-arena">
          <div class="i6-compare-row" dir="ltr">
            <div class="i6-num-panel">
              <span class="i6-num-badge">${toPersianDigits(l.a)}</span>
              ${drawBlocksMini(l.a)}
            </div>
            <div class="i6-sign-col">
              <div class="i6-sign-circle ${picked ? 'is-filled' : ''}" aria-live="polite">${picked ?? '؟'}</div>
              <small class="i6-dir-note" dir="rtl">(مقایسه از چپ به راست)</small>
            </div>
            <div class="i6-num-panel">
              <span class="i6-num-badge">${toPersianDigits(l.b)}</span>
              ${drawBlocksMini(l.b)}
            </div>
          </div>
          <div class="i6-sign-row" dir="ltr">
            ${signs.map((s) => `<button type="button" class="i6-sign-btn ${picked === s ? 'is-selected' : ''}" data-sign="${s}" aria-label="علامت ${s}">${s}</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelectorAll<HTMLButtonElement>('[data-sign]').forEach((b) =>
      b.addEventListener('click', () => {
        picked = (b.dataset['sign'] as CompareSign) ?? null;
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
