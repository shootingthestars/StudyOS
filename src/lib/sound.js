let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, startOffset, duration, type = 'sine', volume = 0.08) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playXpPing(enabled = true) {
  if (!enabled) return;
  playTone(660, 0, 0.12, 'triangle', 0.05);
  playTone(880, 0.06, 0.14, 'triangle', 0.05);
}

export function playLectureClear(enabled = true) {
  if (!enabled) return;
  playTone(523.25, 0, 0.18, 'triangle', 0.08);
  playTone(659.25, 0.09, 0.18, 'triangle', 0.08);
  playTone(783.99, 0.18, 0.24, 'triangle', 0.09);
  playTone(1046.5, 0.28, 0.36, 'sine', 0.08);
}

export function playLevelUp(enabled = true) {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  notes.forEach((n, idx) => {
    playTone(n, idx * 0.09, 0.32, 'triangle', 0.09);
  });
}

export function playQuestClaim(enabled = true) {
  if (!enabled) return;
  playTone(783.99, 0, 0.12, 'sine', 0.07);
  playTone(1174.66, 0.08, 0.22, 'sine', 0.08);
}
