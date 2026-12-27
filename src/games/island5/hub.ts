/**
 * Internal 5-Station Adventure Hub for Island 5 ("اندازه‌گیری").
 */

import { toPersianDigits } from '../../core/persian.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND5_STATIONS, type Island5StationId } from './logic.js';

export interface Island5HubOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExitToMainMap: () => void;
  readonly onEnterStation: (stationId: Island5StationId) => void;
}

const I_BACK = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`;
const I_PLAY = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>`;
const I_ON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>`;
const I_OFF = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;

const star = (f: boolean): string =>
  `<svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true"><path d="M10 1.8l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8L10 1.8z" fill="${f ? '#f59e0b' : '#e2e8f0'}" stroke="${f ? '#d97706' : '#cbd5e1'}" stroke-width="1.2"/></svg>`;

const badgeSvg = (id: Island5StationId, c: string): string =>
  id === 1
    ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><rect x="12" y="20" width="40" height="10" rx="5" fill="#fbbf24" stroke="#b45309" stroke-width="2.5"/><rect x="12" y="38" width="18" height="10" rx="5" fill="none" stroke="#64748b" stroke-width="3"/><rect x="34" y="38" width="18" height="10" rx="5" fill="none" stroke="#64748b" stroke-width="3"/></svg>`
    : id === 2
      ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><rect x="10" y="24" width="44" height="18" rx="4" fill="#fef3c7" stroke="#b45309" stroke-width="2.5"/><line x1="21" y1="24" x2="21" y2="42" stroke="#f59e0b" stroke-width="2" stroke-dasharray="3 2"/><line x1="32" y1="24" x2="32" y2="42" stroke="#92400e" stroke-width="2.5"/><line x1="43" y1="24" x2="43" y2="42" stroke="#f59e0b" stroke-width="2" stroke-dasharray="3 2"/></svg>`
      : id === 3
        ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><rect x="10" y="24" width="44" height="20" rx="4" fill="#fef9c3" stroke="#ca8a04" stroke-width="2.5"/><path d="M18 24v10M26 24v6M34 24v10M42 24v6M50 24v10" stroke="#1e293b" stroke-width="2.4"/></svg>`
        : id === 4
          ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><circle cx="28" cy="28" r="14" fill="#ecfdf5" stroke="${c}" stroke-width="3.5"/><line x1="38" y1="38" x2="52" y2="52" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M21 28h14M24 25v6M28 24v8M32 25v6" stroke="#047857" stroke-width="2"/></svg>`
          : `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><circle cx="32" cy="32" r="19" fill="#fff" stroke="${c}" stroke-width="3.5"/><path d="M32 32 L32 15 A17 17 0 0 1 49 32 Z" fill="${c}" opacity="0.3"/><line x1="32" y1="32" x2="49" y2="32" stroke="#0284c7" stroke-width="3" stroke-linecap="round"/></svg>`;

export function renderIsland5Hub(options: Island5HubOptions): () => void {
  const { container, store, sfx, onExitToMainMap, onEnterStation } = options;
  const root = document.createElement('section');
  root.className = 'island-hub-view';
  root.setAttribute('aria-label', 'نقشه داخلی جزیره ۵: اندازه‌گیری');

  const render = (): void => {
    const summary = store.getIslandStationSummary(5, ISLAND5_STATIONS.length);
    const muted = sfx.isMuted();
    const nextRec = ISLAND5_STATIONS.find((s) => store.getStationStars(5, s.id) === 0)?.id ?? 1;

    const cards = ISLAND5_STATIONS.map((st) => {
      const s = store.getStationStars(5, st.id);
      const isNext = !summary.isIslandComplete && st.id === nextRec;
      return `<article class="station-card ${isNext ? 'is-recommended' : ''}" style="--station-color:${st.color}; --station-surface:${st.surface};">
        <div class="station-card-top">
          <span class="station-step-pill">ایستگاه ${toPersianDigits(st.id)}</span>
          <div class="island-stars" aria-label="${toPersianDigits(s)} ستاره از ۳">${[1, 2, 3].map((i) => star(i <= s)).join('')}</div>
        </div>
        <div class="station-card-main">
          <div class="station-icon-box">${badgeSvg(st.id, st.color)}</div>
          <div class="station-card-info">
            <h2 class="station-card-title">${st.title}</h2>
            <p class="station-card-subtitle">${st.subtitle}</p>
            <span class="station-levels-note">${toPersianDigits(st.totalLevels)} مرحلهٔ تعاملی</span>
          </div>
        </div>
        <button type="button" class="station-enter-btn" data-enter-station="${st.id}">
          ${I_PLAY}<span>${s > 0 ? 'دور جدید با تمرین‌های تازه' : 'شروع ایستگاه'}</span>
        </button>
      </article>`;
    }).join('');

    const banner = summary.isIslandComplete
      ? `<div class="hub-unlock-banner" role="status">هورا! هر ۵ ایستگاه جزیرهٔ ۵ را کامل کردی، «نشان استاد زمان و متر» را گرفتی و قفل جزیرهٔ ۶ باز شد!</div>`
      : `<div class="hub-progress-strip"><span>پیشرفت جزیرهٔ ۵: <strong>${toPersianDigits(summary.completedCount)} از ۵ ایستگاه</strong></span><span class="hub-stars-pill">${star(true)} ${toPersianDigits(summary.totalStars)} از ${toPersianDigits(summary.maxStars)}</span></div>`;

    root.innerHTML = `<header class="hub-header">
        <button type="button" class="shell-btn" data-action="exit-map">${I_BACK}<span>نقشهٔ کل</span></button>
        <div class="hub-title-block">
          <h1 class="hub-title">جزیرهٔ ۵: اندازه‌گیری</h1>
          <p class="hub-subtitle">۵ ایستگاه برای واحد، نوار تاشو، خط‌کش سانتی‌متری، میلی‌متر و دقیقه و ساعت</p>
        </div>
        <button type="button" class="shell-btn" data-action="toggle-sound" aria-pressed="${String(!muted)}">${muted ? I_OFF : I_ON}</button>
      </header>
      ${banner}
      <div class="stations-list" role="list">${cards}</div>`;

    root.querySelector('[data-action="exit-map"]')?.addEventListener('click', () => {
      sfx.playClick();
      onExitToMainMap();
    });
    root.querySelector('[data-action="toggle-sound"]')?.addEventListener('click', () => {
      const m = sfx.toggleMute();
      store.setSoundEnabled(!m);
      if (!m) sfx.playClick();
      render();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-enter-station]').forEach((b) =>
      b.addEventListener('click', () => {
        sfx.playClick();
        onEnterStation(Number(b.dataset['enterStation']) as Island5StationId);
      }),
    );
  };

  container.replaceChildren(root);
  render();
  return () => root.remove();
}
