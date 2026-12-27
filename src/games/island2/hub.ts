/**
 * Internal 5-Station Adventure Hub for Island 2 ("جمع و تفریق اعداد دو رقمی").
 */

import { toPersianDigits } from '../../core/persian.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND2_STATIONS, type Island2StationId } from './logic.js';

export interface Island2HubOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExitToMainMap: () => void;
  readonly onEnterStation: (stationId: Island2StationId) => void;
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

function renderBadgeSvg(id: Island2StationId, color: string): string {
  switch (id) {
    case 1:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <line x1="10" y1="44" x2="54" y2="44" stroke="${color}" stroke-width="4" stroke-linecap="round"/>
        <path d="M16 40 Q32 14 48 40" fill="none" stroke="#10b981" stroke-width="4" stroke-linecap="round"/>
        <circle cx="48" cy="36" r="7" fill="#22c55e"/>
      </svg>`;
    case 2:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.16"/>
        <circle cx="20" cy="24" r="6" fill="#ef4444"/><circle cx="34" cy="24" r="6" fill="#ef4444"/>
        <circle cx="46" cy="24" r="6" fill="#0ea5e9"/>
        <circle cx="20" cy="40" r="6" fill="#ef4444"/><circle cx="34" cy="40" r="6" fill="#0ea5e9"/>
      </svg>`;
    case 3:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <rect x="12" y="14" width="40" height="36" rx="8" fill="#ffffff" stroke="${color}" stroke-width="3.5"/>
        <line x1="12" y1="26" x2="52" y2="26" stroke="${color}" stroke-width="2"/>
        <line x1="12" y1="38" x2="52" y2="38" stroke="${color}" stroke-width="2"/>
        <circle cx="24" cy="32" r="5" fill="#f59e0b"/>
      </svg>`;
    case 4:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <rect x="18" y="12" width="12" height="30" rx="4" fill="#ef4444"/>
        <rect x="34" y="24" width="12" height="18" rx="4" fill="#0ea5e9"/>
        <line x1="14" y1="48" x2="50" y2="48" stroke="#17324d" stroke-width="4" stroke-linecap="round"/>
      </svg>`;
    case 5:
      return `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
        <rect width="64" height="64" rx="18" fill="${color}" opacity="0.14"/>
        <polygon points="24,14 36,36 12,36" fill="#ef4444"/>
        <rect x="34" y="28" width="18" height="18" rx="4" fill="#f59e0b"/>
      </svg>`;
  }
}

export function renderIsland2Hub(options: Island2HubOptions): () => void {
  const { container, store, sfx, onExitToMainMap, onEnterStation } = options;

  const root = document.createElement('section');
  root.className = 'island-hub-view';
  root.setAttribute('aria-label', 'نقشه داخلی جزیره ۲: جمع و تفریق اعداد دو رقمی');

  const render = (): void => {
    const summary = store.getIslandStationSummary(2, ISLAND2_STATIONS.length);
    const muted = sfx.isMuted();
    const nextRec =
      ISLAND2_STATIONS.find((s) => store.getStationStars(2, s.id) === 0)?.id ?? 1;

    const stationsHtml = ISLAND2_STATIONS.map((station) => {
      const stars = store.getStationStars(2, station.id);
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
          هورا! هر ۵ ایستگاه جزیرهٔ ۲ را کامل کردی، برچسب «نشان قهرمان جمع» را گرفتی و قفل جزیرهٔ ۳ باز شد!
        </div>`
      : `<div class="hub-progress-strip">
          <span>پیشرفت جزیرهٔ ۲: <strong>${toPersianDigits(summary.completedCount)} از ۵ ایستگاه</strong></span>
          <span class="hub-stars-pill">${renderStar(true)} ${toPersianDigits(summary.totalStars)} از ${toPersianDigits(summary.maxStars)}</span>
        </div>`;

    root.innerHTML = `
      <header class="hub-header">
        <button type="button" class="shell-btn" data-action="exit-map" aria-label="بازگشت به نقشه هشت جزیره">
          ${ICON_BACK}
          <span>نقشهٔ کل</span>
        </button>

        <div class="hub-title-block">
          <h1 class="hub-title">جزیرهٔ ۲: جمع و تفریق اعداد دو رقمی</h1>
          <p class="hub-subtitle">۵ ایستگاه هیجان‌انگیز برای پرش ده‌تایی، ۱۰‌سازی، جدول ۱ تا ۹۹، ستونی و ساعت</p>
        </div>

        <button type="button" class="shell-btn" data-action="toggle-sound" aria-pressed="${String(!muted)}" aria-label="${muted ? 'روشن کردن صدا' : 'بی‌صدا کردن'}">
          ${muted ? ICON_SOUND_OFF : ICON_SOUND_ON}
        </button>
      </header>

      ${banner}

      <div class="stations-list" role="list" aria-label="پنج ایستگاه جزیره ۲">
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
        const stationId = Number(btn.dataset['enterStation']) as Island2StationId;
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
