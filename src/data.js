// Runeforge: every number the game uses lives here.
export const VERSION = '0.1.0';
export const COLS = 6, ROWS = 4, BENCH = 5, WAVES = 10, MAXL = 5;
export const ROM = ['', 'I', 'II', 'III', 'IV', 'V'];
// level multipliers for a part's effect
export const MULT = [0, 1, 2.1, 3.5, 5.4, 8];

export const SHAPES = {
  I3: [[0, 0], [1, 0], [2, 0]],
  L3: [[0, 0], [1, 0], [0, 1]],
  V2: [[0, 0], [0, 1]],
  V3: [[0, 0], [0, 1], [0, 2]],
  H2: [[0, 0], [1, 0]],
  O1: [[0, 0]],
  O4: [[0, 0], [1, 0], [0, 1], [1, 1]],
  T4: [[0, 0], [1, 0], [2, 0], [1, 1]],
};

// st: the stat it adds to. link: boosts other parts instead of a stat. noLink: links don't boost it.
export const PARTS = {
  limbs:    { n: 'Bow Limbs',   sh: 'I3', bg: '#7a4b26', st: 'dmg',   v: 8,    w: 10, txt: v => `+${fmtN(v)} damage` },
  great:    { n: 'Great Limbs', sh: 'O4', bg: '#6a3f1f', st: 'dmg',   v: 17,   w: 5,  txt: v => `+${fmtN(v)} damage` },
  windlass: { n: 'Windlass',    sh: 'L3', bg: '#7d6230', st: 'rate',  v: .16,  w: 9,  txt: v => `+${v.toFixed(2)} shots a second` },
  gears:    { n: 'Gear Train',  sh: 'H2', bg: '#6f6a4a', st: 'rate',  v: .09,  w: 8,  txt: v => `+${v.toFixed(2)} shots a second` },
  stock:    { n: 'Oak Stock',   sh: 'V2', bg: '#5c3a22', st: 'acc',   v: 6,    w: 8,  txt: v => `+${fmtN(v)}% accuracy` },
  scope:    { n: 'Glass Scope', sh: 'O1', bg: '#46505d', st: 'crit',  v: 5,    w: 8,  txt: v => `+${fmtN(v)}% crit chance` },
  tips:     { n: 'Iron Tips',   sh: 'H2', bg: '#4f555e', st: 'critd', v: 30,   w: 7,  txt: v => `+${fmtN(v)}% crit damage` },
  rack:     { n: 'Bolt Rack',   sh: 'O4', bg: '#6a4030', st: 'bolts', v: 1, flat: 1, noLink: 1, w: 6, txt: v => `+${v} bolt${v > 1 ? 's' : ''} each shot` },
  coil:     { n: 'Storm Coil',  sh: 'O1', bg: '#3b3f6e', st: 'spec',  v: 25,   w: 6,  txt: v => `Runeshot charges ${fmtN(v)}% faster and hits ${fmtN(v)}% harder` },
  brace:    { n: 'Iron Brace',  sh: 'V3', bg: '#545a63', st: 'wall',  v: 8,    w: 6,  txt: v => `+${fmtN(v)} wall and repairs ${fmtN(v / 2)} after each wave` },
  rune:     { n: 'Rune Stone',  sh: 'O1', bg: '#2f4a6e', link: 'touch', v: 25, w: 6, txt: v => `Parts touching it work ${fmtN(v)}% better` },
  banner:   { n: 'War Banner',  sh: 'T4', bg: '#2c3f6b', link: 'row', v: 12,  w: 4,  txt: v => `Parts in its rows work ${fmtN(v)}% better` },
};
export function fmtN(v) { return Math.abs(v - Math.round(v)) < .05 ? String(Math.round(v)) : v.toFixed(1); }

export const BASE = { dmg: 16, rate: .65, acc: 72, crit: 5, critd: 150, bolts: 1, spec: 0, wall: 0 };
export const STATS = [['dmg', 'Damage'], ['rate', 'Rate'], ['acc', 'Accuracy'], ['crit', 'Crit'], ['bolts', 'Bolts']];

export const ENEMIES = {
  minion:  { n: 'Skeleton',       hp: 40,   sp: 1.6,  wd: 1,   model: 'Minion',  h: 1.75, rig: 'M', walk: 'Walking_A' },
  rogue:   { n: 'Skeleton Rogue', hp: 24,   sp: 2.8,  wd: 1.2, model: 'Rogue',   h: 1.7,  rig: 'M', walk: 'Running_A' },
  warrior: { n: 'Bone Warrior',   hp: 140,  sp: 1.1,  wd: 3,   model: 'Warrior', h: 2.05, rig: 'M', walk: 'Walking_A' },
  captain: { n: 'Bone Captain',   hp: 520,  sp: .85,  wd: 6,   model: 'Warrior', h: 3.1,  rig: 'M', walk: 'Walking_A', big: 1 },
  golem:   { n: 'Grave Colossus', hp: 3000, sp: .5,   wd: 9,   model: 'Golem',   h: 4.6,  rig: 'L', walk: 'Walking_A', boss: 1 },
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
export const HP_GROW = 1.10;   // enemy health per wave
export const DIFFS = {
  easy:   { n: 'Easy',   hp: .85, wall: 40, offerUp: .08 },
  normal: { n: 'Normal', hp: 1.2,  wall: 30, offerUp: 0 },
  hard:   { n: 'Hard',   hp: 1.6, wall: 24, offerUp: 0 },
};
export const PATH = { start: -60, wallZ: -1.7, range: -48, half: 2.8 };
export const BOLT_SPEED = 46;
export const SPECIAL = { charge: 16, mult: 6, radius: 3.6 };
export const REPAIR = 2;
export const SPARK = 13;          // every this many kills, a free part lands on the bench          // wall repaired after every wave
export const START = [['limbs', 1, 1, 1], ['stock', 1, 0, 1], ['windlass', 1, 3, 1]];
export const START_BENCH = ['scope'];
