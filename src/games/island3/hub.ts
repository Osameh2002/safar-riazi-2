/**
 * Internal 5-Station Adventure Hub for Island 3 ("اشکال هندسی").
 */

import { toPersianDigits } from '../../core/persian.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND3_STATIONS, type Island3StationId } from './logic.js';

export interface Island3HubOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExitToMainMap: () => void;
  readonly onEnterStation: (stationId: Island3StationId) => void;
}

const ICON_BACK = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`;
const ICON_PLAY = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>`;
const ICON_SOUND_ON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>`;
const ICON_SOUND_OFF = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;

function renderStar(filled: boolean): string {
  return `<svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true">
    <path d="M10 1.8l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8L10 1.8z"
      fill="${filled ? '#f59e0b' : '#e2e8f0'}"
      stroke="${filled ? '#d97706' : '#cbd5e1'}" stroke-width="1.2"/>
  </svg>`;
}

function renderBadgeSvg(id: Island3StationId, color: string): string {
  switch (id) {
    case 1:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <polygon points="32,12 52,26 44,50 20,50 12,26" fill="${color}" opacity="0.28" stroke="${color}" stroke-width="3.5" stroke-linejoin="round"/>
        <circle cx="32" cy="12" r="4" fill="#f59e0b"/><circle cx="52" cy="26" r="4" fill="#f59e0b"/>
      </svg>`;
    case 2:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <polygon points="14,14 50,14 14,50" fill="#ef4444"/>
        <polygon points="50,14 50,50 32,32" fill="#f59e0b"/>
        <polygon points="14,50 50,50 32,32" fill="#10b981"/>
      </svg>`;
    case 3:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <rect x="14" y="18" width="14" height="28" rx="4" fill="${color}"/>
        <rect x="36" y="18" width="14" height="28" rx="4" fill="${color}" opacity="0.55"/>
        <line x1="32" y1="10" x2="32" y2="54" stroke="#f59e0b" stroke-width="3.5" stroke-dasharray="4 3"/>
      </svg>`;
    case 4:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <rect x="14" y="14" width="16" height="16" rx="3" fill="#dc2626"/>
        <rect x="34" y="14" width="16" height="16" rx="3" fill="#dc2626"/>
        <rect x="14" y="34" width="16" height="16" rx="3" fill="#1d4ed8"/>
        <rect x="34" y="34" width="16" height="16" rx="3" fill="#1d4ed8"/>
      </svg>`;
    case 5:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <circle cx="32" cy="18" r="5" fill="${color}"/>
        <circle cx="24" cy="32" r="5" fill="${color}"/><circle cx="40" cy="32" r="5" fill="${color}"/>
        <circle cx="16" cy="46" r="5" fill="#f59e0b"/><circle cx="32" cy="46" r="5" fill="#f59e0b"/><circle cx="48" cy="46" r="5" fill="#f59e0b"/>
      </svg>`;
  }
}

export function renderIsland3Hub(options: Island3HubOptions): () => void {
  const { container, store, sfx, onExitToMainMap, onEnterStation } = options;

  const root = document.createElement('section');
  root.className = 'island-hub-view';
  root.setAttribute('aria-label', 'نقشه داخلی جزیره ۳: اشکال هندسی');

  const render = (): void => {
    const summary = store.getIslandStationSummary(3, ISLAND3_STATIONS.length);
    const muted = sfx.isMuted();
    const nextRec =
      ISLAND3_STATIONS.find((s) => store.getStationStars(3, s.id) === 0)?.id ?? 1;

    const stationsHtml = ISLAND3_STATIONS.map((station) => {
      const stars = store.getStationStars(3, station.id);
      const isNext = !summary.isIslandComplete && station.id === nextRec;
      const starsHtml = [1, 2, 3].map((i) => renderStar(i <= stars)).join('');
      const btnText = stars > 0 ? 'دور جدید با تمرین‌های تازه' : 'شروع ایستگاه';

      return `
        <article class="station-card ${isNext ? 'is-recommended' : ''}"
          style="--station-color:${station.color}; --station-surface:${station.surface};"
          data-station-card="${station.id}">
          <div class="station-card-top">
            <span class="station-step-pill">ایستگاه ${toPersianDigits(station.id)}</span>
            <div class="island-stars" aria-label="${toPersianDigits(stars)} ستاره از ۳">${starsHtml}</div>
          </div>

          <div class="station-card-main">
            <div class="station-icon-box">${renderBadgeSvg(station.id, station.color)}</div>
            <div class="station-card-info">
              <h2 class="station-card-title">${station.title}</h2>
              <p class="station-card-subtitle">${station.subtitle}</p>
              <span class="station-levels-note">${toPersianDigits(station.totalLevels)} مرحلهٔ تعاملی</span>
            </div>
          </div>

          <button type="button"
            class="station-enter-btn"
            data-enter-station="${station.id}"
            aria-label="شروع ایستگاه ${toPersianDigits(station.id)}: ${station.title}">
            ${ICON_PLAY}
            <span>${btnText}</span>
          </button>
        </article>
      `;
    }).join('');

    const banner = summary.isIslandComplete
      ? `<div class="hub-unlock-banner" role="status">
          هورا! هر ۵ ایستگاه جزیرهٔ ۳ را کامل کردی، برچسب «نشان معمار شکل‌ها» را گرفتی و قفل جزیرهٔ ۴ باز شد!
        </div>`
      : `<div class="hub-progress-strip">
          <span>پیشرفت جزیرهٔ ۳: <strong>${toPersianDigits(summary.completedCount)} از ۵ ایستگاه</strong></span>
          <span class="hub-stars-pill">${renderStar(true)} ${toPersianDigits(summary.totalStars)} از ${toPersianDigits(summary.maxStars)}</span>
        </div>`;

    root.innerHTML = `
      <header class="hub-header">
        <button type="button" class="shell-btn" data-action="exit-map" aria-label="بازگشت به نقشه هشت جزیره">
          ${ICON_BACK}
          <span>نقشهٔ کل</span>
        </button>

        <div class="hub-title-block">
          <h1 class="hub-title">جزیرهٔ ۳: اشکال هندسی</h1>
          <p class="hub-subtitle">۵ ایستگاه خلاقانه برای چندضلعی‌ها، تانگرام، تقارن، قالیچه‌بافی و ساعت</p>
        </div>

        <button type="button" class="shell-btn" data-action="toggle-sound" aria-pressed="${String(!muted)}" aria-label="${muted ? 'روشن کردن صدا' : 'بی‌صدا کردن'}">
          ${muted ? ICON_SOUND_OFF : ICON_SOUND_ON}
        </button>
      </header>

      ${banner}

      <div class="stations-list" role="list" aria-label="پنج ایستگاه جزیره ۳">
        ${stationsHtml}
      </div>
    `;

    root.querySelector('[data-action="exit-map"]')?.addEventListener('click', () => {
      sfx.playClick();
      onExitToMainMap();
    });

    root.querySelector('[data-action="toggle-sound"]')?.addEventListener('click', () => {
      const nextMuted = sfx.toggleMute();
      store.setSoundEnabled(!nextMuted);
      if (!nextMuted) sfx.playClick();
      render();
    });

    root.querySelectorAll<HTMLButtonElement>('[data-enter-station]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const stationId = Number(btn.dataset['enterStation']) as Island3StationId;
        sfx.playClick();
        onEnterStation(stationId);
      });
    });
  };

  container.replaceChildren(root);
  render();

  return () => {
    root.remove();
  };
}
