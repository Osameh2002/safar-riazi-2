/**
 * Unified mobile-first mini-game shell.
 * Manages lifecycle, back navigation, progress bar, stress-free visual hint toggle,
 * sound control, and celebration overlay with >= 48x48px touch targets.
 */

import { toPersianDigits } from '../core/persian.js';
import type { SoundEffects } from '../audio/sfx.js';

export interface GameShellOptions {
  readonly container: HTMLElement;
  readonly title: string;
  readonly subtitle?: string;
  readonly accentColor: string;
  readonly totalSteps: number;
  readonly sfx: SoundEffects;
  readonly onExit: () => void;
  readonly onHintRequest?: () => string | void;
  readonly onSoundToggle?: (enabled: boolean) => void;
}

export interface CelebrationOptions {
  readonly stars: number;
  readonly title: string;
  readonly message: string;
  readonly stickerTitle?: string;
  readonly onReplay: () => void;
  readonly onExit: () => void;
}

export interface GameShellController {
  readonly stage: HTMLElement;
  setStep(currentStep: number, totalSteps?: number): void;
  showHint(text: string): void;
  hideHint(): void;
  showCelebration(options: CelebrationOptions): void;
  hideCelebration(): void;
  destroy(): void;
}

const ICON_BACK = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`;
const ICON_HINT = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.4 1 2.3h6c0-.9.3-1.7 1-2.3A7 7 0 0 0 12 2Z"/></svg>`;
const ICON_SOUND_ON = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6"/></svg>`;
const ICON_SOUND_OFF = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;

function renderStarSvg(filled: boolean): string {
  return `<svg viewBox="0 0 28 28" width="40" height="40" aria-hidden="true" class="celebration-star ${filled ? 'is-filled' : ''}">
    <path d="M14 2.5l3.4 6.9 7.6 1.1-5.5 5.4 1.3 7.6L14 19.9l-6.8 3.6 1.3-7.6L3 10.5l7.6-1.1L14 2.5z"
      fill="${filled ? '#ffb703' : '#e2e8f0'}"
      stroke="${filled ? '#d97706' : '#cbd5e1'}"
      stroke-width="1.6" stroke-linejoin="round"/>
  </svg>`;
}

export function mountGameShell(options: GameShellOptions): GameShellController {
  const { container, title, subtitle, accentColor, sfx, onExit, onHintRequest, onSoundToggle } =
    options;
  let totalSteps = Math.max(1, options.totalSteps);
  let currentStep = 1;

  const root = document.createElement('section');
  root.className = 'game-shell';
  root.style.setProperty('--shell-accent', accentColor);
  root.setAttribute('aria-label', title);

  root.innerHTML = `
    <header class="shell-header">
      <button type="button" class="shell-btn shell-btn-back" data-action="exit" aria-label="بازگشت به نقشه جزیره‌ها">
        ${ICON_BACK}
        <span class="shell-btn-label">نقشه</span>
      </button>

      <div class="shell-title-wrap">
        <h1 class="shell-title"></h1>
        <p class="shell-subtitle"></p>
      </div>

      <div class="shell-actions">
        <button type="button" class="shell-btn shell-btn-hint" data-action="hint" aria-label="نمایش راهنمای تصویری">
          ${ICON_HINT}
          <span class="shell-btn-label">راهنما</span>
        </button>
        <button type="button" class="shell-btn shell-btn-sound" data-action="sound" aria-label="قطع یا وصل صدا">
          <span class="sound-icon"></span>
        </button>
      </div>
    </header>

    <div class="shell-progress-bar" role="progressbar" aria-valuemin="1" aria-valuemax="${totalSteps}" aria-valuenow="1">
      <div class="shell-progress-track">
        <div class="shell-progress-fill"></div>
      </div>
      <span class="shell-progress-text"></span>
    </div>

    <div class="shell-hint-banner" hidden role="status" aria-live="polite">
      <div class="shell-hint-body">
        <span class="shell-hint-badge">راهنمای دوستانه</span>
        <p class="shell-hint-text"></p>
      </div>
      <button type="button" class="shell-hint-close" data-action="close-hint" aria-label="بستن راهنما">✕</button>
    </div>

    <main class="shell-stage"></main>

    <div class="shell-celebration" hidden role="dialog" aria-modal="true" aria-labelledby="celebration-heading">
      <div class="celebration-card">
        <div class="celebration-stars" aria-hidden="true"></div>
        <h2 id="celebration-heading" class="celebration-title"></h2>
        <p class="celebration-message"></p>
        <div class="celebration-sticker" hidden></div>
        <div class="celebration-actions">
          <button type="button" class="btn-primary celebration-replay" data-action="replay">دور جدید با تمرین‌های تازه</button>
          <button type="button" class="btn-secondary celebration-exit" data-action="celebration-exit">بازگشت به نقشه</button>
        </div>
      </div>
    </div>
  `;

  const titleEl = root.querySelector<HTMLElement>('.shell-title');
  const subtitleEl = root.querySelector<HTMLElement>('.shell-subtitle');
  const progressBar = root.querySelector<HTMLElement>('.shell-progress-bar');
  const progressFill = root.querySelector<HTMLElement>('.shell-progress-fill');
  const progressText = root.querySelector<HTMLElement>('.shell-progress-text');
  const hintBanner = root.querySelector<HTMLElement>('.shell-hint-banner');
  const hintTextEl = root.querySelector<HTMLElement>('.shell-hint-text');
  const stage = root.querySelector<HTMLElement>('.shell-stage');
  const soundBtn = root.querySelector<HTMLButtonElement>('[data-action="sound"]');
  const soundIcon = root.querySelector<HTMLElement>('.sound-icon');
  const backBtn = root.querySelector<HTMLButtonElement>('[data-action="exit"]');
  const hintBtn = root.querySelector<HTMLButtonElement>('[data-action="hint"]');
  const closeHintBtn = root.querySelector<HTMLButtonElement>('[data-action="close-hint"]');
  const celebrationEl = root.querySelector<HTMLElement>('.shell-celebration');
  const celebrationStarsEl = root.querySelector<HTMLElement>('.celebration-stars');
  const celebrationTitleEl = root.querySelector<HTMLElement>('.celebration-title');
  const celebrationMessageEl = root.querySelector<HTMLElement>('.celebration-message');
  const celebrationStickerEl = root.querySelector<HTMLElement>('.celebration-sticker');
  const replayBtn = root.querySelector<HTMLButtonElement>('[data-action="replay"]');
  const celebrationExitBtn = root.querySelector<HTMLButtonElement>(
    '[data-action="celebration-exit"]',
  );

  if (!stage) {
    throw new Error('Failed to initialize GameShell stage element.');
  }

  if (titleEl) titleEl.textContent = title;
  if (subtitleEl) {
    subtitleEl.textContent = subtitle ?? '';
    subtitleEl.hidden = !subtitle;
  }

  const syncSoundButton = (): void => {
    const muted = sfx.isMuted();
    if (soundIcon) {
      soundIcon.innerHTML = muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
    }
    if (soundBtn) {
      soundBtn.setAttribute('aria-pressed', String(!muted));
      soundBtn.setAttribute('title', muted ? 'روشن کردن صدا' : 'بی‌صدا کردن');
    }
  };

  const setStep = (step: number, nextTotal?: number): void => {
    if (nextTotal !== undefined && nextTotal >= 1) {
      totalSteps = Math.trunc(nextTotal);
    }
    currentStep = Math.max(1, Math.min(totalSteps, Math.trunc(step)));
    const pct = Math.round((currentStep / totalSteps) * 100);
    if (progressFill) {
      progressFill.style.width = `${pct}%`;
    }
    if (progressBar) {
      progressBar.setAttribute('aria-valuemax', String(totalSteps));
      progressBar.setAttribute('aria-valuenow', String(currentStep));
    }
    if (progressText) {
      progressText.textContent = `مرحله ${toPersianDigits(currentStep)} از ${toPersianDigits(totalSteps)}`;
    }
  };

  const showHint = (text: string): void => {
    if (!hintBanner || !hintTextEl) return;
    hintTextEl.textContent = text;
    hintBanner.hidden = false;
  };

  const hideHint = (): void => {
    if (hintBanner) {
      hintBanner.hidden = true;
    }
  };

  let celebrationHandlers: { onReplay: () => void; onExit: () => void } | null = null;

  const hideCelebration = (): void => {
    if (celebrationEl) {
      celebrationEl.hidden = true;
    }
    celebrationHandlers = null;
  };

  const showCelebration = (cel: CelebrationOptions): void => {
    if (!celebrationEl) return;
    const stars = Math.max(0, Math.min(3, Math.trunc(cel.stars)));
    if (celebrationStarsEl) {
      celebrationStarsEl.innerHTML = [1, 2, 3].map((idx) => renderStarSvg(idx <= stars)).join('');
    }
    if (celebrationTitleEl) {
      celebrationTitleEl.textContent = cel.title;
    }
    if (celebrationMessageEl) {
      celebrationMessageEl.textContent = cel.message;
    }
    if (celebrationStickerEl) {
      if (cel.stickerTitle) {
        celebrationStickerEl.textContent = `برچسب جدید: ${cel.stickerTitle}`;
        celebrationStickerEl.hidden = false;
      } else {
        celebrationStickerEl.hidden = true;
      }
    }
    celebrationHandlers = { onReplay: cel.onReplay, onExit: cel.onExit };
    celebrationEl.hidden = false;
    sfx.playCelebration();
  };

  const handleBack = (): void => {
    sfx.playClick();
    onExit();
  };

  const handleHint = (): void => {
    sfx.playGentleHint();
    if (onHintRequest) {
      const msg = onHintRequest();
      if (typeof msg === 'string' && msg.trim().length > 0) {
        showHint(msg);
      }
    }
  };

  const handleSound = (): void => {
    const muted = sfx.toggleMute();
    syncSoundButton();
    onSoundToggle?.(!muted);
    if (!muted) {
      sfx.playClick();
    }
  };

  const handleCloseHint = (): void => {
    sfx.playClick();
    hideHint();
  };

  const handleReplay = (): void => {
    sfx.playClick();
    const cb = celebrationHandlers?.onReplay;
    hideCelebration();
    cb?.();
  };

  const handleCelebrationExit = (): void => {
    sfx.playClick();
    const cb = celebrationHandlers?.onExit;
    hideCelebration();
    cb?.();
  };

  backBtn?.addEventListener('click', handleBack);
  hintBtn?.addEventListener('click', handleHint);
  soundBtn?.addEventListener('click', handleSound);
  closeHintBtn?.addEventListener('click', handleCloseHint);
  replayBtn?.addEventListener('click', handleReplay);
  celebrationExitBtn?.addEventListener('click', handleCelebrationExit);

  syncSoundButton();
  setStep(1, totalSteps);

  container.replaceChildren(root);

  const destroy = (): void => {
    backBtn?.removeEventListener('click', handleBack);
    hintBtn?.removeEventListener('click', handleHint);
    soundBtn?.removeEventListener('click', handleSound);
    closeHintBtn?.removeEventListener('click', handleCloseHint);
    replayBtn?.removeEventListener('click', handleReplay);
    celebrationExitBtn?.removeEventListener('click', handleCelebrationExit);
    root.remove();
  };

  return {
    stage,
    setStep,
    showHint,
    hideHint,
    showCelebration,
    hideCelebration,
    destroy,
  };
}
