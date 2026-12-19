// Runeforge: screens, the parts grid, the shop, input, saves, Workshop, Book, updates.
import { VERSION, WAVES, ROM, SHAPES, PARTS, COMBOS, STATS, DIFFS, ENEMIES, MAXL, WORKSHOP, WIN_SHARDS, YARD } from './data.js';
import * as Gm from './game.js';
import { forgeTurn, fightTurn, arrange } from './bot.js';
import { loadModels, makeWorld } from './world.js';
import { sfx, unlock, setSound } from './audio.js';
import { ICON, SICON } from './icons.js';

const $ = (id) => document.getElementById(id);
const TEST = location.hash.includes('test');
const RUN_KEY = 'runeforge.run.v1', META_KEY = 'runeforge.meta.v1';
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };
let meta = { v: 1, diff: 'normal', wins: {}, best: {}, hints: {}, sound: 1, q: 'high', speed: 1, shards: 0, up: {}, found: {}, seen: {}, endless: {} };
try { const m = JSON.parse(store.get(META_KEY)); if (m && m.v === 1) meta = { ...meta, ...m }; } catch (e) { }
for (const k of ['wins', 'best', 'hints', 'up', 'found', 'seen', 'endless']) meta[k] = meta[k] || {};
const saveMeta = () => store.set(META_KEY, JSON.stringify(meta));
setSound(!!meta.sound);

let run = null, world = null, screen = 'load', paused = false, pendingReload = false;
$('wallIc').innerHTML = SICON.wall; $('pauseIc').innerHTML = SICON.pause; $('binIc').innerHTML = SICON.bin; $('goldIc').innerHTML = SICON.gold; $('ver').textContent = 'Version ' + VERSION;

/* ---------------- screens ---------------- */
function setScreen(s) { screen = s; document.body.classList.toggle('run', s === 'run'); document.body.classList.toggle('home', s === 'home'); setView(); layout(); }
function setView() { const v = screen !== 'run' ? 'home' : run && run.phase === 'forge' ? 'yard' : 'run'; document.body.classList.toggle('yardv', v === 'yard'); if (world) world.setView(v); }
function showHome() {
  if (pendingReload) { location.reload(); return; }
  setScreen('home'); hideShop(); closeOv(); if (world) world.clearMobs();
  const saved = store.get(RUN_KEY); const r = saved && Gm.load(saved);
  $('contB').disabled = !r; $('contB').style.opacity = r ? 1 : .45; $('contS').textContent = r ? `${DIFFS[r.diff].n}, wave ${r.wave}${r.endless ? ' (endless)' : ''}` : 'No run saved';
  $('wsS').textContent = meta.shards + ' shards'; const nf = Object.keys(meta.found).length; $('bookS').textContent = `${nf}/${COMBOS.length} combos`;
  drawDiff(); newArmed = false; $('newB').textContent = 'New run';
}
function drawDiff() { $('diff').innerHTML = Object.entries(DIFFS).map(([k, d]) => `<button data-d="${k}" class="${meta.diff === k ? 'on' : ''}">${d.n}<small>${meta.endless[k] ? 'Best wave ' + meta.endless[k] : meta.wins[k] ? 'Won ' + meta.wins[k] + (meta.wins[k] > 1 ? ' times' : ' time') : meta.best[k] ? 'Best wave ' + meta.best[k] : ' '}</small></button>`).join(''); }
$('diff').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; meta.diff = b.dataset.d; saveMeta(); drawDiff(); sfx.click(); });
let newArmed = false;
$('newB').onclick = () => { unlock(); if (store.get(RUN_KEY) && !newArmed) { newArmed = true; $('newB').textContent = 'Tap again to replace your run'; return; } startRun(Gm.newRun(meta.diff, undefined, meta.up)); };
$('contB').onclick = () => { unlock(); const r = Gm.load(store.get(RUN_KEY)); if (r) startRun(r); };
let knownCombos = new Set();
function startRun(r) {
  run = r; paused = false; world.clearMobs(); knownCombos = new Set(run.combos); world.setSmith(0, 7.2); setScreen('run'); world.snapCam(); world.applyParts(run); drawPanel(); refreshPhase(); saveRun(); markSeen();
  if (run.wave === 1 && run.phase === 'forge') hint('walk', 'Hold and drag on the yard to walk. Visit the Merchant to buy parts.');
}
function saveRun() { if (run && run.phase === 'forge') store.set(RUN_KEY, Gm.save(run)); }
function markSeen() { let ch = false; for (const p of [...run.grid, ...run.bench]) if (p && !meta.seen[p.t]) { meta.seen[p.t] = 1; ch = true; } if (ch) saveMeta(); }

/* ---------------- HUD ---------------- */
function refreshPhase() {
  const f = run.phase === 'forge';
  $('shot').style.display = f ? 'none' : ''; $('speed').style.display = f ? 'none' : '';
  hideShop(); setView(); $('go').textContent = `Start wave ${run.wave}`; hud();
}
let lastWall = -1, lastGold = -1;
function hud() {
  $('waveN').textContent = run.wave; $('waveOf').textContent = run.endless ? '' : '/' + WAVES;
  const w = Math.ceil(run.wall); $('wallN').textContent = innerWidth > 440 ? w + '/' + run.wallMax : w; $('wallBar').firstChild.style.width = (run.wall / run.wallMax * 100) + '%';
  if (lastWall >= 0 && w < lastWall) { const c = $('wallC'); c.classList.remove('hurt'); void c.offsetWidth; c.classList.add('hurt'); } lastWall = w;
  const g = Math.floor(run.gold); $('goldN').textContent = g; if (lastGold >= 0 && g > lastGold) { const c = $('goldC'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } lastGold = g;
  const sh = $('shot'); const k = run.special; $('shotRing').style.strokeDashoffset = 226 * (1 - k); sh.classList.toggle('ready', k >= 1 && !aiming); sh.classList.toggle('aim', aiming);
  const boss = run.foes.find(f => ENEMIES[f.type].boss && f.state !== 'dead');
  $('boss').classList.toggle('on', !!boss); if (boss) { $('bossN').textContent = ENEMIES[boss.type].n; $('bossBar').style.width = (boss.hp / boss.max * 100) + '%'; }
  $('speed').textContent = meta.speed + 'x'; $('speed').classList.toggle('on', meta.speed > 1);
}
let toastT = 0; function toast(t, ms = 1800) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }
let banT = 0; function banner(b, s) { const e = $('banner'); e.querySelector('b').textContent = b; e.querySelector('small').textContent = s || ''; e.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => e.classList.remove('on'), 1700); }
function hint(key, text) { if (meta.hints[key]) return; meta.hints[key] = 1; saveMeta(); $('hint').textContent = text; toast(text, 3800); }
$('speed').onclick = () => { meta.speed = meta.speed === 1 ? 2 : meta.speed === 2 ? 3 : 1; saveMeta(); hud(); sfx.click(); };
$('pauseB').onclick = () => openPause();
let aiming = false;
$('shot').onclick = () => { unlock(); if (run.special < 1) { toast('Runeshot is still charging'); return; } aiming = !aiming; $('aimTip').classList.toggle('on', aiming); world.setAim(false); hud(); };
$('scene').addEventListener('pointerdown', (e) => { if (!aiming || screen !== 'run' || e.target.closest('button')) return; const p = world.pick(e.clientX, e.clientY); if (p) world.setAim(true, p); });
$('scene').addEventListener('pointermove', (e) => { if (!aiming || !e.buttons) return; const p = world.pick(e.clientX, e.clientY); if (p) world.setAim(true, p); });
$('scene').addEventListener('pointerup', (e) => { if (!aiming || e.target.closest('button')) return; const p = world.pick(e.clientX, e.clientY); if (!p) return; if (Gm.fireSpecial(run, p.x, p.z)) { aiming = false; $('aimTip').classList.remove('on'); world.setAim(false); sfx.launch(); hud(); } });

/* ---------------- the shop ---------------- */
const coin = `<svg viewBox="0 0 24 24">${SICON.gold}</svg>`;
function showShop() {
  $('offer').classList.add('on'); document.body.classList.add('shopon'); const full = run.bench.every(Boolean);
  $('cards').innerHTML = run.shop.map((c, i) => { const d = PARTS[c.t], poor = !c.sold && c.price > run.gold;
    return `<button class="card${c.sold ? ' sold' : ''}${poor ? ' poor' : ''}" data-i="${i}"><span class="lvb">${ROM[c.l]}</span><span class="pv">${miniShape(c.t, PARTS[c.t].sh === 'O1' ? 22 : SHAPES[PARTS[c.t].sh].length > 2 ? 12 : 15)}</span><span class="cx"><b>${d.n}</b><small>${d.txt(Gm.partValue(c))}</small></span><span class="pr">${c.sold ? 'Bought' : coin + c.price}</span></button>`; }).join('');
  $('full').textContent = full ? 'Your bench is full. Place, merge or scrap a part to buy more.' : '';
  const rc = Gm.rerollCost(run); $('rerollB').innerHTML = `Reroll <small>${rc ? rc + ' gold' : 'free'}</small>`; $('rerollB').style.opacity = run.gold >= rc ? 1 : .5;
  $('goB').textContent = `Start wave ${run.wave}`;
}
function hideShop() { $('offer').classList.remove('on'); document.body.classList.remove('shopon'); }
$('closeS').onclick = () => { hideShop(); shopClosedAt = 'market'; };
let shopClosedAt = null;
$('cards').addEventListener('click', (e) => {
  const b = e.target.closest('.card'); if (!b) return; unlock(); const res = Gm.buy(run, +b.dataset.i);
  if (res === 'ok') { const p = run.bench.find(q => q && q.id === run.nid - 1); flushEvents(); drawPanel(p && p.id); showShop(); saveRun(); markSeen(); hint('drag', 'Drag parts onto the grid. Double tap a part to turn it.'); }
  else { sfx.no(); toast(res === 'gold' ? 'Not enough gold' : res === 'full' ? 'Your bench is full' : 'Already bought'); }
});
$('rerollB').onclick = () => { unlock(); if (Gm.reroll(run)) { sfx.click(); showShop(); hud(); saveRun(); } else { sfx.no(); toast('Not enough gold'); } };
const go = () => { unlock(); if (run.phase !== 'forge') return; Gm.startWave(run); hideShop(); flushEvents(); refreshPhase(); joyEnd(); };
$('goB').onclick = go; $('go').onclick = go;
function miniShape(t, cs) { const d = PARTS[t], sh = SHAPES[d.sh]; const w = Math.max(...sh.map(c => c[0])) + 1, h = Math.max(...sh.map(c => c[1])) + 1, g = 2;
  return `<svg width="${w * (cs + g)}" height="${h * (cs + g)}" viewBox="0 0 ${w * (cs + g)} ${h * (cs + g)}">${sh.map(([x, y]) => `<rect x="${x * (cs + g)}" y="${y * (cs + g)}" width="${cs}" height="${cs}" rx="3" fill="${d.bg}" stroke="rgba(255,232,180,.5)"/>`).join('')}<svg x="${(w * (cs + g) - cs * 1.6) / 2}" y="${(h * (cs + g) - cs * 1.6) / 2}" width="${cs * 1.6}" height="${cs * 1.6}" viewBox="0 0 100 100">${ICON[t]}</svg></svg>`; }

/* ---------------- the parts grid ---------------- */
let CS = 50; const GAP = 5; const grid = $('grid'), bench = $('bench');
function layout() {
  if (screen !== 'run' || !run) return; const land = innerWidth > innerHeight; const C = run.cols, Rw = run.rows; const pw = $('panel').clientWidth - 20 - 12;
  let cs = Math.floor((pw - GAP * (C - 1)) / C);
  if (land) cs = Math.min(cs, Math.floor((innerHeight - 220 - GAP * (Rw - 1)) / Rw)); else cs = Math.min(cs, Math.floor((innerHeight * .29 - GAP * (Rw - 1)) / Rw));
  CS = Math.max(30, Math.min(60, cs)); grid.style.width = (C * CS + (C - 1) * GAP) + 'px'; grid.style.height = (Rw * CS + (Rw - 1) * GAP) + 'px';
  bench.style.gridTemplateColumns = `repeat(${run.bench.length},minmax(0,1fr))`; drawPanel();
}
addEventListener('resize', layout);
const cellXY = (x, y) => [x * (CS + GAP), y * (CS + GAP)];
function shade(hex, a) { const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = n >> 8 & 255, b = n & 255; const f = c => Math.round(a > 0 ? c + (255 - c) * a : c * (1 + a)); return `rgb(${f(r)},${f(g)},${f(b)})`; }
function partEl(p, cs = CS) {
  const d = PARTS[p.t], sh = Gm.shapeOf(p); const w = Math.max(...sh.map(c => c[0])) + 1, h = Math.max(...sh.map(c => c[1])) + 1; const has = (x, y) => sh.some(c => c[0] === x && c[1] === y);
  const el = document.createElement('div'); el.className = 'part' + (d.link ? ' linker' : ''); el.style.width = (w * cs + (w - 1) * GAP) + 'px'; el.style.height = (h * cs + (h - 1) * GAP) + 'px'; el.style.setProperty('--a', (.3 + p.l * .14).toFixed(2));
  const lit = `linear-gradient(160deg,${shade(d.bg, .35)},${d.bg} 55%,${shade(d.bg, -.35)})`; let html = '';
  for (const [cx, cy] of sh) html += `<div class="t" style="left:${cx * (cs + GAP)}px;top:${cy * (cs + GAP)}px;width:${cs}px;height:${cs}px;background:${lit}"></div>`;
  for (const [ax, ay] of sh) { if (has(ax + 1, ay)) html += `<div class="j" style="left:${ax * (cs + GAP) + cs - 6}px;top:${ay * (cs + GAP) + 8}px;width:${GAP + 12}px;height:${cs - 16}px;background:${d.bg}"></div>`; if (has(ax, ay + 1)) html += `<div class="j" style="left:${ax * (cs + GAP) + 8}px;top:${ay * (cs + GAP) + cs - 6}px;width:${cs - 16}px;height:${GAP + 12}px;background:${d.bg}"></div>`; }
  // the icon sits on the cell with most neighbours (the middle of T and L shapes), or the centre of a full rectangle
  const full = sh.length === w * h; let ix, iy, isz;
  if (full) { isz = Math.min(w, h) * cs * .78 + (w > 1 && h > 1 ? cs * .25 : 0); ix = (w * cs + (w - 1) * GAP) / 2; iy = (h * cs + (h - 1) * GAP) / 2; }
  else { const c = sh.reduce((a, q) => { const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => has(q[0] + dx, q[1] + dy)).length; return n > a.n ? { q, n } : a; }, { q: sh[0], n: -1 }).q; isz = cs * .82; ix = c[0] * (cs + GAP) + cs / 2; iy = c[1] * (cs + GAP) + cs / 2; }
  html += `<svg class="ic" viewBox="0 0 100 100" width="${isz}" height="${isz}" style="left:${ix - isz / 2}px;top:${iy - isz / 2}px">${ICON[p.t]}</svg>`;
  const last = sh.reduce((a, c) => (c[1] > a[1] || (c[1] === a[1] && c[0] > a[0])) ? c : a, sh[0]);
  html += `<div class="lv" style="left:${last[0] * (cs + GAP) + cs - 24}px;top:${last[1] * (cs + GAP) + cs - 18}px">${ROM[p.l]}</div>`;
  if (run && run.boost && run.boost[p.id] > 0 && run.grid.includes(p)) { const f = sh[0]; html += `<div class="bo" style="left:${f[0] * (cs + GAP) + 3}px;top:${f[1] * (cs + GAP) + 3}px">+${Math.round(run.boost[p.id] * 100)}%</div>`; }
  el.innerHTML = html; el._w = w; el._h = h; return el;
}
let cells = [];
function drawPanel(popId) {
  if (!run) return; grid.innerHTML = ''; cells = []; const C = run.cols;
  for (let y = 0; y < run.rows; y++) for (let x = 0; x < C; x++) { const c = document.createElement('div'); c.className = 'cell'; const [l, t] = cellXY(x, y); c.style.cssText = `left:${l}px;top:${t}px;width:${CS}px;height:${CS}px`; grid.appendChild(c); cells.push(c); }
  for (const p of run.grid) { const el = partEl(p); const [l, t] = cellXY(p.x, p.y); el.style.left = l + 'px'; el.style.top = t + 'px'; el.dataset.id = p.id; if (p.id === popId) el.classList.add('pop'); grid.appendChild(el); bind(el, p); }
  bench.innerHTML = ''; run.bench.forEach((p, i) => { const s = document.createElement('div'); s.className = 'slot'; s.dataset.i = i; bench.appendChild(s); if (!p) return;
    const el = partEl(p); s.appendChild(el); const fitIt = () => { const sw = s.clientWidth - 8, k = Math.min(1, sw / Math.max(el.offsetWidth, el.offsetHeight)); el.style.transform = `translate(-50%,-50%) scale(${k})`; }; fitIt(); requestAnimationFrame(fitIt);
    el.dataset.id = p.id; if (p.id === popId) { el.classList.add('pop'); s.classList.add('new'); } bind(el, p); });
  drawStats(); checkCombos(); world && world.applyParts(run);
  if (run.phase === 'forge' && $('offer').classList.contains('on')) showShop();
}
function checkCombos() {
  const now = new Set(run.combos); $('combos').textContent = run.combos.length ? 'Combos: ' + run.combos.map(id => COMBOS.find(c => c.id === id).n).join(', ') : '';
  for (const id of now) if (!knownCombos.has(id)) { const c = COMBOS.find(q => q.id === id); const isNew = !meta.found[id]; meta.found[id] = 1; saveMeta(); sfx.merge(); banner(isNew ? 'New combo' : 'Combo', `${c.n}: ${c.txt}`); }
  knownCombos = now;
}
let lastStats = null;
const fmtStat = (k, s) => k === 'rate' ? s.rate.toFixed(2) + '/s' : k === 'acc' || k === 'crit' ? Math.round(s[k]) + '%' : String(Math.round(s[k]));
function drawStats(pre) {
  const s = run.stats, box = $('stats');
  if (!box.children.length) box.innerHTML = STATS.map(([k, l]) => `<div class="st" data-k="${k}"><svg viewBox="0 0 24 24">${SICON[k]}</svg><b></b><small>${l}</small><i></i></div>`).join('');
  for (const [k] of STATS) { const el = box.querySelector(`[data-k="${k}"]`), b = el.querySelector('b'), i = el.querySelector('i'); b.textContent = fmtStat(k, s);
    if (!pre && lastStats && s[k] > lastStats[k] + 1e-6) { b.classList.add('pop'); setTimeout(() => b.classList.remove('pop'), 450); }
    const dv = pre ? pre[k] - s[k] : 0; if (Math.abs(dv) > (k === 'rate' ? .004 : .4)) { i.textContent = (dv > 0 ? '+' : '') + (k === 'rate' ? dv.toFixed(2) : Math.round(dv)); i.className = dv < 0 ? 'neg' : ''; } else i.textContent = ''; }
  if (!pre) lastStats = { ...s }; hud();
}
$('stats').addEventListener('click', () => { const s = run.stats; tipAt($('stats'), `Damage ${s.dmg}, ${s.rate.toFixed(2)} shots a second`, `Crit ${Math.round(s.crit)}% for ${Math.round(s.critd)}% damage${s.pierce ? `, ignores ${Math.round(s.pierce)} armour` : ''}`, [s.burn ? `Burn ${Math.round(s.burn)} a second` : '', s.slow ? `Slow ${Math.round(s.slow)}%` : '', `Runeshot ${Math.round(s.dmg * 6 * (1 + s.spec / 100))} in an area`].filter(Boolean).join(', ')); });

let drag = null, lastTap = { id: 0, t: 0 };
function bind(el, p) { el.addEventListener('pointerdown', (e) => { if (drag || paused) return; e.preventDefault(); unlock(); drag = { p, el, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, pid: e.pointerId }; }); }
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.pid) return; const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.moved) { if (Math.hypot(dx, dy) < 7) return; drag.moved = true; hideTip(); const g = partEl(drag.p); g.classList.add('ghost'); document.body.appendChild(g); drag.ghost = g; drag.offX = g._w * (CS + GAP) / 2 - GAP / 2; drag.offY = g._h * (CS + GAP) / 2 - GAP / 2 + (e.pointerType === 'mouse' ? 0 : 36); drag.el.classList.add('lift'); }
  drag.ghost.style.left = (e.clientX - drag.offX) + 'px'; drag.ghost.style.top = (e.clientY - drag.offY) + 'px'; evalDrop(e.clientX, e.clientY, false);
});
addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.pid) return;
  if (!drag.moved) { const p = drag.p, el = drag.el; drag = null; const now = performance.now();
    if (lastTap.id === p.id && now - lastTap.t < 350) { lastTap = { id: 0, t: 0 }; hideTip(); if (Gm.rotate(run, p)) { sfx.place(); drawPanel(p.id); saveRun(); } else { sfx.no(); toast('No room to turn it here'); } }
    else { lastTap = { id: p.id, t: now }; showTip(p, el); }
    return; }
  evalDrop(e.clientX, e.clientY, true);
});
addEventListener('pointercancel', () => { if (drag) { drag.ghost && drag.ghost.remove(); drag = null; drawPanel(); } });
function clearHL() { cells.forEach(c => c.classList.remove('ok', 'bad')); grid.querySelectorAll('.part.mt').forEach(e => e.classList.remove('mt')); bench.querySelectorAll('.slot.ok').forEach(e => e.classList.remove('ok')); $('bin').classList.remove('ok'); }
let lastAct = '';
function evalDrop(px, py, commit) {
  const p = drag.p; clearHL(); const C = run.cols, Rw = run.rows;
  const g = drag.ghost.getBoundingClientRect(), gr = grid.getBoundingClientRect();
  const ax = Math.round((g.left - gr.left) / (CS + GAP)), ay = Math.round((g.top - gr.top) / (CS + GAP));
  const br = $('lower').getBoundingClientRect(), bn = $('bin').getBoundingClientRect(); let act = null;
  if (px > bn.left - 4 && py > br.top - 8) { act = { k: 'scrap' }; $('bin').classList.add('ok'); }
  else if (py > br.top - 8 && py < br.bottom + 14) {
    const slots = [...bench.children]; let bi = -1, bd = 1e9; slots.forEach((s, i) => { const r = s.getBoundingClientRect(), d = Math.abs(px - (r.left + r.width / 2)); if (d < bd) { bd = d; bi = i; } });
    const q = run.bench[bi]; if (Gm.canMerge(p, q)) { act = { k: 'merge', q }; slots[bi].classList.add('ok'); } else if (!q || q === p) { act = { k: 'bench', bi }; slots[bi].classList.add('ok'); }
  } else {
    const sh = Gm.shapeOf(p), o = Gm.occ(run, p); let tgt = null;
    for (const [cx, cy] of sh) { const X = ax + cx, Y = ay + cy; if (X >= 0 && Y >= 0 && X < C && Y < Rw) { const q = o[Y * C + X]; if (Gm.canMerge(p, q)) { tgt = q; break; } } }
    if (tgt) { act = { k: 'merge', q: tgt }; grid.querySelector(`.part[data-id="${tgt.id}"]`)?.classList.add('mt'); }
    else if (sh.some(([cx, cy]) => { const X = ax + cx, Y = ay + cy; return X >= 0 && Y >= 0 && X < C && Y < Rw; })) {
      const ok = Gm.fits(run, p, ax, ay); for (const [cx, cy] of sh) { const X = ax + cx, Y = ay + cy; if (X >= 0 && Y >= 0 && X < C && Y < Rw) cells[Y * C + X].classList.add(ok ? 'ok' : 'bad'); } if (ok) act = { k: 'place', x: ax, y: ay };
    }
  }
  if (!commit) { // stat preview while dragging
    const key = act ? act.k + (act.q?.id || '') + (act.x ?? '') + ',' + (act.y ?? '') + (act.bi ?? '') : ''; if (key === lastAct) return; lastAct = key;
    if (!act || act.k === 'bench' && !run.grid.includes(p)) { drawStats(); return; }
    const c = Gm.preview(run, (c, m) => { const P = m(p); if (act.k === 'merge') { c.grid = c.grid.filter(q => q !== P); const i = c.bench.indexOf(P); if (i >= 0) c.bench[i] = null; m(act.q).l++; } else if (act.k === 'place') { c.grid = c.grid.filter(q => q !== P); const i = c.bench.indexOf(P); if (i >= 0) c.bench[i] = null; P.x = act.x; P.y = act.y; c.grid.push(P); } else { c.grid = c.grid.filter(q => q !== P); } });
    drawStats(c.stats); return;
  }
  lastAct = ''; clearHL(); drag.ghost.remove(); drag = null;
  let pop = null;
  if (!act) { drawPanel(); return; }
  if (act.k === 'merge') { Gm.merge(run, p, act.q); pop = act.q.id; }
  else if (act.k === 'place') { Gm.place(run, p, act.x, act.y); pop = p.id; sfx.place(); world.onEvent({ e: 'place' }); if (PARTS[p.t].link) hint('link', PARTS[p.t].link === 'touch' ? 'Rune Stones boost every part they touch' : 'War Banners boost every part in their rows'); else if (run.grid.length >= 4) hint('merge', 'Tip: drop a part on the same part at the same level to merge it. Some parts make combos when they touch.'); }
  else if (act.k === 'bench') { Gm.toBench(run, p, act.bi); pop = run.bench[act.bi]?.id; sfx.click(); }
  else if (act.k === 'scrap') { const v = Gm.sellOf(p); Gm.scrap(run, p); sfx.coin(); toast(`${PARTS[p.t].n} sold for ${v} gold`); }
  flushEvents(); drawPanel(pop); saveRun();
}
function tipAt(el, a, b, c) { const r = el.getBoundingClientRect(), t = $('tip'); t.innerHTML = `${a}${b ? `<small>${b}</small>` : ''}${c ? `<em>${c}</em>` : ''}`; t.style.left = Math.max(120, Math.min(innerWidth - 120, r.left + r.width / 2)) + 'px'; t.style.top = (r.top - 6) + 'px'; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(hideTip, 2600); }
function showTip(p, el) { const d = PARTS[p.t], bo = run.grid.includes(p) ? run.boost[p.id] || 0 : 0; const combo = COMBOS.filter(c => c.a === p.t || c.b === p.t).filter(c => meta.found[c.id]).map(c => c.n);
  tipAt(el, `${d.n} · level ${ROM[p.l]}`, d.txt(Gm.partValue(p, bo)), [bo > 0 ? `Boosted ${Math.round(bo * 100)}% by its links` : '', combo.length ? 'Combos: ' + combo.join(', ') : '', 'Double tap to turn, sells for ' + Gm.sellOf(p)].filter(Boolean).join('. ')); sfx.click(); }
function hideTip() { $('tip').classList.remove('on'); }

/* ---------------- events from the run ---------------- */
function flushEvents() {
  for (const e of run.ev) {
    world.onEvent(e, run);
    if (e.e === 'shot') sfx.shot(); else if (e.e === 'hit') { if (e.kind !== 'burn') sfx.hit(e.crit); } else if (e.e === 'miss' && !e.late) sfx.miss(); else if (e.e === 'kill') sfx.kill();
    else if (e.e === 'merge') { sfx.merge(); toast(`${PARTS[e.t].n} merged to level ${ROM[e.l]}`); }
    else if (e.e === 'buy') sfx.coin();
    else if (e.e === 'built') { sfx.merge(); banner(YARD[e.id].n, YARD[e.id].txt || ''); world.yardEvent('built', e.id); drawStats(); }
    else if (e.e === 'forged') { sfx.place(); world.yardEvent('forged'); toast(`Forged: ${PARTS[e.t].n}${e.l > 1 ? ' level ' + ROM[e.l] : ''}`); }
    else if (e.e === 'deliver') { drawPanel(e.id); }
    else if (e.e === 'repair') { hud(); }
    else if (e.e === 'bank') toast(`${e.gold} gold from the Loot Chest was added`);
    else if (e.e === 'helperGold') toast(`Your Apprentice brought in ${e.gold} gold`);
    else if (e.e === 'wave') { sfx.horn(); banner(`Wave ${e.n}`, e.n === WAVES ? 'The Grave Colossus is coming' : e.n === 5 ? 'A Bone Captain leads this one' : e.n === 4 ? 'Armoured warriors: Bodkin Heads cut through armour' : e.n > WAVES && e.n % 5 === 0 ? 'A Grave Colossus is coming' : ''); }
    else if (e.e === 'boom') sfx.boom();
    else if (e.e === 'cleared') { sfx.cleared(); if (!(e.n === WAVES && !run.endless)) banner('Wave held', `+${e.gold} gold. The wall is repaired a little`); }
    else if (e.e === 'won') endRun(true); else if (e.e === 'lost') endRun(false);
  }
  run.ev.length = 0;
}
function shardsFor(r, won) { const held = won && !r.endless ? WAVES : r.wave - 1; return held * DIFFS[r.diff].shards + (won && !r.endless ? WIN_SHARDS[r.diff] : 0); }
let paidWaves = 0;
function endRun(won) {
  const d = run.diff; aiming = false; $('aimTip').classList.remove('on');
  // shards: endless runs already got paid for waves 1-10 when they were won
  const held = won ? WAVES : run.wave - 1; let sh = won ? shardsFor(run, true) : Math.max(0, held - (run.endless ? WAVES : 0)) * DIFFS[d].shards;
  meta.shards += sh; meta.best[d] = Math.max(meta.best[d] || 0, held);
  if (run.endless) meta.endless[d] = Math.max(meta.endless[d] || 0, held);
  if (won) meta.wins[d] = (meta.wins[d] || 0) + 1; saveMeta();
  store.del(RUN_KEY);
  won ? sfx.win() : sfx.lose();
  setTimeout(() => {
    $('endH').textContent = won ? 'Victory' : 'The wall fell'; $('endP').textContent = won ? `Greenvale is safe on ${DIFFS[d].n}.` : run.endless ? `Your endless run ended on wave ${run.wave}.` : `The dead broke through on wave ${run.wave}.`;
    $('endW').textContent = held; $('endK').textContent = run.kills; $('endS').textContent = sh ? `+${sh} rune shards for the Workshop` : '';
    $('endlessB').style.display = won ? '' : 'none'; $('endO').classList.add('on');
  }, won ? 1200 : 900);
}
$('endlessB').onclick = () => { $('endO').classList.remove('on'); Gm.goEndless(run); refreshPhase(); drawPanel(); saveRun(); banner('Endless', 'How long can the wall hold?'); };
$('againB').onclick = () => { $('endO').classList.remove('on'); store.del(RUN_KEY); startRun(Gm.newRun(run.diff, undefined, meta.up)); };
$('homeB').onclick = () => { $('endO').classList.remove('on'); if (run.phase === 'won') store.del(RUN_KEY); showHome(); };

/* ---------------- Workshop and Book ---------------- */
function drawWorkshop() {
  $('shN').textContent = meta.shards;
  $('wsL').innerHTML = WORKSHOP.map(u => { const lv = meta.up[u.id] || 0, max = lv >= u.max, cost = u.cost[lv];
    return `<div class="li"><div class="tx"><b>${u.n}${u.max > 1 ? ` ${lv}/${u.max}` : lv ? ' (owned)' : ''}</b><small>${u.txt}</small></div><button data-u="${u.id}" ${max || meta.shards < cost ? 'disabled' : ''}>${max ? 'Done' : cost + ' shards'}</button></div>`; }).join('') + '<p style="font-size:12px">Upgrades start with your next new run.</p>';
}
$('wsL').addEventListener('click', (e) => { const b = e.target.closest('button[data-u]'); if (!b || b.disabled) return; const u = WORKSHOP.find(q => q.id === b.dataset.u), lv = meta.up[u.id] || 0; if (lv >= u.max || meta.shards < u.cost[lv]) return; meta.shards -= u.cost[lv]; meta.up[u.id] = lv + 1; saveMeta(); sfx.merge(); drawWorkshop(); showHome(); $('wsO').classList.add('on'); });
$('wsB').onclick = () => { drawWorkshop(); $('wsO').classList.add('on'); sfx.click(); };
$('wsX').onclick = () => { $('wsO').classList.remove('on'); showHome(); };
function drawBook() {
  const ic = (t) => `<span class="ic2" style="background:${PARTS[t].bg}"><svg viewBox="0 0 100 100" width="32" height="32">${ICON[t]}</svg></span>`;
  $('bookL').innerHTML = `<h4>Combos ${Object.keys(meta.found).length}/${COMBOS.length}</h4>` + COMBOS.map(c => meta.found[c.id] ? `<div class="li">${ic(c.a)}${ic(c.b)}<div class="tx"><b>${c.n}</b><small>${PARTS[c.a].n} touching ${PARTS[c.b].n}: ${c.txt}</small></div></div>` : `<div class="li un"><span class="ic2" style="background:#333">?</span><div class="tx"><b>Unknown combo</b><small>Try putting different parts side by side</small></div></div>`).join('')
    + `<h4>Parts ${Object.keys(meta.seen).length}/${Object.keys(PARTS).length}</h4>` + Object.keys(PARTS).map(t => meta.seen[t] ? `<div class="li">${ic(t)}<div class="tx"><b>${PARTS[t].n}</b><small>${PARTS[t].txt(Gm.partValue({ t, l: 1 }))} at level I</small></div></div>` : `<div class="li un"><span class="ic2" style="background:#333">?</span><div class="tx"><b>Not found yet</b><small>Look for it in the shop</small></div></div>`).join('');
}
$('bookB').onclick = () => { drawBook(); $('bookO').classList.add('on'); sfx.click(); };
$('bookX').onclick = () => $('bookO').classList.remove('on');

/* ---------------- pause and settings ---------------- */
function openPause() { if (screen !== 'run') return; paused = true; $('pauseO').classList.add('on'); drawToggles(); }
function closeOv() { paused = false; document.querySelectorAll('.ov').forEach(o => o.classList.remove('on')); }
$('resB').onclick = () => closeOv();
$('quitB').onclick = () => { closeOv(); showHome(); };
function drawToggles() { for (const id of ['sndT', 'sndT2']) $(id).querySelector('b').textContent = meta.sound ? 'On' : 'Off'; for (const id of ['qT', 'qT2']) $(id).querySelector('b').textContent = meta.q === 'high' ? 'High' : 'Low'; }
const togSnd = () => { meta.sound = meta.sound ? 0 : 1; setSound(!!meta.sound); saveMeta(); drawToggles(); unlock(); sfx.click(); };
const togQ = () => { meta.q = meta.q === 'high' ? 'low' : 'high'; saveMeta(); drawToggles(); $('qNote').textContent = 'Graphics change the next time the game opens.'; toast('Graphics change the next time the game opens'); };
$('sndT').onclick = togSnd; $('sndT2').onclick = togSnd; $('qT').onclick = togQ; $('qT2').onclick = togQ;
$('setB').onclick = () => { $('setO').classList.add('on'); $('qNote').textContent = ''; drawToggles(); };
$('setX').onclick = () => $('setO').classList.remove('on');

/* ---------------- the castle yard ---------------- */
let joy = null, padT = 0, lastPad = null, yardSave = 0, fullT = 0;
const joyEl = $('joy');
function joyEnd() { joy = null; joyEl.classList.remove('on'); }
$('scene').addEventListener('pointerdown', (e) => { if (screen !== 'run' || run?.phase !== 'forge' || paused || e.target.closest('button,.card,#offer')) return; unlock(); const r = $('scene').getBoundingClientRect(); joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, vx: 0, vz: 0 }; joyEl.style.left = (e.clientX - r.left) + 'px'; joyEl.style.top = (e.clientY - r.top) + 'px'; joyEl.firstChild.style.transform = ''; joyEl.classList.add('on'); });
addEventListener('pointermove', (e) => { if (!joy || e.pointerId !== joy.id) return; let dx = e.clientX - joy.x0, dy = e.clientY - joy.y0; const d = Math.hypot(dx, dy), m = 44; if (d > m) { dx *= m / d; dy *= m / d; } joyEl.firstChild.style.transform = `translate(${dx}px,${dy}px)`; const k = d < 6 ? 0 : Math.min(1, d / m); joy.vx = d ? dx / Math.min(d, m) * k : 0; joy.vz = d ? dy / Math.min(d, m) * k : 0; });
addEventListener('pointerup', (e) => { if (joy && e.pointerId === joy.id) joyEnd(); });
addEventListener('pointercancel', () => joyEnd());
function yardTick(dt) {
  const v = joy || { vx: 0, vz: 0 }; if (paused) return; world.moveSmith(v.vx, v.vz, dt);
  const id = world.atPad(), Y = run.yard; if (id !== lastPad) { padT = .12; if (lastPad === 'market' && $('offer').classList.contains('on')) hideShop(); if (id !== 'market') shopClosedAt = null; lastPad = id; if (id === 'market' && shopClosedAt !== 'market') { showShop(); sfx.click(); hint('shop', 'Buy parts here. They go to your bench below the grid.'); } }
  if (!id || id === 'market') return; padT -= dt; if (padT > 0) return; padT = .07;
  let did = 0; const S0 = YARD[id];
  if (!Y.built[id]) { if (Gm.canBuild(run, id)) { did = Gm.pay(run, id, Math.max(1, Math.round(S0.cost / 18))); if (did) { world.yardEvent('pay', id); sfx.coin(); } else if (run.gold < 1 && fullT <= 0) { toast('You need more gold'); fullT = 2; } } }
  else if (id === 'chest') { did = Gm.collectLoot(run, Math.max(1, Math.ceil(Y.loot / 10))); if (did) { world.yardEvent('loot', did); sfx.coin(); } }
  else if (id === 'mine') { did = Gm.takeOre(run, 1); if (did) { world.yardEvent('ore'); sfx.click(); } else if (Y.ore && fullT <= 0) { toast('Your arms are full'); fullT = 2; } hint('ore', 'Carry ore to the Forge for parts, or to the Mason to repair the wall'); }
  else if (id === 'forge') { did = Gm.feedForge(run, 1); if (did) { world.yardEvent('feed'); sfx.click(); } else { did = Gm.takeCrates(run, 1); if (did) { world.yardEvent('crate'); sfx.pick(); hint('crate', 'Follow the gold arrow: take the parts up the stairs to the ballista'); } } }
  else if (id === 'mason') { did = Gm.feedMason(run, 1); if (did) { world.yardEvent('mason'); sfx.place(); } }
  else if (id === 'ladder') { did = Gm.deliver(run, 1); if (did) { world.yardEvent('deliver'); sfx.pick(); } else if (Y.carry.crates.length && fullT <= 0) { toast('Your bench is full'); fullT = 2; } }
  if (did) { hud(); yardSave = 1; }
}
setInterval(() => { if (yardSave && run && run.phase === 'forge') { yardSave = 0; saveRun(); } fullT -= 1; }, 1000);

/* ---------------- loop ---------------- */
let last = performance.now(), draw = true;
function tick(dt) {
  if (screen === 'run' && run && !paused) {
    if (run.phase === 'fight') { const sp = meta.speed, n = Math.ceil(dt * sp / (1 / 60)), h = dt * sp / n; for (let i = 0; i < n && run.phase === 'fight'; i++) Gm.step(run, h);
      flushEvents(); hud(); if (run.phase === 'forge') { refreshPhase(); drawPanel(); saveRun(); if (pendingReload) location.reload(); }
      if (run.special >= 1 && !meta.hints.shot) hint('shot', 'Runeshot is ready: tap it, then tap the path'); }
    else if (run.phase === 'forge') yardTick(dt);
    if (run.ev.length) flushEvents();
    world.sync(run, dt * (run.phase === 'fight' ? meta.speed : 1), draw);
  } else if (world) world.sync(null, dt, draw);
}
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; tick(dt); requestAnimationFrame(frame); }

/* ---------------- updates and offline ---------------- */
const BUILD = (document.querySelector('script[src^="app.js"]') || {}).getAttribute?.('src')?.split('v=')[1] || '';
async function checkUpdate() {
  if (!BUILD || !/^https?:$/.test(location.protocol)) return;
  try {
    const t = await (await fetch(`index.html?check=${Date.now()}`, { cache: 'no-store' })).text(); const m = t.match(/app\.js\?v=([a-f0-9]+)/); if (!m || m[1] === BUILD) return;
    if (screen !== 'run' || !run || run.phase !== 'fight') { saveRun(); location.reload(); } else if (!pendingReload) { pendingReload = true; toast('Update ready: it installs after this wave', 4000); }
  } catch (e) { }
}
if ('serviceWorker' in navigator && BUILD && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { });
setInterval(checkUpdate, 5 * 60 * 1000); checkUpdate();
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (screen === 'run' && run?.phase === 'fight' && !paused) openPause(); } else checkUpdate(); });

/* ---------------- boot ---------------- */
(async () => {
  try {
    const G = await loadModels('assets/models.js', (k) => { $('lbar').firstChild.style.width = (k * 100) + '%'; });
    world = makeWorld($('cv'), $('scene'), $('fx'), G, { q: meta.q });
  } catch (e) { console.error(e); $('lmsg').textContent = 'The game could not load. Check your connection and open it again.'; return; }
  await document.fonts?.load('20px Cinzel').catch(() => { });
  showHome(); $('load').classList.add('gone'); setTimeout(() => $('load').remove(), 600);
  if (!TEST) requestAnimationFrame(frame); else world.sync(null, .016);
  window.__rf = { get run() { return run; }, meta, world, Gm, newRun: (d, s, up) => startRun(Gm.newRun(d || 'normal', s, up || meta.up)), home: showHome, layout,
    YARD, walk(x, z) { world.setSmith(x, z); }, joy(vx, vz) { joy = vx || vz ? { id: -1, vx, vz } : null; },
    tick(sec, dt = 1 / 30, quick) { draw = !quick; for (let t = 0; t < sec; t += dt) tick(dt); draw = true; world.render(); },
    bot(skill = 1) { if (run.phase === 'forge') { forgeTurn(run, skill); flushEvents(); drawPanel(); refreshPhase(); } else if (run.phase === 'fight') { fightTurn(run, skill); } } };
})();
