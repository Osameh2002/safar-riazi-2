import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, hashSeed, mulberry32 } from '../dist/js/core/rng.js';

describe('rng.ts — deterministic Mulberry32 PRNG', () => {
  it('reproduces identical float sequences for the same numeric seed', () => {
    const a = mulberry32(2026);
    const b = mulberry32(2026);
    const seqA = Array.from({ length: 20 }, () => a());
    const seqB = Array.from({ length: 20 }, () => b());

    assert.deepEqual(seqA, seqB);
    for (const v of seqA) {
      assert.ok(v >= 0 && v < 1, `Expected float in [0, 1), got ${v}`);
    }
  });

  it('produces identical helper results for identical string seeds and diverges on different seeds', () => {
    const r1 = createRng('island-1-stage-2');
    const r2 = createRng('island-1-stage-2');
    const r3 = createRng('island-1-stage-3');

    assert.equal(r1.seed, hashSeed('island-1-stage-2'));
    const ints1 = Array.from({ length: 15 }, () => r1.nextInt(1, 99));
    const ints2 = Array.from({ length: 15 }, () => r2.nextInt(1, 99));
    const ints3 = Array.from({ length: 15 }, () => r3.nextInt(1, 99));

    assert.deepEqual(ints1, ints2);
    assert.notDeepEqual(ints1, ints3);
  });

  it('respects inclusive bounds in nextInt including degenerate min === max', () => {
    const rng = createRng(42);
    const seen = new Set();
    for (let i = 0; i < 200; i++) {
      const value = rng.nextInt(3, 7);
      assert.ok(Number.isInteger(value) && value >= 3 && value <= 7);
      seen.add(value);
    }
    assert.deepEqual(Array.from(seen).sort((a, b) => a - b), [3, 4, 5, 6, 7]);
    assert.equal(rng.nextInt(9, 9), 9);
  });

  it('supports nextBool with edge probabilities 0 and 1', () => {
    const rng = createRng(99);
    for (let i = 0; i < 20; i++) {
      assert.equal(rng.nextBool(0), false);
      assert.equal(rng.nextBool(1), true);
    }
  });

  it('picks, shuffles, and samples deterministically without mutating input arrays', () => {
    const source = ['یک', 'دو', 'سه', 'چهار', 'پنج', 'شش'];
    const snapshot = source.slice();

    const r1 = createRng(777);
    const r2 = createRng(777);

    assert.equal(r1.pick(source), r2.pick(source));
    const shuffled1 = r1.shuffle(source);
    const shuffled2 = r2.shuffle(source);

    assert.deepEqual(shuffled1, shuffled2);
    assert.deepEqual(source, snapshot, 'shuffle must not mutate input');
    assert.deepEqual(shuffled1.slice().sort(), source.slice().sort());

    const sampled1 = r1.sample(source, 4);
    const sampled2 = r2.sample(source, 4);
    assert.deepEqual(sampled1, sampled2);
    assert.equal(new Set(sampled1).size, 4);
    assert.deepEqual(source, snapshot, 'sample must not mutate input');
  });

  it('creates reproducible independent child generators via fork()', () => {
    const parent1 = createRng(12345);
    const parent2 = createRng(12345);

    const childA1 = parent1.fork('round-1');
    const childA2 = parent2.fork('round-1');
    const childB = createRng(12345).fork('round-2');

    const seqA1 = Array.from({ length: 10 }, () => childA1.nextInt(0, 999));
    const seqA2 = Array.from({ length: 10 }, () => childA2.nextInt(0, 999));
    const seqB = Array.from({ length: 10 }, () => childB.nextInt(0, 999));

    assert.deepEqual(seqA1, seqA2);
    assert.notDeepEqual(seqA1, seqB);
  });

  it('throws RangeError on invalid bounds or arguments', () => {
    const rng = createRng(1);
    assert.throws(() => createRng(Number.NaN), RangeError);
    assert.throws(() => rng.nextInt(10, 5), RangeError);
    assert.throws(() => rng.nextInt(1.2, 5), RangeError);
    assert.throws(() => rng.nextBool(-0.1), RangeError);
    assert.throws(() => rng.nextBool(1.1), RangeError);
    assert.throws(() => rng.pick([]), RangeError);
    assert.throws(() => rng.sample([1, 2], 3), RangeError);
    assert.throws(() => rng.sample([1, 2], -1), RangeError);
  });
});
