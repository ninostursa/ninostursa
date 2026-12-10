/* Szenen für "Patent Future – File 005: The 150-Year Life". Jede Szene: fn(t) → SVG-String (1920x1080). */

const cam = (sc, fx, fy) => `translate(960 540) scale(${sc}) translate(${-fx} ${-fy})`;
const FLOOR = 990, TY = 700;
const PINK = '#f3a7c0', CREAM = '#fbf7f0';

// ======================= FIGUREN =======================
const ROSA = { hair: 'old', hairCol: '#dcdce4', skin: '#f0c8a6', shirt: CORAL, pants: '#2b2b4a', age: .45 };
const GRANDSON = { hair: 'short', hairCol: '#6b4a2e', skin: '#f2cfae', shirt: '#f4f4f4', pants: '#3a6a9a' };
const HUSBAND = { hair: 'dad', hairCol: '#c8c8d0', skin: '#e8b48c', shirt: '#4a7a9a', collar: true, pants: '#2b2b3a', age: .5 };
const FIRE = { hair: 'ben', hairCol: '#3a2a1a', skin: '#e3b48e', shirt: '#c0392b', pants: '#2b2b3a' };
function rosa(x, o, t) { return person({ ...ROSA, x, neck: 500, legs: 'stand', foot: 1000, t, blink: o.blink ?? blinkAt(t, 2), ...o }); }
const headband = (x, hy, s) => `<rect x="${x - 50 * s}" y="${hy - 40 * s}" width="${100 * s}" height="${14 * s}" rx="${6 * s}" fill="${MINT}"/>`;
const helmet = (x, hy, s) => `<path d="M${x - 62 * s} ${hy - 26 * s} C ${x - 60 * s} ${hy - 100 * s}, ${x + 60 * s} ${hy - 100 * s}, ${x + 62 * s} ${hy - 26 * s} Z" fill="${SUN}"/><rect x="${x - 74 * s}" y="${hy - 32 * s}" width="${148 * s}" height="${12 * s}" rx="${6 * s}" fill="#e0b040"/><rect x="${x - 10 * s}" y="${hy - 88 * s}" width="${20 * s}" height="${50 * s}" rx="${6 * s}" fill="#e0b040"/>`;
const fireStripes = (x, n, s) => `<rect x="${x - 60 * s}" y="${n + 150 * s}" width="${120 * s}" height="${12 * s}" fill="${SUN}"/><rect x="${x - 60 * s}" y="${n + 176 * s}" width="${120 * s}" height="${12 * s}" fill="#e6e6e6"/>`;
// Schläger: Griffende liegt in der Hand (0,0), der Kopf zeigt bei rot 0 nach oben
const racket = (x, y, rot = -30) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-5" y="-62" width="10" height="70" rx="4" fill="#5a3a2a"/><ellipse cx="0" cy="-112" rx="38" ry="52" fill="none" stroke="#3a6a9a" stroke-width="9"/>
  <path d="M-30 -112 L30 -112 M-34 -132 L34 -132 M-34 -92 L34 -92 M0 -162 L0 -62 M-18 -158 L-18 -68 M18 -158 L18 -68" stroke="#fff" stroke-width="2" opacity=".7"/></g>`;
const letter = (x, y) => `<g transform="translate(${x} ${y - 20}) rotate(-8)"><rect x="-44" y="-30" width="88" height="60" rx="4" fill="#f4efe6"/><path d="M-44 -30 L0 6 L44 -30" stroke="#c9c2b6" stroke-width="4" fill="none"/></g>`;
const plateItem = (x, y) => `<g transform="translate(${x} ${y})"><ellipse rx="54" ry="16" fill="#fff"/><ellipse rx="34" ry="9" fill="#e6eef4"/></g>`;
const towel = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-20 -10 L20 -10 L26 70 L-26 70 Z" fill="#f4efe6"/><rect x="-24" y="30" width="50" height="10" fill="${CORAL}"/></g>`;

// Torte mit n Kerzen; lit 0..1 = Helligkeit der Flammen
function cake(x, y, s, n, lit, t) {
  let g = `<rect x="-200" y="-130" width="400" height="130" rx="20" fill="${PINK}"/><rect x="-200" y="-130" width="400" height="34" rx="17" fill="${CREAM}"/>
    <rect x="-140" y="-230" width="280" height="104" rx="18" fill="${PINK}"/><rect x="-140" y="-230" width="280" height="28" rx="14" fill="${CREAM}"/>`;
  for (let i = 0; i < 8; i++) g += `<circle cx="${-170 + i * 48}" cy="-80" r="8" fill="${[CORAL, SUN, MINT][i % 3]}"/>`;
  const R = rng(15);
  const pts = [];
  for (let i = 0; i < n; i++) { const row = i % 3; pts.push([-125 + R() * 250, -236 - row * 8 + R() * 6, row]); }
  pts.sort((a, b) => a[2] - b[2]);
  pts.forEach(([cx, cy], i) => {
    g += `<rect x="${cx - 3}" y="${cy - 34}" width="6" height="34" fill="${[MINT, SUN, CORAL, '#9fd3ff'][i % 4]}"/>`;
    if (lit > 0) g += `<ellipse cx="${cx + Math.sin(t * 9 + i) * 1.5}" cy="${cy - 44}" rx="${4 * lit}" ry="${9 * lit}" fill="${SUN}"/>`;
  });
  if (lit > 0) g += `<ellipse cx="0" cy="-290" rx="${200 + lit * 120}" ry="${60 + lit * 70}" fill="${SUN}" opacity="${.18 * lit}" filter="url(#glow)"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">${g}</g>`;
}
// Rauchmelder (roter Faden). nerv: Schweißtropfen, alarm: rotes Blinken
function detector(x, y, s, o = {}) {
  const { t = 0, nerv = 0, alarm = 0 } = o;
  const led = alarm > 0 ? (Math.sin(t * 20) > 0 ? 1 : .2) : (((t * .8) % 1) < .15 ? 1 : .3);
  return `<g transform="translate(${x} ${y}) scale(${s})">
    ${alarm > 0 ? `<circle r="${120 + Math.sin(t * 20) * 20}" fill="${CORAL}" opacity="${.35 * alarm}" filter="url(#glow)"/>` : ''}
    <ellipse cx="0" cy="0" rx="62" ry="22" fill="#d8dde3"/><path d="M-62 0 a 62 30 0 0 0 124 0 Z" fill="#f4f6f8"/><path d="M-40 12 L40 12" stroke="#c0c6ce" stroke-width="3"/>
    <circle cx="30" cy="16" r="6" fill="${CORAL}" opacity="${led}"/>
    <g transform="translate(-14 22)"><ellipse cx="-10" cy="0" rx="6" ry="${nerv > .5 ? 7 : 5}" fill="${INK}"/><ellipse cx="10" cy="0" rx="6" ry="${nerv > .5 ? 7 : 5}" fill="${INK}"/></g>
    ${nerv > 0 ? `<path d="M56 ${-6 + ((t * 1.2) % 1) * 40} q 7 11 0 17 q -7 -6 0 -17" fill="#8fd8ff" opacity="${nerv * (1 - (t * 1.2) % 1)}"/>` : ''}</g>`;
}

// ======================= PARTY-ZIMMER =======================
function partyRoom(t, o = {}) {
  let s = bgGrad('pr', '#3a2440', '#5a3a50');
  for (let i = -2; i < 16; i++) s += `<rect x="${i * 140}" y="0" width="3" height="${FLOOR}" fill="#fff" opacity=".03"/>`;
  s += `<rect x="-400" y="0" width="${W + 800}" height="40" fill="#2a1830"/>`;
  // Wimpelkette
  for (let r = 0; r < 2; r++) { s += `<path d="M-20 ${70 + r * 70} Q 960 ${170 + r * 70} 1940 ${70 + r * 70}" stroke="#fff" stroke-width="2" opacity=".4" fill="none"/>`;
    for (let i = 0; i < 20; i++) { const x = -10 + i * 102 + r * 50, y = 70 + r * 70 + Math.sin(i / 19 * Math.PI) * 100 * (1 - Math.abs(r * .0)); s += `<path d="M${x - 22} ${y - 6} L${x + 22} ${y - 6} L${x} ${y + 34} Z" fill="${[CORAL, SUN, MINT, PINK][(i + r) % 4]}"/>`; } }
  // Banner
  s += `<g transform="translate(${o.bannerX ?? 760} 330)"><rect x="-300" y="-44" width="600" height="88" rx="14" fill="${CREAM}"/>${text('HAPPY 150TH, ROSA!', 0, 3, { size: 46, fill: CORAL })}</g>`;
  // Luftballons links
  [[150, 420, CORAL], [250, 360, SUN], [330, 450, MINT]].forEach(([x, y, c], i) => { const b = Math.sin(t * 1.5 + i) * 10;
    s += `<path d="M${x} ${y + 70 + b} Q ${x + 20} ${y + 200} ${x - 10} ${y + 330}" stroke="#fff" stroke-width="2" opacity=".5" fill="none"/><ellipse cx="${x}" cy="${y + b}" rx="56" ry="68" fill="${c}"/><ellipse cx="${x - 18}" cy="${y - 22 + b}" rx="12" ry="18" fill="#fff" opacity=".35"/>`; });
  // Tür rechts
  if (o.door !== false) s += `<rect x="1530" y="360" width="250" height="${FLOOR - 360}" fill="#2a1626"/><rect x="1530" y="360" width="250" height="${FLOOR - 360}" fill="none" stroke="#7a5a4a" stroke-width="16"/>
    ${o.doorOpen ? `<rect x="1546" y="376" width="218" height="${FLOOR - 376}" fill="#f4d9a0" opacity=".25"/>` : `<rect x="1546" y="376" width="218" height="${FLOOR - 376}" fill="#8a5a3a"/><circle cx="1744" cy="680" r="10" fill="${SUN}"/>`}`;
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#2a1626"/><rect x="-400" y="${FLOOR - 10}" width="${W + 800}" height="12" fill="#1c0e18"/>`;
  return s;
}
function table(x0, x1) {
  return `<rect x="${x0}" y="${TY}" width="${x1 - x0}" height="26" rx="8" fill="${CREAM}"/><path d="M${x0} ${TY + 20} L${x1} ${TY + 20} L${x1 - 10} ${TY + 140} Q ${(x0 + x1) / 2} ${TY + 170} ${x0 + 10} ${TY + 140} Z" fill="#f4efe6"/>
    <rect x="${x0 + 30}" y="${TY + 140}" width="20" height="${FLOOR - TY - 140}" fill="#8a6a4a"/><rect x="${x1 - 50}" y="${TY + 140}" width="20" height="${FLOOR - TY - 140}" fill="#8a6a4a"/>`;
}

// ---- s01–s03: Geburtstag, Joggen, Zähne, Tennis ----
function tennisCourt(t) {
  let s = bgGrad('tc', '#7ec8e3', '#bfe6f2');
  s += `<circle cx="1650" cy="160" r="70" fill="${SUN}"/><rect x="-400" y="640" width="${W + 800}" height="400" fill="#3fae7a"/><rect x="-400" y="640" width="${W + 800}" height="400" fill="#2e8c62" opacity=".4"/>
    <path d="M100 ${FLOOR - 10} L1820 ${FLOOR - 10} M300 700 L1620 700" stroke="#fff" stroke-width="8"/>
    <rect x="950" y="560" width="20" height="${FLOOR - 560}" fill="#ddd"/>
    <g opacity=".85">${Array.from({ length: 8 }, (_, i) => `<line x1="900" y1="${600 + i * 22}" x2="1020" y2="${600 + i * 22}" stroke="#fff" stroke-width="2"/>`).join('')}${Array.from({ length: 7 }, (_, i) => `<line x1="${900 + i * 20}" y1="600" x2="${900 + i * 20}" y2="760" stroke="#fff" stroke-width="2"/>`).join('')}</g>
    <rect x="896" y="596" width="128" height="10" fill="#fff"/>`;
  return s;
}
function sceneIntro(t) {
  const a2 = S('s02'), jog = F('s02', .02), teeth = F('s02', .3), ten = F('s02', .56);
  if (t < a2 - .1) {
    let w = partyRoom(t);
    w += rosa(960, { look: [0, -2], mouth: t > F('s01', .6) ? 'grin' : 'smile', brows: 'up', hR: [1040, 410 + Math.sin(t * 8) * 10] }, t);
    let s = `<g transform="${cam(lerp(1.15, 1.0, ease(prog(t, 0, S('s01') + 1.5))), 960, 560)}">${w}</g>`;
    s += counter('150', 1440, 520, 'YEARS YOUNG', prog(t, F('s01', .62), F('s01', .75)), { size: 180, color: SUN });
    return s;
  }
  // Joggen
  if (t < teeth) {
    let s = bgGrad('jg', '#7ec8e3', '#bfe6f2') + `<rect x="-400" y="820" width="${W + 800}" height="400" fill="#c96a4a"/><path d="M-100 900 L2020 900" stroke="#fff" stroke-width="6" stroke-dasharray="40 30" stroke-dashoffset="${-t * 600}"/>`;
    for (let i = 0; i < 6; i++) s += `<rect x="${(1900 - ((t * 900 + i * 340) % 2300))}" y="${360 + i * 70}" width="${120 + (i % 3) * 60}" height="8" rx="4" fill="#fff" opacity=".6"/>`;
    s += rosa(900, { look: [10, -2], mouth: 'grin', brows: 'neutral', hat: headband, tilt: 4, hL: [842 + Math.sin(t * 12) * 8, 698], hR: [958 - Math.sin(t * 12) * 8, 698] }, t);
    s += `<g transform="translate(0 ${Math.abs(Math.sin(t * 12)) * -0})"></g>`;
    s += stamp('JOGGING ✓', 1440, 300, prog(t, jog + .2, jog + .5), MINT, -6, 60);
    return s;
  }
  // Zähne
  if (t < ten) {
    let w = partyRoom(t) + rosa(960, { look: [0, 0], mouth: 'grin', brows: 'up' }, t);
    let s = `<g transform="${cam(2.4, 960, 440)}">${w}</g>`;
    const sp = pulse(t, teeth + .3, .6);
    s += `<g transform="translate(1010 560) scale(${sp})"><path d="M0 -40 L10 -10 L40 0 L10 10 L0 40 L-10 10 L-40 0 L-10 -10 Z" fill="#fff"/></g>`;
    s += stamp('ALL HER OWN TEETH ✓', 960, 900, prog(t, teeth + .2, teeth + .5), MINT, -4, 56);
    return s;
  }
  // Tennis gegen den Urenkel
  let w = tennisCourt(t);
  const win = t > S('s03') - .1;
  w += rosa(520, { ...{ shirt: CORAL }, look: [10, -4], mouth: win ? 'grin' : 'smile', brows: win ? 'up' : 'neutral', hat: headband,
    hR: win ? [600, 380] : undefined, item: (x, y) => racket(x, y, win ? 15 : 160) }, t);
  w += person({ ...GRANDSON, x: 1400, neck: 500, legs: 'stand', foot: 1000, t, look: [-10, win ? 6 : -2], mouth: win ? 'sad' : 'o', brows: win ? 'sad' : 'worried', blink: blinkAt(t, 4), sweat: (t * .7) % 1,
    item: null, itemL: (x, y) => racket(x, y, 200) });
  // Ball fliegt
  const ph = ((t - ten) * .9) % 1, bx = lerp(640, 1360, ph), by = 640 - Math.sin(ph * Math.PI) * 360;
  if (!win) w += `<circle cx="${bx}" cy="${by}" r="18" fill="#d8f060"/>`;
  let s = w;
  s += `<g transform="translate(960 110)" opacity="${prog(t, ten + .2, ten + .5)}"><rect x="-260" y="-56" width="520" height="112" rx="16" fill="#0d1b2a"/>
    ${text('ROSA', -170, 2, { size: 34, font: 'JetBrains Mono', weight: 800, fill: CORAL })}${text(win ? '6 : 0' : '5 : 0', 0, 2, { size: 54, font: 'JetBrains Mono', weight: 800, fill: SUN })}${text('BEN', 170, 2, { size: 34, font: 'JetBrains Mono', weight: 800, fill: '#9fd3ff' })}</g>`;
  s += text('GREAT-GRANDSON', 1400, 230, { size: 34, font: 'JetBrains Mono', weight: 800, fill: INK, op: prog(t, ten + .4, ten + .8) * (1 - prog(t, S('s03'), S('s03') + .3)) });
  s += bubble(330, 300, 'Again!', inOut(t, S('s03'), S('s03') + .25, E('s03') + .6, E('s03') + .9), { tail: 60, size: 56 });
  return s;
}

// ---- s04: Versprechen + der Rauchmelder ----
function sceneHook(t) {
  let s = bgGrad('hk', '#06121c', '#10283a') + grid(.05);
  s += headline(['COULD YOU LIVE', 'TO 150?'], 960, 380, t, S('s04') + .1, F('s04', .42), { size: 110 });
  const k = prog(t, F('s04', .42), F('s04', .5));
  if (k > 0) {
    s += `<g opacity="${k}"><rect x="0" y="0" width="${W}" height="300" fill="#2a1830"/><rect x="0" y="290" width="${W}" height="10" fill="#1c0e18"/>${text('ONE GUEST IS VERY, VERY NERVOUS', 960, 680, { size: 50, fill: '#fff', op: prog(t, F('s04', .55), F('s04', .62)) })}</g>`;
  }
  return s;
}

// ======================= TITEL =======================
function sceneTitle(t) {
  const a = S('s05');
  let s = bgGrad('tbg', '#06121c', '#0e2a3a') + grid(.06);
  const scan = ((t - a) * 500) % (H + 200) - 100;
  s += `<rect x="0" y="${scan}" width="${W}" height="6" fill="${MINT}" opacity=".25" filter="url(#soft)"/>`;
  s += `<g opacity="${.22 * prog(t, a, a + 1)}">${cake(1620, 980, .9, 30, 1, t)}</g>`;
  const k1 = back(prog(t, a + .1, a + .5));
  s += `<g transform="translate(960 300) scale(${k1})" opacity="${clamp(k1)}"><rect x="-340" y="-56" width="680" height="112" rx="18" fill="none" stroke="${MINT}" stroke-width="6"/>${text('PATENT FUTURE', 0, 4, { size: 70, fill: MINT, ls: 6, glow: MINT })}</g>`;
  const k2 = prog(t, F('s05', .36), F('s05', .46));
  if (k2 > 0) { const str = 'FILE 005'.slice(0, Math.ceil(k2 * 8)); s += text(str, 960, 450, { size: 56, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee', ls: 10 }); }
  const k3 = prog(t, F('s05', .6), F('s05', .68));
  if (k3 > 0) {
    const g = 1 - prog(t, F('s05', .68), F('s05', .9));
    const jx = noise(t, 80, 1) * 14 * g, jy = noise(t, 70, 2) * 6 * g, T = 'THE 150-YEAR LIFE', sz = 130;
    s += `<g transform="translate(960 640) scale(${lerp(1.3, 1, easeOut(k3))})" opacity="${k3}">
      ${text(T, jx, jy, { size: sz, fill: CORAL, op: .7 * g })}${text(T, -jx, -jy, { size: sz, fill: MINT, op: .7 * g })}
      ${text(T, 0, 0, { size: sz, fill: '#ffffff', glow: MINT })}</g>`;
  }
  return s;
}

// ======================= SCHON REAL =======================
function sceneRecord(t) {
  let s = bgGrad('rc', '#06121c', '#10283a') + grid(.035);
  s += tag('FRANCE · 1997', 60, 70, prog(t, F('s06', .2), F('s06', .3)), SUN);
  s += headline(['THE RECORD SO FAR'], 960, 180, t, S('s06') + .05, E('s06') + 3, { size: 80, hl: 0 });
  // Lebensstrahl 0–150
  const x0 = 200, w = 1520, y = 600, k = prog(t, F('s06', .15), F('s06', .3));
  if (k > 0) {
    s += `<rect x="${x0}" y="${y - 10}" width="${w * k}" height="20" rx="10" fill="#2a3a50"/>`;
    [0, 50, 100, 150].forEach(v => s += `<line x1="${x0 + w * v / 150}" y1="${y - 30}" x2="${x0 + w * v / 150}" y2="${y + 30}" stroke="#fff" stroke-width="4" opacity="${k * .6}"/>${text(String(v), x0 + w * v / 150, y + 70, { size: 34, font: 'JetBrains Mono', weight: 800, fill: '#cfe', op: k })}`);
    const r = easeOut(prog(t, F('s06', .4), F('s06', .65)));
    s += `<rect x="${x0}" y="${y - 10}" width="${w * 122 / 150 * r}" height="20" rx="10" fill="${SUN}"/>`;
    if (r > .99) s += `<g transform="translate(${x0 + w * 122 / 150} ${y - 110})"><path d="M-40 -50 L40 -50 L32 0 Q 0 26 -32 0 Z" fill="${SUN}"/><rect x="-8" y="14" width="16" height="26" fill="${SUN}"/><rect x="-30" y="40" width="60" height="14" rx="4" fill="${SUN}"/></g>`;
    s += text('?', x0 + w, y - 90, { size: 90, fill: CORAL, glow: CORAL, op: prog(t, F('s06', .8), F('s06', .9)) });
  }
  s += counter('122 YEARS', 960, 820, 'JEANNE CALMENT · FRANCE', prog(t, F('s06', .45), F('s06', .55)), { size: 100, color: SUN });
  return s;
}
function cell(x, y, r, young, t) {
  const col = mix('#8a8a96', MINT, young), wob = young * Math.sin(t * 5) * 6;
  let g = `<ellipse cx="${x}" cy="${y}" rx="${r + wob}" ry="${r - wob}" fill="${col}" opacity=".35"/><ellipse cx="${x}" cy="${y}" rx="${r * .9 + wob}" ry="${r * .9 - wob}" fill="none" stroke="${col}" stroke-width="8"/><circle cx="${x + 10}" cy="${y - 6}" r="${r * .32}" fill="${col}"/>`;
  if (young < .5) g += `<path d="M${x - r * .6} ${y + r * .3} q 20 -14 40 0 t 40 0 M${x - r * .4} ${y - r * .5} q 16 -10 32 0" stroke="#5a5a66" stroke-width="5" fill="none" opacity="${1 - young * 2}"/>`;
  return g;
}
function mouse(x, y, s, o = {}) {
  const { t = 0, old = 0 } = o;
  const body = mix('#bfc6cf', '#8a8a96', old);
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M70 10 C 130 10, 150 -40, 190 -20" stroke="${body}" stroke-width="8" fill="none" stroke-linecap="round"/>
    <ellipse cx="0" cy="0" rx="80" ry="50" fill="${body}"/><circle cx="-70" cy="-26" r="36" fill="${body}"/><circle cx="-62" cy="-62" r="22" fill="${body}"/><circle cx="-62" cy="-62" r="13" fill="#f3a7a0"/>
    <circle cx="-104" cy="-20" r="7" fill="#e07a7a"/><circle cx="-80" cy="-34" r="6" fill="${INK}"/><circle cx="-78" cy="-36" r="2" fill="#fff"/>
    <ellipse cx="-30" cy="46" rx="14" ry="7" fill="#f3a7a0"/><ellipse cx="40" cy="46" rx="14" ry="7" fill="#f3a7a0"/></g>`;
}
function sceneCells(t) {
  let s = bgGrad('cs', '#14233a', '#22364f') + grid(.03);
  const to8 = ease(prog(t, S('s08') - .2, S('s08') + .3)), to9 = ease(prog(t, S('s09') - .2, S('s09') + .3));
  if (to8 < 1) {
    let g = tag('KYOTO · 2006', 60, 70, prog(t, F('s07', .25), F('s07', .32)));
    const young = ease(prog(t, F('s07', .5), F('s07', .7)));
    g += `<g transform="translate(0 0)">${cell(760, 520, 170, young, t)}</g>`;
    ['#ff7a59', '#ffd166', '#5ef2c8', '#9fd3ff'].forEach((c, i) => { const k = ease(prog(t, F('s07', .32) + i * .04, F('s07', .5) + i * .04));
      const a = i * Math.PI / 2 + t; g += `<circle cx="${lerp(1300 + i * 80, 760 + Math.cos(a) * 80, k)}" cy="${lerp(260 + i * 60, 520 + Math.sin(a) * 80, k)}" r="22" fill="${c}" opacity="${1 - prog(t, F('s07', .62), F('s07', .7)) * .6}"/>`; });
    g += text(young > .5 ? 'YOUNG CELL' : 'OLD CELL', 760, 780, { size: 44, font: 'JetBrains Mono', weight: 800, fill: young > .5 ? MINT : '#aab', op: prog(t, F('s07', .1), F('s07', .2)) });
    g += text('4 FACTORS', 1420, 200, { size: 40, font: 'JetBrains Mono', weight: 800, fill: SUN, op: prog(t, F('s07', .32), F('s07', .38)) * (1 - prog(t, F('s07', .5), F('s07', .55))) });
    const mk = back(prog(t, F('s07', .78), F('s07', .86)));
    if (mk > 0) g += `<g transform="translate(1420 520) scale(${mk})"><path d="M-40 -150 L0 -60 L40 -150" stroke="${CORAL}" stroke-width="26" fill="none"/><circle r="110" fill="${SUN}"/><circle r="84" fill="none" stroke="#e0b040" stroke-width="8"/>${text('NOBEL', 0, -12, { size: 40, fill: '#8a5a10' })}${text('PRIZE', 0, 32, { size: 40, fill: '#8a5a10' })}</g>`;
    s += `<g opacity="${1 - to8}">${g}</g>`;
  }
  if (to8 > 0 && to9 < 1) {
    let g = tag('CALIFORNIA · 2016', 60, 70, prog(t, S('s08'), S('s08') + .4));
    const on = t > F('s08', .4) && t < F('s08', .7) ? (Math.sin(t * 6) > 0 ? 1 : 0) : 0;
    g += mouse(620, 700, 1.4, { t, old: .6 - prog(t, F('s08', .4), F('s08', .7)) * .6 });
    g += `<g transform="translate(620 380)"><rect x="-120" y="-50" width="240" height="100" rx="50" fill="#0d1b2a" stroke="${on ? MINT : '#556'}" stroke-width="6"/><circle cx="${on ? 50 : -50}" cy="0" r="38" fill="${on ? MINT : '#778'}"/>${text(on ? 'ON' : 'OFF', on ? -40 : 40, 2, { size: 34, font: 'JetBrains Mono', weight: 800, fill: on ? MINT : '#aab' })}</g>`;
    g += text('NOW AND THEN', 620, 280, { size: 34, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee', op: prog(t, F('s08', .4), F('s08', .48)) });
    const bars = [['NORMAL', 1, '#9fd3ff'], ['WITH FACTORS', 1.3, MINT]];
    bars.forEach(([lab, v, col], i) => { const k = easeOut(prog(t, F('s08', .7 + i * .1), F('s08', .85 + i * .1)));
      const x = 1200 + i * 360, h = 400 * v * k; g += `<rect x="${x - 110}" y="${900 - h}" width="220" height="${h}" rx="18" fill="${col}"/>${text(lab, x, 950, { size: 30, font: 'JetBrains Mono', weight: 800, fill: '#fff', op: k > 0 ? 1 : 0 })}`; });
    g += stamp('+30% LIFE', 1560, 300, prog(t, F('s08', .92), E('s08') + .2), MINT, -6, 56);
    s += `<g opacity="${to8 * (1 - to9)}">${g}</g>`;
  }
  if (to9 > 0) {
    let g = tag('LOS ANGELES · 2013', 60, 70, prog(t, S('s09'), S('s09') + .4));
    // DNA-Strang, der zur Uhr wird
    const ck = ease(prog(t, F('s09', .35), F('s09', .5)));
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2, hx = 700 + (i - 12) * 40, hy = 520 + Math.sin(i * .6 + t * 2) * 60;
      const cx = 700 + Math.cos(a - Math.PI / 2) * 220, cy = 520 + Math.sin(a - Math.PI / 2) * 220;
      g += `<circle cx="${lerp(hx, cx, ck)}" cy="${lerp(hy, cy, ck)}" r="14" fill="${i % 2 ? MINT : CORAL}"/>`;
    }
    if (ck > .9) g += `<line x1="700" y1="520" x2="${700 + Math.cos(t) * 150}" y2="${520 + Math.sin(t) * 150}" stroke="#fff" stroke-width="12" stroke-linecap="round"/><line x1="700" y1="520" x2="700" y2="400" stroke="#fff" stroke-width="14" stroke-linecap="round"/><circle cx="700" cy="520" r="16" fill="#fff"/>`;
    g += text('YOUR DNA CLOCK', 700, 840, { size: 44, font: 'JetBrains Mono', weight: 800, fill: MINT, op: prog(t, F('s09', .45), F('s09', .55)) });
    const rk = prog(t, F('s09', .7), F('s09', .78));
    if (rk > 0) g += `<g opacity="${rk}">${counter('50', 1300, 420, 'BIRTHDAY SAYS', 1, { size: 110, color: '#9fd3ff' })}${counter('42', 1600, 420, 'BODY SAYS', 1, { size: 110, color: MINT })}</g>`;
    s += `<g opacity="${to9}">${g}</g>`;
  }
  return s;
}

// ======================= DER HAKEN =======================
function sceneCatch(t) {
  let s = bgGrad('ct', '#06121c', '#10283a') + grid(.035);
  if (t < S('s11') - .2) return s + headline(["WHY AREN'T WE ALL", 'GETTING YOUNGER?'], 960, 420, t, S('s10') + .05, E('s10') + .2, { size: 100 });
  const to12 = ease(prog(t, S('s12') - .2, S('s12') + .3));
  if (to12 < 1) {
    let g = '';
    // Regler „Faktoren“: zu weit = Tumor-Zone
    const v = ease(prog(t, F('s11', .05), F('s11', .45)));
    g += `<rect x="360" y="500" width="1200" height="40" rx="20" fill="#2a3a50"/><rect x="360" y="500" width="700" height="40" rx="20" fill="${MINT}" opacity=".5"/><rect x="1260" y="500" width="300" height="40" rx="20" fill="${CORAL}" opacity=".7"/>
      ${text('YOUNGER', 710, 600, { size: 36, font: 'JetBrains Mono', weight: 800, fill: MINT })}${text('TUMORS', 1410, 600, { size: 36, font: 'JetBrains Mono', weight: 800, fill: CORAL })}
      <circle cx="${lerp(400, 1440, v)}" cy="520" r="44" fill="#fff"/>${text('FACTORS: ON', 960, 400, { size: 50, fill: '#fff' })}`;
    if (v > .85) g += `<rect width="${W}" height="${H}" fill="${CORAL}" opacity="${.12 * (Math.sin(t * 10) > 0 ? 1 : .3)}"/>`;
    g += stamp('A VERY FINE LINE', 960, 780, prog(t, F('s11', .6), F('s11', .7)), CORAL, -4, 56);
    s += `<g opacity="${1 - to12}">${g}</g>`;
  }
  if (to12 > 0) {
    let g = tag('2021 · BLOOD TESTS', 60, 70, prog(t, S('s12'), S('s12') + .4));
    const x0 = 220, x1 = 1700, y0 = 860, y1 = 260, X = a => x0 + (x1 - x0) * a / 160, Y = r => y0 - (y0 - y1) * r;
    g += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" stroke="#fff" stroke-width="4" opacity=".6"/><line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y1}" stroke="#fff" stroke-width="4" opacity=".6"/>`;
    [0, 40, 80, 120, 160].forEach(a => g += text(String(a), X(a), y0 + 44, { size: 30, font: 'JetBrains Mono', weight: 800, fill: '#cfe' }));
    g += text('AGE', x1, y0 + 90, { size: 30, font: 'JetBrains Mono', weight: 800, fill: '#cfe', anchor: 'end' });
    g += text('POWER TO RECOVER', x0 + 10, y1 - 30, { size: 30, font: 'JetBrains Mono', weight: 800, fill: MINT, anchor: 'start' });
    const zk = prog(t, F('s12', .45), F('s12', .55));
    g += `<rect x="${X(120)}" y="${y1}" width="${X(150) - X(120)}" height="${y0 - y1}" fill="${CORAL}" opacity="${.25 * zk}"/>${text('LIMIT', (X(120) + X(150)) / 2, y1 + 40, { size: 40, fill: CORAL, op: zk })}${text('120–150', (X(120) + X(150)) / 2, y1 + 90, { size: 30, font: 'JetBrains Mono', weight: 800, fill: CORAL, op: zk })}`;
    const dk = prog(t, F('s12', .15), F('s12', .7));
    let d = '';
    for (let a = 0; a <= 150 * dk; a += 2) { const r = a < 20 ? .95 : .95 - Math.pow((a - 20) / 130, 1.6) * .95; d += (d ? ' L' : 'M') + `${X(a)} ${Y(Math.max(0, r))}`; }
    if (d) g += `<path d="${d}" stroke="${MINT}" stroke-width="10" fill="none" stroke-linecap="round" filter="url(#glowS)"/>`;
    g += stamp('FROM ANYTHING', 1000, 520, prog(t, F('s12', .88), F('s12', .96)), CORAL, -6, 52);
    s += `<g opacity="${to12}">${g}</g>`;
  }
  return s;
}

// ======================= LEBEN MIT 150 =======================
function hallway(t) {
  let s = bgGrad('hw', '#e9dcc8', '#f4ead8');
  for (let i = 0; i < 14; i++) s += `<rect x="${i * 140}" y="0" width="70" height="${FLOOR}" fill="#fff" opacity=".12"/>`;
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#a0785a"/><rect x="-400" y="${FLOOR - 12}" width="${W + 800}" height="14" fill="#7a5a40"/>`;
  s += `<rect x="1100" y="260" width="200" height="160" rx="8" fill="#c9a27a"/><rect x="1116" y="276" width="168" height="128" fill="#9fc3e0"/>`;
  return s;
}
function sceneLife(t) {
  // s13: Rente vor 85 Jahren
  if (t < S('s14') - .1) {
    let s = bgGrad('lf', '#06121c', '#10283a') + grid(.035);
    const k = back(prog(t, S('s13') + .2, S('s13') + .6));
    s += `<g transform="translate(700 520) scale(${k})"><rect x="-220" y="-240" width="440" height="480" rx="20" fill="${CREAM}"/><rect x="-220" y="-240" width="440" height="110" rx="20" fill="${CORAL}"/>
      ${text('RETIRED', 0, -184, { size: 50, fill: '#fff' })}${text('AGE 65', 0, 40, { size: 100, fill: INK })}</g>`;
    const yk = prog(t, F('s13', .55), F('s13', .65));
    s += counter(Math.round(85 * easeOut(prog(t, F('s13', .55), E('s13')))) + ' YEARS', 1360, 460, 'AGO', yk, { size: 130, color: SUN });
    return s;
  }
  // s16: Küche, Abwasch seit 120 Jahren
  if (t > S('s16') - .2) {
    let w = bgGrad('kt', '#cfe3e0', '#e6f0ec');
    for (let r = 0; r < 6; r++) for (let c = 0; c < 18; c++) w += `<rect x="${c * 110 + (r % 2) * 55 - 40}" y="${380 + r * 54}" width="106" height="50" fill="#fff" opacity=".35"/>`;
    w += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#8a9a9a"/>`;
    const RX = 760, HX = 1180, argue = Math.sin(t * 3) > 0;
    w += rosa(RX, { look: [10, -2], mouth: argue ? 'talk' : 'flat', brows: argue ? 'angry' : 'neutral', hL: [RX - 58, TY - 4], hR: [RX + 58, TY - 4], item: (x, y) => plateItem(x + 30, y - 6) }, t);
    w += person({ ...HUSBAND, x: HX, neck: 500, legs: 'stand', foot: 1000, t, look: [-10, -2], mouth: !argue ? 'talk' : 'flat', brows: !argue ? 'angry' : 'neutral', blink: blinkAt(t, 5), hL: [HX - 58, TY - 4], hR: [HX + 58, TY - 4], itemL: (x, y) => towel(x - 10, y - 30) });
    // Spüle davor
    w += `<rect x="400" y="${TY}" width="1140" height="${FLOOR - TY}" fill="#5a7a8a"/><rect x="390" y="${TY - 14}" width="1160" height="28" rx="8" fill="#e6eef4"/><rect x="880" y="${TY - 10}" width="180" height="16" rx="6" fill="#9aaab4"/>
      <path d="M970 ${TY - 14} L970 ${TY - 120} Q 970 ${TY - 150} 1010 ${TY - 150} L1030 ${TY - 150}" stroke="#b8c4cc" stroke-width="14" fill="none"/>`;
    for (let i = 0; i < 4; i++) { const ph = (t * .6 + i / 4) % 1; w += `<circle cx="${960 + Math.sin(i * 2 + t) * 60}" cy="${TY - 30 - ph * 160}" r="${10 + i * 3}" fill="#fff" opacity="${(1 - ph) * .7}" stroke="#9fd3ff" stroke-width="2"/>`; }
    w += bubble(RX + 40, 220, argue ? 'Not like THAT!' : '', argue ? 1 : 0, { tail: 20, size: 40 }) + bubble(HX - 40, 220, !argue ? 'Like THIS!' : '', !argue ? 1 : 0, { tail: -20, size: 40 });
    let s = w;
    s += tag('MARRIED 120 YEARS', 60, 70, prog(t, F('s16', .35), F('s16', .45)), CORAL);
    s += stamp('STILL ARGUING', 960, 900, prog(t, F('s16', .75), F('s16', .85)), CORAL, -4, 56);
    return s;
  }
  // s14–s15: der Brief der Rentenkasse
  let w = hallway(t);
  const RX = 560;
  const reading = t > F('s14', .7);
  w += rosa(RX, { look: reading ? [10, 6] : [8, -2], mouth: t > S('s15') && t < E('s15') ? 'talk' : reading ? 'flat' : 'smile', brows: reading ? 'neutral' : 'up', blink: reading && t > S('s15') ? .5 : blinkAt(t, 2),
    item: reading ? (x, y) => letter(x + 10, y + 10) : null }, t);
  // Briefkasten an der Tür
  w += `<rect x="1500" y="300" width="280" height="${FLOOR - 300}" fill="#8a5a3a"/><rect x="1580" y="560" width="120" height="30" rx="6" fill="#5a3a2a"/>`;
  const fly = ease(prog(t, F('s14', .2), F('s14', .6)));
  if (!reading) w += `<g transform="translate(${lerp(1640, 700, fly)} ${lerp(575, 620, fly) - Math.sin(fly * Math.PI) * 200}) rotate(${fly * 360})">${letter(0, 20)}</g>`;
  let s = w;
  s += tag('EVERY SINGLE YEAR', 60, 70, prog(t, S('s14') + .2, S('s14') + .6), CORAL);
  const ck = back(prog(t, F('s14', .7), F('s14', .82)));
  if (ck > 0) {
    s += `<g transform="translate(1200 520) rotate(3) scale(${ck})"><rect x="-300" y="-260" width="600" height="520" rx="10" fill="#fff"/>
      ${text('PENSION OFFICE', 0, -210, { size: 32, font: 'JetBrains Mono', weight: 800, fill: '#556' })}<line x1="-250" y1="-180" x2="250" y2="-180" stroke="#ccc" stroke-width="3"/>
      ${text('Dear Rosa,', -250, -120, { size: 40, anchor: 'start', fill: INK, weight: 700 })}${text('ARE YOU', 0, -30, { size: 70, fill: CORAL })}${text('STILL ALIVE?', 0, 50, { size: 70, fill: CORAL })}
      <rect x="-200" y="130" width="50" height="50" rx="6" fill="none" stroke="${INK}" stroke-width="5"/>${text('YES', -130, 157, { size: 40, anchor: 'start', fill: INK })}
      <rect x="60" y="130" width="50" height="50" rx="6" fill="none" stroke="${INK}" stroke-width="5"/>${text('NO', 130, 157, { size: 40, anchor: 'start', fill: INK })}
      ${t > F('s15', .5) ? `<path d="M-192 150 L-176 172 L-140 118" stroke="${MINT}" stroke-width="10" fill="none" stroke-linecap="round"/>` : ''}</g>`;
  }
  s += bubble(RX + 30, 230, 'Yes. I am still alive.', inOut(t, S('s15'), S('s15') + .3, E('s15') + .5, E('s15') + .8), { tail: -40, size: 38, maxW: 420 });
  return s;
}

// ======================= WER BEKOMMT ES? =======================
function sceneWho(t) {
  let s = bgGrad('wh', '#06121c', '#10283a') + grid(.035);
  const half = ease(prog(t, F('s17', .5), F('s17', .58)));
  s += headline(['WHO GETS IT FIRST?'], 960, 160, t, S('s17') + .05, F('s17', .5), { size: 84, hl: 0 });
  if (half < 1) {
    const k = back(prog(t, F('s17', .2), F('s17', .3)));
    s += `<g opacity="${1 - half}"><g transform="translate(960 560) rotate(-6) scale(${k})"><path d="M-300 -110 L240 -110 L320 0 L240 110 L-300 110 Z" fill="${SUN}"/><circle cx="230" cy="0" r="18" fill="#06121c"/>
      ${text('AGE-150 PILL', -30, -44, { size: 40, font: 'JetBrains Mono', weight: 800, fill: '#5a4010' })}${text('$ 9,999,999', -30, 30, { size: 80, fill: INK })}</g>
      ${stamp('ONLY THE RICH?', 960, 860, prog(t, F('s17', .35), F('s17', .42)), CORAL, -4, 56)}</g>`;
  }
  if (half > 0) {
    let g = '';
    const R = rng(7), grow = ease(prog(t, F('s17', .58), F('s17', .9)));
    for (let i = 0; i < 16; i++) { const bx = 40 + i * 116, bh = (160 + R() * 200) * (1 + grow * (1 + R() * 2)); g += `<rect x="${bx}" y="${FLOOR - bh}" width="104" height="${bh}" fill="${['#1b2a40', '#22344e', '#2a3e5a'][i % 3]}"/>`;
      for (let j = 0; j < bh / 50 - 1; j++) g += `<rect x="${bx + 14}" y="${FLOOR - bh + 16 + j * 50}" width="24" height="26" fill="${SUN}" opacity="${R() < .5 ? .6 : .1}"/><rect x="${bx + 62}" y="${FLOOR - bh + 16 + j * 50}" width="24" height="26" fill="${SUN}" opacity="${R() < .5 ? .6 : .1}"/>`; }
    s += `<g opacity="${half}">${g}</g>`;
    s += headline(['WHERE DO', 'WE ALL LIVE?'], 960, 200, t, F('s17', .62), E('s17') + 3, { size: 90 });
  }
  return s;
}

// ======================= URTEIL =======================
function sceneVerdict(t) {
  let s = bgGrad('vd', '#06121c', '#10283a') + grid(.035);
  s += stamp('VERDICT', 960, 120, prog(t, S('s18'), S('s18') + .4), MINT, 0, 70);
  const rows = [
    [.06, .24, 'A few healthy years longer', 'ALREADY HAPPENING', MINT],
    [.36, .52, 'Live to 150', 'PROBABLY NOT THIS CENTURY', CORAL],
  ];
  rows.forEach(([a, b, what, verdict, col], i) => {
    const y = 340 + i * 240, k = prog(t, F('s18', a), F('s18', a) + .4);
    if (k <= 0) return;
    s += `<g opacity="${clamp(k * 2)}" transform="translate(${(1 - easeOut(k)) * -60} 0)"><rect x="140" y="${y - 80}" width="1640" height="160" rx="26" fill="#10283a" stroke="${col}" stroke-opacity=".5" stroke-width="4"/>
      <circle cx="230" cy="${y}" r="44" fill="${col}" opacity=".9"/>${text(String(i + 1), 230, y + 2, { size: 50, fill: '#06121c' })}
      ${text(what, 310, y + 2, { size: 48, anchor: 'start', fill: '#fff' })}</g>`;
    s += stamp(verdict, 1430, y, prog(t, F('s18', b), F('s18', b) + .3), col, -3, 30);
  });
  const nk = prog(t, F('s18', .66), F('s18', .74));
  if (nk > 0) s += `<g opacity="${nk}">${cake(440, 880, .22, 12, 1, t)}${text('THE BODY HAS LIMITS. FOR NOW.', 1010, 830, { size: 50, fill: MINT, glow: MINT })}</g>`;
  s += tag('OUR OWN ESTIMATE', 60, 1010, prog(t, F('s18', .86), F('s18', .92)), SUN);
  return s;
}

// ======================= AUSBLICK =======================
function sceneFuture(t) {
  let s = bgGrad('fu', '#06121c', '#10283a') + grid(.035);
  s += headline(['AND IF IT WORKS?'], 960, 150, t, S('s19') + .05, E('s19') + 3, { size: 84, hl: 0 });
  // 5 Berufe
  const jobs = ['CHEF', 'PILOT', 'DOCTOR', 'ARTIST', 'FARMER'];
  const jk = prog(t, F('s19', .15), F('s19', .2));
  const out1 = prog(t, F('s19', .36), F('s19', .42));
  if (jk > 0 && out1 < 1) jobs.forEach((j, i) => { const k = back(prog(t, F('s19', .15) + i * .025, F('s19', .2) + i * .025)) * (1 - out1);
    if (k > 0) s += `<g transform="translate(${360 + i * 300} 520) scale(${k})"><rect x="-130" y="-70" width="260" height="140" rx="20" fill="#10283a" stroke="${[CORAL, SUN, MINT, '#9fd3ff', PINK][i]}" stroke-width="5"/>${text(String(i + 1), 0, -24, { size: 40, fill: [CORAL, SUN, MINT, '#9fd3ff', PINK][i] })}${text(j, 0, 28, { size: 34, font: 'JetBrains Mono', weight: 800, fill: '#fff' })}</g>`; });
  s += text('5 CAREERS IN ONE LIFE', 960, 720, { size: 54, fill: '#fff', op: prog(t, F('s19', .2), F('s19', .26)) * (1 - out1) });
  // Stammbaum
  const fk = prog(t, F('s19', .42), F('s19', .48)), out2 = prog(t, F('s19', .7), F('s19', .76));
  if (fk > 0 && out2 < 1) {
    let g = '';
    for (let gen = 0; gen < 6; gen++) { const n = Math.min(gen * 2 + 1, 11), k = back(prog(t, F('s19', .42) + gen * .03, F('s19', .48) + gen * .03));
      for (let i = 0; i < n; i++) { const x = 960 + (i - (n - 1) / 2) * 120, y = 300 + gen * 100;
        if (k > 0) g += `<g transform="translate(${x} ${y}) scale(${k * (1 - gen * .08)})"><circle r="30" fill="${gen === 0 ? '#dcdce4' : ['#6b4a2e', '#2a1c16', '#c98a3a', '#1a1420'][(i + gen) % 4]}"/><circle cy="8" r="24" fill="${['#f0c8a6', '#e3b48e', '#8d5a3c', '#f2cfae'][(i + gen) % 4]}"/></g>`; } }
    s += `<g opacity="${1 - out2}">${g}${text('GREAT-GREAT-GREAT-GRANDCHILDREN', 960, 930, { size: 44, font: 'JetBrains Mono', weight: 800, fill: MINT, op: prog(t, F('s19', .5), F('s19', .56)) })}</g>`;
  }
  const ck = back(prog(t, F('s19', .76), F('s19', .84)));
  if (ck > 0) s += `<g transform="translate(960 900) scale(${ck * 1.4})">${cake(0, 0, 1, 150, 1, t)}</g>${counter('150', 1560, 520, 'CANDLES', ck, { size: 120, color: SUN })}`;
  return s;
}

// ======================= AUFLÖSUNG: DER RAUCHMELDER =======================
function scenePayoff(t) {
  if (t < S('s21') - .2) return bgGrad('pq', '#06121c', '#10283a') + grid(.04) + headline(['THE NERVOUS', 'GUEST'], 960, 200, t, S('s20') - .3, E('s20') + 5, { size: 84 });
  const RX = 760, CX = 1120, DX = CX;
  const blow = prog(t, E('s21') + .2, E('s21') + 1.0);
  const lit = t < E('s21') + .6 ? 1 : 1 - prog(t, E('s21') + .6, E('s21') + 1);
  const alarm = prog(t, E('s21') + 1.3, E('s21') + 1.5) * (1 - prog(t, S('s22') + .4, S('s22') + .7));
  const door = t > S('s22') - .2;
  let w = partyRoom(t, { doorOpen: door, bannerX: 560 });
  if (door) {
    const k = prog(t, S('s22') - .2, S('s22') + .4);
    w += `<g opacity="${k}">${person({ ...FIRE, x: 1655, neck: 520, s: .95, legs: 'stand', foot: 1000, t, look: [-10, 0], mouth: 'grin', brows: 'up', blink: blinkAt(t, 3), hat: helmet, front: fireStripes, hR: [1720, 420 + Math.sin(t * 10) * 16] })}</g>`;
  }
  w += rosa(RX, { look: door ? [12, -4] : [12, 0], mouth: blow > 0 && blow < 1 ? 'o' : door ? 'grin' : 'smile', brows: 'up', hL: [RX - 58, TY - 4], hR: [RX + 58, TY - 4] }, t);
  w += table(420, 1460);
  w += cake(CX, TY, .9, 150, lit, t);
  // Rauch steigt zum Melder
  if (blow > 0) for (let i = 0; i < 10; i++) { const ph = clamp((t - E('s21') - .5 - i * .08) * .9); if (ph > 0 && ph < 1) w += `<circle cx="${CX + Math.sin(i * 1.7 + t) * 80}" cy="${lerp(TY - 260, 120, ph)}" r="${30 + ph * 50}" fill="#cfd4da" opacity="${.5 * (1 - ph * .6)}"/>`; }
  w += detector(DX, 60, 1.3, { t, nerv: t > S('s21') ? 1 : 0, alarm });
  if (alarm > 0) w += text('BEEP! BEEP!', DX + 340, 120, { size: 50, fill: CORAL, op: Math.sin(t * 20) > 0 ? 1 : .4 });
  const z = ease(prog(t, S('s21'), F('s21', .5))) * (1 - ease(prog(t, S('s22') - .4, S('s22') + .4)));
  let s = `<g transform="${cam(lerp(1.0, 1.4, z), lerp(960, CX - 80, z), lerp(540, 360, z))}">${w}</g>`;
    const c1 = inOut(t, F('s21', .15), F('s21', .25), F('s21', .55), F('s21', .6)), c2 = inOut(t, F('s21', .62), F('s21', .7), E('s21') + 1, E('s21') + 1.3);
  if (c1 > 0) s += `<g opacity="${c1}"><rect x="660" y="920" width="600" height="84" rx="14" fill="#08121b" opacity=".85"/>${text('150 CANDLES', 960, 963, { size: 46, font: 'JetBrains Mono', weight: 800, fill: SUN })}</g>`;
  if (c2 > 0) s += `<g opacity="${c2}"><rect x="500" y="920" width="920" height="84" rx="14" fill="#08121b" opacity=".85"/>${text('1 VERY SMALL SMOKE DETECTOR', 960, 963, { size: 46, font: 'JetBrains Mono', weight: 800, fill: '#fff' })}</g>`;
  if (door) {
    const lk = prog(t, F('s22', .55), F('s22', .65));
    s += `<g opacity="${lk}"><rect x="1080" y="150" width="760" height="80" rx="14" fill="#08121b" opacity=".85"/>${text('GREAT-GREAT-GREAT-GRANDSON', 1460, 192, { size: 36, font: 'JetBrains Mono', weight: 800, fill: SUN })}
      <path d="M1600 240 Q 1640 300 1650 340" stroke="${SUN}" stroke-width="5" stroke-dasharray="12 10" fill="none"/></g>`;
  }
  return s;
}

// ======================= SCHLUSS =======================
function babyMenu(x, y, s, t) {
  // Tablet mit zehn Embryo-Kärtchen und Punktzahlen (Ankündigung File 006)
  let g = `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-230" y="-170" width="460" height="340" rx="28" fill="#1b2430" stroke="#dfe6ee" stroke-width="10"/>`;
  for (let i = 0; i < 10; i++) {
    const cx = -168 + (i % 5) * 84, cy = -70 + Math.floor(i / 5) * 140, top = i === 8;
    const glow = top ? .6 + .4 * Math.sin(t * 4) : 0;
    g += `<circle cx="${cx}" cy="${cy}" r="30" fill="#f6d9c4" stroke="${top ? SUN : '#9fb3c8'}" stroke-width="${top ? 6 : 3}" opacity="${top ? 1 : .85}"/>
      <circle cx="${cx - 8}" cy="${cy - 6}" r="9" fill="#e9bfa3"/><circle cx="${cx + 9}" cy="${cy + 7}" r="8" fill="#e9bfa3"/>
      <rect x="${cx - 30}" y="${cy + 40}" width="60" height="10" rx="5" fill="#33475c"/><rect x="${cx - 30}" y="${cy + 40}" width="${top ? 60 : 14 + ((i * 37) % 36)}" height="10" rx="5" fill="${top ? SUN : '#6fa8dc'}"/>`;
    if (top) g += `<path d="M${cx - 22} ${cy - 40} l8 -22 l14 14 l14 -14 l8 22 Z" fill="${SUN}" opacity="${.7 + glow * .3}"/>`;
  }
  return g + '</g>';
}
function sceneOutro(t) {
  let s = bgGrad('ot', '#06121c', '#10283a') + grid(.035);
  const toNext = ease(prog(t, S('s24') - .3, S('s24') + .4));
  const pk = back(prog(t, S('s23') - 1, S('s23') - .4)) * (1 - toNext);
  if (pk > 0) {
    s += `<g transform="translate(700 560) rotate(-3) scale(${pk})"><rect x="-330" y="-430" width="660" height="860" rx="10" fill="#f4efe6"/>
      ${text('PATENT FUTURE', 0, -370, { size: 46, fill: INK, ls: 4 })}${text('FILE 005 · THE 150-YEAR LIFE', 0, -320, { size: 28, font: 'JetBrains Mono', weight: 800, fill: '#555' })}
      <line x1="-280" y1="-290" x2="280" y2="-290" stroke="#999" stroke-width="3"/>
      ${cake(0, 150, .9, 40, 1, t)}
      ${Array.from({ length: 4 }, (_, i) => `<rect x="-280" y="${280 + i * 34}" width="${560 - (i % 2) * 140}" height="12" rx="6" fill="#c9c2b6"/>`).join('')}</g>`;
    s += `<g opacity="${1 - toNext}">${stamp('PENDING', 700, 880, prog(t, F('s23', .15), F('s23', .23)), CORAL, -12, 80)}</g>`;
  }
  s += `<g opacity="${1 - toNext}">${headline(['WHAT WOULD YOU DO', 'WITH 150 YEARS?'], 1420, 400, t, F('s23', .3), E('s23') + 5, { size: 64 })}</g>`;
  const ck = back(prog(t, F('s23', .72), F('s23', .8))) * (1 - toNext);
  if (ck > 0) s += `<g transform="translate(1420 700) scale(${ck})"><rect x="-260" y="-60" width="520" height="120" rx="60" fill="#fff"/><path d="M-190 50 L-210 100 L-150 56 Z" fill="#fff"/>${text('Tell us in the comments', 0, 2, { size: 38, fill: INK })}</g>`;
  if (toNext > 0) {
    const k2 = back(prog(t, S('s24'), S('s24') + .6));
    s += `<g transform="translate(600 520) scale(${k2})"><circle r="300" fill="${SUN}" opacity=".08" filter="url(#glow)"/>${babyMenu(0, 0, 1.15, t)}</g>`;
    s += bubble(860, 250, 'Pick one?', k2, { tail: -80, size: 52 });
    s += headline(['NEXT TIME:', 'WOULD YOU PICK', 'YOUR BABY?'], 1380, 300, t, S('s24') + .1, E('s24') + 5, { size: 64, hl: 2 });
    const sb = back(prog(t, F('s24', .62), F('s24', .72)));
    const click = pulse(t, F('s24', .85), .4);
    if (sb > 0) s += `<g transform="translate(1380 740) scale(${sb * (1 - click * .08)})"><rect x="-250" y="-60" width="500" height="120" rx="60" fill="${click > 0 || t > F('s24', .9) ? '#555' : CORAL}"/>${text(t > F('s24', .9) ? 'SUBSCRIBED ✓' : 'SUBSCRIBE', 0, 3, { size: 48, fill: '#fff' })}</g>
      <g transform="translate(${lerp(1700, 1440, ease(prog(t, F('s24', .7), F('s24', .84))))} ${lerp(970, 780, ease(prog(t, F('s24', .7), F('s24', .84))))})"><path d="M0 0 L0 60 L16 46 L28 72 L40 66 L28 42 L48 42 Z" fill="#fff" stroke="${INK}" stroke-width="4"/></g>`;
  }
  return s;
}

// ======================= ABLAUF =======================
const SCENES = [
  ['s01', 's03', sceneIntro], ['s04', 's04', sceneHook], ['s05', 's05', sceneTitle], ['s06', 's06', sceneRecord],
  ['s07', 's09', sceneCells], ['s10', 's12', sceneCatch], ['s13', 's16', sceneLife], ['s17', 's17', sceneWho],
  ['s18', 's18', sceneVerdict], ['s19', 's19', sceneFuture], ['s20', 's22', scenePayoff], ['s23', 's24', sceneOutro],
];
let CUTS = [];
function buildCuts() {
  const endOf = i => { const [, b, fn] = SCENES[i]; return i === SCENES.length - 1 ? TL.duration : fn === scenePayoff ? S(SCENES[i + 1][0]) - .5 : (E(b) + S(SCENES[i + 1][0])) / 2; };
  CUTS = SCENES.map(([a, b, fn], i) => ({ start: i === 0 ? 0 : endOf(i - 1), end: endOf(i), fn }));
}

// Rauchmelder (roter Faden) – Bildschirmkoordinaten
function detectorCard(t) {
  const born = F('s04', .45), park = F('s04', .97), back0 = S('s20'), gone = S('s21') - .2;
  if (t < born || t > gone) return '';
  let x, y, sc;
  if (t < park) { const k = ease(prog(t, F('s04', .72), park)); x = lerp(960, 1790, k); y = lerp(330, 110, k); sc = lerp(3, .9, k) * back(prog(t, born, born + .4)); }
  else if (t < back0) { x = 1790; y = 110; sc = .9 * (1 + .05 * pulse((t - park) % 9, 0, .6)); }
  else { const k = ease(prog(t, back0, back0 + 1)); x = lerp(1790, 960, k); y = lerp(110, 580, k); sc = lerp(.9, 3, k); }
  const fade = 1 - prog(t, gone - .4, gone);
  const glow = t > back0 ? .6 + .4 * Math.sin(t * 4) : 0;
  return `<g opacity="${fade}"><circle cx="${x}" cy="${y + 10 * sc}" r="${90 * sc}" fill="${SUN}" opacity="${glow * .2}" filter="url(#glow)"/>${detector(x, y, sc, { t, nerv: t > F('s04', .5) ? 1 : 0 })}</g>`;
}
function chapterBanner(t) {
  let s = '';
  const ids = Object.keys(TL.chapters);
  ids.forEach((id, i) => {
    if (id === 's01') return;
    const a = S(id) + .2, k = inOut(t, a, a + .4, a + 2.6, a + 3);
    if (k <= 0) return;
    s += `<g transform="translate(${-560 * (1 - k)} 0)" opacity="${k}"><rect x="0" y="930" width="${TL.chapters[id].length * 30 + 120}" height="96" fill="#08121b" opacity=".85"/>
      <rect x="0" y="930" width="10" height="96" fill="${MINT}"/>
      ${text('CHAPTER ' + i, 40, 955, { size: 22, font: 'JetBrains Mono', weight: 800, anchor: 'start', fill: MINT, ls: 3 })}
      ${text(TL.chapters[id].toUpperCase(), 40, 995, { size: 40, anchor: 'start', fill: '#fff' })}</g>`;
  });
  return s;
}

// Soundeffekte (werden von render.js ausgelesen)
function sfxList() {
  const L = [];
  CUTS.forEach((c, i) => { if (i > 0) L.push([c.start - .15, 'whoosh']); });
  Object.keys(TL.chapters).forEach(id => { if (id !== 's01') L.push([S(id) + .2, 'swish']); });
  L.push([F('s01', .62), 'pop'], [F('s01', .75), 'jingle']);
  L.push([S('s02'), 'whoosh'], [F('s02', .02) + .2, 'stamp'], [F('s02', .3), 'whoosh'], [F('s02', .3) + .3, 'blip'], [F('s02', .3) + .2, 'stamp'], [F('s02', .56), 'whoosh']);
  for (let i = 0; i < 3; i++) L.push([F('s02', .6) + i * 1.1, 'tick2']);
  L.push([S('s03'), 'pop'], [S('s03') + .1, 'jingle']);
  L.push([F('s04', .45), 'pop'], [F('s04', .55), 'blip'], [F('s04', .95), 'swish']);
  L.push([S('s05') + .1, 'boom'], [F('s05', .62), 'glitch']);
  L.push([F('s06', .2), 'pop'], [F('s06', .4), 'count'], [F('s06', .66), 'chime_low']);
  L.push([F('s07', .25), 'pop'], [F('s07', .32), 'pop'], [F('s07', .5), 'power'], [F('s07', .78), 'jingle']);
  L.push([S('s08'), 'pop'], [F('s08', .4), 'click'], [F('s08', .55), 'click'], [F('s08', .7), 'count'], [F('s08', .92), 'stamp']);
  L.push([S('s09'), 'pop'], [F('s09', .35), 'scan'], [F('s09', .7), 'pop']);
  L.push([F('s11', .05), 'swish'], [F('s11', .45), 'warn'], [F('s11', .6), 'stamp']);
  L.push([S('s12'), 'pop'], [F('s12', .45), 'warn'], [F('s12', .88), 'stamp']);
  L.push([S('s13') + .2, 'pop'], [F('s13', .55), 'count']);
  L.push([F('s14', .2), 'whoosh'], [F('s14', .7), 'pop'], [F('s15', .5), 'tick']);
  L.push([S('s16'), 'pop'], [F('s16', .75), 'stamp']);
  L.push([F('s17', .2), 'pop'], [F('s17', .35), 'stamp'], [F('s17', .58), 'whoosh']);
  L.push([S('s18'), 'stamp'], [F('s18', .24), 'stamp'], [F('s18', .52), 'stamp'], [F('s18', .66), 'chime_low']);
  for (let i = 0; i < 5; i++) L.push([F('s19', .15) + i * .2, 'pop']);
  L.push([F('s19', .42), 'jingle'], [F('s19', .76), 'pop'], [F('s19', .8), 'chime_low']);
  L.push([S('s20'), 'swish'], [F('s20', .6), 'chime_low']);
  L.push([F('s21', .15), 'pop'], [F('s21', .62), 'blip'], [E('s21') + .3, 'whoosh']);
  for (let i = 0; i < 4; i++) L.push([E('s21') + 1.35 + i * .45, 'warn']);
  L.push([S('s22') - .2, 'door'], [F('s22', .55), 'pop'], [E('s22') + .5, 'chime_low']);
  L.push([F('s23', .15), 'stamp'], [F('s24', .85), 'click']);
  return L;
}

function render(t) {
  const cut = CUTS.find(c => t >= c.start && t < c.end) || CUTS[CUTS.length - 1];
  let dip = 0;
  CUTS.forEach((c, i) => { if (i > 0) dip = Math.max(dip, 1 - Math.abs(t - c.start) / .16); });
  const fadeIn = 1 - prog(t, 0, .8), fadeOut = prog(t, TL.duration - 1, TL.duration);
  document.getElementById('stage').innerHTML = `
  <defs>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="glow" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="22"/></filter>
    <filter id="glowS" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
  </defs>
  ${cut.fn(t)}
  ${motes(t, '#e6f6ff', 24)}
  ${chapterBanner(t)}
  ${detectorCard(t)}
  <rect width="${W}" height="${H}" fill="url(#vig)"/>
  <rect width="${W}" height="${H}" fill="#000" opacity="${Math.max(dip * .85, fadeIn, fadeOut)}"/>`;
}

function init(tl) { setTimeline(tl); buildCuts(); window.SFX = sfxList(); window.DURATION = TL.duration; }
