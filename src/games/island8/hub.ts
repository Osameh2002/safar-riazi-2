/**
 * Internal 5-Station Adventure Hub for Island 8 ("آمار و نمودار") + End-of-Year Finale.
 */

import { toPersianDigits } from '../../core/persian.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND8_STATIONS, type Island8StationId } from './logic.js';

export interface Island8HubOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExitToMainMap: () => void;
  readonly onEnterStation: (stationId: Island8StationId) => void;
}

const I_BACK = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`;
const I_PLAY = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>`;
const I_ON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>`;
const I_OFF = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;

const star = (f: boolean): string =>
  `<svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true"><path d="M10 1.8l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8L10 1.8z" fill="${f ? '#f59e0b' : '#e2e8f0'}" stroke="${f ? '#d97706' : '#cbd5e1'}" stroke-width="1.2"/></svg>`;

const badgeSvg = (id: Island8StationId, c: string): string =>
  id === 1
    ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><path d="M18 18v28M26 18v28M34 18v28M42 18v28" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/><path d="M14 42l32-20" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round"/></svg>`
    : id === 2
      ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><path d="M22 18l10 8h-3v12H15V26h-3l10-8z" fill="${c}"/><path d="M44 18l10 8h-3v12H37V26h-3l10-8z" fill="#f59e0b"/></svg>`
      : id === 3
        ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><rect x="14" y="34" width="10" height="16" rx="3" fill="#0284c7"/><rect x="27" y="20" width="10" height="30" rx="3" fill="${c}"/><rect x="40" y="28" width="10" height="22" rx="3" fill="#f59e0b"/></svg>`
        : id === 4
          ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><line x1="16" y1="42" x2="48" y2="22" stroke="${c}" stroke-width="3.5"/><circle cx="16" cy="42" r="6" fill="#10b981"/><circle cx="48" cy="22" r="6" fill="#ef4444"/></svg>`
          : `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><circle cx="32" cy="34" r="16" fill="#fbbf24" stroke="#b45309" stroke-width="3"/><path d="M32 22l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6z" fill="#fff"/></svg>`;

export function renderIsland8Hub(options: Island8HubOptions): () => void {
  const { container, store, sfx, onExitToMainMap, onEnterStation } = options;
  const root = document.createElement('section');
  root.className = 'island-hub-view';
  root.setAttribute('aria-label', 'نقشه داخلی جزیره ۸: آمار و نمودار');

  const render = (): void => {
    const summary = store.getIslandStationSummary(8, ISLAND8_STATIONS.length);
    const muted = sfx.isMuted();
    const nextRec = ISLAND8_STATIONS.find((s) => store.getStationStars(8, s.id) === 0)?.id ?? 1;

    const cards = ISLAND8_STATIONS.map((st) => {
      const s = store.getStationStars(8, st.id);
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
      ? `<div class="hub-unlock-banner" role="status">تبریک بزرگ قهرمان! تمام ۸ جزیره و جشن پایان سال را فتح کردی و مدال طلایی گرفتی!</div>`
      : `<div class="hub-progress-strip"><span>پیشرفت جزیرهٔ ۸: <strong>${toPersianDigits(summary.completedCount)} از ۵ ایستگاه</strong></span><span class="hub-stars-pill">${star(true)} ${toPersianDigits(summary.totalStars)} از ${toPersianDigits(summary.maxStars)}</span></div>`;

    root.innerHTML = `<header class="hub-header">
        <button type="button" class="shell-btn" data-action="exit-map">${I_BACK}<span>نقشهٔ کل</span></button>
        <div class="hub-title-block">
          <h1 class="hub-title">جزیرهٔ ۸: آمار و نمودار و جشن پایان سال</h1>
          <p class="hub-subtitle">۵ ایستگاه برای چوب‌خط، نمودار تصویری و ستونی، روش نمادین و آزمون ۸ جزیره</p>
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
        onEnterStation(Number(b.dataset['enterStation']) as Island8StationId);
      }),
    );
  };

  container.replaceChildren(root);
  render();
  return () => root.remove();
}
