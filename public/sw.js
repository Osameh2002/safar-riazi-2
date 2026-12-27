const CACHE_NAME = 'safar-riazi-2-v1-0-0';

const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icon.svg',
  './assets/fonts/vazirmatn-arabic-wght-normal.woff2',
  './assets/fonts/vazirmatn-latin-wght-normal.woff2',
  './js/main.js',
  './js/core/rng.js',
  './js/core/persian.js',
  './js/core/islands.js',
  './js/core/progress.js',
  './js/audio/sfx.js',
  './js/engine/game-shell.js',
  './js/engine/clock-widget.js',
  './js/ui/island-map.js',
  './js/ui/parent-report.js',
  './js/games/island1/logic.js',
  './js/games/island1/hub.js',
  './js/games/island1/station1-tally.js',
  './js/games/island1/station2-sudoku.js',
  './js/games/island1/station3-place-value.js',
  './js/games/island1/station4-tower.js',
  './js/games/island1/station5-detective.js',
  './js/games/island1/index.js',
  './js/games/island2/logic.js',
  './js/games/island2/hub.js',
  './js/games/island2/station1-frog.js',
  './js/games/island2/station2-maketen.js',
  './js/games/island2/station3-gridtrain.js',
  './js/games/island2/station4-column.js',
  './js/games/island2/station5-patterns.js',
  './js/games/island2/index.js',
  './js/games/island3/logic.js',
  './js/games/island3/hub.js',
  './js/games/island3/station1-polygons.js',
  './js/games/island3/station2-tangram.js',
  './js/games/island3/station3-mirror.js',
  './js/games/island3/station4-carpet.js',
  './js/games/island3/station5-patterns.js',
  './js/games/island3/index.js',
  './js/games/island4/logic.js',
  './js/games/island4/hub.js',
  './js/games/island4/station1-coins.js',
  './js/games/island4/station2-abacus.js',
  './js/games/island4/station3-rounding.js',
  './js/games/island4/station4-bridge100.js',
  './js/games/island4/station5-detective.js',
  './js/games/island4/index.js',
  './js/games/island5/logic.js',
  './js/games/island5/hub.js',
  './js/games/island5/station1-units.js',
  './js/games/island5/station2-strip.js',
  './js/games/island5/station3-ruler.js',
  './js/games/island5/station4-mm.js',
  './js/games/island5/station5-guess-clock.js',
  './js/games/island5/index.js',
  './js/games/island6/logic.js',
  './js/games/island6/hub.js',
  './js/games/island6/station1-compare.js',
  './js/games/island6/station2-exchange.js',
  './js/games/island6/station3-add3.js',
  './js/games/island6/station4-sub3.js',
  './js/games/island6/station5-subproblem.js',
  './js/games/island6/index.js',
  './js/games/island7/logic.js',
  './js/games/island7/hub.js',
  './js/games/island7/station1-equal.js',
  './js/games/island7/station2-fractions.js',
  './js/games/island7/station3-compare.js',
  './js/games/island7/station4-probability.js',
  './js/games/island7/station5-simpler.js',
  './js/games/island7/index.js',
  './js/games/island8/logic.js',
  './js/games/island8/hub.js',
  './js/games/island8/station1-tally.js',
  './js/games/island8/station2-pictograph.js',
  './js/games/island8/station3-barchart.js',
  './js/games/island8/station4-symbolic.js',
  './js/games/island8/station5-finale.js',
  './js/games/island8/index.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached ?? networkFetch;
    }),
  );
});
