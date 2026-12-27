/**
 * Orchestrator for Island 3 ("اشکال هندسی").
 * Connects the 5-station hub, all 5 tactile geometry stations, star persistence,
 * sticker award, and automatic Island 4 unlock upon completing all 5 stations.
 */

import { getIslandMeta } from '../../core/islands.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND3_STATIONS, type Island3StationId } from './logic.js';
import { renderIsland3Hub } from './hub.js';
import { mountI3Station1 } from './station1-polygons.js';
import { mountI3Station2 } from './station2-tangram.js';
import { mountI3Station3 } from './station3-mirror.js';
import { mountI3Station4 } from './station4-carpet.js';
import { mountI3Station5 } from './station5-patterns.js';

export interface Island3MountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExit: () => void;
}

export function mountIsland3(options: Island3MountOptions): () => void {
  const { container, store, sfx, onExit } = options;
  const islandMeta = getIslandMeta(3);
  let cleanupCurrent: (() => void) | null = null;

  const showHub = (): void => {
    cleanupCurrent?.();
    cleanupCurrent = renderIsland3Hub({
      container,
      store,
      sfx,
      onExitToMainMap: onExit,
      onEnterStation: openStation,
    });
  };

  const openStation = (stationId: Island3StationId): void => {
    cleanupCurrent?.();
    const mountOpts = {
      container,
      store,
      sfx,
      onBackToHub: showHub,
      onStationComplete: (stars: 1 | 2 | 3) => {
        store.recordStationResult(3, stationId, stars, ISLAND3_STATIONS.length);
        const summary = store.getIslandStationSummary(3, ISLAND3_STATIONS.length);
        if (summary.isIslandComplete) {
          store.awardSticker(islandMeta.stickerId);
        }
      },
    };

    switch (stationId) {
      case 1:
        cleanupCurrent = mountI3Station1(mountOpts);
        break;
      case 2:
        cleanupCurrent = mountI3Station2(mountOpts);
        break;
      case 3:
        cleanupCurrent = mountI3Station3(mountOpts);
        break;
      case 4:
        cleanupCurrent = mountI3Station4(mountOpts);
        break;
      case 5:
        cleanupCurrent = mountI3Station5(mountOpts);
        break;
    }
  };

  showHub();

  return () => {
    cleanupCurrent?.();
    cleanupCurrent = null;
  };
}
