import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStationStars,
  decomposeTally,
  evaluateAttempt,
  generateScatteredObjects,
  generateSkipSequence,
  generateStation1Levels,
  generateStation2Levels,
  generateStation3Levels,
  generateStation4Levels,
  generateStation5Levels,
  getAllTwoDigitNumbersFromDigits,
  getMagicGridHint,
  ISLAND1_STATIONS,
  regroupTensOnes,
  validateMagicGrid,
} from '../dist/js/games/island1/logic.js';
import {
  angleToNearestHour,
  formatClockLabel,
  getClockAngles,
  isClockEqual,
  normalizeHour12,
  normalizeMinute,
} from '../dist/js/engine/clock-widget.js';
import { createRng } from '../dist/js/core/rng.js';
import { numberToPersianWords, validatePersianText } from '../dist/js/core/persian.js';
import { createMemoryStorage, createProgressStore } from '../dist/js/core/progress.js';

describe('Island 1 — Governance, Scaffolding & Station Metadata', () => {
  it('defines 5 stations with authentic Persian Unicode text (zero Arabic ي/ك or ASCII digits)', () => {
    assert.equal(ISLAND1_STATIONS.length, 5);
    for (const s of ISLAND1_STATIONS) {
      for (const txt of [s.title, s.subtitle, s.skillLabel]) {
        // Station subtitles intentionally use genuine Persian digits (۵تایی, ۳تا۳تا, ...)
        const check = validatePersianText(txt);
        assert.equal(check.ok, true, `Station ${s.id} text issue in "${txt}": ${check.issues.join(', ')}`);
      }
    }
  });

  it('implements zero-punishment scaffolding (1st mistake gentle-retry, 2nd+ guided-hint) and 1..3 star floor', () => {
    assert.deepEqual(evaluateAttempt(0, true), { outcome: 'correct', nextMistakes: 0 });
    assert.deepEqual(evaluateAttempt(0, false), { outcome: 'gentle-retry', nextMistakes: 1 });
    assert.deepEqual(evaluateAttempt(1, false), { outcome: 'guided-hint', nextMistakes: 2 });
    assert.deepEqual(evaluateAttempt(4, false), { outcome: 'guided-hint', nextMistakes: 5 });

    assert.equal(computeStationStars(5, 0), 3);
    assert.equal(computeStationStars(5, 1), 3);
    assert.equal(computeStationStars(5, 3), 2);
    assert.equal(computeStationStars(5, 12), 1, 'completing a station always grants at least 1 star');
  });
});

describe('Station 1 — باغ شمارش و چوب‌خط (Counting & 5-Bundle Tallies)', () => {
  it('decomposes counts into 5-bundles and remainders accurately', () => {
    assert.deepEqual(decomposeTally(0), { bundlesOfFive: 0, remainder: 0 });
    assert.deepEqual(decomposeTally(4), { bundlesOfFive: 0, remainder: 4 });
    assert.deepEqual(decomposeTally(5), { bundlesOfFive: 1, remainder: 0 });
    assert.deepEqual(decomposeTally(13), { bundlesOfFive: 2, remainder: 3 });
    assert.deepEqual(decomposeTally(20), { bundlesOfFive: 4, remainder: 0 });
  });

  it('generates 5 deterministic progressive levels and well-bounded scattered objects', () => {
    const a = generateStation1Levels(1001);
    const b = generateStation1Levels(1001);
    const c = generateStation1Levels(2002);

    assert.deepEqual(a, b, 'same seed must produce identical Station 1 levels');
    assert.notDeepEqual(a, c, 'different seeds must vary Station 1 levels');
    assert.equal(a.length, 5);
    assert.deepEqual(
      a.map((l) => l.mode),
      ['tap-and-tally', 'tap-and-tally', 'read-tally', 'tap-and-tally', 'build-tally'],
    );

    // Level 3 read-tally includes exact answer in choices
    assert.ok(a[2].choices?.includes(a[2].count));

    // Scattered objects stay strictly inside normalized canvas bounds
    const objs = generateScatteredObjects(createRng(77), 16, 'butterfly');
    assert.equal(objs.length, 16);
    for (const obj of objs) {
      assert.ok(obj.x >= 0.1 && obj.x <= 0.9, `x out of bounds: ${obj.x}`);
      assert.ok(obj.y >= 0.1 && obj.y <= 0.9, `y out of bounds: ${obj.y}`);
    }
  });
});

describe('Station 2 — جدول شگفت‌انگیز (Kids Magic Grid / Latin Square)', () => {
  it('generates 5 valid deterministic puzzles (3x3 and 4x4) with solvable solutions', () => {
    const a = generateStation2Levels(2026);
    const b = generateStation2Levels(2026);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.deepEqual(
      a.map((l) => l.size),
      [3, 3, 4, 4, 4],
    );

    for (const level of a) {
      const solCheck = validateMagicGrid(level.solution);
      assert.equal(solCheck.isComplete, true);
      assert.equal(solCheck.isValid, true);
      assert.equal(solCheck.conflicts.length, 0);

      const puzzleCheck = validateMagicGrid(level.puzzle);
      assert.equal(puzzleCheck.isComplete, false);
      assert.equal(puzzleCheck.isValid, true, 'initial clues must have zero conflicts');

      const blanks = level.puzzle.flat().filter((v) => v === null).length;
      assert.equal(blanks, level.blankCount);

      const hint = getMagicGridHint(level, level.puzzle);
      assert.ok(hint !== null);
      assert.equal(level.solution[hint.cell.row][hint.cell.col], hint.expectedValue);
    }
  });

  it('detects row duplicates, column duplicates, and incomplete grids cleanly', () => {
    const rowDup = validateMagicGrid([
      [1, 1, 3],
      [2, 3, 1],
      [3, 2, 2],
    ]);
    assert.equal(rowDup.isComplete, true);
    assert.equal(rowDup.isValid, false);
    assert.deepEqual(rowDup.duplicateRows, [0, 2]);
    assert.ok(rowDup.conflicts.length >= 4);

    const colDup = validateMagicGrid([
      [1, 2, 3],
      [1, 3, 2],
      [2, 1, 3],
    ]);
    assert.equal(colDup.isValid, false);
    assert.deepEqual(colDup.duplicateCols, [0, 2]);

    const incomplete = validateMagicGrid([
      [1, null, 3],
      [2, 3, 1],
      [3, 1, 2],
    ]);
    assert.equal(incomplete.isComplete, false);
    assert.equal(incomplete.isValid, true);
  });
});

describe('Station 3 — کارگاه ده‌تایی و یکی (Place Value & Regrouping)', () => {
  it('automatically converts every 10 ones into +1 ten via regroupTensOnes()', () => {
    assert.deepEqual(regroupTensOnes(0, 9), { tens: 0, ones: 9, regroupedCount: 0 });
    assert.deepEqual(regroupTensOnes(1, 10), { tens: 2, ones: 0, regroupedCount: 1 });
    assert.deepEqual(regroupTensOnes(1, 13), { tens: 2, ones: 3, regroupedCount: 1 });
    assert.deepEqual(regroupTensOnes(2, 25), { tens: 4, ones: 5, regroupedCount: 2 });
  });

  it('computes all valid two-digit numbers from two digit cards (with & without repeat, and with zero)', () => {
    assert.deepEqual(getAllTwoDigitNumbersFromDigits(3, 7, true), [33, 37, 73, 77]);
    assert.deepEqual(getAllTwoDigitNumbersFromDigits(3, 7, false), [37, 73]);
    assert.deepEqual(getAllTwoDigitNumbersFromDigits(0, 5, true), [50, 55]);
    assert.deepEqual(getAllTwoDigitNumbersFromDigits(0, 5, false), [50]);
    assert.throws(() => getAllTwoDigitNumbersFromDigits(10, 2), RangeError);
  });

  it('generates 6 progressive deterministic place-value levels', () => {
    const a = generateStation3Levels('s3-seed');
    const b = generateStation3Levels('s3-seed');
    assert.deepEqual(a, b);
    assert.equal(a.length, 6);
    assert.deepEqual(
      a.map((l) => l.mode),
      [
        'build-blocks',
        'build-blocks-regroup',
        'read-place-table',
        'number-to-words',
        'words-to-blocks',
        'two-digit-cards',
      ],
    );

    // Level 2 starts at 1 ten + 8 ones and targets >= 22 (guaranteed regrouping)
    assert.equal(a[1].initialTens, 1);
    assert.equal(a[1].initialOnes, 8);
    assert.ok(a[1].target >= 22);

    // Level 4 includes the exact Persian spelling in wordChoices
    assert.ok(a[3].wordChoices?.includes(numberToPersianWords(a[3].target)));

    // Level 6 has 4 expected two-digit numbers from two non-zero distinct cards
    assert.equal(a[5].expectedNumbers?.length, 4);
  });
});

describe('Station 4 — برج چینه‌ها (Skip Counting 3,4,5,6,8 & Number Line)', () => {
  it('generates forward and backward skip-counting sequences accurately', () => {
    assert.deepEqual(generateSkipSequence(3, 3, 4), [3, 6, 9, 12]);
    assert.deepEqual(generateSkipSequence(4, 4, 4), [4, 8, 12, 16]);
    assert.deepEqual(generateSkipSequence(5, 5, 5), [5, 10, 15, 20, 25]);
    assert.deepEqual(generateSkipSequence(6, 6, 4), [6, 12, 18, 24]);
    assert.deepEqual(generateSkipSequence(8, 8, 4), [8, 16, 24, 32]);
    assert.deepEqual(generateSkipSequence(35, -5, 5), [35, 30, 25, 20, 15]);
    assert.throws(() => generateSkipSequence(5, 0, 4), RangeError);
    assert.throws(() => generateSkipSequence(5, 3, 1), RangeError);
  });

  it('generates 6 deterministic progressive levels covering 3,4,5,6,8 and backward jumps', () => {
    const a = generateStation4Levels(4040);
    const b = generateStation4Levels(4040);
    assert.deepEqual(a, b);
    assert.equal(a.length, 6);
    assert.deepEqual(
      a.slice(0, 5).map((l) => l.step),
      [3, 4, 5, 6, 8],
    );
    assert.ok(a[5].step < 0, 'level 6 must be backward skip counting');

    for (const level of a) {
      for (const idx of level.blankIndices) {
        const expected = level.sequence[idx];
        assert.ok(
          level.choicesByBlank[idx]?.includes(expected),
          `Level ${level.levelNumber} blank ${idx} choices missing answer ${expected}`,
        );
      }
    }
  });
});

describe('Station 5 & Shared Clock Engine (clock-widget.ts)', () => {
  it('normalizes hours/minutes, computes exact hand angles, snaps angles, and formats Persian labels', () => {
    assert.equal(normalizeHour12(0), 12);
    assert.equal(normalizeHour12(1), 1);
    assert.equal(normalizeHour12(12), 12);
    assert.equal(normalizeHour12(13), 1);
    assert.equal(normalizeHour12(-1), 11);

    assert.equal(normalizeMinute(0), 0);
    assert.equal(normalizeMinute(60), 0);
    assert.equal(normalizeMinute(-5), 55);

    assert.deepEqual(getClockAngles(12, 0), { hourDeg: 0, minuteDeg: 0 });
    assert.deepEqual(getClockAngles(3, 0), { hourDeg: 90, minuteDeg: 0 });
    assert.deepEqual(getClockAngles(6, 0), { hourDeg: 180, minuteDeg: 0 });
    assert.deepEqual(getClockAngles(9, 0), { hourDeg: 270, minuteDeg: 0 });
    assert.deepEqual(getClockAngles(3, 30), { hourDeg: 105, minuteDeg: 180 });

    assert.equal(angleToNearestHour(0), 12);
    assert.equal(angleToNearestHour(88), 3);
    assert.equal(angleToNearestHour(182), 6);
    assert.equal(angleToNearestHour(269), 9);
    assert.equal(angleToNearestHour(355), 12);

    assert.equal(isClockEqual({ hour: 12, minute: 0 }, { hour: 0, minute: 60 }), true);
    assert.equal(isClockEqual({ hour: 4, minute: 0 }, { hour: 5, minute: 0 }), false);

    assert.equal(formatClockLabel(4, 0), 'ساعت ۴');
    assert.equal(formatClockLabel(7, 30), 'ساعت ۷ و نیم');
    assert.equal(validatePersianText(formatClockLabel(9, 15)).ok, true);
  });

  it('generates 5 deterministic Station 5 levels (3 visual story problems + 2 whole-hour clocks)', () => {
    const a = generateStation5Levels(5050);
    const b = generateStation5Levels(5050);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.deepEqual(
      a.map((l) => l.mode),
      ['story-bundles', 'story-hops', 'story-boxes', 'clock-read', 'clock-set'],
    );

    assert.equal(a[0].expectedAnswer, (a[0].bundles ?? 0) * 5 + (a[0].extraUnits ?? 0));
    assert.equal(a[1].expectedAnswer, (a[1].hopStart ?? 0) + (a[1].hopStep ?? 0) * (a[1].hopCount ?? 0));
    assert.equal(a[2].expectedAnswer, (a[2].boxCount ?? 0) * (a[2].itemsPerBox ?? 0));
    assert.ok((a[3].targetHour ?? 0) >= 1 && (a[3].targetHour ?? 0) <= 12);
    assert.ok((a[4].targetHour ?? 0) >= 1 && (a[4].targetHour ?? 0) <= 12);
    assert.notEqual(a[4].initialClockHour, a[4].targetHour);

    for (const lvl of a) {
      assert.equal(validatePersianText(lvl.storyText).ok, true, `Story text invalid: ${lvl.storyText}`);
    }
  });
});

describe('Progress Integration — 5 Stations -> Automatic Island 2 Unlock', () => {
  it('tracks per-station stars and unlocks Island 2 automatically once all 5 stations finish', () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage);

    for (let s = 1; s <= 4; s++) {
      store.recordStationResult(1, s, 3, 5);
      assert.equal(store.getStationStars(1, s), 3);
      assert.equal(store.getState().islands[2].unlocked, false, 'Island 2 stays locked until all 5 stations finish');
    }

    store.recordStationResult(1, 5, 2, 5);
    const summary = store.getIslandStationSummary(1, 5);
    assert.equal(summary.completedCount, 5);
    assert.equal(summary.totalStars, 14);
    assert.equal(summary.isIslandComplete, true);
    assert.equal(store.getState().islands[2].unlocked, true, 'Island 2 unlocks automatically after completing Island 1');

    // Persists cleanly across reload
    const reloaded = createProgressStore(storage);
    assert.equal(reloaded.getStationStars(1, 5), 2);
    assert.equal(reloaded.getState().islands[2].unlocked, true);
  });
});
