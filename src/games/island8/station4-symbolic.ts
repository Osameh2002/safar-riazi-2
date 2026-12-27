/**
 * Island 8, Station 4 — کارآگاه روش نمادین و تساوی (5 levels).
 * Aligned with Chapter 8 pp. 134–135 strategies:
 * "نوشتن تساوی و جای خالی", "روش نمادین" (dots & bridges), rule machine, and scaled-10 chart.
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  applyRuleMachine,
  computeI8StationStars,
  evaluateI8Attempt,
  generateI8S4Levels,
  getI8S4Hint,
  getIsland8StationMeta,
  type I8S4Level,
} from './logic.js';
import type { Island8StationMountOptions } from './station1-tally.js';

function drawSymbolicGraphSvg(totalPaths: number): string {
  const mids = Math.max(1, totalPaths - 1);
  const midYs = mids === 2 ? [40, 88] : [28, 64, 100];
  const edges = [
    `<line x1="36" y1="64" x2="224" y2="64" stroke="#0284c7" stroke-width="3.2" stroke-dasharray="6 4"/>`,
    ...midYs.map(
      (my) => `<line x1="36" y1="64" x2="130" y2="${my}" stroke="#f59e0b" stroke-width="3.2"/>
               <line x1="130" y1="${my}" x2="224" y2="64" stroke="#f59e0b" stroke-width="3.2"/>
               <circle cx="130" cy="${my}" r="8" fill="#fef3c7" stroke="#b45309" stroke-width="2.5"/>`,
    ),
  ];
  return `<svg viewBox="0 0 260 128" style="width:100%;max-width:340px;height:auto;display:block;">
    ${edges.join('')}
    <circle cx="36" cy="64" r="12" fill="#10b981" stroke="#065f46" stroke-width="2.5"/>
    <circle cx="224" cy="64" r="12" fill="#ef4444" stroke="#991b1b" stroke-width="2.5"/>
  </svg>`;
}

export function mountI8Station4(options: Island8StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland8StationMeta(4);

  let levels = generateI8S4Levels(createSessionSeed('island8-s4'));
  let levelIdx = 0;
  let picked: number | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I8S4Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    picked = null;
    mistakes = 0;
    usedHint = false;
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
      return getI8S4Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI8S4Levels(createSessionSeed('island8-s4'));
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
        title: 'کارآگاه روش نمادین!',
        message: 'آمادهٔ جشن بزرگ پایان سال در ایستگاه ۵ هستی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok = picked === l.answer;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 8, correct: ok, usedHint });
    const ev = evaluateI8Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'آفرین کارآگاه! دقیق و هوشمندانه حل کردی!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI8S4Hint(l));
      feedback = 'راهنمای بالای صفحه را ببین!';
    } else {
      feedback = 'یک‌بار دیگر با تساوی یا شکل مسیرها بررسی کن!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    let visual = '';
    if (l.mode === 'eq-box') {
      visual = `<span class="method-badge">راهبرد: نوشتن تساوی و جای خالی</span>
        <div class="i5-eq-banner">${renderMathExprHtml(l.expr ?? '')}</div>`;
    } else if (l.mode === 'symbolic-paths') {
      visual = `<span class="method-badge">راهبرد: روش نمادین (نقطه و خط)</span>
        ${drawSymbolicGraphSvg(l.pathCount ?? 3)}
        <small class="i6-dir-note">دایرهٔ سبز = شروع | دایرهٔ قرمز = پایان</small>`;
    } else if (l.mode === 'rule-machine' && l.inputs) {
      const ruleLbl = (l.rule ?? 0) > 0 ? `+${toPersianDigits(l.rule ?? 0)}` : `−${toPersianDigits(Math.abs(l.rule ?? 0))}`;
      const rows = l.inputs
        .map((inp, idx) => {
          const out = idx === l.askIdx ? '□' : toPersianDigits(applyRuleMachine(inp, l.rule ?? 0));
          return `<tr><td>${toPersianDigits(inp)}</td><td><span class="method-badge">${ruleLbl}</span></td><td><strong>${out}</strong></td></tr>`;
        })
        .join('');
      visual = `<span class="method-badge">ماشین ورودی و خروجی</span>
        <table class="i8-tally-table" style="max-width:340px;">
          <thead><tr><th>ورودی</th><th>قاعده</th><th>خروجی</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>`;
    } else if (l.cats) {
      const cols = l.cats
        .map((c) => {
          const n = Math.round(c.count / 10);
          const cells = Array.from({ length: 5 }, (_, i) => `<div class="i8-bar-cell ${i < n ? 'is-filled' : ''}" style="${i < n ? `background:${c.color};` : ''}"></div>`).join('');
          return `<div class="i8-bar-col"><small><strong>${toPersianDigits(c.count)}</strong></small><div class="i8-bar-stack">${cells}</div><strong>${c.label}</strong></div>`;
        })
        .join('');
      visual = `<span class="method-badge">مقیاس نمودار: هر خانه = ۱۰ کتاب</span><div class="i8-bar-grid">${cols}</div>`;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">${visual}</div>
      <div class="choice-grid">${l.choices
        .map((n) => `<button type="button" class="choice-tile ${picked === n ? 'is-selected' : ''}" data-pick="${n}">${toPersianDigits(n)}</button>`)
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
