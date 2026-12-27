/**
 * Internal 5-Station Adventure Hub for Island 1 ("عدد و رقم").
 * Displays each station's earned stars (0..3), total Island 1 completion status,
 * and celebrates automatic unlock of Island 2 upon finishing all 5 stations.
 */

import { toPersianDigits } from '../../core/persian.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND1_STATIONS, type Island1StationId } from './logic.js';

export interface Island1HubOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExitToMainMap: () => void;
  readonly onEnterStation: (stationId: Island1StationId) => void;
}

const ICON_BACK = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`;
const ICON_PLAY = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>`;
const ICON_SOUND_ON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>`;
const ICON_SOUND_OFF = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;

function renderStationStar(filled: boolean): string {
  return `<svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true">
    <path d="M10 1.8l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8L10 1.8z"
      fill="${filled ? '#f59e0b' : '#e2e8f0'}"
      stroke="${filled ? '#d97706' : '#cbd5e1'}" stroke-width="1.2"/>
  </svg>`;
}

function renderStationBadgeSvg(id: Island1StationId, color: string): string {
  switch (id) {
    case 1:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <line x1="16" y1="18" x2="16" y2="46" stroke="${color}" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="25" y1="18" x2="25" y2="46" stroke="${color}" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="34" y1="18" x2="34" y2="46" stroke="${color}" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="43" y1="18" x2="43" y2="46" stroke="${color}" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="11" y1="42" x2="50" y2="22" stroke="#17324d" stroke-width="4.5" stroke-linecap="round"/>
      </svg>`;
    case 2:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.16"/>
        <rect x="13" y="13" width="16" height="16" rx="4" fill="#ef4444"/>
        <rect x="35" y="13" width="16" height="16" rx="4" fill="#0ea5e9"/>
        <rect x="13" y="35" width="16" height="16" rx="4" fill="#10b981"/>
        <rect x="35" y="35" width="16" height="16" rx="4" fill="#f59e0b"/>
      </svg>`;
    case 3:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <rect x="16" y="12" width="11" height="40" rx="4" fill="#ef4444"/>
        <rect x="31" y="12" width="11" height="40" rx="4" fill="#ef4444"/>
        <rect x="46" y="36" width="9" height="9" rx="2.5" fill="#0ea5e9"/>
        <rect x="46" y="23" width="9" height="9" rx="2.5" fill="#0ea5e9"/>
      </svg>`;
    case 4:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <rect x="12" y="40" width="40" height="10" rx="4" fill="#ef4444"/>
        <rect x="16" y="27" width="32" height="10" rx="4" fill="#f59e0b"/>
        <rect x="20" y="14" width="24" height="10" rx="4" fill="#10b981"/>
      </svg>`;
    case 5:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <circle cx="32" cy="32" r="20" fill="#ffffff" stroke="${color}" stroke-width="4"/>
        <line x1="32" y1="32" x2="32" y2="18" stroke="#0284c7" stroke-width="3.5" stroke-linecap="round"/>
        <line x1="32" y1="32" x2="43" y2="32" stroke="#ef4444" stroke-width="4" stroke-linecap="round"/>
        <circle cx="32" cy="32" r="3" fill="#17324d"/>
      </svg>`;
  }
}

export function renderIsland1Hub(options: Island1HubOptions): () => void {
  const { container, store, sfx, onExitToMainMap, onEnterStation } = options;

  const root = document.createElement('section');
  root.className = 'island-hub-view';
  root.setAttribute('aria-label', 'نقشه داخلی جزیره ۱: عدد و رقم');

  const render = (): void => {
    const summary = store.getIslandStationSummary(1, ISLAND1_STATIONS.length);
    const muted = sfx.isMuted();
    const nextRecommended =
      ISLAND1_STATIONS.find((s) => store.getStationStars(1, s.id) === 0)?.id ?? 1;

    const stationsHtml = ISLAND1_STATIONS.map((station) => {
      const stars = store.getStationStars(1, station.id);
      const isNext = !summary.isIslandComplete && station.id === nextRecommended;
      const starsHtml = [1, 2, 3].map((i) => renderStationStar(i <= stars)).join('');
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
            <div class="station-icon-box">${renderStationBadgeSvg(station.id, station.color)}</div>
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

    const completionBanner = summary.isIslandComplete
      ? `<div class="hub-unlock-banner" role="status">
          هورا! هر ۵ ایستگاه جزیرهٔ ۱ را کامل کردی، برچسب «نشان کاشف عددها» را گرفتی و قفل جزیرهٔ ۲ باز شد!
        </div>`
      : `<div class="hub-progress-strip">
          <span>پیشرفت جزیرهٔ ۱: <strong>${toPersianDigits(summary.completedCount)} از ۵ ایستگاه</strong></span>
          <span class="hub-stars-pill">${renderStationStar(true)} ${toPersianDigits(summary.totalStars)} از ${toPersianDigits(summary.maxStars)}</span>
        </div>`;

    root.innerHTML = `
      <header class="hub-header">
        <button type="button" class="shell-btn" data-action="exit-map" aria-label="بازگشت به نقشه هشت جزیره">
          ${ICON_BACK}
          <span>نقشهٔ کل</span>
        </button>

        <div class="hub-title-block">
          <h1 class="hub-title">جزیرهٔ ۱: عدد و رقم</h1>
          <p class="hub-subtitle">۵ ایستگاه ماجراجویی برای کشف عددها، چوب‌خط، الگو و ساعت</p>
        </div>

        <button type="button" class="shell-btn" data-action="toggle-sound" aria-pressed="${String(!muted)}" aria-label="${muted ? 'روشن کردن صدا' : 'بی‌صدا کردن'}">
          ${muted ? ICON_SOUND_OFF : ICON_SOUND_ON}
        </button>
      </header>

      ${completionBanner}

      <div class="stations-list" role="list" aria-label="پنج ایستگاه جزیره ۱">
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
        const stationId = Number(btn.dataset['enterStation']) as Island1StationId;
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
