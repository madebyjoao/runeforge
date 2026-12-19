// Node checks for v0.6: station levels, workers, the village.
import * as G from '../src/game.js';
import * as Hm from '../src/home.js';
import { LEVELS, YARD } from '../src/data.js';
let bad = 0; const ok = (c, m, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + m, x); if (!c) bad++; };

// levels
let r = G.newRun('normal', 5); r.gold = 500;
G.pay(r, 'forge'); G.pay(r, 'fletch'); G.pay(r, 'pack');
const d1 = r.stats.dmg; ok(G.upCost(r, 'fletch') === LEVELS.fletch.up[0], 'upgrade cost for level II');
ok(G.upgrade(r, 'fletch') && r.yard.built.fletch === 2 && r.stats.dmg > d1, 'Fletcher II raises damage', `${d1} -> ${r.stats.dmg}`);
G.upgrade(r, 'fletch'); ok(r.yard.built.fletch === 3 && !G.upCost(r, 'fletch') && !G.upgrade(r, 'fletch'), 'level III is the top');
G.upgrade(r, 'pack'); ok(G.capOf(r) === 30, 'Backpack II carries 30');
const o0 = r.yard.ore; G.upgrade(r, 'mine'); r.ev = []; r.phase = 'fight'; r.wave = 1;
// skip to the next wave by clearing it
r.queue = []; r.foes = []; G.step(r, .1); ok(r.yard.ore - o0 >= 7, 'Mine II gives 7+ ore a wave', r.yard.ore - o0);
r.hurt = 20; G.pay(r, 'mason'); G.upgrade(r, 'mason'); r.yard.carry.ore = 2; G.feedMason(r, 1); ok(r.hurt === 15, 'Mason II: 1 ore fixes 5 wall', r.hurt);

// old saves: mine2/forge2/fletch2 become level II; the old Apprentice brings a worker
const old = JSON.parse(G.save(G.newRun('normal', 9))); old.yard.built = { chest: 1, ladder: 1, market: 1, mine: 1, mine2: 1, forge: 1, forge2: 1, helper: 1 }; delete old.yard.workers;
const r2 = G.load(JSON.stringify(old)); ok(r2 && r2.yard.built.mine === 2 && r2.yard.built.forge === 2 && !r2.yard.built.mine2 && r2.yard.workers.length === 1, 'old saves move to levels and get a worker');

// workers carry loot, ore and parts
r = G.newRun('normal', 7, {}, { workers: 3 }); r.gold = 200; G.pay(r, 'forge'); G.pay(r, 'helper');
ok(r.yard.workers.length === 1, 'the Lodge comes with a worker');
ok(G.hire(r) && G.hire(r) && r.yard.workers.length === 3 && !G.hireCost(r), 'hire up to the village limit');
r.yard.loot = 12; r.yard.ore = 9; const g0 = r.gold, benchFree0 = r.bench.filter(b => !b).length;
for (let i = 0; i < 30 * 40; i++) G.workTick(r, 1 / 30);
ok(r.gold >= g0 + 12, 'workers bring in the loot', r.gold - g0);
ok(r.yard.ore < 9, 'workers carry ore to the forge', `ore left ${r.yard.ore}, forged ${r.yard.table.length}`);
ok(r.bench.filter(b => !b).length < benchFree0, 'workers take parts up to the ballista', `${benchFree0 - r.bench.filter(b => !b).length} delivered`);
const r1 = G.newRun('normal', 7); r1.gold = 200; G.pay(r1, 'helper'); ok(!G.hireCost(r1), 'without a village only 1 worker');
// save keeps workers
const r3 = G.load(G.save(r)); ok(r3.yard.workers.length === 3 && r3.workMax === 3, 'workers are saved');

// village
const h = Hm.newHome(); ok(Hm.townLevel(h) === 0 && Hm.workersFor(h) === 1, 'empty village: 1 worker');
ok(!Hm.buildHouse(h, 'h1', 100), 'a house needs goods');
h.inv.carrot = 6; ok(Hm.buildHouse(h, 'h1', 100) === 25 && h.inv.carrot === 0 && Hm.workersFor(h) === 2, 'first house: coins + carrots, second worker');
h.inv.pumpkin = 9; h.inv.milk = 9; ok(!Hm.buildHouse(h, 'h3', 999), 'houses go in order');
ok(!Hm.buySupply(h, 'bread', 99), 'the Baker needs village level 2');
h.inv.corn = 4; h.inv.fish = 2; Hm.buildHouse(h, 'h2', 99);
ok(Hm.buySupply(h, 'bread', 99) === 15 && !Hm.buySupply(h, 'bread', 99), 'bread: one per run');
const sup = Hm.takeSupplies(h); ok(sup.gold === 8 && !h.supplies.bread, 'bread is used when a run starts');
const rb = G.newRun('normal', 3, {}, sup); ok(rb.gold === G.newRun('normal', 3).gold + 8 && rb.workMax === 2, 'the run starts with the bread gold and the workers');
const ev = Hm.newDay(h); ok(ev.some(e => e.e === 'rent' && e.coins === 2), 'villagers pay rent each wave');
const L = JSON.parse(JSON.stringify(h)); const h2 = Hm.loadHome(L); ok(Hm.townLevel(h2) === 2, 'village is saved');
ok(YARD.bounds.z1 > Hm.VILLAGE.z1 - .1, 'the village is inside the walk bounds');
process.exit(bad ? 1 : 0);
