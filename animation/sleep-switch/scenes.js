/* Szenen für "Patent Future – File 003: The Sleep Switch". Jede Szene: fn(t) → SVG-String (1920x1080). */

const cam = (sc, fx, fy) => `translate(960 540) scale(${sc}) translate(${-fx} ${-fy})`;
const camLerp = (k, a, b) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const FLOOR = 990, SEATY = 780;
const PLUM = '#3a2140', CAT = '#e8a04a', CATD = '#c9822f';

// ======================= FIGUREN =======================
// Schlaf-Schalter an der Schläfe (leuchtet mint, solange er „wach“ steht)
const switchAt = (on = 1) => (x, hy, s) => `<g transform="translate(${x + 47 * s} ${hy - 14 * s})">
  <circle r="${20 * s}" fill="${MINT}" opacity="${.35 * on}" filter="url(#soft)"/>
  <circle r="${10 * s}" fill="#1c2b3c" stroke="${on > .5 ? MINT : '#8a96a6'}" stroke-width="${2.6 * s}"/>
  <rect x="${-2.5 * s}" y="${-6 * s}" width="${5 * s}" height="${8 * s}" rx="${2 * s}" fill="${on > .5 ? MINT : '#8a96a6'}"/></g>`;
const MAYA = { hair: 'long', hairCol: '#2a1c16', skin: '#e3b48e', shirt: '#7b6cff', pants: '#2b2b4a' };
function maya(o, t) {
  return person({ ...MAYA, t, blink: o.blink ?? blinkAt(t, 3), hat: switchAt(o.sw ?? 1), ...o });
}
// sitzend auf dem Sofa, Hände ruhig auf den Knien
function mayaSit(x, o, t) {
  const n = SEATY - 190;
  return maya({ x, neck: n, legs: 'sit', lap: true, foot: FLOOR - 10, hL: [x - 46, n + 208], hR: [x + 46, n + 208], ...o }, t);
}
function mayaStand(x, o, t) { return maya({ x, neck: 500, legs: 'stand', foot: 1000, ...o }, t); }

// Katze (sitzend, Vorderansicht), eyes: open | narrow | closed
function cat(x, y, s, o = {}) {
  const { eyes = 'open', t = 0, tail = 0 } = o;
  const sw = Math.sin(t * 2) * 10 + tail;
  const eye = cx => eyes === 'closed' ? `<path d="M${cx - 9} 0 Q ${cx} 7 ${cx + 9} 0" stroke="#2a1c10" stroke-width="4" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="${cx}" cy="0" rx="9" ry="${eyes === 'narrow' ? 3.5 : 10}" fill="#9be36a"/><ellipse cx="${cx}" cy="0" rx="3" ry="${eyes === 'narrow' ? 3 : 8}" fill="#1a1420"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M40 -20 C 110 -10, 120 ${-90 + sw}, 90 ${-120 + sw}" stroke="${CATD}" stroke-width="20" fill="none" stroke-linecap="round"/>
    <ellipse cx="0" cy="-50" rx="62" ry="56" fill="${CAT}"/><ellipse cx="0" cy="-36" rx="34" ry="36" fill="#f6d3a2"/>
    <ellipse cx="-26" cy="0" rx="20" ry="11" fill="${CAT}"/><ellipse cx="26" cy="0" rx="20" ry="11" fill="${CAT}"/>
    <g transform="translate(0 -128)">
      <path d="M-46 -24 L-40 -74 L-8 -46 Z M46 -24 L40 -74 L8 -46 Z" fill="${CAT}"/><path d="M-38 -32 L-36 -60 L-18 -44 Z M38 -32 L36 -60 L18 -44 Z" fill="#f3a7a0"/>
      <ellipse cx="0" cy="0" rx="58" ry="50" fill="${CAT}"/>
      <path d="M-14 -46 L-10 -30 M0 -48 L0 -30 M14 -46 L10 -30" stroke="${CATD}" stroke-width="5" stroke-linecap="round"/>
      <g transform="translate(0 -4)">${eye(-22)}${eye(22)}</g>
      <path d="M-6 14 L6 14 L0 21 Z" fill="#e07a7a"/>
      <path d="M0 21 Q -8 30 -14 26 M0 21 Q 8 30 14 26" stroke="#2a1c10" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M-30 16 L-70 10 M-30 22 L-68 28 M30 16 L70 10 M30 22 L68 28" stroke="#fff" stroke-width="2.5" opacity=".7"/></g></g>`;
}
// leeres Katzenkörbchen (roter Faden)
function basket(x, y, s, glow = 0) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <ellipse cx="0" cy="0" rx="150" ry="70" fill="${SUN}" opacity="${glow * .25}" filter="url(#glow)"/>
    <ellipse cx="0" cy="-10" rx="120" ry="40" fill="#8a5a34"/><ellipse cx="0" cy="-14" rx="96" ry="26" fill="#d9776a"/>
    <path d="M-120 -10 C -120 40, 120 40, 120 -10 L 110 30 C 90 60, -90 60, -110 30 Z" fill="#b07d45"/>
    ${[-80, -40, 0, 40, 80].map(dx => `<path d="M${dx} 10 L${dx} 48" stroke="#8a5a34" stroke-width="5" opacity=".6"/>`).join('')}
    <ellipse cx="-30" cy="-18" rx="30" ry="9" fill="#fff" opacity=".18"/></g>`;
}

// ======================= WOHNZIMMER (Pflaume-Abendlicht) =======================
function livingRoom(t, o = {}) {
  const clock = o.clock || '23:00';
  let s = `<linearGradient id="lw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e1226"/><stop offset=".7" stop-color="${PLUM}"/><stop offset="1" stop-color="#4a2a46"/></linearGradient>
    <rect x="-400" y="-400" width="${W + 800}" height="${FLOOR + 400}" fill="url(#lw)"/>`;
  for (let i = -4; i < 24; i++) s += `<rect x="${i * 140}" y="-400" width="3" height="${FLOOR + 400}" fill="#fff" opacity=".03"/>`;
  // Fenster mit Nacht, Mond, Sternen
  s += `<rect x="1300" y="120" width="420" height="440" rx="14" fill="#120a18"/><rect x="1316" y="136" width="388" height="408" rx="6" fill="${o.dawn ? '#5a6a9a' : '#0c1630'}"/>`;
  const R = rng(9);
  for (let i = 0; i < 22; i++) { const sx = 1330 + R() * 360, sy = 150 + R() * 300; s += `<circle cx="${sx}" cy="${sy}" r="${1.5 + R() * 2.5}" fill="#fff" opacity="${.4 + .5 * Math.sin(t * 2 + i) ** 2}"/>`; }
  s += `<circle cx="1600" cy="230" r="54" fill="#f6efd6"/><circle cx="1622" cy="214" r="50" fill="${o.dawn ? '#5a6a9a' : '#0c1630'}"/>`;
  for (let i = 0; i < 6; i++) { const bh = 60 + (i * 37) % 120; s += `<rect x="${1316 + i * 66}" y="${544 - bh}" width="58" height="${bh}" fill="#1b2240"/><rect x="${1330 + i * 66}" y="${560 - bh}" width="10" height="12" fill="${SUN}" opacity="${o.cityLights ?? .25}"/>`; }
  s += `<rect x="1504" y="136" width="10" height="408" fill="#120a18"/><rect x="1316" y="336" width="388" height="10" fill="#120a18"/>`;
  // Stehlampe
  s += `<circle cx="250" cy="300" r="190" fill="${SUN}" opacity=".10" filter="url(#glow)"/><rect x="244" y="330" width="12" height="${FLOOR - 340}" fill="#1a1020"/>
    <path d="M190 330 L310 330 L280 240 L220 240 Z" fill="#f4d9a0"/><ellipse cx="250" cy="${FLOOR - 6}" rx="70" ry="12" fill="#1a1020"/>`;
  // Regal mit Digitaluhr
  s += `<rect x="560" y="300" width="440" height="20" rx="6" fill="#5a3a3a"/>
    <rect x="620" y="226" width="180" height="74" rx="12" fill="#0d0a12"/>${text(clock, 710, 264, { size: 46, font: 'JetBrains Mono', weight: 800, fill: CORAL, glow: CORAL })}
    <rect x="860" y="236" width="30" height="64" rx="4" fill="#3fae7a"/><rect x="896" y="250" width="26" height="50" rx="4" fill="${SUN}"/><rect x="928" y="244" width="22" height="56" rx="4" fill="#4c6ef5"/>`;
  // Boden
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="600" fill="#2a1a28"/><rect x="-400" y="${FLOOR - 12}" width="${W + 800}" height="14" fill="#1c1018"/>
    <ellipse cx="960" cy="${FLOOR + 30}" rx="600" ry="40" fill="#6a3a5a" opacity=".5"/>`;
  return s;
}
// Sofa (hinter der sitzenden Figur)
function sofaBack(x, w = 620) {
  const top = SEATY + 10;   // Sitzfläche auf Hüfthöhe
  return `<rect x="${x - w / 2}" y="${SEATY - 270}" width="${w}" height="270" rx="50" fill="#7a3a4a"/><rect x="${x - w / 2 + 20}" y="${SEATY - 250}" width="${w - 40}" height="230" rx="40" fill="#8e4a5a"/>
    <rect x="${x - w / 2 + 10}" y="${top}" width="${w - 20}" height="34" rx="16" fill="#a45a6a"/>
    <rect x="${x - w / 2}" y="${top + 26}" width="${w}" height="70" rx="20" fill="#7a3a4a"/><rect x="${x - w / 2}" y="${top + 82}" width="${w}" height="14" rx="7" fill="#000" opacity=".15"/>
    <rect x="${x - w / 2 - 40}" y="${SEATY - 140}" width="90" height="200" rx="40" fill="#6e3242"/><rect x="${x + w / 2 - 50}" y="${SEATY - 140}" width="90" height="200" rx="40" fill="#6e3242"/>
    <rect x="${x - w / 2 + 20}" y="${top + 96}" width="24" height="${FLOOR - top - 100}" fill="#3a1a24"/><rect x="${x + w / 2 - 44}" y="${top + 96}" width="24" height="${FLOOR - top - 100}" fill="#3a1a24"/>`;
}
// Sitzkissen vor den Oberschenkeln: so sitzt die Figur sichtbar auf dem Sofa, die Unterschenkel bleiben sichtbar
function sofaFront(x, w = 620) {
  return `<rect x="${x - w / 2 + 40}" y="${SEATY - 6}" width="${w - 80}" height="78" rx="26" fill="#9a5262"/><rect x="${x - w / 2 + 40}" y="${SEATY + 52}" width="${w - 80}" height="20" rx="10" fill="#000" opacity=".12"/>
    <rect x="${x - w / 2 - 40}" y="${SEATY - 120}" width="90" height="190" rx="40" fill="#6e3242"/><rect x="${x + w / 2 - 50}" y="${SEATY - 120}" width="90" height="190" rx="40" fill="#6e3242"/>`;
}
const zzz = (x, y, t, k = 1) => [0, 1, 2].map(i => { const ph = (t * .6 + i / 3) % 1; return text('Z', x + ph * 80, y - ph * 140, { size: 40 + ph * 30, fill: '#d9f7ee', op: k * Math.sin(ph * Math.PI) }); }).join('');

// ---- s01–s03: die ersten drei Nächte ----
function sceneNights(t) {
  const n2 = S('s02'), n2b = F('s02', .45), n3 = F('s02', .8);
  const night = t < n2 ? 1 : t < n2b ? 1 : t < n3 ? 2 : 3;
  const clock = t < S('s02') ? (t < F('s01', .45) ? '22:59' : '23:00') : night === 1 ? '01:30' : night === 2 ? '02:15' : '03:00';
  let world = livingRoom(t, { clock });
  const MX = 820;
  if (night < 3) {
    const press = t < S('s02') ? prog(t, F('s01', .3), F('s01', .45)) : 1;
    const sw = t < F('s01', .4) ? 0 : 1;
    let o = { look: [6, -4], mouth: 'smile', sw };
    if (t < S('s02')) o = { ...o, hR: [MX + 66, lerp(700, 440, ease(inOut(t, F('s01', .25), F('s01', .35), F('s01', .5), F('s01', .6))))], mouth: press > .9 ? 'grin' : 'smile', brows: press > .9 ? 'up' : 'neutral' };
    if (night === 1 && t >= S('s02')) o = { ...o, look: [-8, 6], mouth: 'grin', hR: [MX + 74, 640], item: (x, y) => `<g transform="translate(${x} ${y}) rotate(${-20 + Math.sin(t * 9) * 14})"><rect x="-5" y="-150" width="10" height="230" rx="5" fill="#b07d45"/><path d="M-36 80 L36 80 L48 150 L-48 150 Z" fill="${SUN}"/></g>` };
    if (night === 2) o = { ...o, look: [10, -6], mouth: 'talk', hR: [MX + 70, 610], item: (x, y) => `<g transform="translate(${x + 10} ${y - 50}) rotate(-8)"><rect x="-80" y="-50" width="160" height="100" rx="10" fill="#f4efe6"/>${text('HOLA', 0, 2, { size: 40, fill: INK })}</g>` };
    world += mayaStand(MX, o, t);
    // Funkeln (Putzen) / Vokabelkarten
    if (night === 1 && t >= S('s02')) for (let i = 0; i < 6; i++) { const k = pulse(t, S('s02') + i * .25, .5); if (k > 0) world += `<g transform="translate(${500 + i * 190} ${380 + (i % 3) * 140}) scale(${k})"><path d="M0 -30 L8 -8 L30 0 L8 8 L0 30 L-8 8 L-30 0 L-8 -8 Z" fill="#fff"/></g>`; }
    if (night === 2) ['GRACIAS', 'BUENO', 'NOCHE', '¿QUÉ?'].forEach((w, i) => { const k = back(prog(t, n2b + .2 + i * .25, n2b + .5 + i * .25)); if (k > 0) world += `<g transform="translate(${1180 + (i % 2) * 230} ${640 + Math.floor(i / 2) * 130}) rotate(${(i % 2 ? 6 : -6)}) scale(${k})"><rect x="-100" y="-44" width="200" height="88" rx="10" fill="#f4efe6"/>${text(w, 0, 2, { size: 34, fill: INK })}</g>`; });
    // Erklär-Etikett beim Drücken
    world += `<g opacity="${inOut(t, F('s01', .42), F('s01', .5), F('s01', .9), E('s01'))}">${text('SLEEP: OFF', MX + 220, 330, { size: 40, font: 'JetBrains Mono', weight: 800, fill: MINT, glow: MINT })}</g>`;
  } else {
    world += sofaBack(MX);
    const bored = t > S('s03');
    world += mayaSit(MX, { look: bored ? [0, 4] : [12, -6], mouth: bored ? (t < E('s03') ? 'talk' : 'flat') : 'flat', brows: bored ? 'sad' : 'neutral', blink: bored ? .55 : blinkAt(t, 3) }, t);
  }
  let s = `<g transform="${cam(lerp(1.15, 1.0, ease(prog(t, 0, S('s02')))), 900, 560)}">${world}</g>`;
  s += tag(night === 1 ? 'NIGHT 1' : night === 2 ? 'NIGHT 2' : 'NIGHT 3', 60, 70, t < S('s02') ? 0 : prog(t, night === 1 ? n2 : night === 2 ? n2b : n3, (night === 1 ? n2 : night === 2 ? n2b : n3) + .3), SUN);
  return s;
}

// ---- s04: Versprechen ----
function sceneHook(t) {
  let s = bgGrad('hk', '#06121c', '#10283a') + grid(.05);
  s += headline(['COULD A SLEEP SWITCH', 'EVER BE REAL?'], 960, 330, t, S('s04') + .1, F('s04', .45), { size: 100 });
  const pk = prog(t, F('s04', .48), F('s04', .56));
  if (pk > 0) s += `<g opacity="${clamp(pk * 2)}">${mayaStand(470, { look: [12, -6], mouth: 'o', brows: 'worried' }, t)}</g>`;
  return s;
}

// ======================= TITEL =======================
function moon(x, y, r, bg, col = '#f6efd6') { return `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/><circle cx="${x + r * .4}" cy="${y - r * .3}" r="${r * .92}" fill="${bg}"/>`; }
function sceneTitle(t) {
  const a = S('s05');
  let s = bgGrad('tbg', '#06121c', '#0e2a3a') + grid(.06);
  const scan = ((t - a) * 500) % (H + 200) - 100;
  s += `<rect x="0" y="${scan}" width="${W}" height="6" fill="${MINT}" opacity=".25" filter="url(#soft)"/>`;
  s += `<g opacity="${.25 * prog(t, a, a + 1)}">${moon(1600, 780, 220, '#0e2a3a')}</g>`;
  const k1 = back(prog(t, a + .1, a + .5));
  s += `<g transform="translate(960 300) scale(${k1})" opacity="${clamp(k1)}"><rect x="-340" y="-56" width="680" height="112" rx="18" fill="none" stroke="${MINT}" stroke-width="6"/>${text('PATENT FUTURE', 0, 4, { size: 70, fill: MINT, ls: 6, glow: MINT })}</g>`;
  const k2 = prog(t, F('s05', .36), F('s05', .46));
  if (k2 > 0) { const str = 'FILE 003'.slice(0, Math.ceil(k2 * 8)); s += text(str, 960, 450, { size: 56, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee', ls: 10 }); }
  const k3 = prog(t, F('s05', .62), F('s05', .7));
  if (k3 > 0) {
    const g = 1 - prog(t, F('s05', .7), F('s05', .9));
    const jx = noise(t, 80, 1) * 14 * g, jy = noise(t, 70, 2) * 6 * g, T = 'THE SLEEP SWITCH', sz = 140;
    s += `<g transform="translate(960 640) scale(${lerp(1.3, 1, easeOut(k3))})" opacity="${k3}">
      ${text(T, jx, jy, { size: sz, fill: CORAL, op: .7 * g })}${text(T, -jx, -jy, { size: sz, fill: MINT, op: .7 * g })}
      ${text(T, 0, 0, { size: sz, fill: '#ffffff', glow: MINT })}</g>`;
  }
  return s;
}

// ======================= SCHON REAL =======================
function sceneLife(t) {
  let s = bgGrad('lf', '#06121c', '#10283a') + grid(.035);
  s += headline(["WHAT'S AT STAKE"], 960, 170, t, S('s06') + .05, E('s06') + 3, { size: 80, hl: 0 });
  const bk = prog(t, F('s06', .3), F('s06', .45));
  if (bk > 0) {
    const x0 = 200, w = 1520, y = 480;
    s += `<rect x="${x0}" y="${y}" width="${w * bk}" height="90" rx="45" fill="${MINT}" opacity=".85"/>`;
    const dk = prog(t, F('s06', .6), F('s06', .85));
    if (dk > 0) s += `<rect x="${x0 + w * (1 - dk / 3)}" y="${y}" width="${w * dk / 3}" height="90" rx="45" fill="#1a2440" stroke="${SUN}" stroke-width="4"/>${zzz(x0 + w * .82, y - 10, t, dk)}`;
    s += text('0', x0, y + 140, { size: 36, font: 'JetBrains Mono', weight: 800, fill: '#cfe', op: bk }) + text('80 YEARS', x0 + w, y + 140, { size: 36, font: 'JetBrains Mono', weight: 800, fill: '#cfe', op: prog(t, F('s06', .42), F('s06', .5)) });
  }
  const ck = prog(t, F('s06', .7), F('s06', .8));
  if (ck > 0) s += counter('~' + Math.round(26 * easeOut(prog(t, F('s06', .7), E('s06')))) + ' YEARS', 960, 790, 'ASLEEP', ck, { size: 130, color: SUN });
  return s;
}
function sceneGene(t) {
  let s = bgGrad('gn', '#14233a', '#22364f');
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#1a2535"/>`;
  const out = ease(prog(t, S('s08') - .2, S('s08') + .4));
  // s07: Mutter und Tochter
  if (out < 1) {
    let g = '';
    g += headline(['SOME PEOPLE GET', 'YEARS BACK'], 960, 420, t, S('s07') - .2, F('s07', .4), { size: 100 });
    const pk = prog(t, F('s07', .45), F('s07', .55));
    g += `<g opacity="${pk}">` + person({ x: 600, neck: 500, s: 1, legs: 'stand', foot: 1000, hair: 'mom', hairCol: '#5a3a24', skin: '#f0c8a6', shirt: '#3fae7a', pants: '#2d3a5a', t, look: [6, 0], mouth: 'grin', blink: blinkAt(t, 1), age: .3 })
      + person({ x: 900, neck: 540, s: .92, legs: 'stand', foot: 1000, hair: 'pony', hairCol: '#6b4a2e', skin: '#f2cfae', shirt: SUN, pants: '#34405a', t, look: [-6, 0], mouth: 'smile', blink: blinkAt(t, 4) }) + '</g>';
    const clk = back(prog(t, F('s07', .75), F('s07', .85)));
    if (clk > 0) g += `<g transform="translate(1400 470) scale(${clk})"><circle r="170" fill="#f2f0e6"/><circle r="152" fill="#fff"/>
      <path d="M0 0 L0 -152 A 152 152 0 0 1 0 152 Z" fill="${MINT}" opacity=".45"/>
      <line x1="0" y1="0" x2="0" y2="-90" stroke="${INK}" stroke-width="12" stroke-linecap="round"/><circle r="12" fill="${INK}"/></g>
      ${counter('6 HOURS', 1400, 720, 'A NIGHT · FEEL GREAT', clk, { size: 80 })}`;
    s += `<g opacity="${1 - out}">${g}</g>`;
    s += tag('SAN FRANCISCO · 2009', 60, 70, prog(t, F('s07', .4), F('s07', .46)) * (1 - out));
  }
  // s08: Gen DEC2, Maus
  if (out > 0) {
    let g = '';
    for (let i = 0; i < 18; i++) {
      const x = 200 + i * 60, a = Math.sin(i * .7 + t * 1.5) * 90, hi = i === 9;
      const k = prog(t, S('s08') + i * .03, S('s08') + .3 + i * .03); if (k <= 0) continue;
      g += `<line x1="${x}" y1="${520 - a}" x2="${x}" y2="${520 + a}" stroke="${hi ? SUN : '#4c6ef5'}" stroke-width="${hi ? 14 : 8}" opacity="${k}" stroke-linecap="round"/>
        <circle cx="${x}" cy="${520 - a}" r="12" fill="${MINT}" opacity="${k}"/><circle cx="${x}" cy="${520 + a}" r="12" fill="${CORAL}" opacity="${k}"/>`;
    }
    const hk = back(prog(t, F('s08', .22), F('s08', .32)));
    if (hk > 0) g += `<g transform="translate(740 520) scale(${hk})"><circle r="70" fill="${SUN}" opacity=".25" filter="url(#glow)"/></g>${text('DEC2', 740, 300, { size: 70, fill: SUN, glow: SUN, op: clamp(hk) })}`;
    // Maus springt aus dem Bett
    const mk = prog(t, F('s08', .6), F('s08', .66));
    if (mk > 0) {
      const jump = Math.abs(Math.sin(prog(t, F('s08', .7), E('s08') + .5) * Math.PI * 2)) * 90;
      g += `<g transform="translate(1520 760)" opacity="${mk}"><rect x="-150" y="0" width="300" height="60" rx="16" fill="#8e4a5a"/><rect x="-150" y="-30" width="70" height="40" rx="14" fill="#f4efe6"/>
        <g transform="translate(20 ${-30 - jump})"><ellipse rx="56" ry="36" fill="#bfc6cf"/><circle cx="-44" cy="-30" r="22" fill="#bfc6cf"/><circle cx="-50" cy="-44" r="14" fill="#f3a7a0"/>
        <circle cx="-58" cy="-26" r="5" fill="${INK}"/><path d="M52 6 C 90 0, 100 -40, 130 -30" stroke="#bfc6cf" stroke-width="6" fill="none" stroke-linecap="round"/></g></g>
        ${text('LESS SLEEP TOO', 1520, 900, { size: 40, font: 'JetBrains Mono', weight: 800, fill: MINT, op: mk })}`;
    }
    s += `<g opacity="${out}">${g}</g>`;
  }
  return s;
}

// ---- s09–s10: Orexin-Spray ----
function monkey(x, y, s, o = {}) {
  const tired = o.tired ?? 1, F1 = '#8a5a34', F2 = '#e8c39a';
  const lid = lerp(1, .35, tired);
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <ellipse cx="0" cy="120" rx="90" ry="110" fill="${F1}"/><ellipse cx="0" cy="140" rx="54" ry="70" fill="${F2}"/>
    <circle cx="-86" cy="-10" r="34" fill="${F1}"/><circle cx="86" cy="-10" r="34" fill="${F1}"/><circle cx="-86" cy="-10" r="18" fill="${F2}"/><circle cx="86" cy="-10" r="18" fill="${F2}"/>
    <circle cx="0" cy="-20" r="88" fill="${F1}"/><path d="M-60 -10 C -60 -60, -6 -60, 0 -30 C 6 -60, 60 -60, 60 -10 C 60 40, 30 60, 0 60 C -30 60, -60 40, -60 -10 Z" fill="${F2}"/>
    <g transform="translate(0 -18) scale(1 ${lid})"><ellipse cx="-24" cy="0" rx="9" ry="11" fill="#1a1420"/><ellipse cx="24" cy="0" rx="9" ry="11" fill="#1a1420"/><circle cx="-21" cy="-3" r="3" fill="#fff"/><circle cx="27" cy="-3" r="3" fill="#fff"/></g>
    ${tired > .5 ? `<path d="M-38 2 Q -24 10 -10 2 M10 2 Q 24 10 38 2" stroke="#5a3a24" stroke-width="3" fill="none" opacity=".7"/>` : ''}
    <ellipse cx="-8" cy="16" rx="4" ry="3" fill="#5a3a24"/><ellipse cx="8" cy="16" rx="4" ry="3" fill="#5a3a24"/>
    <path d="M-16 34 Q 0 ${tired > .5 ? 28 : 44} 16 34" stroke="#5a3a24" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
}
function sceneSpray(t) {
  let s = bgGrad('sp', '#14233a', '#22364f') + grid(.03);
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#1a2535"/>`;
  s += tag('NORTH CAROLINA · 2007', 60, 70, prog(t, F('s09', .1), F('s09', .2)));
  const fade10 = ease(prog(t, S('s10') - .1, S('s10') + .4));
  // s09: müder Affe, Uhr, Spray
  if (fade10 < 1) {
    const awake = prog(t, F('s09', .85), E('s09') + .3);
    let g = monkey(700, 520, 1.3, { tired: 1 - awake * .8 });
    const clk = prog(t, F('s09', .2), F('s09', .28));
    if (clk > 0) g += `<g transform="translate(1250 260)" opacity="${clk}"><rect x="-150" y="-50" width="300" height="100" rx="14" fill="#0d0a12"/>${text('ALL NIGHT', 0, 2, { size: 44, font: 'JetBrains Mono', weight: 800, fill: CORAL })}</g>`;
    const sk = back(prog(t, F('s09', .62), F('s09', .7)));
    if (sk > 0) {
      const puff = pulse(t, F('s09', .86), .8);
      g += `<g transform="translate(${lerp(1300, 940, ease(prog(t, F('s09', .7), F('s09', .84))))} 560) rotate(-60) scale(${sk})"><rect x="-34" y="-20" width="68" height="150" rx="16" fill="#e6f2f8"/><rect x="-14" y="-60" width="28" height="44" rx="8" fill="#cfd8e0"/><rect x="-26" y="30" width="52" height="56" rx="6" fill="${MINT}"/>${text('OX', 0, 58, { size: 26, fill: '#06121c' })}</g>
        <circle cx="880" cy="530" r="${30 + puff * 40}" fill="#fff" opacity="${puff * .5}" filter="url(#soft)"/>`;
      g += text('OREXIN', 1300, 760, { size: 64, fill: MINT, glow: MINT, op: clamp(sk) });
    }
    s += `<g opacity="${1 - fade10}">${g}</g>`;
  }
  // s10: Balken
  if (fade10 > 0) {
    const bars = [['RESTED', 1, '#9fd3ff'], ['TIRED + SPRAY', .93, MINT]];
    bars.forEach(([lab, v, col], i) => {
      const k = easeOut(prog(t, F('s10', .15 + i * .2), F('s10', .45 + i * .2)));
      const x = 700 + i * 520, h = 520 * v * k;
      s += `<g opacity="${fade10}"><rect x="${x - 110}" y="${880 - h}" width="220" height="${h}" rx="18" fill="${col}"/>${text(lab, x, 940, { size: 36, font: 'JetBrains Mono', weight: 800, fill: '#fff' })}</g>`;
    });
    s += `<g opacity="${fade10}">${monkey(1220, 220, .55, { tired: 0 })}</g>`;
    s += stamp('ALMOST AS GOOD', 960, 200, prog(t, F('s10', .75), F('s10', .85)), MINT, -6, 56);
  }
  return s;
}

// ======================= DER HAKEN =======================
function sceneClean(t) {
  let s = bgGrad('cl', '#06121c', '#10283a') + grid(.035);
  // s11: Frage
  s += headline(['WHY NOT JUST', 'SWITCH IT OFF?'], 960, 420, t, S('s11') + .05, E('s11'), { size: 110 });
  if (t < S('s12') - .2) return s;
  s += tag('ROCHESTER · 2013', 60, 70, prog(t, S('s12') + .1, S('s12') + .5));
  const bk = back(prog(t, S('s12'), S('s12') + .5));
  s += `<g transform="translate(760 560) scale(${bk * 1.5})">${brainShape(0, 0, 1, '#f2a6b8', '#c97a8e')}</g>`;
  // Mint-Wellen spülen (s12) – Müll stapelt sich (s13)
  const wash = prog(t, F('s12', .55), F('s12', .65)) * (1 - prog(t, F('s13', .45), F('s13', .55)));
  for (let i = 0; i < 4; i++) { const ph = (t * .5 + i / 4) % 1; s += `<path d="M${lerp(420, 1100, ph)} 380 q 40 180 0 360" stroke="${MINT}" stroke-width="26" fill="none" opacity="${wash * Math.sin(ph * Math.PI) * .7}" stroke-linecap="round" filter="url(#glowS)"/>`; }
  const moonK = prog(t, F('s12', .2), F('s12', .3));
  if (moonK > 0) s += `<g opacity="${moonK * (1 - prog(t, F('s13', .45), F('s13', .55)))}">${moon(1500, 300, 80, '#0d1f2e')}${text('WHILE YOU SLEEP', 1500, 440, { size: 34, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee' })}</g>`;
  // Müllteilchen
  const R = rng(5), pile = prog(t, F('s13', .5), E('s13') + .6);
  for (let i = 0; i < 40; i++) {
    const x0 = 560 + R() * 400, y0 = 420 + R() * 260, ty = 720 - Math.floor(i / 10) * 26 + R() * 10, k = clamp(pile * 1.4 - i / 40);
    const outK = prog(t, F('s12', .6) + i * .02, F('s12', .9) + i * .02) * (1 - k);
    if (t < S('s13')) { if (outK < 1) s += `<circle cx="${lerp(x0, 1300, outK)}" cy="${y0}" r="9" fill="#a89a6a" opacity="${(1 - outK) * .9}"/>`; }
    else if (k > 0) s += `<circle cx="${lerp(x0, 600 + (i % 10) * 36, k)}" cy="${lerp(y0, ty, k)}" r="11" fill="${i % 3 ? '#a89a6a' : CORAL}" opacity=".95"/>`;
  }
  const ak = prog(t, F('s13', .05), F('s13', .15));
  if (ak > 0) s += card(1480, 480, 620, 170, ak, `${text('INCLUDING', -270, -34, { size: 26, font: 'JetBrains Mono', weight: 800, anchor: 'start', fill: CORAL, ls: 3 })}${text("Proteins linked", -270, 10, { size: 40, anchor: 'start', fill: '#fff' })}${text("to Alzheimer's", -270, 54, { size: 40, anchor: 'start', fill: '#fff' })}`, { stroke: CORAL });
  s += stamp('TRASH PILES UP', 1480, 760, prog(t, F('s13', .65), F('s13', .75)), CORAL, -8, 54);
  return s;
}
function sceneRecord(t) {
  let s = bgGrad('rc', '#2a2418', '#3a3020');
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#241e14"/>`;
  s += tag('SAN DIEGO · 1964', 60, 70, prog(t, F('s14', .45), F('s14', .55)), SUN);
  const tired = prog(t, S('s15'), F('s15', .5));
  const rk = prog(t, S('s14') - .3, S('s14') + .4);
  if (rk > 0) s += `<g opacity="${rk}">${person({ x: 560, neck: 500, s: 1, legs: 'stand', foot: 1000, hair: 'ben', hairCol: '#6b4a2e', skin: '#f2cfae', shirt: '#c9965a', collar: true, pants: '#3a3a4a', t,
    look: [8, tired * 6], mouth: t > F('s15', .2) ? 'open' : 'smile', brows: tired > .5 ? 'sad' : 'neutral', blink: lerp(blinkAt(t, 2), .4, tired), tilt: tired * 6 })}</g>
    ${text('RANDY GARDNER · 17', 560, 260, { size: 34, font: 'JetBrains Mono', weight: 800, fill: SUN, op: rk * (1 - tired) })}`;
  const hk = prog(t, F('s14', .6), F('s14', .7));
  if (hk > 0) {
    const hours = Math.round(264 * easeOut(prog(t, F('s14', .6), E('s14'))));
    s += counter(hours + ' HOURS', 1320, 360, 'AWAKE', hk, { size: 120, color: SUN });
    const dk = prog(t, F('s14', .8), F('s14', .88));
    if (dk > 0) for (let i = 0; i < 11; i++) { const k = back(prog(t, F('s14', .8) + i * .07, F('s14', .8) + i * .07 + .25)); if (k > 0) s += `<g transform="translate(${1020 + (i % 6) * 110} ${560 + Math.floor(i / 6) * 120}) scale(${k})"><rect x="-44" y="-44" width="88" height="88" rx="12" fill="#f4efe6"/><rect x="-44" y="-44" width="88" height="24" rx="12" fill="${CORAL}"/>${text(String(i + 1), 0, 12, { size: 40, fill: INK })}</g>`; }
  }
  // s15: Satz zerfällt
  const bk = inOut(t, F('s15', .15), F('s15', .22), F('s15', .55), F('s15', .6));
  if (bk > 0) {
    const words = ['I', 'went', 'to', 'the…', 'uh…'];
    s += `<g transform="translate(900 200) scale(${back(bk)})"><rect x="-260" y="-56" width="520" height="112" rx="40" fill="#fff"/>${words.map((w, i) => text(w, -210 + i * 100, 2 + (i > 2 ? Math.sin(t * 6 + i) * 8 : 0), { size: 38, fill: INK, op: i > 2 ? .5 : 1 })).join('')}</g>`;
  }
  // Ratten
  const ratK = prog(t, F('s15', .6), F('s15', .7));
  if (ratK > 0) {
    s += `<rect x="900" y="300" width="1000" height="650" fill="${'#2a2418'}" opacity="${ratK}"/>`;
    const grey = prog(t, F('s15', .8), E('s15'));
    s += `<g transform="translate(1400 620) scale(${back(ratK) * 1.6})" opacity="${lerp(1, .35, grey)}"><ellipse rx="80" ry="46" fill="#9aa0a8"/><circle cx="-70" cy="-30" r="30" fill="#9aa0a8"/><circle cx="-76" cy="-52" r="16" fill="#f3a7a0"/>
      <circle cx="-86" cy="-26" r="6" fill="${INK}"/><path d="M76 10 C 130 10, 140 -40, 180 -30" stroke="#9aa0a8" stroke-width="8" fill="none" stroke-linecap="round"/></g>
      ${text('WEEKS AWAKE', 1400, 820, { size: 44, font: 'JetBrains Mono', weight: 800, fill: CORAL, op: ratK })}`;
    s += stamp('DID NOT SURVIVE', 1400, 430, prog(t, F('s15', .82), F('s15', .9)), CORAL, -8, 50);
  }
  return s;
}

// ======================= 3 UHR NACHTS: SUPERMARKT =======================
function city(t, k = 1) {
  let s = bgGrad('cy', '#050a18', '#14203a');
  const R = rng(12);
  for (let i = 0; i < 40; i++) s += `<circle cx="${R() * W}" cy="${R() * 400}" r="${1.5 + R() * 2}" fill="#fff" opacity="${.3 + .4 * Math.sin(t * 2 + i) ** 2}"/>`;
  s += moon(1650, 170, 60, '#08101f');
  for (let i = 0; i < 14; i++) { const bx = i * 140 - 20, bh = 260 + R() * 340; s += `<rect x="${bx}" y="${FLOOR - bh}" width="130" height="${bh}" fill="${['#121a30', '#18223a', '#0f1628'][i % 3]}"/>`;
    for (let j = 0; j < bh / 60 - 1; j++) for (let c = 0; c < 3; c++) s += `<rect x="${bx + 16 + c * 38}" y="${FLOOR - bh + 24 + j * 60}" width="22" height="28" fill="${SUN}" opacity="${R() < .08 ? .5 : .04}"/>`; }
  // der eine helle Laden
  s += `<rect x="760" y="${FLOOR - 230}" width="400" height="230" fill="#e9f4ff" opacity="${k}"/><rect x="760" y="${FLOOR - 230}" width="400" height="230" fill="${MINT}" opacity="${.12 * k}" filter="url(#glow)"/>
    <rect x="740" y="${FLOOR - 290}" width="440" height="60" rx="8" fill="${CORAL}"/>${text('OPEN 24/7', 960, FLOOR - 258, { size: 38, font: 'JetBrains Mono', weight: 800, fill: '#fff' })}
    <rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#0a0e18"/>`;
  return s;
}
function shopInside(t) {
  let s = `<rect x="-400" y="-400" width="${W + 800}" height="${FLOOR + 400}" fill="#dfe9ee"/>`;
  for (let r = 0; r < 3; r++) { s += `<rect x="-100" y="${160 + r * 150}" width="${W + 200}" height="16" fill="#9aa6b2"/>`;
    for (let i = 0; i < 26; i++) s += `<rect x="${-80 + i * 78}" y="${100 + r * 150}" width="62" height="60" rx="6" fill="${[CORAL, SUN, '#4c6ef5', MINT, '#7b6cff'][(i + r) % 5]}" opacity=".85"/>`; }
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#b8c4cc"/><rect x="-400" y="${FLOOR - 10}" width="${W + 800}" height="12" fill="#9aa6b2"/>`;
  for (let i = 0; i < 4; i++) s += `<rect x="${200 + i * 460}" y="20" width="280" height="16" rx="8" fill="#fff"/><polygon points="${200 + i * 460},36 ${480 + i * 460},36 ${560 + i * 460},600 ${120 + i * 460},600" fill="#fff" opacity=".08"/>`;
  return s;
}
const CASH = { hair: 'short', hairCol: '#1a1420', skin: '#8d5a3c', shirt: '#2e8c62', pants: '#2b2b4a' };
function sceneMarket(t) {
  const inside = t > S('s17') - .2;
  if (!inside) {
    const z = ease(prog(t, F('s16', .55), E('s16') + .3));
    let s = `<g transform="${cam(lerp(1, 2.4, z), lerp(960, 960, z), lerp(540, FLOOR - 140, z))}">${city(t)}</g>`;
    s += tag('3:00 A.M.', 60, 70, prog(t, S('s16') + .2, S('s16') + .6), SUN);
    s += zzz(300, 420, t) + zzz(1400, 380, t + .4);
    return s;
  }
  const CX = 1260, MXp = 620, BY = 740;
  let w = shopInside(t);
  // Kassierer steht hinter dem Kassenband (Beine sichtbar unter dem Band)
  const wave = t > S('s17') && t < E('s17') + .4;
  w += person({ x: CX, neck: 540, s: 1, legs: 'stand', foot: 1000, ...CASH, t, look: t > S('s18') ? [-10, 2] : [-12, -2], mouth: wave ? 'grin' : 'smile', blink: blinkAt(t, 5),
    hL: [CX - 64, BY - 4], hR: wave ? [CX + 80, 440 + Math.sin(t * 12) * 18] : [CX + 64, BY - 4], front: (x, n) => `<rect x="${x - 34}" y="${n + 60}" width="68" height="28" rx="6" fill="#fff"/>${text('NIGHT', x, n + 75, { size: 18, font: 'JetBrains Mono', weight: 800, fill: '#2e8c62' })}` });
  w += `<rect x="880" y="${BY}" width="760" height="40" rx="8" fill="#3a4656"/><rect x="896" y="${BY + 4}" width="728" height="14" fill="#1c2433"/>
    <rect x="920" y="${BY + 40}" width="24" height="${FLOOR - BY - 50}" fill="#5f6b78"/><rect x="1580" y="${BY + 40}" width="24" height="${FLOOR - BY - 50}" fill="#5f6b78"/>
    <rect x="1500" y="${BY - 90}" width="120" height="90" rx="10" fill="#2b3654"/><rect x="1514" y="${BY - 78}" width="92" height="40" rx="4" fill="#0d1b2a"/>${text('0.49', 1560, BY - 57, { size: 26, font: 'JetBrains Mono', weight: 800, fill: MINT })}`;
  // Gurke auf dem Band
  const gk = prog(t, F('s18', .2), F('s18', .5));
  if (gk > 0) w += `<g transform="translate(${lerp(980, 1180, ease(gk))} ${BY - 14}) rotate(-6)"><ellipse rx="70" ry="18" fill="#3fae7a"/><ellipse cx="-20" cy="-6" rx="30" ry="5" fill="#7fd6a0" opacity=".6"/></g>`;
  // Maya mit Korb
  w += mayaStand(MXp, { look: [10, -2], mouth: t > S('s18') && t < E('s18') ? 'talk' : 'smile', blink: .7, hR: [MXp + 66, 690],
    item: (x, y) => `<g transform="translate(${x} ${y})"><path d="M-50 -10 Q 0 -70 50 -10" stroke="${CORAL}" stroke-width="8" fill="none"/><rect x="-60" y="-10" width="120" height="80" rx="8" fill="${CORAL}"/><rect x="-46" y="4" width="92" height="12" fill="#fff" opacity=".3"/></g>` }, t);
  w += bubble(CX - 40, 260, 'Hi, Maya!', inOut(t, F('s17', .55), F('s17', .7), E('s17') + .4, E('s17') + .7), { tail: -40, size: 42 });
  w += bubble(MXp + 60, 250, 'Same as yesterday, please.', inOut(t, S('s18') + .05, S('s18') + .35, E('s18') + .6, E('s18') + .9), { tail: -60, size: 38, maxW: 420 });
  let s = `<g transform="${cam(lerp(1.05, 1.0, ease(prog(t, S('s17'), S('s18')))), 960, 560)}">${w}</g>`;
  s += tag('WEEK 2', 60, 70, prog(t, S('s17') + .1, S('s17') + .5), SUN);
  return s;
}

// ======================= BESSER SCHLAFEN =======================
function sceneDolphin(t) {
  let s = bgGrad('dl', '#062436', '#0a3a52');
  for (let i = 0; i < 6; i++) { const y = 200 + i * 140; s += `<path d="M-100 ${y} Q 400 ${y - 30 + Math.sin(t + i) * 10} 960 ${y} T 2020 ${y}" stroke="#fff" stroke-width="3" fill="none" opacity=".05"/>`; }
  const out = ease(prog(t, S('s20') - .2, S('s20') + .4));
  if (out < 1) {
    const k = back(prog(t, S('s19') + .1, S('s19') + .6)), bob = Math.sin(t * 1.5) * 12;
    let g = `<g transform="translate(700 ${560 + bob}) scale(${k * 1.3})">
      <path d="M-250 10 C -200 -90, 40 -110, 170 -50 C 200 -36, 214 -20, 222 -8 L 300 2 C 310 6, 306 16, 296 18 L 214 26 C 120 80, -170 80, -250 10 Z" fill="#7fb3d6"/>
      <path d="M-230 26 C -120 70, 100 70, 210 28 L 290 16 C 200 20, 120 50, -230 26 Z" fill="#e6f2f8"/>
      <path d="M-40 -84 C -20 -120, 10 -140, 40 -136 C 20 -120, 14 -100, 20 -76 Z" fill="#6aa0c6"/>
      <path d="M-240 10 C -280 -20, -320 -50, -350 -44 C -330 -14, -330 30, -350 60 C -320 62, -280 36, -240 18 Z" fill="#6aa0c6"/>
      <path d="M20 40 C 30 70, 60 90, 90 92 C 70 70, 60 52, 60 40 Z" fill="#6aa0c6"/>
      <path d="M150 -40 Q 162 -32 174 -40" stroke="#0d1b2a" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M214 6 Q 250 18 290 10" stroke="#3a6a8a" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
    // Gehirnhälften
    const bk = back(prog(t, F('s19', .45), F('s19', .55)));
    if (bk > 0) g += `<g transform="translate(1400 460) scale(${bk})"><clipPath id="hl"><rect x="-200" y="-200" width="200" height="400"/></clipPath><clipPath id="hr"><rect x="0" y="-200" width="200" height="400"/></clipPath>
      <g clip-path="url(#hl)">${brainShape(0, 0, 1, '#2a3550', '#1a2440')}</g><g clip-path="url(#hr)">${brainShape(0, 0, 1, '#f2a6b8', '#c97a8e')}</g>
      <line x1="0" y1="-150" x2="0" y2="150" stroke="#fff" stroke-width="4" stroke-dasharray="10 10"/></g>
      ${text('ASLEEP', 1300, 680, { size: 36, font: 'JetBrains Mono', weight: 800, fill: '#9fb0d0', op: clamp(bk) })}${text('ON WATCH', 1520, 680, { size: 36, font: 'JetBrains Mono', weight: 800, fill: MINT, op: clamp(bk) })}
      ${zzz(1300, 300, t, bk)}`;
    s += `<g opacity="${1 - out}">${g}</g>`;
  }
  if (out > 0) {
    s += `<g opacity="${out}">${bgGrad('bs', '#06121c', '#10283a')}${grid(.035)}`;
    const m = ease(prog(t, F('s20', .45), F('s20', .65)));
    s += `<g transform="translate(960 420) scale(${1.6})"><g opacity="${1 - m}">${moon(0, 0, 120, '#0a1a26')}</g>
      <g opacity="${m}" transform="scale(${lerp(.6, 1, m)})"><circle r="120" fill="${MINT}" opacity=".18" filter="url(#glow)"/><circle r="110" fill="#10283a" stroke="${MINT}" stroke-width="10"/>
      <path d="M0 0 L0 -110 A 110 110 0 0 1 95 55 Z" fill="${MINT}" opacity=".35"/><line x1="0" y1="0" x2="0" y2="-70" stroke="#fff" stroke-width="10" stroke-linecap="round"/><circle r="10" fill="#fff"/></g></g>`;
    s += stamp('NOT NO SLEEP', 960, 820, inOut(t, F('s20', .2), F('s20', .28), F('s20', .5), F('s20', .55)), CORAL, -6, 56);
    s += headline(['BETTER SLEEP,', 'IN LESS TIME'], 960, 780, t, F('s20', .58), E('s20') + 5, { size: 76 });
    s += '</g>';
  }
  return s;
}

// ======================= URTEIL =======================
function sceneVerdict(t) {
  let s = bgGrad('vd', '#06121c', '#10283a') + grid(.035);
  s += stamp('VERDICT', 960, 120, prog(t, S('s21'), S('s21') + .4), MINT, 0, 70);
  const rows = [
    [.06, .28, 'Sleep 1–2 hours less', 'MAYBE IN 20–30 YEARS', SUN],
    [.42, .52, 'Never sleep at all', 'PROBABLY NEVER', CORAL],
  ];
  rows.forEach(([a, b, what, verdict, col], i) => {
    const y = 340 + i * 240, k = prog(t, F('s21', a), F('s21', a) + .4);
    if (k <= 0) return;
    s += `<g opacity="${clamp(k * 2)}" transform="translate(${(1 - easeOut(k)) * -60} 0)"><rect x="140" y="${y - 80}" width="1640" height="160" rx="26" fill="#10283a" stroke="${col}" stroke-opacity=".5" stroke-width="4"/>
      <circle cx="230" cy="${y}" r="44" fill="${col}" opacity=".9"/>${text(String(i + 1), 230, y + 2, { size: 50, fill: '#06121c' })}
      ${text(what, 310, y + 2, { size: 50, anchor: 'start', fill: '#fff' })}</g>`;
    s += stamp(verdict, 1390, y, prog(t, F('s21', b), F('s21', b) + .3), col, -3, 36);
  });
  const nk = prog(t, F('s21', .62), F('s21', .7));
  if (nk > 0) s += `<g opacity="${nk}">${moon(470, 830, 46, '#0e2236')}${text('YOUR BRAIN NEEDS THE NIGHT SHIFT', 1000, 830, { size: 48, fill: MINT, glow: MINT })}</g>`;
  s += tag('OUR OWN ESTIMATE', 60, 1010, prog(t, F('s21', .86), F('s21', .92)), SUN);
  return s;
}

// ======================= AUSBLICK =======================
function sceneFuture(t) {
  const bossK = prog(t, F('s22', .7), F('s22', .76));
  let s = `<g transform="${cam(lerp(1.0, 1.08, prog(t, S('s22'), E('s22'))), 960, 540)}">${city(t, 1)}`;
  // Stadt wird hell (niemand schläft)
  const lit = prog(t, F('s22', .15), F('s22', .4));
  const R = rng(31);
  for (let i = 0; i < 60; i++) { const k = clamp(lit * 1.6 - i / 60); if (k > 0) s += `<rect x="${R() * W}" y="${FLOOR - 120 - R() * 440}" width="22" height="28" fill="${SUN}" opacity="${k * .8}"/>`; }
  s += '</g>';
  s += headline(['AND IF IT WORKS?'], 960, 200, t, S('s22') + .05, F('s22', .3), { size: 90, hl: 0 });
  s += text('CITIES THAT NEVER SLEEP', 960, 200, { size: 60, fill: '#fff', op: inOut(t, F('s22', .3), F('s22', .36), F('s22', .48), F('s22', .52)) });
  const ck = back(prog(t, F('s22', .5), F('s22', .58))) * (1 - bossK);
  if (ck > 0) s += `<g transform="translate(960 470) scale(${ck})"><rect x="-260" y="-110" width="520" height="220" rx="30" fill="#0d1b2a" stroke="${MINT}" stroke-width="6"/>${text('+8 H', 0, -10, { size: 110, fill: MINT, glow: MINT })}${text('EVERY SINGLE DAY', 0, 70, { size: 30, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee' })}</g>`;
  if (bossK > 0) {
    s += `<rect width="${W}" height="${H}" fill="#06121c" opacity="${bossK * .75}"/>`;
    const rub = Math.sin(t * 10) * 10;
    s += `<g opacity="${bossK}">${person({ x: 960, neck: 520, s: 1.05, legs: 'stand', foot: 1010, hair: 'dad', hairCol: '#4a3a30', skin: '#e8b48c', shirt: '#3a4a6a', collar: true, tie: CORAL, pants: '#2b2b4a', t,
      look: [0, 0], mouth: 'grin', brows: 'angry', blink: blinkAt(t, 1), age: .3, hL: [944 + rub, 690], hR: [976 + rub, 694] })}</g>`;
    s += `<g transform="translate(1440 360)" opacity="${bossK}"><rect x="-220" y="-60" width="440" height="120" rx="16" fill="#f4efe6"/>${text('NEW SHIFT: 24 H', 0, 3, { size: 44, font: 'JetBrains Mono', weight: 800, fill: INK })}</g>`;
  }
  return s;
}

// ======================= AUFLÖSUNG: DIE KATZE =======================
function scenePayoff(t) {
  const MX = 820;
  const sleep = prog(t, F('s25', .35), F('s25', .6));
  let w = livingRoom(t, { clock: '03:00' }) + sofaBack(MX);
  // s24: Katze starrt; s25: Katze tippt auf den Schalter, Maya schläft ein, Katze legt sich auf sie
  const catOnLap = prog(t, F('s25', .6), E('s25') + .3);
  const paw = inOut(t, F('s25', .02), F('s25', .2), F('s25', .32), F('s25', .42));
  w += mayaSit(MX, { look: sleep > 0 ? [0, 6] : t > S('s25') ? [14, -4] : [10, 2], mouth: sleep > 0 ? 'smile' : t > S('s25') ? 'o' : 'flat', brows: t > S('s25') && sleep <= 0 ? 'up' : 'neutral',
    blink: sleep > 0 ? lerp(1, .08, sleep) : blinkAt(t, 3), tilt: sleep * 8, sw: t > F('s25', .25) ? 0 : 1 }, t);
  if (sleep > 0) w += zzz(MX + 90, 300, t, sleep);
  // Katze: zuerst auf der Sofalehne, dann auf Mayas Schoß
  const cx = lerp(MX + 260, MX, ease(catOnLap)), cy = lerp(SEATY - 160, SEATY + 90, ease(catOnLap)) - Math.sin(catOnLap * Math.PI) * 120;
  const ck = prog(t, S('s24') - .4, S('s24') + .2);
  if (ck > 0) {
    w += `<g opacity="${ck}">${cat(cx, cy, catOnLap > .5 ? .62 : .9, { t, eyes: catOnLap >= 1 ? 'closed' : t < S('s25') ? 'narrow' : 'open' })}</g>`;
    // Pfote zum Schalter
    if (paw > 0) w += `<path d="M${MX + 230} ${SEATY - 230} Q ${MX + 160} ${SEATY - 350} ${lerp(MX + 200, MX + 54, paw)} ${lerp(SEATY - 290, SEATY - 270, paw)}" stroke="${CAT}" stroke-width="22" fill="none" stroke-linecap="round"/><circle cx="${lerp(MX + 200, MX + 54, paw)}" cy="${lerp(SEATY - 290, SEATY - 270, paw)}" r="16" fill="#f6d3a2"/>`;
  }
  // 16 Stunden
  const hk = inOut(t, F('s24', .1), F('s24', .2), F('s24', .5), F('s24', .58));
  if (hk > 0) w += counter('16 H', 1500, 720, 'CAT SLEEP · PER DAY', hk, { size: 120, color: SUN });
  const bk = inOut(t, F('s24', .6), F('s24', .7), E('s24') + .2, S('s25') + .2);
  if (bk > 0) w += `<g opacity="${bk}">${text('WARMEST BED IN THE FLAT', 1450, 700, { size: 40, fill: SUN, glow: SUN })}</g><path d="M1300 740 Q 1100 800 ${MX + 80} ${SEATY - 20}" stroke="${SUN}" stroke-width="5" stroke-dasharray="12 10" fill="none" opacity="${bk}"/>`;
  const zoom = ease(prog(t, S('s25'), F('s25', .3))) * (1 - ease(prog(t, F('s25', .8), E('s25') + .8)) * .5);
  let s = `<g transform="${cam(lerp(1.0, 1.5, zoom), lerp(960, MX + 80, zoom), lerp(540, 420, zoom))}">${w}</g>`;
  s += headline(['THE ONE WHO', 'HATES THE SWITCH'], 960, 180, t, S('s23') + .1, E('s23') + .2, { size: 80 });
  if (t < S('s24') - .3) s = `${bgGrad('pq', '#06121c', '#10283a')}${grid(.04)}${headline(['THE ONE WHO', 'HATES THE SWITCH'], 960, 220, t, S('s23') - .4, E('s23') + 5, { size: 80 })}`;
  return s;
}

// ======================= SCHLUSS =======================
function sceneOutro(t) {
  let s = bgGrad('ot', '#06121c', '#10283a') + grid(.035);
  const toNext = ease(prog(t, S('s27') - .3, S('s27') + .4));
  const pk = back(prog(t, S('s26') - 1, S('s26') - .4)) * (1 - toNext);
  if (pk > 0) {
    s += `<g transform="translate(700 560) rotate(-3) scale(${pk})"><rect x="-330" y="-430" width="660" height="860" rx="10" fill="#f4efe6"/>
      ${text('PATENT FUTURE', 0, -370, { size: 46, fill: INK, ls: 4 })}${text('FILE 003 · THE SLEEP SWITCH', 0, -320, { size: 28, font: 'JetBrains Mono', weight: 800, fill: '#555' })}
      <line x1="-280" y1="-290" x2="280" y2="-290" stroke="#999" stroke-width="3"/>
      <g transform="translate(0 -20)">${moon(-40, 0, 150, '#f4efe6', SUN)}<g transform="translate(130 -40)"><circle r="40" fill="#1c2b3c" stroke="${MINT}" stroke-width="6"/><rect x="-8" y="-24" width="16" height="28" rx="6" fill="${MINT}"/></g></g>
      ${Array.from({ length: 4 }, (_, i) => `<rect x="-280" y="${280 + i * 34}" width="${560 - (i % 2) * 140}" height="12" rx="6" fill="#c9c2b6"/>`).join('')}</g>`;
    s += `<g opacity="${1 - toNext}">${stamp('PENDING', 720, 640, prog(t, F('s26', .2), F('s26', .28)), CORAL, -12, 80)}</g>`;
  }
  s += `<g opacity="${1 - toNext}">${headline(['WHAT WOULD YOU DO', 'WITH 8 EXTRA HOURS?'], 1420, 420, t, F('s26', .4), E('s26') + 5, { size: 64 })}</g>`;
  const ck = back(prog(t, F('s26', .74), F('s26', .82))) * (1 - toNext);
  if (ck > 0) s += `<g transform="translate(1420 700) scale(${ck})"><rect x="-260" y="-60" width="520" height="120" rx="60" fill="#fff"/><path d="M-190 50 L-210 100 L-150 56 Z" fill="#fff"/>${text('Tell us in the comments', 0, 2, { size: 38, fill: INK })}</g>`;
  if (toNext > 0) {
    const k2 = back(prog(t, S('s27'), S('s27') + .6));
    const glow = .6 + .4 * Math.sin(t * 4);
    s += `<g transform="translate(600 540) scale(${k2})"><circle r="300" fill="${CORAL}" opacity="${glow * .1}" filter="url(#glow)"/>
      ${brainShape(0, -20, 1.1, '#f2a6b8', '#c97a8e')}
      <g transform="translate(150 150)"><rect x="-120" y="-50" width="240" height="100" rx="24" fill="${CORAL}"/>${text('DELETE', 0, 3, { size: 44, fill: '#fff' })}</g></g>`;
    s += headline(['NEXT TIME:', 'DELETE ONE MEMORY', 'FOREVER?'], 1360, 300, t, S('s27') + .1, E('s27') + 5, { size: 64, hl: 1 });
    const sb = back(prog(t, F('s27', .62), F('s27', .72)));
    const click = pulse(t, F('s27', .85), .4);
    if (sb > 0) s += `<g transform="translate(1360 720) scale(${sb * (1 - click * .08)})"><rect x="-250" y="-60" width="500" height="120" rx="60" fill="${click > 0 || t > F('s27', .9) ? '#555' : CORAL}"/>${text(t > F('s27', .9) ? 'SUBSCRIBED ✓' : 'SUBSCRIBE', 0, 3, { size: 48, fill: '#fff' })}</g>
      <g transform="translate(${lerp(1700, 1420, ease(prog(t, F('s27', .7), F('s27', .84))))} ${lerp(950, 760, ease(prog(t, F('s27', .7), F('s27', .84))))})"><path d="M0 0 L0 60 L16 46 L28 72 L40 66 L28 42 L48 42 Z" fill="#fff" stroke="${INK}" stroke-width="4"/></g>`;
  }
  return s;
}

// ======================= ABLAUF =======================
const SCENES = [
  ['s01', 's03', sceneNights], ['s04', 's04', sceneHook], ['s05', 's05', sceneTitle], ['s06', 's06', sceneLife],
  ['s07', 's08', sceneGene], ['s09', 's10', sceneSpray], ['s11', 's13', sceneClean], ['s14', 's15', sceneRecord],
  ['s16', 's18', sceneMarket], ['s19', 's20', sceneDolphin], ['s21', 's21', sceneVerdict], ['s22', 's22', sceneFuture],
  ['s23', 's25', scenePayoff], ['s26', 's27', sceneOutro],
];
let CUTS = [];
function buildCuts() {
  CUTS = SCENES.map(([a, b, fn], i) => {
    const start = i === 0 ? 0 : (E(SCENES[i - 1][1]) + S(a)) / 2;
    const end = i === SCENES.length - 1 ? TL.duration : (E(b) + S(SCENES[i + 1][0])) / 2;
    return { start, end, fn };
  });
}

// Katzenkörbchen (roter Faden) – Bildschirmkoordinaten
function basketCard(t) {
  const born = F('s04', .5), park = F('s04', .97), back0 = S('s23'), gone = S('s24') - .2;
  if (t < born || t > gone) return '';
  let x, y, sc;
  if (t < park) { const k = ease(prog(t, born + .9, park)); x = lerp(1240, 1790, k); y = lerp(600, 120, k); sc = lerp(1.6, .65, k) * back(prog(t, born, born + .4)); }
  else if (t < back0) { x = 1790; y = 120; sc = .65 * (1 + .05 * pulse((t - park) % 9, 0, .6)); }
  else { const k = ease(prog(t, back0, back0 + 1)); x = lerp(1790, 960, k); y = lerp(120, 620, k); sc = lerp(.65, 1.7, k); }
  const fade = 1 - prog(t, gone - .4, gone);
  const glow = t > back0 ? .6 + .4 * Math.sin(t * 4) : 0;
  return `<g transform="translate(${x} ${y}) scale(${sc})" opacity="${fade}">${basket(0, 0, 1, glow)}</g>`;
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
  L.push([F('s01', .4), 'click'], [F('s01', .45), 'power']);
  L.push([S('s02') + .05, 'tick'], [S('s02') + .6, 'tick'], [S('s02') + 1.1, 'tick'], [S('s02') + 1.6, 'jingle'], [F('s02', .45), 'swish'], [F('s02', .55), 'pop'], [F('s02', .62), 'pop'], [F('s02', .8), 'tick']);
  L.push([F('s04', .5), 'pop'], [F('s04', .95), 'swish']);
  L.push([S('s05') + .1, 'boom'], [F('s05', .64), 'glitch']);
  L.push([F('s06', .3), 'swish'], [F('s06', .6), 'chime_low'], [F('s06', .7), 'count']);
  L.push([F('s07', .4), 'pop'], [F('s07', .75), 'tick2']);
  L.push([S('s08'), 'scan'], [F('s08', .22), 'chime_low'], [F('s08', .7), 'pop'], [F('s08', .82), 'pop']);
  L.push([F('s09', .2), 'tick'], [F('s09', .62), 'pop'], [F('s09', .86), 'pop'], [F('s09', .9), 'chime_low']);
  L.push([F('s10', .15), 'count'], [F('s10', .35), 'count'], [F('s10', .75), 'stamp']);
  L.push([S('s12'), 'pop'], [F('s12', .55), 'glug']);
  L.push([F('s13', .05), 'pop'], [F('s13', .5), 'warn'], [F('s13', .65), 'stamp']);
  L.push([F('s14', .45), 'pop'], [F('s14', .6), 'count']);
  for (let i = 0; i < 11; i++) L.push([F('s14', .8) + i * .07, 'tick2']);
  L.push([F('s15', .15), 'pop'], [F('s15', .6), 'warn'], [F('s15', .82), 'stamp']);
  L.push([F('s16', .55), 'whoosh'], [F('s17', .55), 'jingle'], [F('s18', .2), 'scan'], [F('s18', .5), 'blip']);
  L.push([F('s19', .45), 'pop'], [F('s20', .2), 'stamp'], [F('s20', .45), 'chime_low']);
  L.push([S('s21'), 'stamp'], [F('s21', .28), 'stamp'], [F('s21', .52), 'stamp'], [F('s21', .62), 'chime_low']);
  L.push([F('s22', .15), 'tick'], [F('s22', .22), 'tick'], [F('s22', .29), 'tick'], [F('s22', .36), 'jingle'], [F('s22', .5), 'pop'], [F('s22', .7), 'stamp']);
  L.push([S('s23') + .1, 'swish'], [F('s23', .75), 'chime_low']);
  L.push([F('s24', .1), 'count'], [F('s24', .6), 'pop']);
  L.push([F('s25', .25), 'click'], [F('s25', .3), 'power'], [E('s25') + .3, 'pop'], [E('s25') + .6, 'chime_low']);
  L.push([F('s26', .2), 'stamp'], [F('s27', .85), 'click']);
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
  ${basketCard(t)}
  <rect width="${W}" height="${H}" fill="url(#vig)"/>
  <rect width="${W}" height="${H}" fill="#000" opacity="${Math.max(dip * .85, fadeIn, fadeOut)}"/>`;
}

function init(tl) { setTimeline(tl); buildCuts(); window.SFX = sfxList(); window.DURATION = TL.duration; }
