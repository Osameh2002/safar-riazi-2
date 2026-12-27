import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionSeed } from '../dist/js/core/rng.js';
import { validatePersianText } from '../dist/js/core/persian.js';
import { getIslandMeta } from '../dist/js/core/islands.js';
import { createMemoryStorage, createProgressStore } from '../dist/js/core/progress.js';
import {
  applyExchangeAction,
  approxAddSub,
  compareThreeDigit,
  computeColumnAdd3,
  computeColumnSub3,
  computeI6StationStars,
  evaluateI6Attempt,
  generateI6S1Levels,
  generateI6S2Levels,
  generateI6S3Levels,
  generateI6S4Levels,
  generateI6S5Levels,
  isI6S2GoalMet,
  ISLAND6_STATIONS,
  roundToNearestHundred,
  roundToNearestTen,
  trayValue,
} from '../dist/js/games/island6/logic.js';

describe('Island 6 — Metadata, Infinite Practice & Zero-Punishment Scaffolding', () => {
  it('marks Island 6 ready with 5 clean Persian stations', () => {
    assert.equal(getIslandMeta(6).availability, 'ready');
    assert.equal(ISLAND6_STATIONS.length, 5);
    for (const s of ISLAND6_STATIONS) {
      for (const txt of [s.title, s.subtitle, s.skillLabel]) {
        const check = validatePersianText(txt);
        assert.equal(check.ok, true, `Station ${s.id} issue in "${txt}": ${check.issues.join(', ')}`);
      }
    }
  });

  it('produces unique seeds via createSessionSeed() and applies gentle-retry/guided-hint', () => {
    const seeds = new Set(Array.from({ length: 20 }, () => createSessionSeed('island6-s3')));
    assert.equal(seeds.size, 20);
    const runs = new Set(
      Array.from({ length: 12 }, () =>
        JSON.stringify(generateI6S3Levels(createSessionSeed('i6-s3')).map((l) => l.info.total)),
      ),
    );
    assert.ok(runs.size >= 2);
    assert.deepEqual(evaluateI6Attempt(0, false), { outcome: 'gentle-retry', nextMistakes: 1 });
    assert.deepEqual(evaluateI6Attempt(1, false), { outcome: 'guided-hint', nextMistakes: 2 });
    assert.equal(computeI6StationStars(6, 0), 3);
    assert.equal(computeI6StationStars(6, 12), 1);
  });
});

describe('Island 6, Station 1 — 3-Digit Comparison (H -> T -> O)', () => {
  it('identifies deciding place value accurately for hundreds, tens, ones, and equal', () => {
    assert.deepEqual(compareThreeDigit(312, 289), { sign: '>', decidedBy: 'hundreds' });
    assert.deepEqual(compareThreeDigit(425, 451), { sign: '<', decidedBy: 'tens' });
    assert.deepEqual(compareThreeDigit(324, 326), { sign: '<', decidedBy: 'ones' });
    assert.deepEqual(compareThreeDigit(508, 508), { sign: '=', decidedBy: 'equal' });
    assert.deepEqual(compareThreeDigit(409, 490), { sign: '<', decidedBy: 'tens' });
  });

  it('generates 5 deterministic levels covering all comparison types', () => {
    const a = generateI6S1Levels(6100);
    const b = generateI6S1Levels(6100);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].expected.decidedBy, 'hundreds');
    assert.equal(a[1].expected.decidedBy, 'tens');
    assert.equal(a[2].expected.decidedBy, 'ones');
    assert.equal(a[3].expected.decidedBy, 'equal');
    assert.equal(a[4].expected.decidedBy, 'tens');
  });
});

describe('Island 6, Station 2 — Mutual Regrouping Machine (100 <-> 10 <-> 1)', () => {
  it('preserves total value across open-100, open-10, pack-10, and pack-100', () => {
    const start = { h: 3, t: 0, o: 2 };
    const v0 = trayValue(start);
    const r1 = applyExchangeAction(start, 'open-100');
    assert.equal(r1.ok, true);
    assert.deepEqual(r1.state, { h: 2, t: 10, o: 2 });
    assert.equal(trayValue(r1.state), v0);

    const r2 = applyExchangeAction(r1.state, 'open-10');
    assert.equal(r2.ok, true);
    assert.deepEqual(r2.state, { h: 2, t: 9, o: 12 });
    assert.equal(trayValue(r2.state), v0);

    const r3 = applyExchangeAction(r2.state, 'pack-10');
    assert.deepEqual(r3.state, { h: 2, t: 10, o: 2 });
    const r4 = applyExchangeAction(r3.state, 'pack-100');
    assert.deepEqual(r4.state, start);
    assert.equal(applyExchangeAction({ h: 0, t: 2, o: 1 }, 'open-100').ok, false);
  });

  it('generates 5 valid levels including zero-tens double borrow prep', () => {
    const levels = generateI6S2Levels(6200);
    assert.equal(levels.length, 5);
    assert.equal(levels[2].initial.t, 0);
    assert.equal(isI6S2GoalMet(levels[2].initial, levels[2]), false);
    const step1 = applyExchangeAction(levels[2].initial, 'open-100').state;
    const step2 = applyExchangeAction(step1, 'open-10').state;
    assert.equal(isI6S2GoalMet(step2, levels[2]), true);
  });
});

describe('Island 6, Station 3 — Columnar 3-Digit Addition', () => {
  it('computes carries and step-by-step H->T->O totals accurately', () => {
    assert.deepEqual(computeColumnAdd3(214, 342), {
      total: 556,
      carryToTen: 0,
      carryToHundred: 0,
      stepH: 514,
      stepHT: 554,
    });
    assert.deepEqual(computeColumnAdd3(227, 348), {
      total: 575,
      carryToTen: 1,
      carryToHundred: 0,
      stepH: 527,
      stepHT: 567,
    });
    assert.deepEqual(computeColumnAdd3(257, 165), {
      total: 422,
      carryToTen: 1,
      carryToHundred: 1,
      stepH: 357,
      stepHT: 417,
    });
    assert.deepEqual(computeColumnAdd3(205, 147), {
      total: 352,
      carryToTen: 1,
      carryToHundred: 0,
      stepH: 305,
      stepHT: 345,
    });
  });

  it('generates 6 progressive deterministic levels covering zero-tens and carries', () => {
    const levels = generateI6S3Levels(6300);
    assert.deepEqual(levels, generateI6S3Levels(6300));
    assert.equal(levels.length, 6);
    assert.equal(levels[0].info.carryToTen, 0);
    assert.equal(levels[2].info.carryToTen, 1);
    assert.equal(levels[3].info.carryToHundred, 1);
    assert.equal(levels[4].info.carryToTen, 1);
    assert.equal(levels[4].info.carryToHundred, 1);
    assert.equal(levels[5].info.carryToTen, 1);
    for (const l of levels) {
      assert.ok(l.choices.includes(l.info.total));
    }
  });
});

describe('Island 6, Station 4 — Columnar 3-Digit Subtraction', () => {
  it('detects borrows including zero-in-tens and double-zero hundreds accurately', () => {
    assert.deepEqual(computeColumnSub3(457, 124), {
      diff: 333,
      borrowTenToOne: false,
      borrowHundredToTen: false,
      zeroInTens: false,
    });
    assert.deepEqual(computeColumnSub3(405, 128), {
      diff: 277,
      borrowTenToOne: true,
      borrowHundredToTen: true,
      zeroInTens: true,
    });
    assert.deepEqual(computeColumnSub3(800, 125), {
      diff: 675,
      borrowTenToOne: true,
      borrowHundredToTen: true,
      zeroInTens: true,
    });
  });

  it('generates 6 progressive deterministic levels with positive differences', () => {
    const levels = generateI6S4Levels(6400);
    assert.deepEqual(levels, generateI6S4Levels(6400));
    assert.equal(levels.length, 6);
    assert.equal(levels[0].info.borrowTenToOne, false);
    assert.equal(levels[2].info.borrowTenToOne, true);
    assert.equal(levels[3].info.borrowHundredToTen, true);
    assert.equal(levels[4].info.zeroInTens, true);
    assert.equal(levels[5].a % 100, 0);
    for (const l of levels) {
      assert.ok(l.info.diff > 0);
      assert.ok(l.choices.includes(l.info.diff));
    }
  });
});

describe('Island 6, Station 5 — Rounding Estimate & Sub-Problem Strategy (زیرمسئله)', () => {
  it('rounds to nearest hundred and ten and computes approximate sums/diffs', () => {
    assert.equal(roundToNearestHundred(289), 300);
    assert.equal(roundToNearestHundred(418), 400);
    assert.equal(roundToNearestTen(542), 540);
    assert.equal(roundToNearestTen(218), 220);
    assert.deepEqual(approxAddSub(289, 208, '+', 'hundred'), { ra: 300, rb: 200, result: 500 });
    assert.deepEqual(approxAddSub(542, 218, '-', 'ten'), { ra: 540, rb: 220, result: 320 });
  });

  it('generates 2 approx levels + 3 two-step sub-problem levels with valid choices', () => {
    const levels = generateI6S5Levels(6500);
    assert.deepEqual(levels, generateI6S5Levels(6500));
    assert.equal(levels.length, 5);
    assert.equal(levels[0].mode, 'approx');
    assert.equal(levels[0].roundMode, 'hundred');
    assert.ok(levels[0].choices?.includes(levels[0].approxAns.result));
    assert.equal(levels[1].mode, 'approx');
    assert.equal(levels[1].roundMode, 'ten');
    assert.ok(levels[1].choices?.includes(levels[1].approxAns.result));
    for (let i = 2; i <= 4; i++) {
      assert.equal(levels[i].mode, 'subproblem');
      assert.ok(levels[i].stepAChoices?.includes(levels[i].stepAAns));
      assert.ok(levels[i].stepBChoices?.includes(levels[i].stepBAns));
    }
  });
});

describe('Island 6 — Progress Auto-Unlock of Island 7', () => {
  it('unlocks Island 7 and awards sticker-island-6 only after all 5 stations complete', () => {
    const store = createProgressStore(createMemoryStorage());
    const meta6 = getIslandMeta(6);
    for (let s = 1; s <= 4; s++) {
      store.recordStationResult(6, s, 3, ISLAND6_STATIONS.length);
      assert.equal(store.getState().islands[7].unlocked, false);
    }
    store.recordStationResult(6, 5, 2, ISLAND6_STATIONS.length);
    store.awardSticker(meta6.stickerId);
    assert.equal(store.getState().islands[7].unlocked, true);
    assert.equal(store.getIslandStationSummary(6, ISLAND6_STATIONS.length).isIslandComplete, true);
    assert.ok(store.getState().stickers.includes('sticker-island-6'));
  });
});
