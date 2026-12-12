// Procedural WebAudio sounds. No audio files: every cue is a small
// oscillator or filtered noise burst, started on the first user gesture.
let ctx = null;
let master = null;
let muted = false;
let ambientNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startAmbient();
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain || 0.15, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, filterFreq, gain, type) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type || 'bandpass';
  filter.frequency.value = filterFreq;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(master);
  src.start(t0);
}

function startAmbient() {
  if (!ctx || ambientNodes) return;
  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  const amp = ctx.createGain();
  oscA.type = 'sine';
  oscB.type = 'triangle';
  oscA.frequency.value = 55;
  oscB.frequency.value = 82.5;
  amp.gain.value = 0.035;
  oscA.connect(amp);
  oscB.connect(amp);
  amp.connect(master);
  oscA.start();
  oscB.start();
  ambientNodes = { oscA, oscB, amp };
}

export const sfx = {
  step() {
    noiseBurst(0.07, 420, 0.05, 'lowpass');
  },
  scrape() {
    noiseBurst(0.09, 1800, 0.035);
  },
  chalk() {
    noiseBurst(0.16, 2600, 0.09, 'highpass');
  },
  key() {
    tone(880, 0.18, 'sine', 0.16);
    tone(1318, 0.28, 'sine', 0.14, null, 0.09);
  },
  flask() {
    tone(392, 0.2, 'triangle', 0.14, 587);
  },
  gate() {
    tone(98, 0.35, 'square', 0.1, 65);
    noiseBurst(0.2, 300, 0.12, 'lowpass');
    tone(659, 0.22, 'sine', 0.1, null, 0.12);
  },
  locked() {
    tone(147, 0.14, 'square', 0.07);
    tone(147, 0.14, 'square', 0.07, null, 0.16);
  },
  compass() {
    tone(523, 0.7, 'sine', 0.1, 784);
    tone(1046, 0.7, 'sine', 0.05, 1568);
  },
  sentry() {
    tone(1175, 0.4, 'sawtooth', 0.09, 220);
  },
  drip() {
    tone(1400, 0.12, 'sine', 0.045, 700);
  },
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.16, null, i * 0.13));
    tone(1318, 0.9, 'sine', 0.12, null, 0.55);
  },
  click() {
    tone(740, 0.07, 'triangle', 0.08);
  }
};
