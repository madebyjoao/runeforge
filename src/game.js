// Runeforge rules: parts grid, stats, combos, shop, waves, combat. No rendering, so it runs in node for the balance sim.
import { COLS, ROWS, BENCH, WAVES, MAXL, MULT, SHAPES, PARTS, COMBOS, BASE, ENEMIES, waveList, regionWaves, REGIONS, FRAMES, HP_GROW, DIFFS, PATH, BOLT_SPEED, SPECIAL, REPAIR, START, GOLD, SHOP, PRICE, PRICE_L, YARD, YARD_RULES } from './data.js';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// up: Workshop levels { chest, stone, bench, haggle, runeS, wide, tall }
export function newRun(diff = 'normal', seed = (Math.random() * 1e9) | 0, up = {}, opt = {}) {
  const D = DIFFS[diff], F = FRAMES.find(f => f.id === opt.frame) || FRAMES[0], L = diff === 'legend' ? Math.max(1, opt.legend || 1) : 0;
  const r = { v: 2, diff, seed, wave: 1, phase: 'forge', hurt: 0, nid: 1, grid: [], bench: Array(BENCH + (up.bench || 0)).fill(null), shop: null, rr: SHOP.reroll, freeR: !!up.haggle, freeUsed: false,
    gold: GOLD.start + 4 * (up.chest || 0), yard: newYard(), kills: 0, special: 0, endless: false, cols: F.grid[0].length + (up.wide ? 1 : 0), rows: F.grid.length + (up.tall ? 1 : 0), wallBase: D.wall + 5 * (up.stone || 0) - (L >= 4 ? 6 : 0),
    region: opt.region || 'greenvale', frame: F.id, legend: L, hurtFree: true };
  initFrame(r); for (const [t, l, x, y] of START) { const p = { id: r.nid++, t, l, x, y, r: 0 }; if (fits(r, p, x, y)) r.grid.push(p); else { const s0 = firstFree(r, p); if (s0) { p.x = s0[0]; p.y = s0[1]; r.grid.push(p); } } }
  if (up.runeS) r.bench[0] = { id: r.nid++, t: 'rune', l: 1, r: 0 };
  init(r); makeShop(r); return r;
}
// runtime fields that are never saved
function init(r) { initFrame(r); r.R = rng(r.seed + r.wave * 7919); r.foes = []; r.bolts = []; r.queue = []; r.ev = []; r.cool = .5; r.blast = null; r.wall = 0; calc(r); }
const SAVED = ['v', 'diff', 'seed', 'wave', 'phase', 'hurt', 'nid', 'grid', 'bench', 'shop', 'rr', 'freeR', 'freeUsed', 'gold', 'yard', 'kills', 'special', 'endless', 'cols', 'rows', 'wallBase', 'region', 'frame', 'legend', 'hurtFree'];
export function save(r) { const o = {}; for (const k of SAVED) o[k] = r[k]; if (o.phase === 'fight') o.phase = 'forge'; return JSON.stringify(o); }
export function load(s) {
  try {
    const r = JSON.parse(s); if (!r || !DIFFS[r.diff]) return null;
    if (r.v === 1) { Object.assign(r, { v: 2, gold: 8, shop: null, rr: SHOP.reroll, freeR: false, freeUsed: false, endless: false, cols: COLS, rows: ROWS, wallBase: DIFFS[r.diff].wall }); delete r.offer; delete r.spark; }
    if (r.v !== 2) return null;
    r.hurt = +r.hurt || 0; r.gold = +r.gold || 0; r.region = r.region || 'greenvale'; r.frame = r.frame || 'classic'; r.legend = r.legend || 0; r.yard = { ...newYard(), ...(r.yard || {}) }; r.yard.carry = { ore: 0, crates: [], ...(r.yard.carry || {}) };
    const fix = p => p && PARTS[p.t] ? (p.r = p.r || 0, p) : null;
    r.grid = (r.grid || []).map(fix).filter(Boolean); r.bench = (r.bench || []).map(fix); while (r.bench.length < BENCH) r.bench.push(null);
    init(r); if (r.phase === 'forge' && !r.shop) makeShop(r); return r;
  } catch (e) { return null; }
}

/* ---------- shapes and the grid ---------- */
// cells of a part's shape after r quarter turns, moved back to 0,0
export function shapeOf(p) {
  let c = SHAPES[PARTS[p.t].sh].map(([x, y]) => [x, y]);
  for (let i = 0; i < ((p.r || 0) & 3); i++) c = c.map(([x, y]) => [-y, x]);
  const mx = Math.min(...c.map(q => q[0])), my = Math.min(...c.map(q => q[1])); return c.map(([x, y]) => [x - mx, y - my]);
}
export const cellsOf = (p) => shapeOf(p).map(([cx, cy]) => [p.x + cx, p.y + cy]);
export function occ(r, skip) { const o = Array(r.cols * r.rows).fill(null); for (const p of r.grid) { if (p === skip) continue; for (const [x, y] of cellsOf(p)) if (x < r.cols && y < r.rows) o[y * r.cols + x] = p; } return o; }
export function fits(r, p, x, y, rot = p.r) { const o = occ(r, p); for (const [cx, cy] of shapeOf({ t: p.t, r: rot })) { const X = x + cx, Y = y + cy; if (X < 0 || Y < 0 || X >= r.cols || Y >= r.rows || o[Y * r.cols + X] || r.mask[Y * r.cols + X]) return false; } return true; }
// the frame's grid shape: masked cells can't hold parts; Workshop columns and rows are always open
function initFrame(r) { const F = FRAMES.find(f => f.id === r.frame) || FRAMES[0]; r.mask = Array(r.cols * r.rows).fill(false); F.grid.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'x' && x < r.cols && y < r.rows) r.mask[y * r.cols + x] = true; })); r.base = { ...BASE, ...F.base }; }
function firstFree(r, p) { for (let y = 0; y < r.rows; y++) for (let x = 0; x < r.cols; x++) if (fits(r, p, x, y)) return [x, y]; return null; }
export const canMerge = (a, b) => a && b && a !== b && a.t === b.t && a.l === b.l && a.l < MAXL;
function take(r, p) { r.grid = r.grid.filter(q => q !== p); const i = r.bench.indexOf(p); if (i >= 0) r.bench[i] = null; }
export function place(r, p, x, y) { if (!fits(r, p, x, y)) return false; take(r, p); p.x = x; p.y = y; r.grid.push(p); calc(r); return true; }
export function merge(r, p, q) { if (!canMerge(p, q)) return false; take(r, p); q.l++; calc(r); r.ev.push({ e: 'merge', id: q.id, t: q.t, l: q.l }); return true; }
export function toBench(r, p, i) { if (r.bench[i] && r.bench[i] !== p) return false; take(r, p); r.bench[i] = { id: p.id, t: p.t, l: p.l, r: p.r || 0 }; calc(r); return true; }
export function rotate(r, p) {
  if (!r.grid.includes(p)) { p.r = ((p.r || 0) + 1) & 3; return true; }
  for (let k = 1; k < 4; k++) { const rot = ((p.r || 0) + k) & 3; if (fits(r, p, p.x, p.y, rot)) { p.r = rot; calc(r); return true; } }
  return false;
}
export const priceOf = (p) => Math.round(PRICE[SHAPES[PARTS[p.t].sh].length] * PRICE_L[p.l]);
export const sellOf = (p) => Math.floor(priceOf(p) / 2);
export function scrap(r, p) { take(r, p); r.gold += sellOf(p); calc(r); return true; }
export function touching(r, p) {
  const o = occ(r), out = new Set();
  for (const [x, y] of cellsOf(p)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= r.cols || Y >= r.rows) continue; const q = o[Y * r.cols + X]; if (q && q !== p) out.add(q); }
  return out;
}

/* ---------- stats, links and combos ---------- */
export function calc(r) {
  const boost = {}, links = [], combos = [];
  for (const p of r.grid) boost[p.id] = 0;
  for (const c of COMBOS) { const hit = r.grid.some(p => p.t === c.a && [...touching(r, p)].some(q => q.t === c.b)); if (hit) combos.push(c.id); }
  for (const s of r.grid) {
    const d = PARTS[s.t]; if (!d.link) continue;
    let amt = d.v * MULT[s.l] / 100; const seen = new Set();
    if (d.link === 'touch') { const tq = touching(r, s); if (combos.includes('weaver') && [...tq].some(q => q.t === 'rune')) amt *= 1.5; for (const q of tq) if (!PARTS[q.t].link) seen.add(q); }
    else { const rows = new Set(cellsOf(s).map(c => c[1])); for (const q of r.grid) if (q !== s && !PARTS[q.t].link && cellsOf(q).some(c => rows.has(c[1]))) seen.add(q); }
    for (const q of seen) { if (PARTS[q.t].noLink) continue; boost[q.id] += amt; links.push([s.id, q.id]); }
  }
  const st = { ...(r.base || BASE) };
  for (const p of r.grid) { const d = PARTS[p.t]; if (d.link) continue; st[d.st] += partValue(p, boost[p.id]); }
  if (combos.includes('marksman')) { st.crit += 8; st.critd += 40; }
  if (combos.includes('siege')) st.dmg *= 1.15;
  if (combos.includes('clock')) st.rate *= 1.12;
  if (combos.includes('bulwark')) st.wall += 8;
  if (combos.includes('wildfire')) st.burn *= 1.5;
  if (combos.includes('shatter')) st.shatter = .2;
  const B = (r.yard && r.yard.built) || {}; st.dmg *= 1 + (B.fletch ? .1 : 0) + (B.fletch2 ? .1 : 0); if (B.altar) st.spec += 30;
  st.acc = Math.min(100, st.acc); st.crit = Math.min(100, st.crit); st.bolts = Math.min(7, st.bolts); st.slow = Math.min(60, st.slow);
  st.dmg = Math.round(st.dmg);
  r.stats = st; r.boost = boost; r.links = links; r.combos = combos;
  r.wallMax = Math.round(r.wallBase + st.wall); r.wall = Math.max(0, r.wallMax - (r.hurt || 0));
  return st;
}
export function partValue(p, boost = 0) { const d = PARTS[p.t]; return d.flat ? d.v * p.l : d.v * MULT[p.l] * (1 + boost); }
// stats if an action were done, for the preview while dragging
export function preview(r, fn) {
  const c = { ...r, grid: r.grid.map(q => ({ ...q })), bench: r.bench.map(q => q && { ...q }), ev: [] };
  const map = new Map(); r.grid.forEach((q, i) => map.set(q, c.grid[i])); r.bench.forEach((q, i) => q && map.set(q, c.bench[i]));
  fn(c, (q) => map.get(q)); calc(c); return c;
}

/* ---------- the shop ---------- */
function randPart(r) { const keys = Object.keys(PARTS), tot = keys.reduce((a, k) => a + PARTS[k].w, 0); let x = r.R() * tot; for (const q of keys) { x -= PARTS[q].w; if (x <= 0) return q; } return keys[0]; }
export function makeShop(r) {
  const up = DIFFS[r.diff].up + (r.wave >= 7 ? .35 : r.wave >= 4 ? .22 : 0), out = [];
  while (out.length < SHOP.n) {
    const t = randPart(r); if (out.filter(o => o.t === t).length > 1) continue;
    let l = 1; if (r.R() < up) l = 2; if (r.wave >= 7 && r.R() < .06) l = 3; if (r.wave > 12 && r.R() < .1) l = 3;
    const it = { t, l, sold: false }; it.price = priceOf(it) + (r.legend >= 3 ? 1 : 0); out.push(it);
  }
  r.shop = out; return out;
}
export function buy(r, i) {
  const it = r.shop && r.shop[i]; if (!it || it.sold) return 'sold'; if (r.gold < it.price) return 'gold';
  const s = r.bench.findIndex(b => !b); if (s < 0) return 'full';
  r.gold -= it.price; it.sold = true; r.bench[s] = { id: r.nid++, t: it.t, l: it.l, r: 0 }; r.ev.push({ e: 'buy', id: r.bench[s].id, t: it.t }); return 'ok';
}
export const rerollCost = (r) => r.freeR && !r.freeUsed ? 0 : r.rr;
export function reroll(r) { const c = rerollCost(r); if (r.gold < c) return false; r.gold -= c; if (c === 0) r.freeUsed = true; else r.rr++; makeShop(r); return true; }

/* ---------- waves ---------- */
export function startWave(r) {
  if (r.phase !== 'forge') return; if (r.yard.loot >= 1) { const g = Math.floor(r.yard.loot); r.gold += g; r.yard.loot -= g; r.ev.push({ e: 'bank', gold: g }); }
  r.phase = 'fight'; r.t = 0; r.foes = []; r.bolts = []; r.R = rng(r.seed + r.wave * 7919);
  const q = []; for (const [type, n, gap, t0] of regionWaves(r.region, r.wave)) for (let i = 0; i < n; i++) q.push({ at: t0 + i * gap, type });
  q.sort((a, b) => a.at - b.at); r.queue = q; r.ev.push({ e: 'wave', n: r.wave });
}
function spawn(r, type) {
  const E = ENEMIES[type], RG = REGIONS.find(q => q.id === r.region) || REGIONS[0], L = r.legend || 0;
  const hp = Math.round(E.hp * Math.pow(HP_GROW, r.wave - 1) * DIFFS[r.diff].hp * RG.hp * (1 + .2 * Math.max(0, L - 1)) * (E.boss && L >= 5 ? 1.5 : 1));
  const f = { id: r.nid++, type, x: (r.R() - .5) * 2 * PATH.half * (E.boss ? .2 : 1), z: PATH.start - r.R() * 3, hp, max: hp, sp: E.sp * (.92 + r.R() * .16) * (L >= 2 ? 1.1 : 1), state: 'walk', dead: 0, ht: (E.heal ? E.heal.every * r.R() : 0), st: (E.summon ? 3 : 0), burn: 0, bt: 0, tick: 0, slowT: 0, slow: 0 };
  r.foes.push(f); r.ev.push({ e: 'spawn', f }); return f;
}
const alive = (r) => r.foes.filter(f => f.state !== 'dead');
export function front(r, n) { return alive(r).filter(f => f.z > PATH.range).sort((a, b) => b.z - a.z).slice(0, n); }
export function damage(r, f, dmg, crit, kind) {
  if (f.state === 'dead') return;
  if (kind !== 'burn') { const ar = Math.max(0, ENEMIES[f.type].ar - r.stats.pierce); dmg = Math.max(dmg * .25, dmg - ar); }
  if (f.slowT > 0 && r.stats.shatter) dmg *= 1 + r.stats.shatter;
  f.hp -= dmg; r.ev.push({ e: 'hit', id: f.id, dmg, crit, kind });
  if (f.hp <= 0) { f.state = 'dead'; f.dead = 0; r.kills++; const g = ENEMIES[f.type].gold; r.yard.loot += g; r.ev.push({ e: 'kill', id: f.id, type: f.type, gold: g }); }
}
function onHit(r, f) { const s = r.stats; if (s.burn > 0 && !ENEMIES[f.type].noBurn) { f.burn = s.burn; f.bt = 3; } if (s.slow > 0) { f.slow = s.slow / 100; f.slowT = 2; } }
export const ballistaPos = { x: 0, y: 4.3, z: 1.3 };
export function step(r, dt) {
  if (r.phase !== 'fight') return;
  r.t += dt; const st = r.stats, R = r.R;
  while (r.queue.length && r.queue[0].at <= r.t) spawn(r, r.queue.shift().type);
  for (const f of r.foes) {
    if (f.state === 'dead') { f.dead += dt; continue; }
    if (f.slowT > 0) f.slowT -= dt;
    const E = ENEMIES[f.type];
    if (E.heal) { f.ht -= dt; if (f.ht <= 0) { f.ht = E.heal.every; let n = 0; for (const g of r.foes) if (g.state !== 'dead' && g !== f && g.hp < g.max && Math.hypot(g.x - f.x, g.z - f.z) <= E.heal.r) { const a = Math.min(g.max - g.hp, g.max * E.heal.amt); g.hp += a; n++; r.ev.push({ e: 'heal', id: g.id, amt: a }); } if (n) r.ev.push({ e: 'healcast', id: f.id }); } }
    if (E.regen && f.hp < f.max) f.hp = Math.min(f.max, f.hp + f.max * E.regen * dt);
    if (E.summon && f.state === 'walk') { f.st -= dt; if (f.st <= 0) { f.st = E.summon.every; for (let i = 0; i < E.summon.n; i++) { const m = spawn(r, E.summon.type); m.x = Math.max(-PATH.half, Math.min(PATH.half, f.x + (i - 1) * 1.2)); m.z = f.z - .8; } r.ev.push({ e: 'summon', id: f.id }); } }
    if (f.bt > 0) { f.bt -= dt; f.tick -= dt; if (f.tick <= 0) { f.tick = .5; damage(r, f, f.burn * .5, false, 'burn'); if (f.state === 'dead') continue; } }
    if (f.state === 'walk') { f.z += f.sp * (f.slowT > 0 ? 1 - f.slow : 1) * dt; if (f.z >= PATH.wallZ) { f.z = PATH.wallZ; f.state = 'bash'; r.ev.push({ e: 'reach', id: f.id }); } }
    else { r.hurtFree = false; r.hurt += ENEMIES[f.type].wd * (f.slowT > 0 ? 1 - f.slow * .5 : 1) * dt; r.wall = Math.max(0, r.wallMax - r.hurt); if (r.wall <= 0) { r.phase = 'lost'; r.ev.push({ e: 'lost' }); return; } }
  }
  r.foes = r.foes.filter(f => f.state !== 'dead' || f.dead < 2.2);
  r.special = Math.min(1, r.special + dt / SPECIAL.charge * (1 + st.spec / 100));
  r.cool -= dt;
  if (r.cool <= 0) {
    const tg = front(r, st.bolts);
    if (tg.length) {
      r.cool = 1 / st.rate; const shot = [];
      for (let b = 0; b < st.bolts; b++) {
        const f = tg[b % tg.length], dz = f.z - ballistaPos.z, dist = Math.hypot(f.x, dz, ballistaPos.y - 1);
        const fl = dist / BOLT_SPEED, miss = R() * 100 >= st.acc, crit = !miss && R() * 100 < st.crit;
        const sp = f.state === 'walk' ? f.sp * (f.slowT > 0 ? 1 - f.slow : 1) : 0;
        const bo = { id: r.nid++, f: f.id, t: 0, fl: fl + b * .03, tx: f.x, tz: Math.min(PATH.wallZ, f.z + sp * fl), miss, crit, dmg: st.dmg * (crit ? st.critd / 100 : 1) };
        if (miss) { bo.tx += (R() < .5 ? -1 : 1) * (1 + R() * 1.2); bo.tz += (R() - .5) * 2; }
        r.bolts.push(bo); shot.push(bo);
      }
      r.ev.push({ e: 'shot', bolts: shot });
    } else r.cool = Math.min(r.cool, .1);
  }
  for (const b of r.bolts) {
    b.t += dt; if (b.t < b.fl || b.done) continue; b.done = 1;
    if (b.miss) { r.ev.push({ e: 'miss', x: b.tx, z: b.tz }); continue; }
    let f = r.foes.find(q => q.id === b.f); if (!f || f.state === 'dead') f = alive(r).find(q => Math.hypot(q.x - b.tx, q.z - b.tz) < 1.2);
    if (f) { damage(r, f, b.dmg, b.crit); if (f.state !== 'dead') onHit(r, f); } else r.ev.push({ e: 'miss', x: b.tx, z: b.tz, late: 1 });
  }
  r.bolts = r.bolts.filter(b => !b.done);
  if (r.blast) { r.blast.t += dt; if (r.blast.t >= r.blast.fl) { const B = r.blast; r.blast = null; r.ev.push({ e: 'boom', x: B.x, z: B.z });
    for (const f of alive(r)) { const d = Math.hypot(f.x - B.x, f.z - B.z); if (d <= SPECIAL.radius) { damage(r, f, B.dmg * (d < 1.2 ? 1 : .7), false, 'boom'); if (f.state !== 'dead') onHit(r, f); } } } }
  if (!r.queue.length && !alive(r).length && !r.blast) endWave(r);
}
export function fireSpecial(r, x, z) {
  if (r.phase !== 'fight' || r.special < 1 || r.blast) return false;
  const dist = Math.hypot(x, z - ballistaPos.z, ballistaPos.y); r.special = 0;
  r.blast = { x, z, t: 0, fl: dist / (BOLT_SPEED * .8), dmg: r.stats.dmg * SPECIAL.mult * (1 + r.stats.spec / 100) };
  r.ev.push({ e: 'special', x, z, fl: r.blast.fl }); return true;
}
function endWave(r) {
  const bonus = GOLD.wave + r.wave; r.yard.loot += bonus; r.ev.push({ e: 'cleared', n: r.wave, gold: bonus });
  if (r.wave === WAVES && !r.endless) { r.phase = 'won'; r.ev.push({ e: 'won' }); return; }
  nextWave(r);
}
function nextWave(r) {
  r.wave++; r.phase = 'forge'; r.foes = []; r.bolts = []; r.rr = SHOP.reroll; r.freeUsed = false;
  r.hurt = Math.max(0, r.hurt - REPAIR - r.stats.wall / 2); r.wall = r.wallMax - r.hurt;
  r.R = rng(r.seed + r.wave * 7919 + 13); makeShop(r);
  const Y = r.yard; Y.ore = Math.min(YARD_RULES.oreMax, Y.ore + YARD_RULES.oreBase + Math.floor(r.wave / 2) + (Y.built.mine2 ? 3 : 0));
  if (Y.built.helper) helperWork(r);
}
export function goEndless(r) { if (r.phase !== 'won') return false; r.endless = true; nextWave(r); return true; }
// the densest spot near the wall, for the bot and for a hint
export function bestBlast(r) {
  let best = null, bs = 0;
  for (const f of front(r, 12)) { let s = 0; for (const g of front(r, 30)) if (Math.hypot(g.x - f.x, g.z - f.z) <= SPECIAL.radius) s += g.hp; s *= 1 + (f.z + 50) / 50; if (s > bs) { bs = s; best = f; } }
  return best;
}

/* ---------- the castle yard ---------- */
export function newYard() { return { loot: 0, ore: YARD_RULES.oreBase, carry: { ore: 0, crates: [] }, forgeOre: 0, table: [], built: { chest: 1, ladder: 1, market: 1, mine: 1 }, paid: {} }; }
export const capOf = (r) => r.yard.built.pack ? YARD_RULES.capBig : YARD_RULES.cap;
export const carried = (r) => r.yard.carry.ore + r.yard.carry.crates.length;
export const canBuild = (r, id) => { const S = YARD[id]; return S && !r.yard.built[id] && (!S.needs || r.yard.built[S.needs]); };
export function collectLoot(r, n = 1e9) { const Y = r.yard, k = Math.min(n, Math.floor(Y.loot)); if (k <= 0) return 0; Y.loot -= k; r.gold += k; return k; }
export function takeOre(r, n = 1e9) { const Y = r.yard, k = Math.min(n, Y.ore, capOf(r) - carried(r)); if (k <= 0) return 0; Y.ore -= k; Y.carry.ore += k; return k; }
function forgeCook(r) {
  const Y = r.yard; let made = 0;
  while (Y.forgeOre >= YARD_RULES.forgeOre && Y.table.length < YARD_RULES.table) {
    Y.forgeOre -= YARD_RULES.forgeOre; const l = Y.built.forge2 && r.R() < .3 ? 2 : 1;
    const p = { id: r.nid++, t: randPart(r), l, r: 0 }; Y.table.push(p); made++; r.ev.push({ e: 'forged', id: p.id, t: p.t, l });
  }
  return made;
}
export function feedForge(r, n = 1e9) {
  const Y = r.yard; if (!Y.built.forge) return 0;
  const room = (YARD_RULES.table - Y.table.length) * YARD_RULES.forgeOre - Y.forgeOre; const k = Math.min(n, Y.carry.ore, Math.max(0, room)); if (k <= 0) return 0;
  Y.carry.ore -= k; Y.forgeOre += k; forgeCook(r); return k;
}
export function takeCrates(r, n = 1e9) { const Y = r.yard; let k = 0; while (k < n && Y.table.length && carried(r) < capOf(r)) { Y.carry.crates.push(Y.table.shift()); k++; } return k; }
export function feedMason(r, n = 1e9) {
  const Y = r.yard; if (!Y.built.mason) return 0; const need = Math.ceil((r.hurt || 0) / YARD_RULES.masonWall); const k = Math.min(n, Y.carry.ore, need); if (k <= 0) return 0;
  Y.carry.ore -= k; r.hurt = Math.max(0, r.hurt - k * YARD_RULES.masonWall); r.wall = r.wallMax - r.hurt; r.ev.push({ e: 'repair', n: k * YARD_RULES.masonWall }); return k;
}
export function deliver(r, n = 1e9) {
  const Y = r.yard; let k = 0;
  while (k < n && Y.carry.crates.length) { const s = r.bench.findIndex(b => !b); if (s < 0) break; const p = Y.carry.crates.shift(); r.bench[s] = p; k++; r.ev.push({ e: 'deliver', id: p.id, t: p.t, slot: s }); }
  return k;
}
export function pay(r, id, n = 1e9) {
  if (!canBuild(r, id)) return 0; const Y = r.yard, cost = YARD[id].cost, paid = Y.paid[id] || 0; const k = Math.min(n, Math.floor(r.gold), cost - paid); if (k <= 0) return 0;
  r.gold -= k; Y.paid[id] = paid + k; if (Y.paid[id] >= cost) { Y.built[id] = 1; delete Y.paid[id]; r.ev.push({ e: 'built', id }); calc(r); } return k;
}
// the Apprentice brings in the loot and feeds the forge from the ore cart
export function helperWork(r) {
  const Y = r.yard; const g = collectLoot(r); if (g) r.ev.push({ e: 'helperGold', gold: g });
  if (Y.built.forge) { const room = Math.max(0, (YARD_RULES.table - Y.table.length) * YARD_RULES.forgeOre - Y.forgeOre), k = Math.min(Y.ore, room); Y.ore -= k; Y.forgeOre += k; forgeCook(r); }
}
