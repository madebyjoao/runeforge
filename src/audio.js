// Synth sounds (no files). Unlocked on the first touch (iOS needs a gesture).
let ctx = null, master = null, on = true, noiseBuf = null;
const last = {};
export function setSound(v) { on = v; }
export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = .5; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * .6, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { ctx = null; }
}
const gap = (k, s) => { const n = ctx.currentTime; if (last[k] && n - last[k] < s) return true; last[k] = n; return false; };
function tone(f, t0, dur, type = 'sine', vol = .3, f2 = null) {
  if (!ctx || !on) return; const t = ctx.currentTime + t0, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
}
function noise(t0, dur, vol, freq, q = 1, type = 'bandpass', f2 = null) {
  if (!ctx || !on) return; const t = ctx.currentTime + t0, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur); f.Q.value = q;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + .02);
}
export const sfx = {
  shot() { if (!ctx || gap('shot', .05)) return; tone(190, 0, .16, 'triangle', .22, 70); noise(0, .09, .25, 2400, .8); tone(620, .01, .07, 'sine', .06, 300); },
  hit(crit) { if (!ctx || gap('hit', .04)) return; noise(0, .07, .22, 900, 1.2); tone(crit ? 880 : 240, 0, crit ? .14 : .08, crit ? 'square' : 'triangle', crit ? .07 : .12, crit ? 1320 : 120); },
  miss() { if (!ctx || gap('miss', .1)) return; noise(0, .12, .08, 500, .7, 'lowpass'); },
  kill() { if (!ctx || gap('kill', .06)) return; noise(0, .16, .22, 1600, 3, 'bandpass', 500); tone(140, 0, .12, 'square', .05, 60); },
  wall() { if (!ctx || gap('wall', .35)) return; tone(70, 0, .2, 'sine', .3, 45); noise(0, .14, .14, 300, .8, 'lowpass'); },
  place() { tone(420, 0, .06, 'triangle', .18, 520); noise(0, .04, .1, 3000, 1); },
  pick() { tone(660, 0, .08, 'sine', .12, 880); },
  merge() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .05, .22, 'triangle', .17)); noise(.15, .2, .06, 6000, 2); },
  gift() { tone(988, 0, .1, 'sine', .12); tone(1319, .08, .16, 'sine', .12); },
  no() { tone(200, 0, .14, 'square', .07, 150); },
  horn() { tone(196, 0, .55, 'sawtooth', .07, 200); tone(294, .1, .5, 'sawtooth', .06); tone(392, .25, .45, 'triangle', .08); },
  ready() { tone(784, 0, .12, 'sine', .1); tone(1175, .1, .2, 'sine', .1); },
  launch() { tone(110, 0, .4, 'sawtooth', .12, 55); noise(0, .3, .2, 800, .6, 'lowpass', 200); },
  boom() { noise(0, .7, .5, 1200, .5, 'lowpass', 80); tone(60, 0, .6, 'sine', .4, 30); },
  cleared() { [392, 523, 659].forEach((f, i) => tone(f, i * .09, .3, 'triangle', .18)); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * .11, .32, 'triangle', .2)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, i * .18, .4, 'sawtooth', .08)); },
  coin() { if (!ctx || gap('coin', .05)) return; tone(1200, 0, .07, 'square', .05); tone(1650, .06, .12, 'square', .05); },
  click() { tone(700, 0, .05, 'sine', .12); },
};
