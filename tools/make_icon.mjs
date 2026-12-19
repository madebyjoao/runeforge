// Home-screen icon: a gold ballista with a glowing rune on castle-night blue.
import sharp from 'sharp';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<defs><radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#34405e"/><stop offset=".65" stop-color="#1d2333"/><stop offset="1" stop-color="#11141b"/></radialGradient>
<linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dc9a"/><stop offset="1" stop-color="#b98a3c"/></linearGradient>
<radialGradient id="gl" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#9cc8ff" stop-opacity=".9"/><stop offset="1" stop-color="#3d7fd0" stop-opacity="0"/></radialGradient></defs>
<rect width="512" height="512" fill="url(#bg)"/>
<g fill="#262c3c">${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${i * 92 - 10}" y="392" width="62" height="50"/>`).join('')}<rect x="0" y="430" width="512" height="82"/></g>
<path d="M96 250 Q256 120 416 250" fill="none" stroke="#3a2010" stroke-width="34" stroke-linecap="round"/>
<path d="M96 250 Q256 120 416 250" fill="none" stroke="url(#gd)" stroke-width="20" stroke-linecap="round"/>
<path d="M96 250 L256 330 L416 250" fill="none" stroke="#f3ead6" stroke-width="6"/>
<rect x="236" y="150" width="40" height="230" rx="8" fill="#8c5a30" stroke="#3a2010" stroke-width="8"/>
<path d="M256 70 L280 130 H232 Z" fill="#e6ebf2" stroke="#2b3036" stroke-width="6" stroke-linejoin="round"/>
<rect x="250" y="126" width="12" height="200" fill="#d29a62"/>
<circle cx="256" cy="252" r="70" fill="url(#gl)"/>
<path d="M256 214 L290 252 L256 290 L222 252 Z" fill="#6fa3d8" stroke="#1d3150" stroke-width="6" stroke-linejoin="round"/>
</svg>`;
for (const s of [180, 512]) await sharp(Buffer.from(svg)).resize(s, s).png().toFile(`assets/icon-${s}.png`);
console.log('icons done');
