import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGridPath,
  computeI2StationStars,
  evaluateI2Attempt,
  generateColorPairs,
  generateI2Station1Levels,
  generateI2Station2Levels,
  generateI2Station3Levels,
  generateI2Station4Levels,
  generateI2Station5Levels,
  generateOrderedAdditionPairs,
  getSurroundingTens,
  ISLAND2_STATIONS,
  makeTenDecomposition,
  PATTERN_COLORS,
  roundToNearestTen,
  solveTwoDigitColumn,
} from '../dist/js/games/island2/logic.js';
import {
  angleToNearestFiveMinute,
  formatClockLabel,
  formatDigitalTimePersian,
  getClockAngles,
  stepClockMinutes,
} from '../dist/js/engine/clock-widget.js';
import { validatePersianText } from '../dist/js/core/persian.js';
import { createMemoryStorage, createProgressStore } from '../dist/js/core/progress.js';

describe('Island 2 — Governance, Metadata & Zero-Punishment Scaffolding', () => {
  it('defines 5 stations with authentic Persian Unicode text (zero Arabic ي/ك or ASCII digits)', () => {
    assert.equal(ISLAND2_STATIONS.length, 5);
    for (const s of ISLAND2_STATIONS) {
      for (const txt of [s.title, s.subtitle, s.skillLabel]) {
        const res = validatePersianText(txt);
        assert.equal(res.ok, true, `Station ${s.id} text issue in "${txt}": ${res.issues.join(', ')}`);
      }
    }
  });

  it('evaluates attempts with zero-punishment scaffolding and 1..3 star floor', () => {
    assert.deepEqual(evaluateI2Attempt(0, true), { outcome: 'correct', nextMistakes: 0 });
    assert.deepEqual(evaluateI2Attempt(0, false), { outcome: 'gentle-retry', nextMistakes: 1 });
    assert.deepEqual(evaluateI2Attempt(1, false), { outcome: 'guided-hint', nextMistakes: 2 });
    assert.equal(computeI2StationStars(5, 0), 3);
    assert.equal(computeI2StationStars(5, 3), 2);
    assert.equal(computeI2StationStars(5, 9), 1);
  });
});

describe('Island 2, Station 1 — Tens Jumps & Rounding to Nearest Ten', () => {
  it('rounds integers 0..99 accurately including midpoint 5 -> next ten rule', () => {
    assert.equal(roundToNearestTen(0), 0);
    assert.equal(roundToNearestTen(23), 20);
    assert.equal(roundToNearestTen(24), 20);
    assert.equal(roundToNearestTen(25), 30, '25 must round up to 30');
    assert.equal(roundToNearestTen(28), 30);
    assert.equal(roundToNearestTen(65), 70);
    assert.equal(roundToNearestTen(94), 90);
    assert.equal(roundToNearestTen(95), 100);
    assert.deepEqual(getSurroundingTens(23), { lower: 20, upper: 30 });
    assert.throws(() => roundToNearestTen(-1), RangeError);
    assert.throws(() => roundToNearestTen(100), RangeError);
  });

  it('generates 5 deterministic progressive tens-jump and rounding levels', () => {
    const a = generateI2Station1Levels(2100);
    const b = generateI2Station1Levels(2100);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].mode, 'tens-add');
    assert.equal(a[1].mode, 'tens-sub');
    assert.equal(a[2].mode, 'round-nearest');
    assert.equal(a[3].mode, 'round-nearest');
    assert.equal(a[3].isMidpoint, true);
    assert.equal(a[3].start % 10, 5);
    assert.equal(a[3].target, a[3].start + 5);
  });
});

describe('Island 2, Station 2 — Doubles & Make-Ten Strategy (۱۰‌سازی)', () => {
  it('decomposes make-ten sums accurately (e.g. 7 + 6 -> need 3, remainder 3, sum 13)', () => {
    assert.deepEqual(makeTenDecomposition(7, 6), {
      a: 7,
      b: 6,
      needToTen: 3,
      remainder: 3,
      sum: 13,
    });
    assert.deepEqual(makeTenDecomposition(8, 5), {
      a: 8,
      b: 5,
      needToTen: 2,
      remainder: 3,
      sum: 13,
    });
    assert.deepEqual(makeTenDecomposition(9, 9), {
      a: 9,
      b: 9,
      needToTen: 1,
      remainder: 8,
      sum: 18,
    });
    assert.throws(() => makeTenDecomposition(4, 5), RangeError);
  });

  it('generates 6 deterministic doubles + make-ten levels with valid choices', () => {
    const a = generateI2Station2Levels(2200);
    const b = generateI2Station2Levels(2200);
    assert.deepEqual(a, b);
    assert.equal(a.length, 6);
    assert.equal(a[0].mode, 'doubles');
    assert.equal(a[0].a, a[0].b);
    assert.equal(a[1].mode, 'doubles');
    for (let i = 2; i < 6; i++) {
      assert.equal(a[i].mode, 'make-ten');
      assert.ok(a[i].choices.includes(a[i].sum));
      assert.equal(a[i].a + a[i].needToTen, 10);
      assert.equal(10 + a[i].remainder, a[i].sum);
    }
  });
});

describe('Island 2, Station 3 — 1..99 Number Chart Train', () => {
  it('computes exact vertical-then-horizontal paths on 1..99 chart for add and sub', () => {
    const addPath = computeGridPath(24, 32);
    assert.equal(addPath.tensSteps, 3);
    assert.equal(addPath.onesSteps, 2);
    assert.equal(addPath.intermediate, 54);
    assert.equal(addPath.target, 56);
    assert.deepEqual(addPath.path, [24, 34, 44, 54, 55, 56]);

    const subPath = computeGridPath(68, -25);
    assert.equal(subPath.tensSteps, -2);
    assert.equal(subPath.onesSteps, -5);
    assert.equal(subPath.intermediate, 48);
    assert.equal(subPath.target, 43);
    assert.deepEqual(subPath.path, [68, 58, 48, 47, 46, 45, 44, 43]);

    assert.throws(() => computeGridPath(90, 20), RangeError);
    assert.throws(() => computeGridPath(10, -15), RangeError);
  });

  it('generates 5 deterministic levels covering simple and carry/borrow chart crossings', () => {
    const a = generateI2Station3Levels(2300);
    const b = generateI2Station3Levels(2300);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].op, '+');
    assert.equal(a[2].op, '-');
    assert.equal(a[4].op, '-');
    for (const lvl of a) {
      assert.ok(lvl.plan.target >= 1 && lvl.plan.target <= 99);
    }
  });
});

describe('Island 2, Station 4 — Tens-First Column Addition, Subtraction & Estimation', () => {
  it('solves simple, carry, ten-opening borrow, and rounded estimation accurately', () => {
    const simpleAdd = solveTwoDigitColumn(34, 23, '+');
    assert.equal(simpleAdd.afterTensValue, 50);
    assert.equal(simpleAdd.hasCarry, false);
    assert.equal(simpleAdd.result, 57);

    const carryAdd = solveTwoDigitColumn(24, 37, '+');
    assert.equal(carryAdd.afterTensValue, 50);
    assert.equal(carryAdd.hasCarry, true);
    assert.equal(carryAdd.result, 61);

    const simpleSub = solveTwoDigitColumn(47, 22, '-');
    assert.equal(simpleSub.afterTensValue, 27);
    assert.equal(simpleSub.hasBorrow, false);
    assert.equal(simpleSub.result, 25);

    const borrowSub = solveTwoDigitColumn(35, 17, '-');
    assert.equal(borrowSub.afterTensValue, 25);
    assert.equal(borrowSub.hasBorrow, true);
    assert.equal(borrowSub.result, 18);

    const est = solveTwoDigitColumn(28, 31, '+');
    assert.equal(est.estimatedA, 30);
    assert.equal(est.estimatedB, 30);
    assert.equal(est.estimatedResult, 60);

    assert.throws(() => solveTwoDigitColumn(20, 35, '-'), RangeError);
    assert.throws(() => solveTwoDigitColumn(60, 50, '+'), RangeError);
  });

  it('generates 6 progressive column + estimation levels with exact choices', () => {
    const a = generateI2Station4Levels(2400);
    const b = generateI2Station4Levels(2400);
    assert.deepEqual(a, b);
    assert.equal(a.length, 6);
    assert.equal(a[0].solution.hasCarry, false);
    assert.equal(a[1].solution.hasBorrow, false);
    assert.equal(a[2].solution.hasCarry, true);
    assert.equal(a[3].solution.hasBorrow, true);
    assert.equal(a[4].solution.hasCarry, true);
    assert.equal(a[5].mode, 'estimate');

    for (const lvl of a) {
      const target = lvl.mode === 'estimate' ? lvl.solution.estimatedResult : lvl.solution.result;
      assert.ok(lvl.choices.includes(target));
    }
  });
});

describe('Island 2, Station 5 — Systematic Patterns & Clock Level 2 (5-Minute Steps)', () => {
  it('generates complete systematic color combinations and ordered addition pairs', () => {
    const combos = generateColorPairs(
      [PATTERN_COLORS.red, PATTERN_COLORS.blue],
      [PATTERN_COLORS.yellow, PATTERN_COLORS.green, PATTERN_COLORS.purple],
    );
    assert.equal(combos.length, 6);
    assert.equal(new Set(combos.map((c) => c.key)).size, 6);

    const pairs7 = generateOrderedAdditionPairs(7);
    assert.equal(pairs7.length, 6);
    assert.deepEqual(
      pairs7.map((p) => [p.first, p.second]),
      [
        [1, 6],
        [2, 5],
        [3, 4],
        [4, 3],
        [5, 2],
        [6, 1],
      ],
    );
  });

  it('supports 5-minute snapping, minute stepping across hour boundaries, and Persian formatting in clock-widget.ts', () => {
    assert.equal(angleToNearestFiveMinute(0), 0);
    assert.equal(angleToNearestFiveMinute(90), 15);
    assert.equal(angleToNearestFiveMinute(120), 20);
    assert.equal(angleToNearestFiveMinute(180), 30);
    assert.equal(angleToNearestFiveMinute(330), 55);
    assert.equal(angleToNearestFiveMinute(358), 0);

    assert.deepEqual(stepClockMinutes({ hour: 4, minute: 55 }, 5), { hour: 5, minute: 0 });
    assert.deepEqual(stepClockMinutes({ hour: 12, minute: 55 }, 5), { hour: 1, minute: 0 });
    assert.deepEqual(stepClockMinutes({ hour: 1, minute: 0 }, -5), { hour: 12, minute: 55 });
    assert.deepEqual(stepClockMinutes({ hour: 7, minute: 15 }, 5), { hour: 7, minute: 20 });

    assert.deepEqual(getClockAngles(4, 15), { hourDeg: 127.5, minuteDeg: 90 });
    assert.deepEqual(getClockAngles(7, 20), { hourDeg: 220, minuteDeg: 120 });

    assert.equal(formatDigitalTimePersian(4, 15), '۴:۱۵');
    assert.equal(formatDigitalTimePersian(7, 5), '۷:۰۵');
    assert.equal(formatClockLabel(4, 15), 'ساعت ۴ و ۱۵ دقیقه');
    assert.equal(formatClockLabel(7, 20), 'ساعت ۷ و ۲۰ دقیقه');
    assert.equal(validatePersianText(formatClockLabel(7, 20)).ok, true);
  });

  it('generates 5 deterministic Station 5 levels (3 pattern + 2 five-minute clocks)', () => {
    const a = generateI2Station5Levels(2500);
    const b = generateI2Station5Levels(2500);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].expectedCombos?.length, 4);
    assert.equal(a[1].expectedCombos?.length, 6);
    assert.equal(a[2].mode, 'pattern-sums');
    assert.equal(a[3].mode, 'clock-read-5min');
    assert.equal((a[3].targetMinute ?? 0) % 5, 0);
    assert.equal(a[4].mode, 'clock-set-5min');
    assert.equal((a[4].targetMinute ?? 0) % 5, 0);
    for (const lvl of a) {
      assert.equal(validatePersianText(lvl.promptText).ok, true, `Prompt invalid: ${lvl.promptText}`);
    }
  });
});

describe('Progress Integration — Completing Island 2 Automatically Unlocks Island 3', () => {
  it('tracks all 5 Island 2 stations and unlocks Island 3 once all 5 finish', () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage);

    for (let s = 1; s <= 4; s++) {
      store.recordStationResult(2, s, 3, 5);
      assert.equal(store.getStationStars(2, s), 3);
      assert.equal(store.getState().islands[3].unlocked, false);
    }

    store.recordStationResult(2, 5, 2, 5);
    const summary = store.getIslandStationSummary(2, 5);
    assert.equal(summary.completedCount, 5);
    assert.equal(summary.totalStars, 14);
    assert.equal(summary.isIslandComplete, true);
    assert.equal(store.getState().islands[3].unlocked, true, 'Island 3 must auto-unlock after Island 2 finishes');
  });
});
