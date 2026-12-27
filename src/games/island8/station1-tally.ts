/**
 * Island 8, Station 1 — خبرنگار کلاس و جدول چوب‌خط (5 levels).
 * Tactile item collection feeding a live 5-bundle tally table ("دسته | چوب‌خط | تعداد").
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI8StationStars,
  decomposeTally5,
  evaluateI8Attempt,
  generateI8S1Levels,
  getI8S1Hint,
  getIsland8StationMeta,
  type I8S1Level,
} from './logic.js';

export interface Island8StationMountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onBackToHub: () => void;
  readonly onStationComplete: (stars: 1 | 2 | 3) => void;
}

export function drawTallySvg(count: number): string {
  const { bundles, rem } = decomposeTally5(count);
  if (count <= 0) return '<span style="color:#94a3b8;">—</span>';
  const parts: string[] = [];
  let x = 4;
  for (let b = 0; b < bundles; b++) {
    for (let i = 0; i < 4; i++) {
      parts.push(`<line x1="${x + i * 7}" y1="4" x2="${x + i * 7}" y2="24" stroke="#581c87" stroke-width="2.6" stroke-linecap="round"/>`);
    }
    parts.push(`<line x1="${x - 3}" y1="22" x2="${x + 25}" y2="6" stroke="#d97706" stroke-width="2.8" stroke-linecap="round"/>`);
    x += 34;
  }
  for (let r = 0; r < rem; r++) {
    parts.push(`<line x1="${x + r * 7}" y1="4" x2="${x + r * 7}" y2="24" stroke="#581c87" stroke-width="2.6" stroke-linecap="round"/>`);
  }
  const w = Math.max(36, x + rem * 7 + 4);
  return `<svg viewBox="0 0 ${w} 28" style="height:26px;width:auto;vertical-align:middle;" aria-label="${toPersianDigits(count)} چوب‌خط">${parts.join('')}</svg>`;
}

export function mountI8Station1(options: Island8StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland8StationMeta(1);

  let levels = generateI8S1Levels(createSessionSeed('island8-s1'));
  let levelIdx = 0;
  let marked = new Set<number>();
  let pickedId: string | null = null;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let feedback = '';
  let timer: number | null = null;

  const getLevel = (): I8S1Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    marked = new Set<number>();
    pickedId = null;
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
      return getI8S1Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI8S1Levels(createSessionSeed('island8-s1'));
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
        title: 'خبرنگار دقیق کلاس!',
        message: 'همهٔ داده‌ها را با چوب‌خط ۵تایی شمردی و مقایسه کردی!',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok =
      l.mode === 'collect-tally'
        ? marked.size === (l.scatteredItems?.length ?? 0)
        : pickedId === l.correctId;
    store.recordAttempt({ skillId: meta.skillId, label: meta.skillLabel, islandId: 8, correct: ok, usedHint });
    const ev = evaluateI8Attempt(mistakes, ok);
    mistakes = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedback = 'آفرین! جدول چوب‌خط کاملاً دقیق است!';
      const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
      if (fb) fb.textContent = feedback;
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      shell.showHint(getI8S1Hint(l));
      feedback = 'به راهنمای بالای صفحه نگاه کن!';
    } else {
      feedback = l.mode === 'collect-tally' ? 'هنوز چند شکل باقی مانده که شمرده نشده‌اند!' : 'چوب‌خط‌های هر ردیف را دوباره بشمار!';
    }
    const fb = shell.stage.querySelector<HTMLElement>('.preview-feedback');
    if (fb) fb.textContent = feedback;
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    const tallyCounts = new Map<string, number>();
    if (l.mode === 'collect-tally' && l.scatteredItems) {
      for (const it of l.scatteredItems) {
        if (marked.has(it.idx)) tallyCounts.set(it.catId, (tallyCounts.get(it.catId) ?? 0) + 1);
      }
    } else {
      for (const c of l.cats) tallyCounts.set(c.id, c.count);
    }

    const totalShown = Array.from(tallyCounts.values()).reduce((a, b) => a + b, 0);
    const rows = l.cats
      .map((c) => {
        const cnt = tallyCounts.get(c.id) ?? 0;
        return `<tr>
          <td><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${c.color};margin-inline-end:6px;"></span>${c.label}</td>
          <td>${drawTallySvg(cnt)}</td>
          <td><strong>${toPersianDigits(cnt)}</strong></td>
        </tr>`;
      })
      .join('');

    const scatterHtml =
      l.mode === 'collect-tally' && l.scatteredItems
        ? `<div class="i8-scatter-box">${l.scatteredItems
            .map((it) => {
              const label = l.cats.find((c) => c.id === it.catId)?.label ?? '';
              const done = marked.has(it.idx);
              return `<button type="button" class="i8-item-btn ${done ? 'is-done' : ''}" data-item="${it.idx}" aria-pressed="${String(done)}">
                <svg viewBox="0 0 28 28" width="24" height="24"><circle cx="14" cy="14" r="11" fill="${it.color}" stroke="#1e293b" stroke-width="1.6"/>${done ? '<path d="M8 14l4 4 8-8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' : ''}</svg>
                <span>${label}</span>
              </button>`;
            })
            .join('')}</div>`
        : '';

    const choicesHtml = l.choices
      ? `<div class="i5-choice-grid-2">${l.choices
          .map((c) => `<button type="button" class="word-choice-btn ${pickedId === c.id ? 'is-selected' : ''}" data-pick="${c.id}">${c.label}</button>`)
          .join('')}</div>`
      : '';

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `<div class="station-prompt-card"><p class="station-prompt-text">${l.promptText}</p></div>
      <div class="visual-stage-card">
        ${scatterHtml}
        <table class="i8-tally-table">
          <thead><tr><th>دسته</th><th>چوب‌خط</th><th>تعداد</th></tr></thead>
          <tbody>${rows}<tr><td><strong>مجموع</strong></td><td>—</td><td><strong>${toPersianDigits(totalShown)}</strong></td></tr></tbody>
        </table>
      </div>
      ${choicesHtml}
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>`;

    shell.stage.replaceChildren(wrap);

    wrap.querySelectorAll<HTMLButtonElement>('[data-item]').forEach((b) =>
      b.addEventListener('click', () => {
        const idx = Number(b.dataset['item']);
        if (!marked.has(idx)) {
          marked.add(idx);
          sfx.playBeadMove(marked.size);
          render();
        }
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
    shell.destroy();
  };
}
