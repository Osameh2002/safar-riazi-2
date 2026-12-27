/**
 * Orchestrator for Island 4 ("عددهای سه رقمی و بازار سکه‌ها").
 */

import { getIslandMeta } from '../../core/islands.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND4_STATIONS, type Island4StationId } from './logic.js';
import { renderIsland4Hub } from './hub.js';
import { mountI4Station1 } from './station1-coins.js';
import { mountI4Station2 } from './station2-abacus.js';
import { mountI4Station3 } from './station3-rounding.js';
import { mountI4Station4 } from './station4-bridge100.js';
import { mountI4Station5 } from './station5-detective.js';

export interface Island4MountOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExit: () => void;
}

export function mountIsland4(options: Island4MountOptions): () => void {
  const { container, store, sfx, onExit } = options;
  const meta = getIslandMeta(4);
  let cleanup: (() => void) | null = null;

  const showHub = (): void => {
    cleanup?.();
    cleanup = renderIsland4Hub({
      container,
      store,
      sfx,
      onExitToMainMap: onExit,
      onEnterStation: openStation,
    });
  };

  const openStation = (id: Island4StationId): void => {
    cleanup?.();
    const opts = {
      container,
      store,
      sfx,
      onBackToHub: showHub,
      onStationComplete: (stars: 1 | 2 | 3) => {
        store.recordStationResult(4, id, stars, ISLAND4_STATIONS.length);
        if (store.getIslandStationSummary(4, ISLAND4_STATIONS.length).isIslandComplete) {
          store.awardSticker(meta.stickerId);
        }
      },
    };
    cleanup =
      id === 1
        ? mountI4Station1(opts)
        : id === 2
          ? mountI4Station2(opts)
          : id === 3
            ? mountI4Station3(opts)
            : id === 4
              ? mountI4Station4(opts)
              : mountI4Station5(opts);
  };

  showHub();
  return () => {
    cleanup?.();
    cleanup = null;
  };
}
