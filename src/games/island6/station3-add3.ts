/**
 * Island 6, Station 3 — کارگاه جمع سه‌رقمی ستونی (6 levels).
 * Strict anti-spoiler rule: result boxes below the bar stay "□" until the child solves correctly!
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI6StationStars,
  evaluateI6Attempt,
  generateI6S3Levels,
  getI6S3Hint,
  getIsland6StationMeta,
  splitHTO,
  type I6S3Level,
} from './logic.js';
import type { Island6StationMountOptions } from './station1-compare.js';

export function mountI6Station3(options: Island6StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland6StationMeta(3);

  let levels = generateI6S3Levels(createSessionSeed('island6-s3'));
  let levelIdx = 0;
  let picked: number | null = null;
  let revealed = false;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I6S3Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    picked = null;
    revealed = false;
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
      return getI6S3Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI6S3Levels(createSessionSeed('island6-s3'));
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
      }, 850);
    } else {
      const stars = computeI6StationStars(levels.length, totalMistakes);
      onStationComplete(stars);
      shell.showCelebration({
        stars,
        title: 'استاد جمع‌های سه‌رقمی!',
        message: 'همهٔ جمع‌های ساده، انتقالی و صفر در دهگان را عالی حل کردی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok = picked === l.info.total;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 6, correct: ok, usedHint });
    const ev = evaluateI6Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      revealed = true;
      feedback = 'هورا! جمع ستونی را دقیق حساب کردی!';
      render();
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI6S3Hint(l));
      feedback = 'به راهنمای بالای صفحه نگاه کن!';
    } else {
      feedback = 'از ستون یکان به دهگان و صدگان دوباره جمع بزن (حواست به انتقال‌ها باشد)!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    const pa = splitHTO(l.a);
    const pb = splitHTO(l.b);
    const ps = splitHTO(l.info.total);

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">
        <span class="method-badge">${l.tag}</span>
        <div class="i6-col-table" aria-label="جدول جمع ستونی سه‌رقمی">
          <span class="i6-col-spacer" aria-hidden="true"></span>
          <span class="i6-col-head is-c2">صدگان</span>
          <span class="i6-col-head is-c3">دهگان</span>
          <span class="i6-col-head is-c4">یکان</span>

          <span></span>
          <span class="i6-carry-row">${l.info.carryToHundred > 0 ? `+${toPersianDigits(1)}` : ''}</span>
          <span class="i6-carry-row">${l.info.carryToTen > 0 ? `+${toPersianDigits(1)}` : ''}</span>
          <span class="i6-carry-row"></span>

          <span></span>
          <span class="i6-col-digit">${toPersianDigits(pa.h)}</span>
          <span class="i6-col-digit">${toPersianDigits(pa.t)}</span>
          <span class="i6-col-digit">${toPersianDigits(pa.o)}</span>

          <span class="i6-col-op">+</span>
          <span class="i6-col-digit">${toPersianDigits(pb.h)}</span>
          <span class="i6-col-digit">${toPersianDigits(pb.t)}</span>
          <span class="i6-col-digit">${toPersianDigits(pb.o)}</span>

          <div class="i6-col-line"></div>

          <span></span>
          <span class="i6-col-ans ${revealed ? 'is-revealed' : ''}">${revealed ? toPersianDigits(ps.h) : '□'}</span>
          <span class="i6-col-ans ${revealed ? 'is-revealed' : ''}">${revealed ? toPersianDigits(ps.t) : '□'}</span>
          <span class="i6-col-ans ${revealed ? 'is-revealed' : ''}">${revealed ? toPersianDigits(ps.o) : '□'}</span>
        </div>
      </div>
      <div class="choice-grid">${l.choices
        .map(
          (n) => `<button type="button" class="choice-tile ${picked === n ? 'is-selected' : ''}" data-pick="${n}">${toPersianDigits(n)}</button>`,
        )
        .join('')}</div>
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) =>
      b.addEventListener('click', () => {
        picked = Number(b.dataset['pick']);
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
