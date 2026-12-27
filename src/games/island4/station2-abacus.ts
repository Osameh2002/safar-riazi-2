/**
 * Island 4, Station 2 — چرتکه و کارخانهٔ صدتایی‌ها (6 levels).
 * Interactive 3-rod abacus (ص / د / ی) rendered via Canvas 2D (ZERO Persian ctx.fillText),
 * cascading regrouping (10 ones -> 1 ten -> 1 hundred), expanded form, and Persian words.
 */

import { numberToPersianWords, renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI4StationStars,
  evaluateI4Attempt,
  expandThreeDigit,
  generateI4S2Levels,
  getI4S2Hint,
  getIsland4StationMeta,
  regroupThreeDigit,
  type I4S2Level,
} from './logic.js';
import type { Island4StationMountOptions } from './station1-coins.js';

function drawAbacusCanvas(
  canvas: HTMLCanvasElement,
  h: number,
  t: number,
  o: number,
  flash: boolean,
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = Math.max(280, Math.floor(canvas.clientWidth || 440));
  const cssH = 166;
  if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);

  // Wooden base bar
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.roundRect(22, cssH - 22, cssW - 44, 14, 7);
  ctx.fill();

  const xs = [cssW * 0.2, cssW * 0.5, cssW * 0.8]; // Left=H (ص), Mid=T (د), Right=O (ی) LTR positional!
  const counts = [h, t, o];
  const colors = ['#d97706', '#ef4444', '#0ea5e9'];

  xs.forEach((x, idx) => {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.roundRect(x - 4, 16, 8, cssH - 36, 4);
    ctx.fill();

    const cnt = Math.min(9, counts[idx] ?? 0);
    for (let i = 0; i < cnt; i++) {
      const cy = cssH - 32 - i * 13.5;
      ctx.fillStyle = flash ? '#facc15' : (colors[idx] ?? '#0ea5e9');
      ctx.beginPath();
      ctx.roundRect(x - 22, cy - 6, 44, 12, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.beginPath();
      ctx.roundRect(x - 14, cy - 4, 14, 3, 2);
      ctx.fill();
    }
  });

  ctx.restore();
}

export function mountI4Station2(options: Island4StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland4StationMeta(2);

  let levels = generateI4S2Levels(createSessionSeed('island4-s2'));
  let levelIdx = 0;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let timer: number | null = null;

  let h = 0;
  let t = 0;
  let o = 0;
  let flash = false;
  let regroupMsg = '';
  let pickedExpr: string | null = null;
  let pickedWord: string | null = null;
  let feedback = '';
  let activeCanvas: HTMLCanvasElement | null = null;

  const getLevel = (): I4S2Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    const l = getLevel();
    h = l.initH;
    t = l.initT;
    o = l.initO;
    flash = false;
    regroupMsg = '';
    pickedExpr = null;
    pickedWord = null;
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
      return getI4S2Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI4S2Levels(createSessionSeed('island4-s2'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const adjustRod = (rod: 'h' | 't' | 'o', delta: number): void => {
    if (rod === 'h') h = Math.max(0, Math.min(9, h + delta));
    else if (rod === 't') t = Math.max(0, t + delta);
    else o = Math.max(0, o + delta);

    const reg = regroupThreeDigit(h, t, o);
    h = Math.min(9, reg.hundreds);
    t = reg.tens;
    o = reg.ones;
    if (reg.regroupedTo100 > 0) {
      flash = true;
      regroupMsg = 'تبدیل آبشاری! ۱۰ ده‌تایی تبدیل شد به ۱ صدتایی!';
      sfx.playSuccess();
      window.setTimeout(() => {
        flash = false;
        if (activeCanvas) drawAbacusCanvas(activeCanvas, h, t, o, false);
      }, 450);
    } else if (reg.regroupedTo10 > 0) {
      flash = true;
      regroupMsg = '۱۰ یکی تبدیل شد به ۱ ده‌تایی!';
      sfx.playSuccess();
      window.setTimeout(() => {
        flash = false;
        if (activeCanvas) drawAbacusCanvas(activeCanvas, h, t, o, false);
      }, 400);
    } else {
      regroupMsg = '';
      sfx.playBeadMove(rod === 'h' ? 5 : rod === 't' ? 3 : 1);
    }
    feedback = '';
    render();
  };

  const handleResize = (): void => {
    if (activeCanvas) drawAbacusCanvas(activeCanvas, h, t, o, flash);
  };
  window.addEventListener('resize', handleResize);

  const handleCheck = (): void => {
    const l = getLevel();
    let ok = false;
    if (l.mode === 'expanded-form') {
      ok = pickedExpr === expandThreeDigit(l.target).expr;
    } else if (l.mode === 'num-to-words') {
      ok = pickedWord === numberToPersianWords(l.target);
    } else {
      ok = h * 100 + t * 10 + o === l.target;
    }

    store.recordAttempt({
      skillId: meta.skillId,
      label: meta.skillLabel,
      islandId: 4,
      correct: ok,
      usedHint,
    });

    const ev = evaluateI4Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      sfx.playSuccess();
      shell.hideHint();
      feedback = `آفرین! عدد ${toPersianDigits(l.target)} را دقیق ساختی!`;
      render();
      if (levelIdx + 1 < levels.length) {
        timer = window.setTimeout(() => {
          levelIdx++;
          initLevel();
          render();
        }, 650);
      } else {
        const stars = computeI4StationStars(levels.length, totalMistakes);
        onStationComplete(stars);
        shell.showCelebration({
          stars,
          title: 'استاد چرتکه و صدتایی‌ها!',
          message: 'صفر دهگان، تبدیل آبشاری و خواندن عددهای سه‌رقمی را کامل یاد گرفتی.',
          onReplay: restart,
          onExit: onBackToHub,
        });
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'gentle-retry') {
      feedback = 'دوباره به میله‌های صدگان، دهگان و یکان چرتکه نگاه کن!';
    } else {
      usedHint = true;
      shell.showHint(getI4S2Hint(l));
      feedback = 'با کمک راهنمای بالا دوباره امتحان کن!';
    }
    render();
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    const val = h * 100 + t * 10 + o;

    let controls = '';
    if (l.mode === 'expanded-form') {
      controls = `<div class="word-choice-grid">${(l.exprChoices ?? [])
        .map(
          (expr) =>
            `<button type="button" class="word-choice-btn ${pickedExpr === expr ? 'is-selected' : ''}" data-exp="${expr}">${renderMathExprHtml(expr)}</button>`,
        )
        .join('')}</div>`;
    } else if (l.mode === 'num-to-words') {
      controls = `<div class="word-choice-grid">${(l.wordChoices ?? [])
        .map(
          (w) =>
            `<button type="button" class="word-choice-btn ${pickedWord === w ? 'is-selected' : ''}" data-w="${w}">${w}</button>`,
        )
        .join('')}</div>`;
    } else {
      controls = `<div class="abacus-controls-grid" dir="ltr">
        <div class="bead-control-group">
          <p class="bead-group-title">صدگان (ص)</p>
          <div class="bead-btn-row">
            <button type="button" class="tactile-btn is-five-bg" data-rod="h" data-d="1">+</button>
            <span class="bead-count-badge">${toPersianDigits(h)}</span>
            <button type="button" class="tactile-btn is-minus" data-rod="h" data-d="-1">−</button>
          </div>
        </div>
        <div class="bead-control-group">
          <p class="bead-group-title">دهگان (د)</p>
          <div class="bead-btn-row">
            <button type="button" class="tactile-btn is-tens" data-rod="t" data-d="1">+</button>
            <span class="bead-count-badge">${toPersianDigits(t)}</span>
            <button type="button" class="tactile-btn is-minus" data-rod="t" data-d="-1">−</button>
          </div>
        </div>
        <div class="bead-control-group">
          <p class="bead-group-title">یکان (ی)</p>
          <div class="bead-btn-row">
            <button type="button" class="tactile-btn is-ones" data-rod="o" data-d="1">+</button>
            <span class="bead-count-badge">${toPersianDigits(o)}</span>
            <button type="button" class="tactile-btn is-minus" data-rod="o" data-d="-1">−</button>
          </div>
        </div>
      </div>`;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">
        <div class="abacus-labels" dir="ltr"><span>صدگان (ص)</span><span>دهگان (د)</span><span>یکان (ی)</span></div>
        <canvas class="preview-canvas" aria-label="چرتکه سه‌میله‌ای"></canvas>
        <p class="tally-readout">عدد روی چرتکه: ${renderMathExprHtml(`${val}`)}</p>
        ${regroupMsg ? `<p class="regroup-banner">${regroupMsg}</p>` : ''}
      </div>
      ${controls}
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>
    `;

    activeCanvas = wrap.querySelector<HTMLCanvasElement>('.preview-canvas');
    if (activeCanvas) drawAbacusCanvas(activeCanvas, h, t, o, flash);

    wrap.querySelectorAll<HTMLButtonElement>('[data-rod]').forEach((b) =>
      b.addEventListener('click', () =>
        adjustRod(b.dataset['rod'] as 'h' | 't' | 'o', Number(b.dataset['d'])),
      ),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-exp]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedExpr = b.dataset['exp'] ?? null;
        sfx.playClick();
        render();
      }),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-w]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedWord = b.dataset['w'] ?? null;
        sfx.playClick();
        render();
      }),
    );
    wrap.querySelector('[data-action="check"]')?.addEventListener('click', handleCheck);

    shell.stage.replaceChildren(wrap);
  };

  initLevel();
  render();

  return () => {
    if (timer !== null) window.clearTimeout(timer);
    window.removeEventListener('resize', handleResize);
    shell.destroy();
  };
}
