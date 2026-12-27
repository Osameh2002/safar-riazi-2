/**
 * Island 4, Station 4 — پل عبور از ۱۰۰ (6 levels).
 * Interactive 90..110 bridge axis across 100 (e.g. 98 + 6, 105 - 9),
 * full hundreds addition/subtraction (200 + 300, 700 - 400), and score word problem.
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI4StationStars,
  evaluateI4Attempt,
  generateI4S4Levels,
  getI4S4Hint,
  getIsland4StationMeta,
  type I4S4Level,
} from './logic.js';
import type { Island4StationMountOptions } from './station1-coins.js';

function renderBridgeAxisSvg(a: number, pos: number, op: '+' | '-', showHint: boolean, target: number): string {
  const minV = 90;
  const maxV = 110;
  const xFor = (v: number): number => 24 + ((v - minV) / (maxV - minV)) * 412;
  const y = 92;

  const ticks = Array.from({ length: maxV - minV + 1 }, (_, i) => {
    const v = minV + i;
    const x = xFor(v);
    const is100 = v === 100;
    const isMajor = v % 5 === 0;
    return `<line x1="${x.toFixed(1)}" y1="${y - (is100 ? 18 : isMajor ? 10 : 6)}" x2="${x.toFixed(1)}" y2="${y + (is100 ? 14 : 7)}"
      stroke="${is100 ? '#e11d48' : '#64748b'}" stroke-width="${is100 ? 4 : isMajor ? 2.5 : 1.5}"/>
      ${isMajor || v === a ? `<text x="${x.toFixed(1)}" y="${y + 30}" text-anchor="middle" class="i2-axis-tick" fill="${is100 ? '#be123c' : '#334155'}">${toPersianDigits(v)}</text>` : ''}`;
  }).join('');

  const arc =
    pos !== a
      ? `<path d="M ${xFor(a).toFixed(1)} ${y - 14} Q ${((xFor(a) + xFor(pos)) / 2).toFixed(1)} ${y - 58} ${xFor(pos).toFixed(1)} ${y - 14}"
          fill="none" stroke="${op === '+' ? '#10b981' : '#6366f1'}" stroke-width="3.5" stroke-linecap="round"/>`
      : '';

  const hintArc = showHint
    ? `<circle cx="${xFor(target).toFixed(1)}" cy="${y}" r="12" fill="#fde68a" stroke="#f59e0b" stroke-width="2.5"/>`
    : '';

  return `<svg viewBox="0 0 460 136" class="number-line-svg" role="img" aria-label="پل عبور از ۱۰۰ بین ۹۰ تا ۱۱۰">
    <rect x="2" y="2" width="456" height="132" rx="18" fill="#fff1f2" stroke="#fecdd3" stroke-width="2.5"/>
    <line x1="20" y1="${y}" x2="440" y2="${y}" stroke="#64748b" stroke-width="3.5"/>
    ${hintArc}${ticks}${arc}
    <circle cx="${xFor(Math.max(minV, Math.min(maxV, pos))).toFixed(1)}" cy="${y - 18}" r="9" fill="#e11d48" stroke="#ffffff" stroke-width="2.5"/>
  </svg>`;
}

export function mountI4Station4(options: Island4StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland4StationMeta(4);

  let levels = generateI4S4Levels(createSessionSeed('island4-s4'));
  let levelIdx = 0;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let showGuide = false;
  let timer: number | null = null;

  let markerPos = 100;
  let picked: number | null = null;
  let feedback = '';

  const getLevel = (): I4S4Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    markerPos = getLevel().plan.a;
    picked = null;
    mistakes = 0;
    usedHint = false;
    showGuide = false;
    feedback = '';
    shell.hideHint();
  };

  const shell = mountGameShell({
    container,
    title: `ایستگاه ۴: ${meta.title}`,
    subtitle: meta.subtitle,
    accentColor: meta.color,
    totalSteps: levels.length,
    sfx,
    onExit: onBackToHub,
    onSoundToggle: (e) => store.setSoundEnabled(e),
    onHintRequest: () => {
      usedHint = true;
      showGuide = true;
      render();
      return getI4S4Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI4S4Levels(createSessionSeed('island4-s4'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok = picked === l.plan.result;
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
      feedback = 'آفرین! از پل ۱۰۰ دقیق و سریع عبور کردی!';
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
          title: 'قهرمان پل عبور از ۱۰۰!',
          message: 'همهٔ ۶ مرحلهٔ عبور از مرز ۱۰۰ و صدتایی‌های کامل را عالی حل کردی.',
          onReplay: restart,
          onExit: onBackToHub,
        });
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'gentle-retry') {
      feedback = 'اول تا ۱۰۰ بپر و ببین چقدر باقی می‌ماند، بعد دوباره انتخاب کن!';
    } else {
      usedHint = true;
      showGuide = true;
      shell.showHint(getI4S4Hint(l));
      feedback = 'با کمک نشانگر طلایی روی محور پاسخ درست را بزن!';
    }
    render();
  };

  const render = (): void => {
    const l = getLevel();
    const p = l.plan;
    shell.setStep(levelIdx + 1, levels.length);

    const visual =
      l.mode === 'hundreds'
        ? `<div class="hundreds-blocks-row" aria-hidden="true">
            <span class="hundred-chip">${toPersianDigits(p.a)}</span>
            <span class="hundred-op">${p.op === '+' ? '+' : '−'}</span>
            <span class="hundred-chip is-b">${toPersianDigits(p.b)}</span>
          </div>`
        : `${renderBridgeAxisSvg(p.a, markerPos, p.op, showGuide, p.result)}
          <div class="tally-controls">
            <button type="button" class="tactile-pill-btn is-five" data-step1="1">
              گام ۱: تا ۱۰۰ (${p.op === '+' ? `+${toPersianDigits(p.toHundred)}` : `−${toPersianDigits(p.toHundred)}`})
            </button>
            <button type="button" class="tactile-pill-btn is-one" data-step2="1">
              گام ۲: ادامه (${p.op === '+' ? `+${toPersianDigits(p.rest)}` : `−${toPersianDigits(p.rest)}`})
            </button>
            <button type="button" class="tactile-pill-btn is-minus" data-reset-b="1">شروع</button>
          </div>
          <p class="tally-readout">جای نشانگر: ${renderMathExprHtml(`${markerPos}`)}</p>`;

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card">
        <p class="station-prompt-text">${l.promptText} ${renderMathExprHtml(`${p.a} ${p.op} ${p.b} = □`)}</p>
      </div>
      <div class="visual-stage-card">${visual}</div>
      <div class="choice-grid">
        ${l.choices
          .map(
            (v) =>
              `<button type="button" class="choice-tile ${picked === v ? 'is-selected' : ''}" data-ba="${v}">${toPersianDigits(v)}</button>`,
          )
          .join('')}
      </div>
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>
    `;

    wrap.querySelector('[data-step1]')?.addEventListener('click', () => {
      markerPos = 100;
      sfx.playBeadMove(3);
      render();
    });
    wrap.querySelector('[data-step2]')?.addEventListener('click', () => {
      markerPos = p.result;
      sfx.playSuccess();
      render();
    });
    wrap.querySelector('[data-reset-b]')?.addEventListener('click', () => {
      markerPos = p.a;
      sfx.playClick();
      render();
    });
    wrap.querySelectorAll<HTMLButtonElement>('[data-ba]').forEach((b) =>
      b.addEventListener('click', () => {
        picked = Number(b.dataset['ba']);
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
    shell.destroy();
  };
}
