/**
 * Island 8, Station 5 — جشن پایان سال: آزمون ترکیبی ۸ جزیره (8 dynamic questions).
 * Features MathML Core for Chapter 7, mini scaled bar chart for Chapter 8,
 * and lightweight HTML5 Canvas confetti + golden "قهرمان ریاضی دوم" medal!
 */

import { renderFractionMathML, renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI8StationStars,
  evaluateI8Attempt,
  generateI8S5Finale,
  getIsland8StationMeta,
  type FinaleQuestion,
} from './logic.js';
import type { Island8StationMountOptions } from './station1-tally.js';

function launchConfetti(): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'i8-confetti-canvas';
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return () => {};
  }
  const colors = ['#ef4444', '#f59e0b', '#10b981', '#0284c7', '#7b2cbf', '#ec4899'];
  const pieces = Array.from({ length: 72 }, (_, i) => ({
    x: (i / 72) * canvas.width + (i % 5) * 7,
    y: -20 - (i % 8) * 30,
    vx: ((i % 7) - 3) * 0.9,
    vy: 2.2 + (i % 5) * 0.8,
    size: 7 + (i % 4) * 3,
    col: colors[i % colors.length]!,
    rot: (i * 0.7) % (Math.PI * 2),
  }));
  let raf = 0;
  let frames = 0;
  const tick = () => {
    frames++;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += 0.08;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.col;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      ctx.restore();
    }
    if (frames < 170) {
      raf = window.requestAnimationFrame(tick);
    } else {
      canvas.remove();
    }
  };
  raf = window.requestAnimationFrame(tick);
  return () => {
    window.cancelAnimationFrame(raf);
    canvas.remove();
  };
}

export function mountI8Station5(options: Island8StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland8StationMeta(5);

  let questions = generateI8S5Finale(createSessionSeed('island8-finale'));
  let qIdx = 0;
  let pickedId: string | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;
  let stopConfetti: (() => void) | null = null;

  const getQ = (): FinaleQuestion => questions[qIdx] ?? questions[0]!;

  const initQ = (): void => {
    pickedId = null;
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
    totalSteps: questions.length,
    sfx,
    onExit: onBackToHub,
    onSoundToggle: (e) => store.setSoundEnabled(e),
    onHintRequest: () => {
      usedHint = true;
      return getQ().hintText;
    },
  });

  const restart = (): void => {
    stopConfetti?.();
    questions = generateI8S5Finale(createSessionSeed('island8-finale'));
    qIdx = 0;
    totalMistakes = 0;
    initQ();
    render();
  };

  const finish = (): void => {
    const stars = computeI8StationStars(questions.length, totalMistakes);
    store.awardSticker('medal-year-complete');
    onStationComplete(stars);
    stopConfetti = launchConfetti();
    shell.showCelebration({
      stars,
      title: 'مدال طلایی قهرمان ریاضی دوم!',
      message: 'تبریک بزرگ! از هر ۸ فصل ریاضی دوم با افتخار گذشتی و جشن پایان سال را بردی!',
      stickerTitle: 'مدال طلایی قهرمان ریاضی دوم',
      onReplay: restart,
      onExit: onBackToHub,
    });
  };

  const handleCheck = (): void => {
    const q = getQ();
    const ok = pickedId === q.correctId;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 8, correct: ok, usedHint });
    const ev = evaluateI8Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      sfx.playSuccess();
      feedback = 'هورا! یک قدم به مدال طلایی نزدیک‌تر شدی!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      if (qIdx + 1 < questions.length) {
        timer = window.setTimeout(() => {
          qIdx++;
          initQ();
          render();
        }, 650);
      } else {
        finish();
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(q.hintText);
      feedback = 'راهنمای بالای صفحه را ببین!';
    } else {
      feedback = 'یک‌بار دیگر با دقت حساب کن و گزینهٔ درست را بزن!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const q = getQ();
    shell.setStep(qIdx + 1, questions.length);

    let extra = '';
    if (q.mathExpr) {
      extra = `<div class="i5-eq-banner">${renderMathExprHtml(q.mathExpr)}</div>`;
    } else if (q.fraction) {
      extra = `<div class="i5-eq-banner">${renderFractionMathML(q.fraction.num, q.fraction.den)}</div>`;
    } else if (q.miniBars) {
      const cols = q.miniBars
        .map((c) => {
          const n = Math.round(c.count / 2);
          const cells = Array.from({ length: 5 }, (_, i) => `<div class="i8-bar-cell ${i < n ? 'is-filled' : ''}" style="${i < n ? `background:${c.color};` : ''}"></div>`).join('');
          return `<div class="i8-bar-col"><small><strong>${toPersianDigits(c.count)}</strong></small><div class="i8-bar-stack">${cells}</div><strong>${c.label}</strong></div>`;
        })
        .join('');
      extra = `<span class="method-badge">هر خانه = ۲</span><div class="i8-bar-grid">${cols}</div>`;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card">
        <span class="method-badge" style="background:#ffe4e6;color:#9f1239;">${q.chapterTitle}</span>
        <p class="station-prompt-text">${q.promptText}</p>
      </div>
      ${extra ? `<div class="visual-stage-card">${extra}</div>` : ''}
      <div class="i5-choice-grid-2">${q.choices
        .map((c) => `<button type="button" class="word-choice-btn ${pickedId === c.id ? 'is-selected' : ''}" data-pick="${c.id}">${c.label}</button>`)
        .join('')}</div>
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedId = b.dataset['pick'] ?? null;
        sfx.playClick();
        render();
      }),
    );
    wrap.querySelector('[data-action="check"]')?.addEventListener('click', handleCheck);
  };

  initQ();
  render();

  return () => {
    if (timer !== null) window.clearTimeout(timer);
    stopConfetti?.();
    shell.destroy();
  };
}
