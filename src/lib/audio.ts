'use client';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.14,
  delay = 0
) {
  const ctx = getCtx();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playTapSound(enabled = true) {
  if (!enabled) return;
  playTone(520, 0.055, 'triangle', 0.06);
}

export function playCorrectSound(enabled = true) {
  if (!enabled) return;
  playTone(523.25, 0.12, 'sine', 0.14, 0); // C5
  playTone(659.25, 0.12, 'sine', 0.14, 0.07); // E5
  playTone(783.99, 0.22, 'sine', 0.16, 0.14); // G5
}

export function playWrongSound(enabled = true) {
  if (!enabled) return;
  playTone(260, 0.14, 'triangle', 0.11, 0);
  playTone(200, 0.2, 'triangle', 0.11, 0.09);
}

export function playCelebrateSound(enabled = true) {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, i) => {
    playTone(n, 0.24, 'triangle', 0.14, i * 0.09);
  });
}
