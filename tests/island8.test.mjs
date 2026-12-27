import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionSeed } from '../dist/js/core/rng.js';
import { validatePersianText } from '../dist/js/core/persian.js';
import { getIslandMeta, ISLANDS } from '../dist/js/core/islands.js';
import { createMemoryStorage, createProgressStore } from '../dist/js/core/progress.js';
import {
  applyRuleMachine,
  computeI8StationStars,
  countDistinctParkPaths,
  decomposeTally5,
  evaluateI8Attempt,
  generateI8S1Levels,
  generateI8S2Levels,
  generateI8S3Levels,
  generateI8S4Levels,
  generateI8S5Finale,
  getChartStats,
  iconCountForValue,
  ISLAND8_STATIONS,
} from '../dist/js/games/island8/logic.js';

describe('Island 8 — Metadata, Infinite Practice & All 8 Islands Ready', () => {
  it('marks all 8 islands ready and validates Persian Unicode across all 5 Island 8 stations', () => {
    for (const isl of ISLANDS) {
      assert.equal(isl.availability, 'ready', `Island ${isl.id} should be ready`);
    }
    assert.equal(getIslandMeta(8).availability, 'ready');
    assert.equal(ISLAND8_STATIONS.length, 5);
    for (const s of ISLAND8_STATIONS) {
      for (const txt of [s.title, s.subtitle, s.skillLabel]) {
        const check = validatePersianText(txt);
        assert.equal(check.ok, true, `Station ${s.id} issue in "${txt}": ${check.issues.join(', ')}`);
      }
    }
  });

  it('produces unique seeds via createSessionSeed() and zero-punishment outcomes', () => {
    const seeds = new Set(Array.from({ length: 20 }, () => createSessionSeed('island8-s3')));
    assert.equal(seeds.size, 20);
    assert.deepEqual(evaluateI8Attempt(0, false), { outcome: 'gentle-retry', nextMistakes: 1 });
    assert.deepEqual(evaluateI8Attempt(1, false), { outcome: 'guided-hint', nextMistakes: 2 });
    assert.equal(computeI8StationStars(8, 0), 3);
    assert.equal(computeI8StationStars(8, 12), 1);
  });
});

describe('Island 8, Station 1 — Tally Table & Chart Stats', () => {
  it('decomposes counts into 5-bundles and computes max/min/diff/total accurately', () => {
    assert.deepEqual(decomposeTally5(0), { bundles: 0, rem: 0 });
    assert.deepEqual(decomposeTally5(5), { bundles: 1, rem: 0 });
    assert.deepEqual(decomposeTally5(13), { bundles: 2, rem: 3 });

    const stats = getChartStats([
      { id: 'a', label: 'سیب', color: '#ef4444', count: 7 },
      { id: 'b', label: 'پرتقال', color: '#f59e0b', count: 2 },
      { id: 'c', label: 'گلابی', color: '#10b981', count: 5 },
    ]);
    assert.equal(stats.maxCat.id, 'a');
    assert.equal(stats.minCat.id, 'b');
    assert.equal(stats.diff, 5);
    assert.equal(stats.total, 14);
  });

  it('generates 5 deterministic levels covering collect-tally and read-tally', () => {
    const a = generateI8S1Levels(8100);
    assert.deepEqual(a, generateI8S1Levels(8100));
    assert.equal(a.length, 5);
    assert.equal(a[0].mode, 'collect-tally');
    assert.equal(a[2].mode, 'read-tally');
    assert.ok(a[4].choices?.some((c) => c.id === a[4].correctId));
  });
});

describe('Island 8, Station 2 — Scaled Pictograph (1, 2, 10 & Half Icon)', () => {
  it('computes full and half icon counts accurately for scales 1, 2, and 10', () => {
    assert.deepEqual(iconCountForValue(4, 1), { full: 4, half: false });
    assert.deepEqual(iconCountForValue(6, 2), { full: 3, half: false });
    assert.deepEqual(iconCountForValue(30, 10), { full: 3, half: false });
    assert.deepEqual(iconCountForValue(35, 10), { full: 3, half: true });
    assert.deepEqual(iconCountForValue(25, 10), { full: 2, half: true });
  });

  it('generates 5 progressive deterministic levels including scale 10 and half-icon read', () => {
    const levels = generateI8S2Levels(8200);
    assert.deepEqual(levels, generateI8S2Levels(8200));
    assert.equal(levels.length, 5);
    assert.equal(levels[0].scale, 1);
    assert.equal(levels[1].scale, 2);
    assert.equal(levels[2].scale, 10);
    assert.equal(levels[3].mode, 'read-picto');
    assert.equal(levels[3].correctNum % 10, 5);
    assert.ok(levels[3].choices?.includes(levels[3].correctNum));
    assert.ok(levels[4].choices?.includes(levels[4].correctNum));
  });
});

describe('Island 8, Station 3 — Vertical Stacked-Square Bar Chart', () => {
  it('generates 6 deterministic levels covering scales 1, 2, 5 and max/sum/diff reading', () => {
    const levels = generateI8S3Levels(8300);
    assert.deepEqual(levels, generateI8S3Levels(8300));
    assert.equal(levels.length, 6);
    assert.equal(levels[0].stepScale, 1);
    assert.equal(levels[1].stepScale, 2);
    assert.equal(levels[2].stepScale, 5);
    assert.equal(levels[3].ask, 'max');
    assert.equal(levels[4].ask, 'sum2');
    assert.equal(levels[5].ask, 'diff');
    for (let i = 3; i < 6; i++) {
      assert.ok(levels[i].choices?.some((c) => c.id === levels[i].correctId));
    }
  });
});

describe('Island 8, Station 4 — Chapter 8 Strategies (Symbolic Paths, Eq Box & Rule Machine)', () => {
  it('counts park paths and applies rule machine accurately', () => {
    assert.equal(countDistinctParkPaths(2), 3);
    assert.equal(countDistinctParkPaths(3), 4);
    assert.equal(applyRuleMachine(4, 4), 8);
    assert.equal(applyRuleMachine(9, -3), 6);
    const levels = generateI8S4Levels(8400);
    assert.equal(levels.length, 5);
    assert.equal(levels[0].mode, 'eq-box');
    assert.equal(levels[1].mode, 'eq-box');
    assert.equal(levels[2].mode, 'symbolic-paths');
    assert.equal(levels[3].mode, 'rule-machine');
    assert.equal(levels[4].mode, 'scaled-total');
    for (const l of levels) {
      assert.ok(l.choices.includes(l.answer));
    }
  });
});

describe('Island 8, Station 5 — End-of-Year Finale & Full 24-Star Completion', () => {
  it('generates exactly 8 questions covering Chapters 1 through 8 with valid choices', () => {
    const qs = generateI8S5Finale(8500);
    assert.deepEqual(qs, generateI8S5Finale(8500));
    assert.equal(qs.length, 8);
    assert.deepEqual(qs.map((q) => q.chapter), [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.ok(qs[6].fraction);
    assert.ok(qs[7].miniBars);
    for (const q of qs) {
      assert.ok(q.choices.some((c) => c.id === q.correctId));
    }
  });

  it('records full 24 stars across all 8 islands and awards year-end medal sticker', () => {
    const store = createProgressStore(createMemoryStorage());
    for (let id = 1; id <= 8; id++) {
      for (let s = 1; s <= 5; s++) {
        store.recordStationResult(id, s, 3, 5);
      }
      store.awardSticker(getIslandMeta(id).stickerId);
    }
    store.awardSticker('medal-year-complete');
    assert.equal(store.getTotalStars(), 24);
    assert.ok(store.getState().stickers.includes('sticker-island-8'));
    assert.ok(store.getState().stickers.includes('medal-year-complete'));
  });
});
