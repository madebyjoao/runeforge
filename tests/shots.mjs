// Screenshots at phone sizes (portrait and landscape) of home, forge and a fight. Serve dist first: sh tools/serve.sh
import { chromium } from 'playwright';
import fs from 'fs';
const PORT = process.env.PORT || 8140, OUT = '/home/claude/runeforge/shots';
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sizes = JSON.parse(process.env.SIZES || '[[390,844,"p"],[844,390,"l"]]');
for (const [w, h, tag] of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://localhost:${PORT}/index.html#test`); await p.waitForFunction(() => window.__rf, null, { timeout: 120000 });
  await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${tag}_home.png` });
  await p.evaluate(() => __rf.newRun('normal', 5)); await p.evaluate(() => __rf.tick(.3)); await p.waitForTimeout(200);
  await p.screenshot({ path: `${OUT}/${tag}_forge.png` });
  await p.evaluate(() => { __rf.run.gold = 30; __rf.walk(-6.2, 9); __rf.tick(.2); }); await p.screenshot({ path: `${OUT}/${tag}_forge.png` }); await p.click('.card[data-i="0"]'); await p.waitForTimeout(300);
  // mid-drag with the stat preview
  { const a = await p.locator('.slot[data-i="0"] .part').boundingBox(), c = await p.locator('#grid .cell:nth-child(2)').boundingBox(); await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(a.x + 20, a.y - 20, { steps: 3 }); await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2 + 36, { steps: 8 }); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/${tag}_drag.png` }); await p.mouse.up(); await p.waitForTimeout(150); }
  await p.evaluate(() => { document.getElementById('closeS').click(); }); await p.click('#go'); await p.evaluate(() => __rf.tick(14)); await p.waitForTimeout(150); await p.evaluate(() => __rf.tick(.1));
  await p.screenshot({ path: `${OUT}/${tag}_fight.png` });
  // late game look: bot plays to wave 10 quickly, then show the boss
  for (let i = 0; i < 3000; i++) { const s = await p.evaluate(() => { __rf.meta.speed = 1; __rf.bot(); __rf.tick(.5, 1 / 30, true); return __rf.run.wave + __rf.run.phase; }); if (s === '10fight' || s.includes('lost') || s.includes('won')) break; }
  for (let i = 0; i < 28; i++) await p.evaluate(() => { __rf.bot(); __rf.tick(.5, 1 / 30, true); }); await p.evaluate(() => __rf.tick(.2));
  await p.screenshot({ path: `${OUT}/${tag}_boss.png` });
  console.log(tag, w, h, 'wave', await p.evaluate(() => __rf.run.wave + ' ' + __rf.run.phase), 'errors:', errs.join(' | ') || 'none');
  await ctx.close();
}
await b.close();
