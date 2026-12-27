/**
 * Orchestrator for Island 1 ("عدد و رقم").
 * Connects the 5-station internal hub, all 5 tactile station games,
 * persistent star tracking, sticker rewards, and automatic Island 2 unlock.
 */

import { getIslandMeta } from '../../core/islands.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND1_STATIONS, type Island1StationId } from './logic.js';
import { renderIsland1Hub } from './hub.js';
import { mountStation1 } from './station1-tally.js';
import { mountStation2 } from './station2-sudoku.js';
import { mountStation3 } from './station3-place-value.js';
import { mountStation4 } from './station4-tower.js';
import { mountStation5 } from './station5-detective.js';

export interface Island1MountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExit: () => void;
}

export function mountIsland1(options: Island1MountOptions): () => void {
  const { container, store, sfx, onExit } = options;
  const islandMeta = getIslandMeta(1);
  let cleanupCurrent: (() => void) | null = null;

  const showHub = (): void => {
    cleanupCurrent?.();
    cleanupCurrent = renderIsland1Hub({
      container,
      store,
      sfx,
      onExitToMainMap: onExit,
      onEnterStation: openStation,
    });
  };

  const openStation = (stationId: Island1StationId): void => {
    cleanupCurrent?.();
    const mountOpts = {
      container,
      store,
      sfx,
      onBackToHub: showHub,
      onStationComplete: (stars: 1 | 2 | 3) => {
        store.recordStationResult(1, stationId, stars, ISLAND1_STATIONS.length);
        const summary = store.getIslandStationSummary(1, ISLAND1_STATIONS.length);
        if (summary.isIslandComplete) {
          store.awardSticker(islandMeta.stickerId);
        }
      },
    };

    switch (stationId) {
      case 1:
        cleanupCurrent = mountStation1(mountOpts);
        break;
      case 2:
        cleanupCurrent = mountStation2(mountOpts);
        break;
      case 3:
        cleanupCurrent = mountStation3(mountOpts);
        break;
      case 4:
        cleanupCurrent = mountStation4(mountOpts);
        break;
      case 5:
        cleanupCurrent = mountStation5(mountOpts);
        break;
    }
  };

  showHub();

  return () => {
    cleanupCurrent?.();
    cleanupCurrent = null;
  };
}
