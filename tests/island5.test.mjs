import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionSeed } from '../dist/js/core/rng.js';
import { validatePersianText } from '../dist/js/core/persian.js';
import { getIslandMeta } from '../dist/js/core/islands.js';
import { createMemoryStorage, createProgressStore } from '../dist/js/core/progress.js';
import { minuteSweepForward } from '../dist/js/engine/clock-widget.js';
import {
  calculateFarmLegs,
  checkRulerAlignment,
  cmToMm,
  computeI5StationStars,
  evaluateGuess,
  evaluateI5Attempt,
  formatStripReading,
  generateI5S1Levels,
  generateI5S2Levels,
  generateI5S3Levels,
  generateI5S4Levels,
  generateI5S5Levels,
  ISLAND5_STATIONS,
  measureInNonStandardUnits,
  mmToCmAndMm,
} from '../dist/js/games/island5/logic.js';

describe('Island 5 — Metadata, Infinite Practice & Zero-Punishment Scaffolding', () => {
  it('marks Island 5 as ready and defines 5 stations with clean Persian Unicode', () => {
    assert.equal(getIslandMeta(5).availability, 'ready');
    assert.equal(ISLAND5_STATIONS.length, 5);
    for (const s of ISLAND5_STATIONS) {
      for (const txt of [s.title, s.subtitle, s.skillLabel]) {
        const check = validatePersianText(txt);
        assert.equal(check.ok, true, `Station ${s.id} issue in "${txt}": ${check.issues.join(', ')}`);
      }
    }
  });

  it('produces unique session seeds and varied exercises via createSessionSeed()', () => {
    const seeds = new Set(Array.from({ length: 20 }, () => createSessionSeed('island5-s3')));
    assert.equal(seeds.size, 20);
    const runs = new Set(
      Array.from({ length: 12 }, () =>
        JSON.stringify(generateI5S3Levels(createSessionSeed('i5-s3')).map((l) => l.lengthCm)),
      ),
    );
    assert.ok(runs.size >= 2);

    assert.deepEqual(evaluateI5Attempt(0, false), { outcome: 'gentle-retry', nextMistakes: 1 });
    assert.deepEqual(evaluateI5Attempt(1, false), { outcome: 'guided-hint', nextMistakes: 2 });
    assert.equal(computeI5StationStars(5, 0), 3);
    assert.equal(computeI5StationStars(5, 10), 1);
  });
});

describe('Island 5, Station 1 — Non-Standard Units', () => {
  it('detects exact unit counts and between-range measurements accurately', () => {
    assert.deepEqual(measureInNonStandardUnits(200, 50), {
      exactUnits: 4,
      isBetween: false,
      lower: 4,
      upper: 4,
    });
    assert.deepEqual(measureInNonStandardUnits(202, 50), {
      exactUnits: 4,
      isBetween: false,
      lower: 4,
      upper: 4,
    });
    assert.deepEqual(measureInNonStandardUnits(225, 50), {
      exactUnits: 4,
      isBetween: true,
      lower: 4,
      upper: 5,
    });
    assert.deepEqual(measureInNonStandardUnits(198, 50), {
      exactUnits: 4,
      isBetween: false,
      lower: 4,
      upper: 4,
    });
  });

  it('generates 5 deterministic levels covering count-units, between-range, and why-different', () => {
    const a = generateI5S1Levels(5100);
    const b = generateI5S1Levels(5100);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].mode, 'count-units');
    assert.equal(a[1].mode, 'count-units');
    assert.equal(a[2].mode, 'between-range');
    assert.equal(a[2].span.isBetween, true);
    assert.ok(a[2].choices?.some((c) => c.id === a[2].correctId));
    assert.equal(a[3].mode, 'between-range');
    assert.equal(a[3].span.isBetween, true);
    assert.equal(a[4].mode, 'why-different');
    assert.equal(a[4].correctId, 'unit-size');
  });
});

describe('Island 5, Station 2 — Folding Paper Strip & Precision', () => {
  it('formats strip readings in natural Persian with Persian digits', () => {
    assert.equal(formatStripReading({ bigParts: 3, smallParts: 0, subdivisions: 1 }), '۳ قسمت بزرگ');
    assert.equal(
      formatStripReading({ bigParts: 2, smallParts: 6, subdivisions: 10 }),
      '۲ قسمت بزرگ و ۶ قسمت کوچک',
    );
  });

  it('generates 5 deterministic levels progressing from 1 to 4 to 10 subdivisions', () => {
    const a = generateI5S2Levels(5200);
    const b = generateI5S2Levels(5200);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].subdivisions, 1);
    assert.equal(a[1].subdivisions, 4);
    assert.equal(a[2].subdivisions, 4);
    assert.equal(a[3].subdivisions, 10);
    assert.equal(a[4].mode, 'why-precise');
    assert.equal(a[4].correctId, 'sub-10');
    for (const l of a) {
      assert.ok(l.choices.some((c) => c.id === l.correctId));
    }
  });
});

describe('Island 5, Station 3 — Centimeter Ruler & Zero Alignment', () => {
  it('flags non-zero ruler starts (especially starting at 1) cleanly', () => {
    assert.deepEqual(checkRulerAlignment(0, 6), { alignedAtZero: true, startedAtOne: false, measuredCm: 6 });
    assert.deepEqual(checkRulerAlignment(1, 6), { alignedAtZero: false, startedAtOne: true, measuredCm: 6 });
    assert.deepEqual(checkRulerAlignment(2, 5), { alignedAtZero: false, startedAtOne: false, measuredCm: 5 });
  });

  it('generates 6 deterministic levels with align-and-read, read-cm, between-cm, and draw-line', () => {
    const a = generateI5S3Levels(5300);
    const b = generateI5S3Levels(5300);
    assert.deepEqual(a, b);
    assert.equal(a.length, 6);
    assert.equal(a[0].mode, 'align-and-read');
    assert.equal(a[0].startOffsetCm, 1);
    assert.ok(a[0].choices?.includes(a[0].lengthCm));
    assert.equal(a[1].startOffsetCm, 2);
    assert.equal(a[2].mode, 'read-cm');
    assert.equal(a[3].mode, 'between-cm');
    assert.equal(a[3].isBetween, true);
    assert.ok(a[3].rangeChoices?.some((c) => c.id === a[3].correctId));
    assert.equal(a[4].mode, 'draw-line');
    assert.equal(a[5].mode, 'draw-line');
    assert.notEqual(a[4].lengthCm, a[5].lengthCm);
  });
});

describe('Island 5, Station 4 — Millimeter Magnifier & cm <-> mm Conversion', () => {
  it('converts cm and mm bidirectionally (including 11, 19, 20, 24 mm)', () => {
    assert.equal(cmToMm(1), 10);
    assert.equal(cmToMm(2, 4), 24);
    assert.deepEqual(mmToCmAndMm(11), { cm: 1, mm: 1 });
    assert.deepEqual(mmToCmAndMm(19), { cm: 1, mm: 9 });
    assert.deepEqual(mmToCmAndMm(20), { cm: 2, mm: 0 });
    assert.deepEqual(mmToCmAndMm(24), { cm: 2, mm: 4 });
  });

  it('generates 6 deterministic levels covering dual-read, cm-to-mm, mm-to-cm, and estimation', () => {
    const a = generateI5S4Levels(5400);
    const b = generateI5S4Levels(5400);
    assert.deepEqual(a, b);
    assert.equal(a.length, 6);
    assert.equal(a[0].mode, 'dual-read');
    assert.equal(a[2].mode, 'cm-to-mm');
    assert.equal(a[3].mode, 'mm-to-cm');
    assert.equal(a[4].correctId, '10');
    assert.equal(a[5].mode, 'estimate-real');
    for (const l of a) {
      assert.ok(l.choices.some((c) => c.id === l.correctId));
    }
  });
});

describe('Island 5, Station 5 — Guess-and-Check, Farm Legs & Clock Level 5 Sweep Sector', () => {
  it('evaluates numeric guesses, farm animal legs, and clockwise minute sweeps across 60', () => {
    assert.equal(evaluateGuess(12, 30), 'too-low');
    assert.equal(evaluateGuess(45, 30), 'too-high');
    assert.equal(evaluateGuess(30, 30), 'exact');

    assert.equal(calculateFarmLegs(3, 2), 14);
    assert.equal(calculateFarmLegs(4, 3), 20);

    assert.equal(minuteSweepForward(0, 30), 30);
    assert.equal(minuteSweepForward(0, 15), 15);
    assert.equal(minuteSweepForward(15, 45), 30);
    assert.equal(minuteSweepForward(45, 0), 15);
    assert.equal(minuteSweepForward(50, 10), 20);
    assert.equal(minuteSweepForward(20, 20), 0);
  });

  it('generates 5 deterministic levels covering equations, farm riddle, and clock sweep', () => {
    const a = generateI5S5Levels(5500);
    const b = generateI5S5Levels(5500);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(a[0].mode, 'guess-equation');
    assert.equal(a[0].targetNumber + a[0].addend, a[0].eqTotal);
    assert.equal(a[1].mode, 'guess-equation');
    assert.equal(a[2].mode, 'farm-legs');
    assert.equal(a[2].targetBirds + a[2].targetSheep, a[2].totalAnimals);
    assert.equal(calculateFarmLegs(a[2].targetBirds, a[2].targetSheep), a[2].targetLegs);
    assert.equal(a[3].mode, 'clock-sweep');
    assert.ok(a[3].choices?.includes(a[3].sweepMinutes));
    assert.equal(a[4].mode, 'clock-sweep');
    assert.equal(a[4].sweepMinutes, 15);
    assert.ok(a[4].choices?.includes(15));
  });
});

describe('Island 5 — Progress Auto-Unlock of Island 6', () => {
  it('unlocks Island 6 and awards sticker only after all 5 stations are completed', () => {
    const store = createProgressStore(createMemoryStorage());
    const meta5 = getIslandMeta(5);
    for (let s = 1; s <= 4; s++) {
      store.recordStationResult(5, s, 3, ISLAND5_STATIONS.length);
      assert.equal(store.getState().islands[6].unlocked, false);
    }
    store.recordStationResult(5, 5, 2, ISLAND5_STATIONS.length);
    store.awardSticker(meta5.stickerId);
    assert.equal(store.getState().islands[6].unlocked, true);
    assert.equal(store.getIslandStationSummary(5, ISLAND5_STATIONS.length).isIslandComplete, true);
    assert.ok(store.getState().stickers.includes('sticker-island-5'));
  });
});
