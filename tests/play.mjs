// Plays the built game through real taps and drags: pick, place, merge, scrap, start a wave, aim a Runeshot, pause, save and continue.
import { chromium } from 'playwright';
const PORT = process.env.PORT || 8140;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.goto(`http://localhost:${PORT}/index.html#test`); await p.waitForFunction(() => window.__rf, null, { timeout: 120000 });
const ok = (c, m) => console.log((c ? 'ok  ' : 'FAIL') + ' ' + m);
await p.click('#newB'); await p.waitForTimeout(200);
ok(await p.evaluate(() => __rf.run && __rf.run.phase === 'forge' && !!__rf.run.offer), 'new run starts in the forge with an offer');
await p.click('.card[data-i="1"]'); await p.waitForTimeout(150);
ok(await p.evaluate(() => !__rf.run.offer && __rf.run.bench.filter(Boolean).length === 2), 'picked card goes to the bench');
async function drag(from, to, dx = 0, dy = 0) { const a = await p.locator(from).boundingBox(), c = await p.locator(to).boundingBox(); await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 - 10, { steps: 3 }); await p.mouse.move(c.x + c.width / 2 + dx, c.y + c.height / 2 + dy, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(150); }
// place the scope (bench slot 0) on an empty cell (row 3, col 5)
const n0 = await p.evaluate(() => __rf.run.grid.length);
await drag('.slot[data-i="0"] .part', '#grid .cell:nth-child(24)');
ok(await p.evaluate(n => __rf.run.grid.length === n + 1, n0), 'drag from bench to an empty cell places the part');
// merge: give a Bow Limbs I to the bench and drop it on the grid's Bow Limbs I
await p.evaluate(() => { __rf.run.bench[4] = { id: 999, t: 'limbs', l: 1 }; __rf.layout(); });
const lid = await p.evaluate(() => __rf.run.grid.find(q => q.t === 'limbs').id);
await drag('.slot[data-i="4"] .part', `#grid .part[data-id="${lid}"]`);
ok(await p.evaluate(() => __rf.run.grid.find(q => q.t === 'limbs').l === 2 && !__rf.run.bench[4]), 'dropping on the same part merges to level II');
// scrap
const nb = await p.evaluate(() => __rf.run.bench.filter(Boolean).length);
if (nb) { const i = await p.evaluate(() => __rf.run.bench.findIndex(Boolean)); await drag(`.slot[data-i="${i}"] .part`, '#bin'); ok(await p.evaluate(n => __rf.run.bench.filter(Boolean).length === n - 1, nb), 'dropping on the bin scraps the part'); }
// start the wave
await p.click('#go'); await p.evaluate(() => __rf.tick(8));
ok(await p.evaluate(() => __rf.run.phase === 'fight' && __rf.run.foes.length > 0 && __rf.run.kills >= 0), 'wave runs with skeletons');
// Runeshot: charge it, tap the button, tap the path
await p.evaluate(() => { __rf.run.special = 1; }); await p.evaluate(() => __rf.tick(.05)); await p.click('#shot');
const sc = await p.locator('#scene').boundingBox(); await p.mouse.click(sc.x + sc.width * .5, sc.y + sc.height * .3);
ok(await p.evaluate(() => !!__rf.run.blast && __rf.run.special === 0), 'Runeshot fires where you tap');
await p.evaluate(() => __rf.tick(2)); ok(await p.evaluate(() => !__rf.run.blast), 'Runeshot lands');
// pause
await p.click('#pauseB'); const k0 = await p.evaluate(() => __rf.run.t); await p.evaluate(() => __rf.tick(2)); ok(await p.evaluate(k => __rf.run.t === k, k0), 'pause stops the fight'); await p.click('#resB');
// finish the wave, check the save, reload, continue
for (let i = 0; i < 200 && await p.evaluate(() => __rf.run.phase === 'fight'); i++) await p.evaluate(() => __rf.tick(1, 1 / 30, true));
ok(await p.evaluate(() => __rf.run.phase === 'forge' && __rf.run.wave === 2), 'wave 1 cleared, forge for wave 2');
const g1 = await p.evaluate(() => JSON.stringify(__rf.run.grid));
await p.reload(); await p.waitForFunction(() => window.__rf, null, { timeout: 120000 });
await p.click('#contB'); await p.waitForTimeout(200);
ok(await p.evaluate(g => __rf.run.wave === 2 && JSON.stringify(__rf.run.grid) === g, g1), 'Continue restores wave 2 and the grid');
console.log('errors:', errs.join(' | ') || 'none');
await b.close();
