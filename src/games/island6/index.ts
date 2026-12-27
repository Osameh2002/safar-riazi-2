/**
 * Orchestrator for Island 6 ("جمع و تفریق اعداد سه رقمی").
 */

import { getIslandMeta } from '../../core/islands.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND6_STATIONS, type Island6StationId } from './logic.js';
import { renderIsland6Hub } from './hub.js';
import { mountI6Station1 } from './station1-compare.js';
import { mountI6Station2 } from './station2-exchange.js';
import { mountI6Station3 } from './station3-add3.js';
import { mountI6Station4 } from './station4-sub3.js';
import { mountI6Station5 } from './station5-subproblem.js';

export interface Island6MountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExit: () => void;
}

export function mountIsland6(options: Island6MountOptions): () => void {
  const { container, store, sfx, onExit } = options;
  const meta = getIslandMeta(6);
  let cleanup: (() => void) | null = null;

  const showHub = (): void => {
    cleanup?.();
    cleanup = renderIsland6Hub({
      container,
      store,
      sfx,
      onExitToMainMap: onExit,
      onEnterStation: openStation,
    });
  };

  const openStation = (id: Island6StationId): void => {
    cleanup?.();
    const opts = {
      container,
      store,
      sfx,
      onBackToHub: showHub,
      onStationComplete: (stars: 1 | 2 | 3) => {
        store.recordStationResult(6, id, stars, ISLAND6_STATIONS.length);
        if (store.getIslandStationSummary(6, ISLAND6_STATIONS.length).isIslandComplete) {
          store.awardSticker(meta.stickerId);
        }
      },
    };
    cleanup =
      id === 1
        ? mountI6Station1(opts)
        : id === 2
          ? mountI6Station2(opts)
          : id === 3
            ? mountI6Station3(opts)
            : id === 4
              ? mountI6Station4(opts)
              : mountI6Station5(opts);
  };

  showHub();
  return () => {
    cleanup?.();
    cleanup = null;
  };
}
