/**
 * Island 3, Station 1 — کارخانهٔ چندضلعی‌ها (5 levels).
 * Children tap directly on polygon sides and vertices on SVG to count them,
 * discover sides === corners, spot circles as non-polygons, and measure square vs rectangle.
 */

import { renderMathExprHtml, toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  computeI3StationStars,
  evaluateI3Attempt,
  generateI3Station1Levels,
  getI3Station1Hint,
  getIsland3StationMeta,
  getPolygonInfo,
  getShapeVertices,
  type I3Station1Level,
  type ShapeKind,
} from './logic.js';

export interface Island3StationMountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onBackToHub: () => void;
  readonly onStationComplete: (stars: 1 | 2 | 3) => void;
}

function renderMiniShapeSvg(kind: ShapeKind): string {
  const info = getPolygonInfo(kind);
  if (kind === 'circle') {
    return `<svg viewBox="0 0 80 64" width="68" height="54" aria-hidden="true">
      <circle cx="40" cy="32" r="22" fill="${info.color}" opacity="0.22" stroke="${info.color}" stroke-width="4"/>
    </svg>`;
  }
  const verts = getShapeVertices(kind, 40, 32, 23);
  const pts =
    kind === 'square'
      ? '20,12 60,12 60,52 20,52'
      : kind === 'rectangle'
        ? '12,16 68,16 68,48 12,48'
        : verts.map((p) => `${p.x},${p.y}`).join(' ');
  return `<svg viewBox="0 0 80 64" width="68" height="54" aria-hidden="true">
    <polygon points="${pts}" fill="${info.color}" opacity="0.22" stroke="${info.color}" stroke-width="4" stroke-linejoin="round"/>
  </svg>`;
}

function renderInteractivePolygonSvg(
  kind: ShapeKind,
  tappedSides: ReadonlySet<number>,
  tappedCorners: ReadonlySet<number>,
  showHintPulse: boolean,
): string {
  const info = getPolygonInfo(kind);
  const verts = getShapeVertices(kind, 150, 108, 76);
  const pts = verts.map((p) => `${p.x},${p.y}`).join(' ');

  const edgesHtml = verts
    .map((v, i) => {
      const next = verts[(i + 1) % verts.length]!;
      const done = tappedSides.has(i);
      const pulse = showHintPulse && !done ? 'is-unmarked-hint' : '';
      return `<g class="poly-edge-hit ${done ? 'is-counted' : ''} ${pulse}" data-edge="${i}" role="button" tabindex="0" aria-label="ضلع شماره ${toPersianDigits(i + 1)}">
        <line x1="${v.x}" y1="${v.y}" x2="${next.x}" y2="${next.y}" stroke="transparent" stroke-width="22" stroke-linecap="round"/>
        <line x1="${v.x}" y1="${v.y}" x2="${next.x}" y2="${next.y}"
          stroke="${done ? '#f59e0b' : info.color}"
          stroke-width="${done ? 8 : 5.5}" stroke-linecap="round"/>
      </g>`;
    })
    .join('');

  const cornersHtml = verts
    .map((v, i) => {
      const done = tappedCorners.has(i);
      const pulse = showHintPulse && !done ? 'is-unmarked-hint' : '';
      return `<g class="poly-corner-hit ${done ? 'is-counted' : ''} ${pulse}" data-corner="${i}" role="button" tabindex="0" aria-label="گوشه شماره ${toPersianDigits(i + 1)}">
        <circle cx="${v.x}" cy="${v.y}" r="20" fill="transparent"/>
        <circle cx="${v.x}" cy="${v.y}" r="${done ? 11 : 8.5}"
          fill="${done ? '#16a34a' : '#ffffff'}"
          stroke="${done ? '#ffffff' : '#17324d'}" stroke-width="3"/>
      </g>`;
    })
    .join('');

  return `<svg viewBox="0 0 300 216" class="poly-svg" role="group" aria-label="شکل هندسی تعاملی برای شمارش ضلع و گوشه">
    <rect x="2" y="2" width="296" height="212" rx="22" fill="#f8fafc" stroke="#e2e8f0" stroke-width="2.5"/>
    <polygon points="${pts}" fill="${info.color}" opacity="0.14"/>
    ${edgesHtml}
    ${cornersHtml}
  </svg>`;
}

function renderCompareSquareRectSvg(measured: boolean): string {
  const ticksSq = measured
    ? `<text x="90" y="34" text-anchor="middle" class="measure-tag">۴</text>
       <text x="90" y="154" text-anchor="middle" class="measure-tag">۴</text>
       <text x="28" y="94" text-anchor="middle" class="measure-tag">۴</text>
       <text x="152" y="94" text-anchor="middle" class="measure-tag">۴</text>`
    : '';
  const ticksRect = measured
    ? `<text x="275" y="44" text-anchor="middle" class="measure-tag">۶</text>
       <text x="275" y="144" text-anchor="middle" class="measure-tag">۶</text>
       <text x="196" y="94" text-anchor="middle" class="measure-tag">۳</text>
       <text x="354" y="94" text-anchor="middle" class="measure-tag">۳</text>`
    : '';

  return `<svg viewBox="0 0 380 176" class="poly-svg" role="img" aria-label="مقایسه مربع و مستطیل">
    <rect x="2" y="2" width="376" height="172" rx="20" fill="#f8fafc" stroke="#e2e8f0" stroke-width="2.5"/>
    <rect x="44" y="44" width="92" height="92" rx="4" fill="#0ea5e9" fill-opacity="0.18" stroke="#0284c7" stroke-width="4.5"/>
    <rect x="210" y="54" width="130" height="72" rx="4" fill="#10b981" fill-opacity="0.18" stroke="#059669" stroke-width="4.5"/>
    ${ticksSq}
    ${ticksRect}
  </svg>`;
}

export function mountI3Station1(options: Island3StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland3StationMeta(1);

  let levels = generateI3Station1Levels(createSessionSeed('island3-s1'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let showGuide = false;
  let advanceTimer: number | null = null;

  let tappedSides = new Set<number>();
  let tappedCorners = new Set<number>();
  let measuredCompare = false;
  let selectedShape: ShapeKind | null = null;
  let selectedChoiceId: string | null = null;
  let feedbackText = '';

  const getLevel = (): I3Station1Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    tappedSides = new Set<number>();
    tappedCorners = new Set<number>();
    measuredCompare = false;
    selectedShape = null;
    selectedChoiceId = null;
    mistakesOnLevel = 0;
    usedHint = false;
    showGuide = false;
    feedbackText = '';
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
    onSoundToggle: (enabled) => store.setSoundEnabled(enabled),
    onHintRequest: () => {
      usedHint = true;
      showGuide = true;
      measuredCompare = true;
      render();
      return getI3Station1Hint(getLevel());
    },
  });

  const restart = (): void => {
    levels = generateI3Station1Levels(createSessionSeed('island3-s1'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const handleCheck = (): void => {
    const level = getLevel();
    let isCorrect = false;
    if (level.mode === 'inspect-polygon' || level.mode === 'non-polygon-pick') {
      isCorrect = selectedShape === level.targetShape;
    } else if (level.mode === 'square-vs-rect') {
      isCorrect = selectedChoiceId === level.correctChoiceId;
    }

    store.recordAttempt({
      skillId: meta.skillId,
      label: meta.skillLabel,
      islandId: 3,
      correct: isCorrect,
      usedHint,
    });

    const evalRes = evaluateI3Attempt(mistakesOnLevel, isCorrect);
    mistakesOnLevel = evalRes.nextMistakes;

    if (evalRes.outcome === 'correct') {
      sfx.playSuccess();
      shell.hideHint();
      feedbackText = 'آفرین معمار کوچک! شکل و ویژگی‌هایش را دقیق شناختی!';
      render();
      if (levelIdx + 1 < levels.length) {
        advanceTimer = window.setTimeout(() => {
          levelIdx++;
          initLevel();
          render();
        }, 650);
      } else {
        const stars = computeI3StationStars(levels.length, totalMistakes);
        onStationComplete(stars);
        shell.showCelebration({
          stars,
          title: 'قهرمان کارخانهٔ چندضلعی‌ها!',
          message: 'ضلع‌ها، گوشه‌ها، چندضلعی‌ها و مقایسهٔ مربع و مستطیل را عالی یاد گرفتی.',
          onReplay: restart,
          onExit: onBackToHub,
        });
      }
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (evalRes.outcome === 'gentle-retry') {
      feedbackText =
        level.mode === 'inspect-polygon'
          ? 'روی ضلع‌ها و گوشه‌های شکل ضربه بزن تا تعدادشان را ببینی و دوباره انتخاب کن!'
          : 'دوباره به خط‌های راست و اندازهٔ ضلع‌ها دقت کن!';
    } else {
      usedHint = true;
      showGuide = true;
      measuredCompare = true;
      shell.showHint(getI3Station1Hint(level));
      feedbackText = 'با کمک راهنمای بالای صفحه پاسخ درست را انتخاب کن!';
    }
    render();
  };

  const render = (): void => {
    const level = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    let stageBody = '';
    if (level.mode === 'inspect-polygon') {
      const info = getPolygonInfo(level.targetShape);
      const bothDone = tappedSides.size === info.sides && tappedCorners.size === info.corners;
      stageBody = `
        <div class="visual-stage-card">
          ${renderInteractivePolygonSvg(level.targetShape, tappedSides, tappedCorners, showGuide)}
          <div class="poly-stats-row">
            <span class="poly-stat-pill">ضلع‌های شمرده‌شده: <strong>${toPersianDigits(tappedSides.size)}</strong></span>
            <span class="poly-stat-pill">گوشه‌های شمرده‌شده: <strong>${toPersianDigits(tappedCorners.size)}</strong></span>
          </div>
          ${
            bothDone
              ? `<p class="regroup-banner">کشف عالی! تعداد ضلع‌ها و گوشه‌ها برابر است: ${renderMathExprHtml(`${info.sides} = ${info.corners}`)}</p>`
              : ''
          }
        </div>
        <div class="choice-grid i2-two-col">
          ${(level.shapeChoices ?? [])
            .map((sk) => {
              const sInfo = getPolygonInfo(sk);
              return `<button type="button" class="choice-tile ${selectedShape === sk ? 'is-selected' : ''}" data-pick-shape="${sk}">
                ${sInfo.nameFa}
              </button>`;
            })
            .join('')}
        </div>
      `;
    } else if (level.mode === 'non-polygon-pick') {
      stageBody = `
        <div class="shape-card-grid">
          ${(level.shapeChoices ?? [])
            .map((sk) => {
              const sInfo = getPolygonInfo(sk);
              return `<button type="button" class="shape-pick-card ${selectedShape === sk ? 'is-selected' : ''}" data-pick-shape="${sk}">
                ${renderMiniShapeSvg(sk)}
                <strong>${sInfo.nameFa}</strong>
              </button>`;
            })
            .join('')}
        </div>
      `;
    } else {
      stageBody = `
        <div class="visual-stage-card">
          ${renderCompareSquareRectSvg(measuredCompare)}
          <div class="canvas-col-headers">
            <span>مربع (آبی)</span>
            <span>مستطیل (سبز)</span>
          </div>
          <button type="button" class="tactile-pill-btn is-five" data-measure="1">
            ${measuredCompare ? 'اندازهٔ ضلع‌ها نمایش داده شد ✓' : 'اندازه‌گیری ضلع‌ها با خط‌کش'}
          </button>
        </div>
        <div class="word-choice-grid i3-single-col">
          ${(level.questionChoices ?? [])
            .map(
              (c) => `<button type="button" class="word-choice-btn ${selectedChoiceId === c.id ? 'is-selected' : ''}" data-q-choice="${c.id}">
                ${c.label}
              </button>`,
            )
            .join('')}
        </div>
      `;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${level.promptText}</p></div>
      ${stageBody}
      <div class="preview-submit-row">
        <button type="button" class="btn-primary" data-action="check">بررسی پاسخ</button>
      </div>
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    wrap.querySelectorAll<SVGGElement>('[data-edge]').forEach((el) => {
      const onTap = (): void => {
        const idx = Number(el.getAttribute('data-edge'));
        tappedSides.add(idx);
        sfx.playBeadMove(tappedSides.size);
        render();
      };
      el.addEventListener('click', onTap);
    });

    wrap.querySelectorAll<SVGGElement>('[data-corner]').forEach((el) => {
      const onTap = (): void => {
        const idx = Number(el.getAttribute('data-corner'));
        tappedCorners.add(idx);
        sfx.playBeadMove(tappedCorners.size + 2);
        render();
      };
      el.addEventListener('click', onTap);
    });

    wrap.querySelector('[data-measure]')?.addEventListener('click', () => {
      measuredCompare = true;
      sfx.playSuccess();
      render();
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-pick-shape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedShape = (btn.dataset['pickShape'] as ShapeKind) ?? null;
        sfx.playClick();
        feedbackText = '';
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-q-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedChoiceId = btn.dataset['qChoice'] ?? null;
        sfx.playClick();
        feedbackText = '';
        render();
      });
    });

    wrap.querySelector('[data-action="check"]')?.addEventListener('click', handleCheck);

    shell.stage.replaceChildren(wrap);
  };

  initLevel();
  render();

  return () => {
    if (advanceTimer !== null) window.clearTimeout(advanceTimer);
    shell.destroy();
  };
}
