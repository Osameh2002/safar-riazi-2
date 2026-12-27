/**
 * Island 3, Station 2 — تانگرام ۷‌تکه و کاشی‌کاری ایرانی (5 levels).
 * Tactile SVG Tangram puzzle with 45/90-degree rotation + magnetic snap onto silhouettes,
 * plus interactive Iranian gap-free tessellation boards (square & hexagon).
 */

import { toPersianDigits } from '../../core/persian.js';
import { createSessionSeed } from '../../core/rng.js';
import { mountGameShell } from '../../engine/game-shell.js';
import {
  canTileWithoutGaps,
  checkTangramSnap,
  computeI3StationStars,
  evaluateI3Attempt,
  generateI3Station2Levels,
  getI3Station2Hint,
  getIsland3StationMeta,
  normalizeAngle360,
  type I3Station2Level,
  type TangramPieceSpec,
  type TileShapeKind,
} from './logic.js';
import type { Island3StationMountOptions } from './station1-polygons.js';

function pointsToStr(pts: readonly { x: number; y: number }[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function renderHexPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

export function mountI3Station2(options: Island3StationMountOptions): () => void {
  const { container, store, sfx, onBackToHub, onStationComplete } = options;
  const meta = getIsland3StationMeta(2);

  let levels = generateI3Station2Levels(createSessionSeed('island3-s2'));
  let levelIdx = 0;
  let mistakesOnLevel = 0;
  let totalMistakes = 0;
  let usedHint = false;
  let showGuide = false;
  let advanceTimer: number | null = null;

  // Tangram state
  let placedIds = new Set<string>();
  let rotations = new Map<string, number>();
  let selectedPieceId: string | null = null;
  // Tessellation state
  let filledTiles = new Set<number>();
  let selectedQuizTile: TileShapeKind | null = null;
  let feedbackText = '';

  const getLevel = (): I3Station2Level => levels[levelIdx] ?? levels[0]!;

  const initLevel = (): void => {
    const level = getLevel();
    placedIds = new Set<string>();
    rotations = new Map<string, number>();
    selectedPieceId = null;
    if (level.pieces) {
      for (const p of level.pieces) {
        rotations.set(p.id, p.initialRotation);
        if (p.prePlaced) {
          placedIds.add(p.id);
        } else if (selectedPieceId === null) {
          selectedPieceId = p.id;
        }
      }
    }
    filledTiles = new Set<number>();
    selectedQuizTile = null;
    mistakesOnLevel = 0;
    usedHint = false;
    showGuide = false;
    feedbackText = '';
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
    onSoundToggle: (enabled) => store.setSoundEnabled(enabled),
    onHintRequest: () => {
      usedHint = true;
      showGuide = true;
      const lvl = getLevel();
      if (lvl.mode === 'tangram' && selectedPieceId && lvl.pieces) {
        const piece = lvl.pieces.find((p) => p.id === selectedPieceId);
        if (piece) {
          rotations.set(piece.id, piece.allowedRotations[0] ?? 0);
        }
      }
      render();
      return getI3Station2Hint(lvl);
    },
  });

  const restart = (): void => {
    levels = generateI3Station2Levels(createSessionSeed('island3-s2'));
    levelIdx = 0;
    totalMistakes = 0;
    initLevel();
    render();
  };

  const completeLevel = (): void => {
    sfx.playSuccess();
    shell.hideHint();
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
        title: 'استاد تانگرام و کاشی‌کاری!',
        message: 'همهٔ پازل‌های تانگرام و کاشی‌کاری ایرانی را بدون فاصله کامل کردی.',
        onReplay: restart,
        onExit: onBackToHub,
      });
    }
  };

  const trySnapToSlot = (slotPiece: TangramPieceSpec): void => {
    const level = getLevel();
    if (!selectedPieceId || !level.pieces) return;
    const selected = level.pieces.find((p) => p.id === selectedPieceId);
    if (!selected) return;

    const currentRot = rotations.get(selected.id) ?? 0;
    const isTargetSlot = slotPiece.id === selected.id;
    const snap = checkTangramSnap(
      isTargetSlot ? selected.target : { x: 999, y: 999 },
      selected.target,
      currentRot,
      selected.allowedRotations,
      42,
    );

    if (snap.snapped) {
      placedIds.add(selected.id);
      sfx.playSuccess();
      const nextUnplaced = level.pieces.find((p) => !placedIds.has(p.id));
      selectedPieceId = nextUnplaced?.id ?? null;
      feedbackText = `عالی! «${selected.labelFa}» با آهنربا سر جایش نشست!`;
      if (!nextUnplaced) {
        store.recordAttempt({
          skillId: meta.skillId,
          label: meta.skillLabel,
          islandId: 3,
          correct: true,
          usedHint,
        });
        render();
        completeLevel();
        return;
      }
      render();
      return;
    }

    totalMistakes++;
    const ev = evaluateI3Attempt(mistakesOnLevel, false);
    mistakesOnLevel = ev.nextMistakes;
    sfx.playGentleHint();
    store.recordAttempt({
      skillId: meta.skillId,
      label: meta.skillLabel,
      islandId: 3,
      correct: false,
      usedHint,
    });

    if (isTargetSlot && !snap.rotationMatches) {
      feedbackText = 'جای قطعه درست است! با دکمه‌های «چرخش ۴۵°» یا «چرخش ۹۰°» بچرخانش تا دقیق جفت شود.';
    } else {
      feedbackText = 'شکل سایه با قطعهٔ انتخاب‌شده فرق دارد؛ سایهٔ هم‌شکلش را پیدا کن!';
    }
    if (ev.outcome === 'guided-hint') {
      usedHint = true;
      showGuide = true;
      rotations.set(selected.id, selected.allowedRotations[0] ?? 0);
      shell.showHint(getI3Station2Hint(level));
    }
    render();
  };

  const handleCheckQuiz = (): void => {
    const level = getLevel();
    const isCorrect = selectedQuizTile !== null && !canTileWithoutGaps(selectedQuizTile);

    store.recordAttempt({
      skillId: meta.skillId,
      label: meta.skillLabel,
      islandId: 3,
      correct: isCorrect,
      usedHint,
    });

    const ev = evaluateI3Attempt(mistakesOnLevel, isCorrect);
    mistakesOnLevel = ev.nextMistakes;

    if (ev.outcome === 'correct') {
      feedbackText = 'دقیقاً! بین دایره‌ها همیشه جای خالی می‌ماند، ولی چندضلعی‌ها کامل جفت می‌شوند!';
      render();
      completeLevel();
      return;
    }

    totalMistakes++;
    sfx.playGentleHint();
    if (ev.outcome === 'gentle-retry') {
      feedbackText = 'کدام شکل گوشه و لبهٔ صاف ندارد و وقتی کنار هم بگذاریم بینشان سوراخ خالی می‌ماند؟';
    } else {
      usedHint = true;
      shell.showHint(getI3Station2Hint(level));
      feedbackText = 'راهنمای بالای صفحه را ببین و شکل درست را بزن!';
    }
    render();
  };

  const render = (): void => {
    const level = getLevel();
    shell.setStep(levelIdx + 1, levels.length);

    let stageHtml = '';
    if (level.mode === 'tangram' && level.pieces) {
      const selected = level.pieces.find((p) => p.id === selectedPieceId) ?? null;
      const curRot = selected ? (rotations.get(selected.id) ?? 0) : 0;

      const slotsSvg = level.pieces
        .map((p) => {
          const isPlaced = placedIds.has(p.id);
          const isHighlight = showGuide && !isPlaced && p.id === selectedPieceId;
          return `<g class="tangram-slot ${isPlaced ? 'is-placed' : ''} ${isHighlight ? 'is-hint-slot' : ''}"
            transform="translate(${p.target.x}, ${p.target.y})"
            data-slot-id="${p.id}" role="button" tabindex="0" aria-label="سایه ${p.labelFa}">
            <polygon points="${pointsToStr(p.localPoints)}"
              fill="${isPlaced ? p.color : isHighlight ? '#fef3c7' : '#e2e8f0'}"
              stroke="${isPlaced ? '#ffffff' : isHighlight ? '#f59e0b' : '#94a3b8'}"
              stroke-width="${isPlaced ? 2 : 2.5}"
              stroke-dasharray="${isPlaced ? '' : '5 4'}"
              stroke-linejoin="round"/>
          </g>`;
        })
        .join('');

      const previewSvg = selected
        ? `<div class="tangram-preview-box">
            <span class="color-picker-label">قطعهٔ انتخابی: <strong>${selected.labelFa}</strong> (زاویه: <bdi dir="ltr" class="math-expr">${toPersianDigits(curRot)}°</bdi>)</span>
            <svg viewBox="-65 -65 130 130" width="96" height="96" aria-hidden="true">
              <g transform="rotate(${curRot})">
                <polygon points="${pointsToStr(selected.localPoints)}" fill="${selected.color}" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
              </g>
            </svg>
            <div class="tally-controls">
              <button type="button" class="tactile-pill-btn is-one" data-rot="45">چرخش ۴۵ درجه ↻</button>
              <button type="button" class="tactile-pill-btn is-five" data-rot="90">چرخش ۹۰ درجه ↻</button>
            </div>
          </div>`
        : '';

      const trayHtml = level.pieces
        .filter((p) => !placedIds.has(p.id))
        .map(
          (p) => `<button type="button" class="color-chip ${p.id === selectedPieceId ? 'is-selected' : ''}" data-pick-piece="${p.id}">
            <i style="background:${p.color}"></i>${p.labelFa}
          </button>`,
        )
        .join('');

      stageHtml = `
        <div class="visual-stage-card">
          <svg viewBox="0 0 300 218" class="tangram-svg" role="group" aria-label="صفحه پازل تانگرام">
            <rect x="2" y="2" width="296" height="214" rx="20" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2.5"/>
            ${slotsSvg}
          </svg>
          ${previewSvg}
          <div class="tally-controls">${trayHtml}</div>
        </div>
      `;
    } else if (level.mode === 'tessellation') {
      const count = level.tileCount ?? 9;
      const isHex = level.tileKind === 'hexagon';
      const tilePalette = ['#0d9488', '#0284c7', '#f59e0b'];
      let tilesSvg = '';

      if (isHex) {
        const coords = [
          [110, 62],
          [174, 62],
          [238, 62],
          [78, 117],
          [142, 117],
          [206, 117],
          [110, 172],
          [174, 172],
          [238, 172],
        ];
        tilesSvg = coords
          .slice(0, count)
          .map(([cx, cy], idx) => {
            const filled = filledTiles.has(idx);
            const col = tilePalette[idx % tilePalette.length]!;
            return `<polygon class="tile-hit" data-tile-idx="${idx}" points="${renderHexPoints(cx!, cy!, 36)}"
              fill="${filled ? col : '#f1f5f9'}" stroke="#ffffff" stroke-width="3" role="button" tabindex="0" aria-label="کاشی شش‌ضلعی ${toPersianDigits(idx + 1)}"/>`;
          })
          .join('');
      } else {
        tilesSvg = Array.from({ length: count }, (_, idx) => {
          const r = Math.floor(idx / 3);
          const c = idx % 3;
          const x = 72 + c * 58;
          const y = 24 + r * 58;
          const filled = filledTiles.has(idx);
          const col = tilePalette[(r + c) % tilePalette.length]!;
          return `<rect class="tile-hit" data-tile-idx="${idx}" x="${x}" y="${y}" width="58" height="58"
            fill="${filled ? col : '#f1f5f9'}" stroke="#ffffff" stroke-width="3" role="button" tabindex="0" aria-label="کاشی مربع ${toPersianDigits(idx + 1)}"/>`;
        }).join('');
      }

      stageHtml = `
        <div class="visual-stage-card">
          <svg viewBox="0 0 320 226" class="tangram-svg" role="group" aria-label="دیوار کاشی‌کاری ایرانی">
            <rect x="2" y="2" width="316" height="222" rx="20" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="2.5"/>
            ${tilesSvg}
          </svg>
          <p class="tally-readout">کاشی‌های چسبانده‌شده: <strong>${toPersianDigits(filledTiles.size)} از ${toPersianDigits(count)}</strong></p>
        </div>
      `;
    } else {
      stageHtml = `
        <div class="choice-grid i2-two-col">
          ${(level.tileChoices ?? [])
            .map(
              (ch) => `<button type="button" class="choice-tile ${selectedQuizTile === ch.kind ? 'is-selected' : ''}" data-tile-quiz="${ch.kind}">
                ${ch.label}
              </button>`,
            )
            .join('')}
        </div>
        <div class="preview-submit-row">
          <button type="button" class="btn-primary" data-check-quiz="1">بررسی پاسخ</button>
        </div>
      `;
    }

    const wrap = document.createElement('div');
    wrap.className = 'station-stage-body';
    wrap.innerHTML = `
      <div class="station-prompt-card"><p class="station-prompt-text">${level.promptText}</p></div>
      ${stageHtml}
      <p class="preview-feedback" role="status" aria-live="polite">${feedbackText}</p>
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-pick-piece]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedPieceId = btn.dataset['pickPiece'] ?? null;
        sfx.playClick();
        feedbackText = '';
        render();
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-rot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!selectedPieceId) return;
        const delta = Number(btn.dataset['rot']);
        const next = normalizeAngle360((rotations.get(selectedPieceId) ?? 0) + delta);
        rotations.set(selectedPieceId, next);
        sfx.playBeadMove(next / 45);
        render();
      });
    });

    wrap.querySelectorAll<SVGGElement>('[data-slot-id]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-slot-id');
        const slotPiece = level.pieces?.find((p) => p.id === id);
        if (slotPiece && !placedIds.has(slotPiece.id)) {
          trySnapToSlot(slotPiece);
        }
      });
    });

    wrap.querySelectorAll<SVGElement>('[data-tile-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.getAttribute('data-tile-idx'));
        if (!filledTiles.has(idx)) {
          filledTiles.add(idx);
          sfx.playBeadMove(filledTiles.size);
          if (filledTiles.size >= (level.tileCount ?? 9)) {
            store.recordAttempt({
              skillId: meta.skillId,
              label: meta.skillLabel,
              islandId: 3,
              correct: true,
              usedHint,
            });
            feedbackText = 'چه کاشی‌کاری زیبایی! هیچ جای خالی بین کاشی‌ها نماند!';
            render();
            completeLevel();
            return;
          }
          render();
        }
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-tile-quiz]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedQuizTile = (btn.dataset['tileQuiz'] as TileShapeKind) ?? null;
        sfx.playClick();
        render();
      });
    });

    wrap.querySelector('[data-check-quiz]')?.addEventListener('click', handleCheckQuiz);

    shell.stage.replaceChildren(wrap);
  };

  initLevel();
  render();

  return () => {
    if (advanceTimer !== null) window.clearTimeout(advanceTimer);
    shell.destroy();
  };
}
