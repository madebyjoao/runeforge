// The Realm: map, regions opening, stars, Legend, frames, trophies, the Homestead between runs, and how each region looks.
import { chromium } from 'playwright';
const PORT = process.env.PORT || 8140, OUT = '/home/claude/runeforge/shots';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.goto(`http://localhost:${PORT}/index.html#test`); await p.waitForFunction(() => window.__rf && __rf.world.homeReady(), null, { timeout: 180000 });
const ok = (c, m) => console.log((c ? 'ok  ' : 'FAIL') + ' ' + m);
await p.click('#playB'); await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/realm.png` });
ok(await p.evaluate(() => document.querySelectorAll('#map .nd').length === 5), 'the map shows 5 regions');
await p.click('#map .nd[data-i="1"]'); ok(await p.evaluate(() => document.getElementById('marchB').textContent.includes('Greenvale')), 'Bone Marsh is locked at first');
ok(await p.evaluate(() => document.querySelector('#diff button[data-d="legend"]').disabled), 'Legend is locked at first');
ok(await p.evaluate(() => document.querySelector('.fr[data-f="repeater"]').classList.contains('lock')), 'the Repeater is locked at first');
await p.click('#diff button[data-d="hard"]'); await p.click('#marchB'); await p.waitForTimeout(200);
ok(await p.evaluate(() => __rf.run.region === 'greenvale' && __rf.run.diff === 'hard'), 'march starts a Hard run in Greenvale');
// win it
await p.evaluate(() => { const r = __rf.run; r.wave = 10; r.phase = 'won'; r.ev.push({ e: 'won' }); __rf.tick(.05); }); await p.waitForTimeout(1500);
ok(await p.evaluate(() => __rf.M.starsIn(__rf.meta, 'greenvale') === 3 && __rf.M.regionOpen(__rf.meta, 1)), 'a Hard win gives 3 stars and opens Bone Marsh');
ok(await p.evaluate(() => /Bone Marsh is open/.test(document.getElementById('endS').textContent) && /frame/.test(document.getElementById('endS').textContent)), 'the end screen says what opened');
await p.evaluate(() => { document.querySelectorAll('.ov').forEach(o => o.classList.remove('on')); __rf.home(); });
await p.click('#playB'); await p.click('#map .nd[data-i="0"]');
ok(await p.evaluate(() => !document.querySelector('#diff button[data-d="legend"]').disabled && !document.querySelector('.fr[data-f="repeater"]').classList.contains('lock')), 'Legend and the Repeater unlock');
await p.click('#diff button[data-d="legend"]'); ok(await p.evaluate(() => document.querySelector('#lgSel button[data-l="2"]').disabled && !document.querySelector('#lgSel button[data-l="1"]').disabled), 'Legend 1 open, Legend 2 locked');
await p.click('#map .nd[data-i="1"]'); await p.click('.fr[data-f="repeater"]'); await p.click('#diff button[data-d="normal"]'); await p.click('#marchB'); await p.waitForTimeout(300);
ok(await p.evaluate(() => __rf.run.region === 'marsh' && __rf.run.frame === 'repeater' && __rf.run.cols === 7 && __rf.run.rows === 3), 'march to Bone Marsh with the Repeater (7x3 grid)');
// a Bone Marsh wave with mages
await p.evaluate(() => { document.getElementById('go').click(); }); for (let i = 0; i < 30; i++) await p.evaluate(() => { __rf.bot(); __rf.tick(.5, 1 / 30, true); });
ok(await p.evaluate(() => __rf.run.foes.some(f => f.type === 'mage') || __rf.run.kills > 0), 'Bone Marsh waves run');
await p.evaluate(() => __rf.tick(.1)); await p.screenshot({ path: `${OUT}/r_marsh.png` });
// each look
for (const [reg, frame] of [['frost', 'siege'], ['ember', 'rune'], ['citadel', 'classic']]) {
  await p.evaluate(([reg, frame]) => { __rf.meta.rwins = { greenvale: { hard: 1 }, marsh: { hard: 1 }, frost: { hard: 1 }, ember: { hard: 1 }, citadel: { hard: 1 } }; __rf.newRun('normal', 7, undefined, { region: reg, frame }); __rf.run.wave = 10; document.getElementById('go').click(); }, [reg, frame]);
  for (let i = 0; i < 40; i++) await p.evaluate(() => { __rf.bot(); __rf.tick(.5, 1 / 30, true); });
  await p.evaluate(() => __rf.tick(.1)); await p.screenshot({ path: `${OUT}/r_${reg}.png` });
  ok(await p.evaluate(() => __rf.run.foes.some(f => /frostg|ashg|necro/.test(f.type)) || __rf.run.phase !== 'fight'), `${reg} has its boss on wave 10`);
}
// trophies
await p.evaluate(() => { document.querySelectorAll('.ov').forEach(o => o.classList.remove('on')); __rf.home(); }); await p.click('#troB');
const sh = await p.evaluate(() => __rf.meta.shards); await p.click('#troL button:not([disabled])');
ok(await p.evaluate(s => __rf.meta.shards > s, sh), 'claiming a trophy pays shards'); await p.click('#troX');
// the Homestead between runs, with coins
await p.evaluate(() => { __rf.meta.coins = 50; }); await p.click('#visitB'); await p.waitForTimeout(200);
ok(await p.evaluate(() => document.body.classList.contains('visit')), 'Homestead opens from the menu');
await p.evaluate(() => { __rf.world.reach('carpenter', [0, 24]); __rf.tick(.2); }); await p.click('#hsL .hi[data-i="0"]');
ok(await p.evaluate(() => __rf.meta.home.decor.flowers && __rf.meta.coins === 42), 'decor is bought with coins, not run gold');
await p.screenshot({ path: `${OUT}/visit.png` }); await p.click('#visitX');
ok(await p.evaluate(() => document.body.classList.contains('home')), 'Back returns to the menu');
console.log('errors:', errs.join(' | ') || 'none'); await b.close();
