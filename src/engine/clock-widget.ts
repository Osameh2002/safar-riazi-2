/**
 * Shared reusable analog clock engine & interactive SVG widget.
 * Supports Level 1 (whole-hour), Level 2 (5-minute), Level 3 (quarter/half),
 * Level 4 (elapsed time), and Level 5 (minute-hand sweep sector).
 * Pure math helpers are 100% DOM-free and directly unit-testable in Node.
 */

import { toPersianDigits } from '../core/persian.js';
import type { SoundEffects } from '../audio/sfx.js';

export interface ClockTime {
  readonly hour: number; // 1..12
  readonly minute: number; // 0..59
}

export interface ClockAngles {
  readonly hourDeg: number;
  readonly minuteDeg: number;
}

export type ClockPrecision = 'whole-hour' | 'five-minute' | 'quarter-hour';

/**
 * Normalizes any integer hour into 1..12.
 */
export function normalizeHour12(hour: number): number {
  if (!Number.isFinite(hour)) {
    throw new RangeError('Hour must be a finite number.');
  }
  const mod = ((Math.trunc(hour) - 1) % 12 + 12) % 12;
  return mod + 1;
}

/**
 * Normalizes any integer minute into 0..59.
 */
export function normalizeMinute(minute: number): number {
  if (!Number.isFinite(minute)) {
    throw new RangeError('Minute must be a finite number.');
  }
  return ((Math.trunc(minute) % 60) + 60) % 60;
}

/**
 * Computes clockwise hand angles (0 deg = 12 o'clock, 90 deg = 3 o'clock).
 */
export function getClockAngles(hour: number, minute = 0): ClockAngles {
  const h = normalizeHour12(hour);
  const m = normalizeMinute(minute);
  const minuteDeg = m * 6;
  const hourDeg = ((h % 12) * 30 + m * 0.5) % 360;
  return { hourDeg, minuteDeg };
}

/**
 * Snaps a clockwise degree angle (0 deg = 12 o'clock) to the nearest whole hour 1..12.
 */
export function angleToNearestHour(deg: number): number {
  if (!Number.isFinite(deg)) {
    return 12;
  }
  const normalized = ((deg % 360) + 360) % 360;
  const step = Math.round(normalized / 30) % 12;
  return step === 0 ? 12 : step;
}

/**
 * Snaps a clockwise degree angle (0 deg = 12 o'clock) to the nearest 5-minute mark (0, 5, ..., 55).
 */
export function angleToNearestFiveMinute(deg: number): number {
  if (!Number.isFinite(deg)) {
    return 0;
  }
  const normalized = ((deg % 360) + 360) % 360;
  const step = Math.round(normalized / 30) % 12;
  return step * 5;
}

/**
 * Steps a clock time forward or backward by `deltaMinutes`, rolling the hour hand smoothly across 12.
 */
export function stepClockMinutes(time: ClockTime, deltaMinutes: number): ClockTime {
  const baseH = normalizeHour12(time.hour) % 12; // 0..11
  const baseM = normalizeMinute(time.minute);
  const total = (((baseH * 60 + baseM + Math.trunc(deltaMinutes)) % 720) + 720) % 720;
  const nextH = Math.floor(total / 60);
  return {
    hour: nextH === 0 ? 12 : nextH,
    minute: total % 60,
  };
}

/**
 * Computes the resulting 12-hour clock time after `elapsedMinutes` pass from `start`.
 */
export function addElapsedTime(start: ClockTime, elapsedMinutes: number): ClockTime {
  return stepClockMinutes(start, elapsedMinutes);
}

/**
 * Formats an elapsed-time duration in natural elementary Persian (e.g. «۱۰ دقیقه», «نیم ساعت»).
 */
export function formatElapsedDurationFa(minutes: number): string {
  const m = Math.abs(Math.trunc(minutes));
  if (m === 30) return 'نیم ساعت';
  if (m === 60) return 'یک ساعت';
  return `${toPersianDigits(m)} دقیقه`;
}

/**
 * Checks whether two clock times represent the exact same 12-hour dial position.
 */
export function isClockEqual(a: ClockTime, b: ClockTime): boolean {
  return (
    normalizeHour12(a.hour) === normalizeHour12(b.hour) &&
    normalizeMinute(a.minute) === normalizeMinute(b.minute)
  );
}

/**
 * Formats a digital clock readout with Persian digits, e.g. `۴:۱۵` or `۷:۲۰`.
 * Always wrap inside `<bdi dir="ltr" class="math-expr">` when placing in RTL prose.
 */
export function formatDigitalTimePersian(hour: number, minute = 0): string {
  const h = normalizeHour12(hour);
  const m = normalizeMinute(minute);
  const mm = m < 10 ? `0${m}` : String(m);
  return toPersianDigits(`${h}:${mm}`);
}

/**
 * Formats a clock time in natural Iranian elementary Persian.
 */
export function formatClockLabel(hour: number, minute = 0): string {
  const h = normalizeHour12(hour);
  const m = normalizeMinute(minute);
  if (m === 0) {
    return `ساعت ${toPersianDigits(h)}`;
  }
  if (m === 30) {
    return `ساعت ${toPersianDigits(h)} و نیم`;
  }
  return `ساعت ${toPersianDigits(h)} و ${toPersianDigits(m)} دقیقه`;
}

/**
 * Formats Level-3 quarter/half/quarter-to Persian colloquial clock expressions:
 * - :00 -> «ساعت ۴»
 * - :15 -> «ساعت ۴ و ربع»
 * - :30 -> «ساعت ۴ و نیم»
 * - :45 -> «یک ربع مانده به ۵»
 */
export function formatClockQuarterPhrase(hour: number, minute = 0): string {
  const h = normalizeHour12(hour);
  const m = normalizeMinute(minute);
  if (m === 0) return `ساعت ${toPersianDigits(h)}`;
  if (m === 15) return `ساعت ${toPersianDigits(h)} و ربع`;
  if (m === 30) return `ساعت ${toPersianDigits(h)} و نیم`;
  if (m === 45) return `یک ربع مانده به ${toPersianDigits(normalizeHour12(h + 1))}`;
  return formatClockLabel(h, m);
}

/**
 * Computes clockwise forward minutes swept by the minute hand from `fromMinute` to `toMinute`.
 */
export function minuteSweepForward(fromMinute: number, toMinute: number): number {
  if (!Number.isFinite(fromMinute) || !Number.isFinite(toMinute)) {
    throw new RangeError('Minutes must be finite numbers.');
  }
  return (((Math.trunc(toMinute) - Math.trunc(fromMinute)) % 60) + 60) % 60;
}

export interface ClockSweepSector {
  readonly fromMinute: number;
  readonly toMinute: number;
  readonly color?: string;
}

export interface ClockWidgetOptions {
  readonly container: HTMLElement;
  readonly mode: 'read' | 'set';
  readonly precision?: ClockPrecision;
  readonly showMinuteBadges?: boolean;
  readonly initialHour?: number;
  readonly initialMinute?: number;
  readonly referenceTime?: ClockTime;
  readonly sweepSector?: ClockSweepSector;
  readonly sfx?: SoundEffects;
  readonly onChange?: (time: ClockTime) => void;
}

export interface ClockWidgetController {
  getTime(): ClockTime;
  setTime(hour: number, minute?: number): void;
  highlightTarget(hour: number | null, minute?: number | null): void;
  setMinuteBadgesVisible(visible: boolean): void;
  destroy(): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function buildSweepSectorMarkup(sweep?: ClockSweepSector): string {
  if (!sweep) return '';
  const fromM = normalizeMinute(sweep.fromMinute);
  const diffMin = minuteSweepForward(fromM, sweep.toMinute);
  if (diffMin <= 0) return '';
  const r = 54;
  const startDeg = fromM * 6;
  const startRad = ((startDeg - 90) * Math.PI) / 180;
  const endRad = ((startDeg + diffMin * 6 - 90) * Math.PI) / 180;
  const x1 = (120 + r * Math.cos(startRad)).toFixed(1);
  const y1 = (120 + r * Math.sin(startRad)).toFixed(1);
  const x2 = (120 + r * Math.cos(endRad)).toFixed(1);
  const y2 = (120 + r * Math.sin(endRad)).toFixed(1);
  const largeArc = diffMin > 30 ? 1 : 0;
  const fill = sweep.color ?? 'rgba(124, 58, 237, 0.24)';
  const rightAngleMark =
    diffMin === 15
      ? `<g transform="rotate(${startDeg} 120 120)"><polyline points="120,103 137,103 137,120" fill="none" stroke="#7c3aed" stroke-width="2.4" stroke-linejoin="round"/></g>`
      : '';
  return `<g class="clock-sweep-sector" aria-hidden="true">
    <path d="M120,120 L${x1},${y1} A${r},${r} 0 ${largeArc},1 ${x2},${y2} Z" fill="${fill}" stroke="#7c3aed" stroke-width="2"/>
    <line x1="120" y1="120" x2="${x1}" y2="${y1}" stroke="#7c3aed" stroke-width="2.6" stroke-dasharray="5 3" stroke-linecap="round"/>
    ${rightAngleMark}
  </g>`;
}

function buildDialMarkup(
  showMinuteBadges: boolean,
  refTime?: ClockTime,
  sweepSector?: ClockSweepSector,
): string {
  const ticks: string[] = [];
  for (let i = 0; i < 60; i++) {
    const isHour = i % 5 === 0;
    const rad = ((i * 6 - 90) * Math.PI) / 180;
    const rOuter = 98;
    const rInner = isHour ? 87 : 93;
    const x1 = (120 + rInner * Math.cos(rad)).toFixed(1);
    const y1 = (120 + rInner * Math.sin(rad)).toFixed(1);
    const x2 = (120 + rOuter * Math.cos(rad)).toFixed(1);
    const y2 = (120 + rOuter * Math.sin(rad)).toFixed(1);
    ticks.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${isHour ? '#1e293b' : '#94a3b8'}" stroke-width="${isHour ? 2.8 : 1.3}" stroke-linecap="round"/>`,
    );
  }

  const numbers: string[] = [];
  const minLabels: string[] = [];
  for (let h = 1; h <= 12; h++) {
    const rad = ((h * 30 - 90) * Math.PI) / 180;
    const cx = (120 + 70 * Math.cos(rad)).toFixed(1);
    const cy = (120 + 70 * Math.sin(rad)).toFixed(1);
    const mx = (120 + 108 * Math.cos(rad)).toFixed(1);
    const my = (120 + 108 * Math.sin(rad)).toFixed(1);
    const minVal = (h % 12) * 5;

    numbers.push(
      `<g class="clock-num-hit" data-clock-hour="${h}" data-clock-min="${minVal}" role="button" tabindex="0" aria-label="نشانگر ${toPersianDigits(h)}">
        <circle class="clock-num-ring" cx="${cx}" cy="${cy}" r="15" fill="transparent"/>
        <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" class="clock-num-text">${toPersianDigits(h)}</text>
      </g>`,
    );

    minLabels.push(
      `<g class="clock-min-badge ${showMinuteBadges ? '' : 'is-hidden'}" data-min-badge="${minVal}">
        <circle class="clock-min-ring" cx="${mx}" cy="${my}" r="11" fill="#e0f2fe"/>
        <text x="${mx}" y="${my}" text-anchor="middle" dominant-baseline="central" class="clock-min-text">${toPersianDigits(minVal === 0 ? '۰۰' : minVal)}</text>
      </g>`,
    );
  }

  let refHands = '';
  if (refTime) {
    const ra = getClockAngles(refTime.hour, refTime.minute);
    refHands = `<g opacity="0.32" aria-hidden="true">
      <g transform="rotate(${ra.minuteDeg} 120 120)"><line x1="120" y1="124" x2="120" y2="65" stroke="#64748b" stroke-width="4" stroke-dasharray="4 3" stroke-linecap="round"/></g>
      <g transform="rotate(${ra.hourDeg} 120 120)"><line x1="120" y1="124" x2="120" y2="82" stroke="#64748b" stroke-width="6.5" stroke-dasharray="4 3" stroke-linecap="round"/></g>
    </g>`;
  }

  return `
    <svg viewBox="0 0 240 240" class="clock-svg" role="img" aria-label="ساعت عقربه‌ای تعاملی">
      <circle cx="120" cy="120" r="114" fill="#e0f2fe" stroke="#0284c7" stroke-width="5"/>
      <circle cx="120" cy="120" r="100" fill="#ffffff"/>
      ${buildSweepSectorMarkup(sweepSector)}
      ${ticks.join('')}
      ${numbers.join('')}
      ${minLabels.join('')}
      ${refHands}
      <g class="clock-minute-hand" transform="rotate(0 120 120)">
        <line x1="120" y1="124" x2="120" y2="65" stroke="#0284c7" stroke-width="5" stroke-linecap="round"/>
      </g>
      <g class="clock-hour-hand" transform="rotate(0 120 120)">
        <line x1="120" y1="124" x2="120" y2="82" stroke="#e53935" stroke-width="8" stroke-linecap="round"/>
      </g>
      <circle cx="120" cy="120" r="8" fill="#17324d" stroke="#ffffff" stroke-width="2.5"/>
    </svg>
  `;
}

/**
 * Mounts an accessible, touch-friendly SVG analog clock widget.
 */
export function mountClockWidget(options: ClockWidgetOptions): ClockWidgetController {
  const { container, mode, sfx, onChange } = options;
  const precision: ClockPrecision = options.precision ?? 'whole-hour';
  const hasMinutes = precision === 'five-minute' || precision === 'quarter-hour';
  const minuteStep = precision === 'quarter-hour' ? 15 : 5;
  let currentHour = normalizeHour12(options.initialHour ?? 12);
  let currentMinute = hasMinutes ? normalizeMinute(options.initialMinute ?? 0) : 0;
  let activeHand: 'hour' | 'minute' = hasMinutes ? 'minute' : 'hour';
  let dragging = false;

  const wrap = document.createElement('div');
  wrap.className = `clock-widget ${mode === 'set' ? 'is-interactive' : 'is-readonly'}`;

  const handToggleHtml =
    mode === 'set' && hasMinutes
      ? `<div class="clock-hand-tabs" role="group" aria-label="انتخاب عقربه برای کشیدن">
          <button type="button" class="clock-hand-tab" data-hand-tab="hour">عقربهٔ ساعت (قرمز)</button>
          <button type="button" class="clock-hand-tab is-active" data-hand-tab="minute">عقربهٔ دقیقه (آبی)</button>
        </div>`
      : '';

  const controlsHtml =
    mode === 'set'
      ? `<div class="clock-controls">
          <button type="button" class="clock-step-btn" data-clock-h="-1" aria-label="یک ساعت قبل">−۱ ساعت</button>
          <span class="clock-readout" aria-live="polite"></span>
          <button type="button" class="clock-step-btn" data-clock-h="1" aria-label="یک ساعت بعد">+۱ ساعت</button>
        </div>
        ${
          hasMinutes
            ? `<div class="clock-controls">
                <button type="button" class="clock-step-btn is-minute" data-clock-m="-${minuteStep}" aria-label="${toPersianDigits(minuteStep)} دقیقه قبل">−${toPersianDigits(minuteStep)} دقیقه</button>
                <span class="clock-digital-pill"><bdi dir="ltr" class="math-expr"></bdi></span>
                <button type="button" class="clock-step-btn is-minute" data-clock-m="${minuteStep}" aria-label="${toPersianDigits(minuteStep)} دقیقه بعد">+${toPersianDigits(minuteStep)} دقیقه</button>
              </div>`
            : ''
        }`
      : '';

  wrap.innerHTML = `
    <div class="clock-dial-frame">${buildDialMarkup(options.showMinuteBadges === true, options.referenceTime, options.sweepSector)}</div>
    <div class="clock-legend">
      <span class="clock-legend-item"><i class="dot-hour"></i>عقربهٔ کوچک (ساعت)</span>
      <span class="clock-legend-item"><i class="dot-minute"></i>عقربهٔ بزرگ (دقیقه)</span>
    </div>
    ${handToggleHtml}
    ${controlsHtml}
  `;

  const svg = wrap.querySelector<SVGSVGElement>('.clock-svg');
  const hourHand = wrap.querySelector<SVGGElement>('.clock-hour-hand');
  const minuteHand = wrap.querySelector<SVGGElement>('.clock-minute-hand');
  const readout = wrap.querySelector<HTMLElement>('.clock-readout');
  const digitalPill = wrap.querySelector<HTMLElement>('.clock-digital-pill .math-expr');

  const syncVisuals = (): void => {
    const { hourDeg, minuteDeg } = getClockAngles(currentHour, currentMinute);
    hourHand?.setAttribute('transform', `rotate(${hourDeg} 120 120)`);
    minuteHand?.setAttribute('transform', `rotate(${minuteDeg} 120 120)`);
    if (readout) {
      readout.textContent =
        precision === 'quarter-hour'
          ? formatClockQuarterPhrase(currentHour, currentMinute)
          : formatClockLabel(currentHour, currentMinute);
    }
    if (digitalPill) {
      digitalPill.textContent = formatDigitalTimePersian(currentHour, currentMinute);
    }
    svg?.setAttribute('aria-label', `ساعت عقربه‌ای — ${formatClockLabel(currentHour, currentMinute)}`);
  };

  const applyTime = (nextH: number, nextM: number, playSound = true): void => {
    const h = normalizeHour12(nextH);
    const m = hasMinutes ? normalizeMinute(nextM) : 0;
    if (h === currentHour && m === currentMinute) return;
    currentHour = h;
    currentMinute = m;
    syncVisuals();
    if (playSound) {
      sfx?.playBeadMove(activeHand === 'minute' ? Math.floor(m / 5) : h);
    }
    onChange?.({ hour: currentHour, minute: currentMinute });
  };

  const pointerToDeg = (clientX: number, clientY: number): number => {
    if (!svg) return 0;
    const rect = svg.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    return (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  };

  const applyPointer = (clientX: number, clientY: number): void => {
    const deg = pointerToDeg(clientX, clientY);
    if (hasMinutes && activeHand === 'minute') {
      const snapped =
        precision === 'quarter-hour'
          ? (Math.round((((deg % 360) + 360) % 360) / 90) % 4) * 15
          : angleToNearestFiveMinute(deg);
      applyTime(currentHour, snapped, true);
    } else {
      applyTime(angleToNearestHour(deg), currentMinute, true);
    }
  };

  const handlePointerDown = (event: PointerEvent): void => {
    if (mode !== 'set' || !svg) return;
    dragging = true;
    try {
      svg.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable.
    }
    applyPointer(event.clientX, event.clientY);
  };

  const handlePointerMove = (event: PointerEvent): void => {
    if (!dragging || mode !== 'set') return;
    applyPointer(event.clientX, event.clientY);
  };

  const handlePointerUp = (event: PointerEvent): void => {
    if (!dragging) return;
    dragging = false;
    try {
      svg?.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore.
    }
  };

  if (mode === 'set' && svg) {
    svg.addEventListener('pointerdown', handlePointerDown);
    svg.addEventListener('pointermove', handlePointerMove);
    svg.addEventListener('pointerup', handlePointerUp);
    svg.addEventListener('pointercancel', handlePointerUp);

    wrap.querySelectorAll<HTMLButtonElement>('[data-hand-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeHand = btn.dataset['handTab'] === 'hour' ? 'hour' : 'minute';
        wrap.querySelectorAll<HTMLButtonElement>('[data-hand-tab]').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
        sfx?.playClick();
      });
    });

    wrap.querySelectorAll<SVGGElement>('[data-clock-hour]').forEach((el) => {
      el.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const h = Number(el.getAttribute('data-clock-hour'));
          const m = Number(el.getAttribute('data-clock-min'));
          if (hasMinutes && activeHand === 'minute') {
            applyTime(currentHour, m, true);
          } else if (Number.isInteger(h)) {
            applyTime(h, currentMinute, true);
          }
        }
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-clock-h]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset['clockH']);
        applyTime(currentHour + delta, currentMinute, true);
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-clock-m]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset['clockM']);
        const stepped = stepClockMinutes({ hour: currentHour, minute: currentMinute }, delta);
        applyTime(stepped.hour, stepped.minute, true);
      });
    });
  }

  const highlightTarget = (targetHour: number | null, targetMinute: number | null = null): void => {
    wrap.querySelectorAll<SVGGElement>('[data-clock-hour]').forEach((el) => {
      const h = Number(el.getAttribute('data-clock-hour'));
      el.classList.toggle(
        'is-hint-target',
        targetHour !== null && h === normalizeHour12(targetHour),
      );
    });
    wrap.querySelectorAll<SVGGElement>('[data-min-badge]').forEach((el) => {
      const m = Number(el.getAttribute('data-min-badge'));
      const isMatch = targetMinute !== null && m === normalizeMinute(targetMinute);
      el.classList.toggle('is-min-hint', isMatch);
      if (targetMinute !== null) {
        el.classList.remove('is-hidden');
      }
    });
  };

  const setMinuteBadgesVisible = (visible: boolean): void => {
    wrap.querySelectorAll<SVGGElement>('[data-min-badge]').forEach((el) => {
      el.classList.toggle('is-hidden', !visible);
    });
  };

  if (svg && !svg.getAttribute('xmlns')) {
    svg.setAttribute('xmlns', SVG_NS);
  }

  syncVisuals();
  container.replaceChildren(wrap);

  return {
    getTime: () => ({ hour: currentHour, minute: currentMinute }),
    setTime: (hour: number, minute = 0) => {
      currentHour = normalizeHour12(hour);
      currentMinute = hasMinutes ? normalizeMinute(minute) : 0;
      syncVisuals();
    },
    highlightTarget,
    setMinuteBadgesVisible,
    destroy: () => {
      if (mode === 'set' && svg) {
        svg.removeEventListener('pointerdown', handlePointerDown);
        svg.removeEventListener('pointermove', handlePointerMove);
        svg.removeEventListener('pointerup', handlePointerUp);
        svg.removeEventListener('pointercancel', handlePointerUp);
      }
      wrap.remove();
    },
  };
}
