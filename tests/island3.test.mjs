import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionSeed } from '../dist/js/core/rng.js';
import { validatePersianText } from '../dist/js/core/persian.js';
import { createMemoryStorage, createProgressStore } from '../dist/js/core/progress.js';
import {
  formatClockQuarterPhrase,
  formatDigitalTimePersian,
} from '../dist/js/engine/clock-widget.js';
import { generateStation1Levels } from '../dist/js/games/island1/logic.js';
import { generateI2Station1Levels } from '../dist/js/games/island2/logic.js';
import {
  canTileWithoutGaps,
  checkTangramSnap,
  computeI3StationStars,
  evaluateI3Attempt,
  generateGrowingStepSequence,
  generateI3Station1Levels,
  generateI3Station2Levels,
  generateI3Station3Levels,
  generateI3Station4Levels,
  generateI3Station5Levels,
  generateTriangularNumbers,
  getFourWayMirrors,
  getPolygonInfo,
  getShapeVertices,
  ISLAND3_STATIONS,
  isPolygonShape,
  mirrorCell,
  normalizeAngle360,
  validateFourWaySymmetry,
  validateHalfSymmetry,
} from '../dist/js/games/island3/logic.js';

describe('Infinite Practice Engine — createSessionSeed() across Islands 1, 2 & 3', () => {
  it('generates distinct valid uint32 seeds on rapid consecutive calls and across scopes', () => {
    const seeds = new Set();
    for (let i = 0; i < 30; i++) {
      const s = createSessionSeed('island3-s1');
      assert.equal(Number.isInteger(s) && s >= 0 && s <= 0xffffffff, true);
      seeds.add(s);
    }
    assert.equal(seeds.size, 30, 'consecutive session seeds must never repeat');

    // Verify exercises vary across fresh session seeds in Islands 1, 2, and 3
    const i1Runs = new Set(
      Array.from({ length: 8 }, () =>
        JSON.stringify(generateStation1Levels(createSessionSeed('i1-var')).map((l) => l.count)),
      ),
    );
    const i2Runs = new Set(
      Array.from({ length: 8 }, () =>
        JSON.stringify(generateI2Station1Levels(createSessionSeed('i2-var')).map((l) => l.target)),
      ),
    );
    const i3Runs = new Set(
      Array.from({ length: 8 }, () =>
        JSON.stringify(generateI3Station1Levels(createSessionSeed('i3-var')).map((l) => l.targetShape)),
      ),
    );
    assert.ok(i1Runs.size >= 2, 'Island 1 sessions must vary with fresh seeds');
    assert.ok(i2Runs.size >= 2, 'Island 2 sessions must vary with fresh seeds');
    assert.ok(i3Runs.size >= 2, 'Island 3 sessions must vary with fresh seeds');
  });
});

describe('Island 3 — Governance, Metadata & Zero-Punishment Scaffolding', () => {
  it('defines 5 stations with clean Persian Unicode (zero Arabic ي/ك or ASCII digits)', () => {
    assert.equal(ISLAND3_STATIONS.length, 5);
    for (const s of ISLAND3_STATIONS) {
      for (const txt of [s.title, s.subtitle, s.skillLabel]) {
        const res = validatePersianText(txt);
        assert.equal(res.ok, true, `Station ${s.id} text issue in "${txt}": ${res.issues.join(', ')}`);
      }
    }
  });

  it('implements zero-punishment scaffolding and 1..3 star guarantee', () => {
    assert.deepEqual(evaluateI3Attempt(0, true), { outcome: 'correct', nextMistakes: 0 });
    assert.deepEqual(evaluateI3Attempt(0, false), { outcome: 'gentle-retry', nextMistakes: 1 });
    assert.deepEqual(evaluateI3Attempt(1, false), { outcome: 'guided-hint', nextMistakes: 2 });
    assert.equal(computeI3StationStars(5, 0), 3);
    assert.equal(computeI3StationStars(5, 3), 2);
    assert.equal(computeI3StationStars(5, 10), 1);
  });
});

describe('Island 3, Station 1 — Polygons Factory (Sides, Corners, Circle & Square vs Rect)', () => {
  it('enforces sides === corners on all polygons and classifies circle as non-polygon', () => {
    for (const shape of ['triangle', 'square', 'rectangle', 'pentagon', 'hexagon']) {
      const info = getPolygonInfo(shape);
      assert.equal(isPolygonShape(shape), true);
      assert.equal(info.sides, info.corners);
      assert.equal(getShapeVertices(shape).length, info.sides);
    }
    const circle = getPolygonInfo('circle');
    assert.equal(isPolygonShape('circle'), false);
    assert.equal(circle.sides, 0);
    assert.equal(circle.corners, 0);
    assert.equal(getShapeVertices('circle').length, 0);
  });

  it('generates 5 deterministic progressive Station 1 levels', () => {
    const a = generateI3Station1Levels(3100);
    const b = generateI3Station1Levels(3100);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].mode, 'inspect-polygon');
    assert.equal(a[3].mode, 'non-polygon-pick');
    assert.equal(a[3].targetShape, 'circle');
    assert.equal(a[4].mode, 'square-vs-rect');
    assert.ok(a[4].questionChoices?.some((c) => c.id === a[4].correctChoiceId));
  });
});

describe('Island 3, Station 2 — 7-Piece Tangram & Iranian Tessellation', () => {
  it('validates magnetic snap distance, angle normalization, rotation symmetry, and tessellation', () => {
    assert.equal(normalizeAngle360(-90), 270);
    assert.equal(normalizeAngle360(405), 45);

    const exact = checkTangramSnap({ x: 100, y: 100 }, { x: 112, y: 108 }, 90, [0, 90, 180, 270], 30);
    assert.equal(exact.snapped, true);
    assert.equal(exact.rotationMatches, true);

    const badRot = checkTangramSnap({ x: 100, y: 100 }, { x: 100, y: 100 }, 45, [0, 90, 180, 270], 30);
    assert.equal(badRot.snapped, false);
    assert.equal(badRot.rotationMatches, false);

    const tooFar = checkTangramSnap({ x: 0, y: 0 }, { x: 100, y: 100 }, 0, [0], 30);
    assert.equal(tooFar.snapped, false);

    assert.equal(canTileWithoutGaps('triangle'), true);
    assert.equal(canTileWithoutGaps('square'), true);
    assert.equal(canTileWithoutGaps('hexagon'), true);
    assert.equal(canTileWithoutGaps('circle'), false);
  });

  it('generates 5 deterministic levels including a complete 7-piece tangram level', () => {
    const a = generateI3Station2Levels(3200);
    const b = generateI3Station2Levels(3200);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].mode, 'tangram');
    assert.equal(a[2].mode, 'tangram');
    assert.equal(a[2].pieces?.length, 7, 'Level 3 must contain all 7 classic Tangram pieces');
    assert.equal(a[3].mode, 'tessellation');
    assert.equal(a[4].mode, 'tessellation-quiz');
  });
});

describe('Island 3, Station 3 — Half Symmetry (Vertical & Horizontal Mirror)', () => {
  it('mirrors coordinates accurately and validates symmetric vs mismatched half grids', () => {
    assert.deepEqual(mirrorCell(1, 0, 4, 4, 'vertical'), { row: 1, col: 3 });
    assert.deepEqual(mirrorCell(0, 2, 4, 4, 'horizontal'), { row: 3, col: 2 });

    const validVert = [
      ['c1', null, null, 'c1'],
      [null, 'c2', 'c2', null],
    ];
    const r1 = validateHalfSymmetry(validVert, 'vertical');
    assert.equal(r1.isComplete, true);
    assert.equal(r1.isSymmetric, true);
    assert.equal(r1.mismatchedCells.length, 0);

    const brokenVert = [
      ['c1', null, null, 'c2'],
      [null, 'c2', null, null],
    ];
    const r2 = validateHalfSymmetry(brokenVert, 'vertical');
    assert.equal(r2.isComplete, false);
    assert.equal(r2.isSymmetric, false);
    assert.equal(r2.mismatchedCells.length, 2);
  });

  it('generates 5 deterministic symmetry & asymmetry levels', () => {
    const a = generateI3Station3Levels(3300);
    const b = generateI3Station3Levels(3300);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].axis, 'vertical');
    assert.equal(a[2].axis, 'horizontal');
    assert.equal(a[4].mode, 'asymmetry-detect');
    assert.equal(a[4].shapes?.filter((s) => !s.symmetric).length, 1);
  });
});

describe('Island 3, Station 4 — Four-Way Carpet Symmetry', () => {
  it('computes 4-way mirrors and validates full Persian carpet symmetry', () => {
    assert.deepEqual(getFourWayMirrors(0, 1, 4), [
      { row: 0, col: 1 },
      { row: 0, col: 2 },
      { row: 3, col: 1 },
      { row: 3, col: 2 },
    ]);

    const validCarpet = [
      ['p1', null, null, 'p1'],
      [null, 'p2', 'p2', null],
      [null, 'p2', 'p2', null],
      ['p1', null, null, 'p1'],
    ];
    const ok = validateFourWaySymmetry(validCarpet);
    assert.equal(ok.isComplete, true);
    assert.equal(ok.isSymmetric, true);

    const flawedCarpet = [
      ['p1', null, null, 'p1'],
      [null, 'p2', 'p2', null],
      [null, 'p2', 'p2', null],
      ['p1', null, null, null],
    ];
    const bad = validateFourWaySymmetry(flawedCarpet);
    assert.equal(bad.isComplete, false);
    assert.equal(bad.isSymmetric, false);
    assert.equal(bad.mismatchedCells.length, 1);
  });

  it('generates 5 deterministic 4x4 and 6x6 carpet levels', () => {
    const a = generateI3Station4Levels(3400);
    const b = generateI3Station4Levels(3400);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.deepEqual(
      a.map((l) => l.size),
      [4, 4, 6, 6, 6],
    );
  });
});

describe('Island 3, Station 5 — Pattern Detective & Clock Level 3 (Quarter & Half)', () => {
  it('generates triangular numbers, growing-step patterns, and Level 3 Persian clock phrases', () => {
    assert.deepEqual(generateTriangularNumbers(5), [1, 3, 6, 10, 15]);
    assert.deepEqual(generateGrowingStepSequence(1, 1, 1, 5), [1, 2, 4, 7, 11]);
    assert.deepEqual(generateGrowingStepSequence(3, 4, 0, 4), [3, 7, 11, 15]);

    assert.equal(formatClockQuarterPhrase(4, 0), 'ساعت ۴');
    assert.equal(formatClockQuarterPhrase(8, 15), 'ساعت ۸ و ربع');
    assert.equal(formatClockQuarterPhrase(3, 30), 'ساعت ۳ و نیم');
    assert.equal(formatClockQuarterPhrase(7, 45), 'یک ربع مانده به ۸');
    assert.equal(formatClockQuarterPhrase(12, 45), 'یک ربع مانده به ۱');
    assert.equal(formatDigitalTimePersian(8, 15), '۸:۱۵');
    assert.equal(formatDigitalTimePersian(3, 30), '۳:۳۰');
    assert.equal(validatePersianText(formatClockQuarterPhrase(12, 45)).ok, true);
  });

  it('generates 5 deterministic Station 5 levels (3 patterns + 2 quarter/half clocks)', () => {
    const a = generateI3Station5Levels(3500);
    const b = generateI3Station5Levels(3500);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].mode, 'pattern-triangular');
    assert.equal(a[1].mode, 'pattern-growing');
    assert.equal(a[3].mode, 'clock-quarter-read');
    assert.ok([15, 30, 45].includes(a[3].targetMinute));
    assert.equal(a[4].mode, 'clock-quarter-set');
    assert.ok([15, 30, 45].includes(a[4].targetMinute));
  });
});

describe('Progress Integration — Completing Island 3 Automatically Unlocks Island 4', () => {
  it('saves all 5 Island 3 stations and unlocks Island 4 upon finishing Station 5', () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage);

    for (let s = 1; s <= 4; s++) {
      store.recordStationResult(3, s, 3, 5);
      assert.equal(store.getStationStars(3, s), 3);
      assert.equal(store.getState().islands[4].unlocked, false);
    }

    store.recordStationResult(3, 5, 3, 5);
    const summary = store.getIslandStationSummary(3, 5);
    assert.equal(summary.completedCount, 5);
    assert.equal(summary.totalStars, 15);
    assert.equal(summary.isIslandComplete, true);
    assert.equal(store.getState().islands[4].unlocked, true, 'Island 4 must auto-unlock after Island 3 finishes');
  });
});
