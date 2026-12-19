// The Homestead in the browser: walk through the gate, plant, harvest after a wave, buy an animal and decor, fish, play dice, help a visitor.
import { chromium } from 'playwright';
const PORT = process.env.PORT || 8140, OUT = '/home/claude/runeforge/shots';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sizes = JSON.parse(process.env.SIZES || '[[390,844,"p"],[844,390,"l"]]');
for (const [w, h, tag] of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${PORT}/index.html#test`); await p.waitForFunction(() => window.__rf && __rf.world.homeReady(), null, { timeout: 180000 });
  const ok = (c, m) => console.log((c ? 'ok  ' : 'FAIL') + ` ${tag} ${m}`);
  await p.evaluate(() => { __rf.newRun('normal', 5); __rf.meta.coins = 200; __rf.tick(.3); });
  ok(await p.evaluate(() => __rf.world.reach('carpenter', [0, 12])), 'walk from the yard through the gate to the Homestead');
  ok(await p.evaluate(() => { __rf.walk(8, 20); for (let i = 0; i < 90; i++) __rf.world.moveSmith(0, 1, 1 / 30); return __rf.world.smithPos().z < 22.4; }), 'the fence blocks the way except at the gate');
  // plant a carrot
  await p.evaluate(() => { __rf.world.reach('p0', [0, 24]); __rf.tick(.2); }); ok(await p.isVisible('#hs'), 'an empty plot opens the seed list');
  await p.click('#hsL .hi[data-i="0"]'); ok(await p.evaluate(() => __rf.meta.home.plots[0].c === 'carrot'), 'plant a carrot');
  // decor and animals
  await p.evaluate(() => { __rf.world.reach('carpenter', [0, 24]); __rf.tick(.2); }); await p.click('#hsX'); await p.evaluate(() => __rf.tick(.5));
  ok(!(await p.isVisible('#hs')), 'Close on a Homestead sheet stays closed while you stand there');
  await p.evaluate(() => { __rf.walk(0, 26); __rf.tick(.2); __rf.world.reach('carpenter'); __rf.tick(.2); }); await p.click('#hsL .hi[data-i="8"]'); ok(await p.evaluate(() => !!__rf.meta.home.decor.gazebo && __rf.meta.coins === 160), 'buy the gazebo at the Carpenter');
  await p.evaluate(() => { __rf.world.reach('pen', [0, 27]); __rf.tick(.2); }); await p.click('#hsL .hi[data-i="1"]'); ok(await p.evaluate(() => !!__rf.meta.home.animals.cow), 'buy a cow');
  await p.evaluate(() => { __rf.walk(1, 31); __rf.tick(1.2); }); await p.screenshot({ path: `${OUT}/${tag}_home.png` });
  // fishing: cast and reel in at the bite
  await p.evaluate(() => { __rf.world.reach('pond', [0, 33]); __rf.tick(.2); }); ok(await p.isVisible('#fishO'), 'the pond opens fishing');
  await p.click('#reel'); await p.waitForSelector('#bang.on', { timeout: 6000 }); await p.click('#reel'); ok(await p.evaluate(() => __rf.meta.home.inv.fish === 1), 'reeling in at the bite catches a fish');
  await p.click('#reel'); await p.waitForTimeout(200); await p.click('#reel'); ok(await p.evaluate(() => __rf.meta.home.inv.fish === 1 && __rf.meta.home.casts === 1), 'reeling in too soon loses the fish');
  await p.evaluate(() => { __rf.tick(.3); }); await p.screenshot({ path: `${OUT}/${tag}_fish.png` }); await p.click('#fishX');
  // dice
  await p.evaluate(() => { __rf.world.reach('inn', [0, 35]); __rf.tick(.2); }); ok(await p.isVisible('#diceO'), 'the Inn opens the dice game');
  const g0 = await p.evaluate(() => __rf.meta.coins); await p.click('#dBet button[data-w="5"]');
  for (let i = 0; i < 80; i++) { const st = await p.evaluate(() => { const d = document; return d.getElementById('dPlay').style.display !== 'none' && !d.getElementById('dRoll').disabled ? 'me' : d.getElementById('dBet').style.display !== 'none' ? 'done' : 'wait'; }); if (st === 'done') break; if (st === 'me') { const t = await p.evaluate(() => +(/: (\d+)/.exec(document.getElementById('dTurn').textContent) || [0, 0])[1]); if (t >= 12) await p.click('#dHold'); else await p.click('#dRoll'); } await p.waitForTimeout(350); }
  const g1 = await p.evaluate(() => __rf.meta.coins); ok(g1 === g0 + 5 || g1 === g0 - 5, `a dice game pays out or takes the bet (${g0} → ${g1})`); await p.screenshot({ path: `${OUT}/${tag}_dice.png` }); await p.click('#diceX');
  // a day passes: the carrot is ripe; a visitor comes; give
  await p.evaluate(() => { const H = __rf.meta.home; for (let i = 0; i < 6 && !H.visitors.length; i++) __rf.Hm.newDay(H); H.inv = { carrot: 20, corn: 20, pumpkin: 20, milk: 20, wool: 20, fish: 20 }; __rf.walk(0, 34); __rf.tick(4); });
  await p.screenshot({ path: `${OUT}/${tag}_visitor.png` });
  const sh = await p.evaluate(() => __rf.meta.shards); await p.evaluate(() => { __rf.world.reach('v0', [0, 34]); __rf.tick(.2); });
  ok(await p.evaluate(s => __rf.meta.shards > s && !__rf.meta.home.visitors.find(v => v.slot === 0), sh), 'helping a visitor pays rune shards');
  await p.evaluate(() => { __rf.world.reach('p0', [0, 24]); __rf.tick(.2); }); ok(await p.evaluate(() => __rf.meta.home.plots[0].c === null), 'the ripe carrot is harvested by walking onto it');
  console.log(tag, 'errors:', errs.join(' | ') || 'none'); await ctx.close();
}
await b.close();
