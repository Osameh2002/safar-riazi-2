/**
 * Orchestrator for Island 5 ("اندازه‌گیری").
 */

import { getIslandMeta } from '../../core/islands.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND5_STATIONS, type Island5StationId } from './logic.js';
import { renderIsland5Hub } from './hub.js';
import { mountI5Station1 } from './station1-units.js';
import { mountI5Station2 } from './station2-strip.js';
import { mountI5Station3 } from './station3-ruler.js';
import { mountI5Station4 } from './station4-mm.js';
import { mountI5Station5 } from './station5-guess-clock.js';

export interface Island5MountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExit: () => void;
}

export function mountIsland5(options: Island5MountOptions): () => void {
  const { container, store, sfx, onExit } = options;
  const meta = getIslandMeta(5);
  let cleanup: (() => void) | null = null;

  const showHub = (): void => {
    cleanup?.();
    cleanup = renderIsland5Hub({
      container,
      store,
      sfx,
      onExitToMainMap: onExit,
      onEnterStation: openStation,
    });
  };

  const openStation = (id: Island5StationId): void => {
    cleanup?.();
    const opts = {
      container,
      store,
      sfx,
      onBackToHub: showHub,
      onStationComplete: (stars: 1 | 2 | 3) => {
        store.recordStationResult(5, id, stars, ISLAND5_STATIONS.length);
        if (store.getIslandStationSummary(5, ISLAND5_STATIONS.length).isIslandComplete) {
          store.awardSticker(meta.stickerId);
        }
      },
    };
    cleanup =
      id === 1
        ? mountI5Station1(opts)
        : id === 2
          ? mountI5Station2(opts)
          : id === 3
            ? mountI5Station3(opts)
            : id === 4
              ? mountI5Station4(opts)
              : mountI5Station5(opts);
  };

  showHub();
  return () => {
    cleanup?.();
    cleanup = null;
  };
}
