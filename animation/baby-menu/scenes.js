/* Szenen für "Patent Future – File 006: The Baby Menu". Jede Szene: fn(t) → SVG-String (1920x1080). */

const cam = (sc, fx, fy) => `translate(960 540) scale(${sc}) translate(${-fx} ${-fy})`;
const FLOOR = 990, SEATY = 780;
const PINK = '#f3a7c0', CREAM = '#fbf7f0', EMB = '#f6d9c4', EMBD = '#e9bfa3';

// ======================= FIGUREN =======================
const LENA = { hair: 'long', hairCol: '#6b3e26', skin: '#f2cfae', shirt: '#3aa59a', pants: '#2b2b4a' };
const MAX = { hair: 'short', hairCol: '#2a1c16', skin: '#e3b48e', shirt: '#4a6fa5', pants: '#2b2b3a' };
const DOC = { hair: 'dad', hairCol: '#2a1c16', skin: '#a86a44', shirt: '#f4f4f4', pants: '#2b2b3a' };
const NOAH = { hair: 'ben', hairCol: '#6b3e26', skin: '#ecc4a2', shirt: SUN, pants: '#3a6a9a' };
function sitter(base, x, o, t) { const n = SEATY - 190; return person({ ...base, x, neck: n, legs: 'sit', lap: true, foot: FLOOR - 10, t, hL: [x - 46, n + 208], hR: [x + 46, n + 208], ...o }); }
function stander(base, x, o, t) { return person({ ...base, x, neck: 500, legs: 'stand', foot: 1000, t, ...o }); }
const bowTie = (x, n, s) => `<path d="M${x} ${n + 10 * s} l${-22 * s} ${-12 * s} l0 ${24 * s} Z M${x} ${n + 10 * s} l${22 * s} ${-12 * s} l0 ${24 * s} Z" fill="${INK}"/><circle cx="${x}" cy="${n + 10 * s}" r="${6 * s}" fill="${INK}"/>`;
const tablet = (x, y, glow = 1) => `<g transform="translate(${x} ${y})"><rect x="-44" y="-58" width="88" height="66" rx="8" fill="#1b2430"/><rect x="-38" y="-52" width="76" height="54" rx="4" fill="#9fe8ff" opacity="${.5 + .4 * glow}"/></g>`;

// Embryo (Blastozyste), r = Radius
function embryo(x, y, r, o = {}) {
  const { col = EMB, ring = '#c9a68f', glow = 0 } = o;
  let g = `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" stroke="${ring}" stroke-width="${r * .08}"/>`;
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; g += `<circle cx="${x + Math.cos(a) * r * .78}" cy="${y + Math.sin(a) * r * .78}" r="${r * .17}" fill="${EMBD}"/>`; }
  g += `<circle cx="${x - r * .28}" cy="${y - r * .18}" r="${r * .3}" fill="${EMBD}"/><circle cx="${x - r * .05}" cy="${y - r * .36}" r="${r * .22}" fill="${EMBD}"/>`;
  if (glow) g = `<circle cx="${x}" cy="${y}" r="${r * 1.5}" fill="${SUN}" opacity="${.25 * glow}" filter="url(#glow)"/>` + g;
  return g;
}

// Der Zettel (roter Faden): Embryo-Nummer groß. flip 0 = so, wie Lena ihn hält (verkehrt herum), 1 = richtig herum
function rankNote(x, y, s, o = {}) {
  const { flip = 0, rot = 0 } = o;
  const r = 180 * (1 - flip);   // 180° = verkehrt herum (die 6 sieht aus wie eine 9), 0 = richtig herum
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
    <rect x="-116" y="-148" width="240" height="304" rx="10" fill="#000" opacity=".25"/>
    <rect x="-120" y="-152" width="240" height="304" rx="10" fill="${CREAM}"/>
    <g transform="rotate(${r})">
      ${text('EMBRYO', 0, -100, { size: 30, font: 'JetBrains Mono', weight: 800, fill: '#777', ls: 3 })}
      ${text('6', 0, 6, { size: 190, fill: INK })}
      ${text('AVERAGE', 0, 112, { size: 30, font: 'JetBrains Mono', weight: 800, fill: '#999', ls: 3 })}</g>
    <circle cx="0" cy="-150" r="18" fill="${CORAL}"/><circle cx="-5" cy="-155" r="6" fill="#fff" opacity=".5"/></g>`;
}

// ======================= RÄUME =======================
function livingRoom(t) {
  let s = bgGrad('lr', '#2a2440', '#3d3456');
  for (let i = -2; i < 16; i++) s += `<rect x="${i * 140}" y="0" width="3" height="${FLOOR}" fill="#fff" opacity=".03"/>`;
  s += `<rect x="1320" y="150" width="380" height="380" rx="14" fill="#16122a"/><rect x="1336" y="166" width="348" height="348" rx="6" fill="#1c2a50"/>`;
  const R = rng(5); for (let i = 0; i < 16; i++) s += `<circle cx="${1350 + R() * 320}" cy="${180 + R() * 300}" r="${1.5 + R() * 2}" fill="#fff" opacity="${.3 + .5 * Math.sin(t * 2 + i) ** 2}"/>`;
  s += `<rect x="1504" y="166" width="10" height="348" fill="#16122a"/>`;
  s += `<circle cx="240" cy="300" r="190" fill="${SUN}" opacity=".10" filter="url(#glow)"/><rect x="234" y="330" width="12" height="${FLOOR - 340}" fill="#1a1020"/><path d="M180 330 L300 330 L270 240 L210 240 Z" fill="#f4d9a0"/>`;
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="600" fill="#241c30"/><rect x="-400" y="${FLOOR - 12}" width="${W + 800}" height="14" fill="#18121f"/>`;
  return s;
}
function sofaBack(x, w = 620, c = ['#7a3a4a', '#8e4a5a', '#a45a6a', '#6e3242']) {
  const top = SEATY + 10;
  return `<rect x="${x - w / 2}" y="${SEATY - 270}" width="${w}" height="270" rx="50" fill="${c[0]}"/><rect x="${x - w / 2 + 20}" y="${SEATY - 250}" width="${w - 40}" height="230" rx="40" fill="${c[1]}"/>
    <rect x="${x - w / 2 + 10}" y="${top}" width="${w - 20}" height="34" rx="16" fill="${c[2]}"/>
    <rect x="${x - w / 2}" y="${top + 26}" width="${w}" height="70" rx="20" fill="${c[0]}"/>
    <rect x="${x - w / 2 + 20}" y="${top + 96}" width="24" height="${FLOOR - top - 100}" fill="#2a1a24"/><rect x="${x + w / 2 - 44}" y="${top + 96}" width="24" height="${FLOOR - top - 100}" fill="#2a1a24"/>`;
}
// Sitzkissen liegt hinter den Oberschenkeln,
// damit Schoß und Hände sichtbar bleiben; die Armlehnen kommen danach vor die Figuren.
function sofaSeat(x, w = 620, c = ['#9a5262', '#6e3242']) {
  return `<rect x="${x - w / 2 + 40}" y="${SEATY - 6}" width="${w - 80}" height="78" rx="26" fill="${c[0]}"/><rect x="${x - w / 2 + 40}" y="${SEATY + 52}" width="${w - 80}" height="20" rx="10" fill="#000" opacity=".12"/>`;
}
function sofaFront(x, w = 620, c = ['#9a5262', '#6e3242']) {
  return `<rect x="${x - w / 2 - 40}" y="${SEATY - 120}" width="90" height="190" rx="40" fill="${c[1]}"/><rect x="${x + w / 2 - 50}" y="${SEATY - 120}" width="90" height="190" rx="40" fill="${c[1]}"/>`;
}
const CLINIC_SOFA = [['#3a6a7a', '#4a7e8e', '#5a90a0', '#2e5a6a'], ['#5a92a2', '#2e5a6a']];
function clinicRoom(t) {
  let s = bgGrad('cl', '#dfeef0', '#eef6f6');
  for (let i = 0; i < 14; i++) s += `<rect x="${i * 140}" y="0" width="70" height="${FLOOR}" fill="#fff" opacity=".2"/>`;
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#9ab4b8"/><rect x="-400" y="${FLOOR - 12}" width="${W + 800}" height="14" fill="#7a969a"/>`;
  // Bildschirm mit Embryos an der Wand
  s += `<rect x="140" y="140" width="420" height="260" rx="16" fill="#1b2430"/>`;
  for (let i = 0; i < 10; i++) s += embryo(196 + (i % 5) * 77, 220 + Math.floor(i / 5) * 100, 26);
  s += `<rect x="1180" y="150" width="200" height="150" rx="10" fill="#fff" stroke="#9ab4b8" stroke-width="6"/><path d="M1260 190 L1300 190 L1300 175 L1320 175 L1320 190 L1360 190" stroke="${CORAL}" stroke-width="6" fill="none"/>${text('CLINIC', 1280, 260, { size: 30, font: 'JetBrains Mono', weight: 800, fill: '#7a969a' })}`;
  return s;
}
function kitchen(t) {
  let s = bgGrad('kt', '#f4e6cf', '#fbf1e0');
  for (let r = 0; r < 4; r++) for (let c = 0; c < 18; c++) s += `<rect x="${c * 110 + (r % 2) * 55 - 40}" y="${420 + r * 54}" width="106" height="50" fill="#fff" opacity=".35"/>`;
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#b08a64"/><rect x="-400" y="${FLOOR - 12}" width="${W + 800}" height="14" fill="#8a6a4a"/>`;
  // Kühlschrank
  s += `<rect x="1380" y="180" width="360" height="${FLOOR - 180}" rx="24" fill="#e8eef2"/><rect x="1380" y="500" width="360" height="10" fill="#c6d0d8"/><rect x="1700" y="300" width="14" height="130" rx="7" fill="#9aa6b0"/><rect x="1700" y="560" width="14" height="200" rx="7" fill="#9aa6b0"/>`;
  s += `<rect x="1420" y="640" width="90" height="70" rx="6" fill="${SUN}" transform="rotate(-6 1465 675)"/><rect x="1560" y="700" width="100" height="80" rx="6" fill="${PINK}" transform="rotate(5 1610 740)"/>`;
  return s;
}
function crib(x, t) {
  let s = `<rect x="${x - 150}" y="680" width="300" height="20" rx="10" fill="#c98a5a"/><rect x="${x - 150}" y="860" width="300" height="20" rx="10" fill="#c98a5a"/>`;
  for (let i = 0; i < 7; i++) s += `<rect x="${x - 140 + i * 45}" y="690" width="10" height="180" fill="#c98a5a"/>`;
  s += `<rect x="${x - 160}" y="670" width="20" height="${FLOOR - 670}" rx="8" fill="#a86a3a"/><rect x="${x + 140}" y="670" width="20" height="${FLOOR - 670}" rx="8" fill="#a86a3a"/>`;
  // Baby-Kopf über der Decke
  s += `<ellipse cx="${x}" cy="830" rx="120" ry="40" fill="${PINK}"/><circle cx="${x - 40}" cy="${800}" r="34" fill="#f2cfae"/><path d="M${x - 70} ${790} Q ${x - 40} ${756} ${x - 10} ${790}" fill="#6b3e26"/>
    <circle cx="${x - 50}" cy="${804}" r="4" fill="${INK}"/><circle cx="${x - 30}" cy="${804}" r="4" fill="${INK}"/><path d="M${x - 46} ${816} Q ${x - 40} ${822} ${x - 34} ${816}" stroke="#7a2e2e" stroke-width="3" fill="none"/>`;
  return s;
}
function street(t) {
  let s = bgGrad('st', '#8fd0ee', '#cdeaf6');
  s += `<circle cx="1680" cy="160" r="70" fill="${SUN}"/>`;
  [[80, 360, '#e8a87c'], [420, 300, '#9fc3e0'], [1340, 330, '#c9a0d0'], [1640, 380, '#a8d8a0']].forEach(([x, y, c]) => {
    s += `<path d="M${x - 20} ${y} L${x + 130} ${y - 120} L${x + 280} ${y} Z" fill="#8a4a3a"/><rect x="${x}" y="${y}" width="260" height="${FLOOR - y}" fill="${c}"/>
      <rect x="${x + 30}" y="${y + 50}" width="70" height="70" fill="#fff" opacity=".7"/><rect x="${x + 160}" y="${y + 50}" width="70" height="70" fill="#fff" opacity=".7"/><rect x="${x + 100}" y="${FLOOR - 160}" width="60" height="160" fill="#6a4a3a"/>`; });
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#8a8a8a"/><rect x="-400" y="${FLOOR - 12}" width="${W + 800}" height="14" fill="#b8b8b8"/>`;
  return s;
}

// ======================= DIE SPEISEKARTE =======================
// k: Einblenden; hi: welche Karte hervorgehoben (index), label: Text an der Karte
function menuBoard(t, k, marks = []) {
  let s = '';
  for (let i = 0; i < 10; i++) {
    const kk = back(prog(k, i * .05, i * .05 + .5));
    if (kk <= 0) continue;
    const cx = 330 + (i % 5) * 315, cy = 380 + Math.floor(i / 5) * 360;
    const m = marks.find(q => q[0] === i), on = m ? m[1] : 0;
    const col = m ? m[3] : '#9fb3c8';
    let g = `<rect x="-130" y="-160" width="260" height="320" rx="22" fill="#10283a" stroke="${on > 0 ? col : '#2e4a66'}" stroke-width="${on > 0 ? 8 : 4}"/>`;
    g += text('#' + (i + 1), -94, -126, { size: 30, font: 'JetBrains Mono', weight: 800, fill: '#9fb3c8', anchor: 'start' });
    g += embryo(0, -40, 66, { glow: on });
    const R = rng(11 + i);
    ['H', 'R', 'IQ'].forEach((lab, j) => {
      const v = .25 + R() * .55 + (m && m[4] === j ? .2 * on : 0);
      g += text(lab, -100, 62 + j * 34, { size: 22, font: 'JetBrains Mono', weight: 800, fill: '#7f95ac', anchor: 'start' });
      g += `<rect x="-50" y="${52 + j * 34}" width="150" height="16" rx="8" fill="#22384f"/><rect x="-50" y="${52 + j * 34}" width="${150 * Math.min(1, v)}" height="16" rx="8" fill="${m && m[4] === j && on > 0 ? col : '#4f86b8'}"/>`;
    });
    s += `<g transform="translate(${cx} ${cy}) scale(${kk * (1 + on * .08)})">${g}</g>`;
    if (m && on > 0) s += `<g transform="translate(${cx} ${cy - 205}) scale(${back(on)})"><rect x="-150" y="-30" width="300" height="60" rx="30" fill="${col}"/>${text(m[2], 0, 2, { size: 26, font: 'JetBrains Mono', weight: 800, fill: '#08121b' })}</g>`;
  }
  return s;
}

// ======================= s01–s03: AUF DEM SOFA =======================
function sceneIntro(t) {
  const m0 = F('s02', .12), m1 = E('s02') + .3;
  const LX = 840, MXX = 1080;
  if (t > m0 && t < m1) {
    let s = bgGrad('mn', '#06121c', '#10283a') + grid(.035);
    const k = prog(t, m0, m0 + 1.2);
    s += menuBoard(t, k, [[1, inOut(t, F('s02', .3), F('s02', .36), m1, m1 + 1), 'TALLER', SUN, 0],
      [4, inOut(t, F('s02', .48), F('s02', .54), m1, m1 + 1), 'LOWER RISK', MINT, 1],
      [8, inOut(t, F('s02', .72), F('s02', .8), m1, m1 + 1), 'IQ +?', CORAL, 2]]);
    s += text('CHOOSE YOUR EMBRYO', 960, 110, { size: 52, fill: '#fff', op: prog(t, m0 + .2, m0 + .6) });
    return s;
  }
  let w = livingRoom(t) + sofaBack(960) + sofaSeat(960);
  const ask = t > S('s03') - .1, talk = t > S('s03') && t < E('s03');
  w += sitter(LENA, LX, { look: ask ? [10, -2] : [4, 8], mouth: talk ? 'talk' : ask ? 'o' : 'smile', brows: ask ? 'worried' : 'up', blink: blinkAt(t, 2),
    item: (x, y) => tablet(LX, y - 2, .7 + .3 * Math.sin(t * 3)) }, t);
  w += sitter(MAX, MXX, { look: ask ? [-12, -2] : [-8, 8], mouth: ask ? 'flat' : 'smile', brows: ask ? 'worried' : 'neutral', blink: blinkAt(t, 4) }, t);
  w += sofaFront(960);
  // Leuchten vom Tablet auf den Gesichtern
  w += `<circle cx="${LX}" cy="${SEATY - 60}" r="160" fill="#9fe8ff" opacity=".10" filter="url(#glow)"/>`;
  let s = `<g transform="${cam(ask ? 1.25 : lerp(1.2, 1.0, ease(prog(t, 0, S('s01') + 2))), 960, ask ? 560 : 600)}">${w}</g>`;
  s += counter('10', 1560, 380, 'EMBRYOS', prog(t, F('s01', .7), F('s01', .8)) * (1 - prog(t, m0 - .3, m0)), { size: 160, color: SUN });
  s += bubble(560, 230, 'So... we just pick one?', inOut(t, S('s03'), S('s03') + .25, E('s03') + .6, E('s03') + .9), { tail: 120, size: 44 });
  return s;
}

// ---- s04: Nicht die Zukunft. Heute. ----
function sceneHook(t) {
  let s = bgGrad('hk', '#06121c', '#10283a') + grid(.05);
  s += headline(['THIS IS NOT', 'THE FUTURE.'], 960, 300, t, S('s04') + .1, F('s04', .2), { size: 110 });
  s += headline(['YOU CAN BUY IT', 'TODAY. IN AMERICA.'], 960, 330, t, F('s04', .2), F('s04', .33), { size: 100 });
  s += tag('USA · 2025–2026', 60, 70, prog(t, F('s04', .2), F('s04', .3)), CORAL);
  s += headline(['DOES IT', 'REALLY WORK?'], 960, 330, t, F('s04', .38), F('s04', .56), { size: 100 });
  s += text('ONE TINY MISTAKE CHANGES EVERYTHING', 960, 880, { size: 48, fill: '#fff', op: prog(t, F('s04', .62), F('s04', .7)) * (1 - prog(t, E('s04'), E('s04') + .3)) });
  return s;
}

// ======================= TITEL =======================
function sceneTitle(t) {
  const a = S('s05');
  let s = bgGrad('tbg', '#06121c', '#0e2a3a') + grid(.06);
  const scan = ((t - a) * 500) % (H + 200) - 100;
  s += `<rect x="0" y="${scan}" width="${W}" height="6" fill="${MINT}" opacity=".25" filter="url(#soft)"/>`;
  s += `<g opacity="${.2 * prog(t, a, a + 1)}">${embryo(1640, 860, 170)}${embryo(260, 240, 110)}</g>`;
  const k1 = back(prog(t, a + .1, a + .5));
  s += `<g transform="translate(960 300) scale(${k1})" opacity="${clamp(k1)}"><rect x="-340" y="-56" width="680" height="112" rx="18" fill="none" stroke="${MINT}" stroke-width="6"/>${text('PATENT FUTURE', 0, 4, { size: 70, fill: MINT, ls: 6, glow: MINT })}</g>`;
  const k2 = prog(t, F('s05', .36), F('s05', .46));
  if (k2 > 0) { const str = 'FILE 006'.slice(0, Math.ceil(k2 * 8)); s += text(str, 960, 450, { size: 56, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee', ls: 10 }); }
  const k3 = prog(t, F('s05', .6), F('s05', .68));
  if (k3 > 0) {
    const g = 1 - prog(t, F('s05', .68), F('s05', .9));
    const jx = noise(t, 80, 1) * 14 * g, jy = noise(t, 70, 2) * 6 * g, T = 'THE BABY MENU', sz = 140;
    s += `<g transform="translate(960 640) scale(${lerp(1.3, 1, easeOut(k3))})" opacity="${k3}">
      ${text(T, jx, jy, { size: sz, fill: CORAL, op: .7 * g })}${text(T, -jx, -jy, { size: sz, fill: MINT, op: .7 * g })}
      ${text(T, 0, 0, { size: sz, fill: '#ffffff', glow: MINT })}</g>`;
  }
  return s;
}

// ======================= SCHON REAL =======================
function sceneHow(t) {
  let s = bgGrad('hw', '#14233a', '#22364f') + grid(.03);
  const to7 = ease(prog(t, S('s07') - .2, S('s07') + .3));
  if (to7 < 1) {
    let g = tag('IVF · THE LAB', 60, 70, prog(t, F('s06', .1), F('s06', .2)));
    // Schale mit Embryos
    const dk = back(prog(t, F('s06', .15), F('s06', .3)));
    g += `<g transform="translate(620 560) scale(${dk})"><ellipse cx="0" cy="40" rx="330" ry="90" fill="#9fd3ff" opacity=".25"/><ellipse cx="0" cy="0" rx="330" ry="110" fill="none" stroke="#cfe" stroke-width="8"/>`;
    for (let i = 0; i < 6; i++) g += embryo(-220 + i * 88, (i % 2) * 30 - 10, 32);
    g += '</g>';
    // Pipette holt ein paar Zellen
    const pk = ease(inOut(t, F('s06', .45), F('s06', .6), F('s06', .7), F('s06', .8)));
    g += `<g transform="translate(${lerp(820, 700, pk)} ${lerp(160, 470, pk)}) rotate(-20)"><rect x="-10" y="-200" width="20" height="200" rx="8" fill="#e6eef4"/><path d="M-10 0 L0 40 L10 0 Z" fill="#e6eef4"/></g>`;
    // DNA wird gelesen
    const nk = prog(t, F('s06', .78), F('s06', .9));
    if (nk > 0) {
      for (let i = 0; i < 18; i++) { const x = 1150 + i * 34, y1 = 520 + Math.sin(i * .7 + t * 2) * 70, y2 = 520 - Math.sin(i * .7 + t * 2) * 70;
        g += `<g opacity="${clamp(nk * 3 - i * .1)}"><line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="#4f86b8" stroke-width="4"/><circle cx="${x}" cy="${y1}" r="10" fill="${MINT}"/><circle cx="${x}" cy="${y2}" r="10" fill="${CORAL}"/></g>`; }
      g += text('READ THE DNA', 1450, 760, { size: 46, font: 'JetBrains Mono', weight: 800, fill: MINT, op: nk });
    }
    s += `<g opacity="${1 - to7}">${g}</g>`;
  }
  if (to7 > 0) {
    let g = headline(['FOR DECADES:'], 960, 180, t, S('s07'), E('s07') + 3, { size: 80, hl: 1 });
    ['SERIOUS DISEASES', 'GENETIC DISORDERS'].forEach((r, i) => { const k = prog(t, F('s07', .2 + i * .12), F('s07', .3 + i * .12));
      if (k > 0) g += `<g opacity="${k}" transform="translate(${(1 - easeOut(k)) * -60} 0)"><rect x="460" y="${380 + i * 150}" width="1000" height="110" rx="22" fill="#10283a" stroke="${MINT}" stroke-opacity=".5" stroke-width="4"/>
        <path d="M520 ${435 + i * 150} l22 24 l44 -52" stroke="${MINT}" stroke-width="12" fill="none" stroke-linecap="round"/>${text(r, 640, 437 + i * 150, { size: 50, anchor: 'start', fill: '#fff' })}</g>`; });
    g += stamp('HELPED MANY FAMILIES', 960, 830, prog(t, F('s07', .62), F('s07', .72)), MINT, -4, 54);
    s += `<g opacity="${to7}">${g}</g>`;
  }
  return s;
}
function subway(t) {
  let s = bgGrad('sw', '#d8dccf', '#c8ccbf');
  for (let r = 0; r < 14; r++) for (let c = 0; c < 22; c++) s += `<rect x="${c * 92 - 20 + (r % 2) * 46}" y="${r * 46}" width="88" height="42" fill="#fff" opacity=".35"/>`;
  s += `<rect x="-400" y="0" width="${W + 800}" height="60" fill="#2a6a5a"/>${text('BROADWAY–LAFAYETTE', 960, 32, { size: 30, font: 'JetBrains Mono', weight: 800, fill: '#fff', ls: 4 })}`;
  s += `<rect x="-400" y="900" width="${W + 800}" height="200" fill="#5a5a5a"/><rect x="-400" y="900" width="${W + 800}" height="18" fill="${SUN}"/>`;
  return s;
}
function sceneAds(t) {
  const to9 = ease(prog(t, S('s09') - .2, S('s09') + .3));
  let s = '';
  if (to9 < 1) {
    let g = subway(t);
    const pk = back(prog(t, F('s08', .3), F('s08', .42)));
    g += `<g transform="translate(960 470) scale(${pk})"><rect x="-500" y="-300" width="1000" height="600" rx="14" fill="#14233a"/><rect x="-484" y="-284" width="968" height="568" rx="8" fill="#f4efe6"/>
      ${text('HAVE YOUR', 0, -170, { size: 96, fill: INK })}${text('BEST BABY', 0, -66, { size: 110, fill: CORAL })}
      ${embryo(-360, 90, 64)}${embryo(360, 90, 64)}</g>`;
    ['HEIGHT', 'EYE COLOUR', 'INTELLIGENCE'].forEach((lab, i) => { const k = back(prog(t, F('s08', .72 + i * .08), F('s08', .8 + i * .08)));
      if (k > 0) g += `<g transform="translate(${700 + i * 260} 700) scale(${k * pk})"><rect x="-${lab.length * 12 + 20}" y="-30" width="${lab.length * 24 + 40}" height="60" rx="30" fill="${i === 2 ? CORAL : '#4f86b8'}"/>${text(lab, 0, 2, { size: 30, font: 'JetBrains Mono', weight: 800, fill: '#fff' })}</g>`; });
    // U-Bahn fährt vorbei
    const tr = prog(t, S('s08'), F('s08', .3));
    if (tr > 0 && tr < 1) g += `<g transform="translate(${lerp(2200, -2400, tr)} 0)"><rect x="0" y="260" width="2200" height="620" rx="40" fill="#b8c4cc"/>${Array.from({ length: 8 }, (_, i) => `<rect x="${60 + i * 270}" y="340" width="200" height="200" rx="16" fill="#4a5a6a"/>`).join('')}<rect x="0" y="620" width="2200" height="24" fill="${CORAL}"/></g>`;
    g += tag('NEW YORK · 2025 · NUCLEUS', 60, 120, prog(t, S('s08') + .2, S('s08') + .6), CORAL);
    s += `<g opacity="${1 - to9}">${g}</g>`;
  }
  if (to9 > 0) {
    let g = bgGrad('ad2', '#06121c', '#10283a') + grid(.035);
    g += tag('HERASIGHT · USA', 60, 70, prog(t, S('s09'), S('s09') + .4), SUN);
    // Rangliste nach IQ
    for (let i = 0; i < 5; i++) { const k = prog(t, F('s09', .1 + i * .06), F('s09', .2 + i * .06));
      if (k > 0) g += `<g opacity="${k}" transform="translate(${(1 - easeOut(k)) * -60} 0)"><rect x="160" y="${250 + i * 120}" width="760" height="96" rx="18" fill="#10283a" stroke="#2e4a66" stroke-width="4"/>
        ${text('#' + (i + 1), 210, 298 + i * 120, { size: 40, anchor: 'start', fill: i === 0 ? SUN : '#9fb3c8' })}${embryo(370, 298 + i * 120, 34)}
        <rect x="440" y="${286 + i * 120}" width="420" height="24" rx="12" fill="#22384f"/><rect x="440" y="${286 + i * 120}" width="${420 - i * 70}" height="24" rx="12" fill="${i === 0 ? SUN : '#4f86b8'}"/></g>`; }
    g += text('RANKED BY PREDICTED IQ', 540, 190, { size: 40, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee', op: prog(t, F('s09', .1), F('s09', .2)) });
    const pk = back(prog(t, F('s09', .6), F('s09', .7)));
    if (pk > 0) g += `<g transform="translate(1420 560) rotate(-6) scale(${pk})"><path d="M-300 -110 L240 -110 L320 0 L240 110 L-300 110 Z" fill="${SUN}"/><circle cx="230" cy="0" r="18" fill="#06121c"/>
      ${text('UP TO', -30, -50, { size: 40, font: 'JetBrains Mono', weight: 800, fill: '#5a4010' })}${text('$50,000', -30, 30, { size: 100, fill: INK })}</g>`;
    s += `<g opacity="${to9}">${g}</g>`;
  }
  return s;
}

// ======================= DER HAKEN =======================
function sceneCatch(t) {
  let s = bgGrad('ct', '#06121c', '#10283a') + grid(.035);
  if (t < S('s11') - .2) return s + headline(['SO... DOES IT', 'WORK?'], 960, 420, t, S('s10') + .05, E('s10') + .2, { size: 110 });
  const to12 = ease(prog(t, S('s12') - .2, S('s12') + .3)), to13 = ease(prog(t, S('s13') - .2, S('s13') + .3));
  if (to12 < 1) {
    let g = tag('ISRAEL + USA · 2019', 60, 70, prog(t, S('s11'), S('s11') + .4));
    g += text('PICK THE TOP EMBRYO. AVERAGE GAIN:', 960, 200, { size: 46, fill: '#fff', op: prog(t, F('s11', .25), F('s11', .35)) });
    // Werbung verspricht viel, Studie zeigt wenig
    const pk = easeOut(prog(t, F('s11', .3), F('s11', .45))), rk = easeOut(prog(t, F('s11', .5), F('s11', .62)));
    g += `<rect x="360" y="${900 - 520 * pk}" width="260" height="${520 * pk}" rx="20" fill="#4f86b8" opacity=".35" stroke="#4f86b8" stroke-dasharray="14 10" stroke-width="4"/>${text('THE HOPE', 490, 950, { size: 34, font: 'JetBrains Mono', weight: 800, fill: '#9fb3c8', op: pk })}`;
    g += `<rect x="760" y="${900 - 60 * rk}" width="260" height="${60 * rk}" rx="14" fill="${CORAL}"/>${text('+2.5 IQ', 890, 790, { size: 60, fill: CORAL, op: rk })}${text('POINTS', 890, 950, { size: 34, font: 'JetBrains Mono', weight: 800, fill: '#fff', op: rk })}`;
    // Lineal: +2,5 cm
    const ck = prog(t, F('s11', .78), F('s11', .88));
    if (ck > 0) { g += `<g opacity="${ck}"><rect x="1220" y="420" width="120" height="480" rx="10" fill="${SUN}"/>`;
      for (let i = 0; i < 16; i++) g += `<rect x="1220" y="${440 + i * 28}" width="${i % 2 ? 30 : 56}" height="6" fill="#8a6a10"/>`;
      g += `<rect x="1370" y="${840}" width="60" height="${30 * ck}" fill="${CORAL}"/>${text('+2.5 CM', 1560, 850, { size: 60, fill: SUN })}</g>`; }
    s += `<g opacity="${1 - to12}">${g}</g>`;
  }
  if (to12 > 0 && to13 < 1) {
    let g = '';
    const kid = back(prog(t, S('s12'), S('s12') + .6));
    g += `<g transform="translate(960 560) scale(${kid})">${person({ ...NOAH, x: 0, neck: -120, s: .8, legs: 'stand', foot: 230, t, look: [0, -2], mouth: 'grin', brows: 'up', blink: blinkAt(t, 3) })}</g>`;
    const items = [['FOOD', -520, -240, SUN], ['SCHOOL', 520, -240, '#9fd3ff'], ['FRIENDS', -560, 120, MINT], ['LUCK', 560, 120, PINK], ['LOVE ♥', 0, -400, CORAL]];
    items.forEach(([lab, dx, dy, col], i) => { const k = back(prog(t, F('s12', .3 + i * .1), F('s12', .4 + i * .1)));
      if (k > 0) g += `<g transform="translate(${960 + dx} ${560 + dy}) scale(${k})"><rect x="-${lab.length * 16 + 30}" y="-44" width="${lab.length * 32 + 60}" height="88" rx="44" fill="${col}"/>${text(lab, 0, 3, { size: 44, fill: '#08121b' })}</g>`; });
    g += `<g transform="translate(1560 860)" opacity="${prog(t, F('s12', .2), F('s12', .3))}"><rect x="-90" y="-34" width="180" height="68" rx="12" fill="#22384f"/>${text('SCORE', 0, 2, { size: 30, font: 'JetBrains Mono', weight: 800, fill: '#7f95ac' })}</g>`;
    s += `<g opacity="${to12 * (1 - to13)}">${g}</g>`;
  }
  if (to13 > 0) {
    let g = '';
    const d1 = back(prog(t, S('s13') + .1, S('s13') + .5)), d2 = back(prog(t, F('s13', .4), F('s13', .48)));
    if (d1 > 0) g += `<g transform="translate(560 520) rotate(-4) scale(${d1})"><rect x="-300" y="-300" width="600" height="600" rx="10" fill="#fff"/>
      ${text('ASRM · 2025', 0, -230, { size: 40, font: 'JetBrains Mono', weight: 800, fill: '#556' })}<line x1="-250" y1="-190" x2="250" y2="-190" stroke="#ccc" stroke-width="3"/>
      ${text('Embryo ranking', 0, -110, { size: 44, fill: INK, weight: 700 })}${text('for traits:', 0, -50, { size: 44, fill: INK, weight: 700 })}
      ${Array.from({ length: 3 }, (_, i) => `<rect x="-240" y="${40 + i * 50}" width="${480 - (i % 2) * 120}" height="14" rx="7" fill="#d8d8d8"/>`).join('')}</g>`;
    g += stamp('NOT PROVEN', 560, 700, prog(t, F('s13', .2), F('s13', .3)), CORAL, -8, 60);
    if (d2 > 0) g += `<g transform="translate(1360 500) rotate(3) scale(${d2})"><rect x="-300" y="-300" width="600" height="600" rx="10" fill="#fff"/>
      ${text('AD WATCHDOG · 2026', 0, -230, { size: 36, font: 'JetBrains Mono', weight: 800, fill: '#556' })}<line x1="-250" y1="-190" x2="250" y2="-190" stroke="#ccc" stroke-width="3"/>
      ${text('“Find the', 0, -110, { size: 44, fill: INK, weight: 700 })}${text('smartest embryo”', 0, -50, { size: 44, fill: INK, weight: 700 })}
      <line x1="-220" y1="-80" x2="220" y2="-80" stroke="${CORAL}" stroke-width="12" opacity="${prog(t, F('s13', .6), F('s13', .66))}"/>
      ${text('STOP SAYING IT', 0, 80, { size: 52, fill: CORAL, op: prog(t, F('s13', .62), F('s13', .7)) })}</g>`;
    g += tag('APPEAL PLANNED', 1100, 930, prog(t, F('s13', .85), F('s13', .92)), SUN);
    s += `<g opacity="${to13}">${g}</g>`;
  }
  return s;
}

// ======================= IN DER KLINIK =======================
function tray(x, y, num, label, k) {
  return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="-4" rx="90" ry="16" fill="#c8ced4"/><ellipse cx="0" cy="-8" rx="80" ry="11" fill="#e6eaee"/>
    <g transform="translate(0 -70) scale(${k})"><rect x="-56" y="-60" width="112" height="120" rx="10" fill="${CREAM}"/>${embryo(0, -12, 28)}${text('#' + num, 0, 40, { size: 28, fill: INK })}</g></g>`;
}
function sceneClinic(t) {
  const LX = 640, MXX = 860, DX = 1400;
  let w = clinicRoom(t) + sofaBack(750, 560, CLINIC_SOFA[0]) + sofaSeat(750, 560, CLINIC_SOFA[1]);
  const special = t > S('s15') - .2, honest = t > S('s16') - .1, talkL = t > S('s16') && t < E('s16');
  w += sitter(LENA, LX, { look: honest ? [10, -2] : [10, -4], mouth: talkL ? 'talk' : honest ? 'flat' : 'o', brows: honest ? 'sad' : 'up', blink: blinkAt(t, 2),
    ...(honest ? { hR: [LX + 130, SEATY - 120] } : {}) }, t);
  w += sitter(MAX, MXX, { look: honest ? [-10, 0] : [12, -4], mouth: honest ? 'smile' : 'o', brows: honest ? 'neutral' : 'up', blink: blinkAt(t, 4) }, t);
  w += sofaFront(750, 560, CLINIC_SOFA[1]);
  // Arzt als Kellner: Oberarm hängt, Ellbogen unten an der Seite, Unterarm waagerecht nach außen, Tablett auf der Hand (Ninos Vorlage)
  const pause = honest ? 1 : 0;
  w += stander(DOC, DX, { look: honest ? [-12, 4] : [-10, -2], mouth: honest ? 'flat' : t > S('s15') && t < E('s15') ? 'talk' : 'grin', brows: honest ? 'sad' : 'up', blink: blinkAt(t, 5), collar: true, front: bowTie,
    hR: [DX + 150, 606 + (pause ? 0 : Math.sin(t * 2) * 3)], item: (x, y) => tray(x, y, 4, '', back(prog(t, S('s15') - .2, S('s15') + .3))),
    itemL: (x, y) => `<path d="M${x - 16} ${y - 40} L${x + 16} ${y - 40} L${x + 22} ${y + 50} L${x - 22} ${y + 50} Z" fill="#fff" stroke="#d8d8d8" stroke-width="3"/>` }, t);
  let s = `<g transform="${cam(1.05, 960, 560)}">${w}</g>`;
  s += tag('THE CLINIC', 60, 70, prog(t, S('s14') + .2, S('s14') + .6), MINT);
  const ck = back(prog(t, F('s15', .1), F('s15', .2))) * (1 - prog(t, S('s16') + .2, S('s16') + .5));
  if (ck > 0) s += `<g transform="translate(1480 170) scale(${ck * .85})"><rect x="-330" y="-110" width="660" height="220" rx="20" fill="#fff" stroke="${INK}" stroke-width="4"/>
    ${text("TODAY'S SPECIAL", 0, -60, { size: 32, font: 'JetBrains Mono', weight: 800, fill: CORAL, ls: 3 })}${text('EMBRYO #4', 0, -4, { size: 58, fill: INK })}
    ${text('tall, with a hint of math', 0, 58, { size: 34, weight: 700, fill: '#556' })}</g>`;
  s += bubble(560, 280, 'Honestly? We just want a healthy baby.', inOut(t, S('s16'), S('s16') + .3, E('s16') + .8, E('s16') + 1.1), { tail: 60, size: 40, maxW: 520 });
  return s;
}

// ======================= WER BEKOMMT ES? =======================
function sceneWho(t) {
  let s = bgGrad('wh', '#06121c', '#10283a') + grid(.035);
  const half = ease(prog(t, F('s17', .58), F('s17', .64)));
  s += headline(['WHO GETS IT?'], 960, 140, t, S('s17') + .05, F('s17', .58), { size: 84, hl: 0 });
  if (half < 1) {
    let g = '';
    // Waage: links Kind mit Punktzahl, rechts Kind mit Preisschild
    const tilt = ease(prog(t, F('s17', .2), F('s17', .4))) * 10;
    g += `<rect x="950" y="420" width="20" height="460" fill="#cfe"/><path d="M880 900 L1040 900 L1000 860 L920 860 Z" fill="#cfe"/>
      <g transform="rotate(${-tilt} 960 420)"><rect x="560" y="410" width="800" height="16" rx="8" fill="#cfe"/>
      <path d="M600 426 L540 600 M600 426 L700 600 M1320 426 L1220 600 M1320 426 L1420 600" stroke="#cfe" stroke-width="4"/>
      <path d="M520 600 L720 600 Q 620 660 520 600 Z" fill="#cfe"/><path d="M1200 600 L1440 600 Q 1320 660 1200 600 Z" fill="#cfe"/>
      ${person({ ...NOAH, shirt: MINT, x: 620, neck: 470, s: .45, legs: 'stand', foot: 596, t, mouth: 'grin', brows: 'up', blink: blinkAt(t, 2) })}
      <g transform="translate(690 450)"><rect x="-56" y="-24" width="112" height="48" rx="10" fill="${SUN}"/>${text('IQ ↑', 0, 2, { size: 28, fill: INK })}</g>
      ${person({ ...NOAH, shirt: '#9fb3c8', hairCol: '#1a1420', skin: '#8d5a3c', x: 1320, neck: 470, s: .45, legs: 'stand', foot: 596, t, mouth: 'flat', brows: 'sad', blink: blinkAt(t, 5) })}
      <g transform="translate(1250 450) rotate(-10)"><path d="M-60 -26 L40 -26 L60 0 L40 26 L-60 26 Z" fill="#f4efe6"/>${text('$$$', -10, 2, { size: 28, fill: CORAL })}</g></g>`;
    g += text('A SCORE', 600, 980, { size: 40, font: 'JetBrains Mono', weight: 800, fill: SUN, op: prog(t, F('s17', .2), F('s17', .3)) });
    g += text('A PRICE TAG', 1320, 980, { size: 40, font: 'JetBrains Mono', weight: 800, fill: CORAL, op: prog(t, F('s17', .35), F('s17', .45)) });
    s += `<g opacity="${1 - half}">${g}</g>`;
  }
  if (half > 0) {
    let g = '';
    [['GERMANY', 'NOT ALLOWED', CORAL, 'DE'], ['BRITAIN', 'NOT ALLOWED', CORAL, 'UK'], ['USA', 'ALLOWED', MINT, 'US']].forEach(([c, v, col, fl], i) => {
      const k = prog(t, F('s17', .64 + i * .1), F('s17', .7 + i * .1)), y = 330 + i * 210;
      if (k <= 0) return;
      g += `<g opacity="${k}" transform="translate(${(1 - easeOut(k)) * -60} 0)"><rect x="260" y="${y - 80}" width="1400" height="160" rx="26" fill="#10283a" stroke="${col}" stroke-opacity=".5" stroke-width="4"/>
        <circle cx="390" cy="${y}" r="50" fill="${col}"/>${text(fl, 390, y + 3, { size: 40, font: 'JetBrains Mono', weight: 800, fill: '#08121b' })}
        ${text(c, 500, y + 2, { size: 56, anchor: 'start', fill: '#fff' })}</g>${stamp(v, 1330, y, prog(t, F('s17', .68 + i * .1), F('s17', .74 + i * .1)), col, -3, 40)}`;
    });
    s += `<g opacity="${half}">${g}</g>`;
  }
  return s;
}

// ======================= URTEIL =======================
function sceneVerdict(t) {
  let s = bgGrad('vd', '#06121c', '#10283a') + grid(.035);
  s += stamp('VERDICT', 960, 120, prog(t, S('s18'), S('s18') + .4), MINT, 0, 70);
  const rows = [
    [.04, .2, 'Check for serious diseases', 'REAL MEDICINE', MINT],
    [.3, .5, 'Pick a smarter, taller child', 'SMALL EFFECT · NOT PROVEN', CORAL],
  ];
  rows.forEach(([a, b, what, verdict, col], i) => {
    const y = 340 + i * 240, k = prog(t, F('s18', a), F('s18', a) + .4);
    if (k <= 0) return;
    s += `<g opacity="${clamp(k * 2)}" transform="translate(${(1 - easeOut(k)) * -60} 0)"><rect x="140" y="${y - 80}" width="1640" height="160" rx="26" fill="#10283a" stroke="${col}" stroke-opacity=".5" stroke-width="4"/>
      <circle cx="230" cy="${y}" r="44" fill="${col}" opacity=".9"/>${text(String(i + 1), 230, y + 2, { size: 50, fill: '#06121c' })}
      ${text(what, 310, y + 2, { size: 46, anchor: 'start', fill: '#fff' })}</g>`;
    s += stamp(verdict, 1440, y, prog(t, F('s18', b), F('s18', b) + .3), col, -3, 28);
  });
  const nk = prog(t, F('s18', .62), F('s18', .7));
  if (nk > 0) s += `<g opacity="${nk}"><g transform="translate(380 820)">${embryo(0, 0, 60)}</g>${text('FOR SALE ≠ PROVEN', 1000, 820, { size: 56, fill: SUN, glow: SUN })}</g>`;
  s += tag('OUR OWN ESTIMATE', 60, 1010, prog(t, F('s18', .86), F('s18', .92)), SUN);
  return s;
}

// ======================= s19: DIE WAHL =======================
function sceneFridge(t) {
  const LX = 1180, MXX = 900;
  const pin = ease(prog(t, F('s19', .55), F('s19', .75)));
  let w = kitchen(t);
  w += crib(560, t);
  const pinning = t > F('s19', .5) && t < E('s19') + .3;
  w += stander(MAX, MXX, { look: [-10, 4], mouth: 'grin', brows: 'up', blink: blinkAt(t, 4), hL: [MXX - 130, 690] }, t);
  w += stander(LENA, LX, { look: pinning ? [12, -6] : [-10, 2], mouth: 'grin', brows: 'up', blink: blinkAt(t, 2), ...(pinning ? { hR: [lerp(LX + 90, 1300, pin), lerp(600, 430, pin)] } : {}) }, t);
  // Zettel: zuerst in Lenas Hand, dann am Kühlschrank (verkehrt herum, wie Lena ihn hält)
  const nx = lerp(LX + 100, 1470, pin), ny = lerp(560, 400, pin);
  w += rankNote(nx, ny, lerp(.35, .55, pin), { rot: lerp(-6, 4, pin) });
  let s = `<g transform="${cam(1.0, 960, 540)}">${w}</g>`;
  s += tag('THE TOP PICK', 60, 70, prog(t, F('s19', .2), F('s19', .3)), SUN);
  return s;
}

// ======================= AUFLÖSUNG: DER ZETTEL =======================
function scenePayoff(t) {
  if (t < S('s21') - .2) return bgGrad('pq', '#06121c', '#10283a') + grid(.04) + headline(['THE TINY', 'MISTAKE'], 960, 200, t, S('s20') - .3, E('s20') + 5, { size: 84 });
  // s21: Der Zettel dreht sich: die 9 ist eine 6
  if (t < S('s22') - .2) {
    let s = bgGrad('pf', '#f4e6cf', '#fbf1e0');
    s += `<rect x="560" y="0" width="800" height="${H}" rx="40" fill="#e8eef2"/>`;
    const flip = ease(prog(t, F('s21', .42), F('s21', .62)));
    s += rankNote(960, 520, 2.3, { flip, rot: 4 * (1 - flip) });
    const c1 = inOut(t, F('s21', .05), F('s21', .15), F('s21', .4), F('s21', .45));
    if (c1 > 0) s += `<g opacity="${c1}"><rect x="560" y="930" width="800" height="84" rx="14" fill="#08121b" opacity=".85"/>${text('UPSIDE DOWN', 960, 973, { size: 46, font: 'JetBrains Mono', weight: 800, fill: SUN })}</g>`;
    const c2 = prog(t, F('s21', .7), F('s21', .8));
    if (c2 > 0) s += `<g opacity="${c2}"><rect x="460" y="930" width="1000" height="84" rx="14" fill="#08121b" opacity=".85"/>${text('NOT A 9. A 6.', 960, 973, { size: 46, font: 'JetBrains Mono', weight: 800, fill: '#fff' })}</g>`;
    return s;
  }
  // s22: Noah mit 16
  const NX = 960, LX = 780, MXX = 1140;
  let w = street(t);
  w += stander(LENA, LX, { look: [10, -4], mouth: 'grin', brows: 'up', blink: blinkAt(t, 2), tilt: 3 }, t);
  w += stander(MAX, MXX, { look: [-10, -4], mouth: 'grin', brows: 'up', blink: blinkAt(t, 4), tilt: -3 }, t);
  w += person({ ...NOAH, x: NX, neck: 520, s: .95, legs: 'stand', foot: 1000, t, look: [0, -4], mouth: 'grin', brows: 'up', blink: blinkAt(t, 3) });
  let s = w;
  s += tag('16 YEARS LATER', 60, 70, prog(t, S('s22'), S('s22') + .4), MINT);
  [['HEIGHT', 'AVERAGE', '#9fb3c8', .18], ['GRADES', 'AVERAGE', '#9fb3c8', .34], ['HAPPIEST KID', 'ON THE STREET', SUN, .55]].forEach(([a, b, col, f], i) => {
    const k = back(prog(t, F('s22', f), F('s22', f) + .4));
    if (k > 0) s += `<g transform="translate(${1580} ${300 + i * 150}) scale(${k})"><rect x="-260" y="-56" width="520" height="112" rx="18" fill="#08121b" opacity=".85"/>
      ${text(a, 0, -20, { size: 26, font: 'JetBrains Mono', weight: 800, fill: '#cfe' })}${text(b, 0, 22, { size: 38, fill: col })}</g>`;
  });
  return s;
}

// ======================= SCHLUSS =======================
function phoneChat(x, y, s, t, k) {
  const typing = ((t * 3) % 3);
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-190" y="-330" width="380" height="660" rx="44" fill="#1b2430" stroke="#dfe6ee" stroke-width="10"/>
    <rect x="-166" y="-300" width="332" height="80" rx="16" fill="#22384f"/><circle cx="-116" cy="-260" r="28" fill="#dcdce4"/><circle cx="-116" cy="-252" r="20" fill="#f0c8a6"/>
    ${text('MOM ♥', 10, -258, { size: 34, fill: '#fff' })}
    <g opacity="${k}"><rect x="-150" y="-180" width="260" height="76" rx="30" fill="#2e4a66"/>${text('Hi, sweetheart.', -20, -141, { size: 28, weight: 700, fill: '#fff' })}</g>
    <rect x="-150" y="-80" width="140" height="60" rx="30" fill="#2e4a66"/>${[0, 1, 2].map(i => `<circle cx="${-115 + i * 35}" cy="-50" r="10" fill="#fff" opacity="${Math.floor(typing) === i ? 1 : .35}"/>`).join('')}</g>`;
}
function sceneOutro(t) {
  let s = bgGrad('ot', '#06121c', '#10283a') + grid(.035);
  const toNext = ease(prog(t, S('s24') - .3, S('s24') + .4));
  const pk = back(prog(t, S('s23') - 1, S('s23') - .4)) * (1 - toNext);
  if (pk > 0) {
    s += `<g transform="translate(700 560) rotate(-3) scale(${pk})"><rect x="-330" y="-430" width="660" height="860" rx="10" fill="#f4efe6"/>
      ${text('PATENT FUTURE', 0, -370, { size: 46, fill: INK, ls: 4 })}${text('FILE 006 · THE BABY MENU', 0, -320, { size: 28, font: 'JetBrains Mono', weight: 800, fill: '#555' })}
      <line x1="-280" y1="-290" x2="280" y2="-290" stroke="#999" stroke-width="3"/>
      ${Array.from({ length: 6 }, (_, i) => embryo(-200 + (i % 3) * 200, -150 + Math.floor(i / 3) * 190, 64)).join('')}
      ${Array.from({ length: 4 }, (_, i) => `<rect x="-280" y="${280 + i * 34}" width="${560 - (i % 2) * 140}" height="12" rx="6" fill="#c9c2b6"/>`).join('')}</g>`;
    s += `<g opacity="${1 - toNext}">${stamp('PENDING', 700, 880, prog(t, F('s23', .15), F('s23', .23)), CORAL, -12, 80)}</g>`;
  }
  s += `<g opacity="${1 - toNext}">${headline(['WOULD YOU PICK', 'YOUR BABY?'], 1420, 400, t, F('s23', .3), E('s23') + 5, { size: 64 })}</g>`;
  const ck = back(prog(t, F('s23', .72), F('s23', .8))) * (1 - toNext);
  if (ck > 0) s += `<g transform="translate(1420 700) scale(${ck})"><rect x="-260" y="-60" width="520" height="120" rx="60" fill="#fff"/><path d="M-190 50 L-210 100 L-150 56 Z" fill="#fff"/>${text('Tell us in the comments', 0, 2, { size: 38, fill: INK })}</g>`;
  if (toNext > 0) {
    const k2 = back(prog(t, S('s24'), S('s24') + .6));
    s += `<g transform="translate(600 540)"><circle r="320" fill="${SUN}" opacity=".08" filter="url(#glow)"/></g>${phoneChat(600, 540, .95 * k2, t, prog(t, F('s24', .3), F('s24', .4)))}`;
    s += headline(['NEXT TIME:', 'WOULD YOU TALK', 'TO MOM AGAIN?'], 1380, 300, t, S('s24') + .1, E('s24') + 5, { size: 64, hl: 2 });
    const sb = back(prog(t, F('s24', .62), F('s24', .72)));
    const click = pulse(t, F('s24', .85), .4);
    if (sb > 0) s += `<g transform="translate(1380 740) scale(${sb * (1 - click * .08)})"><rect x="-250" y="-60" width="500" height="120" rx="60" fill="${click > 0 || t > F('s24', .9) ? '#555' : CORAL}"/>${text(t > F('s24', .9) ? 'SUBSCRIBED ✓' : 'SUBSCRIBE', 0, 3, { size: 48, fill: '#fff' })}</g>
      <g transform="translate(${lerp(1700, 1440, ease(prog(t, F('s24', .7), F('s24', .84))))} ${lerp(970, 780, ease(prog(t, F('s24', .7), F('s24', .84))))})"><path d="M0 0 L0 60 L16 46 L28 72 L40 66 L28 42 L48 42 Z" fill="#fff" stroke="${INK}" stroke-width="4"/></g>`;
  }
  return s;
}

// ======================= ABLAUF =======================
const SCENES = [
  ['s01', 's03', sceneIntro], ['s04', 's04', sceneHook], ['s05', 's05', sceneTitle], ['s06', 's07', sceneHow],
  ['s08', 's09', sceneAds], ['s10', 's13', sceneCatch], ['s14', 's16', sceneClinic], ['s17', 's17', sceneWho],
  ['s18', 's18', sceneVerdict], ['s19', 's19', sceneFridge], ['s20', 's22', scenePayoff], ['s23', 's24', sceneOutro],
];
let CUTS = [];
function buildCuts() {
  const endOf = i => { const [, b, fn] = SCENES[i]; return i === SCENES.length - 1 ? TL.duration : fn === scenePayoff ? S(SCENES[i + 1][0]) - .5 : (E(b) + S(SCENES[i + 1][0])) / 2; };
  CUTS = SCENES.map(([a, b, fn], i) => ({ start: i === 0 ? 0 : endOf(i - 1), end: endOf(i), fn }));
}

// Zettel (roter Faden) – Bildschirmkoordinaten. Taucht in s04 auf, parkt oben rechts, kommt in s20 zurück.
function noteCard(t) {
  const born = F('s04', .62), park = F('s04', .95), hide0 = S('s19') - .6, hide1 = E('s19') + .6, back0 = S('s20'), gone = S('s21') - .2;
  if (t < born || t > gone || (t > hide0 && t < hide1)) return '';
  let x, y, sc;
  if (t < park) { const k = ease(prog(t, F('s04', .8), park)); x = lerp(960, 1800, k); y = lerp(560, 130, k); sc = lerp(1.2, .3, k) * back(prog(t, born, born + .4)); }
  else if (t < back0) { x = 1800; y = 130; sc = .3 * (1 + .05 * pulse((t - park) % 9, 0, .6)); }
  else { const k = ease(prog(t, back0, back0 + 1)); x = lerp(1800, 960, k); y = lerp(130, 560, k); sc = lerp(.3, 1.3, k); }
  const fade = 1 - prog(t, gone - .4, gone);
  const glow = t > back0 ? .6 + .4 * Math.sin(t * 4) : 0;
  return `<g opacity="${fade}"><circle cx="${x}" cy="${y}" r="${200 * sc}" fill="${SUN}" opacity="${glow * .2}" filter="url(#glow)"/>${rankNote(x, y, sc, { rot: 4 })}</g>`;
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
  L.push([F('s01', .7), 'pop']);
  L.push([F('s02', .12), 'whoosh']);
  for (let i = 0; i < 10; i++) L.push([F('s02', .12) + i * .06, 'tick']);
  L.push([F('s02', .3), 'blip'], [F('s02', .48), 'blip'], [F('s02', .72), 'chime_low']);
  L.push([S('s03'), 'pop']);
  L.push([S('s04') + .1, 'boom'], [F('s04', .2), 'stamp'], [F('s04', .62), 'pop'], [F('s04', .95), 'swish']);
  L.push([S('s05') + .1, 'boom'], [F('s05', .62), 'glitch']);
  L.push([F('s06', .15), 'pop'], [F('s06', .5), 'glug'], [F('s06', .78), 'scan']);
  L.push([F('s07', .2), 'tick2'], [F('s07', .32), 'tick2'], [F('s07', .62), 'stamp']);
  L.push([S('s08'), 'whoosh'], [F('s08', .3), 'pop']);
  for (let i = 0; i < 3; i++) L.push([F('s08', .72 + i * .08), 'pop']);
  for (let i = 0; i < 5; i++) L.push([F('s09', .1 + i * .06), 'tick2']);
  L.push([F('s09', .6), 'count']);
  L.push([F('s11', .3), 'swish'], [F('s11', .5), 'blip'], [F('s11', .78), 'pop']);
  for (let i = 0; i < 5; i++) L.push([F('s12', .3 + i * .1), 'pop']);
  L.push([S('s13') + .1, 'pop'], [F('s13', .2), 'stamp'], [F('s13', .4), 'pop'], [F('s13', .6), 'scratch'], [F('s13', .85), 'pop']);
  L.push([F('s15', .1), 'jingle'], [S('s16') + .2, 'chime_low']);
  L.push([F('s17', .2), 'tick'], [F('s17', .58), 'whoosh']);
  for (let i = 0; i < 3; i++) L.push([F('s17', .68 + i * .1), 'stamp']);
  L.push([S('s18'), 'stamp'], [F('s18', .2), 'stamp'], [F('s18', .5), 'stamp'], [F('s18', .62), 'chime_low']);
  L.push([F('s19', .75), 'click']);
  L.push([S('s20'), 'swish'], [F('s20', .6), 'chime_low']);
  L.push([F('s21', .05), 'pop'], [F('s21', .42), 'swish'], [F('s21', .7), 'boom']);
  L.push([F('s22', .18), 'pop'], [F('s22', .34), 'pop'], [F('s22', .55), 'jingle'], [E('s22') + .5, 'chime_low']);
  L.push([F('s23', .15), 'stamp'], [F('s24', .3), 'blip'], [F('s24', .85), 'click']);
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
  ${noteCard(t)}
  <rect width="${W}" height="${H}" fill="url(#vig)"/>
  <rect width="${W}" height="${H}" fill="#000" opacity="${Math.max(dip * .85, fadeIn, fadeOut)}"/>`;
}

function init(tl) { setTimeline(tl); buildCuts(); window.SFX = sfxList(); window.DURATION = TL.duration; }
