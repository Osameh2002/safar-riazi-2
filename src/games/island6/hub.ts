/**
 * Internal 5-Station Adventure Hub for Island 6 ("جمع و تفریق اعداد سه رقمی").
 */

import { toPersianDigits } from '../../core/persian.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND6_STATIONS, type Island6StationId } from './logic.js';

export interface Island6HubOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExitToMainMap: () => void;
  readonly onEnterStation: (stationId: Island6StationId) => void;
}

const I_BACK = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`;
const I_PLAY = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>`;
const I_ON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>`;
const I_OFF = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;

const star = (f: boolean): string =>
  `<svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true"><path d="M10 1.8l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8L10 1.8z" fill="${f ? '#f59e0b' : '#e2e8f0'}" stroke="${f ? '#d97706' : '#cbd5e1'}" stroke-width="1.2"/></svg>`;

const badgeSvg = (id: Island6StationId, c: string): string =>
  id === 1
    ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><rect x="10" y="20" width="16" height="24" rx="4" fill="${c}"/><path d="M36 22l-6 10 6 10M46 22l6 10-6 10" fill="none" stroke="#f59e0b" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    : id === 2
      ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><rect x="12" y="18" width="18" height="18" rx="4" fill="#f59e0b"/><path d="M34 27h16M44 21l6 6-6 6" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="34" y="38" width="6" height="12" rx="2" fill="${c}"/><rect x="44" y="38" width="6" height="12" rx="2" fill="${c}"/></svg>`
      : id === 3
        ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><path d="M32 16v32M16 32h32" stroke="${c}" stroke-width="6" stroke-linecap="round"/></svg>`
        : id === 4
          ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><path d="M16 32h32" stroke="${c}" stroke-width="6" stroke-linecap="round"/></svg>`
          : `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><rect x="14" y="16" width="36" height="13" rx="5" fill="#fef3c7" stroke="${c}" stroke-width="3"/><rect x="14" y="35" width="36" height="13" rx="5" fill="#dcfce7" stroke="#16a34a" stroke-width="3"/></svg>`;

export function renderIsland6Hub(options: Island6HubOptions): () => void {
  const { container, store, sfx, onExitToMainMap, onEnterStation } = options;
  const root = document.createElement('section');
  root.className = 'island-hub-view';
  root.setAttribute('aria-label', 'نقشه داخلی جزیره ۶: جمع و تفریق اعداد سه رقمی');

  const render = (): void => {
    const summary = store.getIslandStationSummary(6, ISLAND6_STATIONS.length);
    const muted = sfx.isMuted();
    const nextRec = ISLAND6_STATIONS.find((s) => store.getStationStars(6, s.id) === 0)?.id ?? 1;

    const cards = ISLAND6_STATIONS.map((st) => {
      const s = store.getStationStars(6, st.id);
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
      ? `<div class="hub-unlock-banner" role="status">هورا! هر ۵ ایستگاه جزیرهٔ ۶ را کامل کردی، «نشان جادوگر هزار» را گرفتی و قفل جزیرهٔ ۷ باز شد!</div>`
      : `<div class="hub-progress-strip"><span>پیشرفت جزیرهٔ ۶: <strong>${toPersianDigits(summary.completedCount)} از ۵ ایستگاه</strong></span><span class="hub-stars-pill">${star(true)} ${toPersianDigits(summary.totalStars)} از ${toPersianDigits(summary.maxStars)}</span></div>`;

    root.innerHTML = `<header class="hub-header">
        <button type="button" class="shell-btn" data-action="exit-map">${I_BACK}<span>نقشهٔ کل</span></button>
        <div class="hub-title-block">
          <h1 class="hub-title">جزیرهٔ ۶: جمع و تفریق اعداد سه رقمی</h1>
          <p class="hub-subtitle">۵ ایستگاه برای مقایسه، باز کردن ۱۰۰ و ۱۰، جمع و تفریق ستونی، تقریب و زیرمسئله</p>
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
        onEnterStation(Number(b.dataset['enterStation']) as Island6StationId);
      }),
    );
  };

  container.replaceChildren(root);
  render();
  return () => root.remove();
}
