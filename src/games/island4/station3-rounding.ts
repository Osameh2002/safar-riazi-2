/**
 * Island 4, Station 3 — محور صدتایی‌ها و تقریب سه‌رقمی (5 levels).
 * Patterns by 1s, 10s, 100s + explicit rounding method badges:
 * حذف یکان, حذف یکان و دهگان, and نزدیک‌ترین ده‌تایی.
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI4StationStars,
  evaluateI4Attempt,
  generateI4S3Levels,
  getI4S3Hint,
  getIsland4StationMeta,
  truncateOnes,
  type I4S3Level,
} from './logic.js';
import type { Island4StationMountOptions } from './station1-coins.js';

function renderPatternAxisSvg(seq: readonly number[], step: number, showHint: boolean): string {
  const xs = seq.map((_, i) => 50 + i * 86);
  const y = 80;
  const arcs = seq.slice(0, -1).map((_, i) => {
    const x1 = xs[i]!;
    const x2 = xs[i + 1]!;
    const mx = (x1 + x2) / 2;
    const isLast = i === seq.length - 2;
    return `<path d="M ${x1} ${y - 18} Q ${mx} ${y - 54} ${x2} ${y - 18}" fill="none"
      stroke="${isLast && showHint ? '#f59e0b' : '#10b981'}" stroke-width="3" stroke-linecap="round"/>
      <text x="${mx}" y="${y - 44}" text-anchor="middle" class="axis-step-label" fill="#047857">+${toPersianDigits(step)}</text>`;
  });
  const nodes = seq.map((val, i) => {
    const isQ = i === seq.length - 1;
    const x = xs[i]!;
    return `<g><circle cx="${x}" cy="${y}" r="22" fill="${isQ ? '#fef3c7' : '#ffffff'}" stroke="${isQ ? '#f59e0b' : '#10b981'}" stroke-width="3"/>
      <text x="${x}" y="${y + 5}" text-anchor="middle" class="i2-axis-tick" fill="${isQ ? '#92400e' : '#17324d'}">${isQ ? '؟' : toPersianDigits(val)}</text></g>`;
  });
  return `<svg viewBox="0 0 444 122" class="number-line-svg" role="img" aria-label="محور الگوی اعداد سه‌رقمی">
    <rect x="2" y="2" width="440" height="118" rx="18" fill="#ecfdf5" stroke="#86efac" stroke-width="2.5"/>
    <line x1="28" y1="${y}" x2="416" y2="${y}" stroke="#64748b" stroke-width="3.5"/>
    ${arcs.join('')}${nodes.join('')}
  </svg>`;
}

function renderZoomRoundSvg(value: number, showHint: boolean): string {
  const lo = truncateOnes(value);
  const hi = lo + 10;
  const target = value % 10 >= 5 ? hi : lo;
  const xFor = (v: number) => 48 + ((v - lo) / 10) * 356;
  const px = xFor(value);
  const tx = xFor(target);
  const y = 74;
  const ticks = Array.from({ length: 11 }, (_, i) => {
    const v = lo + i;
    const x = xFor(v);
    const isEnd = i === 0 || i === 10;
    return `<line x1="${x.toFixed(1)}" y1="${y - (isEnd ? 11 : 6)}" x2="${x.toFixed(1)}" y2="${y + (isEnd ? 11 : 6)}" stroke="${isEnd ? '#0284c7' : '#94a3b8'}" stroke-width="${isEnd ? 3.5 : 2}"/>
      ${isEnd || v === value ? `<text x="${x.toFixed(1)}" y="${y + 28}" text-anchor="middle" class="i2-axis-tick" fill="${v === value ? '#dc2626' : '#0369a1'}">${toPersianDigits(v)}</text>` : ''}`;
  }).join('');
  return `<svg viewBox="0 0 452 118" class="number-line-svg" role="img" aria-label="محور تقریب ${toPersianDigits(value)}">
    <rect x="2" y="2" width="448" height="114" rx="18" fill="#fffbeb" stroke="#fde68a" stroke-width="2.5"/>
    <line x1="36" y1="${y}" x2="416" y2="${y}" stroke="#64748b" stroke-width="3.5"/>
    ${showHint ? `<path d="M ${px.toFixed(1)} ${y - 12} Q ${((px + tx) / 2).toFixed(1)} ${y - 46} ${tx.toFixed(1)} ${y - 12}" fill="none" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>` : ''}
    ${ticks}
    <circle cx="${px.toFixed(1)}" cy="${y}" r="8.5" fill="#ef4444" stroke="#ffffff" stroke-width="2"/>
  </svg>`;
}

export function mountI4Station3(options: Island4StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland4StationMeta(3);

  let levels = generateI4S3Levels(createSessionSeed('island4-s3'));
  let levelIdx = 0;
  let mistakes = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let showGuide = false;
  let timer: number | null = null;
  let picked: number | null = null;
  let feedback = '';

  const getLevel = (): I4S3Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    picked = null;
    mistakes = 0;
    usedHint = false;
    showGuide = false;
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
      showGuide = true;
      render();
      return getI4S3Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI4S3Levels(createSessionSeed('island4-s3'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const handleCheck = (): void => {
    const l = getLevel();
    const ok = picked === l.target;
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
      feedback = 'آفرین! الگو و تقریب را دقیق پیدا کردی!';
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
          title: 'استاد محور و تقریب سه‌رقمی!',
          message: 'حذف یکان، حذف یکان و دهگان و نزدیک‌ترین ده‌تایی را عالی یاد گرفتی.',
          onReplay: restart,
          onExit: onBackToHub,
        });
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'gentle-retry') {
      feedback = `به برچسب «${l.methodBadge}» دقت کن و دوباره امتحان کن!`;
    } else {
      usedHint = true;
      showGuide = true;
      shell.showHint(getI4S3Hint(l));
      feedback = 'راهنمای بالا را ببین و پاسخ درست را انتخاب کن!';
    }
    render();
  };

  const render = (): void => {
    const l = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    let visual = '';
    if (l.mode === 'axis-pattern' && l.sequence) {
      visual = renderPatternAxisSvg(l.sequence, l.step ?? 1, showGuide);
    } else if (l.mode === 'round-nearest-ten' && l.value !== undefined) {
      visual = renderZoomRoundSvg(l.value, showGuide);
    } else if (l.value !== undefined) {
      const str = toPersianDigits(l.value);
      const keepLen = l.mode === 'round-drop-ones' ? 2 : 1;
      const digits = Array.from(str)
        .map(
          (ch, idx) =>
            `<span class="round-digit ${idx >= keepLen ? 'is-dropped' : 'is-kept'}">${idx >= keepLen && showGuide ? '۰' : ch}</span>`,
        )
        .join('');
      visual = `<div class="round-digit-box" dir="ltr">${digits}</div>`;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card">
        <span class="method-badge">${l.methodBadge}</span>
        <p class="station-prompt-text">${l.promptText}</p>
      </div>
      <div class="visual-stage-card">${visual}</div>
      <div class="choice-grid ${l.choices.length === 2 ? 'i2-two-col' : ''}">
        ${l.choices
          .map(
            (v) =>
              `<button type="button" class="choice-tile ${picked === v ? 'is-selected' : ''}" data-r="${v}">${toPersianDigits(v)}</button>`,
          )
          .join('')}
      </div>
      <div class="preview-submit-row"><button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button></div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedback}</p>
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-r]').forEach((b) =>
      b.addEventListener('click', () => {
        picked = Number(b.dataset['r']);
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
