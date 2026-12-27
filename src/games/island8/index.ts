/**
 * Orchestrator for Island 8 ("آمار و نمودار") + End-of-Year Finale.
 */

import { getIslandMeta } from '../../core/islands.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND8_STATIONS, type Island8StationId } from './logic.js';
import { renderIsland8Hub } from './hub.js';
import { mountI8Station1 } from './station1-tally.js';
import { mountI8Station2 } from './station2-pictograph.js';
import { mountI8Station3 } from './station3-barchart.js';
import { mountI8Station4 } from './station4-symbolic.js';
import { mountI8Station5 } from './station5-finale.js';

export interface Island8MountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExit: () => void;
}

export function mountIsland8(options: Island8MountOptions): () => void {
  const { container, store, sfx, onExit } = options;
  const meta = getIslandMeta(8);
  let cleanup: (() => void) | null = null;

  const showHub = (): void => {
    cleanup?.();
    cleanup = renderIsland8Hub({
      container,
      store,
      sfx,
      onExitToMainMap: onExit,
      onEnterStation: openStation,
    });
  };

  const openStation = (id: Island8StationId): void => {
    cleanup?.();
    const opts = {
      container,
      store,
      sfx,
      onBackToHub: showHub,
      onStationComplete: (stars: 1 | 2 | 3) => {
        store.recordStationResult(8, id, stars, ISLAND8_STATIONS.length);
        if (store.getIslandStationSummary(8, ISLAND8_STATIONS.length).isIslandComplete) {
          store.awardSticker(meta.stickerId);
        }
      },
    };
    cleanup =
      id === 1
        ? mountI8Station1(opts)
        : id === 2
          ? mountI8Station2(opts)
          : id === 3
            ? mountI8Station3(opts)
            : id === 4
              ? mountI8Station4(opts)
              : mountI8Station5(opts);
  };

  showHub();
  return () => {
    cleanup?.();
    cleanup = null;
  };
}
