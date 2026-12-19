// Runeforge: every number the game uses lives here.
export const VERSION = '0.6.0';
export const COLS = 6, ROWS = 4, BENCH = 5, WAVES = 10, MAXL = 5;
export const ROM = ['', 'I', 'II', 'III', 'IV', 'V'];
// level multipliers for a part's effect
export const MULT = [0, 1, 2.1, 3.5, 5.4, 8];

export const SHAPES = {
  I3: [[0, 0], [1, 0], [2, 0]],
  L3: [[0, 0], [1, 0], [0, 1]],
  J3: [[0, 0], [1, 0], [1, 1]],
  V2: [[0, 0], [0, 1]],
  V3: [[0, 0], [0, 1], [0, 2]],
  H2: [[0, 0], [1, 0]],
  O1: [[0, 0]],
  O4: [[0, 0], [1, 0], [0, 1], [1, 1]],
  T4: [[0, 0], [1, 0], [2, 0], [1, 1]],
};

// st: the stat it adds to. link: boosts other parts instead of a stat. noLink: links don't boost it. w: how often the shop offers it.
export const PARTS = {
  limbs:    { n: 'Bow Limbs',    sh: 'I3', bg: '#7a4b26', st: 'dmg',    v: 8,   w: 10, txt: v => `+${fmtN(v)} damage` },
  great:    { n: 'Great Limbs',  sh: 'O4', bg: '#6a3f1f', st: 'dmg',    v: 17,  w: 5,  txt: v => `+${fmtN(v)} damage` },
  windlass: { n: 'Windlass',     sh: 'L3', bg: '#7d6230', st: 'rate',   v: .16, w: 9,  txt: v => `+${v.toFixed(2)} shots a second` },
  gears:    { n: 'Gear Train',   sh: 'H2', bg: '#6f6a4a', st: 'rate',   v: .09, w: 8,  txt: v => `+${v.toFixed(2)} shots a second` },
  stock:    { n: 'Oak Stock',    sh: 'V2', bg: '#5c3a22', st: 'acc',    v: 6,   w: 7,  txt: v => `+${fmtN(v)}% accuracy` },
  scope:    { n: 'Glass Scope',  sh: 'O1', bg: '#46505d', st: 'crit',   v: 5,   w: 8,  txt: v => `+${fmtN(v)}% crit chance` },
  tips:     { n: 'Iron Tips',    sh: 'H2', bg: '#4f555e', st: 'critd',  v: 30,  w: 6,  txt: v => `+${fmtN(v)}% crit damage` },
  bodkin:   { n: 'Bodkin Heads', sh: 'H2', bg: '#5a4d5e', st: 'pierce', v: 4,   w: 6,  txt: v => `Ignores ${fmtN(v)} armour` },
  rack:     { n: 'Bolt Rack',    sh: 'O4', bg: '#6a4030', st: 'bolts',  v: 1, flat: 1, noLink: 1, w: 6, txt: v => `+${v} bolt${v > 1 ? 's' : ''} each shot` },
  ember:    { n: 'Ember Flask',  sh: 'J3', bg: '#7a3a12', st: 'burn',   v: 5,   w: 6,  txt: v => `Hits burn for ${fmtN(v)} a second` },
  frost:    { n: 'Frost Core',   sh: 'O1', bg: '#2e5a6e', st: 'slow',   v: 10,  w: 6,  txt: v => `Hits slow by ${fmtN(Math.min(60, v))}%` },
  coil:     { n: 'Storm Coil',   sh: 'O1', bg: '#3b3f6e', st: 'spec',   v: 25,  w: 5,  txt: v => `Runeshot charges ${fmtN(v)}% faster and hits ${fmtN(v)}% harder` },
  brace:    { n: 'Iron Brace',   sh: 'V3', bg: '#545a63', st: 'wall',   v: 8,   w: 5,  txt: v => `+${fmtN(v)} wall, repairs ${fmtN(v / 2)} after each wave` },
  rune:     { n: 'Rune Stone',   sh: 'O1', bg: '#2f4a6e', link: 'touch', v: 25, w: 6, txt: v => `Parts touching it work ${fmtN(v)}% better` },
  banner:   { n: 'War Banner',   sh: 'T4', bg: '#2c3f6b', link: 'row', v: 12,   w: 4, txt: v => `Parts in its rows work ${fmtN(v)}% better` },
};
export function fmtN(v) { return Math.abs(v - Math.round(v)) < .05 ? String(Math.round(v)) : v.toFixed(1); }
// two parts touching make a combo; found ones are kept in the book
export const COMBOS = [
  { id: 'marksman', n: 'Marksman',     a: 'scope', b: 'tips',     txt: '+8% crit chance, +40% crit damage' },
  { id: 'siege',    n: 'Siege Engine', a: 'great', b: 'windlass', txt: '+15% damage' },
  { id: 'clock',    n: 'Clockwork',    a: 'gears', b: 'windlass', txt: '+12% shots a second' },
  { id: 'weaver',   n: 'Runeweaver',   a: 'rune',  b: 'rune',     txt: 'Touching Rune Stones boost 50% more' },
  { id: 'bulwark',  n: 'Bulwark',      a: 'brace', b: 'stock',    txt: '+8 wall' },
  { id: 'wildfire', n: 'Wildfire',     a: 'ember', b: 'coil',     txt: 'Burning hurts 50% more' },
  { id: 'shatter',  n: 'Shatter',      a: 'frost', b: 'bodkin',   txt: 'Slowed enemies take 20% more damage' },
];

export const BASE = { dmg: 16, rate: .65, acc: 72, crit: 5, critd: 150, bolts: 1, spec: 0, wall: 0, burn: 0, slow: 0, pierce: 0, shatter: 0 };
export const STATS = [['dmg', 'Damage'], ['rate', 'Rate'], ['acc', 'Accuracy'], ['crit', 'Crit'], ['bolts', 'Bolts']];

// ar: armour, taken off every hit (Bodkin Heads ignore it; a hit always does at least a quarter)
export const ENEMIES = {
  minion:  { n: 'Skeleton',       hp: 40,   sp: 1.6,  wd: 1,   ar: 0,  gold: .3,  model: 'Minion',  h: 2.1,  rig: 'M', walk: 'Walking_A' },
  rogue:   { n: 'Skeleton Rogue', hp: 24,   sp: 2.8,  wd: 1.2, ar: 0,  gold: .3,  model: 'Rogue',   h: 2.05, rig: 'M', walk: 'Running_A' },
  warrior: { n: 'Bone Warrior',   hp: 120,  sp: 1.1,  wd: 3,   ar: 6,  gold: 1,   model: 'Warrior', h: 2.45, rig: 'M', walk: 'Walking_A' },
  captain: { n: 'Bone Captain',   hp: 460,  sp: .85,  wd: 6,   ar: 10, gold: 4,  model: 'Warrior', h: 3.6,  rig: 'M', walk: 'Walking_A', big: 1 },
  golem:   { n: 'Grave Colossus', hp: 2800, sp: .5,   wd: 9,   ar: 14, gold: 12, model: 'Golem',   h: 5.2,  rig: 'L', walk: 'Walking_A', boss: 1 },
  // the Realm's other enemies
  mage:    { n: 'Bone Mage',      hp: 55,   sp: 1.25, wd: 1.5, ar: 0,  gold: .6, model: 'Mage',    h: 2.15, rig: 'M', walk: 'Walking_A', heal: { amt: .12, r: 4.5, every: 4 } },
  wolf:    { n: 'Dire Wolf',      hp: 30,   sp: 4,    wd: 1.5, ar: 0,  gold: .4, model: 'Wolf',    h: 1.35, rig: 'Q', walk: 'Gallop' },
  ashen:   { n: 'Ashen Guard',    hp: 150,  sp: 1,    wd: 3.5, ar: 9,  gold: 1.3, model: 'Warrior', h: 2.5, rig: 'M', walk: 'Walking_A', noBurn: 1, tint: [.35, .08, .04] },
  bog:     { n: 'Bog Colossus',   hp: 2600, sp: .5,   wd: 9,   ar: 12, gold: 12, model: 'Golem',   h: 5.2,  rig: 'L', walk: 'Walking_A', boss: 1, regen: .008, tint: [.05, .22, .08] },
  frostg:  { n: 'Frost Colossus', hp: 2700, sp: .5,   wd: 10,  ar: 24, gold: 12, model: 'Golem',   h: 5.4,  rig: 'L', walk: 'Walking_A', boss: 1, tint: [.12, .2, .32] },
  ashg:    { n: 'Ash Colossus',   hp: 3000, sp: .5,   wd: 11,  ar: 18, gold: 12, model: 'Golem',   h: 5.4,  rig: 'L', walk: 'Walking_A', boss: 1, noBurn: 1, tint: [.32, .07, .02] },
  necro:   { n: 'The Necromancer', hp: 4200, sp: .42, wd: 14,  ar: 10, gold: 20, model: 'Necro',   h: 3.4,  rig: 'M', walk: 'Walking_A', boss: 1, summon: { type: 'minion', n: 3, every: 6.5 } },
};
// a wave: groups of [type, count, gap between spawns (s), start time (s)]
export const WAVE_LIST = [
  [['minion', 8, 2.2, 0]],
  [['minion', 12, 1.6, 0], ['rogue', 4, 2, 8]],
  [['minion', 12, 1.4, 0], ['rogue', 8, 1.3, 4]],
  [['minion', 12, 1.4, 0], ['warrior', 3, 5, 5], ['rogue', 8, 1, 10]],
  [['captain', 1, 1, 6], ['minion', 14, 1.2, 0], ['rogue', 6, 1.2, 8], ['warrior', 2, 6, 12]],
  [['minion', 16, 1.1, 0], ['warrior', 5, 3.5, 3], ['rogue', 10, .9, 8]],
  [['rogue', 12, .5, 0], ['minion', 16, 1, 5], ['warrior', 6, 3, 6]],
  [['minion', 18, .9, 0], ['warrior', 7, 2.6, 2], ['rogue', 12, .8, 10], ['captain', 1, 1, 16]],
  [['minion', 22, .8, 0], ['warrior', 9, 2.2, 0], ['rogue', 14, .7, 8], ['captain', 2, 8, 10]],
  [['golem', 1, 1, 4], ['minion', 20, .9, 0], ['warrior', 7, 3, 6], ['rogue', 12, .9, 14], ['captain', 2, 10, 18]],
];
// endless waves after 10: wave 9 grown, a captain more every 2 waves, a colossus every 5
export function waveList(w) {
  if (w <= WAVE_LIST.length) return WAVE_LIST[w - 1];
  const k = 1 + .16 * (w - 10), out = WAVE_LIST[8].filter(g => g[0] !== 'captain').map(([t, n, gap, t0]) => [t, Math.round(n * k), gap / Math.sqrt(k), t0]);
  out.push(['captain', 1 + Math.floor((w - 9) / 2), 7, 8]); if (w % 5 === 0) out.push(['golem', 1 + Math.floor((w - 10) / 10), 12, 4]);
  return out;
}
// The Realm: five regions freed one by one. hp: enemy health on top of the difficulty. look: sky, fog, ground, trees.
export const REGIONS = [
  { id: 'greenvale', n: 'Greenvale',     txt: 'Green hills and the first skeletons.', hp: 1,    boss: 'golem',  look: 'green',   adds: [] },
  { id: 'marsh',     n: 'Bone Marsh',    txt: 'Bone Mages heal the dead around them.', hp: 1.12, boss: 'bog',    look: 'marsh',   adds: ['mage'] },
  { id: 'frost',     n: 'Frostpeak',     txt: 'Dire Wolves run in fast packs.', hp: 1.24, boss: 'frostg', look: 'frost',   adds: ['wolf'] },
  { id: 'ember',     n: 'Ember Wastes',  txt: 'Ashen Guards wear armour and do not burn.', hp: 1.36, boss: 'ashg',   look: 'ember',   adds: ['ashen'] },
  { id: 'citadel',   n: 'Dark Citadel',  txt: 'Every foe, and the Necromancer who raises the dead.', hp: 1.48, boss: 'necro',  look: 'citadel', adds: ['mage', 'wolf', 'ashen'] },
];
// a region changes the waves: new enemies join, the boss changes
export function regionWaves(region, w) {
  const R0 = REGIONS.find(q => q.id === region) || REGIONS[0], base = waveList(w).map(g => [...g]);
  for (const g of base) { if (g[0] === 'golem') g[0] = R0.boss; }
  if (region === 'frost') for (const g of base) if (g[0] === 'rogue') { g[0] = 'wolf'; g[1] = Math.round(g[1] * 1.1); }
  if (region === 'ember') for (const g of base) if (g[0] === 'warrior') g[0] = 'ashen';
  if (region === 'marsh' && w >= 2) base.push(['mage', Math.ceil(w / 2), 4, 6]);
  if (region === 'citadel') { if (w >= 2) base.push(['mage', Math.ceil(w / 3), 5, 7]); base.push(['wolf', Math.ceil(w * .8), .7, 10]); for (const g of base) if (g[0] === 'warrior' && w % 2) g[0] = 'ashen'; }
  return base;
}
// Ballista frames: base stats and the grid's shape (x marks a cell you can't use). Unlocked with stars.
export const FRAMES = [
  { id: 'classic',  n: 'Field Ballista', txt: 'Balanced. The one you know.', stars: 0, base: {}, grid: ['......', '......', '......', '......'] },
  { id: 'repeater', n: 'Repeater',       txt: 'Fires fast, hits light. A long, low grid.', stars: 2, base: { dmg: 11, rate: 1.3, acc: 68 }, grid: ['.......', '.......', '.......'] },
  { id: 'siege',    n: 'Siege Bow',      txt: 'Slow, huge hits, big crits. A round grid.', stars: 5, base: { dmg: 35, rate: .32, acc: 82, critd: 170 }, grid: ['x...x', '.....', '.....', '.....', 'x...x'] },
  { id: 'rune',     n: 'Rune Engine',    txt: 'Runeshot charges twice as fast. A cross grid.', stars: 9, base: { dmg: 14, rate: .6, spec: 100 }, grid: ['xx..xx', '......', '......', '......', 'xx..xx'] },
];
// Legend tiers unlock after a Hard win in a region; every tier keeps the ones before it
export const LEGEND = [
  { n: 'Legend 1', txt: 'Enemies have more health.' },
  { n: 'Legend 2', txt: 'Enemies move 10% faster.' },
  { n: 'Legend 3', txt: 'Shop prices +1.' },
  { n: 'Legend 4', txt: 'The wall starts weaker.' },
  { n: 'Legend 5', txt: 'Bosses have 50% more health.' },
];
export const HP_GROW = 1.115;   // enemy health per wave
export const DIFFS = {
  easy:   { n: 'Easy',   hp: .85, wall: 40, up: .08, shards: 1 },
  normal: { n: 'Normal', hp: 1.25, wall: 30, up: 0,   shards: 2 },
  hard:   { n: 'Hard',   hp: 1.7, wall: 24, up: 0,   shards: 3 },
  legend: { n: 'Legend', hp: 2,   wall: 22, up: 0,   shards: 4 },
};
export const PATH = { start: -60, wallZ: -1.7, range: -48, half: 2.8 };
export const BOLT_SPEED = 46;
export const SPECIAL = { charge: 16, mult: 6, radius: 3.6 };
export const REPAIR = 2;          // wall repaired after every wave
export const START = [['limbs', 1, 1, 1], ['stock', 1, 0, 1], ['windlass', 1, 3, 1]];
// gold and the shop
export const GOLD = { start: 6, wave: 3 };              // clearing wave w gives w + 3
export const SHOP = { n: 4, reroll: 1 };
export const PRICE = { 1: 3, 2: 4, 3: 5, 4: 6 };        // by number of cells, for level I
export const PRICE_L = [0, 1, 2.2, 3.8, 6, 9];
// Workshop: lasting upgrades bought with rune shards (earned per wave held; more on harder difficulties)
export const WORKSHOP = [
  { id: 'chest',  n: 'War Chest',    max: 3, cost: [8, 14, 22],  txt: '+4 gold at the start of a run' },
  { id: 'stone',  n: 'Stone Mason',  max: 3, cost: [10, 18, 28], txt: '+5 wall' },
  { id: 'bench',  n: 'Long Bench',   max: 2, cost: [12, 26],     txt: '+1 bench slot' },
  { id: 'haggle', n: 'Haggler',      max: 1, cost: [16],         txt: 'The first reroll each wave is free' },
  { id: 'runeS',  n: 'Rune Cutter',  max: 1, cost: [24],         txt: 'Start with a Rune Stone' },
  { id: 'wide',   n: 'Wider Frame',  max: 1, cost: [36],         txt: 'The grid gets a 7th column' },
  { id: 'tall',   n: 'Taller Frame', max: 1, cost: [50],         txt: 'The grid gets a 5th row' },
];
export const WIN_SHARDS = { easy: 5, normal: 10, hard: 15, legend: 20 };

// The castle yard behind the wall (x across, z away from the wall). Played between waves; no timers.
// pad: where you stand. cost: gold to build (0 = there from the start). needs: built first.
export const YARD = {
  bounds: { x0: -10, x1: 10, z0: 4.2, z1: 61, fenceZ: 22.4, villageZ: 41.4, gate: 2.2 },
  chest:   { n: 'Loot Chest',  pad: [-2.6, 5.2],  model: 'Chest',     at: [-2.6, 4.2],  cost: 0 },
  ladder:  { n: 'Ballista',    pad: [2.8, 7.1],   model: null,        at: [2.8, 3.4],   cost: 0, txt: 'Bring forged parts here' },
  market:  { n: 'Merchant',    pad: [-6.2, 9],    model: 'Market',    at: [-8.2, 9],    cost: 0, txt: 'The shop' },
  mine:    { n: 'Ore Cart',    pad: [6.2, 9],     model: 'Mine',      at: [8.2, 9],     cost: 0, txt: 'Ore after every wave' },
  pack:    { n: 'Big Backpack', pad: [0, 10],     model: 'Tent',      at: [0, 8.6],     cost: 6,  txt: 'Carry 20 instead of 10' },
  forge:   { n: 'Forge',       pad: [-5.4, 13.6], model: 'Smithy',    at: [-8, 14],     cost: 10, txt: '3 ore make a part' },
  mason:   { n: 'Mason',       pad: [5.4, 13.6],  model: 'Mason',     at: [8, 14],      cost: 10, txt: '1 ore repairs 3 wall' },
  fletch:  { n: 'Fletcher',    pad: [-5.2, 18.4], model: 'Archery',   at: [-7.8, 19],   cost: 16, txt: '+10% damage' },
  altar:   { n: 'Rune Altar',  pad: [5.2, 18.4],  model: 'Church',    at: [7.8, 19],    cost: 20, txt: 'Runeshot charges 30% faster' },
  helper:  { n: "Workers' Lodge", pad: [2.6, 18.9], model: 'Tavern',  at: [3.8, 21],    cost: 14, txt: 'A worker carries for you' },
};
// station levels I-III: upgrade costs and what each level gives
export const LEVELS = {
  mine:   { up: [12, 22], txt: ['4 ore a wave', '7 ore a wave', '10 ore a wave'], ore: [0, 3, 6] },
  forge:  { up: [20, 32], txt: ['Parts are level I', '30% are level II', '60% are level II'], l2: [0, .3, .6] },
  mason:  { up: [8, 14],  txt: ['1 ore fixes 3 wall', '1 ore fixes 5 wall', '1 ore fixes 7 wall'], fix: [3, 5, 7] },
  pack:   { up: [8, 14],  txt: ['Carry 20', 'Carry 30', 'Carry 40'], cap: [20, 30, 40] },
  fletch: { up: [24, 36], txt: ['+10% damage', '+20% damage', '+30% damage'], dmg: [.1, .2, .3] },
  altar:  { up: [22, 34], txt: ['Runeshot 30% faster', '50% faster', '70% faster'], spec: [30, 50, 70] },
};
// workers from the Lodge: the first comes with it; more need houses in the village
export const WORK = { hire: [0, 16, 26], speed: 2.8, carry: 6 };
export const YARD_RULES = { cap: 10, capBig: 20, forgeOre: 3, masonWall: 3, table: 4, oreBase: 4, oreMax: 30 };
