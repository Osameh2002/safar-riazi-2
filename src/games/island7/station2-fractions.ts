/**
 * Island 7, Station 2 — شیرینی‌فروشی کسرها (6 levels).
 * Interactive slice painting & reading with both Persian fraction names and real MathML Core.
 */

import { renderFractionMathML, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI7StationStars,
  evaluateI7Attempt,
  fractionNameFa,
  generateI7S2Levels,
  getI7S2Hint,
  getIsland7StationMeta,
  type I7S2Level,
} from './logic.js';
import { drawDividedSvg, type Island7StationMountOptions } from './station1-equal.js';

export function mountI7Station2(options: Island7StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland7StationMeta(2);

  let levels = generateI7S2Levels(createSessionSeed('island7-s2'));
  let levelIdx = 0;
  let fills: boolean[] = [];
  let pickedKey: string | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I7S2Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    const l = getLevel();
    fills =
      l.mode === 'read-fraction'
        ? Array.from({ length: l.target.den }, (_, i) => i < l.target.num)
        : Array.from({ length: l.target.den }, () => false);
    pickedKey = null;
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
      return getI7S2Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI7S2Levels(createSessionSeed('island7-s2'));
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
      }, 680);
    } else {
      const stars = computeI7StationStars(levels.length, totalMistakes);
      onStationComplete(stars);
      shell.showCelebration({
        stars,
        title: 'قناد ماهر کسرها!',
        message: 'خواندن و ساختن کسرهای ساده را با نام فارسی و نماد کسری عالی یاد گرفتی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const paintedCount = fills.filter(Boolean).length;
    const ok =
      l.mode === 'paint-fraction'
        ? paintedCount === l.target.num
        : pickedKey === `${l.target.num}/${l.target.den}`;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 7, correct: ok, usedHint });
    const ev = evaluateI7Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = `آفرین! دقیقاً ${fractionNameFa(l.target.num, l.target.den)} است!`;
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI7S2Hint(l));
      feedback = 'راهنمای بالای صفحه کمکت می‌کند!';
    } else {
      feedback =
        l.mode === 'paint-fraction'
          ? 'تعداد برش‌های رنگی را با عدد بالای کسر (صورت) دوباره چک کن!'
          : 'تعداد قسمت‌های رنگی (صورت) و کل قسمت‌ها (مخرج) را دوباره بشمار!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    const painted = fills.filter(Boolean).length;

    const topBadge =
      l.mode === 'paint-fraction'
        ? `<div class="i5-eq-banner">${renderFractionMathML(l.target.num, l.target.den)}<span style="margin-inline-start:12px;font-size:1rem;">${fractionNameFa(l.target.num, l.target.den)}</span></div>`
        : `<span class="method-badge">کدام کسر درست است؟</span>`;

    const readout =
      l.mode === 'paint-fraction'
        ? `<span class="i5-readout-pill">رنگ‌شده: ${toPersianDigits(painted)} از ${toPersianDigits(l.target.den)} قسمت مساوی</span>`
        : '';

    const choices =
      l.mode === 'read-fraction' && l.choices
        ? `<div class="choice-grid">${l.choices
            .map((c) => {
              const k = `${c.num}/${c.den}`;
              return `<button type="button" class="choice-tile i7-frac-choice ${pickedKey === k ? 'is-selected' : ''}" data-pick-f="${k}">${renderFractionMathML(c.num, c.den)}</button>`;
            })
            .join('')}</div>`
        : '';

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">
        ${topBadge}
        ${drawDividedSvg(l.shape, l.target.den, true, fills, l.mode === 'paint-fraction')}
        ${readout}
      </div>
      ${choices}
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    if (l.mode === 'paint-fraction') {
      wrap.querySelectorAll<SVGElement>('[data-slice]').forEach((el) => {
        const toggle = () => {
          const i = Number(el.getAttribute('data-slice'));
          fills[i] = !fills[i];
          sfx.playBeadMove(fills.filter(Boolean).length);
          render();
        };
        el.addEventListener('click', toggle);
        el.addEventListener('keydown', (e: Event) => {
          const ke = e as KeyboardEvent;
          if (ke.key === 'Enter' || ke.key === ' ') {
            ke.preventDefault();
            toggle();
          }
        });
      });
    }
    wrap.querySelectorAll<HTMLButtonElement>('[data-pick-f]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedKey = b.dataset['pickF'] ?? null;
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
