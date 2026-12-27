/**
 * 100% procedural Web Audio API sound effects synthesizer.
 * Zero audio assets (0 bytes). Designed with gentle, musical tones for 7-8 year olds.
 */

export interface SoundEffects {
  isMuted(): boolean;
  setMuted(muted: boolean): void;
  toggleMute(): boolean;
  playClick(): void;
  playSuccess(): void;
  playGentleHint(): void;
  playCelebration(): void;
  playBeadMove(stepIndex?: number): void;
}

type AudioContextConstructor = new () => AudioContext;

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] as const;

function getAudioContextCtor(): AudioContextConstructor | null {
  if (typeof globalThis === 'undefined') {
    return null;
  }
  const win = globalThis as typeof globalThis & {
    webkitAudioContext?: AudioContextConstructor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

export function createSoundEffects(initialMuted = false): SoundEffects {
  let muted = initialMuted;
  let ctx: AudioContext | null = null;

  const ensureContext = (): AudioContext | null => {
    if (muted) {
      return null;
    }
    if (!ctx) {
      const Ctor = getAudioContextCtor();
      if (!Ctor) {
        return null;
      }
      try {
        ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Browser may require a direct user gesture; fail silently.
      });
    }
    return ctx;
  };

  const playTone = (
    audio: AudioContext,
    options: {
      freq: number;
      endFreq?: number;
      startOffset?: number;
      duration: number;
      gain: number;
      type: OscillatorType;
    },
  ): void => {
    const now = audio.currentTime + (options.startOffset ?? 0);
    const osc = audio.createOscillator();
    const amp = audio.createGain();

    osc.type = options.type;
    osc.frequency.setValueAtTime(options.freq, now);
    if (options.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(options.endFreq, now + options.duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(options.gain, now + Math.min(0.015, options.duration * 0.25));
    amp.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);

    osc.connect(amp);
    amp.connect(audio.destination);

    osc.start(now);
    osc.stop(now + options.duration + 0.02);
  };

  const playClick = (): void => {
    const audio = ensureContext();
    if (!audio) return;
    playTone(audio, {
      freq: 520,
      endFreq: 660,
      duration: 0.055,
      gain: 0.09,
      type: 'triangle',
    });
  };

  const playBeadMove = (stepIndex = 0): void => {
    const audio = ensureContext();
    if (!audio) return;
    const idx = Math.abs(Math.trunc(stepIndex)) % PENTATONIC_HZ.length;
    const freq = PENTATONIC_HZ[idx] ?? 523.25;
    playTone(audio, {
      freq,
      endFreq: freq * 1.03,
      duration: 0.085,
      gain: 0.1,
      type: 'triangle',
    });
  };

  const playSuccess = (): void => {
    const audio = ensureContext();
    if (!audio) return;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      playTone(audio, {
        freq,
        startOffset: i * 0.085,
        duration: 0.22,
        gain: 0.12,
        type: 'sine',
      });
      playTone(audio, {
        freq: freq * 2,
        startOffset: i * 0.085,
        duration: 0.12,
        gain: 0.035,
        type: 'triangle',
      });
    });
  };

  const playGentleHint = (): void => {
    const audio = ensureContext();
    if (!audio) return;
    // Soft, friendly wooden two-note nudge — never a harsh error buzzer.
    playTone(audio, {
      freq: 349.23,
      startOffset: 0,
      duration: 0.16,
      gain: 0.08,
      type: 'sine',
    });
    playTone(audio, {
      freq: 329.63,
      startOffset: 0.13,
      duration: 0.2,
      gain: 0.075,
      type: 'sine',
    });
  };

  const playCelebration = (): void => {
    const audio = ensureContext();
    if (!audio) return;
    const fanfare = [523.25, 659.25, 783.99, 880.0, 1046.5];
    fanfare.forEach((freq, i) => {
      playTone(audio, {
        freq,
        startOffset: i * 0.095,
        duration: i === fanfare.length - 1 ? 0.42 : 0.2,
        gain: 0.12,
        type: 'triangle',
      });
      playTone(audio, {
        freq: freq * 1.5,
        startOffset: i * 0.095,
        duration: 0.16,
        gain: 0.03,
        type: 'sine',
      });
    });
  };

  return {
    isMuted: () => muted,
    setMuted: (next: boolean) => {
      muted = next;
    },
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
    playClick,
    playSuccess,
    playGentleHint,
    playCelebration,
    playBeadMove,
  };
}
