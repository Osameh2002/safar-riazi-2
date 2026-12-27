/**
 * Main 8-Island Interactive Map view for "سفر ریاضی دوم".
 * Child-friendly RTL DOM layout with inline SVG artwork and >= 48x48px touch targets.
 */

import { ISLANDS, type IslandIconKind, type IslandId, type IslandMeta } from '../core/islands.js';
import { toPersianDigits } from '../core/persian.js';
import type { ProgressStore } from '../core/progress.js';
import type { SoundEffects } from '../audio/sfx.js';
import { openParentReportModal } from './parent-report.js';

export interface IslandMapOptions {
  readonly container: HTMLElement;
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onEnterIsland: (islandId: IslandId) => void;
}

const ICON_LOCK = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
const ICON_PLAY = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>`;
const ICON_SOUND_ON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>`;
const ICON_SOUND_OFF = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;

function renderSmallStar(filled: boolean): string {
  return `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
    <path d="M10 1.8l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8L10 1.8z"
      fill="${filled ? '#f59e0b' : '#e2e8f0'}"
      stroke="${filled ? '#d97706' : '#cbd5e1'}" stroke-width="1.2"/>
  </svg>`;
}

function renderIslandIllustration(kind: IslandIconKind, color: string): string {
  switch (kind) {
    case 'abacus':
      return `<svg viewBox="0 0 140 96" width="132" height="90" aria-hidden="true">
        <ellipse cx="70" cy="80" rx="54" ry="12" fill="#86efac"/>
        <rect x="26" y="18" width="88" height="58" rx="12" fill="#fff" stroke="${color}" stroke-width="5"/>
        <line x1="34" y1="36" x2="106" y2="36" stroke="#94a3b8" stroke-width="3"/>
        <line x1="34" y1="56" x2="106" y2="56" stroke="#94a3b8" stroke-width="3"/>
        <circle cx="48" cy="36" r="8" fill="#ef4444"/><circle cx="66" cy="36" r="8" fill="#f97316"/>
        <circle cx="52" cy="56" r="8" fill="#0ea5e9"/><circle cx="70" cy="56" r="8" fill="#22c55e"/><circle cx="88" cy="56" r="8" fill="#8b5cf6"/>
      </svg>`;
    case 'blocks':
      return `<svg viewBox="0 0 140 96" width="132" height="90" aria-hidden="true">
        <ellipse cx="70" cy="80" rx="54" ry="12" fill="#bae6fd"/>
        <rect x="28" y="34" width="22" height="42" rx="6" fill="${color}"/>
        <rect x="55" y="24" width="22" height="52" rx="6" fill="#38bdf8"/>
        <rect x="86" y="54" width="16" height="22" rx="5" fill="#fbbf24"/>
        <rect x="106" y="54" width="16" height="22" rx="5" fill="#f97316"/>
      </svg>`;
    case 'shapes':
      return `<svg viewBox="0 0 140 96" width="132" height="90" aria-hidden="true">
        <ellipse cx="70" cy="80" rx="54" ry="12" fill="#a7f3d0"/>
        <polygon points="44,24 68,68 20,68" fill="${color}"/>
        <circle cx="84" cy="46" r="20" fill="#fbbf24"/>
        <rect x="94" y="42" width="26" height="26" rx="5" fill="#ec4899"/>
      </svg>`;
    case 'hundreds':
      return `<svg viewBox="0 0 140 96" width="132" height="90" aria-hidden="true">
        <ellipse cx="70" cy="80" rx="54" ry="12" fill="#fde68a"/>
        <rect x="36" y="20" width="54" height="54" rx="8" fill="${color}" stroke="#fff" stroke-width="3"/>
        <line x1="54" y1="22" x2="54" y2="72" stroke="#fff" stroke-width="2"/>
        <line x1="72" y1="22" x2="72" y2="72" stroke="#fff" stroke-width="2"/>
        <line x1="38" y1="38" x2="88" y2="38" stroke="#fff" stroke-width="2"/>
        <line x1="38" y1="56" x2="88" y2="56" stroke="#fff" stroke-width="2"/>
        <rect x="96" y="34" width="16" height="40" rx="5" fill="#0ea5e9"/>
      </svg>`;
    case 'ruler':
      return `<svg viewBox="0 0 140 96" width="132" height="90" aria-hidden="true">
        <ellipse cx="70" cy="80" rx="54" ry="12" fill="#fbcfe8"/>
        <circle cx="48" cy="46" r="24" fill="#fff" stroke="${color}" stroke-width="5"/>
        <line x1="48" y1="46" x2="48" y2="32" stroke="#1e293b" stroke-width="3.5" stroke-linecap="round"/>
        <line x1="48" y1="46" x2="60" y2="46" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>
        <rect x="82" y="24" width="26" height="50" rx="6" fill="#fbbf24" stroke="#b45309" stroke-width="2.5"/>
        <line x1="82" y1="36" x2="94" y2="36" stroke="#b45309" stroke-width="2.5"/>
        <line x1="82" y1="48" x2="98" y2="48" stroke="#b45309" stroke-width="2.5"/>
        <line x1="82" y1="60" x2="94" y2="60" stroke="#b45309" stroke-width="2.5"/>
      </svg>`;
    case 'spark':
      return `<svg viewBox="0 0 140 96" width="132" height="90" aria-hidden="true">
        <ellipse cx="70" cy="80" rx="54" ry="12" fill="#c7d2fe"/>
        <rect x="26" y="28" width="38" height="44" rx="8" fill="${color}"/>
        <rect x="76" y="28" width="38" height="44" rx="8" fill="#06b6d4"/>
        <path d="M70 18l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#fbbf24"/>
      </svg>`;
    case 'pie':
      return `<svg viewBox="0 0 140 96" width="132" height="90" aria-hidden="true">
        <ellipse cx="70" cy="80" rx="54" ry="12" fill="#fed7aa"/>
        <circle cx="70" cy="46" r="28" fill="#fef3c7" stroke="#b45309" stroke-width="3"/>
        <path d="M70 46 L70 18 A28 28 0 0 1 98 46 Z" fill="${color}"/>
        <path d="M70 46 L98 46 A28 28 0 0 1 70 74 Z" fill="#22c55e"/>
        <line x1="42" y1="46" x2="98" y2="46" stroke="#b45309" stroke-width="2"/>
        <line x1="70" y1="18" x2="70" y2="74" stroke="#b45309" stroke-width="2"/>
      </svg>`;
    case 'chart':
      return `<svg viewBox="0 0 140 96" width="132" height="90" aria-hidden="true">
        <ellipse cx="70" cy="80" rx="54" ry="12" fill="#e9d5ff"/>
        <rect x="30" y="48" width="18" height="28" rx="5" fill="#38bdf8"/>
        <rect x="58" y="30" width="18" height="46" rx="5" fill="${color}"/>
        <rect x="86" y="20" width="18" height="56" rx="5" fill="#f59e0b"/>
        <line x1="22" y1="76" x2="118" y2="76" stroke="#64748b" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
  }
}

export function renderIslandMap(options: IslandMapOptions): () => void {
  const { container, store, sfx, onEnterIsland } = options;

  let toastTimer: number | null = null;

  const root = document.createElement('div');
  root.className = 'island-map-view';

  const render = (): void => {
    const state = store.getState();
    const totalStars = store.getTotalStars();
    const maxStars = ISLANDS.length * 3;
    const muted = sfx.isMuted();

    const cardsHtml = ISLANDS.map((island: IslandMeta) => {
      const progress = state.islands[island.id];
      const playable = island.availability !== 'locked';
      const unlockedForNextPhase = !playable && progress.unlocked;
      const starsHtml = [1, 2, 3].map((idx) => renderSmallStar(idx <= progress.stars)).join('');
      const ctaText = playable
        ? island.availability === 'ready'
          ? 'ورود به جزیره'
          : 'ورود به جزیره (نمونه اولیه)'
        : unlockedForNextPhase
          ? 'قفل باز شد — به‌زودی'
          : 'قفل — به‌زودی';

      return `
        <article
          class="island-card ${playable ? 'is-playable' : 'is-locked'}"
          style="--island-color:${island.color}; --island-surface:${island.surface};"
          data-island-id="${island.id}"
        >
          <div class="island-card-head">
            <span class="island-chapter-pill">فصل ${toPersianDigits(island.chapter)}</span>
            <div class="island-stars" aria-label="${toPersianDigits(progress.stars)} ستاره از ۳">${starsHtml}</div>
          </div>

          <div class="island-art">${renderIslandIllustration(island.icon, island.color)}</div>

          <div>
            <h2 class="island-title">${island.title}</h2>
            <p class="island-subtitle">${island.subtitle}</p>
          </div>

          <button
            type="button"
            class="island-cta ${playable ? 'is-playable' : 'is-locked'}"
            data-enter-island="${island.id}"
            aria-label="${playable ? `ورود به جزیره ${island.title}` : `جزیره ${island.title} به‌زودی باز می‌شود`}"
          >
            ${playable ? ICON_PLAY : ICON_LOCK}
            <span>${ctaText}</span>
          </button>
        </article>
      `;
    }).join('');

    const hasAnyProgress = ISLANDS.some((isl) => state.islands[isl.id].stars > 0);
    const allComplete = ISLANDS.every((isl) => state.islands[isl.id].stars > 0);
    const hasMedal = state.stickers.includes('medal-year-complete');
    const nextOpenIsland = ISLANDS.find(
      (isl) => isl.availability !== 'locked' && state.islands[isl.id].stars === 0,
    );
    const bannerText = allComplete
      ? hasMedal
        ? 'تبریک بزرگ! قهرمان ریاضی دوم شدی و مدال طلایی پایان سال را گرفتی!'
        : 'هورا قهرمان! هر ۸ جزیره را فتح کردی — برای مدال طلایی به جشن پایان سال در جزیرهٔ ۸ سر بزن!'
      : nextOpenIsland
        ? hasAnyProgress
          ? `آفرین مسافر! جزیرهٔ بعدی تو آماده است: روی جزیرهٔ ${toPersianDigits(nextOpenIsland.chapter)} «${nextOpenIsland.title}» بزن.`
          : `سلام مسافر کوچک! برای شروع، روی جزیرهٔ ${toPersianDigits(nextOpenIsland.chapter)} «${nextOpenIsland.title}» بزن.`
        : hasAnyProgress
          ? 'آفرین قهرمان! همهٔ جزیره‌های باز را امتحان کردی — می‌توانی با تمرین‌های تازه دوباره بازی کنی!'
          : 'سلام مسافر کوچک! برای شروع، روی جزیرهٔ ۱ «عدد و رقم» بزن.';

    root.innerHTML = `
      <header class="map-hero">
        <div class="map-hero-top">
          <div class="brand-block">
            <div class="brand-emblem" aria-hidden="true">
              <svg viewBox="0 0 40 40" width="36" height="36">
                <circle cx="28" cy="11" r="5" fill="#fde047"/>
                <path d="M6 29c6-9 22-9 28 0v4H6z" fill="#4ade80"/>
                <circle cx="14" cy="18" r="3.5" fill="#fff"/>
                <circle cx="22" cy="15" r="3.5" fill="#fca5a5"/>
              </svg>
            </div>
            <div>
              <h1 class="brand-title">سفر ریاضی دوم</h1>
              <p class="brand-subtitle">هشت جزیرهٔ شاداب برای ماجراجویی در ریاضی پایه دوم</p>
            </div>
          </div>

          <div class="hero-controls">
            <div class="stat-pill" aria-label="تعداد ستاره‌ها">
              ${renderSmallStar(true)}
              <span>${toPersianDigits(totalStars)} از ${toPersianDigits(maxStars)}</span>
            </div>

            <button
              type="button"
              class="icon-btn"
              data-action="toggle-sound"
              aria-pressed="${String(!muted)}"
              aria-label="${muted ? 'روشن کردن صدا' : 'بی‌صدا کردن'}"
            >
              ${muted ? ICON_SOUND_OFF : ICON_SOUND_ON}
            </button>

            <button
              type="button"
              class="icon-btn parent-lock-btn"
              data-action="parent-report"
              aria-label="باز کردن گزارش والدین"
            >
              ${ICON_LOCK}
              <span>گزارش والدین</span>
            </button>
          </div>
        </div>
      </header>

      <section class="voyage-banner" aria-label="راهنمای نقشه">
        <p class="voyage-banner-text">${bannerText}</p>
        <span class="voyage-badge">برچسب‌ها: ${toPersianDigits(state.stickers.length)}</span>
      </section>

      <main class="islands-grid" aria-label="نقشه هشت جزیره ریاضی دوم">
        ${cardsHtml}
      </main>

      <footer class="map-footer">
        پروژه متن‌باز آموزشی «سفر ریاضی دوم» — آفلاین، بدون تبلیغ و ساخته‌شده برای یادگیری شاداب
      </footer>

      <div class="map-toast" hidden role="status" aria-live="polite"></div>
    `;

    const toastEl = root.querySelector<HTMLElement>('.map-toast');

    const showToast = (message: string): void => {
      if (!toastEl) return;
      toastEl.textContent = message;
      toastEl.hidden = false;
      if (toastTimer !== null) {
        window.clearTimeout(toastTimer);
      }
      toastTimer = window.setTimeout(() => {
        toastEl.hidden = true;
      }, 2800);
    };

    root.querySelector('[data-action="toggle-sound"]')?.addEventListener('click', () => {
      const nextMuted = sfx.toggleMute();
      store.setSoundEnabled(!nextMuted);
      if (!nextMuted) {
        sfx.playClick();
      }
      render();
    });

    root.querySelector('[data-action="parent-report"]')?.addEventListener('click', () => {
      sfx.playClick();
      openParentReportModal({
        store,
        sfx,
        onReset: () => render(),
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-enter-island]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rawId = Number(btn.dataset['enterIsland']);
        const island = ISLANDS[rawId - 1];
        if (!island) return;
        if (island.availability !== 'locked') {
          sfx.playClick();
          onEnterIsland(island.id);
        } else if (state.islands[island.id].unlocked) {
          sfx.playSuccess();
          showToast(
            `آفرین! قفل جزیرهٔ ${toPersianDigits(island.chapter)} «${island.title}» باز شده و در فاز بعدی آمادهٔ بازی می‌شود!`,
          );
        } else {
          sfx.playGentleHint();
          showToast(`جزیرهٔ ${toPersianDigits(island.chapter)} «${island.title}» به‌زودی باز می‌شود!`);
        }
      });
    });
  };

  container.replaceChildren(root);
  render();

  return () => {
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
    }
    root.remove();
  };
}
