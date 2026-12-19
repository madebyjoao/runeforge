// v0.6 in the browser: upgrade a station, hire workers and watch them carry, build houses in the village, buy bread.
import { chromium } from 'playwright';
const PORT = process.env.PORT || 8140, OUT = '/home/claude/runeforge/shots';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sizes = JSON.parse(process.env.SIZES || '[[390,844,"p"],[844,390,"l"]]');
let fails = 0;
for (const [w, h, tag] of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(150000);
  await p.goto(`http://localhost:${PORT}/index.html#test`); await p.waitForFunction(() => window.__rf && __rf.world.homeReady(), null, { timeout: 180000 });
  const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ` ${tag} ${m}`); if (!c) fails++; };
  // the village first: build two houses, so runs get 3 workers... (2 houses = 2 workers, 3 houses = 3)
  await p.evaluate(() => { __rf.newRun('normal', 5); __rf.meta.coins = 400; Object.assign(__rf.meta.home.inv, { carrot: 9, corn: 6, fish: 4, pumpkin: 4, milk: 3 }); __rf.tick(.3); });
  ok(await p.evaluate(() => __rf.world.reach('builder', [0, 40])), 'walk through the back gate into the village');
  await p.evaluate(() => __rf.tick(.2)); ok(await p.isVisible('#hs'), 'the Builder opens the house list');
  await p.click('#hsL .hi[data-i="0"]'); ok(await p.evaluate(() => __rf.meta.home.houses.h1 === 1 && __rf.meta.coins === 375), 'build the first cottage');
  await p.evaluate(() => { __rf.walk(-2.2, 46); __rf.tick(.3); __rf.world.reach('builder'); __rf.tick(.2); }); await p.click('#hsL .hi[data-i="1"]'); await p.evaluate(() => { __rf.walk(-2.2, 46); __rf.tick(.3); __rf.world.reach('builder'); __rf.tick(.2); }); await p.click('#hsL .hi[data-i="2"]');
  ok(await p.evaluate(() => Object.keys(__rf.meta.home.houses).length === 3), 'build three houses in order');
  await p.evaluate(() => { __rf.walk(0, 48); __rf.tick(.3); __rf.world.reach('bread'); __rf.tick(.2); }); ok(await p.isVisible('#hs'), 'the Baker stall opens at village level 2');
  await p.click('#hsL .hi[data-i="0"]'); ok(await p.evaluate(() => __rf.meta.home.supplies.bread === 1), 'buy bread for the next run');
  await p.click('#hsX'); await p.evaluate(() => { __rf.walk(0, 49); for (let i = 0; i < 60; i++) __rf.tick(1 / 30); __rf.tick(2); }); await p.screenshot({ path: `${OUT}/${tag}_village.png` });
  // a run with workers: the run gets the bread and 3 workers
  await p.evaluate(() => { __rf.home(); }); await p.evaluate(() => __rf.tick(.2));
  const g = await p.evaluate(() => { const r0 = __rf.Gm.newRun('normal', 11); return r0.gold; });
  await p.click('#playB'); await p.waitForTimeout(300); await p.click('#marchB'); await p.waitForTimeout(300); if ((await p.textContent('#marchB')).includes('again')) await p.click('#marchB'); await p.waitForTimeout(300); await p.evaluate(() => __rf.tick(.3));
  ok(await p.evaluate((g0) => __rf.run.gold === g0 + 8 && __rf.run.workMax === 3 && !__rf.meta.home.supplies.bread, g), 'the run starts with bread gold and room for 3 workers');
  await p.evaluate(() => { const r = __rf.run; r.gold = 300; __rf.Gm.pay(r, 'forge'); __rf.Gm.pay(r, 'fletch'); __rf.tick(.1); });
  ok(await p.evaluate(() => __rf.world.reach('fletch', [0, 12])), 'the built Fletcher keeps its pad for upgrades');
  await p.evaluate(() => __rf.tick(.2)); ok(await p.isVisible('#actB') && (await p.textContent('#actB')).includes('Upgrade to II'), 'standing there shows Upgrade');
  await p.screenshot({ path: `${OUT}/${tag}_upgrade.png` });
  await p.click('#actB'); ok(await p.evaluate(() => __rf.run.yard.built.fletch === 2), 'tap Upgrade: Fletcher II');
  await p.evaluate(() => { __rf.world.reach('helper', [0, 16]); __rf.tick(.2); }); await p.evaluate(() => { for (let i = 0; i < 40; i++) __rf.tick(1 / 30); });
  ok(await p.evaluate(() => __rf.run.yard.built.helper === 1 && __rf.run.yard.workers.length === 1), 'building the Lodge brings a worker');
  await p.evaluate(() => __rf.tick(.1)); ok(await p.isVisible('#actB') && (await p.textContent('#actB')).includes('Hire'), 'the Lodge shows Hire');
  await p.click('#actB'); await p.evaluate(() => __rf.tick(.1)); await p.click('#actB');
  ok(await p.evaluate(() => __rf.run.yard.workers.length === 3), 'hire two more workers');
  await p.evaluate(() => __rf.tick(.1)); ok(!(await p.isVisible('#actB')), 'Hire goes away at the village limit');
  await p.evaluate(() => { const r = __rf.run; r.yard.loot = 20; r.yard.ore = 12; __rf.walk(0, 12); for (let i = 0; i < 75; i++) __rf.tick(1 / 30); });
  await p.screenshot({ path: `${OUT}/${tag}_workers.png` });
  const t0 = await p.evaluate(() => ({ g: __rf.run.gold, b: __rf.run.bench.filter(Boolean).length }));
  await p.evaluate(() => { for (let i = 0; i < 30 * 30; i++) __rf.tick(1 / 30); });
  const t1 = await p.evaluate(() => ({ g: __rf.run.gold, b: __rf.run.bench.filter(Boolean).length, ore: __rf.run.yard.ore, loot: __rf.run.yard.loot }));
  ok(t1.g > t0.g && t1.loot < 1, `workers brought the loot (+${t1.g - t0.g})`); ok(t1.ore < 12 && t1.b > t0.b, `workers fed the forge and delivered parts (${t1.b - t0.b} parts)`);
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await ctx.close();
}
await b.close(); process.exit(fails ? 1 : 0);
