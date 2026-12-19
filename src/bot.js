// A simple player for the balance sim and the browser play test. skill 0..1: how well it builds.
import { COLS, ROWS, PARTS, MAXL } from './data.js';
import { fits, place, merge, scrap, pickOffer, skipOffer, canMerge, occ, cellsOf, startWave, fireSpecial, bestBlast, calc } from './game.js';

const PRI = { limbs: 9, great: 10, rack: 9, windlass: 8, gears: 6, rune: 7, banner: 6, scope: 5, tips: 4, stock: 4, coil: 3, brace: 3 };
function value(r, t) { let v = PRI[t]; if (t === 'tips') v += r.stats.crit > 20 ? 4 : 0; if (t === 'stock') v += r.stats.acc < 85 ? 3 : -3; if (t === 'brace') v += r.wall < r.wallMax * .5 ? 6 : 0; if (t === 'rack' && r.stats.bolts >= 4) v -= 5; return v; }

function bestSpot(r, p) {
  let best = null, bs = -1;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (!fits(r, p, x, y)) continue;
    const save = [p.x, p.y]; p.x = x; p.y = y; const o = occ(r, p); let s = 0;
    for (const [cx, cy] of cellsOf(p)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = cx + dx, Y = cy + dy; if (X < 0 || Y < 0 || X >= COLS || Y >= ROWS) continue; const q = o[Y * COLS + X]; if (q && (PARTS[q.t].link === 'touch' || PARTS[p.t].link === 'touch')) s += 2; if (q) s += .2; }
    p.x = save[0]; p.y = save[1];
    if (s > bs) { bs = s; best = [x, y]; }
  }
  return best;
}
export function arrange(r, skill = 1) {
  for (let pass = 0; pass < 6; pass++) {
    let did = false;
    for (const p of r.bench) {
      if (!p) continue;
      const g = r.grid.find(q => canMerge(p, q)); if (g) { merge(r, p, g); did = true; continue; }
      const b = r.bench.find(q => canMerge(p, q)); if (b) { merge(r, p, b); did = true; continue; }
      const s = skill > .5 ? bestSpot(r, p) : firstSpot(r, p); if (s) { place(r, p, s[0], s[1]); did = true; continue; }
    }
    if (!did) break;
  }
  // bench full: drop the least useful piece
  if (r.bench.every(Boolean)) { const w = [...r.bench].sort((a, b) => (value(r, a.t) + a.l * 3) - (value(r, b.t) + b.l * 3))[0]; scrap(r, w); }
  calc(r);
}
function firstSpot(r, p) { for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (fits(r, p, x, y)) return [x, y]; return null; }
export function forgeTurn(r, skill = 1) {
  arrange(r, skill);
  if (r.offer) {
    let bi = 0, bv = -99; r.offer.forEach((o, i) => { let v = value(r, o.t) + o.l * 4 + (r.grid.some(q => q.t === o.t && q.l === o.l) || r.bench.some(q => q && q.t === o.t && q.l === o.l) ? 5 : 0) + (skill < 1 ? (r.R() - .5) * 8 * (1 - skill) : 0); if (v > bv) { bv = v; bi = i; } });
    if (!pickOffer(r, bi)) skipOffer(r);
  }
  arrange(r, skill); startWave(r);
}
export function fightTurn(r, skill = 1) {
  if (r.special >= 1 && !r.blast) { const f = bestBlast(r); if (f && f.z > -32 + (1 - skill) * 20) fireSpecial(r, f.x, f.z + f.sp * .5); }
}
