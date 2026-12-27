/**
 * Application entry point for "سفر ریاضی دوم".
 * Initializes progress persistence, procedural Web Audio SFX, PWA Service Worker,
 * and routes cleanly between the 8-Island Map and all 8 active Islands (1–8).
 */

import type { IslandId } from './core/islands.js';
import { createProgressStore } from './core/progress.js';
import { createSoundEffects } from './audio/sfx.js';
import { renderIslandMap } from './ui/island-map.js';
import { mountIsland1 } from './games/island1/index.js';
import { mountIsland2 } from './games/island2/index.js';
import { mountIsland3 } from './games/island3/index.js';
import { mountIsland4 } from './games/island4/index.js';
import { mountIsland5 } from './games/island5/index.js';
import { mountIsland6 } from './games/island6/index.js';
import { mountIsland7 } from './games/island7/index.js';
import { mountIsland8 } from './games/island8/index.js';

function registerServiceWorker(): void {
  if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('./sw.js').catch(() => {
        // Offline registration is best-effort during local development.
      });
    });
  }
}

function bootstrap(): void {
  const appEl = document.getElementById('app');
  if (!appEl) {
    throw new Error('Missing #app root container.');
  }

  const store = createProgressStore();
  const initialState = store.getState();
  const sfx = createSoundEffects(!initialState.soundEnabled);

  let cleanupView: (() => void) | null = null;

  const showMap = (): void => {
    cleanupView?.();
    cleanupView = renderIslandMap({
      container: appEl,
      store,
      sfx,
      onEnterIsland: (islandId: IslandId) => {
        if (islandId === 1) {
          showIsland1();
        } else if (islandId === 2) {
          showIsland2();
        } else if (islandId === 3) {
          showIsland3();
        } else if (islandId === 4) {
          showIsland4();
        } else if (islandId === 5) {
          showIsland5();
        } else if (islandId === 6) {
          showIsland6();
        } else if (islandId === 7) {
          showIsland7();
        } else if (islandId === 8) {
          showIsland8();
        }
      },
    });
  };

  const showIsland1 = (): void => {
    cleanupView?.();
    cleanupView = mountIsland1({
      container: appEl,
      store,
      sfx,
      onExit: showMap,
    });
  };

  const showIsland2 = (): void => {
    cleanupView?.();
    cleanupView = mountIsland2({
      container: appEl,
      store,
      sfx,
      onExit: showMap,
    });
  };

  const showIsland3 = (): void => {
    cleanupView?.();
    cleanupView = mountIsland3({
      container: appEl,
      store,
      sfx,
      onExit: showMap,
    });
  };

  const showIsland4 = (): void => {
    cleanupView?.();
    cleanupView = mountIsland4({
      container: appEl,
      store,
      sfx,
      onExit: showMap,
    });
  };

  const showIsland5 = (): void => {
    cleanupView?.();
    cleanupView = mountIsland5({
      container: appEl,
      store,
      sfx,
      onExit: showMap,
    });
  };

  const showIsland6 = (): void => {
    cleanupView?.();
    cleanupView = mountIsland6({
      container: appEl,
      store,
      sfx,
      onExit: showMap,
    });
  };

  const showIsland7 = (): void => {
    cleanupView?.();
    cleanupView = mountIsland7({
      container: appEl,
      store,
      sfx,
      onExit: showMap,
    });
  };

  const showIsland8 = (): void => {
    cleanupView?.();
    cleanupView = mountIsland8({
      container: appEl,
      store,
      sfx,
      onExit: showMap,
    });
  };

  registerServiceWorker();
  showMap();
}

bootstrap();
