// Long-term progress: stars per region, frames, Legend tiers, trophies.
import { REGIONS, FRAMES, COMBOS } from './data.js';
import { FISH, charm, townLevel } from './home.js';

// stars: a win on Easy, Normal and Hard in a region (a harder win also gives the easier stars)
export const starsIn = (meta, reg) => { const w = (meta.rwins || {})[reg] || {}; return w.hard || w.legend ? 3 : w.normal ? 2 : w.easy ? 1 : 0; };
export const totalStars = (meta) => REGIONS.reduce((a, r) => a + starsIn(meta, r.id), 0);
export const regionOpen = (meta, i) => i === 0 || starsIn(meta, REGIONS[i - 1].id) > 0;
export const legendOpen = (meta, reg) => !!(((meta.rwins || {})[reg] || {}).hard);
export const legendBest = (meta, reg) => ((meta.lwins || {})[reg] || 0);
export const frameOpen = (meta, f) => totalStars(meta) >= f.stars;

// counters kept in meta.st
export const st = (meta, k) => (meta.st || {})[k] || 0;
export function bump(meta, k, n = 1) { meta.st = meta.st || {}; meta.st[k] = (meta.st[k] || 0) + n; }
export function best(meta, k, v) { meta.st = meta.st || {}; meta.st[k] = Math.max(meta.st[k] || 0, v); }

const freed = (m) => REGIONS.filter(r => starsIn(m, r.id) > 0).length;
export const TROPHIES = [
  { id: 'win1',     n: 'First Victory',    txt: 'Win a run',                       goal: 1,    of: m => st(m, 'wins'),        shards: 5 },
  { id: 'kills500', n: 'Bone Breaker',     txt: 'Defeat 500 enemies',              goal: 500,  of: m => st(m, 'kills'),       shards: 5 },
  { id: 'kills3k',  n: 'Bone Collector',   txt: 'Defeat 3000 enemies',             goal: 3000, of: m => st(m, 'kills'),       shards: 15 },
  { id: 'merge50',  n: 'Smith',            txt: 'Merge 50 times',                  goal: 50,   of: m => st(m, 'merges'),      shards: 5 },
  { id: 'levelV',   n: 'Master Smith',     txt: 'Merge a part to level V',         goal: 5,    of: m => st(m, 'maxLevel'),    shards: 8 },
  { id: 'combo4',   n: 'Tinkerer',         txt: 'Find 4 combos',                   goal: 4,    of: m => Object.keys(m.found || {}).length, shards: 6 },
  { id: 'comboAll', n: 'Inventor',         txt: 'Find every combo',                goal: COMBOS.length, of: m => Object.keys(m.found || {}).length, shards: 15 },
  { id: 'boss3',    n: 'Giant Slayer',     txt: 'Defeat 3 bosses',                 goal: 3,    of: m => st(m, 'bosses'),      shards: 8 },
  { id: 'necro',    n: 'Light in the Dark', txt: 'Defeat the Necromancer',         goal: 1,    of: m => st(m, 'necro'),       shards: 20 },
  { id: 'free3',    n: 'Liberator',        txt: 'Free 3 regions',                  goal: 3,    of: freed,                     shards: 10 },
  { id: 'freeAll',  n: 'Realm Restored',   txt: 'Free all 5 regions',              goal: 5,    of: freed,                     shards: 25 },
  { id: 'stars15',  n: 'Starry Night',     txt: 'Earn all 15 stars',               goal: 15,   of: totalStars,                shards: 30 },
  { id: 'legend5',  n: 'Living Legend',    txt: 'Win Legend 5 anywhere',           goal: 5,    of: m => Math.max(0, ...Object.values(m.lwins || {}), 0), shards: 30 },
  { id: 'endless20', n: 'Unbreakable',     txt: 'Reach wave 20 in endless',        goal: 20,   of: m => st(m, 'endless'),     shards: 12 },
  { id: 'clean',    n: 'Not a Scratch',    txt: 'Win without the wall taking damage', goal: 1, of: m => st(m, 'cleanWins'),   shards: 15 },
  { id: 'frames',   n: 'Collector',        txt: 'Unlock every ballista frame',     goal: FRAMES.length, of: m => FRAMES.filter(f => frameOpen(m, f)).length, shards: 15 },
  { id: 'fish10',   n: 'Angler',           txt: 'Catch 10 fish',                   goal: 10,   of: m => st(m, 'fish'),        shards: 4 },
  { id: 'angler',   n: 'Deep Water',       txt: 'Catch an Anglerfish',             goal: 1,    of: m => ((m.home && m.home.fish.angler) || {}).n || 0, shards: 12 },
  { id: 'fishAll',  n: 'Fish Book',        txt: 'Catch every kind of fish',        goal: FISH.length, of: m => Object.keys((m.home && m.home.fish) || {}).length, shards: 15 },
  { id: 'visit10',  n: 'Good Host',        txt: 'Help 10 visitors',                goal: 10,   of: m => (m.home && m.home.totalVisits) || 0, shards: 8 },
  { id: 'harvest30', n: 'Green Thumb',     txt: 'Harvest 30 times',                goal: 30,   of: m => st(m, 'harvests'),    shards: 6 },
  { id: 'charm40',  n: 'Pretty Place',     txt: 'Reach 40 charm',                  goal: 40,   of: m => m.home ? charm(m.home) : 0, shards: 10 },
  { id: 'house1',   n: 'Neighbours',       txt: 'Build a house in the village',    goal: 1,    of: m => m.home ? townLevel(m.home) : 0, shards: 6 },
  { id: 'village',  n: 'Village Founder',  txt: 'Build all 6 houses',              goal: 6,    of: m => m.home ? townLevel(m.home) : 0, shards: 25 },
  { id: 'crew',     n: 'Foreman',          txt: 'Have 3 workers in one run',       goal: 3,    of: m => st(m, 'workers'),     shards: 8 },
  { id: 'dice5',    n: 'Lucky Bones',      txt: 'Win 5 dice games',                goal: 5,    of: m => st(m, 'diceWins'),    shards: 6 },
];
export const trophyState = (m, T) => { const cur = Math.min(T.goal, T.of(m)); return { cur, done: cur >= T.goal, claimed: !!(m.tro || {})[T.id] }; };
export const unclaimed = (m) => TROPHIES.filter(T => { const s = trophyState(m, T); return s.done && !s.claimed; }).length;
export function claim(m, id) { const T = TROPHIES.find(t => t.id === id); if (!T) return 0; const s = trophyState(m, T); if (!s.done || s.claimed) return 0; m.tro = m.tro || {}; m.tro[id] = 1; m.shards += T.shards; return T.shards; }
