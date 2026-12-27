import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultProgressState,
  createMemoryStorage,
  createProgressStore,
  DEFAULT_STORAGE_KEY,
} from '../dist/js/core/progress.js';

describe('progress.ts — 8-island persistence, stickers, and weakness tracking', () => {
  it('initializes clean default state with 8 islands and only island 1 unlocked', () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage);
    const state = store.getState();

    assert.equal(state.version, 1);
    assert.equal(state.soundEnabled, true);
    assert.equal(Object.keys(state.islands).length, 8);
    assert.equal(state.islands[1].unlocked, true);
    for (let id = 2; id <= 8; id++) {
      assert.equal(state.islands[id].unlocked, false);
      assert.equal(state.islands[id].stars, 0);
    }
    assert.deepEqual(state.stickers, []);
    assert.equal(store.getTotalStars(), 0);
  });

  it('records island stars monotonically, clamps bounds, unlocks next island, and persists', () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage);

    store.recordIslandResult(1, 5, '2026-12-21T10:00:00Z');
    let state = store.getState();
    assert.equal(state.islands[1].stars, 3, 'stars clamped to max 3');
    assert.equal(state.islands[1].completedRounds, 1);
    assert.equal(state.islands[2].unlocked, true, 'earning >=1 star unlocks island 2');

    // Replaying with fewer stars must not erase previously earned 3 stars
    store.recordIslandResult(1, 1, '2026-12-21T11:00:00Z');
    state = store.getState();
    assert.equal(state.islands[1].stars, 3);
    assert.equal(state.islands[1].completedRounds, 2);

    // Negative stars clamp to 0 and do not unlock island 3
    store.recordIslandResult(2, -4);
    state = store.getState();
    assert.equal(state.islands[2].stars, 0);
    assert.equal(state.islands[3].unlocked, false);

    // Persists across a fresh store instance reading the same storage
    const reloaded = createProgressStore(storage);
    assert.equal(reloaded.getTotalStars(), 3);
    assert.equal(reloaded.getState().islands[1].completedRounds, 2);
    assert.equal(reloaded.getState().islands[2].unlocked, true);
  });

  it('awards stickers idempotently and tracks weakness analytics accurately', () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage);

    store.awardSticker('sticker-island-1');
    store.awardSticker('sticker-island-1');
    store.awardSticker('sticker-bonus-star');
    assert.deepEqual(store.getState().stickers, ['sticker-island-1', 'sticker-bonus-star']);

    // Skill A: 1/3 correct (33%), 2 hints
    store.recordAttempt({ skillId: 'tens', label: 'ده‌تایی‌ها', islandId: 1, correct: false, usedHint: true });
    store.recordAttempt({ skillId: 'tens', label: 'ده‌تایی‌ها', islandId: 1, correct: false, usedHint: true });
    store.recordAttempt({ skillId: 'tens', label: 'ده‌تایی‌ها', islandId: 1, correct: true, usedHint: false });

    // Skill B: 2/2 correct (100%), 0 hints
    store.recordAttempt({ skillId: 'count', label: 'شمارش', islandId: 1, correct: true });
    store.recordAttempt({ skillId: 'count', label: 'شمارش', islandId: 1, correct: true });

    // Skill C: 1/3 correct (33%), 0 hints -> should rank right after Skill A due to fewer hints
    store.recordAttempt({ skillId: 'pattern', label: 'الگوی عددی', islandId: 1, correct: false });
    store.recordAttempt({ skillId: 'pattern', label: 'الگوی عددی', islandId: 1, correct: false });
    store.recordAttempt({ skillId: 'pattern', label: 'الگوی عددی', islandId: 1, correct: true });

    const weak = store.getWeakSkills(3);
    assert.equal(weak.length, 3);
    assert.equal(weak[0].skillId, 'tens');
    assert.equal(weak[1].skillId, 'pattern');
    assert.equal(weak[2].skillId, 'count');
    assert.ok(Math.abs(weak[0].accuracy - 1 / 3) < 1e-9);
    assert.equal(weak[2].accuracy, 1);
  });

  it('persists sound preference and resets cleanly', () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage);

    store.setSoundEnabled(false);
    store.recordIslandResult(1, 2);
    store.awardSticker('sticker-island-1');

    assert.equal(createProgressStore(storage).getState().soundEnabled, false);

    store.reset();
    const fresh = createProgressStore(storage).getState();
    assert.deepEqual(fresh, createDefaultProgressState());
  });

  it('recovers gracefully from corrupt JSON, wrong version, and throwing storage', () => {
    const corruptStorage = createMemoryStorage();
    corruptStorage.setItem(DEFAULT_STORAGE_KEY, '{not-valid-json');
    const s1 = createProgressStore(corruptStorage);
    assert.deepEqual(s1.getState(), createDefaultProgressState());

    const wrongVersionStorage = createMemoryStorage();
    wrongVersionStorage.setItem(DEFAULT_STORAGE_KEY, JSON.stringify({ version: 99, stickers: ['x'] }));
    const s2 = createProgressStore(wrongVersionStorage);
    assert.deepEqual(s2.getState(), createDefaultProgressState());

    const brokenStorage = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('quota exceeded');
      },
      removeItem() {
        throw new Error('blocked');
      },
    };
    const s3 = createProgressStore(brokenStorage);
    assert.equal(s3.save(createDefaultProgressState()), false);
    assert.equal(s3.recordIslandResult(1, 3).islands[1].stars, 3);
  });

  it('returns defensive clones so external mutation cannot corrupt store state', () => {
    const store = createProgressStore(createMemoryStorage());
    const snapshot = store.getState();
    snapshot.stickers.push('tampered');
    snapshot.islands[1].stars = 99;

    assert.deepEqual(store.getState().stickers, []);
    assert.equal(store.getState().islands[1].stars, 0);
  });
});
