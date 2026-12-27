/**
 * Orchestrator for Island 7 ("کسر و احتمال").
 */

import { getIslandMeta } from '../../core/islands.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND7_STATIONS, type Island7StationId } from './logic.js';
import { renderIsland7Hub } from './hub.js';
import { mountI7Station1 } from './station1-equal.js';
import { mountI7Station2 } from './station2-fractions.js';
import { mountI7Station3 } from './station3-compare.js';
import { mountI7Station4 } from './station4-probability.js';
import { mountI7Station5 } from './station5-simpler.js';

export interface Island7MountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExit: () => void;
}

export function mountIsland7(options: Island7MountOptions): () => void {
  const { container, store, sfx, onExit } = options;
  const meta = getIslandMeta(7);
  let cleanup: (() => void) | null = null;

  const showHub = (): void => {
    cleanup?.();
    cleanup = renderIsland7Hub({
      container,
      store,
      sfx,
      onExitToMainMap: onExit,
      onEnterStation: openStation,
    });
  };

  const openStation = (id: Island7StationId): void => {
    cleanup?.();
    const opts = {
      container,
      store,
      sfx,
      onBackToHub: showHub,
      onStationComplete: (stars: 1 | 2 | 3) => {
        store.recordStationResult(7, id, stars, ISLAND7_STATIONS.length);
        if (store.getIslandStationSummary(7, ISLAND7_STATIONS.length).isIslandComplete) {
          store.awardSticker(meta.stickerId);
        }
      },
    };
    cleanup =
      id === 1
        ? mountI7Station1(opts)
        : id === 2
          ? mountI7Station2(opts)
          : id === 3
            ? mountI7Station3(opts)
            : id === 4
              ? mountI7Station4(opts)
              : mountI7Station5(opts);
  };

  showHub();
  return () => {
    cleanup?.();
    cleanup = null;
  };
}
