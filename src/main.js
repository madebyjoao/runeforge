// Runeforge: screens, the parts grid, input, saves, updates.
import { VERSION, COLS, ROWS, BENCH, WAVES, ROM, SHAPES, PARTS, STATS, DIFFS, ENEMIES, MAXL, fmtN } from './data.js';
import * as Gm from './game.js';
import { forgeTurn, fightTurn, arrange } from './bot.js';
import { loadModels, makeWorld } from './world.js';
import { sfx, unlock, setSound } from './audio.js';
import { ICON, SICON } from './icons.js';

const $ = (id) => document.getElementById(id);
const TEST = location.hash.includes('test');
const RUN_KEY = 'runeforge.run.v1', META_KEY = 'runeforge.meta.v1';
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };
let meta = { v: 1, diff: 'normal', wins: {}, best: {}, hints: {}, sound: 1, q: 'high', speed: 1 };
try { const m = JSON.parse(store.get(META_KEY)); if (m && m.v === 1) meta = { ...meta, ...m }; } catch (e) { }
const saveMeta = () => store.set(META_KEY, JSON.stringify(meta));
setSound(!!meta.sound);

let run = null, world = null, screen = 'load', paused = false, pendingReload = false;
$('wallIc').innerHTML = SICON.wall; $('pauseIc').innerHTML = SICON.pause; $('binIc').innerHTML = SICON.bin; $('ver').textContent = 'Version ' + VERSION;

/* ---------------- screens ---------------- */
function setScreen(s) { screen = s; document.body.classList.toggle('run', s === 'run'); document.body.classList.toggle('home', s === 'home'); if (world) world.setView(s === 'run' ? 'run' : 'home'); layout(); }
function showHome() {
  if (pendingReload) { location.reload(); return; }
  setScreen('home'); hideOffer(); closeOv(); if (world) world.clearMobs();
  const saved = store.get(RUN_KEY); const r = saved && Gm.load(saved);
  $('contB').disabled = !r; $('contB').style.opacity = r ? 1 : .45; $('contS').textContent = r ? `${DIFFS[r.diff].n}, wave ${r.wave}` : 'No run saved';
  drawDiff(); newArmed = false; $('newB').textContent = 'New run';
}
function drawDiff() { $('diff').innerHTML = Object.entries(DIFFS).map(([k, d]) => `<button data-d="${k}" class="${meta.diff === k ? 'on' : ''}">${d.n}<small>${meta.wins[k] ? 'Won ' + meta.wins[k] + (meta.wins[k] > 1 ? ' times' : ' time') : meta.best[k] ? 'Best wave ' + meta.best[k] : ' '}</small></button>`).join(''); }
$('diff').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; meta.diff = b.dataset.d; saveMeta(); drawDiff(); sfx.click(); });
let newArmed = false;
$('newB').onclick = () => { unlock(); if (store.get(RUN_KEY) && !newArmed) { newArmed = true; $('newB').textContent = 'Tap again to replace your run'; return; } startRun(Gm.newRun(meta.diff)); };
$('contB').onclick = () => { unlock(); const r = Gm.load(store.get(RUN_KEY)); if (r) startRun(r); };
function startRun(r) { run = r; paused = false; world.clearMobs(); setScreen('run'); world.applyParts(run); drawPanel(); refreshPhase(); saveRun(); if (run.wave === 1 && run.phase === 'forge') hint('pick', 'Pick a part. It goes to your bench below the grid.'); }
function saveRun() { if (run && (run.phase === 'forge')) store.set(RUN_KEY, Gm.save(run)); }

/* ---------------- HUD ---------------- */
function refreshPhase() {
  const f = run.phase === 'forge';
  $('go').style.display = f ? '' : 'none'; $('go').textContent = `Start wave ${run.wave}`;
  $('shot').style.display = f ? 'none' : ''; $('speed').style.display = f ? 'none' : '';
  if (f && run.offer) showOffer(); else hideOffer();
  hud();
}
let lastWall = -1;
function hud() {
  $('waveN').textContent = run.wave; $('waveOf').textContent = '/' + WAVES;
  const w = Math.ceil(run.wall); $('wallN').textContent = w + '/' + run.wallMax; $('wallBar').firstChild.style.width = (run.wall / run.wallMax * 100) + '%';
  if (lastWall >= 0 && w < lastWall) { const c = $('wallC'); c.classList.remove('hurt'); void c.offsetWidth; c.classList.add('hurt'); } lastWall = w;
  const sh = $('shot'); const k = run.special; $('shotRing').style.strokeDashoffset = 226 * (1 - k); sh.classList.toggle('ready', k >= 1 && !aiming); sh.classList.toggle('aim', aiming);
  const boss = run.foes.find(f => ENEMIES[f.type].boss && f.state !== 'dead');
  $('boss').classList.toggle('on', !!boss); if (boss) { $('bossN').textContent = ENEMIES[boss.type].n; $('bossBar').style.width = (boss.hp / boss.max * 100) + '%'; }
  $('speed').textContent = meta.speed + 'x'; $('speed').classList.toggle('on', meta.speed > 1);
}
let toastT = 0; function toast(t, ms = 1800) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }
let banT = 0; function banner(b, s) { const e = $('banner'); e.querySelector('b').textContent = b; e.querySelector('small').textContent = s || ''; e.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => e.classList.remove('on'), 1700); }
function hint(key, text) { if (meta.hints[key]) return; meta.hints[key] = 1; saveMeta(); $('hint').textContent = text; toast(text, 3800); }
$('go').onclick = () => { unlock(); if (run.phase !== 'forge') return; if (run.offer) { toast('Choose a part first, or skip'); sfx.no(); return; } Gm.startWave(run); hideOffer(); refreshPhase(); };
$('speed').onclick = () => { meta.speed = meta.speed === 1 ? 2 : meta.speed === 2 ? 3 : 1; saveMeta(); hud(); sfx.click(); };
$('pauseB').onclick = () => openPause();
let aiming = false;
$('shot').onclick = () => { unlock(); if (run.special < 1) { toast('Runeshot is still charging'); return; } aiming = !aiming; $('aimTip').classList.toggle('on', aiming); world.setAim(false); hud(); };
$('scene').addEventListener('pointerdown', (e) => { if (!aiming || screen !== 'run' || e.target.closest('button')) return; const p = world.pick(e.clientX, e.clientY); if (!p) return; world.setAim(true, p); });
$('scene').addEventListener('pointermove', (e) => { if (!aiming || !e.buttons) return; const p = world.pick(e.clientX, e.clientY); if (p) world.setAim(true, p); });
$('scene').addEventListener('pointerup', (e) => { if (!aiming || e.target.closest('button')) return; const p = world.pick(e.clientX, e.clientY); if (!p) return; if (Gm.fireSpecial(run, p.x, p.z)) { aiming = false; $('aimTip').classList.remove('on'); world.setAim(false); sfx.launch(); hud(); } });

/* ---------------- offers ---------------- */
function showOffer() {
  const o = $('offer'); o.classList.add('on'); const full = run.bench.every(Boolean);
  $('cards').innerHTML = run.offer.map((c, i) => { const d = PARTS[c.t]; return `<button class="card${full ? ' dis' : ''}" data-i="${i}"><span class="lvb">${ROM[c.l]}</span><span class="pv">${miniShape(c.t, PARTS[c.t].sh === 'O1' ? 26 : SHAPES[PARTS[c.t].sh].length > 2 ? 15 : 19)}</span><b>${d.n}</b><small>${d.txt(Gm.partValue(c))}</small></button>`; }).join('');
  $('full').textContent = full ? 'Your bench is full. Place, merge or scrap a part first.' : '';
}
function hideOffer() { $('offer').classList.remove('on'); }
$('cards').addEventListener('click', (e) => { const b = e.target.closest('.card'); if (!b) return; unlock(); if (run.bench.every(Boolean)) { sfx.no(); toast('The bench is full'); return; } const i = +b.dataset.i; if (Gm.pickOffer(run, i)) { sfx.pick(); hideOffer(); drawPanel(run.bench.find(p => p && p.id === run.nid - 1)?.id); saveRun(); hint('drag', 'Drag parts onto the grid. Their shapes must fit.'); } });
$('skip').onclick = () => { Gm.skipOffer(run); hideOffer(); saveRun(); };
function miniShape(t, cs) { const d = PARTS[t], sh = SHAPES[d.sh]; const w = Math.max(...sh.map(c => c[0])) + 1, h = Math.max(...sh.map(c => c[1])) + 1, g = 2;
  return `<svg width="${w * (cs + g)}" height="${h * (cs + g)}" viewBox="0 0 ${w * (cs + g)} ${h * (cs + g)}">${sh.map(([x, y]) => `<rect x="${x * (cs + g)}" y="${y * (cs + g)}" width="${cs}" height="${cs}" rx="3" fill="${d.bg}" stroke="rgba(255,232,180,.5)"/>`).join('')}<svg x="${(w * (cs + g) - cs * 1.6) / 2}" y="${(h * (cs + g) - cs * 1.6) / 2}" width="${cs * 1.6}" height="${cs * 1.6}" viewBox="0 0 100 100">${ICON[t]}</svg></svg>`; }

/* ---------------- the parts grid ---------------- */
let CS = 50; const GAP = 5; const grid = $('grid'), bench = $('bench');
function layout() {
  if (screen !== 'run') return; const land = innerWidth > innerHeight; const panel = $('panel'); const pw = panel.clientWidth - 20 - 12 - (land ? 0 : 0);
  let cs = Math.floor((pw - GAP * (COLS - 1)) / COLS);
  if (land) cs = Math.min(cs, Math.floor((innerHeight - 205 - GAP * (ROWS - 1)) / ROWS)); else cs = Math.min(cs, Math.floor((innerHeight * .29 - GAP * (ROWS - 1)) / ROWS));
  CS = Math.max(32, Math.min(60, cs)); grid.style.width = (COLS * CS + (COLS - 1) * GAP) + 'px'; grid.style.height = (ROWS * CS + (ROWS - 1) * GAP) + 'px'; if (run) drawPanel();
}
addEventListener('resize', layout);
const cellXY = (x, y) => [x * (CS + GAP), y * (CS + GAP)];
function shade(hex, a) { const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = n >> 8 & 255, b = n & 255; const f = c => Math.round(a > 0 ? c + (255 - c) * a : c * (1 + a)); return `rgb(${f(r)},${f(g)},${f(b)})`; }
function partEl(p, cs = CS) {
  const d = PARTS[p.t], sh = SHAPES[d.sh]; const w = Math.max(...sh.map(c => c[0])) + 1, h = Math.max(...sh.map(c => c[1])) + 1;
  const el = document.createElement('div'); el.className = 'part' + (d.link ? ' linker' : ''); el.style.width = (w * cs + (w - 1) * GAP) + 'px'; el.style.height = (h * cs + (h - 1) * GAP) + 'px'; el.style.setProperty('--a', (.3 + p.l * .14).toFixed(2));
  const lit = `linear-gradient(160deg,${shade(d.bg, .35)},${d.bg} 55%,${shade(d.bg, -.35)})`; let html = '';
  for (const [cx, cy] of sh) html += `<div class="t" style="left:${cx * (cs + GAP)}px;top:${cy * (cs + GAP)}px;width:${cs}px;height:${cs}px;background:${lit}"></div>`;
  for (const [ax, ay] of sh) for (const [bx, by] of sh) { if (bx === ax + 1 && by === ay) html += `<div class="j" style="left:${ax * (cs + GAP) + cs - 6}px;top:${ay * (cs + GAP) + 8}px;width:${GAP + 12}px;height:${cs - 16}px;background:${d.bg}"></div>`; if (by === ay + 1 && bx === ax) html += `<div class="j" style="left:${ax * (cs + GAP) + 8}px;top:${ay * (cs + GAP) + cs - 6}px;width:${cs - 16}px;height:${GAP + 12}px;background:${d.bg}"></div>`; }
  // icon sits on the first cell for L and T shapes, centred otherwise
  const odd = d.sh === 'L3' || d.sh === 'T4'; const isz = odd ? cs * .82 : Math.min(w, h) * cs * .78 + (w > 1 && h > 1 ? cs * .25 : 0);
  const icx = odd ? (d.sh === 'T4' ? (cs + GAP) * 1.5 - GAP / 2 : cs / 2) : el.style.width.replace('px', '') / 2, icy = odd ? cs / 2 : el.style.height.replace('px', '') / 2;
  html += `<svg class="ic" viewBox="0 0 100 100" width="${isz}" height="${isz}" style="left:${icx - isz / 2}px;top:${icy - isz / 2}px">${ICON[p.t]}</svg>`;
  const last = sh.reduce((a, c) => (c[1] > a[1] || (c[1] === a[1] && c[0] > a[0])) ? c : a, sh[0]);
  html += `<div class="lv" style="left:${last[0] * (cs + GAP) + cs - 24}px;top:${last[1] * (cs + GAP) + cs - 18}px">${ROM[p.l]}</div>`;
  if (run && run.boost && run.boost[p.id] > 0 && run.grid.includes(p)) html += `<div class="bo">+${Math.round(run.boost[p.id] * 100)}%</div>`;
  el.innerHTML = html; el._w = w; el._h = h; return el;
}
let cells = [];
function drawPanel(popId) {
  if (!run) return; grid.innerHTML = ''; cells = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const c = document.createElement('div'); c.className = 'cell'; const [l, t] = cellXY(x, y); c.style.cssText = `left:${l}px;top:${t}px;width:${CS}px;height:${CS}px`; grid.appendChild(c); cells.push(c); }
  for (const p of run.grid) { const el = partEl(p); const [l, t] = cellXY(p.x, p.y); el.style.left = l + 'px'; el.style.top = t + 'px'; el.dataset.id = p.id; if (p.id === popId) el.classList.add('pop'); grid.appendChild(el); bind(el, p); }
  bench.innerHTML = ''; run.bench.forEach((p, i) => { const s = document.createElement('div'); s.className = 'slot'; s.dataset.i = i; bench.appendChild(s); if (!p) return;
    const el = partEl(p); s.appendChild(el); const fitIt = () => { const sw = s.clientWidth - 8, k = Math.min(1, sw / Math.max(el.offsetWidth, el.offsetHeight)); el.style.transform = `translate(-50%,-50%) scale(${k})`; }; fitIt(); requestAnimationFrame(fitIt);
    el.dataset.id = p.id; if (p.id === popId) { el.classList.add('pop'); s.classList.add('new'); } bind(el, p); });
  drawStats(); world && world.applyParts(run);
  if (run.offer && $('offer').classList.contains('on')) showOffer();
}
let lastStats = null;
function drawStats() {
  const s = run.stats, box = $('stats');
  if (!box.children.length) box.innerHTML = STATS.map(([k, l]) => `<div class="st" data-k="${k}"><svg viewBox="0 0 24 24">${SICON[k]}</svg><b></b><small>${l}</small></div>`).join('');
  for (const [k] of STATS) { const b = box.querySelector(`[data-k="${k}"] b`); b.textContent = k === 'rate' ? s.rate.toFixed(2) + '/s' : k === 'acc' || k === 'crit' ? Math.round(s[k]) + '%' : String(Math.round(s[k]));
    if (lastStats && s[k] > lastStats[k] + 1e-6) { b.classList.add('pop'); setTimeout(() => b.classList.remove('pop'), 450); } }
  lastStats = { ...s }; hud();
}
$('stats').addEventListener('click', () => { const s = run.stats; tipAt($('stats'), `Damage ${s.dmg} · ${s.rate.toFixed(2)} shots a second`, `Crit ${Math.round(s.crit)}% for ${Math.round(s.critd)}% damage`, `Runeshot ${Math.round(s.dmg * 6 * (1 + s.spec / 100))} damage in an area`); });

let drag = null;
function bind(el, p) { el.addEventListener('pointerdown', (e) => { if (drag || paused) return; e.preventDefault(); unlock(); drag = { p, el, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, pid: e.pointerId }; }); }
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.pid) return; const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.moved) { if (Math.hypot(dx, dy) < 7) return; drag.moved = true; hideTip(); const g = partEl(drag.p); g.classList.add('ghost'); document.body.appendChild(g); drag.ghost = g; drag.offX = g._w * (CS + GAP) / 2 - GAP / 2; drag.offY = g._h * (CS + GAP) / 2 - GAP / 2 + (e.pointerType === 'mouse' ? 0 : 36); drag.el.classList.add('lift'); }
  drag.ghost.style.left = (e.clientX - drag.offX) + 'px'; drag.ghost.style.top = (e.clientY - drag.offY) + 'px'; evalDrop(e.clientX, e.clientY, false);
});
addEventListener('pointerup', (e) => { if (!drag || e.pointerId !== drag.pid) return; if (!drag.moved) { showTip(drag.p, drag.el); drag = null; return; } evalDrop(e.clientX, e.clientY, true); });
addEventListener('pointercancel', () => { if (drag) { drag.ghost && drag.ghost.remove(); drag = null; drawPanel(); } });
function clearHL() { cells.forEach(c => c.classList.remove('ok', 'bad')); grid.querySelectorAll('.part.mt').forEach(e => e.classList.remove('mt')); bench.querySelectorAll('.slot.ok').forEach(e => e.classList.remove('ok')); $('bin').classList.remove('ok'); }
function evalDrop(px, py, commit) {
  const p = drag.p; clearHL();
  const g = drag.ghost.getBoundingClientRect(), gr = grid.getBoundingClientRect();
  const ax = Math.round((g.left - gr.left) / (CS + GAP)), ay = Math.round((g.top - gr.top) / (CS + GAP));
  const br = $('lower').getBoundingClientRect(), bn = $('bin').getBoundingClientRect(); let act = null;
  if (px > bn.left - 4 && py > br.top - 8) { act = { k: 'scrap' }; $('bin').classList.add('ok'); }
  else if (py > br.top - 8 && py < br.bottom + 14) {
    const slots = [...bench.children]; let bi = -1, bd = 1e9; slots.forEach((s, i) => { const r = s.getBoundingClientRect(), d = Math.abs(px - (r.left + r.width / 2)); if (d < bd) { bd = d; bi = i; } });
    const q = run.bench[bi]; if (Gm.canMerge(p, q)) { act = { k: 'merge', q }; slots[bi].classList.add('ok'); } else if (!q || q === p) { act = { k: 'bench', bi }; slots[bi].classList.add('ok'); }
  } else {
    const sh = SHAPES[PARTS[p.t].sh], o = Gm.occ(run, p); let tgt = null;
    for (const [cx, cy] of sh) { const X = ax + cx, Y = ay + cy; if (X >= 0 && Y >= 0 && X < COLS && Y < ROWS) { const q = o[Y * COLS + X]; if (Gm.canMerge(p, q)) { tgt = q; break; } } }
    if (tgt) { act = { k: 'merge', q: tgt }; grid.querySelector(`.part[data-id="${tgt.id}"]`)?.classList.add('mt'); }
    else if (sh.some(([cx, cy]) => { const X = ax + cx, Y = ay + cy; return X >= 0 && Y >= 0 && X < COLS && Y < ROWS; })) {
      const ok = Gm.fits(run, p, ax, ay); for (const [cx, cy] of sh) { const X = ax + cx, Y = ay + cy; if (X >= 0 && Y >= 0 && X < COLS && Y < ROWS) cells[Y * COLS + X].classList.add(ok ? 'ok' : 'bad'); } if (ok) act = { k: 'place', x: ax, y: ay };
    }
  }
  if (!commit) return; clearHL(); drag.ghost.remove(); drag = null;
  let pop = null;
  if (!act) { drawPanel(); return; }
  if (act.k === 'merge') { Gm.merge(run, p, act.q); pop = act.q.id; }
  else if (act.k === 'place') { Gm.place(run, p, act.x, act.y); pop = p.id; sfx.place(); world.onEvent({ e: 'place' }); if (PARTS[p.t].link) hint('link', PARTS[p.t].link === 'touch' ? 'Rune Stones boost every part they touch' : 'War Banners boost every part in their rows'); else if (run.grid.length >= 4) hint('merge', 'Tip: drop a part on the same part at the same level to merge it'); }
  else if (act.k === 'bench') { Gm.toBench(run, p, act.bi); pop = run.bench[act.bi]?.id; sfx.click(); }
  else if (act.k === 'scrap') { Gm.scrap(run, p); sfx.no(); toast(`${PARTS[p.t].n} scrapped`); }
  flushEvents(); drawPanel(pop); saveRun();
}
function tipAt(el, a, b, c) { const r = el.getBoundingClientRect(), t = $('tip'); t.innerHTML = `${a}${b ? `<small>${b}</small>` : ''}${c ? `<em>${c}</em>` : ''}`; t.style.left = Math.max(110, Math.min(innerWidth - 110, r.left + r.width / 2)) + 'px'; t.style.top = (r.top - 6) + 'px'; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(hideTip, 2600); }
function showTip(p, el) { const d = PARTS[p.t], bo = run.grid.includes(p) ? run.boost[p.id] || 0 : 0; tipAt(el, `${d.n} · level ${ROM[p.l]}`, d.txt(Gm.partValue(p, bo)), bo > 0 ? `Boosted ${Math.round(bo * 100)}% by its links` : p.l < MAXL ? 'Drop on the same part at the same level to merge' : 'Top level'); sfx.click(); }
function hideTip() { $('tip').classList.remove('on'); }

/* ---------------- events from the run ---------------- */
function flushEvents() {
  for (const e of run.ev) {
    world.onEvent(e, run);
    if (e.e === 'shot') sfx.shot(); else if (e.e === 'hit') sfx.hit(e.crit); else if (e.e === 'miss' && !e.late) sfx.miss(); else if (e.e === 'kill') sfx.kill();
    else if (e.e === 'merge') { sfx.merge(); toast(`${PARTS[e.t].n} merged to level ${ROM[e.l]}`); }
    else if (e.e === 'gift') { if (e.full) toast('A part was forged, but your bench is full'); else { sfx.gift(); toast(`A ${PARTS[e.t].n} was forged for you`); drawPanel(e.id); } }
    else if (e.e === 'wave') { sfx.horn(); banner(`Wave ${e.n}`, e.n === WAVES ? 'The Grave Colossus is coming' : e.n === 5 ? 'A Bone Captain leads this one' : ''); }
    else if (e.e === 'boom') sfx.boom();
    else if (e.e === 'cleared') { if (e.n < WAVES) { sfx.cleared(); banner('Wave held', 'The wall is repaired a little'); } }
    else if (e.e === 'won') endRun(true); else if (e.e === 'lost') endRun(false);
  }
  run.ev.length = 0;
}
function endRun(won) {
  const d = run.diff; meta.best[d] = Math.max(meta.best[d] || 0, won ? WAVES : run.wave - 1); if (won) meta.wins[d] = (meta.wins[d] || 0) + 1; saveMeta(); store.del(RUN_KEY);
  won ? sfx.win() : sfx.lose(); aiming = false; $('aimTip').classList.remove('on');
  setTimeout(() => { $('endH').textContent = won ? 'Victory' : 'The wall fell'; $('endP').textContent = won ? `Greenvale is safe on ${DIFFS[d].n}.` : `The dead broke through on wave ${run.wave}.`; $('endW').textContent = won ? WAVES : run.wave - 1; $('endK').textContent = run.kills; $('endO').classList.add('on'); }, won ? 1200 : 900);
}
$('againB').onclick = () => { $('endO').classList.remove('on'); startRun(Gm.newRun(run.diff)); };
$('homeB').onclick = () => { $('endO').classList.remove('on'); showHome(); };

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

/* ---------------- loop ---------------- */
let last = performance.now(), draw = true;
function tick(dt) {
  if (screen === 'run' && run && !paused) {
    if (run.phase === 'fight') { const sp = meta.speed, n = Math.ceil(dt * sp / (1 / 60)), h = dt * sp / n; for (let i = 0; i < n && run.phase === 'fight'; i++) Gm.step(run, h);
      flushEvents(); hud(); if (run.phase === 'forge') { refreshPhase(); drawPanel(); saveRun(); if (pendingReload) location.reload(); }
      if (run.special >= 1 && !meta.hints.shot) hint('shot', 'Runeshot is ready: tap it, then tap the path'); }
    else if (run.ev.length) flushEvents();
    world.sync(run, dt * (run.phase === 'fight' ? meta.speed : 1), draw);
  } else if (world) world.sync(null, dt);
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
  window.__rf = { get run() { return run; }, meta, world, Gm, newRun: (d, s) => startRun(Gm.newRun(d || 'normal', s)), home: showHome, layout,
    tick(sec, dt = 1 / 30, quick) { draw = !quick; for (let t = 0; t < sec; t += dt) tick(dt); draw = true; world.render(); }, bot(skill = 1) { if (run.phase === 'forge') { forgeTurn(run, skill); flushEvents(); drawPanel(); refreshPhase(); } else { fightTurn(run, skill); if (run.ev.some(e => e.e === 'gift')) { arrange(run, skill); drawPanel(); } } } };
})();
