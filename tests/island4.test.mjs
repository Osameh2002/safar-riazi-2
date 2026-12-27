import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionSeed } from '../dist/js/core/rng.js';
import { numberToPersianWords, validatePersianText } from '../dist/js/core/persian.js';
import { createMemoryStorage, createProgressStore } from '../dist/js/core/progress.js';
import {
  addElapsedTime,
  formatClockLabel,
  formatDigitalTimePersian,
  formatElapsedDurationFa,
} from '../dist/js/engine/clock-widget.js';
import {
  bridgeHundredPlan,
  calculateCoinTotal,
  computeI4StationStars,
  evaluateI4Attempt,
  exchangeCoins,
  expandThreeDigit,
  filterThreeDigitNumbers,
  generateI4S1Levels,
  generateI4S2Levels,
  generateI4S3Levels,
  generateI4S4Levels,
  generateI4S5Levels,
  generateValidThreeDigitNumbers,
  ISLAND4_STATIONS,
  nearestTenThreeDigit,
  regroupThreeDigit,
  truncateOnes,
  truncateTensAndOnes,
} from '../dist/js/games/island4/logic.js';

describe('Island 4 — Metadata, Infinite Practice & Zero-Punishment Scaffolding', () => {
  it('defines 5 stations with clean Persian Unicode (zero Arabic ي/ك or ASCII digits)', () => {
    assert.equal(ISLAND4_STATIONS.length, 5);
    for (const s of ISLAND4_STATIONS) {
      for (const txt of [s.title, s.subtitle, s.skillLabel]) {
        const check = validatePersianText(txt);
        assert.equal(check.ok, true, `Station ${s.id} text issue in "${txt}": ${check.issues.join(', ')}`);
      }
    }
  });

  it('produces varied exercises via createSessionSeed() and enforces 1..3 stars', () => {
    const seeds = new Set(Array.from({ length: 20 }, () => createSessionSeed('island4-s1')));
    assert.equal(seeds.size, 20);
    const runs = new Set(
      Array.from({ length: 10 }, () =>
        JSON.stringify(generateI4S2Levels(createSessionSeed('i4-s2')).map((l) => l.target)),
      ),
    );
    assert.ok(runs.size >= 2);

    assert.deepEqual(evaluateI4Attempt(0, false), { outcome: 'gentle-retry', nextMistakes: 1 });
    assert.deepEqual(evaluateI4Attempt(1, false), { outcome: 'guided-hint', nextMistakes: 2 });
    assert.equal(computeI4StationStars(5, 0), 3);
    assert.equal(computeI4StationStars(5, 10), 1);
  });
});

describe('Island 4, Station 1 — Coin Exchange & 100-Complements', () => {
  it('auto-exchanges 10x1 -> 1x10 and 10x10 -> 1x100 and totals Rials accurately', () => {
    assert.deepEqual(exchangeCoins({ c1: 12, c10: 0, c100: 0 }), {
      c1: 2,
      c10: 1,
      c100: 0,
      swapsTo10: 1,
      swapsTo100: 0,
    });
    assert.deepEqual(exchangeCoins({ c1: 10, c10: 9, c100: 0 }), {
      c1: 0,
      c10: 0,
      c100: 1,
      swapsTo10: 1,
      swapsTo100: 1,
    });
    assert.equal(calculateCoinTotal({ c100: 2, c50: 2, c10: 3, c1: 4 }), 334);
  });

  it('generates 5 deterministic levels covering exchange, counting, complements, and 50/100 build', () => {
    const a = generateI4S1Levels(4100);
    const b = generateI4S1Levels(4100);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].mode, 'exchange-1-10');
    assert.equal(a[1].mode, 'exchange-10-100');
    assert.equal(a[3].mode, 'complement-100');
    assert.ok(a[3].choices?.includes(a[3].target));
    assert.equal(a[4].mode, 'build-50-100');
  });
});

describe('Island 4, Station 2 — 3-Rod Abacus, Cascading Regroup & Zero Placeholders', () => {
  it('regroups cascading 10 ones -> 1 ten -> 1 hundred accurately', () => {
    assert.deepEqual(regroupThreeDigit(0, 9, 10), {
      hundreds: 1,
      tens: 0,
      ones: 0,
      regroupedTo10: 1,
      regroupedTo100: 1,
    });
    assert.deepEqual(regroupThreeDigit(2, 11, 14), {
      hundreds: 3,
      tens: 2,
      ones: 4,
      regroupedTo10: 1,
      regroupedTo100: 1,
    });
    assert.deepEqual(expandThreeDigit(564), {
      hundreds: 500,
      tens: 60,
      ones: 4,
      expr: '500 + 60 + 4 = 564',
    });
    assert.equal(numberToPersianWords(205), 'دویست و پنج');
    assert.equal(numberToPersianWords(409), 'چهارصد و نه');
    assert.equal(numberToPersianWords(250), 'دویست و پنجاه');
  });

  it('generates 6 deterministic levels with zero-tens, zero-ones, regroup, expanded, and words', () => {
    const a = generateI4S2Levels(4200);
    const b = generateI4S2Levels(4200);
    assert.deepEqual(a, b);
    assert.equal(a.length, 6);
    assert.equal(Math.floor((a[0].target % 100) / 10), 0, 'L1 must have zero in tens place');
    assert.equal(a[1].target % 10, 0, 'L2 must have zero in ones place');
    assert.ok(a[2].target >= 101, 'L3 crosses 100 from 98');
    assert.ok(a[3].exprChoices?.includes(expandThreeDigit(a[3].target).expr));
    assert.ok(a[4].wordChoices?.includes(numberToPersianWords(a[4].target)));
  });
});

describe('Island 4, Station 3 — Axis Patterns & 3-Digit Rounding Methods', () => {
  it('computes truncate-ones, truncate-tens-and-ones, and nearest-ten accurately', () => {
    assert.equal(truncateOnes(731), 730);
    assert.equal(truncateOnes(596), 590);
    assert.equal(truncateTensAndOnes(124), 100);
    assert.equal(truncateTensAndOnes(417), 400);
    assert.equal(nearestTenThreeDigit(278), 280);
    assert.equal(nearestTenThreeDigit(342), 340);
  });

  it('generates 5 deterministic levels with explicit method badges', () => {
    const a = generateI4S3Levels(4300);
    const b = generateI4S3Levels(4300);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[2].methodBadge, 'روش: حذف یکان');
    assert.equal(a[3].methodBadge, 'روش: حذف یکان و دهگان');
    assert.equal(a[4].methodBadge, 'روش: نزدیک‌ترین ده‌تایی');
    for (const lvl of a) assert.ok(lvl.choices.includes(lvl.target));
  });
});

describe('Island 4, Station 4 — Bridge Across 100 & Full Hundreds', () => {
  it('decomposes add/sub across 100 cleanly', () => {
    assert.deepEqual(bridgeHundredPlan(98, 6, '+'), {
      a: 98,
      b: 6,
      op: '+',
      toHundred: 2,
      rest: 4,
      result: 104,
    });
    assert.deepEqual(bridgeHundredPlan(105, 9, '-'), {
      a: 105,
      b: 9,
      op: '-',
      toHundred: 5,
      rest: 4,
      result: 96,
    });
    const levels = generateI4S4Levels(4400);
    assert.equal(levels.length, 6);
    for (const lvl of levels) assert.ok(lvl.choices.includes(lvl.plan.result));
  });
});

describe('Island 4, Station 5 — Elimination Filter & Clock Level 4 (Elapsed Time)', () => {
  it('generates strictly 4 valid 3-digit numbers when 0 is one of the 3 cards (never 0 in hundreds)', () => {
    const withZero = generateValidThreeDigitNumbers(0, 3, 7);
    assert.deepEqual(withZero, [307, 370, 703, 730]);
    assert.equal(withZero.length, 4);

    const noZero = generateValidThreeDigitNumbers(2, 5, 3);
    assert.equal(noZero.length, 6);
    assert.deepEqual(filterThreeDigitNumbers(noZero, 'ones-plus-h-eq-t'), [253, 352]);
    assert.deepEqual(filterThreeDigitNumbers(withZero, 'ones-lt-tens'), [370, 730]);
    assert.deepEqual(filterThreeDigitNumbers(withZero, 'smallest'), [307]);
    assert.deepEqual(filterThreeDigitNumbers(withZero, 'ones-eq', 3), [703]);
  });

  it('computes elapsed times accurately including hour rollovers', () => {
    assert.deepEqual(addElapsedTime({ hour: 10, minute: 5 }, 10), { hour: 10, minute: 15 });
    assert.deepEqual(addElapsedTime({ hour: 7, minute: 45 }, 15), { hour: 8, minute: 0 });
    assert.deepEqual(addElapsedTime({ hour: 3, minute: 30 }, 30), { hour: 4, minute: 0 });
    assert.deepEqual(addElapsedTime({ hour: 12, minute: 50 }, 20), { hour: 1, minute: 10 });
    assert.equal(formatElapsedDurationFa(30), 'نیم ساعت');
    assert.equal(formatElapsedDurationFa(15), '۱۵ دقیقه');
    assert.equal(formatDigitalTimePersian(10, 15), '۱۰:۱۵');
    assert.equal(formatClockLabel(8, 0), 'ساعت ۸');

    const levels = generateI4S5Levels(4500);
    assert.equal(levels.length, 5);
    assert.equal(levels[0].validNumbers?.length, 4);
    assert.equal(levels[3].mode, 'clock-elapsed-read');
    assert.equal(levels[4].mode, 'clock-elapsed-set');
  });
});

describe('Progress Integration — Completing Island 4 Automatically Unlocks Island 5', () => {
  it('saves all 5 Island 4 stations and unlocks Island 5 once all 5 finish', () => {
    const store = createProgressStore(createMemoryStorage());
    for (let s = 1; s <= 4; s++) {
      store.recordStationResult(4, s, 3, 5);
      assert.equal(store.getState().islands[5].unlocked, false);
    }
    store.recordStationResult(4, 5, 2, 5);
    assert.equal(store.getIslandStationSummary(4, 5).isIslandComplete, true);
    assert.equal(store.getState().islands[5].unlocked, true);
  });
});
