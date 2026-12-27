import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionSeed } from '../dist/js/core/rng.js';
import { renderFractionMathML, validatePersianText } from '../dist/js/core/persian.js';
import { getIslandMeta } from '../dist/js/core/islands.js';
import { createMemoryStorage, createProgressStore } from '../dist/js/core/progress.js';
import {
  classifyEventChance,
  compareFractions,
  computeI7StationStars,
  evaluateI7Attempt,
  fractionNameFa,
  generateI7S1Levels,
  generateI7S2Levels,
  generateI7S3Levels,
  generateI7S4Levels,
  generateI7S5Levels,
  getDominantColor,
  getLeastColor,
  isEqualPartsCount,
  ISLAND7_STATIONS,
} from '../dist/js/games/island7/logic.js';

describe('Island 7 — Metadata, Infinite Practice & Scaffolding', () => {
  it('marks Island 7 ready and enforces clean Persian Unicode across 5 stations', () => {
    assert.equal(getIslandMeta(7).availability, 'ready');
    assert.equal(ISLAND7_STATIONS.length, 5);
    for (const s of ISLAND7_STATIONS) {
      for (const txt of [s.title, s.subtitle, s.skillLabel]) {
        const check = validatePersianText(txt);
        assert.equal(check.ok, true, `Station ${s.id} issue in "${txt}": ${check.issues.join(', ')}`);
      }
    }
  });

  it('produces unique seeds via createSessionSeed() and zero-punishment outcomes', () => {
    const seeds = new Set(Array.from({ length: 20 }, () => createSessionSeed('island7-s2')));
    assert.equal(seeds.size, 20);
    assert.deepEqual(evaluateI7Attempt(0, false), { outcome: 'gentle-retry', nextMistakes: 1 });
    assert.deepEqual(evaluateI7Attempt(1, false), { outcome: 'guided-hint', nextMistakes: 2 });
    assert.equal(computeI7StationStars(6, 0), 3);
    assert.equal(computeI7StationStars(6, 12), 1);
  });
});

describe('Island 7, Station 1 — Equal Parts', () => {
  it('validates equal parts range 2..6 and generates 5 deterministic levels', () => {
    assert.equal(isEqualPartsCount(4, 4), true);
    assert.equal(isEqualPartsCount(3, 4), false);
    assert.equal(isEqualPartsCount(1, 1), false);
    const a = generateI7S1Levels(7100);
    const b = generateI7S1Levels(7100);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].mode, 'identify-equal');
    assert.equal(a[1].mode, 'identify-equal');
    assert.equal(a[2].mode, 'cut-shape');
    assert.equal(a[4].mode, 'cut-shape');
  });
});

describe('Island 7, Station 2 — Fractions & MathML Core', () => {
  it('formats Persian fraction names and semantic MathML Core markup cleanly', () => {
    assert.equal(fractionNameFa(1, 2), 'نصف (یک‌دوم)');
    assert.equal(fractionNameFa(1, 3), 'ثلث (یک‌سوم)');
    assert.equal(fractionNameFa(1, 4), 'ربع (یک‌چهارم)');
    assert.equal(fractionNameFa(4, 4), 'کل شکل (۴ قسمت از ۴)');
    const mml = renderFractionMathML(3, 5);
    assert.equal(mml, '<math dir="ltr" class="math-fraction"><mfrac><mn>۳</mn><mn>۵</mn></mfrac></math>');
  });

  it('generates 6 progressive deterministic levels with valid fraction choices', () => {
    const levels = generateI7S2Levels(7200);
    assert.deepEqual(levels, generateI7S2Levels(7200));
    assert.equal(levels.length, 6);
    assert.equal(levels[0].mode, 'paint-fraction');
    assert.equal(levels[3].target.num, 4);
    assert.equal(levels[3].target.den, 4);
    assert.equal(levels[4].mode, 'read-fraction');
    assert.equal(levels[5].mode, 'read-fraction');
    for (const l of [levels[4], levels[5]]) {
      assert.ok(l.choices?.some((c) => c.num === l.target.num && c.den === l.target.den));
    }
  });
});

describe('Island 7, Station 3 — Fraction Comparison', () => {
  it('compares unit, equivalent, and like-denominator fractions accurately', () => {
    assert.equal(compareFractions({ num: 1, den: 2 }, { num: 1, den: 4 }), '>');
    assert.equal(compareFractions({ num: 2, den: 4 }, { num: 1, den: 2 }), '=');
    assert.equal(compareFractions({ num: 2, den: 5 }, { num: 4, den: 5 }), '<');
    assert.equal(compareFractions({ num: 3, den: 6 }, { num: 1, den: 2 }), '=');
    const levels = generateI7S3Levels(7300);
    assert.equal(levels.length, 5);
    for (const l of levels) {
      assert.equal(l.expected, compareFractions(l.left, l.right));
    }
  });
});

describe('Island 7, Station 4 — Probability Spinner & Marble Bag', () => {
  it('classifies impossible, possible, certain, dominant, least, and equal chance', () => {
    assert.equal(classifyEventChance(0, 6), 'impossible');
    assert.equal(classifyEventChance(3, 6), 'possible');
    assert.equal(classifyEventChance(5, 5), 'certain');
    assert.equal(getDominantColor([{ color: 'red', count: 4 }, { color: 'blue', count: 2 }]), 'red');
    assert.equal(getDominantColor([{ color: 'red', count: 3 }, { color: 'blue', count: 3 }]), 'equal');
    assert.equal(getLeastColor([{ color: 'red', count: 4 }, { color: 'green', count: 1 }]), 'green');
    const levels = generateI7S4Levels(7400);
    assert.equal(levels.length, 6);
    assert.equal(levels[1].correctId, 'impossible');
    assert.equal(levels[2].correctId, 'certain');
    assert.equal(levels[3].correctId, 'possible');
    assert.equal(levels[5].correctId, 'equal');
  });
});

describe('Island 7, Station 5 — Chapter 7 Strategy (حل مسئلهٔ ساده‌تر)', () => {
  it('generates 5 valid deterministic levels (2 simpler-op, polygon case, 1/4 clock, bag size)', () => {
    const levels = generateI7S5Levels(7500);
    assert.deepEqual(levels, generateI7S5Levels(7500));
    assert.equal(levels.length, 5);
    assert.equal(levels[0].mode, 'simpler-op');
    assert.equal(levels[0].opAnswer, '-');
    assert.ok(levels[0].numChoices?.includes(levels[0].exactAns));
    assert.equal(levels[1].mode, 'simpler-op');
    assert.equal(levels[1].opAnswer, '+');
    assert.ok(levels[1].numChoices?.includes(levels[1].exactAns));
    assert.equal(levels[2].mode, 'simpler-polygon');
    assert.equal(levels[2].correctId, 'yes-more');
    assert.equal(levels[3].mode, 'clock-quarter');
    assert.equal(levels[3].correctId, '1/4');
    assert.equal(levels[4].mode, 'bag-compare');
    assert.equal(levels[4].correctId, 'small');
  });
});

describe('Island 7 — Progress Auto-Unlock of Island 8', () => {
  it('unlocks Island 8 and awards sticker-island-7 only after all 5 stations complete', () => {
    const store = createProgressStore(createMemoryStorage());
    const meta7 = getIslandMeta(7);
    for (let s = 1; s <= 4; s++) {
      store.recordStationResult(7, s, 3, ISLAND7_STATIONS.length);
      assert.equal(store.getState().islands[8].unlocked, false);
    }
    store.recordStationResult(7, 5, 2, ISLAND7_STATIONS.length);
    store.awardSticker(meta7.stickerId);
    assert.equal(store.getState().islands[8].unlocked, true);
    assert.equal(store.getIslandStationSummary(7, ISLAND7_STATIONS.length).isIslandComplete, true);
    assert.ok(store.getState().stickers.includes('sticker-island-7'));
  });
});
