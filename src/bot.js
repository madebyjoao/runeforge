// A simple player for the balance sim and the browser play test. skill 0..1: how well it builds and shops.
import { PARTS, COMBOS } from './data.js';
import { fits, place, merge, scrap, canMerge, occ, cellsOf, shapeOf, startWave, fireSpecial, bestBlast, calc, buy, reroll, rerollCost, sellOf, collectLoot, takeOre, feedForge, takeCrates, feedMason, deliver, pay, canBuild, carried, upCost, upgrade } from './game.js';
import { YARD } from './data.js';

const PRI = { limbs: 9, great: 10, rack: 9, windlass: 8, gears: 6, rune: 7, banner: 6, scope: 5, tips: 4, stock: 4, coil: 3, brace: 3, bodkin: 5, ember: 6, frost: 5 };
function value(r, t) {
  let v = PRI[t]; const s = r.stats;
  if (t === 'tips') v += s.crit > 20 ? 4 : 0; if (t === 'stock') v += s.acc < 85 ? 3 : -3; if (t === 'brace') v += r.wall < r.wallMax * .5 ? 6 : 0;
  if (t === 'rack' && s.bolts >= 4) v -= 5; if (t === 'bodkin') v += r.wave >= 4 && s.pierce < 10 ? 3 : -2; if (t === 'frost' && s.slow >= 40) v -= 4;
  if (COMBOS.some(c => (c.a === t && r.grid.some(q => q.t === c.b)) || (c.b === t && r.grid.some(q => q.t === c.a)))) v += 2;
  return v;
}
function bestSpot(r, p) {
  let best = null, bs = -1;
  for (let rot = 0; rot < 4; rot++) for (let y = 0; y < r.rows; y++) for (let x = 0; x < r.cols; x++) {
    if (!fits(r, p, x, y, rot)) continue;
    const q0 = { ...p, x, y, r: rot }, o = occ(r, p); let s = 0;
    for (const [cx, cy] of cellsOf(q0)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = cx + dx, Y = cy + dy; if (X < 0 || Y < 0 || X >= r.cols || Y >= r.rows) continue; const q = o[Y * r.cols + X]; if (!q) continue; s += .2; if (PARTS[q.t].link === 'touch' || PARTS[p.t].link === 'touch') s += 2; if (COMBOS.some(c => (c.a === p.t && c.b === q.t) || (c.b === p.t && c.a === q.t))) s += 3; }
    s -= (x + y) * .01; if (s > bs) { bs = s; best = [x, y, rot]; }
  }
  return best;
}
function firstSpot(r, p) { for (let y = 0; y < r.rows; y++) for (let x = 0; x < r.cols; x++) if (fits(r, p, x, y)) return [x, y, p.r]; return null; }
export function arrange(r, skill = 1) {
  for (let pass = 0; pass < 8; pass++) {
    let did = false;
    for (const p of r.bench) {
      if (!p) continue;
      const g = r.grid.find(q => canMerge(p, q)); if (g) { merge(r, p, g); did = true; continue; }
      const b = r.bench.find(q => canMerge(p, q)); if (b) { merge(r, p, b); did = true; continue; }
      const s = skill > .5 ? bestSpot(r, p) : firstSpot(r, p); if (s) { p.r = s[2]; place(r, p, s[0], s[1]); did = true; continue; }
    }
    if (!did) break;
  }
  const n = r.bench.filter(Boolean).length; if (n >= r.bench.length - 1 && n) { const w = r.bench.filter(Boolean).sort((a, b) => (value(r, a.t) + a.l * 3) - (value(r, b.t) + b.l * 3))[0]; scrap(r, w); }
  calc(r);
}
function shop(r, skill) {
  for (let tries = 0; tries < 6; tries++) {
    const items = r.shop.map((it, i) => ({ it, i })).filter(o => !o.it.sold && o.it.price <= r.gold);
    const score = (it) => value(r, it.t) + it.l * 4 + (r.grid.some(q => q.t === it.t && q.l === it.l) || r.bench.some(q => q && q.t === it.t && q.l === it.l) ? 5 : 0) + (skill < 1 ? (r.R() - .5) * 8 * (1 - skill) : 0);
    items.sort((a, b) => score(b.it) - score(a.it));
    if (items.length && score(items[0].it) > 6) { if (buy(r, items[0].i) === 'full') { arrange(r, skill); if (buy(r, items[0].i) !== 'ok') break; } arrange(r, skill); continue; }
    if (r.gold - rerollCost(r) >= 6 && skill > .3) { reroll(r); continue; }
    break;
  }
}
const BUILD = ['forge', 'mason', 'pack', 'fletch', '+mine', 'altar', '+forge', 'helper', '+fletch', '+mason', '+altar', '+mine', '+fletch', '+forge', '+altar', '+pack'];
// the yard: no walking time in the sim, so do every job
export function yardTurn(r, skill = 1) {
  collectLoot(r);
  for (const id of BUILD) { if (id[0] === '+') { const c = upCost(r, id.slice(1)); if (!c) continue; if (r.gold >= c + (skill < .5 ? 0 : 3)) upgrade(r, id.slice(1)); break; } if (!canBuild(r, id)) continue; if (id === 'mason' && r.wall > r.wallMax * .8 && r.wave < 5) continue; if (r.gold >= YARD[id].cost + (skill < .5 ? 0 : 3)) pay(r, id); break; }
  for (let i = 0; i < 20; i++) {
    takeOre(r); if (r.wall < r.wallMax * .75) feedMason(r); feedForge(r); takeCrates(r); deliver(r); arrange(r, skill);
    if (!r.yard.ore && !r.yard.table.length) break;
    if (carried(r) && !r.yard.carry.crates.length && !r.yard.built.forge && !r.yard.built.mason) break;
  }
}
export function forgeTurn(r, skill = 1) { yardTurn(r, skill); arrange(r, skill); shop(r, skill); arrange(r, skill); startWave(r); }
export function fightTurn(r, skill = 1) {
  if (r.special >= 1 && !r.blast) { const f = bestBlast(r); if (f && f.z > -32 + (1 - skill) * 20) fireSpecial(r, f.x, f.z + f.sp * .5); }
}
