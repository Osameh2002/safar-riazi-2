/**
 * Island 7, Station 3 — مقایسه و ترازوی کسرها (5 levels).
 * Equal-width visual fraction bars with MathML Core symbols and explicit LTR note.
 */

import { renderFractionMathML } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI7StationStars,
  evaluateI7Attempt,
  generateI7S3Levels,
  getI7S3Hint,
  getIsland7StationMeta,
  type FracSign,
  type FractionVal,
  type I7S3Level,
} from './logic.js';
import type { Island7StationMountOptions } from './station1-equal.js';

function drawFracBarSvg(f: FractionVal, color: string): string {
  const w = 144;
  const partW = w / f.den;
  const cells = Array.from({ length: f.den }, (_, i) => {
    const x = (4 + i * partW).toFixed(1);
    return `<rect x="${x}" y="6" width="${partW.toFixed(1)}" height="32" fill="${i < f.num ? color : '#f1f5f9'}" stroke="#334155" stroke-width="2"/>`;
  }).join('');
  return `<svg viewBox="0 0 152 44" dir="ltr" style="width:100%;max-width:168px;height:auto;display:block;direction:ltr;">
    ${cells}
    <line x1="4" y1="2" x2="4" y2="42" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`;
}

export function mountI7Station3(options: Island7StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland7StationMeta(3);

  let levels = generateI7S3Levels(createSessionSeed('island7-s3'));
  let levelIdx = 0;
  let picked: FracSign | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I7S3Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    picked = null;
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
      return getI7S3Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI7S3Levels(createSessionSeed('island7-s3'));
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
        title: 'ترازوی دقیق کسرها!',
        message: 'همهٔ کسرها را با نوارهای تصویری دقیق مقایسه کردی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok = picked === l.expected;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 7, correct: ok, usedHint });
    const ev = evaluateI7Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'آفرین! مقایسهٔ کسرها کاملاً درست است!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI7S3Hint(l));
      feedback = 'راهنمای بالای صفحه را ببین!';
    } else {
      feedback = 'طول قسمت رنگی دو نوار هم‌اندازه را از چپ به راست مقایسه کن!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    const signs: FracSign[] = ['<', '=', '>'];

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">
        <div class="i7-cmp-arena" dir="ltr">
          <div class="i7-cmp-card" dir="ltr">
            ${renderFractionMathML(l.left.num, l.left.den)}
            ${drawFracBarSvg(l.left, '#0284c7')}
          </div>
          <div class="i6-sign-col">
            <div class="i6-sign-circle ${picked ? 'is-filled' : ''}" aria-live="polite">${picked ?? '؟'}</div>
            <small class="i6-dir-note" dir="rtl">(از چپ به راست)</small>
          </div>
          <div class="i7-cmp-card" dir="ltr">
            ${renderFractionMathML(l.right.num, l.right.den)}
            ${drawFracBarSvg(l.right, '#ec4899')}
          </div>
        </div>
        <small class="i6-dir-note">هر دو نوار از لبهٔ چپ (خط پررنگ) شروع و مقایسه می‌شوند</small>
        <div class="i6-sign-row" dir="ltr">
          ${signs.map((s) => `<button type="button" class="i6-sign-btn ${picked === s ? 'is-selected' : ''}" data-sign="${s}" aria-label="علامت ${s}">${s}</button>`).join('')}
        </div>
      </div>
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelectorAll<HTMLButtonElement>('[data-sign]').forEach((b) =>
      b.addEventListener('click', () => {
        picked = (b.dataset['sign'] as FracSign) ?? null;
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
