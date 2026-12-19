// Node checks for the Homestead rules: days, garden, animals, visitors, fishing, dice.
import * as H from '../src/home.js';
const ok = (c, m) => console.log((c ? 'ok  ' : 'FAIL') + ' ' + m);
const h = H.newHome();
ok(H.plant(h, 0, 'carrot') && H.plant(h, 1, 'corn') && !H.plant(h, 2, 'carrot'), 'plant on open plots only');
H.newDay(h); ok(!!H.harvest(h, 0) && h.inv.carrot === 3 && h.seeds.carrot === 3 && !H.harvest(h, 1), 'carrot ripe after 1 day, corn not yet');
H.newDay(h); ok(H.harvest(h, 1)?.n === 3 && h.inv.corn === 3, 'corn ripe after 2 days');
h.animals.cow = 1; H.newDay(h); ok(h.pen.milk === 1 && h.inv.corn === 2, 'the cow eats corn and gives milk');
let vis = 0; for (let i = 0; i < 30; i++) { const ev = H.newDay(h); vis += ev.filter(e => e.e === 'visitor').length; } ok(vis >= 5 && h.visitors.length <= H.maxVisitors(h), `visitors come (${vis} in 30 days) and stay under the cap`);
h.inv = { carrot: 99, corn: 99, pumpkin: 99, milk: 99, wool: 99, fish: 99 }; const v = h.visitors[0]; const r = v && H.give(h, v.id); ok(!v || (r.gold > 0 && r.shards >= 1), 'giving a request pays gold and shards');
const counts = {}; for (let i = 0; i < 5000; i++) { const f = H.rollFish(h); counts[f.id] = (counts[f.id] || 0) + 1; } ok(counts.tetra > counts.koi && counts.koi > counts.angler, 'rare fish are rare ' + JSON.stringify(counts));
// dice: a player who holds at 12 vs the Apprentice
let won = 0; const N = 4000; let s = 1; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
for (let i = 0; i < N; i++) { const g = H.newDice(5, i % 2 ? 'me' : 'ai'); let guard = 0; while (!g.over && guard++ < 1000) { if (g.who === 'me') { if (g.turn >= 12) H.hold(g); else H.diceRoll(g, rnd); } else { if (H.aiWantsHold(g) && g.turn) H.hold(g); else H.diceRoll(g, rnd); } } if (g.over === 'me') won++; }
ok(won / N > .4 && won / N < .6, `dice is close to fair for a sensible player (${(won / N * 100).toFixed(0)}% wins)`);
