/**
 * Internal 5-Station Adventure Hub for Island 4 ("عددهای سه رقمی و بازار سکه‌ها").
 */

import { toPersianDigits } from '../../core/persian.js';
import type { ProgressStore } from '../../core/progress.js';
import type { SoundEffects } from '../../audio/sfx.js';
import { ISLAND4_STATIONS, type Island4StationId } from './logic.js';

export interface Island4HubOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onExitToMainMap: () => void;
  readonly onEnterStation: (stationId: Island4StationId) => void;
}

const I_BACK = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`;
const I_PLAY = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>`;
const I_ON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>`;
const I_OFF = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;

const star = (f: boolean): string =>
  `<svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true"><path d="M10 1.8l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8L10 1.8z" fill="${f ? '#f59e0b' : '#e2e8f0'}" stroke="${f ? '#d97706' : '#cbd5e1'}" stroke-width="1.2"/></svg>`;

const badgeSvg = (id: Island4StationId, c: string): string =>
  id === 1
    ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><circle cx="24" cy="34" r="14" fill="#fbbf24" stroke="#b45309" stroke-width="3"/><circle cx="40" cy="28" r="12" fill="#e2e8f0" stroke="#64748b" stroke-width="3"/></svg>`
    : id === 2
      ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><rect x="12" y="44" width="40" height="8" rx="4" fill="#b45309"/><line x1="20" y1="14" x2="20" y2="44" stroke="#64748b" stroke-width="4"/><line x1="32" y1="14" x2="32" y2="44" stroke="#64748b" stroke-width="4"/><line x1="44" y1="14" x2="44" y2="44" stroke="#64748b" stroke-width="4"/><rect x="14" y="34" width="12" height="7" rx="3" fill="#d97706"/><rect x="38" y="34" width="12" height="7" rx="3" fill="#0ea5e9"/></svg>`
      : id === 3
        ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><line x1="10" y1="38" x2="54" y2="38" stroke="${c}" stroke-width="4" stroke-linecap="round"/><path d="M18 34 Q32 14 46 34" fill="none" stroke="#f59e0b" stroke-width="3.5"/></svg>`
        : id === 4
          ? `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><path d="M12 42 Q32 14 52 42" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><rect x="28" y="34" width="8" height="14" rx="3" fill="#17324d"/></svg>`
          : `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true"><rect width="64" height="64" rx="18" fill="${c}" opacity="0.16"/><circle cx="32" cy="32" r="19" fill="#fff" stroke="${c}" stroke-width="4"/><line x1="32" y1="32" x2="42" y2="24" stroke="#e11d48" stroke-width="4" stroke-linecap="round"/></svg>`;

export function renderIsland4Hub(options: Island4HubOptions): () => void {
  const { container, store, sfx, onExitToMainMap, onEnterStation } = options;
  const root = document.createElement('section');
  root.className = 'island-hub-view';
  root.setAttribute('aria-label', 'نقشه داخلی جزیره ۴: عددهای سه رقمی');

  const render = (): void => {
    const summary = store.getIslandStationSummary(4, ISLAND4_STATIONS.length);
    const muted = sfx.isMuted();
    const nextRec = ISLAND4_STATIONS.find((s) => store.getStationStars(4, s.id) === 0)?.id ?? 1;

    const cards = ISLAND4_STATIONS.map((st) => {
      const s = store.getStationStars(4, st.id);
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
      ? `<div class="hub-unlock-banner" role="status">هورا! هر ۵ ایستگاه جزیرهٔ ۴ را کامل کردی، «نشان گنج صدتایی» را گرفتی و قفل جزیرهٔ ۵ باز شد!</div>`
      : `<div class="hub-progress-strip"><span>پیشرفت جزیرهٔ ۴: <strong>${toPersianDigits(summary.completedCount)} از ۵ ایستگاه</strong></span><span class="hub-stars-pill">${star(true)} ${toPersianDigits(summary.totalStars)} از ${toPersianDigits(summary.maxStars)}</span></div>`;

    root.innerHTML = `<header class="hub-header">
        <button type="button" class="shell-btn" data-action="exit-map">${I_BACK}<span>نقشهٔ کل</span></button>
        <div class="hub-title-block">
          <h1 class="hub-title">جزیرهٔ ۴: عددهای سه رقمی و بازار سکه‌ها</h1>
          <p class="hub-subtitle">۵ ایستگاه برای سکه‌ها، چرتکه، تقریب، پل ۱۰۰ و ساعت گذشت زمان</p>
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
        onEnterStation(Number(b.dataset['enterStation']) as Island4StationId);
      }),
    );
  };

  container.replaceChildren(root);
  render();
  return () => root.remove();
}
