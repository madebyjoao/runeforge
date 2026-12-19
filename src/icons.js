// Part and stat icons (SVG, 100x100 and 24x24). Each part has its own silhouette, not just a colour.
const gear = (cx, cy, r, n, c, s) => `<g transform="translate(${cx} ${cy})"><g fill="${c}">${Array.from({ length: n }, (_, i) => `<rect x="${-r * .22}" y="${-r * 1.35}" width="${r * .44}" height="${r * .5}" rx="2" transform="rotate(${i * 360 / n})"/>`).join('')}</g><circle r="${r}" fill="${c}" stroke="${s}" stroke-width="4"/><circle r="${r * .32}" fill="${s}"/></g>`;
export const ICON = {
  limbs: `<path d="M24 12Q62 50 24 88" fill="none" stroke="#5a3418" stroke-width="13" stroke-linecap="round"/><path d="M24 12Q62 50 24 88" fill="none" stroke="#c98b4f" stroke-width="7" stroke-linecap="round"/><path d="M24 12L66 50L24 88" fill="none" stroke="#efe6cf" stroke-width="2.5"/><path d="M30 50H86" stroke="#d6dbe2" stroke-width="5"/><path d="M92 50L78 41V59Z" fill="#eef1f5"/>`,
  great: `<path d="M22 8Q70 50 22 92" fill="none" stroke="#3a2010" stroke-width="20" stroke-linecap="round"/><path d="M22 8Q70 50 22 92" fill="none" stroke="#a86a36" stroke-width="12" stroke-linecap="round"/><g fill="#c9ced6" stroke="#2a2a2a" stroke-width="2"><rect x="30" y="20" width="14" height="9" rx="2"/><rect x="30" y="71" width="14" height="9" rx="2"/></g><path d="M22 8L72 50L22 92" fill="none" stroke="#efe6cf" stroke-width="3"/><path d="M34 50H90" stroke="#d6dbe2" stroke-width="7"/><path d="M96 50L80 39V61Z" fill="#eef1f5"/>`,
  windlass: `${gear(46, 54, 24, 8, '#d6b263', '#6d4f1c')}<path d="M46 54L80 20" stroke="#6d4f1c" stroke-width="7" stroke-linecap="round"/><circle cx="82" cy="18" r="8" fill="#c98b4f" stroke="#5a3418" stroke-width="3"/>`,
  gears: `${gear(34, 58, 20, 8, '#d6b263', '#5d4418')}${gear(70, 36, 15, 7, '#b9c0c9', '#2f343b')}`,
  stock: `<path d="M40 8h22v54l10 30H30l10-30z" fill="#a8693a" stroke="#4a2a12" stroke-width="4" stroke-linejoin="round"/><path d="M47 14v42" stroke="#d29a62" stroke-width="3"/><path d="M62 40q14 4 10 16" fill="none" stroke="#c9ced6" stroke-width="5" stroke-linecap="round"/>`,
  scope: `<rect x="10" y="38" width="80" height="24" rx="6" fill="#59626f" stroke="#232831" stroke-width="4"/><circle cx="78" cy="50" r="20" fill="#9ed1ef" stroke="#232831" stroke-width="5"/><path d="M78 34V66M62 50H94" stroke="#232831" stroke-width="3"/>`,
  tips: `${[0, 1].map(i => `<g transform="translate(${30 + i * 34} ${62 - i * 22}) rotate(-35)"><path d="M0 -26L13 6L0 1L-13 6Z" fill="#dfe4ea" stroke="#2b3036" stroke-width="4" stroke-linejoin="round"/><rect x="-4" y="4" width="8" height="26" fill="#a8693a" stroke="#4a2a12" stroke-width="3"/></g>`).join('')}`,
  rack: `${[0, 1, 2].map(i => `<g transform="translate(${18 + i * 14} ${70 - i * 8}) rotate(-38)"><path d="M0 0H62" stroke="#c98b4f" stroke-width="5"/><path d="M70 0L58 -7V7Z" fill="#dfe4ea"/><path d="M0 0l-6 -7h12zM0 0l-6 7h12z" fill="#efe6cf"/></g>`).join('')}`,
  coil: `<path d="M50 6L70 22L30 40L70 58L30 76L50 94" fill="none" stroke="#2a2f66" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/><path d="M50 6L70 22L30 40L70 58L30 76L50 94" fill="none" stroke="#a9b4ff" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M56 30L44 50H58L46 70" fill="none" stroke="#fff6c0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  brace: `<path d="M30 8H70V22H48V78H70V92H30Z" fill="#8f98a3" stroke="#22272d" stroke-width="5" stroke-linejoin="round"/>${[22, 50, 78].map(y => `<circle cx="38" cy="${y === 50 ? 50 : y - 4}" r="5" fill="#22272d"/>`).join('')}`,
  rune: `<path d="M50 8L86 50L50 92L14 50Z" fill="#6fa3d8" stroke="#1d3150" stroke-width="5" stroke-linejoin="round"/><path d="M42 30V70M42 34L60 46L42 58M58 62L66 70" fill="none" stroke="#f4f8ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  banner: `<path d="M24 6V96" stroke="#2b2b2b" stroke-width="7" stroke-linecap="round"/><path d="M28 12H82V64L55 52L28 64Z" fill="#4a72c4" stroke="#1a2a50" stroke-width="5" stroke-linejoin="round"/><path d="M55 22L65 36L55 50L45 36Z" fill="#e8c271"/>`,
};
const g = '#e8c271';
export const SICON = {
  dmg: `<path d="M4 20L16 8M14 4h6v6M7 13l4 4M4 17l3 3" stroke="${g}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  rate: `<path d="M13 2L5 13h6l-1 9 8-12h-6z" fill="${g}"/>`,
  acc: `<circle cx="12" cy="12" r="8" stroke="${g}" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="3" fill="${g}"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5" stroke="${g}" stroke-width="2"/>`,
  crit: `<path d="M12 2l2.5 6.5L21 7l-4 5 4 5-6.5-1.5L12 22l-2.5-6.5L3 17l4-5-4-5 6.5 1.5z" fill="${g}"/>`,
  bolts: `<path d="M3 16L17 2M7 20L21 6" stroke="${g}" stroke-width="2.2"/><path d="M13 2h4v4M17 6h4v4" stroke="${g}" stroke-width="2.2" fill="none"/>`,
  wall: `<path d="M3 9h3V6h3v3h2V6h2v3h2V6h3v3h3v12H3z" fill="${g}"/>`,
  pause: `<rect x="6" y="5" width="4" height="14" rx="1" fill="#f3ead6"/><rect x="14" y="5" width="4" height="14" rx="1" fill="#f3ead6"/>`,
  bin: `<path d="M5 7h14l-1.2 13H6.2zM9 4h6l1 3H8z" fill="none" stroke="#f3ead6" stroke-width="2" stroke-linejoin="round"/><path d="M10 10v7M14 10v7" stroke="#f3ead6" stroke-width="2"/>`,
};
