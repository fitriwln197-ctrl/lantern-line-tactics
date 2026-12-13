// Procedural Web Audio SFX — no audio files, everything synthesized live.
let ctx = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, slideTo, delay) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol || 0.12, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, freq) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq || 900;
  const gain = ac.createGain();
  gain.gain.value = vol || 0.15;
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08, 880); },
  move() { tone(300, 0.09, 'sine', 0.05, 420); },
  slash() { noiseBurst(0.16, 0.2, 1800); tone(220, 0.14, 'sawtooth', 0.06, 90); },
  bow() { tone(900, 0.18, 'sine', 0.09, 300); noiseBurst(0.08, 0.08, 2600); },
  magic() { tone(520, 0.3, 'sine', 0.1, 1240); tone(780, 0.3, 'triangle', 0.06, 1560, 0.05); },
  heal() { tone(523, 0.22, 'sine', 0.1); tone(659, 0.22, 'sine', 0.1, null, 0.09); tone(784, 0.3, 'sine', 0.1, null, 0.18); },
  miss() { noiseBurst(0.12, 0.1, 700); tone(340, 0.12, 'sine', 0.05, 240); },
  death() { tone(392, 0.4, 'triangle', 0.12, 98); noiseBurst(0.3, 0.12, 400); },
  turn() { tone(440, 0.12, 'triangle', 0.09); tone(587, 0.16, 'triangle', 0.09, null, 0.1); },
  enemyTurn() { tone(294, 0.16, 'triangle', 0.1); tone(220, 0.22, 'triangle', 0.1, null, 0.12); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.12, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.11, null, i * 0.16)); },
  combo() { tone(880, 0.12, 'square', 0.05, 1320); tone(1175, 0.16, 'square', 0.05, 1760, 0.07); },
};
