/**
 * Island 6, Station 5 — تقریب سه‌رقمی و فروشگاه بزرگ محله با راهبرد «زیرمسئله» (5 levels).
 * L1–L2: Approximate 3-digit addition/subtraction (nearest hundred / nearest ten) with explicit method badges.
 * L3–L5: Multi-step sub-problem strategy ("زیرمسئله" from Chapter 6 pp. 98–99) with original shopping/coin stories.
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI6StationStars,
  evaluateI6Attempt,
  generateI6S5Levels,
  getI6S5Hint,
  getIsland6StationMeta,
  type I6S5Level,
} from './logic.js';
import type { Island6StationMountOptions } from './station1-compare.js';

export function mountI6Station5(options: Island6StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland6StationMeta(5);

  let levels = generateI6S5Levels(createSessionSeed('island6-s5'));
  let levelIdx = 0;
  let picked: number | null = null;
  let subADone = false;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I6S5Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    picked = null;
    subADone = false;
    mistakes = 0;
    usedHint = false;
    feedback = '';
    shell.hideHint();
  };

  const shell = mountGameShell({
    container,
    title: `ایستگاه ۵: ${meta.title}`,
    subtitle: meta.subtitle,
    accentColor: meta.color,
    totalSteps: levels.length,
    sfx,
    onExit: onBackToHub,
    onSoundToggle: (e) => store.setSoundEnabled(e),
    onHintRequest: () => {
      usedHint = true;
      return getI6S5Hint(getLevel(), subADone ? 'b' : 'a');
    },
  });

  const restart = (): void => {
    levels = generateI6S5Levels(createSessionSeed('island6-s5'));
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
      }, 750);
    } else {
      const stars = computeI6StationStars(levels.length, totalMistakes);
      onStationComplete(stars);
      shell.showCelebration({
        stars,
        title: 'استاد تقریب و زیرمسئله!',
        message: 'هر ۵ ایستگاه جزیرهٔ ۶ را عالی گذراندی و راهبرد زیرمسئله را یاد گرفتی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const expected =
      l.mode === 'approx'
        ? l.approxAns?.result
        : !subADone
          ? l.stepAAns
          : l.stepBAns;
    const ok = picked === expected;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 6, correct: ok, usedHint });
    const ev = evaluateI6Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      if (l.mode === 'subproblem' && !subADone) {
        subADone = true;
        picked = null;
        mistakes = 0;
        sfx.playBeadMove(5);
        feedback = 'عالی! زیرمسئلهٔ الف حل شد؛ حالا برو سراغ زیرمسئلهٔ ب!';
        render();
        return;
      }
      feedback = 'آفرین! پاسخ نهایی کاملاً درست است!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI6S5Hint(l, subADone ? 'b' : 'a'));
      feedback = 'به راهنمای بالای صفحه نگاه کن!';
    } else {
      feedback =
        l.mode === 'approx'
          ? 'اول هر دو عدد را مطابق برچسب تقریب بزن، بعد جمع یا تفریق کن!'
          : 'جمع یا تفریق این زیرمسئله را یک‌بار دیگر با دقت حساب کن!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const renderCoins = (l: I6S5Level): string => {
    if (!l.coins) return '';
    const c100 = Array.from({ length: l.coins.c100 }, () => `<span class="rial-coin is-c100">۱۰۰</span>`).join('');
    const c10 = Array.from({ length: l.coins.c10 }, () => `<span class="rial-coin is-c10">۱۰</span>`).join('');
    const c1 = Array.from({ length: l.coins.c1 }, () => `<span class="rial-coin is-c1">۱</span>`).join('');
    return `<div class="i6-coins-strip">${c100}${c10}${c1}</div>`;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    let body = '';
    if (l.mode === 'approx') {
      const badge = l.roundMode === 'hundred' ? 'تقریب به نزدیک‌ترین صدتایی' : 'تقریب به نزدیک‌ترین ده‌تایی';
      const opSym = l.op === '+' ? '+' : '−';
      body = `<div class="visual-stage-card">
          <span class="method-badge">${badge}</span>
          <div class="i5-eq-banner">${renderMathExprHtml(`${toPersianDigits(l.a ?? 0)} ${opSym} ${toPersianDigits(l.b ?? 0)} ≈ □`)}</div>
        </div>
        <div class="choice-grid">${(l.choices ?? [])
          .map(
            (n) => `<button type="button" class="choice-tile ${picked === n ? 'is-selected' : ''}" data-pick="${n}">${toPersianDigits(n)}</button>`,
          )
          .join('')}</div>`;
    } else {
      const stepAChoices = !subADone
        ? `<div class="choice-grid">${(l.stepAChoices ?? [])
            .map(
              (n) => `<button type="button" class="choice-tile ${picked === n ? 'is-selected' : ''}" data-pick="${n}">${toPersianDigits(n)}</button>`,
            )
            .join('')}</div>`
        : `<span class="i5-status-pill is-exact">${renderMathExprHtml((l.stepAExpr ?? '').replace('□', toPersianDigits(l.stepAAns ?? 0)))}</span>`;

      const stepBChoices = subADone
        ? `<div class="choice-grid">${(l.stepBChoices ?? [])
            .map(
              (n) => `<button type="button" class="choice-tile ${picked === n ? 'is-selected' : ''}" data-pick="${n}">${toPersianDigits(n)}</button>`,
            )
            .join('')}</div>`
        : '';

      body = `${renderCoins(l)}
        <div class="i6-sub-card ${subADone ? 'is-done' : ''}">
          <span class="method-badge">راهبرد: زیرمسئله</span>
          <p class="station-prompt-text">${l.stepAPrompt ?? ''}</p>
          <div class="i5-eq-banner">${renderMathExprHtml(subADone ? (l.stepAExpr ?? '').replace('□', toPersianDigits(l.stepAAns ?? 0)) : (l.stepAExpr ?? ''))}</div>
          ${stepAChoices}
        </div>
        <div class="i6-sub-card ${subADone ? '' : 'is-locked'}">
          <p class="station-prompt-text">${l.stepBPrompt ?? ''}</p>
          ${subADone ? `<div class="i5-eq-banner">${renderMathExprHtml(l.stepBExpr ?? '')}</div>` : ''}
          ${stepBChoices}
        </div>`;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      ${body}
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
