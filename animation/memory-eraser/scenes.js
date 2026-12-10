/* Szenen für "Patent Future – File 004: The Memory Eraser". Jede Szene: fn(t) → SVG-String (1920x1080). */

const cam = (sc, fx, fy) => `translate(960 540) scale(${sc}) translate(${-fx} ${-fy})`;
const FLOOR = 990, SEATY = 780;
const NOTE = '#ffe066', NOTED = '#e8c440', PEN = '#2a3a8a';

// ======================= FIGUREN =======================
const THEO = { hair: 'ben', hairCol: '#5a3a22', skin: '#f0c4a0', shirt: '#5a6ad0', pants: '#2b2b4a' };
const SUIT = { shirt: '#34405a', collar: true, tie: SUN, pants: '#262c40' };
const OFFICE = { shirt: '#2f9e8f', collar: true, pants: '#2b2b4a' };
function theo(o, t) { return person({ ...THEO, t, blink: o.blink ?? blinkAt(t, 2), ...o }); }
function theoStand(x, o, t) { return theo({ x, neck: 500, legs: 'stand', foot: 1000, ...o }, t); }
function theoSit(x, o, t) { const n = SEATY - 190; return theo({ x, neck: n, legs: 'sit', lap: true, foot: FLOOR - 10, hL: [x - 46, n + 208], hR: [x + 46, n + 208], ...o }, t); }
// Mikrofon in der rechten Hand, Kopf nahe am Mund
const mic = (x, y) => `<g transform="translate(${x} ${y}) rotate(-28)"><rect x="-7" y="-10" width="14" height="70" rx="6" fill="#222"/><circle cx="0" cy="-22" r="17" fill="#8a96a6"/><circle cx="0" cy="-22" r="17" fill="none" stroke="#5a6470" stroke-width="3"/></g>`;
const phone = (x, y) => `<g transform="translate(${x} ${y - 30})"><rect x="-22" y="-38" width="44" height="76" rx="8" fill="#1a1f2e"/><rect x="-17" y="-31" width="34" height="58" rx="4" fill="${MINT}" opacity=".8"/><path d="M-6 -12 L10 -2 L-6 8 Z" fill="#fff"/></g>`;
const mug = (x, y) => `<g transform="translate(${x} ${y - 20})"><rect x="-20" y="-26" width="40" height="50" rx="8" fill="#fff"/><path d="M20 -14 q 18 0 18 14 q 0 14 -18 14" stroke="#fff" stroke-width="7" fill="none"/></g>`;
// Kleid für die Braut (über den Beinen)
const dress = (x, n, s) => `<path d="M${x - 56 * s} ${n + 150 * s} L${x - 130 * s} ${FLOOR - 4} L${x + 130 * s} ${FLOOR - 4} L${x + 56 * s} ${n + 150 * s} Z" fill="#fbf7f0"/><path d="M${x + 20 * s} ${n + 150 * s} L${x + 50 * s} ${FLOOR - 4} L${x + 130 * s} ${FLOOR - 4} L${x + 56 * s} ${n + 150 * s} Z" fill="#e6dfd2"/>`;
const veil = (x, hy, s) => `<path d="M${x - 40 * s} ${hy - 56 * s} C ${x - 120 * s} ${hy}, ${x - 110 * s} ${hy + 140 * s}, ${x - 80 * s} ${hy + 200 * s} L${x - 50 * s} ${hy + 20 * s} Z" fill="#fff" opacity=".55"/><circle cx="${x - 30 * s}" cy="${hy - 56 * s}" r="${12 * s}" fill="${CORAL}"/><circle cx="${x - 12 * s}" cy="${hy - 62 * s}" r="${9 * s}" fill="${SUN}"/>`;
const GUESTS = [
  { x: 300, hair: 'mom', hairCol: '#7a4a2a', skin: '#f2cfae', shirt: '#c95a7a', pants: '#3a2a40' },
  { x: 500, hair: 'short', hairCol: '#1a1420', skin: '#8d5a3c', shirt: '#3a6a9a', collar: true, pants: '#22283a' },
  { x: 1420, hair: 'pony', hairCol: '#c98a3a', skin: '#f6d6b8', shirt: '#7b6cff', pants: '#2b2b4a' },
  { x: 1620, hair: 'old', hairCol: '#b8b8c0', skin: '#e3b48e', shirt: '#4a7a4a', collar: true, pants: '#2b2b3a', age: .5 },
];
function guests(t, o = {}) {
  return GUESTS.map((g, i) => {
    const n = 590, ears = o.ears ? clamp(o.ears * 2 - i * .25) : 0;
    const hy = n - 66 * .8;
    const ex = { hL: [g.x - 50, hy + 10], hR: [g.x + 50, hy + 10] };
    return person({ ...g, neck: n, s: .8, legs: 'stand', foot: 1000, t, look: [g.x < 960 ? 8 : -8, 0], mouth: o.mouth || 'smile', brows: o.brows || 'neutral', blink: blinkAt(t, i + 1),
      ...(ears > .5 ? ex : {}) });
  }).join('');
}
// schiefe Musiknote
const noteSym = (x, y, s, col, rot = 0, op = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" opacity="${op}"><ellipse cx="0" cy="0" rx="16" ry="12" fill="${col}" transform="rotate(-20)"/><rect x="12" y="-62" width="6" height="62" fill="${col}"/><path d="M18 -62 q 24 10 20 34" stroke="${col}" stroke-width="6" fill="none"/></g>`;

// ======================= HOCHZEITSSAAL =======================
function weddingHall(t) {
  let s = bgGrad('wh', '#2a1830', '#4a2a3a');
  for (let i = -2; i < 16; i++) s += `<rect x="${i * 140}" y="0" width="3" height="${FLOOR}" fill="#fff" opacity=".03"/>`;
  // Lichterketten
  for (let r = 0; r < 2; r++) for (let i = 0; i <= 24; i++) { const x = i * 80, y = 90 + r * 90 + Math.sin(i / 24 * Math.PI) * 60; s += `<circle cx="${x}" cy="${y}" r="7" fill="${SUN}" opacity="${.55 + .35 * Math.sin(t * 3 + i + r)}"/>`; }
  // Blumenbogen
  s += `<path d="M640 ${FLOOR} L640 400 C 640 200, 1280 200, 1280 400 L1280 ${FLOOR}" stroke="#7a5a6a" stroke-width="26" fill="none"/>`;
  for (let i = 0; i < 18; i++) { const a = Math.PI * (i / 17), x = 960 - Math.cos(a) * 320, y = 400 - Math.sin(a) * 150; s += `<circle cx="${x}" cy="${y}" r="24" fill="${[CORAL, '#fbf7f0', '#f3a7c0'][i % 3]}"/>`; }
  // Schlagzeug der Band (hinten)
  s += `<g transform="translate(1180 700)" opacity=".85"><ellipse cx="0" cy="40" rx="80" ry="70" fill="#c9965a"/><ellipse cx="0" cy="40" rx="56" ry="50" fill="#f4efe6"/>
    <ellipse cx="-120" cy="-30" rx="56" ry="12" fill="${SUN}"/><rect x="-123" y="-30" width="6" height="140" fill="#888"/><ellipse cx="120" cy="0" rx="44" ry="24" fill="#a06a3a"/><rect x="117" y="10" width="6" height="100" fill="#888"/></g>`;
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#2a1626"/><rect x="-400" y="${FLOOR - 10}" width="${W + 800}" height="12" fill="#1c0e18"/>`;
  return s;
}

// ---- s01–s02: die Hochzeit vor zehn Jahren ----
function sceneWedding(t) {
  const TX = 960, n = 500;
  const bad = prog(t, S('s02'), S('s02') + .3), stop = prog(t, F('s02', .55), F('s02', .65));
  let w = weddingHall(t);
  w += guests(t, { brows: bad > 0 ? 'worried' : 'neutral', mouth: bad > 0 ? 'o' : 'smile', ears: prog(t, F('s02', .15), F('s02', .4)) });
  const sing = t < F('s02', .6);
  w += theoStand(TX, { ...SUIT, look: [0, -4], mouth: sing ? (Math.sin(t * 9) > 0 ? 'open' : 'o') : 'flat', brows: sing ? 'up' : 'worried', blink: sing ? .35 : blinkAt(t, 2),
    hR: [TX + 40, n + 20], item: (x, y) => mic(x - 6, y - 10) }, t);
  // schiefe Noten fliegen aus dem Mikrofon, fallen bei s02 herunter
  for (let i = 0; i < 9; i++) {
    const ph = ((t * .45 + i / 9) % 1);
    const x = TX + 60 + ph * 520 * (i % 2 ? 1 : -1.4), y = 380 - ph * 260 + Math.sin(t * 5 + i) * 20;
    const fall = ease(prog(t, F('s02', .55) + i * .04, F('s02', .75) + i * .04));
    const yy = lerp(y, FLOOR - 20, fall), rot = Math.sin(t * 4 + i) * 30 + fall * 90;
    if (t > S('s01') + .5) w += noteSym(x, yy, 1.1, i % 3 ? CORAL : SUN, rot, clamp(Math.sin(ph * Math.PI) * 3) * (sing ? 1 : 1 - fall * .3));
  }
  const z = lerp(1.0, 1.12, ease(prog(t, S('s02'), E('s02'))));
  let s = `<g transform="${cam(z, 960, 560)}">${w}</g>`;
  s += tag('10 YEARS AGO', 60, 70, prog(t, S('s01') + .4, S('s01') + .8), SUN);
  s += stamp('BADLY', 1600, 300, inOut(t, S('s02') + .1, S('s02') + .4, F('s02', .5), F('s02', .55)), CORAL, -8, 70);
  s += stamp('THE BAND STOPPED', 1600, 300, stop, CORAL, -4, 40);
  return s;
}

// ======================= THEOS WOHNUNG (Nacht) =======================
function fridge(x, noteOn = 1) {
  return `<rect x="${x - 110}" y="380" width="220" height="${FLOOR - 380}" rx="18" fill="#dfe6ee"/><rect x="${x - 110}" y="600" width="220" height="8" fill="#b8c2ce"/>
    <rect x="${x + 70}" y="440" width="12" height="110" rx="6" fill="#9aa6b2"/><rect x="${x + 70}" y="640" width="12" height="160" rx="6" fill="#9aa6b2"/>
    <circle cx="${x - 60}" cy="430" r="9" fill="${CORAL}"/><circle cx="${x + 20}" cy="680" r="9" fill="#4c6ef5"/>
    ${noteOn ? `<g transform="translate(${x - 20} 500) rotate(-6)"><rect x="-40" y="-40" width="80" height="80" fill="${NOTE}"/><rect x="-40" y="-40" width="80" height="14" fill="${NOTED}"/>
      ${[0, 1, 2].map(i => `<path d="M-28 ${-10 + i * 16} q 14 -6 28 0 t 28 0" stroke="${PEN}" stroke-width="3" fill="none"/>`).join('')}</g>` : ''}`;
}
function flat(t, o = {}) {
  let s = `<linearGradient id="fw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101a2e"/><stop offset=".7" stop-color="#1e2c48"/><stop offset="1" stop-color="#26365a"/></linearGradient>
    <rect x="-400" y="-400" width="${W + 800}" height="${FLOOR + 400}" fill="url(#fw)"/>`;
  for (let i = -4; i < 24; i++) s += `<rect x="${i * 140}" y="-400" width="3" height="${FLOOR + 400}" fill="#fff" opacity=".03"/>`;
  // Fenster mit Mond
  s += `<rect x="140" y="130" width="380" height="400" rx="14" fill="#0a1020"/><rect x="156" y="146" width="348" height="368" rx="6" fill="#0c1630"/>`;
  const R = rng(4);
  for (let i = 0; i < 16; i++) s += `<circle cx="${170 + R() * 320}" cy="${160 + R() * 260}" r="${1.5 + R() * 2.2}" fill="#fff" opacity="${.4 + .5 * Math.sin(t * 2 + i) ** 2}"/>`;
  s += `<circle cx="420" cy="230" r="46" fill="#f6efd6"/><circle cx="440" cy="216" r="42" fill="#0c1630"/><rect x="324" y="146" width="10" height="368" fill="#0a1020"/>`;
  // Bild an der Wand: Hochzeitsfoto? nein – ein Poster mit Noten wäre zu viel; schlichtes Bild
  s += `<rect x="640" y="200" width="200" height="150" rx="8" fill="#3a4a6a"/><path d="M660 330 L720 260 L770 310 L800 280 L820 330 Z" fill="#5a7aa0"/>`;
  s += fridge(1560, o.note ?? 1);
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="600" fill="#1a2238"/><rect x="-400" y="${FLOOR - 12}" width="${W + 800}" height="14" fill="#121a2c"/>`;
  return s;
}
function bed(x, w = 560) {
  const top = SEATY + 10;
  return `<rect x="${x - w / 2 - 20}" y="${SEATY - 250}" width="60" height="${FLOOR - SEATY + 250}" rx="20" fill="#5a3a2a"/>
    <rect x="${x - w / 2 + 30}" y="${SEATY - 70}" width="150" height="70" rx="30" fill="#f4efe6"/>
    <rect x="${x - w / 2}" y="${top}" width="${w}" height="40" rx="16" fill="#e6e1d6"/><rect x="${x - w / 2 + 140}" y="${top - 6}" width="${w - 150}" height="48" rx="18" fill="#6a8ad0"/>
    <rect x="${x - w / 2}" y="${top + 36}" width="${w}" height="60" rx="12" fill="#5a3a2a"/>
    <rect x="${x + w / 2 - 40}" y="${top + 90}" width="24" height="${FLOOR - top - 94}" fill="#3a2418"/>`;
}
// Nachttisch mit dem Lösch-Gerät
function eraserBox(x, y, press = 0, glow = 1) {
  return `<rect x="${x - 70}" y="${y}" width="140" height="${FLOOR - y}" rx="8" fill="#4a3424"/>
    <g transform="translate(${x} ${y})"><rect x="-64" y="-56" width="128" height="56" rx="12" fill="#1c2b3c" stroke="${MINT}" stroke-width="3"/>
    ${text('ERASE', 0, -12, { size: 16, font: 'JetBrains Mono', weight: 800, fill: MINT })}
    <ellipse cx="0" cy="${-56 + press * 8}" rx="36" ry="14" fill="#a8402a"/><path d="M-36 ${-56 + press * 8} a 36 24 0 0 1 72 0 Z" fill="${CORAL}"/>
    <circle cx="0" cy="-66" r="50" fill="${CORAL}" opacity="${.12 * glow}" filter="url(#soft)"/></g>`;
}
// Gedankenblase mit der Mini-Hochzeit (zerfällt bei broken > 0)
function memoryBubble(x, y, k, t, broken = 0) {
  if (k <= 0) return '';
  let g = '';
  if (broken <= 0) {
    g += `<ellipse cx="0" cy="0" rx="230" ry="150" fill="#f4efe6"/><circle cx="-190" cy="150" r="26" fill="#f4efe6"/><circle cx="-230" cy="200" r="14" fill="#f4efe6"/>
      <ellipse cx="0" cy="10" rx="200" ry="122" fill="#4a2a3a"/>`;
    for (let i = 0; i < 9; i++) g += `<circle cx="${-160 + i * 40}" cy="${-70 + Math.sin(i / 8 * Math.PI) * 20}" r="5" fill="${SUN}"/>`;
    g += `<circle cx="0" cy="-10" r="26" fill="#f0c4a0"/><path d="M-28 -12 C -34 -48, 34 -48, 28 -12 C 18 -26, -18 -26, -28 -12 Z" fill="#5a3a22"/><rect x="-34" y="16" width="68" height="80" rx="20" fill="#34405a"/><ellipse cx="0" cy="8" rx="9" ry="7" fill="#7a2e2e"/>`;
    g += `<circle cx="34" cy="10" r="10" fill="#8a96a6"/>`;
    for (let i = 0; i < 3; i++) g += noteSym(80 + i * 40, -30 + Math.sin(t * 5 + i) * 14, .7, CORAL, Math.sin(t * 4 + i) * 30);
  } else {
    const R = rng(21);
    for (let i = 0; i < 60; i++) { const px = (R() - .5) * 420, py = (R() - .5) * 260, dx = (R() - .3) * 700, dy = -R() * 500;
      g += `<rect x="${px + dx * broken}" y="${py + dy * broken}" width="22" height="22" fill="${['#4a2a3a', '#f4efe6', SUN, CORAL][i % 4]}" opacity="${1 - broken}"/>`; }
  }
  return `<g transform="translate(${x} ${y}) scale(${back(k)})" opacity="${clamp(k * 2)}">${g}</g>`;
}
// ---- s03–s04: jede Nacht… heute wird gelöscht ----
function sceneBed(t) {
  const TX = 880, BX = 1050, BY = SEATY - 100, n = SEATY - 190;
  const press = inOut(t, F('s04', .55), F('s04', .7), E('s04') + .3, E('s04') + .6);
  const reachK = ease(prog(t, F('s03', .75), F('s04', .5)));
  let w = flat(t) + bed(740, 500) + eraserBox(BX, BY, press, prog(t, F('s03', .55), F('s03', .7)));
  const boxK = prog(t, F('s03', .55), F('s03', .65));
  w += theoSit(TX, { look: reachK > .3 ? [12, 6] : [8, -10], mouth: t > S('s04') && t < E('s04') ? 'talk' : reachK > .3 ? 'flat' : 'sad', brows: reachK > .3 ? 'worried' : 'sad',
    hR: [lerp(TX + 46, BX - 10, reachK), lerp(n + 208, BY - 62 + press * 8, reachK)] }, t);
  const broken = prog(t, F('s04', .7), E('s04') + 1.2);
  w += memoryBubble(TX + 300, 300, prog(t, S('s03') + .2, S('s03') + .7), t, broken);
  w += counter('EVERY NIGHT', 380, 640, 'FOR 10 YEARS', inOut(t, F('s03', .15), F('s03', .25), F('s03', .5), F('s03', .58)), { size: 56, color: SUN });
  w += `<g opacity="${boxK * (1 - broken)}">${text('MEMORY ERASER', 1270, BY - 60, { size: 30, font: 'JetBrains Mono', weight: 800, fill: MINT, glow: MINT })}</g>`;
  w += `<g opacity="${prog(t, F('s04', .75), F('s04', .85))}">${text('MEMORY DELETED', TX + 300, 300, { size: 54, font: 'JetBrains Mono', weight: 800, fill: MINT, glow: MINT })}</g>`;
  const z = ease(prog(t, F('s03', .7), F('s04', .3)));
  return `<g transform="${cam(lerp(1.0, 1.2, z), lerp(960, 900, z), lerp(540, 600, z))}">${w}</g>` + tag('TONIGHT', 60, 70, prog(t, F('s03', .55), F('s03', .65)), SUN);
}

// ---- s05: Versprechen + der Zettel ----
function sceneHook(t) {
  let s = bgGrad('hk', '#06121c', '#10283a') + grid(.05);
  s += headline(['COULD A MEMORY ERASER', 'EVER BE REAL?'], 960, 300, t, S('s05') + .1, F('s05', .38), { size: 96 });
  const fk = prog(t, F('s05', .38), F('s05', .45));
  if (fk > 0) {
    s += `<g opacity="${fk}">${fridge(1240, 0)}`;
    s += theoStand(760, { ...OFFICE, look: [12, -4], mouth: 'o', brows: 'up', hL: [760 - 54, 500 - 92] }, t);
    s += `${text('?', 900, 330, { size: 90, fill: SUN, glow: SUN })}</g>`;
    s += `<g opacity="${prog(t, F('s05', .6), F('s05', .66))}">${text('HIS OWN HANDWRITING', 1240, 340, { size: 36, font: 'JetBrains Mono', weight: 800, fill: NOTE })}</g>`;
  }
  return s;
}

// ======================= TITEL =======================
function sceneTitle(t) {
  const a = S('s06');
  let s = bgGrad('tbg', '#06121c', '#0e2a3a') + grid(.06);
  const scan = ((t - a) * 500) % (H + 200) - 100;
  s += `<rect x="0" y="${scan}" width="${W}" height="6" fill="${MINT}" opacity=".25" filter="url(#soft)"/>`;
  s += `<g opacity="${.25 * prog(t, a, a + 1)}">${brainShape(1620, 800, 1.3, '#f2a6b8', '#c97a8e')}</g>`;
  const k1 = back(prog(t, a + .1, a + .5));
  s += `<g transform="translate(960 300) scale(${k1})" opacity="${clamp(k1)}"><rect x="-340" y="-56" width="680" height="112" rx="18" fill="none" stroke="${MINT}" stroke-width="6"/>${text('PATENT FUTURE', 0, 4, { size: 70, fill: MINT, ls: 6, glow: MINT })}</g>`;
  const k2 = prog(t, F('s06', .36), F('s06', .46));
  if (k2 > 0) { const str = 'FILE 004'.slice(0, Math.ceil(k2 * 8)); s += text(str, 960, 450, { size: 56, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee', ls: 10 }); }
  const k3 = prog(t, F('s06', .6), F('s06', .68));
  if (k3 > 0) {
    const g = 1 - prog(t, F('s06', .68), F('s06', .9));
    const jx = noise(t, 80, 1) * 14 * g, jy = noise(t, 70, 2) * 6 * g, T = 'THE MEMORY ERASER', sz = 130;
    s += `<g transform="translate(960 640) scale(${lerp(1.3, 1, easeOut(k3))})" opacity="${k3}">
      ${text(T, jx, jy, { size: sz, fill: CORAL, op: .7 * g })}${text(T, -jx, -jy, { size: sz, fill: MINT, op: .7 * g })}
      ${text(T, 0, 0, { size: sz, fill: '#ffffff', glow: MINT })}</g>`;
  }
  return s;
}

// ======================= SCHON REAL: MÄUSE =======================
// Maus (Seitenansicht, schaut nach links). fear: zittert; frozen: steif, eisblau
function mouse(x, y, s, o = {}) {
  const { t = 0, fear = 0, frozen = 0 } = o;
  const sh = fear * Math.sin(t * 40) * 4;
  const body = mix('#bfc6cf', '#9fd8ff', frozen);
  return `<g transform="translate(${x + sh} ${y}) scale(${s})">
    <path d="M70 10 C 130 10, 150 -40, 190 -20" stroke="${body}" stroke-width="8" fill="none" stroke-linecap="round"/>
    <ellipse cx="0" cy="0" rx="80" ry="50" fill="${body}"/><circle cx="-70" cy="-26" r="36" fill="${body}"/><circle cx="-62" cy="-62" r="22" fill="${body}"/><circle cx="-62" cy="-62" r="13" fill="#f3a7a0"/>
    <circle cx="-104" cy="-20" r="7" fill="#e07a7a"/><circle cx="-80" cy="-34" r="${fear > .5 ? 8 : 6}" fill="${INK}"/><circle cx="-78" cy="-36" r="2" fill="#fff"/>
    <ellipse cx="-30" cy="46" rx="14" ry="7" fill="#f3a7a0"/><ellipse cx="40" cy="46" rx="14" ry="7" fill="#f3a7a0"/>
    ${frozen > 0 ? `<rect x="-120" y="-100" width="250" height="160" rx="20" fill="#9fd8ff" opacity="${frozen * .25}"/>` : ''}</g>`;
}
function speaker(x, y, k, t) {
  let s = `<g transform="translate(${x} ${y})"><rect x="-50" y="-70" width="100" height="140" rx="12" fill="#2b3654"/><circle cx="0" cy="-20" r="30" fill="#0d1b2a"/><circle cx="0" cy="40" r="16" fill="#0d1b2a"/></g>`;
  for (let i = 0; i < 3; i++) { const ph = (t * 1.2 + i / 3) % 1; s += `<path d="M${x - 70 - ph * 120} ${y - 60} q -40 60 0 120" stroke="${SUN}" stroke-width="6" fill="none" opacity="${k * (1 - ph)}"/>`; }
  return s;
}
function sceneMice(t) {
  let s = bgGrad('mc', '#14233a', '#22364f') + grid(.03);
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#1a2535"/>`;
  // s07: Ansage
  if (t < S('s08') - .1) {
    s += headline(['SCIENTISTS HAVE', 'ALREADY DONE IT'], 960, 380, t, S('s07') + .1, E('s07') + .2, { size: 100 });
    const mk = back(prog(t, F('s07', .7), F('s07', .8)));
    if (mk > 0) s += `<g transform="translate(960 780) scale(${mk})">${mouse(0, 0, 1.2, { t })}</g>${text('…IN MICE.', 960, 940, { size: 50, font: 'JetBrains Mono', weight: 800, fill: SUN, op: clamp(mk) })}`;
    return s;
  }
  const to9 = ease(prog(t, S('s09') - .2, S('s09') + .3));
  if (to9 < 1) {
    let g = tag('TORONTO · 2009', 60, 70, prog(t, S('s08'), S('s08') + .4));
    const fear = inOut(t, F('s08', .15), F('s08', .25), F('s08', .8), F('s08', .9));
    g += speaker(1500, 720, prog(t, F('s08', .1), F('s08', .2)) * (1 - prog(t, F('s08', .8), F('s08', .85))), t);
    g += mouse(700, 860, 1.4, { t, fear });
    if (fear > .5) g += text('!', 560, 640, { size: 110, fill: CORAL, glow: CORAL });
    // Gehirn mit den Angst-Zellen
    const bk = back(prog(t, F('s08', .35), F('s08', .45)));
    if (bk > 0) {
      const gone = prog(t, F('s08', .62), F('s08', .75));
      g += `<g transform="translate(1100 380) scale(${bk})">${brainShape(0, 0, 1, '#f2a6b8', '#c97a8e')}`;
      const R = rng(8);
      for (let i = 0; i < 7; i++) g += `<circle cx="${-30 + R() * 70}" cy="${-20 + R() * 50}" r="10" fill="${CORAL}" opacity="${1 - gone}" filter="url(#glowS)"/>`;
      g += `</g>${text('FEAR CELLS', 1100, 560, { size: 34, font: 'JetBrains Mono', weight: 800, fill: CORAL, op: clamp(bk) * (1 - gone) })}`;
    }
    g += stamp('FEAR: GONE', 1100, 620, prog(t, F('s08', .8), F('s08', .9)), MINT, -6, 60);
    s += `<g opacity="${1 - to9}">${g}</g>`;
  }
  if (to9 > 0) {
    let g = tag('MIT · 2012', 60, 70, prog(t, S('s09'), S('s09') + .4));
    // sichere Box
    g += `<rect x="420" y="560" width="760" height="${FLOOR - 560}" rx="20" fill="#2e8c62" opacity=".25" stroke="${MINT}" stroke-width="6"/>${text('SAFE BOX', 800, 610, { size: 34, font: 'JetBrains Mono', weight: 800, fill: MINT })}`;
    const flash = pulse(t, F('s09', .38), .6), frozen = prog(t, F('s09', .55), F('s09', .65));
    g += mouse(800, 860, 1.4, { t, frozen });
    g += `<circle cx="680" cy="790" r="${80 + flash * 220}" fill="#9fd8ff" opacity="${flash * .7}" filter="url(#soft)"/>`;
    g += `<line x1="680" y1="120" x2="690" y2="800" stroke="#6ab8ff" stroke-width="${6 + flash * 10}" opacity="${prog(t, F('s09', .3), F('s09', .36)) * (1 - prog(t, F('s09', .6), F('s09', .7)))}" filter="url(#glowS)"/>`;
    g += text('FLASH OF LIGHT', 1450, 300, { size: 44, font: 'JetBrains Mono', weight: 800, fill: '#9fd8ff', op: prog(t, F('s09', .32), F('s09', .4)) });
    g += stamp('FROZE', 1450, 560, prog(t, F('s09', .75), F('s09', .85)), CORAL, -6, 70);
    s += `<g opacity="${to9}">${g}</g>`;
  }
  return s;
}

// ======================= MENSCHEN: SPINNEN-ANGST =======================
function spider(x, y, s, t) {
  let g = '';
  for (let i = 0; i < 4; i++) for (const d of [-1, 1]) { const a = -40 + i * 26; g += `<path d="M0 0 L${d * 70} ${a - 20 + Math.sin(t * 6 + i) * 4} L${d * 100} ${a + 30}" stroke="#1a1420" stroke-width="7" fill="none" stroke-linejoin="round"/>`; }
  return `<g transform="translate(${x} ${y}) scale(${s})">${g}<ellipse cx="0" cy="10" rx="40" ry="46" fill="#1a1420"/><circle cx="0" cy="-36" r="24" fill="#1a1420"/><circle cx="-8" cy="-40" r="5" fill="#fff"/><circle cx="8" cy="-40" r="5" fill="#fff"/></g>`;
}
function sceneSpider(t) {
  let s = bgGrad('sd', '#14233a', '#22364f') + grid(.03);
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#1a2535"/>`;
  s += tag('AMSTERDAM · 2009', 60, 70, prog(t, F('s10', .05), F('s10', .1)));
  const PX = 560;
  const day2 = t > F('s10', .55);
  const fearLvl = day2 ? lerp(.9, .25, ease(prog(t, F('s10', .58), F('s10', .7)))) : prog(t, F('s10', .15), F('s10', .25)) * .9;
  const scared = fearLvl > .5;
  const pk = prog(t, S('s10') - .2, S('s10') + .3);
  s += `<g opacity="${pk}">${person({ x: PX, neck: 500, s: 1, legs: 'stand', foot: 1000, hair: 'lily', hairCol: '#2a1c16', skin: '#d9a27a', shirt: '#e0a03a', pants: '#2d3a5a', t,
    look: [10, -2], mouth: scared ? 'o' : 'smile', brows: scared ? 'worried' : 'neutral', blink: blinkAt(t, 3), sweat: scared ? (t * .8) % 1 : 0 })}</g>`;
  // Bild mit Spinne
  const fk = back(prog(t, F('s10', .08), F('s10', .16)));
  if (fk > 0) s += `<g transform="translate(1000 360) scale(${fk})"><rect x="-150" y="-120" width="300" height="240" rx="10" fill="#f4efe6" stroke="#8a5a34" stroke-width="12"/>${spider(0, 10, .9, t)}</g>`;
  // kleiner Stromschlag
  const zap = pulse(t, F('s10', .17), .3) + pulse(t, F('s10', .22), .3);
  if (zap > 0) s += `<path d="M${PX + 90} 600 l 30 -20 l -10 30 l 34 -18" stroke="${SUN}" stroke-width="7" fill="none" opacity="${clamp(zap)}" filter="url(#glowS)"/>`;
  // Pille
  const pill = inOut(t, F('s10', .3), F('s10', .36), F('s10', .5), F('s10', .55));
  if (pill > 0) s += `<g transform="translate(1000 680) rotate(-20) scale(${back(pill)})"><rect x="-70" y="-28" width="140" height="56" rx="28" fill="#fff"/><rect x="0" y="-28" width="70" height="56" rx="28" fill="${MINT}"/><rect x="0" y="-28" width="30" height="56" fill="${MINT}"/></g>${text('PROPRANOLOL', 1000, 790, { size: 40, font: 'JetBrains Mono', weight: 800, fill: MINT, op: pill })}${text('A HEART MEDICINE', 1000, 840, { size: 28, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee', op: pill })}`;
  // Angst-Balken
  const bx = 1500;
  s += `<g opacity="${prog(t, F('s10', .12), F('s10', .2))}"><rect x="${bx - 60}" y="260" width="120" height="520" rx="20" fill="#0d1b2a" stroke="#fff" stroke-opacity=".3" stroke-width="4"/>
    <rect x="${bx - 48}" y="${768 - 496 * fearLvl}" width="96" height="${496 * fearLvl}" rx="14" fill="${mix(MINT, CORAL, fearLvl)}"/>${text('FEAR', bx, 830, { size: 40, font: 'JetBrains Mono', weight: 800, fill: '#fff' })}</g>`;
  s += tag('NEXT DAY', 60, 140, prog(t, F('s10', .55), F('s10', .6)), SUN);
  s += `<g opacity="${prog(t, F('s10', .78), F('s10', .84))}">${text('STILL KNOWS THE SPIDER.', 1000, 680, { size: 40, fill: '#fff' })}${text('JUST NOT SCARED.', 1000, 740, { size: 40, fill: MINT, glow: MINT })}</g>`;
  return s;
}

// ======================= DER HAKEN =======================
function sceneCatch(t) {
  let s = bgGrad('ct', '#06121c', '#10283a') + grid(.035);
  if (t < S('s12') - .2) return s + headline(['WHY NOT JUST', 'DELETE THE BAD STUFF?'], 960, 420, t, S('s11') + .05, E('s11') + .2, { size: 100 });
  const toWeb = ease(prog(t, S('s13') - .2, S('s13') + .3));
  if (toWeb < 1) {
    let g = tag('NEW YORK · 2000', 60, 70, prog(t, S('s12'), S('s12') + .4));
    // Akte öffnet sich und wird wieder gespeichert, jedes Mal etwas anders
    const cyc = prog(t, F('s12', .3), E('s12') + .3) * 3, n = Math.min(3, Math.floor(cyc) + 1), ph = cyc % 1;
    const open = t < F('s12', .3) ? 0 : Math.sin(ph * Math.PI);
    g += `<g transform="translate(760 560)"><rect x="-240" y="-170" width="480" height="340" rx="20" fill="#c9965a"/>
      <g transform="translate(0 ${-60 * open})"><rect x="-200" y="-150" width="400" height="300" rx="10" fill="#f4efe6"/>
      ${[0, 1, 2, 3, 4].map(i => `<rect x="-160" y="${-110 + i * 48}" width="${320 - ((i + n) % 3) * 70}" height="16" rx="8" fill="${i === n ? CORAL : '#c9c2b6'}"/>`).join('')}
      <g transform="translate(110 70)"><circle r="40" fill="#4a2a3a"/>${noteSym(-6, 14, .7, SUN, (n - 2) * 14)}</g></g>
      <path d="M-240 -110 L240 -110 L260 170 L-260 170 Z" fill="#b07d45" opacity="${1 - open * .7}"/>${text('MEMORY', 0, 120, { size: 36, font: 'JetBrains Mono', weight: 800, fill: '#5a3a1a', op: 1 - open * .7 })}</g>`;
    if (t > F('s12', .3)) g += counter('SAVE #' + n, 1420, 420, 'A LITTLE DIFFERENT', 1, { size: 100, color: SUN });
    g += text('EVERY TIME YOU REMEMBER', 1420, 680, { size: 36, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee', op: prog(t, F('s12', .15), F('s12', .25)) });
    s += `<g opacity="${1 - toWeb}">${g}</g>`;
  }
  if (toWeb > 0) {
    const nodes = [['WEDDING', 760, 520, CORAL], ['THE SONG', 460, 300, SUN], ['BEST FRIEND', 1080, 260, '#9fd3ff'], ['THE BAND', 420, 760, SUN], ['THE LESSON', 1120, 800, MINT], ['THAT SUIT', 1420, 520, '#9fd3ff']];
    const pull = ease(prog(t, F('s13', .5), F('s13', .7)));
    const lose = prog(t, F('s13', .75), F('s13', .9));
    let g = '';
    const pos = nodes.map(([l, x, y], i) => i === 0 ? [x + pull * 700, y - pull * 380] : [x + Math.sin(t + i) * 8, y + Math.cos(t * 1.2 + i) * 8]);
    nodes.forEach((nd, i) => { if (i === 0) return; const k = prog(t, S('s13') + i * .15, S('s13') + .4 + i * .15);
      g += `<line x1="${pos[0][0]}" y1="${pos[0][1]}" x2="${pos[i][0]}" y2="${pos[i][1]}" stroke="#fff" stroke-width="4" opacity="${k * .5 * (1 - pull * .6)}"/>`;
      if (i > 1) g += `<line x1="${pos[i][0]}" y1="${pos[i][1]}" x2="${pos[i - 1][0]}" y2="${pos[i - 1][1]}" stroke="#fff" stroke-width="3" opacity="${k * .25}"/>`; });
    nodes.forEach(([l, , , col], i) => { const k = back(prog(t, S('s13') + i * .15, S('s13') + .4 + i * .15)); if (k <= 0) return;
      const op = i === 4 ? 1 - lose * .8 : 1;
      g += `<g transform="translate(${pos[i][0]} ${pos[i][1]}) scale(${k})" opacity="${op}"><rect x="${-l.length * 13 - 30}" y="-40" width="${l.length * 26 + 60}" height="80" rx="40" fill="#0d1b2a" stroke="${col}" stroke-width="5"/>${text(l, 0, 2, { size: 36, font: 'JetBrains Mono', weight: 800, fill: col })}</g>`; });
    g += stamp('LESSON LOST?', 1180, 940, prog(t, F('s13', .85), F('s13', .95)), CORAL, -4, 50);
    s += `<g opacity="${toWeb}">${g}</g>`;
  }
  return s;
}

// ======================= BÜRO: ALLE SUMMEN =======================
function office(t) {
  let s = bgGrad('of', '#cfd9e3', '#e6edf3');
  for (let i = 0; i < 3; i++) s += `<rect x="${120 + i * 620}" y="110" width="440" height="330" rx="10" fill="#9fc3e0"/><rect x="${120 + i * 620}" y="110" width="440" height="330" rx="10" fill="none" stroke="#fff" stroke-width="14"/><rect x="${334 + i * 620}" y="110" width="12" height="330" fill="#fff"/>`;
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#9aa6b2"/><rect x="-400" y="${FLOOR - 10}" width="${W + 800}" height="12" fill="#7a8692"/>`;
  // Pflanze (darf angeschnitten sein) + Schreibtisch hinten
  s += `<rect x="1810" y="860" width="90" height="130" rx="10" fill="#c96a4a"/>${[0, 1, 2, 3, 4].map(i => `<ellipse cx="${1855 + (i - 2) * 30}" cy="${800 - Math.abs(i - 2) * -20}" rx="26" ry="70" fill="#3fae7a" transform="rotate(${(i - 2) * 18} 1855 860)"/>`).join('')}`;
  s += `<rect x="760" y="640" width="420" height="24" rx="6" fill="#8a6a4a"/><rect x="780" y="664" width="20" height="${FLOOR - 664}" fill="#6a4a2a"/><rect x="1140" y="664" width="20" height="${FLOOR - 664}" fill="#6a4a2a"/>
    <rect x="880" y="540" width="180" height="100" rx="8" fill="#2b3654"/><rect x="960" y="640" width="20" height="0" fill="#2b3654"/>`;
  return s;
}
const COLLEAGUES = [
  { x: 320, hair: 'short', hairCol: '#3a2a1a', skin: '#f2cfae', shirt: '#c95a3a', pants: '#2b2b4a' },
  { x: 560, hair: 'long', hairCol: '#a0522d', skin: '#e3b48e', shirt: '#7b6cff', pants: '#34405a' },
  { x: 1600, hair: 'mom', hairCol: '#1a1420', skin: '#8d5a3c', shirt: SUN, pants: '#2d3a5a' },
];
function sceneOffice(t) {
  const toPhone = ease(prog(t, S('s17') - .1, S('s17') + .4));
  const TX = 1300;
  let w = office(t);
  const hum = t > S('s15') - .2;
  COLLEAGUES.forEach((c, i) => {
    const watching = t < S('s15');
    w += person({ ...c, neck: 500, s: 1, legs: 'stand', foot: 1000, t, look: watching ? [0, 8] : [c.x < TX ? 10 : -10, -2], mouth: hum ? 'smile' : watching ? 'grin' : 'smile', blink: hum ? .4 : blinkAt(t, i + 2),
      hR: [c.x + 34, 640], item: (x, y) => phone(x, y) });
    if (hum) for (let j = 0; j < 2; j++) { const ph = (t * .7 + j / 2 + i * .3) % 1; w += noteSym(c.x + 40 + ph * 60, 380 - ph * 160, .8, INK, Math.sin(t * 3 + j) * 20, Math.sin(ph * Math.PI)); }
  });
  w += theoStand(TX, { ...OFFICE, look: t > S('s16') ? [-12, -4] : [-8, 0], mouth: t > S('s16') && t < E('s16') ? 'talk' : 'flat', brows: hum ? 'up' : 'neutral', hR: [TX + 40, 680], item: (x, y) => mug(x, y) }, t);
  w += bubble(TX + 40, 240, 'Why is everyone… humming?', inOut(t, S('s16') + .05, S('s16') + .3, E('s16') + .5, E('s16') + .8), { tail: -60, size: 38, maxW: 380 });
  let s = `<g transform="${cam(lerp(1.0, 1.06, prog(t, S('s14'), E('s16'))), 960, 560)}">${w}</g>`;
  s += tag('WEEK 2', 60, 70, prog(t, S('s14') + .4, S('s14') + .8), SUN);
  s += stamp('HMM-HMM ♪', 440, 240, inOut(t, F('s15', .1), F('s15', .25), E('s15') + .2, E('s15') + .5), CORAL, -6, 48);
  if (toPhone > 0) {
    s += `<rect width="${W}" height="${H}" fill="#06121c" opacity="${toPhone * .85}"/>`;
    const views = 2.4 * easeOut(prog(t, S('s17') + .2, F('s17', .7)));
    s += `<g transform="translate(700 560) scale(${back(toPhone)})"><rect x="-200" y="-380" width="400" height="760" rx="44" fill="#1a1f2e"/><rect x="-176" y="-340" width="352" height="620" rx="16" fill="#4a2a3a"/>
      <circle cx="0" cy="-90" r="60" fill="#f0c4a0"/><path d="M-62 -94 C -76 -176, 76 -176, 62 -94 C 40 -126, -40 -126, -62 -94 Z" fill="#5a3a22"/><ellipse cx="0" cy="-60" rx="16" ry="12" fill="#7a2e2e"/><rect x="-80" y="-24" width="160" height="200" rx="40" fill="#34405a"/>
      ${noteSym(110, -170, .9, CORAL, 20)}${noteSym(-120, -140, .8, SUN, -25)}
      <path d="M-30 210 L40 250 L-30 290 Z" fill="#fff" opacity=".9"/></g>`;
    s += counter(views.toFixed(1) + 'M VIEWS', 1360, 380, 'AND COUNTING', toPhone, { size: 110, color: CORAL });
    s += headline(['YOUR HEAD: DELETED.', 'THE INTERNET: NOT.'], 1360, 700, t, F('s17', .55), E('s17') + 3, { size: 58 });
  }
  return s;
}

// ======================= SANFTER ERINNERN =======================
function sceneSofter(t) {
  let s = bgGrad('sf', '#06121c', '#10283a') + grid(.035);
  const m = ease(prog(t, F('s18', .5), F('s18', .7)));
  s += stamp('NOT DELETING', 960, 180, inOut(t, F('s18', .1), F('s18', .2), F('s18', .45), F('s18', .5)), CORAL, -6, 60);
  s += `<g transform="translate(960 480) scale(1.3)"><circle r="190" fill="${mix(CORAL, MINT, m)}" opacity=".18" filter="url(#glow)"/>${memoryBubble(0, 0, prog(t, S('s18'), S('s18') + .4), t, 0)}</g>`;
  s += `<rect x="0" y="0" width="${W}" height="${H}" fill="${CORAL}" opacity="${.12 * (1 - m) * prog(t, S('s18'), S('s18') + .4)}"/>`;
  s += text('PAIN', 1500, 360, { size: 54, font: 'JetBrains Mono', weight: 800, fill: CORAL, op: prog(t, F('s18', .3), F('s18', .4)) * (1 - m) });
  s += headline(['TAKE THE PAIN OUT,', 'KEEP THE LESSON'], 960, 840, t, F('s18', .6), E('s18') + 5, { size: 76 });
  return s;
}

// ======================= URTEIL =======================
function sceneVerdict(t) {
  let s = bgGrad('vd', '#06121c', '#10283a') + grid(.035);
  s += stamp('VERDICT', 960, 120, prog(t, S('s19'), S('s19') + .4), MINT, 0, 70);
  const rows = [
    [.06, .2, 'Make a bad memory hurt less', 'IN STUDIES TODAY', MINT],
    [.32, .5, 'Delete one exact memory', '30–40 YEARS, IF EVER', CORAL],
  ];
  rows.forEach(([a, b, what, verdict, col], i) => {
    const y = 340 + i * 240, k = prog(t, F('s19', a), F('s19', a) + .4);
    if (k <= 0) return;
    s += `<g opacity="${clamp(k * 2)}" transform="translate(${(1 - easeOut(k)) * -60} 0)"><rect x="140" y="${y - 80}" width="1640" height="160" rx="26" fill="#10283a" stroke="${col}" stroke-opacity=".5" stroke-width="4"/>
      <circle cx="230" cy="${y}" r="44" fill="${col}" opacity=".9"/>${text(String(i + 1), 230, y + 2, { size: 50, fill: '#06121c' })}
      ${text(what, 310, y + 2, { size: 48, anchor: 'start', fill: '#fff' })}</g>`;
    s += stamp(verdict, 1440, y, prog(t, F('s19', b), F('s19', b) + .3), col, -3, 34);
  });
  const nk = prog(t, F('s19', .66), F('s19', .74));
  if (nk > 0) s += `<g opacity="${nk}"><g transform="translate(470 830) scale(.4)">${brainShape(0, 0, 1, '#f2a6b8', '#c97a8e')}</g>${text('MEMORIES HANG TOGETHER', 1010, 830, { size: 50, fill: MINT, glow: MINT })}</g>`;
  s += tag('OUR OWN ESTIMATE', 60, 1010, prog(t, F('s19', .86), F('s19', .92)), SUN);
  return s;
}

// ======================= AUSBLICK =======================
function sceneFuture(t) {
  let s = bgGrad('fu', '#06121c', '#10283a') + grid(.035);
  const parK = prog(t, F('s20', .55), F('s20', .62));
  s += headline(['AND IF IT WORKS?'], 960, 160, t, S('s20') + .05, F('s20', .55), { size: 90, hl: 0 });
  const items = [['HEARTBREAK', .18], ['FEAR OF FLYING', .34]];
  items.forEach(([l, a], i) => {
    const k = back(prog(t, F('s20', a), F('s20', a + .06))) * (1 - parK);
    if (k <= 0) return;
    const y = 400 + i * 220;
    s += `<g transform="translate(960 ${y}) scale(${k})"><rect x="-460" y="-80" width="920" height="160" rx="26" fill="#10283a" stroke="${MINT}" stroke-width="4"/>${text(l, -400, 2, { size: 56, anchor: 'start', fill: '#fff' })}</g>`;
    s += stamp('DELETED', 1260, y, prog(t, F('s20', a + .06), F('s20', a + .1)) * (1 - parK), MINT, -6, 40);
  });
  if (parK > 0) {
    let g = `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#1a2535"/>`;
    g += person({ x: 700, neck: 500, s: 1, legs: 'stand', foot: 1000, hair: 'mom', hairCol: '#8a8a94', skin: '#f2cfae', shirt: '#c95a7a', pants: '#3a2a40', t, look: [10, 2], mouth: 'grin', blink: blinkAt(t, 1), age: .6, hR: [770, 640] });
    g += person({ x: 1220, neck: 490, s: 1, legs: 'stand', foot: 1000, hair: 'dad', hairCol: '#9a9aa4', skin: '#e8b48c', shirt: '#4a6a8a', collar: true, pants: '#2b2b4a', t, look: [-10, 2], mouth: 'grin', blink: blinkAt(t, 4), age: .6, hL: [1150, 640] });
    // Fotoalbum zwischen den beiden
    g += `<g transform="translate(960 630)"><rect x="-200" y="-110" width="400" height="220" rx="10" fill="#8a3a3a"/><rect x="-188" y="-98" width="184" height="196" fill="#f4efe6"/><rect x="4" y="-98" width="184" height="196" fill="#f4efe6"/>
      <circle cx="-96" cy="-20" r="40" fill="#f0c4a0"/><path d="M-118 -46 q 22 -14 44 0" stroke="#5a3a22" stroke-width="6" fill="none"/><ellipse cx="-96" cy="0" rx="10" ry="8" fill="#7a2e2e"/><rect x="-140" y="30" width="88" height="50" rx="20" fill="#9fd3ff"/>
      ${text('BABY THEO', 96, -40, { size: 24, font: 'JetBrains Mono', weight: 800, fill: INK })}${text('IN THE BATH', 96, -6, { size: 24, font: 'JetBrains Mono', weight: 800, fill: INK })}</g>`;
    s += `<g opacity="${parK}">${g}</g>`;
    s += headline(['EMBARRASSING STORIES?'], 960, 160, t, F('s20', .6), E('s20') + 5, { size: 80, hl: 0 });
    s += stamp('KEEP FOREVER', 960, 330, prog(t, F('s20', .85), F('s20', .92)), CORAL, -6, 56);
  }
  return s;
}

// ======================= AUFLÖSUNG: DER ZETTEL =======================
function scenePayoff(t) {
  // s21: Überleitung (Zettel kommt in die Mitte, siehe noteCard)
  if (t < S('s22') - .2) return bgGrad('pq', '#06121c', '#10283a') + grid(.04) + headline(["THE NOTE ON", "THEO'S FRIDGE"], 960, 200, t, S('s21') - .3, E('s21') + 5, { size: 80 });
  // s22: der Zettel groß, Wörter erscheinen nacheinander
  if (t < S('s23') - .1) {
    let s = bgGrad('pn', '#101a2e', '#1e2c48');
    s += tag('WRITTEN BEFORE HE PRESSED DELETE', 60, 70, prog(t, S('s22') + .2, S('s22') + .6), SUN);
    const k = back(prog(t, S('s22'), S('s22') + .5));
    s += `<g transform="translate(960 560) rotate(-4) scale(${k})"><rect x="-360" y="-340" width="720" height="680" fill="${NOTE}"/><rect x="-360" y="-340" width="720" height="90" fill="${NOTED}"/>
      <rect x="-30" y="-380" width="60" height="60" rx="30" fill="${CORAL}"/>`;
    ['NEVER.', 'SING.', 'AGAIN.'].forEach((wd, i) => {
      const wk = back(prog(t, F('s22', .62 + i * .1), F('s22', .66 + i * .1)));
      if (wk > 0) s += `<g transform="translate(0 ${-130 + i * 170}) rotate(${[-3, 2, -2][i]}) scale(${wk})">${text(wd, 0, 0, { size: 150, fill: PEN })}</g>`;
    });
    s += `<g opacity="${prog(t, F('s22', .3), F('s22', .4)) * (1 - prog(t, F('s22', .6), F('s22', .64)))}">${text('Dear Theo,', -280, -170, { size: 60, anchor: 'start', fill: PEN, weight: 700 })}</g>`;
    s += `${text('– Theo', 330, 290, { size: 50, anchor: 'end', fill: PEN, weight: 700, op: prog(t, F('s22', .92), E('s22')) })}</g>`;
    return s;
  }
  // s23: die Hochzeit der Schwester – Theo hat das Mikrofon gefunden
  const TX = 1240, BX = 640, n = 500;
  const grab = ease(prog(t, F('s23', .55), F('s23', .8)));
  const sing = t > E('s23') + .2;
  let w = weddingHall(t);
  w += person({ x: BX, neck: 500, s: 1, legs: 'stand', foot: 1000, hair: 'long', hairCol: '#c98a3a', skin: '#f0c4a0', shirt: '#fbf7f0', pants: '#fbf7f0', t, look: [10, 0],
    mouth: sing ? 'o' : 'grin', brows: sing ? 'worried' : 'up', blink: blinkAt(t, 3), front: dress, hat: veil, hL: [BX - 40, 640], hR: [BX + 40, 640],
    itemL: (x, y) => `<g transform="translate(${x + 40} ${y})">${[0, 1, 2, 3, 4].map(i => `<circle cx="${(i - 2) * 16}" cy="${-14 - (i % 2) * 12}" r="16" fill="${[CORAL, '#fbf7f0', SUN][i % 3]}"/>`).join('')}<path d="M0 0 L0 50" stroke="#3fae7a" stroke-width="10"/></g>` });
  // Mikrofonständer, Theo greift danach
  const g1 = ease(prog(grab, 0, .5)), g2 = ease(prog(grab, .5, 1)), SX = TX + 170;
  const hand = [lerp(lerp(TX + 56, SX - 20, g1), TX + 40, g2), lerp(lerp(n + 200, n + 80, g1), n + 20, g2)];
  w += `<rect x="${SX - 3}" y="${n + 90}" width="6" height="${FLOOR - n - 90}" fill="#555"/><ellipse cx="${SX}" cy="${FLOOR - 4}" rx="50" ry="10" fill="#444"/>`;
  w += theoStand(TX, { ...SUIT, look: grab > .5 ? [-6, -4] : [10, -4], mouth: sing ? (Math.sin(t * 9) > 0 ? 'open' : 'o') : 'grin', brows: 'up', blink: sing ? .35 : blinkAt(t, 2),
    hR: hand, item: (x, y) => g1 >= 1 || grab > .5 ? mic(x - 6, y - 10) : '' }, t);
  if (grab <= .5) w += mic(SX, n + 70);
  // Zettel liegt auf dem Boden
  w += `<g transform="translate(1000 ${FLOOR - 6}) rotate(-12) scale(1 .35)"><rect x="-40" y="-40" width="80" height="80" fill="${NOTE}"/></g>`;
  if (sing) for (let i = 0; i < 4; i++) { const ph = ((t * .5 + i / 4) % 1); w += noteSym(TX + 80 + ph * 400, 380 - ph * 220, 1.1, CORAL, Math.sin(t * 4 + i) * 40, Math.sin(ph * Math.PI)); }
  const z = ease(prog(t, F('s23', .5), E('s23') + 1));
  let s = `<g transform="${cam(lerp(1.0, 1.15, z), lerp(960, 1050, z), 560)}">${w}</g>`;
  s += tag('TONIGHT', 60, 70, prog(t, S('s23') + .1, S('s23') + .5), SUN);
  return s;
}

// ======================= SCHLUSS =======================
function sceneOutro(t) {
  let s = bgGrad('ot', '#06121c', '#10283a') + grid(.035);
  const toNext = ease(prog(t, S('s25') - .3, S('s25') + .4));
  const pk = back(prog(t, S('s24') - 1, S('s24') - .4)) * (1 - toNext);
  if (pk > 0) {
    s += `<g transform="translate(700 560) rotate(-3) scale(${pk})"><rect x="-330" y="-430" width="660" height="860" rx="10" fill="#f4efe6"/>
      ${text('PATENT FUTURE', 0, -370, { size: 46, fill: INK, ls: 4 })}${text('FILE 004 · THE MEMORY ERASER', 0, -320, { size: 28, font: 'JetBrains Mono', weight: 800, fill: '#555' })}
      <line x1="-280" y1="-290" x2="280" y2="-290" stroke="#999" stroke-width="3"/>
      <g transform="translate(-20 -30)">${brainShape(0, 0, 1.1, '#f2a6b8', '#c97a8e')}<g transform="translate(150 140)"><rect x="-110" y="-44" width="220" height="88" rx="22" fill="${CORAL}"/>${text('DELETE', 0, 3, { size: 40, fill: '#fff' })}</g></g>
      ${Array.from({ length: 4 }, (_, i) => `<rect x="-280" y="${280 + i * 34}" width="${560 - (i % 2) * 140}" height="12" rx="6" fill="#c9c2b6"/>`).join('')}</g>`;
    s += `<g opacity="${1 - toNext}">${stamp('PENDING', 700, 880, prog(t, F('s24', .15), F('s24', .23)), CORAL, -12, 80)}</g>`;
  }
  s += `<g opacity="${1 - toNext}">${headline(['WHICH MEMORY', 'WOULD YOU DELETE?'], 1420, 400, t, F('s24', .3), E('s24') + 5, { size: 66 })}</g>`;
  const ck = back(prog(t, F('s24', .72), F('s24', .8))) * (1 - toNext);
  if (ck > 0) s += `<g transform="translate(1420 700) scale(${ck})"><rect x="-260" y="-60" width="520" height="120" rx="60" fill="#fff"/><path d="M-190 50 L-210 100 L-150 56 Z" fill="#fff"/>${text('Tell us in the comments', 0, 2, { size: 38, fill: INK })}</g>`;
  if (toNext > 0) {
    const k2 = back(prog(t, S('s25'), S('s25') + .6));
    const fl = i => Math.sin(t * 9 + i * 1.7) * 3;
    s += `<g transform="translate(600 600) scale(${k2})"><circle r="320" fill="${SUN}" opacity=".08" filter="url(#glow)"/>
      <rect x="-260" y="40" width="520" height="160" rx="20" fill="#f3a7c0"/><rect x="-260" y="40" width="520" height="40" rx="20" fill="#fbf7f0"/><rect x="-200" y="-60" width="400" height="110" rx="18" fill="#f3a7c0"/><rect x="-200" y="-60" width="400" height="30" rx="15" fill="#fbf7f0"/>
      ${Array.from({ length: 11 }, (_, i) => { const x = -180 + i * 36; return `<rect x="${x - 5}" y="-110" width="10" height="50" fill="${[MINT, SUN, CORAL][i % 3]}"/><ellipse cx="${x + fl(i) * .3}" cy="${-124 + fl(i)}" rx="7" ry="13" fill="${SUN}"/>`; }).join('')}
      ${text('150', 0, 130, { size: 90, fill: '#fff', stroke: '#c95a7a' })}</g>`;
    s += headline(['NEXT TIME:', 'COULD YOU LIVE', 'TO 150?'], 1360, 300, t, S('s25') + .1, E('s25') + 5, { size: 70, hl: 2 });
    const sb = back(prog(t, F('s25', .62), F('s25', .72)));
    const click = pulse(t, F('s25', .85), .4);
    if (sb > 0) s += `<g transform="translate(1360 740) scale(${sb * (1 - click * .08)})"><rect x="-250" y="-60" width="500" height="120" rx="60" fill="${click > 0 || t > F('s25', .9) ? '#555' : CORAL}"/>${text(t > F('s25', .9) ? 'SUBSCRIBED ✓' : 'SUBSCRIBE', 0, 3, { size: 48, fill: '#fff' })}</g>
      <g transform="translate(${lerp(1700, 1420, ease(prog(t, F('s25', .7), F('s25', .84))))} ${lerp(970, 780, ease(prog(t, F('s25', .7), F('s25', .84))))})"><path d="M0 0 L0 60 L16 46 L28 72 L40 66 L28 42 L48 42 Z" fill="#fff" stroke="${INK}" stroke-width="4"/></g>`;
  }
  return s;
}

// ======================= ABLAUF =======================
const SCENES = [
  ['s01', 's02', sceneWedding], ['s03', 's04', sceneBed], ['s05', 's05', sceneHook], ['s06', 's06', sceneTitle],
  ['s07', 's09', sceneMice], ['s10', 's10', sceneSpider], ['s11', 's13', sceneCatch], ['s14', 's17', sceneOffice],
  ['s18', 's18', sceneSofter], ['s19', 's19', sceneVerdict], ['s20', 's20', sceneFuture], ['s21', 's23', scenePayoff],
  ['s24', 's25', sceneOutro],
];
let CUTS = [];
function buildCuts() {
  const endOf = i => { const [, b, fn] = SCENES[i]; return i === SCENES.length - 1 ? TL.duration : fn === scenePayoff ? S(SCENES[i + 1][0]) - .5 : (E(b) + S(SCENES[i + 1][0])) / 2; };
  CUTS = SCENES.map(([a, b, fn], i) => ({ start: i === 0 ? 0 : endOf(i - 1), end: endOf(i), fn }));
}

// Gelber Zettel (roter Faden) – Bildschirmkoordinaten
function noteCard(t) {
  const born = F('s05', .45), park = F('s05', .97), back0 = S('s21'), gone = S('s22') - .2;
  if (t < born || t > gone) return '';
  let x, y, sc;
  if (t < park) { const k = ease(prog(t, F('s05', .75), park)); x = lerp(1220, 1800, k); y = lerp(500, 120, k); sc = lerp(1.4, .8, k) * back(prog(t, born, born + .4)); }
  else if (t < back0) { x = 1800; y = 120; sc = .8 * (1 + .05 * pulse((t - park) % 9, 0, .6)); }
  else { const k = ease(prog(t, back0, back0 + 1)); x = lerp(1800, 960, k); y = lerp(120, 600, k); sc = lerp(.8, 2.6, k); }
  const fade = 1 - prog(t, gone - .4, gone);
  const glow = t > back0 ? .6 + .4 * Math.sin(t * 4) : 0;
  return `<g transform="translate(${x} ${y}) rotate(-6) scale(${sc})" opacity="${fade}"><rect x="-70" y="-70" width="140" height="140" fill="${SUN}" opacity="${glow * .3}" filter="url(#glow)"/>
    <rect x="-50" y="-50" width="100" height="100" fill="${NOTE}"/><rect x="-50" y="-50" width="100" height="18" fill="${NOTED}"/>
    ${[0, 1, 2].map(i => `<path d="M-36 ${-12 + i * 20} q 18 -8 36 0 t 36 0" stroke="${PEN}" stroke-width="4" fill="none"/>`).join('')}</g>`;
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
  L.push([S('s01') + .4, 'pop'], [S('s02') + .1, 'stamp'], [F('s02', .55), 'scratch'], [F('s02', .62), 'stamp']);
  L.push([S('s03') + .2, 'pop'], [F('s03', .15), 'count'], [F('s03', .55), 'chime_low']);
  L.push([F('s04', .55), 'click'], [F('s04', .7), 'glitch']);
  L.push([F('s05', .38), 'pop'], [F('s05', .45), 'pop'], [F('s05', .95), 'swish']);
  L.push([S('s06') + .1, 'boom'], [F('s06', .62), 'glitch']);
  L.push([F('s07', .7), 'pop']);
  L.push([S('s08'), 'pop'], [F('s08', .15), 'warn'], [F('s08', .35), 'pop'], [F('s08', .62), 'blip'], [F('s08', .8), 'stamp']);
  L.push([S('s09'), 'pop'], [F('s09', .38), 'power'], [F('s09', .75), 'stamp']);
  L.push([F('s10', .08), 'pop'], [F('s10', .17), 'blip'], [F('s10', .22), 'blip'], [F('s10', .3), 'pop'], [F('s10', .55), 'tick'], [F('s10', .58), 'chime_low']);
  L.push([S('s12'), 'pop'], [F('s12', .3), 'click'], [F('s12', .55), 'click'], [F('s12', .8), 'click']);
  L.push([S('s13'), 'pop'], [F('s13', .5), 'whoosh'], [F('s13', .75), 'warn'], [F('s13', .85), 'stamp']);
  L.push([S('s14') + .4, 'pop'], [F('s15', .1), 'stamp'], [S('s16') + .05, 'pop']);
  L.push([S('s17'), 'whoosh'], [S('s17') + .2, 'count'], [F('s17', .55), 'pop']);
  L.push([F('s18', .1), 'stamp'], [F('s18', .5), 'chime_low']);
  L.push([S('s19'), 'stamp'], [F('s19', .2), 'stamp'], [F('s19', .5), 'stamp'], [F('s19', .66), 'chime_low']);
  L.push([F('s20', .18), 'pop'], [F('s20', .24), 'stamp'], [F('s20', .34), 'pop'], [F('s20', .4), 'stamp'], [F('s20', .6), 'pop'], [F('s20', .85), 'stamp']);
  L.push([S('s21'), 'swish'], [F('s21', .6), 'chime_low']);
  L.push([S('s22'), 'pop'], [F('s22', .62), 'stamp'], [F('s22', .72), 'stamp'], [F('s22', .82), 'stamp']);
  L.push([F('s23', .55), 'click'], [E('s23') + 1.1, 'scratch']);
  L.push([F('s24', .15), 'stamp'], [F('s25', .85), 'click']);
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
