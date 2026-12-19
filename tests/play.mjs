// Plays the built game through real taps and drags: pick, place, merge, scrap, start a wave, aim a Runeshot, pause, save and continue.
import { chromium } from 'playwright';
const PORT = process.env.PORT || 8140;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.goto(`http://localhost:${PORT}/index.html#test`); await p.waitForFunction(() => window.__rf, null, { timeout: 120000 });
const ok = (c, m) => console.log((c ? 'ok  ' : 'FAIL') + ' ' + m);
await p.click('#playB'); await p.waitForTimeout(200); await p.click('#marchB'); await p.waitForTimeout(200);
ok(await p.evaluate(() => !document.body.classList.contains('panelon')), 'the parts panel starts hidden');
await p.click('#partsB'); await p.waitForTimeout(300); ok(await p.isVisible('#grid'), 'the Parts button opens the grid');
await p.click('#panelX'); await p.waitForTimeout(300); ok(!(await p.isVisible('#grid')), 'the close button hides it');
ok(await p.evaluate(() => __rf.run && __rf.run.phase === 'forge' && __rf.run.shop.length === 4), 'new run starts in the forge with a shop');
await p.evaluate(() => { __rf.run.gold = 60; });
await p.evaluate(() => { __rf.walk(-6.2, 9); __rf.tick(.2); });
const g0 = await p.evaluate(() => __rf.run.gold); await p.click('.card[data-i="1"]'); await p.waitForTimeout(150);
ok(await p.evaluate(g => __rf.run.shop[1].sold && __rf.run.gold === g - __rf.run.shop[1].price && __rf.run.bench.filter(Boolean).length === 1, g0), 'buying a card pays gold and puts it on the bench');
const s0 = await p.evaluate(() => JSON.stringify(__rf.run.shop)); await p.click('#rerollB'); await p.waitForTimeout(100);
ok(await p.evaluate(s => JSON.stringify(__rf.run.shop) !== s && __rf.run.rr === 2, s0), 'reroll makes a new shop and costs more next time');
await p.evaluate(() => { __rf.run.bench[0] = { id: 900, t: 'scope', l: 1, r: 0 }; __rf.layout(); });
async function drag(from, to, dx = 0, dy = 0) { const a = await p.locator(from).boundingBox(), c = await p.locator(to).boundingBox(); await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 - 10, { steps: 3 }); await p.mouse.move(c.x + c.width / 2 + dx, c.y + c.height / 2 + dy, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(150); }
// place the scope (bench slot 0) on an empty cell (row 3, col 5)
const n0 = await p.evaluate(() => __rf.run.grid.length);
await drag('.slot[data-i="0"] .part', '#grid .cell:nth-child(24)');
ok(await p.evaluate(n => __rf.run.grid.length === n + 1, n0), 'drag from bench to an empty cell places the part');
// merge: give a Bow Limbs I to the bench and drop it on the grid's Bow Limbs I
await p.evaluate(() => { __rf.run.bench[4] = { id: 999, t: 'limbs', l: 1, r: 0 }; __rf.layout(); });
const lid = await p.evaluate(() => __rf.run.grid.find(q => q.t === 'limbs').id);
await drag('.slot[data-i="4"] .part', `#grid .part[data-id="${lid}"]`);
ok(await p.evaluate(() => __rf.run.grid.find(q => q.t === 'limbs').l === 2 && !__rf.run.bench[4]), 'dropping on the same part merges to level II');
// rotate: double tap the windlass on the grid
const w0 = await p.evaluate(() => __rf.run.grid.find(q => q.t === 'windlass').r); const wid = await p.evaluate(() => __rf.run.grid.find(q => q.t === 'windlass').id);
await p.click(`#grid .part[data-id="${wid}"]`); await p.waitForTimeout(60); await p.click(`#grid .part[data-id="${wid}"]`); await p.waitForTimeout(100);
ok(await p.evaluate(w => __rf.run.grid.find(q => q.t === 'windlass').r !== w, w0), 'double tap turns a part');
// combo: put a Gear Train next to the Windlass
await p.evaluate(() => { const r = __rf.run; const g = { id: 950, t: 'gears', l: 1, r: 0 }; r.bench[3] = g; for (let y = 0; y < r.rows; y++) for (let x = 0; x < r.cols; x++) if (!r.grid.includes(g) && __rf.Gm.fits(r, g, x, y)) { const save = __rf.Gm.place(r, g, x, y); if (!r.combos.includes('clock')) { r.grid = r.grid.filter(q => q !== g); r.bench[3] = g; } } __rf.layout(); });
ok(await p.evaluate(() => __rf.run.combos.includes('clock') && __rf.meta.found.clock === 1), 'Gear Train touching Windlass makes the Clockwork combo and it goes in the book');
// scrap sells
const nb = await p.evaluate(() => __rf.run.bench.filter(Boolean).length), gb = await p.evaluate(() => __rf.run.gold);
if (nb) { const i = await p.evaluate(() => __rf.run.bench.findIndex(Boolean)); await drag(`.slot[data-i="${i}"] .part`, '#bin'); ok(await p.evaluate(([n, g]) => __rf.run.bench.filter(Boolean).length === n - 1 && __rf.run.gold > g, [nb, gb]), 'dropping on the bin sells the part'); }
// start the wave
await p.evaluate(() => { document.getElementById('closeS').click(); }); await p.click('#go'); await p.evaluate(() => __rf.tick(8));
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
// endless after a win, Workshop purchase
await p.evaluate(() => { __rf.run.wave = 10; __rf.run.phase = 'won'; __rf.run.ev.push({ e: 'won' }); __rf.tick(.05); }); await p.waitForTimeout(1500);
ok(await p.isVisible('#endlessB'), 'victory offers endless'); await p.click('#endlessB'); await p.waitForTimeout(200);
ok(await p.evaluate(() => __rf.run.endless && __rf.run.wave === 11 && __rf.run.phase === 'forge'), 'endless continues on wave 11');
await p.click('#homeB').catch(() => {}); await p.evaluate(() => { document.querySelectorAll('.ov').forEach(o => o.classList.remove('on')); __rf.meta.shards = 20; __rf.home(); }); await p.click('#wsB'); await p.click('#wsL button[data-u="chest"]');
ok(await p.evaluate(() => __rf.meta.up.chest === 1 && __rf.meta.shards === 12), 'Workshop upgrade bought with shards'); await p.click('#wsX');
await p.click('#bookB'); ok(await p.evaluate(() => document.querySelectorAll('#bookL .li').length > 10), 'book lists combos and parts'); await p.click('#bookX');
console.log('errors:', errs.join(' | ') || 'none');
await b.close();
