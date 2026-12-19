'use client';

import { Lang } from './types';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

/** Light filtered-noise applause burst so cheering feels warm & lively offline */
function playApplauseShimmer(duration = 0.55, volume = 0.08) {
  const ctx = getCtx();
  if (!ctx) return;
  const sampleRate = ctx.sampleRate;
  const claps = 7;

  for (let i = 0; i < claps; i++) {
    const offset = i * (duration / claps) + Math.random() * 0.03;
    const bufLen = Math.floor(sampleRate * 0.06);
    const buffer = ctx.createBuffer(1, bufLen, sampleRate);
    const data = buffer.getChannelData(0);
    for (let j = 0; j < bufLen; j++) {
      data[j] = (Math.random() * 2 - 1) * Math.exp(-j / (bufLen * 0.25));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100 + Math.random() * 900;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.value = volume * (0.7 + Math.random() * 0.5);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(ctx.currentTime + offset);
  }
}

export const CHEER_PHRASES_AR = [
  'أحسنت يا بطل!',
  'ممتاز جداً!',
  'برافو عليك!',
  'رائع ومذهل!',
  'يا عبقري!',
  'إجابة خارقة!',
  'شاطر جداً!',
  'استمر يا بطل!',
];

export const CHEER_PHRASES_EN = [
  'Awesome job!',
  'Super smart!',
  'You nailed it!',
  'Brilliant!',
  'Way to go!',
  'Math hero!',
  'Fantastic!',
  'Keep it up!',
];

export function getFirstName(fullName?: string, lang?: Lang): string {
  const clean = (fullName || '').trim();
  if (!clean) return lang === 'ar' ? 'أحمد' : 'Ahmed';
  const first = clean.split(/\s+/)[0] || '';
  if (lang === 'en' && (/^[أإآا]حمد$/i.test(first) || /^ahmed$/i.test(first))) return 'Ahmed';
  if (lang === 'ar' && (/^ahmed$/i.test(first) || /^[أإآا]حمد$/i.test(first))) return 'أحمد';
  return first;
}

export function pickCheerPhrase(lang: Lang, childName?: string): string {
  const first = getFirstName(childName, lang);
  if (first) {
    const arNamed = [
      `أحسنت يا ${first}!`,
      `برافو عليك يا ${first}!`,
      `ممتاز جداً يا ${first}!`,
      `يا عبقري يا ${first}!`,
      `إجابة خارقة يا ${first}!`,
      `شاطر جداً يا ${first}!`,
      `رائع يا بطل ${first}!`,
      `فخور بك يا ${first}!`,
    ];
    const enNamed = [
      `Awesome, ${first}!`,
      `Super smart, ${first}!`,
      `You nailed it, ${first}!`,
      `Brilliant, ${first}!`,
      `Way to go, ${first}!`,
      `Math hero ${first}!`,
      `Fantastic, ${first}!`,
      `Keep it up, ${first}!`,
    ];
    const list = lang === 'ar' ? arNamed : enNamed;
    return list[Math.floor(Math.random() * list.length)];
  }
  const list = lang === 'ar' ? CHEER_PHRASES_AR : CHEER_PHRASES_EN;
  return list[Math.floor(Math.random() * list.length)];
}

function stripEmojis(text: string): string {
  return text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim();
}

/** Speaks a cheerful short phrase via browser Web Speech API when available */
export function speakCheer(phrase: string, lang: Lang, enabled = true) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const cleanText = stripEmojis(phrase);
  if (!cleanText) return;
  try {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) synth.cancel();
    if (synth.paused) synth.resume();
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = lang === 'ar' ? 'ar-EG' : 'en-US';
    utter.rate = 0.98;
    utter.pitch = 1.12;
    utter.volume = 1;
    const voices = synth.getVoices();
    const matching = voices.find((v) =>
      lang === 'ar' ? v.lang.toLowerCase().startsWith('ar') : v.lang.toLowerCase().startsWith('en')
    );
    if (matching) utter.voice = matching;
    if (matching || lang === 'en') {
      synth.speak(utter);
    }
  } catch {
    // Gracefully skip if device speech engine is busy or unavailable offline
  }
}

/** Clear slightly slower pronunciation for learning numbers & English words */
export function speakPronunciation(text: string, lang: 'en' | 'ar' = 'en') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'ar' ? 'ar-EG' : 'en-US';
    utter.rate = 0.88;
    utter.pitch = 1.05;
    utter.volume = 0.95;
    const voices = window.speechSynthesis.getVoices();
    const matching = voices.find((v) =>
      lang === 'ar' ? v.lang.toLowerCase().startsWith('ar') : v.lang.toLowerCase().startsWith('en')
    );
    if (matching) utter.voice = matching;
    if (matching || lang === 'en') {
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // Graceful no-op
  }
}

export function playTapSound(enabled = true) {
  if (!enabled) return;
  playTone(540, 0.05, 'triangle', 0.055);
}

/** Plays a random parent-recorded audio clip (Baba/Mama voice!) if available */
function playCustomClip(dataUrls: string[]): boolean {
  if (!dataUrls || dataUrls.length === 0 || typeof window === 'undefined') return false;
  try {
    const pick = dataUrls[Math.floor(Math.random() * dataUrls.length)];
    const audio = new Audio(pick);
    audio.volume = 1;
    audio.play().catch(() => {});
    return true;
  } catch {
    return false;
  }
}

/** Joyful ascending fanfare + gentle applause + custom parent voice (or synchronous Web Speech cheer!) */
export function playCorrectSound(
  enabled = true,
  streak = 1,
  lang?: Lang,
  phrase?: string,
  customVoiceUrls?: string[]
) {
  if (!enabled) return;

  // Prefer recorded Baba/Mama voice clip if present; otherwise speak cheer synchronously!
  const playedCustom = customVoiceUrls && customVoiceUrls.length > 0
    ? playCustomClip(customVoiceUrls)
    : false;

  if (!playedCustom && lang && phrase) {
    speakCheer(phrase, lang, enabled);
  }

  playTone(523.25, 0.12, 'sine', 0.08, 0); // C5
  playTone(659.25, 0.12, 'sine', 0.08, 0.06); // E5
  playTone(783.99, 0.15, 'sine', 0.09, 0.12); // G5
  playTone(1046.5, 0.24, 'triangle', 0.09, 0.18); // C6 sparkle!

  playApplauseShimmer(streak >= 3 ? 0.65 : 0.4, streak >= 3 ? 0.05 : 0.035);
}

export function playWrongSound(enabled = true) {
  if (!enabled) return;
  playTone(270, 0.13, 'triangle', 0.1, 0);
  playTone(215, 0.18, 'triangle', 0.1, 0.08);
}

export function playCelebrateSound(enabled = true, lang?: Lang, phrase?: string) {
  if (!enabled) return;
  if (lang && phrase) {
    speakCheer(phrase, lang, enabled);
  }
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  notes.forEach((n, i) => {
    playTone(n, 0.24, 'triangle', 0.1, i * 0.08);
  });
  playApplauseShimmer(0.9, 0.06);
}
