import type { SoundId } from '../types/game';

interface Note {
  freq: number;
  start: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
}

const SOUNDS: Record<SoundId, Note[]> = {
  coin: [
    { freq: 988, start: 0, duration: 0.08, type: 'square', gain: 0.05 },
    { freq: 1319, start: 0.07, duration: 0.22, type: 'square', gain: 0.05 },
  ],
  purchase: [
    { freq: 523, start: 0, duration: 0.12, type: 'triangle' },
    { freq: 659, start: 0.1, duration: 0.12, type: 'triangle' },
    { freq: 784, start: 0.2, duration: 0.25, type: 'triangle' },
  ],
  auction: [
    { freq: 660, start: 0, duration: 0.1, type: 'sine' },
    { freq: 880, start: 0.12, duration: 0.18, type: 'sine' },
  ],
  levelUp: [
    { freq: 523, start: 0, duration: 0.12, type: 'triangle' },
    { freq: 659, start: 0.12, duration: 0.12, type: 'triangle' },
    { freq: 784, start: 0.24, duration: 0.12, type: 'triangle' },
    { freq: 1047, start: 0.36, duration: 0.35, type: 'triangle' },
  ],
  error: [
    { freq: 220, start: 0, duration: 0.12, type: 'sawtooth', gain: 0.04 },
    { freq: 165, start: 0.1, duration: 0.18, type: 'sawtooth', gain: 0.04 },
  ],
  click: [{ freq: 1200, start: 0, duration: 0.03, type: 'sine', gain: 0.04 }],
  notify: [
    { freq: 784, start: 0, duration: 0.1, type: 'sine' },
    { freq: 1175, start: 0.1, duration: 0.2, type: 'sine' },
  ],
};

let context: AudioContext | null = null;
let enabled = true;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!context) context = new AudioCtor();
  if (context.state === 'suspended') void context.resume();
  return context;
}

export function setSoundEnabled(value: boolean) {
  enabled = value;
}

export function playSound(id: SoundId) {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const note of SOUNDS[id]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const peak = note.gain ?? 0.07;
    osc.type = note.type ?? 'sine';
    osc.frequency.setValueAtTime(note.freq, now + note.start);
    gain.gain.setValueAtTime(0.0001, now + note.start);
    gain.gain.exponentialRampToValueAtTime(peak, now + note.start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + note.start);
    osc.stop(now + note.start + note.duration + 0.02);
  }
}
