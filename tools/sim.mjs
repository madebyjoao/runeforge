// Balance sim: a bot plays full runs on each difficulty. RUNS=n SKILL=0..1 UP=1 (all Workshop upgrades) node tools/sim.mjs
import { newRun, step } from '../src/game.js';
import { forgeTurn, fightTurn, arrange } from '../src/bot.js';
import { DIFFS, WAVES, COMBOS } from '../src/data.js';
const RUNS = +(process.env.RUNS || 60), SKILL = +(process.env.SKILL ?? 1), DT = 1 / 30;
const UP = process.env.UP ? { chest: 3, stone: 3, bench: 2, haggle: 1, runeS: 1, wide: 1, tall: 1 } : {};
for (const d of Object.keys(DIFFS)) {
  let wins = 0, waves = 0, wallLeft = 0, time = 0, gold = 0, tot = 0; const lostAt = {}, combos = {};
  for (let i = 0; i < RUNS; i++) {
    const r = newRun(d, 1000 + i * 77, UP); let guard = 0, g0 = r.gold, earned = 0;
    while (r.phase !== 'won' && r.phase !== 'lost' && guard++ < 400000) {
      if (r.phase === 'forge') { forgeTurn(r, SKILL); g0 = r.gold + r.yard.loot; continue; }
      fightTurn(r, SKILL); step(r, DT); r.ev.length = 0; time += DT; const gg = r.gold + r.yard.loot; if (gg > g0) { earned += gg - g0; } g0 = gg;
    }
    for (const c of r.combos) combos[c] = (combos[c] || 0) + 1; gold += r.gold; tot += earned;
    if (r.phase === 'won') { wins++; wallLeft += r.wall / r.wallMax; } else lostAt[r.wave] = (lostAt[r.wave] || 0) + 1;
    waves += r.phase === 'won' ? WAVES : r.wave - 1;
  }
  console.log(`${DIFFS[d].n.padEnd(7)} win ${(wins / RUNS * 100).toFixed(0).padStart(3)}%  waves ${(waves / RUNS).toFixed(1)}  wall left on wins ${wins ? (wallLeft / wins * 100).toFixed(0) : '-'}%  run ${(time / RUNS / 60).toFixed(1)} min  gold earned ${(tot / RUNS).toFixed(0)} left ${(gold / RUNS).toFixed(0)}  lost at ${JSON.stringify(lostAt)}  combos at end ${JSON.stringify(combos)}`);
}
