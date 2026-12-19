// Runeforge rules: parts grid, stats, waves, combat. No rendering, so it runs in node for the balance sim.
import { COLS, ROWS, BENCH, WAVES, MAXL, MULT, SHAPES, PARTS, BASE, ENEMIES, WAVE_LIST, HP_GROW, DIFFS, PATH, BOLT_SPEED, SPECIAL, REPAIR, SPARK, START, START_BENCH } from './data.js';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function newRun(diff = 'normal', seed = (Math.random() * 1e9) | 0) {
  const D = DIFFS[diff];
  const r = { v: 1, diff, seed, wave: 1, phase: 'forge', hurt: 0, wall: D.wall, wallMax: D.wall, nid: 1, grid: [], bench: Array(BENCH).fill(null), offer: null, kills: 0, special: 0, t: 0 };
  for (const [t, l, x, y] of START) r.grid.push({ id: r.nid++, t, l, x, y });
  START_BENCH.forEach((t, i) => { r.bench[i] = { id: r.nid++, t, l: 1 }; });
  init(r); makeOffer(r); return r;
}
// runtime fields that are never saved
function init(r) { r.R = rng(r.seed + r.wave * 7919); r.foes = []; r.bolts = []; r.queue = []; r.ev = []; r.cool = .5; r.blast = null; calc(r); }
export function save(r) { const { v, diff, seed, wave, phase, hurt, nid, grid, bench, offer, kills, special, spark } = r; return JSON.stringify({ v, diff, seed, wave, phase: phase === 'fight' ? 'forge' : phase, hurt, nid, grid, bench, offer, kills, special, spark }); }
export function load(s) {
  try {
    const r = JSON.parse(s); if (!r || r.v !== 1 || !DIFFS[r.diff]) return null; r.hurt = +r.hurt || 0;
    r.grid = (r.grid || []).filter(p => PARTS[p.t]); r.bench = (r.bench || []).map(p => p && PARTS[p.t] ? p : null); while (r.bench.length < BENCH) r.bench.push(null);
    init(r); if (r.phase === 'forge' && !r.offer) makeOffer(r); return r;
  } catch (e) { return null; }
}

/* ---------- grid ---------- */
export const cellsOf = (p) => SHAPES[PARTS[p.t].sh].map(([cx, cy]) => [p.x + cx, p.y + cy]);
export function occ(r, skip) { const o = Array(COLS * ROWS).fill(null); for (const p of r.grid) { if (p === skip) continue; for (const [x, y] of cellsOf(p)) o[y * COLS + x] = p; } return o; }
export function fits(r, p, x, y) { const o = occ(r, p); for (const [cx, cy] of SHAPES[PARTS[p.t].sh]) { const X = x + cx, Y = y + cy; if (X < 0 || Y < 0 || X >= COLS || Y >= ROWS || o[Y * COLS + X]) return false; } return true; }
export const canMerge = (a, b) => a && b && a !== b && a.t === b.t && a.l === b.l && a.l < MAXL;
function take(r, p) { r.grid = r.grid.filter(q => q !== p); const i = r.bench.indexOf(p); if (i >= 0) r.bench[i] = null; }
export function place(r, p, x, y) { if (!fits(r, p, x, y)) return false; take(r, p); p.x = x; p.y = y; r.grid.push(p); calc(r); return true; }
export function merge(r, p, q) { if (!canMerge(p, q)) return false; take(r, p); q.l++; calc(r); r.ev.push({ e: 'merge', id: q.id, t: q.t, l: q.l }); return true; }
export function toBench(r, p, i) { if (r.bench[i] && r.bench[i] !== p) return false; take(r, p); r.bench[i] = { id: p.id, t: p.t, l: p.l }; calc(r); return true; }
export function scrap(r, p) { take(r, p); calc(r); return true; }

/* ---------- stats and links ---------- */
// boost[id] = extra fraction from runes and banners; links = pairs to draw [fromId, toId]
export function calc(r) {
  const o = occ(r), boost = {}, links = [];
  for (const p of r.grid) boost[p.id] = 0;
  for (const s of r.grid) {
    const d = PARTS[s.t]; if (!d.link) continue;
    const amt = d.v * MULT[s.l] / 100, seen = new Set();
    if (d.link === 'touch') {
      for (const [x, y] of cellsOf(s)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= COLS || Y >= ROWS) continue; const q = o[Y * COLS + X];
        if (q && q !== s && !PARTS[q.t].link && !seen.has(q)) { seen.add(q); }
      }
    } else {
      const rows = new Set(cellsOf(s).map(c => c[1]));
      for (const q of r.grid) if (q !== s && !PARTS[q.t].link && cellsOf(q).some(c => rows.has(c[1]))) seen.add(q);
    }
    for (const q of seen) { if (PARTS[q.t].noLink) continue; boost[q.id] += amt; links.push([s.id, q.id]); }
  }
  const st = { ...BASE };
  for (const p of r.grid) { const d = PARTS[p.t]; if (d.link) continue; st[d.st] += partValue(p, boost[p.id]); }
  st.acc = Math.min(100, st.acc); st.crit = Math.min(100, st.crit); st.bolts = Math.min(7, st.bolts);
  st.dmg = Math.round(st.dmg);
  r.stats = st; r.boost = boost; r.links = links;
  r.wallMax = Math.round(DIFFS[r.diff].wall + st.wall); r.wall = Math.max(0, r.wallMax - (r.hurt || 0));
  return st;
}
export function partValue(p, boost = 0) { const d = PARTS[p.t]; return d.flat ? d.v * p.l : d.v * MULT[p.l] * (1 + boost); }

/* ---------- offers ---------- */
function randPart(r) { const keys = Object.keys(PARTS), tot = keys.reduce((a, k) => a + PARTS[k].w, 0); let x = r.R() * tot; for (const q of keys) { x -= PARTS[q].w; if (x <= 0) return q; } return keys[0]; }
function gift(r) { const s = r.bench.findIndex(b => !b); if (s < 0) { r.ev.push({ e: 'gift', full: 1 }); return; } const p = { id: r.nid++, t: randPart(r), l: 1 }; r.bench[s] = p; r.ev.push({ e: 'gift', id: p.id, t: p.t, slot: s }); }
export function makeOffer(r) {
  const R = r.R, out = [];
  const up = DIFFS[r.diff].offerUp + (r.wave >= 7 ? .35 : r.wave >= 4 ? .22 : 0);
  while (out.length < 3) {
    const k = randPart(r);
    if (out.some(o => o.t === k)) continue;
    let l = 1; if (R() < up) l = 2; if (r.wave >= 7 && R() < .06) l = 3;
    out.push({ t: k, l });
  }
  r.offer = out; return out;
}
export function pickOffer(r, i) { if (!r.offer || !r.offer[i]) return false; const s = r.bench.findIndex(b => !b); if (s < 0) return false; r.bench[s] = { id: r.nid++, ...r.offer[i] }; r.offer = null; return true; }
export function skipOffer(r) { r.offer = null; }

/* ---------- waves ---------- */
export function startWave(r) {
  if (r.phase !== 'forge') return; r.phase = 'fight'; r.offer = null; r.t = 0; r.foes = []; r.bolts = []; r.R = rng(r.seed + r.wave * 7919);
  const q = []; for (const [type, n, gap, t0] of WAVE_LIST[r.wave - 1]) for (let i = 0; i < n; i++) q.push({ at: t0 + i * gap, type });
  q.sort((a, b) => a.at - b.at); r.queue = q; r.ev.push({ e: 'wave', n: r.wave });
}
function spawn(r, type) {
  const E = ENEMIES[type], hp = Math.round(E.hp * Math.pow(HP_GROW, r.wave - 1) * DIFFS[r.diff].hp);
  const f = { id: r.nid++, type, x: (r.R() - .5) * 2 * PATH.half * (E.boss ? .2 : 1), z: PATH.start - r.R() * 3, hp, max: hp, sp: E.sp * (.92 + r.R() * .16), state: 'walk', dead: 0, hitT: 0 };
  r.foes.push(f); r.ev.push({ e: 'spawn', f }); return f;
}
const alive = (r) => r.foes.filter(f => f.state !== 'dead');
export function front(r, n) { return alive(r).filter(f => f.z > PATH.range).sort((a, b) => b.z - a.z).slice(0, n); }
export function damage(r, f, dmg, crit, kind) {
  if (f.state === 'dead') return; f.hp -= dmg; f.hitT = .15; r.ev.push({ e: 'hit', id: f.id, dmg, crit, kind });
  if (f.hp <= 0) { f.state = 'dead'; f.dead = 0; r.kills++; r.ev.push({ e: 'kill', id: f.id, type: f.type }); r.spark = (r.spark || 0) + 1; if (r.spark >= SPARK) { r.spark = 0; gift(r); } }
}
export const ballistaPos = { x: 0, y: 4.3, z: 1.3 };
export function step(r, dt) {
  if (r.phase !== 'fight') return;
  r.t += dt; const st = r.stats, R = r.R;
  while (r.queue.length && r.queue[0].at <= r.t) spawn(r, r.queue.shift().type);
  // enemies
  for (const f of r.foes) {
    if (f.state === 'dead') { f.dead += dt; continue; }
    if (f.hitT > 0) f.hitT -= dt;
    if (f.state === 'walk') { f.z += f.sp * dt; if (f.z >= PATH.wallZ) { f.z = PATH.wallZ; f.state = 'bash'; r.ev.push({ e: 'reach', id: f.id }); } }
    else { r.hurt += ENEMIES[f.type].wd * dt; r.wall = Math.max(0, r.wallMax - r.hurt); if (r.wall <= 0) { r.phase = 'lost'; r.ev.push({ e: 'lost' }); return; } }
  }
  r.foes = r.foes.filter(f => f.state !== 'dead' || f.dead < 2.2);
  // the ballista
  r.special = Math.min(1, r.special + dt / SPECIAL.charge * (1 + st.spec / 100));
  r.cool -= dt;
  if (r.cool <= 0) {
    const tg = front(r, st.bolts);
    if (tg.length) {
      r.cool = 1 / st.rate; const shot = [];
      for (let b = 0; b < st.bolts; b++) {
        const f = tg[b % tg.length], dz = f.z - ballistaPos.z, dist = Math.hypot(f.x, dz, ballistaPos.y - 1);
        const fl = dist / BOLT_SPEED; const miss = R() * 100 >= st.acc, crit = !miss && R() * 100 < st.crit;
        const bo = { id: r.nid++, f: f.id, t: 0, fl: fl + b * .03, tx: f.x, tz: Math.min(PATH.wallZ, f.z + (f.state === 'walk' ? f.sp * fl : 0)), miss, crit, dmg: st.dmg * (crit ? st.critd / 100 : 1) };
        if (miss) { bo.tx += (R() < .5 ? -1 : 1) * (1 + R() * 1.2); bo.tz += (R() - .5) * 2; }
        r.bolts.push(bo); shot.push(bo);
      }
      r.ev.push({ e: 'shot', bolts: shot });
    } else r.cool = Math.min(r.cool, .1);
  }
  for (const b of r.bolts) {
    b.t += dt; if (b.t < b.fl || b.done) continue; b.done = 1;
    if (b.miss) { r.ev.push({ e: 'miss', x: b.tx, z: b.tz }); continue; }
    const f = r.foes.find(q => q.id === b.f);
    if (f && f.state !== 'dead') damage(r, f, b.dmg, b.crit);
    else { // the target died on the way: hit whoever is close
      const g = alive(r).find(q => Math.hypot(q.x - b.tx, q.z - b.tz) < 1.2); if (g) damage(r, g, b.dmg, b.crit); else r.ev.push({ e: 'miss', x: b.tx, z: b.tz, late: 1 });
    }
  }
  r.bolts = r.bolts.filter(b => !b.done);
  if (r.blast) { r.blast.t += dt; if (r.blast.t >= r.blast.fl) { const B = r.blast; r.blast = null; r.ev.push({ e: 'boom', x: B.x, z: B.z });
    for (const f of alive(r)) { const d = Math.hypot(f.x - B.x, f.z - B.z); if (d <= SPECIAL.radius) damage(r, f, B.dmg * (d < 1.2 ? 1 : .7), false, 'boom'); } } }
  if (!r.queue.length && !alive(r).length && !r.blast) endWave(r);
}
export function fireSpecial(r, x, z) {
  if (r.phase !== 'fight' || r.special < 1 || r.blast) return false;
  const dist = Math.hypot(x, z - ballistaPos.z, ballistaPos.y); r.special = 0;
  r.blast = { x, z, t: 0, fl: dist / (BOLT_SPEED * .8), dmg: r.stats.dmg * SPECIAL.mult * (1 + r.stats.spec / 100) };
  r.ev.push({ e: 'special', x, z, fl: r.blast.fl }); return true;
}
function endWave(r) {
  r.ev.push({ e: 'cleared', n: r.wave });
  if (r.wave >= WAVES) { r.phase = 'won'; r.ev.push({ e: 'won' }); return; }
  r.wave++; r.phase = 'forge'; r.foes = []; r.bolts = [];
  r.hurt = Math.max(0, r.hurt - REPAIR - r.stats.wall / 2); r.wall = r.wallMax - r.hurt;
  r.R = rng(r.seed + r.wave * 7919 + 13); makeOffer(r);
}
// the densest spot near the wall, for the bot and for a hint
export function bestBlast(r) {
  let best = null, bs = 0;
  for (const f of front(r, 12)) { let s = 0; for (const g of front(r, 30)) if (Math.hypot(g.x - f.x, g.z - f.z) <= SPECIAL.radius) s += g.hp; s *= 1 + (f.z + 50) / 50; if (s > bs) { bs = s; best = f; } }
  return best;
}
