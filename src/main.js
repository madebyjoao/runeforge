// Runeforge: screens, the parts grid, the shop, input, saves, Workshop, Book, updates.
import { VERSION, WAVES, ROM, SHAPES, PARTS, COMBOS, STATS, DIFFS, ENEMIES, MAXL, WORKSHOP, WIN_SHARDS, YARD, LEVELS } from './data.js';
import * as Gm from './game.js';
import { forgeTurn, fightTurn, arrange } from './bot.js';
import { loadModels, makeWorld } from './world.js';
import { sfx, unlock, setSound } from './audio.js';
import { ICON, SICON } from './icons.js';
import * as Hm from './home.js';
import * as M from './meta.js';
import { REGIONS, FRAMES, LEGEND } from './data.js';

const $ = (id) => document.getElementById(id);
const TEST = location.hash.includes('test');
const RUN_KEY = 'runeforge.run.v1', META_KEY = 'runeforge.meta.v1';
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };
let meta = { v: 1, diff: 'normal', wins: {}, best: {}, hints: {}, sound: 1, q: 'high', speed: 1, shards: 0, up: {}, found: {}, seen: {}, endless: {} };
try { const m = JSON.parse(store.get(META_KEY)); if (m && m.v === 1) meta = { ...meta, ...m }; } catch (e) { }
for (const k of ['wins', 'best', 'hints', 'up', 'found', 'seen', 'endless']) meta[k] = meta[k] || {};
meta.home = Hm.loadHome(meta.home);
for (const k of ['rwins', 'lwins', 'st', 'tro']) meta[k] = meta[k] || {};
if (meta.coins === undefined) meta.coins = 30;
meta.region = meta.region || 'greenvale'; meta.frame = meta.frame || 'classic';
// runs won before the Realm count for Greenvale
for (const d of ['easy', 'normal', 'hard']) if (meta.wins[d] && !(meta.rwins.greenvale || {})[d]) { meta.rwins.greenvale = meta.rwins.greenvale || {}; meta.rwins.greenvale[d] = 1; }
if (!meta.st.wins) meta.st.wins = Object.values(meta.wins).reduce((a, b) => a + b, 0);
const saveMeta = () => store.set(META_KEY, JSON.stringify(meta));
setSound(!!meta.sound);

let run = null, world = null, screen = 'load', paused = false, pendingReload = false;
$('wallIc').innerHTML = SICON.wall; $('pauseIc').innerHTML = SICON.pause; $('binIc').innerHTML = SICON.bin; $('goldIc').innerHTML = SICON.gold; $('ver').textContent = 'Version ' + VERSION;

/* ---------------- screens ---------------- */
let panelOn = false, panelAuto = false;
function setPanel(on, auto = false) {
  if (on === panelOn && !(on && !auto && panelAuto)) return; panelOn = on; panelAuto = on && auto; document.body.classList.toggle('panelon', on);
  if (on) { layout(); requestAnimationFrame(panelVars); } else panelVars(); hideTip();
}
function panelVars() { const land = innerWidth > innerHeight, P = $('panel'), r = document.documentElement.style; r.setProperty('--pb', panelOn && !land ? P.offsetHeight + 'px' : '0px'); r.setProperty('--pr', panelOn && land ? P.offsetWidth + 'px' : '0px'); }
function drawPartsBadge() { if (!run) return; const n = run.bench.filter(Boolean).length, e = $('partsN'); e.textContent = n; e.classList.toggle('on', n > 0); }
$('partsB').onclick = () => { unlock(); sfx.click(); setPanel(true); };
$('panelX').onclick = () => { sfx.click(); setPanel(false); };
addEventListener('resize', () => requestAnimationFrame(panelVars));
function setScreen(s) { screen = s; document.body.classList.toggle('run', s === 'run'); document.body.classList.toggle('home', s === 'home'); document.body.classList.toggle('visit', s === 'visit'); setView(); layout(); }
function setView() { const v = screen === 'visit' ? 'yard' : screen !== 'run' ? 'home' : run && run.phase === 'forge' ? 'yard' : 'run'; document.body.classList.toggle('yardv', v === 'yard'); if (world) world.setView(v); }
function showHome() {
  if (pendingReload) { location.reload(); return; }
  setPanel(false); setScreen('home'); hideShop(); closeOv(); if (world) { world.clearMobs(); world.setLook((REGIONS.find(q => q.id === meta.region) || REGIONS[0]).look); }
  const saved = store.get(RUN_KEY); const r = saved && Gm.load(saved);
  $('contB').disabled = !r; $('contB').style.display = r ? '' : 'none'; $('contS').textContent = r ? `${REGIONS.find(q => q.id === r.region).n}, ${r.diff === 'legend' ? LEGEND[r.legend - 1].n : DIFFS[r.diff].n}, wave ${r.wave}${r.endless ? ' (endless)' : ''}` : '';
  $('wsS').textContent = meta.shards + ' shards'; const nf = Object.keys(meta.found).length; $('bookS').textContent = `${nf}/${COMBOS.length} combos`;
  $('visitS').textContent = meta.coins + ' coins'; const u = M.unclaimed(meta); $('troS').textContent = u ? u + ' to claim' : `${M.TROPHIES.filter(T => M.trophyState(meta, T).claimed).length}/${M.TROPHIES.length}`; $('troS').classList.toggle('on', !!u);
}
/* ---------------- the Realm map ---------------- */
let pick = { region: meta.region, diff: meta.diff === 'legend' ? 'hard' : meta.diff, frame: meta.frame, legend: 1 };
const NODES = [[42, 126], [112, 80], [190, 116], [264, 58], [330, 26]];
function drawRealm() {
  const ri = REGIONS.findIndex(q => q.id === pick.region);
  let svg = `<svg viewBox="0 0 370 190"><defs><linearGradient id="pg" x1="0" x2="1"><stop offset="0" stop-color="#3b4a2a"/><stop offset=".5" stop-color="#4a3a2a"/><stop offset="1" stop-color="#2a2038"/></linearGradient></defs><rect width="370" height="190" rx="14" fill="url(#pg)"/>`;
  svg += `<path d="M${NODES.map(n => n.join(' ')).join(' L')}" stroke="#d9c49a" stroke-width="4" stroke-dasharray="7 7" fill="none" opacity=".7"/>`;
  REGIONS.forEach((R0, i) => { const [x, y] = NODES[i], open = M.regionOpen(meta, i), st = M.starsIn(meta, R0.id), on = i === ri;
    svg += `<g class="nd" data-i="${i}"><circle cx="${x}" cy="${y}" r="${on ? 19 : 16}" fill="${open ? ['#5f8f38', '#4a5a30', '#c8d4e0', '#b8643a', '#3a3450'][i] : '#3a3a3a'}" stroke="${on ? '#ffd25a' : open ? '#f3ead6' : '#666'}" stroke-width="${on ? 4 : 2}"/>`;
    svg += open ? (st === 3 && M.legendBest(meta, R0.id) ? `<text x="${x}" y="${y + 4}" class="st">L${M.legendBest(meta, R0.id)}</text>` : '') : `<path d="M${x - 5} ${y - 1}h10v8h-10z M${x - 3} ${y - 1}v-3a3 3 0 016 0v3" fill="none" stroke="#bbb" stroke-width="2"/>`;
    svg += `<text x="${x}" y="${y + 32}">${R0.n}</text><text x="${x}" y="${y + 46}" class="${open ? 'st' : 'lk'}">${open ? '★'.repeat(st) + `<tspan opacity=".25">${'★'.repeat(3 - st)}</tspan>` : 'Locked'}</text></g>`; });
  $('map').innerHTML = svg + '</svg>';
  const R0 = REGIONS[ri], st = M.starsIn(meta, R0.id);
  $('rgn').innerHTML = `<b>${R0.n}</b> <span class="str">${'★'.repeat(st)}<span style="opacity:.25">${'★'.repeat(3 - st)}</span></span><p>${R0.txt}</p><small>Boss: ${ENEMIES[R0.boss].n}. Stars: win on Easy, Normal and Hard.${M.legendBest(meta, R0.id) ? ` Best Legend: ${M.legendBest(meta, R0.id)}.` : ''}</small>`;
  const lgOpen = M.legendOpen(meta, R0.id); if (pick.diff === 'legend' && !lgOpen) pick.diff = 'hard';
  $('diff').innerHTML = Object.entries(DIFFS).map(([k, d]) => `<button data-d="${k}" class="${pick.diff === k ? 'on' : ''}" ${k === 'legend' && !lgOpen ? 'disabled' : ''}>${d.n}<small>${k === 'legend' ? (lgOpen ? 'Tiers 1-5' : 'Win Hard') : (meta.rwins[R0.id] || {})[k] ? 'Won' : ' '}</small></button>`).join('');
  const lb = M.legendBest(meta, R0.id); pick.legend = Math.min(pick.legend, lb + 1, 5);
  $('lgSel').classList.toggle('on', pick.diff === 'legend'); $('lgSel').innerHTML = LEGEND.map((L, i) => `<button data-l="${i + 1}" class="${pick.legend === i + 1 ? 'on' : ''}" ${i + 1 > lb + 1 ? 'disabled' : ''} title="${L.txt}">${i + 1}</button>`).join('');
  $('frames').innerHTML = FRAMES.map(f => { const open = M.frameOpen(meta, f), g = f.grid; return `<button class="fr${pick.frame === f.id ? ' on' : ''}${open ? '' : ' lock'}" data-f="${f.id}"><b>${f.n}</b><small>${open ? f.txt : `Needs ${f.stars} stars (you have ${M.totalStars(meta)})`}</small><span class="gm" style="grid-template-columns:repeat(${g[0].length},7px)">${g.join('').split('').map(c => `<i class="${c === 'x' ? 'x' : ''}"></i>`).join('')}</span></button>`; }).join('');
  if (!M.frameOpen(meta, FRAMES.find(f => f.id === pick.frame))) pick.frame = 'classic';
  $('marchB').textContent = `March to ${R0.n}`; $('marchB').disabled = !M.regionOpen(meta, ri);
  if (pick.diff === 'legend') $('rgn').querySelector('small').textContent += ` ${LEGEND.slice(0, pick.legend).map(L => L.txt).join(' ')}`;
  world && world.setLook(R0.look);
}
$('map').addEventListener('click', (e) => { const g = e.target.closest('.nd'); if (!g) return; const i = +g.dataset.i; if (!M.regionOpen(meta, i)) { sfx.no(); toast(`Free ${REGIONS[i - 1].n} first`); return; } pick.region = REGIONS[i].id; sfx.click(); drawRealm(); });
$('diff').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; pick.diff = b.dataset.d; sfx.click(); drawRealm(); });
$('lgSel').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; pick.legend = +b.dataset.l; sfx.click(); drawRealm(); });
$('frames').addEventListener('click', (e) => { const b = e.target.closest('.fr'); if (!b) return; const f = FRAMES.find(q => q.id === b.dataset.f); if (!M.frameOpen(meta, f)) { sfx.no(); toast(`Earn ${f.stars} stars to unlock the ${f.n}`); return; } pick.frame = f.id; sfx.click(); drawRealm(); });
let marchArmed = false;
$('playB').onclick = () => { unlock(); marchArmed = false; drawRealm(); $('realmO').classList.add('on'); sfx.click(); };
$('realmX').onclick = () => { $('realmO').classList.remove('on'); showHome(); };
$('marchB').onclick = () => { unlock(); if (store.get(RUN_KEY) && !marchArmed) { marchArmed = true; $('marchB').textContent = 'Tap again to replace your saved run'; return; }
  meta.region = pick.region; meta.diff = pick.diff; meta.frame = pick.frame; saveMeta(); $('realmO').classList.remove('on');
  startRun(Gm.newRun(pick.diff, undefined, meta.up, { region: pick.region, frame: pick.frame, legend: pick.legend, ...supplies() })); };
$('contB').onclick = () => { unlock(); const r = Gm.load(store.get(RUN_KEY)); if (r) startRun(r); };
/* ---------------- trophies ---------------- */
let doneSeen = new Set(M.TROPHIES.filter(T => M.trophyState(meta, T).done).map(T => T.id));
function trophyCheck() { for (const T of M.TROPHIES) if (!doneSeen.has(T.id) && M.trophyState(meta, T).done) { doneSeen.add(T.id); setTimeout(() => toast(`Trophy: ${T.n}! Claim it on the home screen`, 3200), 400); } }
function drawTrophies() {
  $('troL').innerHTML = M.TROPHIES.map(T => { const s0 = M.trophyState(meta, T); return `<div class="tr${s0.claimed ? ' got' : ''}"><div class="tx"><b>${T.n}</b><small>${T.txt} · ${T.shards} shards</small><div class="bar"><i style="width:${s0.cur / T.goal * 100}%"></i></div></div><button data-t="${T.id}" ${s0.done && !s0.claimed ? '' : 'disabled'}>${s0.claimed ? 'Claimed' : s0.done ? 'Claim' : `${s0.cur}/${T.goal}`}</button></div>`; }).join('');
}
$('troL').addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (!b || b.disabled) return; const n = M.claim(meta, b.dataset.t); if (n) { saveMeta(); sfx.merge(); toast(`+${n} rune shards`); drawTrophies(); } });
$('troB').onclick = () => { drawTrophies(); $('troO').classList.add('on'); sfx.click(); };
$('troX').onclick = () => { $('troO').classList.remove('on'); showHome(); };
/* ---------------- visit the Homestead between runs ---------------- */
const visitStub = { foes: [], bolts: [], phase: 'visit', stats: { rate: 1 }, cool: 0, wall: 1, wallMax: 1, hurt: 0, grid: [], yard: Gm.newYard(), special: 0 };
$('visitB').onclick = () => { unlock(); sfx.click(); world.setLook('green'); world.setSmith(0, 24.5); setScreen('visit'); world.snapCam(); hint('visit', 'Your Homestead. Crops grow and visitors come while you hold the wall in runs.'); };
$('visitX').onclick = () => { hsClose(); $('fishX').onclick(); $('diceX').onclick(); showHome(); };
let knownCombos = new Set();
function startRun(r) {
  run = r; paused = false; world.clearMobs(); knownCombos = new Set(run.combos); world.setSmith(0, 7.2); world.setLook(REGIONS.find(q => q.id === run.region).look); world.setFrame(run.frame); setPanel(false); setScreen('run'); world.snapCam(); world.applyParts(run); drawPanel(); refreshPhase(); saveRun(); markSeen();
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
const go = () => { unlock(); if (run.phase !== 'forge') return; hsClose(); setPanel(false); $('fishX').onclick(); $('diceX').onclick(); Gm.startWave(run); hideShop(); flushEvents(); refreshPhase(); joyEnd(); };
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
  drawStats(); checkCombos(); drawPartsBadge(); world && world.applyParts(run);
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
    if (e.e === 'shot') sfx.shot(); else if (e.e === 'hit') { if (e.kind !== 'burn') sfx.hit(e.crit); } else if (e.e === 'miss' && !e.late) sfx.miss(); else if (e.e === 'kill') { sfx.kill(); M.bump(meta, 'kills'); if (ENEMIES[e.type].boss) { M.bump(meta, 'bosses'); if (e.type === 'necro') M.bump(meta, 'necro'); trophyCheck(); } }
    else if (e.e === 'merge') { M.bump(meta, 'merges'); M.best(meta, 'maxLevel', e.l); trophyCheck(); sfx.merge(); toast(`${PARTS[e.t].n} merged to level ${ROM[e.l]}`); }
    else if (e.e === 'buy') sfx.coin();
    else if (e.e === 'built') { sfx.merge(); banner(YARD[e.id].n, YARD[e.id].txt || ''); world.yardEvent('built', e.id); drawStats(); }
    else if (e.e === 'forged') { sfx.place(); world.yardEvent('forged'); toast(`Forged: ${PARTS[e.t].n}${e.l > 1 ? ' level ' + ROM[e.l] : ''}`); }
    else if (e.e === 'deliver') { drawPanel(e.id); hint('place', 'Drag the new parts from the bench onto the grid. Tap Parts any time to see the ballista.'); }
    else if (e.e === 'repair') { hud(); }
    else if (e.e === 'bank') toast(`${e.gold} gold from the Loot Chest was added`);
    else if (e.e === 'upgraded') { sfx.merge(); banner(`${YARD[e.id].n} ${ROM[e.l]}`, LEVELS[e.id].txt[e.l - 1]); world.yardEvent('built', e.id); drawStats(); hud(); }
    else if (e.e === 'hired') { M.best(meta, 'workers', e.i + 1); trophyCheck(); if (e.i) { sfx.merge(); banner('New worker', 'They carry loot, ore and parts for you'); } }
    else if (e.e === 'workGold') { sfx.coin(); hud(); }
    else if (e.e === 'wave') { sfx.horn(); banner(e.n === 1 ? REGIONS.find(q => q.id === run.region).n : `Wave ${e.n}`, e.n === 1 ? `Wave 1 of ${WAVES}` : e.n === WAVES ? `${ENEMIES[REGIONS.find(q => q.id === run.region).boss].n} is coming` : e.n === 5 ? 'A Bone Captain leads this one' : e.n === 4 ? 'Armoured warriors: Bodkin Heads cut through armour' : e.n > WAVES && e.n % 5 === 0 ? 'A Grave Colossus is coming' : ''); }
    else if (e.e === 'boom') sfx.boom();
    else if (e.e === 'cleared') { for (const he of Hm.newDay(meta.home)) { if (he.e === 'rent') meta.coins += he.coins; if (he.e === 'visitor') setTimeout(() => toast(`${Hm.VISITORS.find(v => v.id === he.v.who).n} is waiting at the Homestead`, 3000), 1900); } saveMeta(); sfx.cleared(); if (!(e.n === WAVES && !run.endless)) banner('Wave held', `+${e.gold} gold. The wall is repaired a little`); }
    else if (e.e === 'won') endRun(true); else if (e.e === 'lost') endRun(false);
  }
  run.ev.length = 0;
}
function shardsFor(r, won) { const held = won && !r.endless ? WAVES : r.wave - 1; return held * DIFFS[r.diff].shards + (won && !r.endless ? WIN_SHARDS[r.diff] : 0); }
let paidWaves = 0;
function endRun(won) {
  const d = run.diff, RG = REGIONS.find(q => q.id === run.region) || REGIONS[0], ri = REGIONS.indexOf(RG); aiming = false; $('aimTip').classList.remove('on');
  // shards: endless runs already got paid for waves 1-10 when they were won
  const held = won ? WAVES : run.wave - 1; let sh = won ? shardsFor(run, true) : Math.max(0, held - (run.endless ? WAVES : 0)) * DIFFS[d].shards;
  const starsBefore = M.starsIn(meta, RG.id), openBefore = REGIONS.map((_, i) => M.regionOpen(meta, i)), framesBefore = FRAMES.filter(f => M.frameOpen(meta, f)).length;
  meta.shards += sh; meta.best[d] = Math.max(meta.best[d] || 0, held);
  if (run.endless) { meta.endless[d] = Math.max(meta.endless[d] || 0, held); M.best(meta, 'endless', held); }
  if (won) { meta.wins[d] = (meta.wins[d] || 0) + 1; M.bump(meta, 'wins'); meta.rwins[RG.id] = meta.rwins[RG.id] || {}; meta.rwins[RG.id][d] = 1; if (d === 'legend') meta.lwins[RG.id] = Math.max(meta.lwins[RG.id] || 0, run.legend); if (run.hurtFree) M.bump(meta, 'cleanWins'); }
  saveMeta(); store.del(RUN_KEY); trophyCheck();
  const news = []; const sNow = M.starsIn(meta, RG.id); if (sNow > starsBefore) news.push(`${'★'.repeat(sNow)} in ${RG.n}`);
  REGIONS.forEach((R0, i) => { if (!openBefore[i] && M.regionOpen(meta, i)) news.push(`${R0.n} is open on the Realm map`); });
  if (FRAMES.filter(f => M.frameOpen(meta, f)).length > framesBefore) news.push('A new ballista frame is ready');
  if (won && d === 'hard' && !M.legendBest(meta, RG.id)) news.push('Legend tiers are open here');
  won ? sfx.win() : sfx.lose();
  setTimeout(() => {
    $('endH').textContent = won ? 'Victory' : 'The wall fell'; $('endP').textContent = won ? `${RG.n} is safe on ${d === 'legend' ? LEGEND[run.legend - 1].n : DIFFS[d].n}.` : run.endless ? `Your endless run ended on wave ${run.wave}.` : `The dead broke through on wave ${run.wave}.`;
    $('endW').textContent = held; $('endK').textContent = run.kills; $('endS').innerHTML = [sh ? `+${sh} rune shards for the Workshop` : '', ...news].filter(Boolean).join('<br>');
    $('endlessB').style.display = won ? '' : 'none'; $('endO').classList.add('on');
  }, won ? 1200 : 900);
}
$('endlessB').onclick = () => { $('endO').classList.remove('on'); Gm.goEndless(run); refreshPhase(); drawPanel(); saveRun(); banner('Endless', 'How long can the wall hold?'); };
$('againB').onclick = () => { $('endO').classList.remove('on'); store.del(RUN_KEY); startRun(Gm.newRun(run.diff, undefined, meta.up, { region: run.region, frame: run.frame, legend: run.legend, ...supplies() })); };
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
    + `<h4>Fish ${Object.keys(meta.home.fish).length}/${Hm.FISH.length}</h4>` + Hm.FISH.map(f => { const e = meta.home.fish[f.id]; return e ? `<div class="li"><span class="ic2" style="background:#2f6f98"><i class="ii ii-fish" style="width:28px;height:28px"></i></span><div class="tx"><b>${f.n}</b><small>Caught ${e.n}, biggest ${e.best} cm</small></div></div>` : `<div class="li un"><span class="ic2" style="background:#333">?</span><div class="tx"><b>Not caught yet</b><small>${f.w <= 2 ? 'Very rare' : f.w <= 5 ? 'Rare' : 'Try the pond'}</small></div></div>`; }).join('')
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
$('scene').addEventListener('pointerdown', (e) => { if (!(screen === 'visit' || (screen === 'run' && run?.phase === 'forge')) || paused || e.target.closest('button,.card,#offer')) return; unlock(); const r = $('scene').getBoundingClientRect(); joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, vx: 0, vz: 0 }; joyEl.style.left = (e.clientX - r.left) + 'px'; joyEl.style.top = (e.clientY - r.top) + 'px'; joyEl.firstChild.style.transform = ''; joyEl.classList.add('on'); });
addEventListener('pointermove', (e) => { if (!joy || e.pointerId !== joy.id) return; let dx = e.clientX - joy.x0, dy = e.clientY - joy.y0; const d = Math.hypot(dx, dy), m = 44; if (d > m) { dx *= m / d; dy *= m / d; } joyEl.firstChild.style.transform = `translate(${dx}px,${dy}px)`; const k = d < 6 ? 0 : Math.min(1, d / m); joy.vx = d ? dx / Math.min(d, m) * k : 0; joy.vz = d ? dy / Math.min(d, m) * k : 0; });
addEventListener('pointerup', (e) => { if (joy && e.pointerId === joy.id) joyEnd(); });
addEventListener('pointercancel', () => joyEnd());
function yardTick(dt) {
  const v = joy || { vx: 0, vz: 0 }; if (paused || mgOpen()) return; world.moveSmith(v.vx, v.vz, dt); homeTick(dt); drawInv();
  Gm.workTick(run, dt); actBtn(world.atPad());
  const id = world.atPad(), Y = run.yard; if (id !== lastPad) { padT = .12; if (id === 'market' || id === 'ladder') setPanel(true, true); else if (panelAuto) setPanel(false); if (lastPad === 'market' && $('offer').classList.contains('on')) hideShop(); if (id !== 'market') shopClosedAt = null; lastPad = id; if (id === 'market' && shopClosedAt !== 'market') { showShop(); sfx.click(); hint('shop', 'Buy parts here. They go to your bench below the grid.'); } }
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


// the action button over a built station: upgrade it, or hire a worker at the Lodge
let actFor = null;
function actBtn(id) {
  const c = id && run && run.phase === 'forge' ? (id === 'helper' ? Gm.hireCost(run) : Gm.upCost(run, id)) : 0; const key = c ? id + c + (run.gold >= c) : null;
  if (key === actFor) return; actFor = key; const b = $('actB'); b.classList.toggle('on', !!c); if (!c) return;
  const l = run.yard.built[id]; b.innerHTML = id === 'helper' ? `<span class="t">Hire a worker<small>${run.yard.workers.length} of ${Math.min(3, run.workMax || 1)} hired</small></span><span class="c">${c}</span>` : `<span class="t">Upgrade to ${ROM[l + 1]}<small>${LEVELS[id].txt[l]}</small></span><span class="c">${c}</span>`; b.classList.toggle('poor', run.gold < c);
}
$('actB').onclick = () => { unlock(); const id = world.atPad(); if (!id || !run) return; const ok = id === 'helper' ? Gm.hire(run) : Gm.upgrade(run, id); if (!ok) { sfx.no(); toast('You need more gold'); return; } flushEvents(); hud(); actFor = '#'; yardSave = 1; };
function supplies() { const o = Hm.takeSupplies(H()); saveMeta(); if (o.gold || o.wall) setTimeout(() => toast(`Village supplies: ${[o.gold && `+${o.gold} gold`, o.wall && `+${o.wall} wall`].filter(Boolean).join(', ')}`, 2600), 1200); return o; }

/* ---------------- the Homestead ---------------- */
const H = () => meta.home; let lastHome = null, hsFor = null;
const icon = (k) => `<i class="ii ii-${k}"></i>`;
let invKey = '';
function drawInv() { const h = H(), key = JSON.stringify(h.inv) + meta.coins; $('inv').classList.toggle('on', screen === 'visit' || world.smithPos().z > YARD.bounds.fenceZ - 4 || Object.values(h.inv).some(n => n > 0)); if (key === invKey) return; invKey = key; $('inv').innerHTML = `<span class="cn">${meta.coins}</span>` + Object.keys(Hm.ITEMS).map(k => `<span>${icon(k)}${h.inv[k]}</span>`).join(''); }
function hsOpen(id, title, sub, rows) { hsFor = id; $('hsH').textContent = title; $('hsP').textContent = sub || ''; document.body.classList.add('hson'); $('hsL').innerHTML = rows.map((r, i) => `<button class="hi${r.dis ? ' dis' : ''}${r.done ? ' done' : ''}" data-i="${i}">${r.icon || ''}<span class="tx"><b>${r.n}</b><small>${r.txt || ''}</small></span>${r.price !== undefined ? `<span class="pr">${r.price}</span>` : ''}</button>`).join(''); $('hs').classList.add('on'); hsRows = rows; }
let hsRows = []; function hsClose() { $('hs').classList.remove('on'); document.body.classList.remove('hson'); hsFor = null; }
$('hsX').onclick = () => { hsClose(); };
$('hsL').addEventListener('click', (e) => { const b = e.target.closest('.hi'); if (!b) return; const r = hsRows[+b.dataset.i]; if (r && r.go) { unlock(); r.go(); } });
const spend = (n) => { if (!n) { sfx.no(); toast('Not enough coins'); return false; } meta.coins -= n; sfx.coin(); if (run && screen === 'run') hud(); saveMeta(); yardSave = 1; return true; };
function seedSheet(i) {
  const h = H(); hsOpen('p' + i, 'Plant a seed', 'Crops grow while you hold the wall. Each harvest gives a seed back.', Object.entries(Hm.CROPS).map(([c, C]) => ({ icon: icon(c), n: C.n, txt: `${h.seeds[c]} seeds · ready in ${C.days} wave${C.days > 1 ? 's' : ''}, gives ${C.yield}`, dis: !h.seeds[c], go: () => { if (Hm.plant(h, i, c)) { sfx.place(); saveMeta(); hsClose(); hint('grow', 'Seeds grow while you fight. Come back after a wave to harvest.'); } else { sfx.no(); toast('No seeds: buy them at the Seeds stall'); } } })));
}
function seedsShop() {
  const h = H(), k = Hm.freeCarrots(h); if (k) { toast(`+${k} free carrot seeds`); saveMeta(); }
  hsOpen('seeds', 'Seeds', `You have ${h.seeds.carrot} carrot, ${h.seeds.corn} corn and ${h.seeds.pumpkin} pumpkin seeds. Carrot seeds are free.`, ['corn', 'pumpkin'].map(c => ({ icon: icon(c), n: Hm.CROPS[c].n + ' seed', txt: `Ready in ${Hm.CROPS[c].days} waves, gives ${Hm.CROPS[c].yield}`, price: Hm.CROPS[c].seed, dis: meta.coins < Hm.CROPS[c].seed, go: () => { if (spend(Hm.buySeed(h, c, meta.coins))) seedsShop(); } })));
}
function decorShop() {
  const h = H(); hsOpen('carpenter', 'Carpenter', `Charm ${Hm.charm(h)}: more visitors (up to ${Hm.maxVisitors(h)} at once) and ${Math.round((Hm.tipMult(h) - 1) * 100)}% bigger rewards.`, Hm.DECOR.map(d => ({ n: d.n, txt: `+${d.charm} charm`, price: h.decor[d.id] ? 'Built' : d.cost, done: !!h.decor[d.id], dis: !h.decor[d.id] && meta.coins < d.cost, go: () => { if (h.decor[d.id]) return; if (spend(Hm.buyDecor(h, d.id, meta.coins))) { sfx.merge(); banner(d.n, `+${d.charm} charm`); hsClose(); } } })));
}
function penSheet() {
  const h = H(); const got = Hm.collectPen(h); if (got.wool || got.milk) { sfx.pick(); toast(`Collected ${got.wool ? got.wool + ' wool ' : ''}${got.milk ? got.milk + ' milk' : ''}`); saveMeta(); }
  const hungry = Object.keys(h.hungry).filter(a => h.hungry[a] && h.animals[a]);
  hsOpen('pen', 'Animals', hungry.length ? 'Hungry: they need corn in your stock to give anything.' : 'Each wave every animal eats 1 corn from your stock and gives wool or milk.', Object.entries(Hm.ANIMALS).map(([a, A]) => ({ icon: icon(A.gives), n: A.n, txt: h.animals[a] ? `Gives ${Hm.ITEMS[A.gives].n.toLowerCase()} every wave` : `Gives ${Hm.ITEMS[A.gives].n.toLowerCase()}, eats corn`, price: h.animals[a] ? 'Home' : A.cost, done: !!h.animals[a], dis: !h.animals[a] && meta.coins < A.cost, go: () => { if (h.animals[a]) return; if (spend(Hm.buyAnimal(h, a, meta.coins))) { sfx.merge(); banner(A.n, 'joined your Homestead'); hsClose(); } } })));
}
function homeTick() {
  const id = world.homeAt(), h = H(); if (id === lastHome) return; const prev = lastHome; lastHome = id; if (prev && hsFor === prev) hsClose(); if (!id) return;
  hint('home', 'The Homestead: grow crops, keep animals, fish, and help visitors. It stays between runs.');
  if (id[0] === 'p' && id !== 'pen' && id !== 'pond') { const i = +id.slice(1), p = h.plots[i];
    if (!p.open) { const c = Hm.PLOT_COST[i]; hsOpen(id, 'Open this plot', 'More plots, more crops.', [{ n: 'Clear the ground', txt: 'A new plot for planting', price: c, dis: meta.coins < c, go: () => { if (spend(Hm.openPlot(h, i, meta.coins))) { sfx.place(); hsClose(); } } }]); }
    else if (Hm.ripe(p)) { const got = Hm.harvest(h, i); M.bump(meta, 'harvests'); trophyCheck(); sfx.pick(); toast(`+${got.n} ${Hm.CROPS[got.c].n.toLowerCase()}${got.n > 1 ? 's' : ''}`); saveMeta(); }
    else if (!p.c) seedSheet(i); else toast(`${Hm.CROPS[p.c].n}: ready after ${Hm.CROPS[p.c].days - p.age} more wave${Hm.CROPS[p.c].days - p.age > 1 ? 's' : ''}`);
    return; }
  if (id === 'seeds') return seedsShop(); if (id === 'carpenter') return decorShop(); if (id === 'pen') return penSheet();
  if (id === 'pond') return openFishing(); if (id === 'inn') return openDice(); if (id === 'builder') return builderSheet(); if (Hm.SHOPS.some(S => S.id === id)) return stallSheet(id);
  if (id[0] === 'v') { const v = h.visitors[+id.slice(1)]; if (!v) return; const r = Hm.give(h, v.id);
    if (r) { meta.coins += r.gold; meta.shards += r.shards; saveMeta(); sfx.win(); banner('Thank you!', `+${r.gold} coins, +${r.shards} rune shard${r.shards > 1 ? 's' : ''}${r.seed ? ', and a ' + r.seed + ' seed' : ''}`); if (screen === 'run') hud(); trophyCheck(); yardSave = 1; }
    else { sfx.no(); toast('Not enough yet: ' + Object.entries(v.req).map(([k, n]) => `${n} ${Hm.ITEMS[k].n.toLowerCase()}`).join(' and ')); } }
}
function builderSheet() {
  const h = H(), lv = Hm.townLevel(h), nx = Hm.nextHouse(h);
  const rows = Hm.HOUSES.map((Hs, i) => { const built = !!h.houses[Hs.id], next = nx === Hs, need = Object.entries(Hs.need).map(([k, n]) => `${icon(k)}${Math.min(h.inv[k], n)}/${n}`).join(' ');
    return { n: `${Hs.n} for ${Hs.who}`, txt: built ? `${Hs.who} lives here. ${Hm.TOWN[i]}` : next ? `${need} · then: ${Hm.TOWN[i]}` : `After the ${Hm.HOUSES[i - 1].n.toLowerCase()}. Then: ${Hm.TOWN[i]}`, price: built ? 'Built' : Hs.coins, done: built, dis: !built && !Hm.canHouse(h, Hs, meta.coins),
      go: () => { if (built) return; if (!next) { sfx.no(); toast('Build the houses in order'); return; } const c = Hm.buildHouse(h, Hs.id, meta.coins); if (!c) { sfx.no(); toast(meta.coins < Hs.coins ? 'Not enough coins' : 'Not enough goods yet'); return; }
        meta.coins -= c; saveMeta(); sfx.win(); hsClose(); banner(`${Hs.who} moves in`, Hm.TOWN[i]); trophyCheck(); if (run && screen === 'run') { run.workMax = Math.max(run.workMax || 1, Hm.workersFor(h)); hud(); } } }; });
  hsOpen('builder', `Village level ${lv}`, `Build houses with coins and goods from your farm. Every villager pays ${Hm.RENT} coin a wave and can work in your yard (${Hm.workersFor(h)} worker${Hm.workersFor(h) > 1 ? 's' : ''} now).`, rows);
}
function stallSheet(id) {
  const h = H(), S0 = Hm.SHOPS.find(q => q.id === id), lv = Hm.townLevel(h);
  if (lv < S0.lv) { hsOpen(id, 'Empty stall', `This stall opens at village level ${S0.lv}. Build houses at the Builder.`, []); return; }
  const have = id === 'rune' ? 0 : h.supplies[id], left = id === 'rune' ? 2 - h.runesToday : 1;
  hsOpen(id, S0.n, id === 'rune' ? 'The Rune Trader sells 2 shards a wave.' : 'Supplies are used when your next run starts.', [{ icon: '', n: S0.n, txt: have ? 'Packed for your next run' : left ? S0.txt : 'Sold out until the next wave', price: have ? 'Packed' : S0.coins, done: !!have, dis: !have && (!left || meta.coins < S0.coins),
    go: () => { if (have) return; const c = Hm.buySupply(h, id, meta.coins); if (!c) { sfx.no(); toast(left ? 'Not enough coins' : 'Sold out'); return; } meta.coins -= c; if (id === 'rune') { meta.shards++; toast('+1 rune shard'); } saveMeta(); sfx.coin(); stallSheet(id); } }]);
}
const mgOpen = () => $('fishO').classList.contains('on') || $('diceO').classList.contains('on');
/* fishing: cast, wait for the bite, reel in fast */
let fish = null;
function openFishing() { const h = H(); if (!h.casts) { toast('The fish are shy today. Come back after the next wave.'); return; } fish = { st: 'idle' }; $('fishMsg').textContent = `${h.casts} cast${h.casts > 1 ? 's' : ''} left today. Tap Cast, wait for the bite, then reel in quickly.`; $('reel').textContent = 'Cast'; $('bob').className = ''; $('bang').classList.remove('on'); $('fishO').classList.add('on'); world.setRod(true); joyEnd(); }
$('reel').onclick = () => { unlock(); const h = H(); if (!fish) return;
  if (fish.st === 'idle') { if (!h.casts) { $('fishMsg').textContent = 'No casts left today.'; return; } h.casts--; saveMeta(); fish = { st: 'wait', f: Hm.rollFish(h) }; $('reel').textContent = 'Reel in'; $('fishMsg').textContent = 'Wait for it...'; sfx.click();
    const wait = 1200 + Math.random() * 2600; fish.nib = setTimeout(() => { if (fish.st === 'wait') $('bob').className = 'nib'; }, wait * .5); fish.tm = setTimeout(() => { if (fish.st !== 'wait') return; fish.st = 'bite'; fish.at = performance.now(); $('bob').className = 'bite'; $('bang').classList.add('on'); sfx.ready(); fish.miss = setTimeout(() => { if (fish.st !== 'bite') return; endCast(false, 'It got away. Too slow!'); }, fish.f.win * 1000); }, wait); return; }
  if (fish.st === 'wait') { clearTimeout(fish.tm); clearTimeout(fish.nib); endCast(false, 'Too soon! The fish swam off.'); return; }
  if (fish.st === 'bite') { clearTimeout(fish.miss); const res = Hm.catchFish(h, fish.f); M.bump(meta, 'fish'); trophyCheck(); saveMeta(); world.showFish(fish.f.id); sfx.merge(); endCast(true, `${fish.f.n}, ${res.size} cm${res.first ? '. New in your book!' : res.rec ? '. Your biggest yet!' : ''}`); } };
function endCast(ok, msg) { const h = H(); fish = { st: 'idle' }; $('bob').className = ''; $('bang').classList.remove('on'); $('fishMsg').textContent = msg + (h.casts ? ` ${h.casts} cast${h.casts > 1 ? 's' : ''} left.` : ' No casts left today.'); $('reel').textContent = 'Cast'; if (!ok) sfx.no(); }
$('fishX').onclick = () => { if (fish) { clearTimeout(fish.tm); clearTimeout(fish.nib); clearTimeout(fish.miss); } fish = null; $('fishO').classList.remove('on'); world.setRod(false); };
/* tavern dice */
let dg = null, diceFirst = 'me';
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function showDie(n, bust) { const d = $('die'); [...d.children].forEach((p, i) => p.classList.toggle('on', (PIPS[n] || []).includes(i))); d.classList.remove('roll'); void d.offsetWidth; d.classList.add('roll'); d.classList.toggle('bust', !!bust); }
function drawDice() { const g = dg; for (const [id, v] of [['dMe', g ? g.me : 0], ['dAi', g ? g.ai : 0]]) { $(id).querySelector('b').textContent = v; $(id).querySelector('i').style.width = Math.min(100, v / Hm.DICE_GOAL * 100) + '%'; } $('dMe').classList.toggle('on', !!g && g.who === 'me' && !g.over); $('dAi').classList.toggle('on', !!g && g.who === 'ai' && !g.over);
  $('dBet').style.display = g ? 'none' : ''; $('dPlay').style.display = g && !g.over ? '' : 'none'; }
function openDice() { const h = H(); if (!h.dice) { toast('The Innkeeper is tired. Come back after the next wave.'); return; } dg = null; joyEnd(); $('diceO').classList.add('on'); diceBets(); }
function diceBets() { const h = H(); dg = null; drawDice(); $('dTurn').textContent = h.dice ? `Pick your bet. ${h.dice} game${h.dice > 1 ? 's' : ''} left today.` : 'No more games today.';
  $('dBet').innerHTML = [5, 10, 20].map(w => `<button class="big2" data-w="${w}" ${meta.coins < w || !h.dice ? 'disabled style="opacity:.4"' : ''}>Bet ${w}</button>`).join(''); }
$('dBet').addEventListener('click', (e) => { const b = e.target.closest('button[data-w]'); if (!b || b.disabled) return; unlock(); const w = +b.dataset.w, h = H(); if (meta.coins < w || !h.dice) return; meta.coins -= w; h.dice--; saveMeta(); dg = Hm.newDice(w, diceFirst); diceFirst = diceFirst === 'me' ? 'ai' : 'me'; drawDice(); sfx.coin(); diceNext(); });
function diceNext() { const g = dg; drawDice(); if (g.over) return diceEnd(); if (g.who === 'me') { $('dTurn').textContent = g.turn ? `This turn: ${g.turn}. Roll again or hold?` : 'Your turn: roll!'; $('dHold').disabled = !g.turn; $('dHold').style.opacity = g.turn ? 1 : .45; $('dRoll').disabled = false; return; }
  $('dRoll').disabled = true; $('dHold').disabled = true; $('dTurn').textContent = g.turn ? `Innkeeper: ${g.turn} this turn...` : 'The Innkeeper rolls...';
  setTimeout(() => { if (dg !== g) return; if (g.turn && Hm.aiWantsHold(g)) { Hm.hold(g); $('dTurn').textContent = 'The Innkeeper holds.'; sfx.click(); setTimeout(() => dg === g && diceNext(), 700); return; } const d = Hm.diceRoll(g); showDie(d, d === 1); sfx.place(); if (d === 1) $('dTurn').textContent = 'The Innkeeper rolled a 1!'; setTimeout(() => dg === g && diceNext(), d === 1 ? 1000 : 650); }, 650); }
$('dRoll').onclick = () => { const g = dg; if (!g || g.who !== 'me' || g.over) return; const d = Hm.diceRoll(g); showDie(d, d === 1); sfx.place(); if (d === 1) { $('dTurn').textContent = 'A 1! You lose this turn.'; sfx.no(); drawDice(); $('dRoll').disabled = true; setTimeout(() => dg === g && diceNext(), 1000); } else diceNext(); };
$('dHold').onclick = () => { const g = dg; if (!g || g.who !== 'me' || !g.turn) return; Hm.hold(g); sfx.click(); diceNext(); };
function diceEnd() { const g = dg, won = g.over === 'me'; if (won) { meta.coins += g.wager * 2; sfx.win(); M.bump(meta, 'diceWins'); trophyCheck(); } else sfx.lose(); saveMeta(); yardSave = 1; $('dTurn').textContent = won ? `You win ${g.wager * 2} coins!` : `The Innkeeper wins your ${g.wager} coins.`; $('dPlay').style.display = 'none'; setTimeout(() => { if (dg === g && $('diceO').classList.contains('on')) diceBets(); }, 1600); }
$('diceX').onclick = () => { dg = null; $('diceO').classList.remove('on'); };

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
  } else if (screen === 'visit' && world) { if (!mgOpen()) { const v = joy || { vx: 0, vz: 0 }; world.moveSmith(v.vx, v.vz, dt); homeTick(dt); drawInv(); } world.sync(visitStub, dt, draw); }
  else if (world) world.sync(null, dt, draw);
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
    world = makeWorld($('cv'), $('scene'), $('fx'), G, { q: meta.q, home: () => meta.home });
  } catch (e) { console.error(e); $('lmsg').textContent = 'The game could not load. Check your connection and open it again.'; return; }
  await document.fonts?.load('20px Cinzel').catch(() => { });
  showHome(); $('load').classList.add('gone'); setTimeout(() => $('load').remove(), 600);
  if (!TEST) requestAnimationFrame(frame); else world.sync(null, .016);
  loadModels('assets/home.js', () => { }).then(H => world.addHome(H)).catch(e => console.warn('homestead models', e));
  window.__rf = { get run() { return run; }, meta, world, Gm, newRun: (d, s, up, opt) => startRun(Gm.newRun(d || 'normal', s, up || meta.up, opt)), M, visit: () => $('visitB').onclick(), home: showHome, layout,
    YARD, Hm, walk(x, z) { world.setSmith(x, z); }, joy(vx, vz) { joy = vx || vz ? { id: -1, vx, vz } : null; },
    tick(sec, dt = 1 / 30, quick) { draw = !quick; for (let t = 0; t < sec; t += dt) tick(dt); draw = true; world.render(); },
    bot(skill = 1) { if (run.phase === 'forge') { forgeTurn(run, skill); flushEvents(); drawPanel(); refreshPhase(); } else if (run.phase === 'fight') { fightTurn(run, skill); } } };
})();
