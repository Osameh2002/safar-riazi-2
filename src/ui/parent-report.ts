/**
 * Parent-gated progress & weakness report modal.
 * Uses a parent-only multiplication gate so 7-8 year olds stay in play mode.
 */

import { ISLANDS } from '../core/islands.js';
import {
  renderMathExprHtml,
  toPersianDigits,
  toWesternDigits,
} from '../core/persian.js';
import type { ProgressStore } from '../core/progress.js';
import type { SoundEffects } from '../audio/sfx.js';

export interface ParentReportOptions {
  readonly store: ProgressStore;
  readonly sfx: SoundEffects;
  readonly onReset?: () => void;
}

export function openParentReportModal(options: ParentReportOptions): void {
  const { store, sfx, onReset } = options;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'parent-modal-title');

  const expectedAnswer = 56; // 7 × 8 = 56 (above 2nd-grade curriculum)

  const renderGate = (): void => {
    backdrop.innerHTML = `
      <div class="modal-card">
        <h2 id="parent-modal-title" class="modal-title">گزارش والدین (قفل ایمن)</h2>
        <p class="modal-desc">
          برای ورود به گزارش پیشرفت کودک، پاسخ این ضرب را وارد کنید:
          ${renderMathExprHtml('7 * 8 = □')}
        </p>
        <form class="parent-gate-form">
          <input
            id="parent-gate-answer"
            name="parentGateAnswer"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            class="parent-gate-input"
            aria-label="پاسخ قفل والدین"
            placeholder="پاسخ..."
          />
          <p class="parent-gate-error" role="status" aria-live="polite"></p>
          <div class="modal-actions">
            <button type="submit" class="btn-primary">ورود به گزارش</button>
            <button type="button" class="btn-secondary" data-action="close">بستن</button>
          </div>
        </form>
      </div>
    `;

    const form = backdrop.querySelector<HTMLFormElement>('.parent-gate-form');
    const input = backdrop.querySelector<HTMLInputElement>('.parent-gate-input');
    const errEl = backdrop.querySelector<HTMLElement>('.parent-gate-error');
    const closeBtn = backdrop.querySelector<HTMLButtonElement>('[data-action="close"]');

    closeBtn?.addEventListener('click', () => {
      sfx.playClick();
      backdrop.remove();
    });

    form?.addEventListener('submit', (event) => {
      event.preventDefault();
      const normalized = toWesternDigits(input?.value.trim() ?? '');
      if (Number(normalized) === expectedAnswer) {
        sfx.playSuccess();
        renderReport();
      } else {
        sfx.playGentleHint();
        if (errEl) {
          errEl.textContent = 'پاسخ نادرست است؛ لطفاً دوباره امتحان کنید.';
        }
        input?.focus();
      }
    });

    setTimeout(() => input?.focus(), 20);
  };

  const renderReport = (): void => {
    const state = store.getState();
    const totalStars = store.getTotalStars();
    const maxStars = ISLANDS.length * 3;
    const weakSkills = store.getWeakSkills(5);

    const weakHtml =
      weakSkills.length === 0
        ? `<div class="report-row"><span>هنوز تمرینی ثبت نشده است. با شروع جزیرهٔ ۱، آمار مهارت‌ها اینجا نمایش داده می‌شود.</span></div>`
        : weakSkills
            .map((skill) => {
              const pct = Math.round(skill.accuracy * 100);
              return `<div class="report-row">
                <span>${skill.label}</span>
                <strong>${toPersianDigits(pct)}٪ دقت (${toPersianDigits(skill.correct)} از ${toPersianDigits(skill.attempts)})</strong>
              </div>`;
            })
            .join('');

    backdrop.innerHTML = `
      <div class="modal-card">
        <h2 id="parent-modal-title" class="modal-title">گزارش پیشرفت کودک</h2>
        <p class="modal-desc">
          مجموع ستاره‌ها: <strong>${toPersianDigits(totalStars)}</strong> از ${toPersianDigits(maxStars)}
          &nbsp;|&nbsp;
          برچسب‌ها: <strong>${toPersianDigits(state.stickers.length)}</strong>
        </p>

        <div class="parent-report-list">
          <div class="report-row">
            <strong>مهارت‌های نیازمند تمرین بیشتر</strong>
            <span>آمار ثبت‌شده</span>
          </div>
          ${weakHtml}
        </div>

        <div class="modal-actions">
          <button type="button" class="btn-secondary" data-action="reset">شروع دوباره پیشرفت</button>
          <button type="button" class="btn-primary" data-action="close">بستن گزارش</button>
        </div>
      </div>
    `;

    backdrop.querySelector('[data-action="close"]')?.addEventListener('click', () => {
      sfx.playClick();
      backdrop.remove();
    });

    backdrop.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
      sfx.playClick();
      store.reset();
      onReset?.();
      renderReport();
    });
  };

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      sfx.playClick();
      backdrop.remove();
    }
  });

  document.body.appendChild(backdrop);
  renderGate();
}
