/**
 * Island 7, Station 5 — کارآگاه حل مسئلهٔ ساده‌تر (5 levels).
 * Implements Chapter 7's exact textbook strategy ("حل مسئلهٔ ساده‌تر", pp. 116–117)
 * plus quarter-turn clock fraction (1/4) and probability bag-size comparison (p. 123).
 */

import { renderFractionMathML, renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountClockWidget, type ClockWidgetController } from '../../engine/clock-widget.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI7StationStars,
  evaluateI7Attempt,
  generateI7S5Levels,
  getI7S5Hint,
  getIsland7StationMeta,
  type I7S5Level,
} from './logic.js';
import type { Island7StationMountOptions } from './station1-equal.js';

export function mountI7Station5(options: Island7StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland7StationMeta(5);

  let levels = generateI7S5Levels(createSessionSeed('island7-s5'));
  let levelIdx = 0;
  let pickedOp: '+' | '-' | null = null;
  let pickedNum: number | null = null;
  let pickedId: string | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;
  let activeClock: ClockWidgetController | null = null;

  const getLevel = (): I7S5Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    activeClock?.destroy();
    activeClock = null;
    pickedOp = null;
    pickedNum = null;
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
    totalSteps: levels.length,
    sfx,
    onExit: onBackToHub,
    onSoundToggle: (e) => store.setSoundEnabled(e),
    onHintRequest: () => {
      usedHint = true;
      return getI7S5Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI7S5Levels(createSessionSeed('island7-s5'));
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
      }, 700);
    } else {
      const stars = computeI7StationStars(levels.length, totalMistakes);
      onStationComplete(stars);
      shell.showCelebration({
        stars,
        title: 'کارآگاه راهبرد حل مسئلهٔ ساده‌تر!',
        message: 'هر ۵ ایستگاه جزیرهٔ ۷ را کامل کردی و آمادهٔ جزیرهٔ پایانی هستی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok =
      l.mode === 'simpler-op'
        ? pickedOp === l.opAnswer && pickedNum === l.exactAns
        : pickedId === l.correctId;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 7, correct: ok, usedHint });
    const ev = evaluateI7Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'آفرین کارآگاه! با راهبرد حل مسئلهٔ ساده‌تر دقیق حل کردی!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI7S5Hint(l));
      feedback = 'راهنمای بالای صفحه را ببین!';
    } else {
      feedback =
        l.mode === 'simpler-op'
          ? 'اول عمل مناسب (جمع یا تفریق) را با عددهای ساده پیدا کن و بعد پاسخ دقیق را انتخاب کن!'
          : 'مثال ساده‌تر یا شکل مقابل را یک‌بار دیگر بررسی کن!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);
    activeClock?.destroy();
    activeClock = null;

    let body = '';
    if (l.mode === 'simpler-op') {
      const exprText =
        pickedOp === l.opAnswer
          ? (l.simplerExpr ?? '')
          : (l.simplerExpr ?? '').replace(/[+\u2212-]/, '□');
      body = `<div class="visual-stage-card">
          <span class="method-badge">راهبرد: حل مسئلهٔ ساده‌تر</span>
          <p class="station-prompt-text">${l.helperText ?? ''}</p>
          <div class="i5-eq-banner">${renderMathExprHtml(exprText)}</div>
          <div class="i5-controls-row">
            <button type="button" class="word-choice-btn ${pickedOp === '+' ? 'is-selected' : ''}" data-op="+">جمع (+)</button>
            <button type="button" class="word-choice-btn ${pickedOp === '-' ? 'is-selected' : ''}" data-op="-">تفریق (&#x2212;)</button>
          </div>
        </div>
        <div class="choice-grid">${(l.numChoices ?? [])
          .map(
            (n) => `<button type="button" class="choice-tile ${pickedNum === n ? 'is-selected' : ''}" data-num="${n}">${toPersianDigits(n)}</button>`,
          )
          .join('')}</div>`;
    } else if (l.mode === 'simpler-polygon') {
      body = `<div class="visual-stage-card">
          <span class="method-badge">بررسی حالت‌های ساده‌تر</span>
          <div class="i7-poly-strip">
            <div class="i7-poly-chip"><svg viewBox="0 0 60 60" width="48" height="48"><polygon points="30,6 54,50 6,50" fill="#fee2e2" stroke="#ef4444" stroke-width="3"/></svg><span>۳ ضلع، ۳ گوشه</span></div>
            <div class="i7-poly-chip"><svg viewBox="0 0 60 60" width="48" height="48"><rect x="10" y="12" width="40" height="36" fill="#dcfce7" stroke="#10b981" stroke-width="3"/></svg><span>۴ ضلع، ۴ گوشه</span></div>
            <div class="i7-poly-chip"><svg viewBox="0 0 60 60" width="48" height="48"><polygon points="30,6 54,24 45,52 15,52 6,24" fill="#dbeafe" stroke="#0284c7" stroke-width="3"/></svg><span>۵ ضلع، ۵ گوشه</span></div>
          </div>
        </div>
        <div class="i5-choice-grid-2">${(l.choices ?? [])
          .map((c) => `<button type="button" class="word-choice-btn ${pickedId === c.id ? 'is-selected' : ''}" data-pick="${c.id}">${c.label}</button>`)
          .join('')}</div>`;
    } else if (l.mode === 'clock-quarter') {
      body = `<div class="visual-stage-card"><div class="clock-host"></div></div>
        <div class="choice-grid">${(l.choices ?? [])
          .map((c) => {
            const [n = '1', d = '4'] = c.label.split('/');
            return `<button type="button" class="choice-tile i7-frac-choice ${pickedId === c.id ? 'is-selected' : ''}" data-pick="${c.id}">${renderFractionMathML(n, d)}</button>`;
          })
          .join('')}</div>`;
    } else {
      const sTot = l.smallBagTotal ?? 4;
      const bTot = l.bigBagTotal ?? 12;
      const mkBag = (tot: number) =>
        `<div class="i7-bag-box" style="min-width:120px;padding:10px;">
          <span class="i7-marble" style="background:#f59e0b;width:22px;height:22px;" title="طلایی"></span>
          ${Array.from({ length: Math.min(tot - 1, 13) }, () => `<span class="i7-marble" style="background:#f8fafc;width:22px;height:22px;"></span>`).join('')}
          ${tot > 14 ? `<span class="method-badge">+${toPersianDigits(tot - 14)} سفید</span>` : ''}
        </div>`;
      body = `<div class="visual-stage-card">
          <div class="i7-bag-pair">
            <div style="display:flex;flex-direction:column;align-items:center;gap:6px;">${mkBag(sTot)}<strong>کیسهٔ ${toPersianDigits(sTot)} مهره‌ای</strong></div>
            <div style="display:flex;flex-direction:column;align-items:center;gap:6px;">${mkBag(bTot)}<strong>کیسهٔ ${toPersianDigits(bTot)} مهره‌ای</strong></div>
          </div>
        </div>
        <div class="i5-choice-grid-2">${(l.choices ?? [])
          .map((c) => `<button type="button" class="word-choice-btn ${pickedId === c.id ? 'is-selected' : ''}" data-pick="${c.id}">${c.label}</button>`)
          .join('')}</div>`;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      ${body}
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    if (l.mode === 'clock-quarter') {
      const host = wrap.querySelector<HTMLElement>('.clock-host');
      if (host) {
        activeClock = mountClockWidget({
          container: host,
          mode: 'read',
          precision: 'quarter-hour',
          showMinuteBadges: true,
          initialHour: l.clockHour ?? 3,
          initialMinute: l.toMin ?? 15,
          sweepSector: { fromMinute: l.fromMin ?? 0, toMinute: l.toMin ?? 15 },
          sfx,
        });
      }
    }

    wrap.querySelectorAll<HTMLButtonElement>('[data-op]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedOp = b.dataset['op'] === '+' ? '+' : '-';
        sfx.playClick();
        render();
      }),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-num]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedNum = Number(b.dataset['num']);
        sfx.playClick();
        render();
      }),
    );
    wrap.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) =>
      b.addEventListener('click', () => {
        pickedId = b.dataset['pick'] ?? null;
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
    activeClock?.destroy();
    shell.destroy();
  };
}
