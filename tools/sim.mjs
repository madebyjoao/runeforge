// Balance sim: a bot plays full runs on each difficulty. RUNS=n SKILL=0..1 node tools/sim.mjs
import { newRun, step } from '../src/game.js';
import { forgeTurn, fightTurn, arrange } from '../src/bot.js';
import { DIFFS, WAVES } from '../src/data.js';
const RUNS = +(process.env.RUNS || 60), SKILL = +(process.env.SKILL ?? 1), DT = 1 / 30;
for (const d of Object.keys(DIFFS)) {
  let wins = 0, waves = 0, wallLeft = 0, time = 0; const lostAt = {}; const hurtBy = Array(WAVES + 1).fill(0);
  for (let i = 0; i < RUNS; i++) {
    const r = newRun(d, 1000 + i * 77); let guard = 0;
    while (r.phase !== 'won' && r.phase !== 'lost' && guard++ < 400000) {
      if (r.phase === 'forge') { forgeTurn(r, SKILL); continue; }
      const w = r.wave, h0 = r.hurt; fightTurn(r, SKILL); step(r, DT); if (r.ev.some(e => e.e === 'gift')) arrange(r, SKILL); r.ev.length = 0; time += DT; if (r.wave !== w || r.phase !== 'fight') hurtBy[w] += 0; hurtBy[w] += r.hurt - h0 > 0 ? r.hurt - h0 : 0;
    }
    if (r.phase === 'won') { wins++; wallLeft += r.wall / r.wallMax; } else lostAt[r.wave] = (lostAt[r.wave] || 0) + 1;
    waves += r.phase === 'won' ? WAVES : r.wave - 1;
  }
  console.log(`${DIFFS[d].n.padEnd(7)} win ${(wins / RUNS * 100).toFixed(0).padStart(3)}%  avg waves cleared ${(waves / RUNS).toFixed(1)}  wall left on wins ${wins ? (wallLeft / wins * 100).toFixed(0) : '-'}%  run ${(time / RUNS / 60).toFixed(1)} min  lost at wave ${JSON.stringify(lostAt)}`);
  console.log(`        wall lost per wave: ${hurtBy.slice(1).map(x => (x / RUNS).toFixed(1)).join(' ')}`);
}
