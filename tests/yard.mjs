// The castle yard: walk with the joystick, build the Forge, carry ore, forge a part, deliver it, repair with the Mason. Screenshots at phone sizes.
import { chromium } from 'playwright';
const PORT = process.env.PORT || 8140, OUT = '/home/claude/runeforge/shots';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sizes = JSON.parse(process.env.SIZES || '[[390,844,"p"],[844,390,"l"]]');
for (const [w, h, tag] of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${PORT}/index.html#test`); await p.waitForFunction(() => window.__rf, null, { timeout: 120000 });
  const ok = (c, m) => console.log((c ? 'ok  ' : 'FAIL') + ` ${tag} ${m}`);
  await p.evaluate(() => __rf.newRun('normal', 5)); await p.evaluate(() => __rf.tick(.5)); await p.screenshot({ path: `${OUT}/${tag}_yard.png` });
  // every pad can be reached on foot from the middle of the yard (with collisions, no teleport)
  const unreached = await p.evaluate(() => Object.keys(__rf.YARD).filter(id => id !== 'bounds' && !__rf.world.reach(id, [0, 11.5]) && !__rf.world.reach(id, [__rf.YARD[id].pad[0] * .6, __rf.YARD[id].pad[1] < 10 ? 7.5 : 16.5])));
  ok(!unreached.length, 'every pad can be reached on foot ' + unreached.join(','));
  // walk with the on-screen joystick toward the merchant (left and down the screen)
  const sc = await p.locator('#scene').boundingBox(); const x0 = sc.x + sc.width * .5, y0 = sc.y + sc.height * .6;
  const z0 = await p.evaluate(() => __rf.world.smithPos().x);
  await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x0 - 40, y0 + 10, { steps: 4 }); await p.evaluate(() => __rf.tick(.6)); await p.mouse.up();
  ok(await p.evaluate(x => __rf.world.smithPos().x < x - 1, z0), 'joystick walks the smith');
  // standing on the merchant opens the shop
  await p.evaluate(() => { __rf.walk(-6.2, 9); __rf.tick(.2); }); ok(await p.evaluate(() => document.getElementById('offer').classList.contains('on')), 'the Merchant opens the shop');
  await p.waitForTimeout(600); await p.evaluate(() => __rf.tick(.05)); await p.screenshot({ path: `${OUT}/${tag}_merchant.png` }); await p.click('#closeS');
  // build the forge with gold, carry ore, forge, deliver
  await p.evaluate(() => { __rf.run.gold = 40; __rf.walk(-5.4, 13.6); __rf.tick(1.5); });
  ok(await p.evaluate(() => !!__rf.run.yard.built.forge && __rf.run.gold === 30), 'standing on the pad builds the Forge for 10 gold');
  await p.evaluate(() => { __rf.walk(6.2, 9); __rf.tick(1.2); }); ok(await p.evaluate(() => __rf.run.yard.carry.ore === 4 && __rf.run.yard.ore === 0), 'the smith picks up all 4 ore');
  await p.evaluate(() => __rf.tick(.05)); console.log('context lost?', await p.evaluate(() => __rf.world.R.getContext().isContextLost())); await p.screenshot({ path: `${OUT}/${tag}_carry.png` });
  await p.evaluate(() => { __rf.walk(-5.4, 13.6); __rf.tick(1.2); }); ok(await p.evaluate(() => __rf.run.yard.carry.crates.length === 1 && __rf.run.yard.forgeOre === 1), 'the Forge turns 3 ore into a part and he picks it up');
  await p.evaluate(() => { __rf.walk(-2, 13); __rf.tick(.8); }); await p.screenshot({ path: `${OUT}/${tag}_arrow.png` });
  ok(await p.evaluate(() => __rf.world.goal() === 'ladder'), 'carrying parts, the arrow points to the stairs');
  const nb = await p.evaluate(() => __rf.run.bench.filter(Boolean).length);
  await p.evaluate(() => { __rf.world.reach('ladder', [0, 11.5]); __rf.tick(.6); }); ok(await p.evaluate(n => __rf.run.bench.filter(Boolean).length === n + 1 && !__rf.run.yard.carry.crates.length, nb), 'the part is delivered to the bench at the stairs');
  // mason repairs
  await p.evaluate(() => { const r = __rf.run; r.hurt = 9; __rf.Gm.calc(r); r.yard.carry.ore = 3; r.gold = 20; __rf.walk(5.4, 13.6); __rf.tick(2.5); });
  ok(await p.evaluate(() => !!__rf.run.yard.built.mason && __rf.run.hurt === 0), 'the Mason is built and repairs the wall with ore');
  await p.evaluate(() => { __rf.walk(0, 12); __rf.tick(.8); }); await p.screenshot({ path: `${OUT}/${tag}_built.png` });
  // the wave: loot goes to the chest, then collect it
  await p.click('#go'); await p.evaluate(() => { __rf.tick(.3); }); ok(await p.evaluate(() => __rf.run.phase === 'fight'), 'Start wave works from the yard');
  for (let i = 0; i < 120 && await p.evaluate(() => __rf.run.phase === 'fight'); i++) await p.evaluate(() => { __rf.bot(); __rf.tick(1, 1 / 30, true); });
  ok(await p.evaluate(() => __rf.run.phase === 'forge' && __rf.run.yard.loot > 5), 'after the wave the loot waits in the chest');
  const g = await p.evaluate(() => __rf.run.gold); await p.evaluate(() => { __rf.world.reach('chest', [0, 11.5]); __rf.tick(1.5); });
  ok(await p.evaluate(gg => __rf.run.gold > gg && __rf.run.yard.loot < 1, g), 'the Loot Chest pays out');
  console.log(tag, 'errors:', errs.join(' | ') || 'none'); await ctx.close();
}
await b.close();
