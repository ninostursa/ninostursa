/* Szenen für "Patent Future – File 009: The Organ Printer". Gerüst (Räume, Titel, Urteil, Schluss, render) in common.js. */

const SAM = { hair: 'short', hairCol: '#8a8580', skin: '#e8bc98', shirt: '#c97a3a', pants: '#2b3a4a', age: .4 };
const DOC = { hair: 'long', hairCol: '#2a1a14', skin: '#c98e6a', shirt: '#f4f8fa', pants: '#4a6a8a' };
const QUEUE = [
  { hair: 'pony', hairCol: '#5a3a1a', skin: '#f0caa8', shirt: '#4c6ef5', pants: '#2b2b3a' },
  { hair: 'old', hairCol: '#d8d8d8', skin: '#e8bc98', shirt: '#3fae7a', pants: '#3a3a4a' },
  { hair: 'ben', hairCol: '#1a1420', skin: '#8a5a3a', shirt: '#f3a7c0', pants: '#2b2b3a' },
  { hair: 'mom', hairCol: '#b05a2a', skin: '#f2d0b0', shirt: SUN, pants: '#4a4a5a' },
  { hair: 'dad', hairCol: '#3a2a1a', skin: '#d8a07a', shirt: '#9a6ac8', pants: '#2b2b3a' },
  { hair: 'lily', hairCol: '#e0b860', skin: '#f2d6bc', shirt: MINT, pants: '#5a7aa8' },
];

const heartPath = 'M0 60 C -40 30, -110 -10, -90 -60 C -75 -100, -20 -100, 0 -60 C 20 -100, 75 -100, 90 -60 C 110 -10, 40 30, 0 60 Z';
const heart = (x, y, s, col = CORAL, beat = 0) => `<g transform="translate(${x} ${y}) scale(${s * (1 + beat)})"><path d="${heartPath}" fill="${col}"/><path d="M-50 -60 Q -60 -30 -40 -10" stroke="#fff" stroke-width="8" fill="none" opacity=".5" stroke-linecap="round"/></g>`;
// Pager (roter Faden): Bildschirm mit Text, blink = Lämpchen
function pager(x, y, s, o = {}) {
  const { msg = 'NO MATCH', col = '#9fe8ff', blink = 0, glow = 0 } = o;
  return `<g transform="translate(${x} ${y}) scale(${s})">${glow ? `<circle r="200" fill="${col}" opacity="${.2 * glow}" filter="url(#glow)"/>` : ''}
    <rect x="-110" y="-70" width="220" height="140" rx="22" fill="#2a2f3a"/><rect x="-90" y="-50" width="150" height="70" rx="8" fill="${col}" opacity=".9"/>
    ${text(msg, -15, -14, { size: msg.length > 8 ? 18 : 24, font: 'JetBrains Mono', weight: 800, fill: '#06121c' })}
    <circle cx="86" cy="-30" r="12" fill="${blink > 0 ? CORAL : '#553'}"/><rect x="-60" y="36" width="40" height="16" rx="6" fill="#4a505c"/><rect x="0" y="36" width="40" height="16" rx="6" fill="#4a505c"/></g>`;
}
// Bioprinter: Glasgehäuse, Düse fährt, Organ wächst (fill 0..1)
function bioprinter(x, y, s, t, fill = .6, o = {}) {
  const { screen = '', organ = 'heart' } = o;
  let g = `<rect x="-260" y="-300" width="520" height="560" rx="30" fill="#dfe6ee"/><rect x="-230" y="-250" width="460" height="400" rx="16" fill="#cfe8f0" opacity=".55"/>
    <rect x="-230" y="-250" width="460" height="14" fill="#9aa6b0"/>`;
  const nx = Math.sin(t * 3) * 90;
  g += `<rect x="${nx - 30}" y="-236" width="60" height="70" rx="10" fill="#7a8a96"/><path d="M${nx} -166 L${nx} -136" stroke="#7a8a96" stroke-width="10"/><circle cx="${nx}" cy="-128" r="6" fill="${CORAL}"/>`;
  g += `<clipPath id="org${organ}"><rect x="-200" y="${100 - 240 * fill}" width="400" height="${240 * fill + 20}"/></clipPath>`;
  g += `<g clip-path="url(#org${organ})">${organ === 'heart' ? heart(0, 10, 1.2) : `<path d="M-120 40 Q -140 -60 -20 -70 Q 120 -80 130 -20 Q 120 50 -120 40 Z" fill="#a0463a"/>`}</g>`;
  g += `<rect x="-160" y="100" width="320" height="20" rx="8" fill="#9aa6b0"/><rect x="-260" y="160" width="520" height="100" rx="20" fill="#c8d2da"/>`;
  if (screen) g += `<rect x="-200" y="175" width="400" height="70" rx="10" fill="#1c3550"/>${text(screen, 0, 212, { size: 32, font: 'JetBrains Mono', weight: 800, fill: MINT })}`;
  return `<g transform="translate(${x} ${y}) scale(${s})">${g}</g>`;
}
const ear = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M20 -110 C -70 -110, -90 -20, -60 30 C -40 60, -50 100, -10 110 C 30 115, 40 80, 30 50 C 80 20, 90 -110, 20 -110 Z" fill="#f2c8a8" stroke="#d8a080" stroke-width="8"/><path d="M10 -70 C -30 -70, -40 -20, -20 10 C 0 30, 20 10, 10 -10" stroke="#d8a080" stroke-width="10" fill="none"/></g>`;
const bunny = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="-30" cy="-120" rx="22" ry="70" fill="#e8e0d8"/><ellipse cx="30" cy="-120" rx="22" ry="70" fill="#e8e0d8"/><circle cx="0" cy="-20" r="70" fill="#f4eee8"/><circle cx="-24" cy="-30" r="8" fill="${INK}"/><circle cx="24" cy="-30" r="8" fill="${INK}"/><ellipse cx="0" cy="-6" rx="10" ry="7" fill="${PINK}"/><ellipse cx="0" cy="90" rx="90" ry="70" fill="#f4eee8"/></g>`;

// ======================= s01–s03 =======================
function sceneIntro(t) {
  const X = 820, talk = t > S('s03') - .2;
  let w = livingRoom(t, { day: true }) + sofaBack(X) + sofaSeat(X);
  w += sitter(SAM, X, { look: talk ? [0, 2] : t > S('s02') ? [4, 8] : [2, 4], mouth: talk && t < E('s03') ? 'talk' : 'sad', brows: 'sad', blink: blinkAt(t, 3),
    item: (x, y) => pager(x - 20, y - 20, .4, { msg: 'NO MATCH' }) }, t);
  w += sofaFront(X);
  let s = `<g transform="${cam(talk ? 1.3 : lerp(1.15, 1.0, ease(prog(t, 0, S('s01') + 2))), talk ? 840 : 960, talk ? 560 : 580)}">${w}</g>`;
  const hk = prog(t, F('s01', .3), F('s01', .4)) * (1 - prog(t, S('s02') - .3, S('s02')));
  if (hk > 0) { s += `<g opacity="${hk}"><rect x="900" y="120" width="380" height="140" rx="20" fill="#08121b" opacity=".85"/>`;
    for (let i = 0; i < 30; i++) { const ph = (i * 12 + t * 120) % 360, h = ph > 150 && ph < 170 ? -50 : ph > 170 && ph < 185 ? 30 : 0; s += `<path d="M${920 + i * 11} 190 l11 ${h}" stroke="${CORAL}" stroke-width="5"/>`; }
    s += `${text('TIRED HEART', 1090, 240, { size: 26, font: 'JetBrains Mono', weight: 800, fill: CORAL })}</g>`; }
  s += counter('2 YEARS', 1560, 280, 'WAITING', prog(t, F('s02', .7), F('s02', .8)) * (1 - prog(t, S('s03') - .3, S('s03'))), { size: 110, color: SUN });
  s += bubble(620, 240, 'Still nothing...', inOut(t, S('s03'), S('s03') + .25, E('s03') + .7, E('s03') + 1), { tail: 100, size: 48 });
  return s;
}

function sceneHook(t) {
  let s = darkBg('hk');
  s += headline(['WHAT IF', "SAM DIDN'T HAVE TO WAIT?"], 960, 220, t, S('s04') + .1, F('s04', .2), { size: 90 });
  const pk = prog(t, F('s04', .2), F('s04', .28)), out = prog(t, F('s04', .55), F('s04', .6));
  if (pk > 0 && out < 1) {
    s += `<g opacity="${1 - out}">${bioprinter(960, 600, .9 * back(pk), t, prog(t, F('s04', .25), F('s04', .5)))}`;
    s += text('FROM HIS OWN CELLS', 960, 980, { size: 52, fill: MINT, op: prog(t, F('s04', .32), F('s04', .4)) }) + '</g>';
  }
  s += headline(['HOW CLOSE', 'ARE WE?'], 960, 360, t, F('s04', .6), F('s04', .72), { size: 120 });
  s += text('THE PAGER HAS ONE JOB LEFT', 960, 880, { size: 50, fill: '#fff', op: prog(t, F('s04', .75), F('s04', .8)) * (1 - prog(t, E('s04'), E('s04') + .3)) });
  return s;
}
function sceneTitle(t) { return titleScene(t, '009', 'THE ORGAN PRINTER', heart(1640, 860, 1.6) + heart(260, 240, .9)); }

// ======================= SCHON REAL =======================
function sceneReal(t) {
  let s = darkBg('rl');
  const seg = id => ease(prog(t, S(id) - .2, S(id) + .3));
  const k7 = seg('s07'), k8 = seg('s08'), k9 = seg('s09');
  if (k7 < 1) {
    let g = tag('USA · WAITING LIST', 60, 70, prog(t, S('s06') + .3, S('s06') + .7), SUN);
    g += counter('100,000+', 960, 330, 'PEOPLE WAITING FOR AN ORGAN', prog(t, F('s06', .2), F('s06', .3)), { size: 150, color: SUN });
    const n = Math.floor(prog(t, F('s06', .25), F('s06', .6)) * 60);
    for (let i = 0; i < n; i++) g += `<g transform="translate(${260 + (i % 20) * 70} ${560 + Math.floor(i / 20) * 90})"><circle cy="-22" r="14" fill="#9fb3c8"/><rect x="-16" y="-6" width="32" height="40" rx="12" fill="#9fb3c8"/></g>`;
    g += caption('~13 DIE EVERY DAY WHILE WAITING', prog(t, F('s06', .7), F('s06', .8)), CORAL, 920);
    s += `<g opacity="${1 - k7}">${g}</g>`;
  }
  if (k7 > 0 && k8 < 1) {
    let g = headline(['A 3D PRINTER...', 'WITH LIVING CELLS'], 960, 150, t, S('s07'), E('s07') + 3, { size: 76 });
    g += bioprinter(760, 620, .8 * back(prog(t, F('s07', .1), F('s07', .25))), t, prog(t, F('s07', .3), F('s07', 1)));
    const ck = prog(t, F('s07', .35), F('s07', .5));
    if (ck > 0) { g += `<g opacity="${ck}"><circle cx="1400" cy="600" r="170" fill="#10283a" stroke="${MINT}" stroke-width="6"/>`;
      const R = rng(9); for (let i = 0; i < 22; i++) { const a = R() * 6.28, r = R() * 130; g += `<circle cx="${1400 + Math.cos(a) * r}" cy="${600 + Math.sin(a) * r + Math.sin(t * 2 + i) * 4}" r="${12 + R() * 8}" fill="${CORAL}" opacity=".8"/><circle cx="${1400 + Math.cos(a) * r}" cy="${600 + Math.sin(a) * r + Math.sin(t * 2 + i) * 4}" r="5" fill="#7a1a2a"/>`; }
      g += text('LIVING CELLS', 1400, 830, { size: 40, font: 'JetBrains Mono', weight: 800, fill: MINT }) + '</g>'; }
    g += text('LAYER BY LAYER', 760, 1010, { size: 40, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee', op: prog(t, F('s07', .7), F('s07', .8)) });
    s += `<g opacity="${k7 * (1 - k8)}">${g}</g>`;
  }
  if (k8 > 0 && k9 < 1) {
    let g = tag('2019 · TEL AVIV UNIVERSITY', 60, 70, prog(t, S('s08'), S('s08') + .4), MINT);
    const hk = back(prog(t, F('s08', .15), F('s08', .3)));
    g += `<g transform="translate(640 560) scale(${hk})"><circle r="200" fill="${CORAL}" opacity=".12" filter="url(#glow)"/></g>${heart(640, 560, .9 * hk, CORAL, .04 * Math.max(0, Math.sin(t * 6)))}`;
    g += text('CHAMBERS ✓  BLOOD VESSELS ✓', 640, 860, { size: 40, font: 'JetBrains Mono', weight: 800, fill: MINT, op: prog(t, F('s08', .4), F('s08', .5)) });
    const bk = back(prog(t, F('s08', .7), F('s08', .8)));
    if (bk > 0) g += bunny(1380, 560, bk * 1.4) + heart(1380, 690, .35 * bk) + text('RABBIT-SIZED', 1380, 880, { size: 44, fill: SUN, op: clamp(bk) });
    s += `<g opacity="${k8 * (1 - k9)}">${g}</g>`;
  }
  if (k9 > 0) {
    let g = tag('2022 · USA · HUMAN TRIAL', 60, 70, prog(t, S('s09'), S('s09') + .4), SUN);
    g += person({ hair: 'long', hairCol: '#3a241a', skin: '#f2cfae', shirt: '#4c6ef5', pants: '#2b2b4a', x: 760, neck: 500, legs: 'stand', foot: 1000, t, look: [8, 0], mouth: 'smile', brows: 'up', blink: blinkAt(t, 3) });
    const ek = back(prog(t, F('s09', .3), F('s09', .4)));
    if (ek > 0) { g += `<circle cx="720" cy="430" r="40" fill="none" stroke="${SUN}" stroke-width="6" opacity="${clamp(ek)}"/><path d="M760 420 L1180 420" stroke="${SUN}" stroke-width="4" stroke-dasharray="12 10" opacity="${clamp(ek)}"/>`;
      g += `<g transform="translate(1340 460) scale(${ek})"><circle r="190" fill="#10283a" stroke="${SUN}" stroke-width="6"/>${ear(0, 0, 1.2)}</g>`; }
    g += text('PRINTED FROM HER OWN CELLS', 1340, 740, { size: 40, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee', op: prog(t, F('s09', .45), F('s09', .55)) });
    g += stamp('FIRST OF ITS KIND', 1340, 880, prog(t, F('s09', .7), F('s09', .8)), MINT, -5, 50);
    s += `<g opacity="${k9}">${g}</g>`;
  }
  return s;
}

// ======================= DER HAKEN =======================
function sceneCatch(t) {
  let s = darkBg('ct');
  if (t < S('s11') - .2) return s + headline(["SO WHY CAN'T SAM", 'GET ONE TODAY?'], 960, 420, t, S('s10') + .05, E('s10') + .2, { size: 100 });
  const seg = id => ease(prog(t, S(id) - .2, S(id) + .3));
  const k12 = seg('s12'), k13 = seg('s13');
  if (k12 < 1) {
    let g = headline(['A HEART IS', 'NOT JUST A SHAPE'], 960, 150, t, S('s11'), E('s11') + 3, { size: 80 });
    const vk = prog(t, F('s11', .15), F('s11', .45));
    g += heart(620, 600, 2.2, '#5a2a34');
    const R = rng(3);
    for (let i = 0; i < 16; i++) { let x = 620 + (R() - .5) * 60, y = 520, d = `M${x} ${y}`;
      for (let j = 0; j < 5; j++) { x += (R() - .5) * 90; y += 22 + R() * 20; d += ` L${x} ${y}`; }
      g += `<path d="${d}" stroke="${CORAL}" stroke-width="${4 - (i % 3)}" fill="none" stroke-dasharray="400" stroke-dashoffset="${400 * (1 - vk)}" opacity=".9"/>`; }
    const hk = prog(t, F('s11', .35), F('s11', .45));
    if (hk > 0) g += `<g opacity="${hk}"><path d="M1100 520 Q 1400 480 1700 540" stroke="#d8b070" stroke-width="10" fill="none"/>${text('A HAIR', 1700, 600, { size: 32, font: 'JetBrains Mono', weight: 800, fill: '#d8b070' })}
      <path d="M1100 640 Q 1400 600 1700 660" stroke="${CORAL}" stroke-width="2.5" fill="none"/>${text('A TINY VESSEL', 1660, 710, { size: 32, font: 'JetBrains Mono', weight: 800, fill: CORAL })}</g>`;
    g += caption("NOBODY CAN PRINT THAT... YET", prog(t, F('s11', .75), F('s11', .85)), SUN, 920);
    s += `<g opacity="${1 - k12}">${g}</g>`;
  }
  if (k12 > 0 && k13 < 1) {
    let g = headline(['ALL CELLS MUST', 'BEAT TOGETHER'], 960, 150, t, S('s12'), E('s12') + 3, { size: 80 });
    for (let i = 0; i < 24; i++) { const sync = prog(t, F('s12', .3), F('s12', .45)), ph = lerp(i * 1.3, 0, sync);
      const b = Math.max(0, Math.sin(t * 6 + ph)) * .25; g += `<circle cx="${520 + (i % 8) * 120}" cy="${420 + Math.floor(i / 8) * 120}" r="${36 * (1 + b)}" fill="${CORAL}" opacity=".85"/>`; }
    [['CONTRACT', '✓', MINT, .55], ['PUMP', '✗', CORAL, .75]].forEach(([l, m, col, f], i) => { const k = back(prog(t, F('s12', f), F('s12', f) + .08));
      if (k > 0) g += `<g transform="translate(${720 + i * 480} 840) scale(${k})"><rect x="-200" y="-56" width="400" height="112" rx="24" fill="#10283a" stroke="${col}" stroke-width="5"/>${text(l + ' ' + m, 0, 3, { size: 50, fill: col })}</g>`; });
    s += `<g opacity="${k12 * (1 - k13)}">${g}</g>`;
  }
  if (k13 > 0) {
    let g = tag('JANUARY 2026 · ARPA-H', 60, 70, prog(t, S('s13'), S('s13') + .4), MINT);
    g += headline(['THE MONEY', 'IS COMING'], 960, 150, t, S('s13') + .1, E('s13') + 3, { size: 80 });
    [['LIVER', '#a0463a', .3], ['KIDNEY', '#b05a4a', .42]].forEach(([l, col, f], i) => { const k = back(prog(t, F('s13', f), F('s13', f) + .1));
      if (k > 0) g += `<g transform="translate(${560 + i * 420} 560) scale(${k})"><circle r="150" fill="#10283a" stroke="${MINT}" stroke-width="5"/>${i === 0 ? `<path d="M-100 30 Q -120 -60 -10 -66 Q 110 -74 116 -16 Q 110 46 -100 30 Z" fill="${col}"/>` : `<path d="M20 -80 C -80 -90, -80 90, 20 80 C 60 76, 40 30, 20 0 C 40 -30, 60 -76, 20 -80 Z" fill="${col}"/>`}${text(l, 0, 200, { size: 40, fill: '#fff' })}</g>`; });
    g += counter('5 YEARS?', 1460, 560, 'PRINTED LIVER IN PEOPLE', prog(t, F('s13', .7), F('s13', .8)), { size: 100, color: SUN });
    s += `<g opacity="${k13}">${g}</g>`;
  }
  return s;
}

// ======================= LEBEN MIT DEM DRUCKER =======================
function sceneLife(t) {
  const SX = 560, DX = 1040, pct = Math.min(99, Math.floor(prog(t, S('s15') - .5, F('s15', .4)) * 99));
  const warn = t > F('s15', .5), plead = t > S('s16') - .2;
  let w = clinicRoom(t);
  w += bioprinter(1440, 730, .95, t, pct / 100, { screen: warn ? 'LOW INK ⚠' : pct ? pct + '%' : 'PRINTING' });
  w += stander(DOC, DX, { look: [10, -2], mouth: warn ? 'o' : 'flat', brows: warn ? 'worried' : 'neutral', blink: blinkAt(t, 4) }, t);
  w += stander(SAM, SX, { look: [10, 0], mouth: plead ? (t < E('s16') ? 'talk' : 'o') : 'smile', brows: plead ? 'worried' : 'up', blink: blinkAt(t, 3), sweat: plead ? (t * .6) % 1 : 0 }, t);
  let s = w;
  s += tag('A FEW YEARS FROM NOW', 60, 70, prog(t, S('s14') + .2, S('s14') + .6), SUN);
  if (warn) s += stamp('LOW INK', 1440, 330, prog(t, F('s15', .5), F('s15', .58)), CORAL, -6, 56);
  s += bubble(560, 250, 'Please... tell me you have more ink.', inOut(t, S('s16'), S('s16') + .3, E('s16') + .6, E('s16') + .9), { tail: 0, size: 40, maxW: 480 });
  return s;
}

// ======================= WER BEKOMMT ES ZUERST =======================
function queueFig(i, x, t, o = {}) { return person({ ...QUEUE[i % QUEUE.length], x, neck: 700, s: .6, legs: 'stand', foot: 1000, t, look: [10, 0], mouth: 'flat', brows: 'neutral', blink: blinkAt(t, i + 2), ...o }); }
function sceneWho(t) {
  let s = darkBg('wh');
  s += headline(['WHO GETS IT FIRST?'], 960, 140, t, S('s17') + .05, E('s17') + 3, { size: 80, hl: 0 });
  s += bioprinter(1620, 720, .55, t, 1);
  const go = prog(t, F('s17', .25), F('s17', .55)), pay = prog(t, F('s17', .62), F('s17', .7));
  for (let i = 0; i < 6; i++) {
    const served = go * 6 > i && pay === 0;
    const x = 280 + i * 190 + (served ? (go * 6 - i) * 600 : 0);
    if (x > 1500) continue;
    const happy = served;
    s += queueFig(i, x, t, { mouth: happy ? 'smile' : 'flat' });
  }
  if (pay > 0) { s += `<g transform="translate(1620 380) rotate(-6) scale(${back(pay)})"><path d="M-200 -70 L140 -70 L200 0 L140 70 L-200 70 Z" fill="${SUN}"/><circle cx="135" cy="0" r="14" fill="#06121c"/>${text('$$$$$$', -30, 4, { size: 64, fill: INK })}</g>`;
    s += caption('THE LINE JUST MOVES', prog(t, F('s17', .8), F('s17', .9)), CORAL, 1030); }
  else s += caption('THE WAITING LIST DISAPPEARS?', inOut(t, F('s17', .35), F('s17', .42), F('s17', .58), F('s17', .62)), MINT, 1030);
  return s;
}

function sceneVerdict(t) {
  return verdictScene(t, 's18', [[.04, .16, 'Printed ears and small tissues', 'IN HUMAN TRIALS', MINT], [.24, .36, 'A whole printed heart', '10+ YEARS AWAY', SUN]], ['THE RESEARCH IS REAL... AND FAST', .55]);
}

// ======================= AUFLÖSUNG =======================
function scenePayoff(t) {
  if (t < S('s20') - .2) return darkBg('pq') + headline(['THAT LITTLE', 'PAGER'], 960, 200, t, S('s19') - .3, E('s19') + 5, { size: 90 });
  const X = 820;
  if (t < S('s22') - .2) {
    const beep = t > F('s20', .72), reply = t > S('s21') - .2;
    let w = livingRoom(t, { day: true }) + sofaBack(X) + sofaSeat(X);
    w += sitter(SAM, X, { look: beep ? [4, 8] : [6, -4], mouth: reply ? (t < E('s21') ? 'talk' : 'smile') : beep ? 'o' : 'grin', brows: beep && !reply ? 'up' : 'neutral', blink: blinkAt(t, 3), age: .2,
      item: (x, y) => pager(x - 20, y - 20, .4, { msg: beep ? 'MATCH!' : 'NO MATCH', col: beep ? MINT : '#9fe8ff', blink: beep && Math.sin(t * 14) > 0 }) }, t);
    w += sofaFront(X);
    let s = `<g transform="${cam(1.2, 860, 580)}">${w}</g>`;
    const hk = prog(t, F('s20', .2), F('s20', .3)) * (1 - prog(t, F('s20', .65), F('s20', .7)));
    if (hk > 0) { s += `<g opacity="${hk}"><rect x="1100" y="200" width="380" height="140" rx="20" fill="#08121b" opacity=".85"/>`;
      for (let i = 0; i < 30; i++) { const ph = (i * 12 + t * 160) % 360, h = ph > 150 && ph < 170 ? -60 : ph > 170 && ph < 185 ? 40 : 0; s += `<path d="M${1120 + i * 11} 270 l11 ${h}" stroke="${MINT}" stroke-width="5"/>`; }
      s += text('NEW HEART ♥', 1290, 320, { size: 26, font: 'JetBrains Mono', weight: 800, fill: MINT }) + '</g>'; }
    if (beep) s += caption('BEEP. A DONOR HEART IS READY.', prog(t, F('s20', .75), F('s20', .85)) * (1 - prog(t, S('s21') - .3, S('s21'))), SUN, 160);
    s += bubble(1320, 260, "I'm good, thanks. Give it to the next person on the list.", inOut(t, S('s21'), S('s21') + .3, E('s21') + .8, E('s21') + 1.1), { tail: -160, size: 36, maxW: 520 });
    return s;
  }
  // s22: die Warteliste wird kürzer, die nächste Person bekommt das Spenderherz
  let s = darkBg('wl');
  const step = ease(prog(t, F('s22', .1), F('s22', .4)));
  s += heart(1640, 520, .7, CORAL, .05 * Math.max(0, Math.sin(t * 6)));
  for (let i = 0; i < 5; i++) { const x = 360 + i * 210 + (i === 0 ? step * 900 : -step * 210 * (i > 0 ? 1 : 0));
    s += queueFig(i + 1, x, t, { mouth: i === 0 && step > .8 ? 'grin' : 'smile', brows: 'up' }); }
  s += counter(String(Math.round(lerp(100000, 99999, step))).replace(/\B(?=(\d{3})+(?!\d))/g, ','), 960, 220, 'STILL WAITING', prog(t, F('s22', .3), F('s22', .4)), { size: 110, color: MINT });
  return s;
}
const PAYOFF = scenePayoff;

function dog(t) {
  return `<ellipse cx="0" cy="120" rx="170" ry="110" fill="#c9884a"/><circle cx="0" cy="-40" r="120" fill="#d89a5a"/><ellipse cx="-110" cy="-40" rx="40" ry="90" fill="#8a5a2a" transform="rotate(${15 + Math.sin(t * 4) * 6} -110 -40)"/><ellipse cx="110" cy="-40" rx="40" ry="90" fill="#8a5a2a" transform="rotate(${-15 - Math.sin(t * 4) * 6} 110 -40)"/>
    <circle cx="-40" cy="-60" r="14" fill="${INK}"/><circle cx="40" cy="-60" r="14" fill="${INK}"/><ellipse cx="0" cy="0" rx="34" ry="24" fill="${INK}"/><path d="M-30 30 Q 0 55 30 30" stroke="${INK}" stroke-width="8" fill="none"/>
    <g transform="translate(130 -190)"><rect x="-10" y="-50" width="180" height="100" rx="30" fill="#fff"/><path d="M10 40 L-20 80 L40 46 Z" fill="#fff"/>${text('?!', 80, 4, { size: 60, fill: INK })}</g>`;
}
function sceneOutro(t) {
  return outroScene(t, 's23', 's24', 'FILE 009 · THE ORGAN PRINTER', heart(0, -20, 1.6), ['WOULD YOU TRUST', 'A PRINTED HEART?'], ['NEXT TIME:', 'TALK TO', 'YOUR DOG?'], dog(t));
}

const SCENES = [
  ['s01', 's03', sceneIntro], ['s04', 's04', sceneHook], ['s05', 's05', sceneTitle], ['s06', 's09', sceneReal],
  ['s10', 's13', sceneCatch], ['s14', 's16', sceneLife], ['s17', 's17', sceneWho], ['s18', 's18', sceneVerdict],
  ['s19', 's22', scenePayoff], ['s23', 's24', sceneOutro],
];

// Roter Faden: der Pager, parkt oben rechts
function redThread(t) {
  const born = F('s04', .77), park = F('s04', .96), back0 = S('s19'), gone = S('s20') - .2;
  if (t < born || t > gone) return '';
  let x, y, sc;
  if (t < park) { const k = ease(prog(t, F('s04', .86), park)); x = lerp(960, 1780, k); y = lerp(600, 90, k); sc = lerp(1.6, .45, k) * back(prog(t, born, born + .4)); }
  else if (t < back0) { x = 1780; y = 90; sc = .45 * (1 + .06 * pulse((t - park) % 9, 0, .6)); }
  else { const k = ease(prog(t, back0, back0 + 1)); x = lerp(1780, 960, k); y = lerp(90, 600, k); sc = lerp(.45, 1.8, k); }
  return `<g opacity="${1 - prog(t, gone - .4, gone)}">${pager(x, y, sc, { glow: t > back0 ? .6 + .4 * Math.sin(t * 4) : 0 })}</g>`;
}

function sfxList() {
  const L = baseSfx();
  L.push([F('s01', .3), 'blip'], [F('s02', .7), 'count'], [S('s03'), 'pop']);
  L.push([S('s04') + .1, 'boom'], [F('s04', .2), 'power'], [F('s04', .32), 'chime_low'], [F('s04', .6), 'stamp'], [F('s04', .77), 'blip'], [F('s04', .96), 'swish']);
  L.push([F('s06', .2), 'count'], [F('s06', .7), 'warn']);
  L.push([F('s07', .1), 'pop'], [F('s07', .3), 'scan'], [F('s07', .35), 'pop'], [F('s08', .15), 'pop'], [F('s08', .4), 'chime_low'], [F('s08', .7), 'pop']);
  L.push([F('s09', .3), 'pop'], [F('s09', .7), 'stamp']);
  L.push([F('s11', .15), 'scan'], [F('s11', .75), 'warn'], [F('s12', .3), 'tick2'], [F('s12', .55), 'pop'], [F('s12', .75), 'warn']);
  L.push([F('s13', .3), 'pop'], [F('s13', .42), 'pop'], [F('s13', .7), 'count']);
  L.push([S('s14') + .5, 'power'], [F('s15', .5), 'warn'], [F('s15', .52), 'stamp']);
  L.push([F('s17', .25), 'whoosh'], [F('s17', .35), 'chime_low'], [F('s17', .62), 'stamp'], [F('s17', .8), 'warn']);
  L.push([S('s18'), 'stamp'], [F('s18', .16), 'stamp'], [F('s18', .36), 'stamp'], [F('s18', .55), 'chime_low']);
  L.push([S('s19'), 'swish'], [F('s19', .6), 'chime_low'], [F('s20', .2), 'chime_low']);
  for (let i = 0; i < 3; i++) L.push([F('s20', .72) + i * .3, 'blip']);
  L.push([F('s22', .1), 'whoosh'], [F('s22', .4), 'chime_low'], [F('s23', .15), 'stamp'], [F('s24', .85), 'click']);
  return L;
}
