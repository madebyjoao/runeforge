// Balance sim: a bot plays full runs. RUNS=n SKILL=0..1 UP=1 (all Workshop) REGION=id|all FRAME=id LEGEND=1..5 node tools/sim.mjs
import { newRun, step } from '../src/game.js';
import { forgeTurn, fightTurn } from '../src/bot.js';
import { DIFFS, WAVES, REGIONS } from '../src/data.js';
const RUNS = +(process.env.RUNS || 40), SKILL = +(process.env.SKILL ?? 1), DT = 1 / 30, FRAME = process.env.FRAME || 'classic';
const UP = process.env.UP ? { chest: 3, stone: 3, bench: 2, haggle: 1, runeS: 1, wide: 1, tall: 1 } : {};
const regions = !process.env.REGION || process.env.REGION === 'all' ? REGIONS.map(r => r.id) : process.env.REGION.split(',');
const diffs = process.env.LEGEND ? ['legend'] : ['easy', 'normal', 'hard'];
console.log(`frame ${FRAME}, skill ${SKILL}${process.env.UP ? ', all Workshop upgrades' : ''}${process.env.LEGEND ? ', Legend ' + process.env.LEGEND : ''}`);
for (const reg of regions) {
  const row = [];
  for (const d of diffs) {
    let wins = 0, waves = 0, stars = 0;
    for (let i = 0; i < RUNS; i++) {
      const r = newRun(d, 1000 + i * 77, UP, { region: reg, frame: FRAME, legend: +process.env.LEGEND || 1 }); let guard = 0;
      while (r.phase !== 'won' && r.phase !== 'lost' && guard++ < 400000) { if (r.phase === 'forge') { forgeTurn(r, SKILL); continue; } fightTurn(r, SKILL); step(r, DT); r.ev.length = 0; }
      if (r.phase === 'won') { wins++; const k = r.wall / r.wallMax; stars += 1 + (k >= .5) + (k >= .9); } waves += r.phase === 'won' ? WAVES : r.wave - 1;
    }
    row.push(`${DIFFS[d].n} ${(wins / RUNS * 100).toFixed(0).padStart(3)}% (${(waves / RUNS).toFixed(1)} waves, ${wins ? (stars / wins).toFixed(1) : '-'} stars)`);
  }
  console.log(reg.padEnd(10), row.join('   '));
}
