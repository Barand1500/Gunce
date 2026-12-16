"use client";

import { DEFAULT_PREFS, useAccount } from "@/features/account/store";

/*
 * Harcamalar'ın küçük sesleri (fiş yazıcısı, yırtma, mühür) — WebAudio ile anlık sentezlenir, dosya yok.
 * YALNIZCA kişinin Hesabım › "Bildirim sesleri" tercihi açıksa çalar. AudioContext ilk etkileşimde açılır.
 */

let ctx: AudioContext | null = null;
let me = "";

/** Görünüm açılınca kişiyi bildirir ve tercihleri tarayıcı belleğinden okur */
export function initSound(userId: string) {
  me = userId;
  if (!useAccount.persist.hasHydrated()) void useAccount.persist.rehydrate();
}

const enabled = () => (useAccount.getState().prefs[me] ?? DEFAULT_PREFS).sound;

function audio() {
  if (typeof window === "undefined" || !enabled()) return null;
  if (!ctx) {
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function noise(a: AudioContext, seconds: number) {
  const len = Math.max(1, Math.floor(a.sampleRate * seconds));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  return src;
}

/** Termal yazıcı: adım motorunun vızıltısı + kâğıdın hışırtısı */
export function playPrint(seconds = 1.4) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const motor = a.createOscillator();
  motor.type = "sawtooth";
  motor.frequency.setValueAtTime(110, t);
  // Adım adım ilerleyen motor: kare dalgayla titreyen ses
  const lfo = a.createOscillator();
  lfo.type = "square";
  lfo.frequency.value = 24;
  const lfoGain = a.createGain();
  lfoGain.gain.value = 0.025;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.05);
  g.gain.setValueAtTime(0.05, t + seconds - 0.1);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  lfo.connect(lfoGain).connect(g.gain);
  const lp = a.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900;
  motor.connect(lp).connect(g).connect(a.destination);
  const hiss = noise(a, seconds);
  const bp = a.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 3200;
  bp.Q.value = 0.7;
  const hg = a.createGain();
  hg.gain.setValueAtTime(0.0001, t);
  hg.gain.exponentialRampToValueAtTime(0.03, t + 0.08);
  hg.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  hiss.connect(bp).connect(hg).connect(a.destination);
  for (const n of [motor, lfo, hiss]) {
    n.start(t);
    n.stop(t + seconds + 0.05);
  }
}

/** Kâğıt yırtılması: yükselen, kırık kırık hışırtı */
export function playTear() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const src = noise(a, 0.32);
  const hp = a.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.setValueAtTime(1200, t);
  hp.frequency.exponentialRampToValueAtTime(4200, t + 0.3);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  for (let i = 0; i < 7; i++) g.gain.setValueAtTime(0.12 + Math.random() * 0.12, t + i * 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  src.connect(hp).connect(g).connect(a.destination);
  src.start(t);
}

/** Mühür: tok bir "tak" */
export function playStamp() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
  const g = a.createGain();
  g.gain.setValueAtTime(0.45, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + 0.25);
  const click = noise(a, 0.03);
  const cg = a.createGain();
  cg.gain.setValueAtTime(0.2, t);
  cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  click.connect(cg).connect(a.destination);
  click.start(t);
}

/** Kart cepten çıkarken kısa deri sürtünmesi */
export function playSlide() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const src = noise(a, 0.16);
  const bp = a.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(700, t);
  bp.frequency.exponentialRampToValueAtTime(1600, t + 0.15);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  src.connect(bp).connect(g).connect(a.destination);
  src.start(t);
}
