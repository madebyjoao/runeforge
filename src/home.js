// The Homestead behind the yard: garden, animals, fishing, visitors, decorations, tavern dice.
// It is kept between runs (in meta). Every wave you hold is one day. No real-time timers.
import { rng } from './game.js';

export const ITEMS = {
  carrot:  { n: 'Carrot',  v: 2 }, corn: { n: 'Corn', v: 3 }, pumpkin: { n: 'Pumpkin', v: 6 },
  milk:    { n: 'Milk',    v: 5 }, wool: { n: 'Wool', v: 6 }, fish: { n: 'Fish', v: 4 },
};
export const CROPS = {
  carrot:  { n: 'Carrot',  days: 1, yield: 3, seed: 0, model: 'Carrot' },
  corn:    { n: 'Corn',    days: 2, yield: 3, seed: 4, model: 'Corn' },
  pumpkin: { n: 'Pumpkin', days: 3, yield: 2, seed: 8, model: 'Pumpkin' },
};
export const ANIMALS = {
  alpaca: { n: 'Alpaca', cost: 30, gives: 'wool', model: 'Alpaca' },
  cow:    { n: 'Cow',    cost: 40, gives: 'milk', model: 'Cow' },
};
// w: how often it bites; win: seconds you have to reel it in once it bites
export const FISH = [
  { id: 'tetra',    n: 'Tetra',          w: 22, win: .95, model: 'Tetra' },
  { id: 'goldfish', n: 'Goldfish',       w: 20, win: .9,  model: 'Goldfish' },
  { id: 'sunfish',  n: 'Sunfish',        w: 16, win: .85, model: 'Sunfish' },
  { id: 'betta',    n: 'Betta',          w: 11, win: .7,  model: 'Betta' },
  { id: 'koi',      n: 'Koi',            w: 10, win: .65, model: 'Koi' },
  { id: 'catfish',  n: 'Armored Catfish', w: 9, win: .62, model: 'ArmoredCatfish' },
  { id: 'piranha',  n: 'Piranha',        w: 5,  win: .5,  model: 'Piranha' },
  { id: 'puffer',   n: 'Puffer',         w: 4,  win: .48, model: 'Puffer' },
  { id: 'blobfish', n: 'Blobfish',       w: 2,  win: .42, model: 'Blobfish' },
  { id: 'angler',   n: 'Anglerfish',     w: 1,  win: .36, model: 'Anglerfish' },
];
export const DECOR = [
  { id: 'flowers',  n: 'Flower Beds',  cost: 8,  charm: 2 },
  { id: 'hay',      n: 'Hay Bales',    cost: 6,  charm: 1 },
  { id: 'bench',    n: 'Garden Bench', cost: 10, charm: 2 },
  { id: 'cart',     n: 'Old Cart',     cost: 12, charm: 2 },
  { id: 'cauldron', n: 'Soup Cauldron', cost: 14, charm: 3 },
  { id: 'bonfire',  n: 'Bonfire',      cost: 16, charm: 3 },
  { id: 'stand',    n: 'Fruit Stand',  cost: 20, charm: 4 },
  { id: 'lilies',   n: 'Water Lilies', cost: 12, charm: 3 },
  { id: 'gazebo',   n: 'Gazebo',       cost: 40, charm: 8 },
  { id: 'watermill', n: 'Watermill',   cost: 45, charm: 8 },
  { id: 'windmill', n: 'Windmill',     cost: 50, charm: 9 },
  { id: 'bell',     n: 'Bell Tower',   cost: 60, charm: 10 },
];
export const VISITORS = [
  { id: 'knight', n: 'Sir Aldric', model: 'Knight' }, { id: 'mage', n: 'Mira the Mage', model: 'Mage' },
  { id: 'ranger', n: 'Fenn the Ranger', model: 'Ranger' }, { id: 'druid', n: 'Old Bramble', model: 'Druid' },
  { id: 'rogue', n: 'Quick Tam', model: 'Rogue_Hooded' }, { id: 'barb', n: 'Brakka', model: 'Barbarian' },
];
export const PLOTS = 6, PLOTS_FREE = 2, PLOT_COST = [0, 0, 12, 16, 20, 26];
export const CASTS = 3, DICE_GAMES = 3, DICE_GOAL = 20, VISIT_DAYS = 4;

export function newHome() {
  return { v: 1, day: 0, seed: (Math.random() * 1e9) | 0, inv: { carrot: 0, corn: 0, pumpkin: 0, milk: 0, wool: 0, fish: 0 }, seeds: { carrot: 3, corn: 1, pumpkin: 0 },
    plots: Array.from({ length: PLOTS }, (_, i) => ({ open: i < PLOTS_FREE, c: null, age: 0 })), animals: {}, pen: { wool: 0, milk: 0 }, hungry: {},
    casts: CASTS, dice: DICE_GAMES, fish: {}, visitors: [], decor: {}, nid: 1, totalVisits: 0, houses: {}, supplies: {}, runesToday: 0 };
}
export function loadHome(h) {
  const d = newHome(); if (!h || h.v !== 1) return d;
  return { ...d, ...h, inv: { ...d.inv, ...h.inv }, seeds: { ...d.seeds, ...h.seeds }, pen: { ...d.pen, ...h.pen }, houses: { ...(h.houses || {}) }, supplies: { ...(h.supplies || {}) }, plots: (h.plots || d.plots).concat(d.plots).slice(0, PLOTS) };
}
const R = (h) => { h.seed = (h.seed * 16807 + 11) % 2147483647; return (h.seed % 100000) / 100000; };
export const charm = (h) => DECOR.reduce((a, d) => a + (h.decor[d.id] ? d.charm : 0), 0);
export const maxVisitors = (h) => Math.min(3, 1 + Math.floor(charm(h) / 10));
export const tipMult = (h) => 1 + charm(h) * .015;
export const castsPerDay = (h) => CASTS + (charm(h) >= 20 ? 1 : 0);

/* ---------- a new day (after each wave held) ---------- */
export function newDay(h) {
  const ev = []; h.day++;
  for (const p of h.plots) if (p.c) p.age++;
  for (const [a, A] of Object.entries(ANIMALS)) { if (!h.animals[a]) continue; if (h.inv.corn > 0) { h.inv.corn--; h.pen[A.gives]++; h.hungry[a] = 0; } else h.hungry[a] = 1; }
  h.casts = castsPerDay(h); h.dice = DICE_GAMES; h.runesToday = 0;
  const rent = townLevel(h) * RENT; if (rent) ev.push({ e: 'rent', coins: rent });
  h.visitors.forEach(v => v.days--); const left = h.visitors.filter(v => v.days <= 0); h.visitors = h.visitors.filter(v => v.days > 0); left.forEach(v => ev.push({ e: 'visitorLeft', v }));
  if (h.visitors.length < maxVisitors(h) && R(h) < .65 + charm(h) * .01) { const v = makeVisitor(h); h.visitors.push(v); ev.push({ e: 'visitor', v }); }
  return ev;
}
function makeVisitor(h) {
  const taken = new Set(h.visitors.map(v => v.who)); const pool = VISITORS.filter(v => !taken.has(v.id)); const who = pool[Math.floor(R(h) * pool.length)] || VISITORS[0];
  const can = ['carrot', 'fish']; if (h.day >= 2 || h.seeds.corn || h.inv.corn) can.push('corn'); if (h.day >= 4 || h.seeds.pumpkin) can.push('pumpkin'); if (h.animals.alpaca) can.push('wool'); if (h.animals.cow) can.push('milk');
  const req = {}; const kinds = h.day >= 3 && R(h) < .5 ? 2 : 1;
  for (let i = 0; i < kinds; i++) { const it = can[Math.floor(R(h) * can.length)]; req[it] = (req[it] || 0) + 1 + Math.floor(R(h) * Math.min(4, 1 + h.day / 3)); }
  const val = Object.entries(req).reduce((a, [k, n]) => a + ITEMS[k].v * n, 0);
  const seed = R(h) < .35 ? (R(h) < .5 ? 'corn' : 'pumpkin') : null;
  return { id: h.nid++, who: who.id, req, gold: Math.round(val * 1.4), shards: Math.max(1, Math.round(val / 9)), seed, days: VISIT_DAYS };
}
export const canGive = (h, v) => Object.entries(v.req).every(([k, n]) => h.inv[k] >= n);
// returns the reward; gold goes to the run, shards to the Workshop
export function give(h, id) {
  const v = h.visitors.find(q => q.id === id); if (!v || !canGive(h, v)) return null;
  for (const [k, n] of Object.entries(v.req)) h.inv[k] -= n;
  h.visitors = h.visitors.filter(q => q !== v); h.totalVisits++;
  const gold = Math.round(v.gold * tipMult(h) * (townLevel(h) >= 6 ? 2 : 1)); if (v.seed) h.seeds[v.seed] = (h.seeds[v.seed] || 0) + 1;
  return { gold, shards: v.shards, seed: v.seed, who: v.who };
}

/* ---------- garden ---------- */
export const ripe = (p) => p.c && p.age >= CROPS[p.c].days;
export function plant(h, i, c) { const p = h.plots[i]; if (!p || !p.open || p.c || !(h.seeds[c] > 0)) return false; h.seeds[c]--; p.c = c; p.age = 0; return true; }
export function harvest(h, i) { const p = h.plots[i]; if (!ripe(p)) return null; const c = p.c, n = CROPS[c].yield; h.inv[c] += n; h.seeds[c]++; p.c = null; p.age = 0; return { c, n }; }
export function openPlot(h, i, gold) { const p = h.plots[i]; if (!p || p.open || gold < PLOT_COST[i]) return 0; p.open = true; return PLOT_COST[i]; }
export function freeCarrots(h) { if (h.seeds.carrot >= 3) return 0; const k = 3 - h.seeds.carrot; h.seeds.carrot = 3; return k; }
export function buySeed(h, c, gold) { const cost = CROPS[c].seed; if (!cost || gold < cost) return 0; h.seeds[c] = (h.seeds[c] || 0) + 1; return cost; }

/* ---------- animals ---------- */
export function buyAnimal(h, a, gold) { if (h.animals[a] || gold < ANIMALS[a].cost) return 0; h.animals[a] = 1; return ANIMALS[a].cost; }
export function collectPen(h) { const got = { ...h.pen }; h.inv.wool += h.pen.wool; h.inv.milk += h.pen.milk; h.pen = { wool: 0, milk: 0 }; return got; }

/* ---------- fishing ---------- */
export function rollFish(h) { const tot = FISH.reduce((a, f) => a + f.w, 0); let x = R(h) * tot; for (const f of FISH) { x -= f.w; if (x <= 0) return f; } return FISH[0]; }
export function catchFish(h, f) { const e = h.fish[f.id] || { n: 0, best: 0 }; const size = Math.round((8 + R(h) * 30) * (1 + (10 - f.w / 2.2) * .08)) ; e.n++; const rec = size > e.best; e.best = Math.max(e.best, size); h.fish[f.id] = e; h.inv.fish++; return { size, rec, first: e.n === 1 }; }

/* ---------- decorations ---------- */
export function buyDecor(h, id, gold) { const d = DECOR.find(q => q.id === id); if (!d || h.decor[id] || gold < d.cost) return 0; h.decor[id] = 1; return d.cost; }

/* ---------- tavern dice: first to 20; roll as long as you dare, a 1 loses the turn ---------- */
export function newDice(wager, first = 'me') { return { wager, me: 0, ai: 0, turn: 0, who: first, first, last: 0, over: null, log: [] }; }
export function diceRoll(g, r = Math.random) { const d = 1 + Math.floor(r() * 6); g.last = d; if (d === 1) { g.log.push({ who: g.who, d, bust: 1 }); g.turn = 0; g.who = g.who === 'me' ? 'ai' : 'me'; } else { g.turn += d; g.log.push({ who: g.who, d }); if ((g.who === 'me' ? g.me : g.ai) + g.turn >= DICE_GOAL) hold(g); } return d; }
export function hold(g) { if (g.who === 'me') g.me += g.turn; else g.ai += g.turn; g.turn = 0; if (g.me >= DICE_GOAL) g.over = 'me'; else if (g.ai >= DICE_GOAL) g.over = 'ai'; else g.who = g.who === 'me' ? 'ai' : 'me'; }
// the Apprentice holds at 10, but keeps rolling when you are about to win
export const aiWantsHold = (g) => g.ai + g.turn >= DICE_GOAL || (g.me >= 16 ? g.turn >= 16 : g.turn >= 12);
export { rng };

/* ---------- the village: build houses with coins and goods, villagers move in ---------- */
export const HOUSES = [
  { id: 'h1', n: 'Cottage',     model: 'home_A',  h: 3.6, coins: 25,  need: { carrot: 6 },                     who: 'Rowan', look: 'Knight' },
  { id: 'h2', n: 'Cottage',     model: 'home_B',  h: 3.6, coins: 40,  need: { corn: 4, fish: 2 },              who: 'Elsie', look: 'Mage' },
  { id: 'h3', n: 'Farmhouse',   model: 'home_A',  h: 4.4, coins: 60,  need: { pumpkin: 3, milk: 2 },           who: 'Bram',  look: 'Barbarian' },
  { id: 'h4', n: 'Tall House',  model: 'home_B',  h: 4.6, coins: 80,  need: { wool: 3, fish: 4 },              who: 'Wren',  look: 'Ranger' },
  { id: 'h5', n: 'Mill House',  model: 'watermill', h: 4.2, coins: 110, need: { corn: 6, milk: 3, wool: 3 },  who: 'Hazel', look: 'Druid' },
  { id: 'h6', n: 'Watchtower',  model: 'tower_A', h: 6,   coins: 150, need: { pumpkin: 4, fish: 6, wool: 4 },  who: 'Kit',   look: 'Rogue_Hooded' },
];
export const TOWN = ['A second worker for your yard', 'The Baker opens', 'A third worker for your yard', 'The Stonemason opens', 'The Rune Trader opens', 'Village Fair: visitors pay double'];
export const SHOPS = [
  { id: 'bread',  n: 'Fresh Bread', lv: 2, coins: 15, txt: '+8 gold when your next run starts' },
  { id: 'mortar', n: 'Mortar',      lv: 4, coins: 20, txt: '+12 wall in your next run' },
  { id: 'rune',   n: 'Rune Shard',  lv: 5, coins: 30, txt: 'For the Workshop. 2 a day' },
];
export const RENT = 1;
export const townLevel = (h) => HOUSES.filter(H => h.houses && h.houses[H.id]).length;
export const nextHouse = (h) => HOUSES.find(H => !h.houses[H.id]) || null;
export const workersFor = (h) => 1 + (townLevel(h) >= 1 ? 1 : 0) + (townLevel(h) >= 3 ? 1 : 0);
export const canHouse = (h, H, coins) => !!H && !h.houses[H.id] && nextHouse(h) === H && coins >= H.coins && Object.entries(H.need).every(([k, n]) => h.inv[k] >= n);
// returns the coins spent
export function buildHouse(h, id, coins) { const H = HOUSES.find(q => q.id === id); if (!canHouse(h, H, coins)) return 0; for (const [k, n] of Object.entries(H.need)) h.inv[k] -= n; h.houses[id] = 1; return H.coins; }
export function buySupply(h, id, coins) {
  const S = SHOPS.find(q => q.id === id); if (!S || townLevel(h) < S.lv || coins < S.coins) return 0;
  if (id === 'rune') { if (h.runesToday >= 2) return 0; h.runesToday++; return S.coins; }
  if (h.supplies[id]) return 0; h.supplies[id] = 1; return S.coins;
}
// supplies are used up when a run starts
export function takeSupplies(h) { const o = { gold: h.supplies.bread ? 8 : 0, wall: h.supplies.mortar ? 12 : 0, workers: workersFor(h) }; h.supplies = {}; return o; }
// the village, through the gate at the back of the Homestead
export const VILLAGE = { z0: 42.6, z1: 61, gateZ: 41.4, builder: [-2.2, 44.6],
  lots: [[-6.6, 47], [6.6, 47], [-6.6, 53], [6.6, 53], [-6.6, 58.8], [6.6, 58.8]], stalls: { bread: [-3.4, 50.2], mortar: [3.4, 50.2], rune: [3.4, 56.2] }, well: [-3.4, 56.4] };


// where things are in the Homestead (x across, z away from the wall); the yard ends at the fence at z 22.4
export const HOME_POS = {
  plots: [[-8.2, 25], [-6.2, 25], [-4.2, 25], [-8.2, 27.4], [-6.2, 27.4], [-4.2, 27.4]],
  seeds: [-2.2, 24.4], carpenter: [1.8, 24.4], pen: { x0: 3.4, x1: 9.2, z0: 24.4, z1: 30.2, pad: [2.4, 27.3] },
  pond: { x: -6, z: 34.5, r: 3.3, pad: [-1.9, 34.5] }, inn: { at: [6.8, 37.4], pad: [4, 36.3] },
  visitors: [[-1, 38.8], [1.4, 38.4], [3.2, 39.4]], gate: [0, 63],
  decor: { flowers: [-9.4, 23.4], hay: [9.2, 31.6], bench: [1.8, 32.6], cart: [9, 34.2], cauldron: [3.6, 31.6], bonfire: [0.2, 29.8],
    stand: [-2.3, 29.2], lilies: [-6, 34.5], gazebo: [6.4, 33.6], watermill: [-9.2, 39.2], windmill: [-9.1, 30.4], bell: [8.8, 40.2] },
};
