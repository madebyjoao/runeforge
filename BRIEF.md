# Runeforge

3D fantasy defence for phones (portrait and landscape): build a castle ballista from parts on a 6x4 grid, merge matching parts, use Rune Stones and War Banners as links, hold the wall for 10 waves and a boss. Inspired by merge-and-shoot games; everything original. See claude/runeforge-brief.md in the claude.ai project for the full brief.

- Play: https://madebyjoao.github.io/runeforge-play/
- Build: `npm install && npm run build` (dist/). Release: commit, then `sh tools/pages_push.sh`.
- Sim: `RUNS=60 node tools/sim.mjs` (SKILL=0.4 for a sloppier bot).
- Tests (serve dist with `sh tools/serve.sh`, port 8140): `tests/play.mjs`, `tests/shots.mjs`, `tests/offline.mjs`.
- Models: CC0 (KayKit Medieval Hexagon + Skeletons, Quaternius nature). `node tools/pack_models.mjs` packs assets/raw into assets/models.js.
