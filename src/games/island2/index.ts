/**
 * Orchestrator for Island 2 ("جمع و تفریق اعداد دو رقمی").
 * Connects the 5-station hub, all 5 interactive stations, star persistence,
 * sticker award, and automatic Island 3 unlock upon completing all 5 stations.
 */

import { getIslandMeta } from '../../core/islands.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND2_STATIONS, type Island2StationId } from './logic.js';
import { renderIsland2Hub } from './hub.js';
import { mountI2Station1 } from './station1-frog.js';
import { mountI2Station2 } from './station2-maketen.js';
import { mountI2Station3 } from './station3-gridtrain.js';
import { mountI2Station4 } from './station4-column.js';
import { mountI2Station5 } from './station5-patterns.js';

export interface Island2MountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExit: () => void;
}

export function mountIsland2(options: Island2MountOptions): () => void {
  const { container, store, sfx, onExit } = options;
  const islandMeta = getIslandMeta(2);
  let cleanupCurrent: (() => void) | null = null;

  const showHub = (): void => {
    cleanupCurrent?.();
    cleanupCurrent = renderIsland2Hub({
      container,
      store,
      sfx,
      onExitToMainMap: onExit,
      onEnterStation: openStation,
    });
  };

  const openStation = (stationId: Island2StationId): void => {
    cleanupCurrent?.();
    const mountOpts = {
      container,
      store,
      sfx,
      onBackToHub: showHub,
      onStationComplete: (stars: 1 | 2 | 3) => {
        store.recordStationResult(2, stationId, stars, ISLAND2_STATIONS.length);
        const summary = store.getIslandStationSummary(2, ISLAND2_STATIONS.length);
        if (summary.isIslandComplete) {
          store.awardSticker(islandMeta.stickerId);
        }
      },
    };

    switch (stationId) {
      case 1:
        cleanupCurrent = mountI2Station1(mountOpts);
        break;
      case 2:
        cleanupCurrent = mountI2Station2(mountOpts);
        break;
      case 3:
        cleanupCurrent = mountI2Station3(mountOpts);
        break;
      case 4:
        cleanupCurrent = mountI2Station4(mountOpts);
        break;
      case 5:
        cleanupCurrent = mountI2Station5(mountOpts);
        break;
    }
  };

  showHub();

  return () => {
    cleanupCurrent?.();
    cleanupCurrent = null;
  };
}
