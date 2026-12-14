"use client";

/**
 * Küçük, dosyasız ses efektleri — WebAudio ile anlık sentezlenir.
 * İlk kullanıcı etkileşiminde AudioContext oluşturulur (tarayıcı kuralı).
 */
let ctx: AudioContext | null = null;

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Balon patlama sesi: kısa gürültü patlaması + aşağı kayan "tık". */
export function playPop() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;

  // gürültü
  const len = Math.floor(a.sampleRate * 0.06);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const noise = a.createBufferSource();
  noise.buffer = buf;
  const bp = a.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1400 + Math.random() * 900;
  bp.Q.value = 0.9;
  const ng = a.createGain();
  ng.gain.setValueAtTime(0.5, t);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  noise.connect(bp).connect(ng).connect(a.destination);
  noise.start(t);

  // tık
  const osc = a.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(520 + Math.random() * 160, t);
  osc.frequency.exponentialRampToValueAtTime(90, t + 0.08);
  const og = a.createGain();
  og.gain.setValueAtTime(0.25, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  osc.connect(og).connect(a.destination);
  osc.start(t);
  osc.stop(t + 0.1);
}

/** Kısa, neşeli iki notalı "tada". */
export function playChime() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  [660, 880, 1320].forEach((f, i) => {
    const o = a.createOscillator();
    o.type = "triangle";
    o.frequency.value = f;
    const g = a.createGain();
    const s = t + i * 0.09;
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.18, s + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.35);
    o.connect(g).connect(a.destination);
    o.start(s);
    o.stop(s + 0.4);
  });
}
