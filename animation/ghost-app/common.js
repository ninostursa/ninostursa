/* Gemeinsames Gerüst für Patent-Future-Folgen ab File 007 (wird in jede Folge kopiert und vor scenes.js geladen).
 * Enthält: Kamera, Räume, Sofa, Figuren-Helfer, Kapitel-Banner, Schnitt-Logik und render().
 * Die Folge definiert in scenes.js: SCENES, PAYOFF (Szenenfunktion der Auflösung), redThread(t), sfxList(). */

const cam = (sc, fx, fy) => `translate(960 540) scale(${sc}) translate(${-fx} ${-fy})`;
const FLOOR = 990, SEATY = 780, TY = 700;
const PINK = '#f3a7c0', CREAM = '#fbf7f0';

// ---------- Figuren ----------
// Sitzend auf dem Sofa: Hände ruhen auf dem Schoß (bewährte Haltung)
function sitter(base, x, o, t) { const n = SEATY - 190; return person({ ...base, x, neck: n, legs: 'sit', lap: true, foot: FLOOR - 10, t, hL: [x - 46, n + 208], hR: [x + 46, n + 208], ...o }); }
// Stehend: ohne hL/hR hängen die Arme locker
function stander(base, x, o, t) { return person({ ...base, x, neck: 500, legs: 'stand', foot: 1000, t, ...o }); }
// Gegenstand seitlich halten (Kellner-Haltung: Ellbogen unten, Unterarm waagerecht nach außen)
const holdR = x => [x + 150, 606], holdL = x => [x - 150, 606];
const phone = (x, y, glow = 1, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-24" y="-44" width="48" height="88" rx="9" fill="#1b2430"/><rect x="-19" y="-37" width="38" height="70" rx="4" fill="#9fe8ff" opacity="${.45 + .45 * glow}"/></g>`;

// ---------- Räume ----------
function livingRoom(t, o = {}) {
  let s = bgGrad('lr', o.top || '#2a2440', o.bot || '#3d3456');
  for (let i = -2; i < 16; i++) s += `<rect x="${i * 140}" y="0" width="3" height="${FLOOR}" fill="#fff" opacity=".03"/>`;
  s += `<rect x="1320" y="150" width="380" height="380" rx="14" fill="#16122a"/><rect x="1336" y="166" width="348" height="348" rx="6" fill="${o.day ? '#9fd0f0' : '#1c2a50'}"/>`;
  if (!o.day) { const R = rng(5); for (let i = 0; i < 16; i++) s += `<circle cx="${1350 + R() * 320}" cy="${180 + R() * 300}" r="${1.5 + R() * 2}" fill="#fff" opacity="${.3 + .5 * Math.sin(t * 2 + i) ** 2}"/>`; }
  s += `<rect x="1504" y="166" width="10" height="348" fill="#16122a"/><rect x="1310" y="520" width="400" height="18" rx="6" fill="#4a3a5a"/>`;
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
// Sitzkissen hinter den Oberschenkeln (Schoß und Hände bleiben sichtbar), Armlehnen danach vor den Figuren
function sofaSeat(x, w = 620, c = ['#9a5262', '#6e3242']) {
  return `<rect x="${x - w / 2 + 40}" y="${SEATY - 6}" width="${w - 80}" height="78" rx="26" fill="${c[0]}"/><rect x="${x - w / 2 + 40}" y="${SEATY + 52}" width="${w - 80}" height="20" rx="10" fill="#000" opacity=".12"/>`;
}
function sofaFront(x, w = 620, c = ['#9a5262', '#6e3242']) {
  return `<rect x="${x - w / 2 - 40}" y="${SEATY - 120}" width="90" height="190" rx="40" fill="${c[1]}"/><rect x="${x + w / 2 - 50}" y="${SEATY - 120}" width="90" height="190" rx="40" fill="${c[1]}"/>`;
}
function clinicRoom(t) {
  let s = bgGrad('cl', '#dfeef0', '#eef6f6');
  for (let i = 0; i < 14; i++) s += `<rect x="${i * 140}" y="0" width="70" height="${FLOOR}" fill="#fff" opacity=".2"/>`;
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#9ab4b8"/><rect x="-400" y="${FLOOR - 12}" width="${W + 800}" height="14" fill="#7a969a"/>`;
  return s;
}
function kitchen(t) {
  let s = bgGrad('kt', '#f4e6cf', '#fbf1e0');
  for (let r = 0; r < 4; r++) for (let c = 0; c < 18; c++) s += `<rect x="${c * 110 + (r % 2) * 55 - 40}" y="${420 + r * 54}" width="106" height="50" fill="#fff" opacity=".35"/>`;
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#b08a64"/><rect x="-400" y="${FLOOR - 12}" width="${W + 800}" height="14" fill="#8a6a4a"/>`;
  return s;
}
function darkBg(id) { return bgGrad(id, '#06121c', '#10283a') + grid(.035); }
function caption(str, k, col = '#fff', y = 973) {
  if (k <= 0) return '';
  const w = str.length * 28 + 120;
  return `<g opacity="${k}"><rect x="${960 - w / 2}" y="${y - 43}" width="${w}" height="84" rx="14" fill="#08121b" opacity=".85"/>${text(str, 960, y, { size: 46, font: 'JetBrains Mono', weight: 800, fill: col })}</g>`;
}
// Dokument (z. B. Studie, Meldung) mit Kopfzeile
function docCard(x, y, k, head, lines, o = {}) {
  if (k <= 0) return '';
  const { rot = 0, w = 600, h = 600 } = o;
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${back(k)})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="10" fill="#fff"/>
    ${text(head, 0, -h / 2 + 70, { size: 34, font: 'JetBrains Mono', weight: 800, fill: '#556' })}<line x1="${-w / 2 + 50}" y1="${-h / 2 + 110}" x2="${w / 2 - 50}" y2="${-h / 2 + 110}" stroke="#ccc" stroke-width="3"/>
    ${lines.map((l, i) => text(l, 0, -h / 2 + 180 + i * 62, { size: 42, fill: INK, weight: 700 })).join('')}
    ${Array.from({ length: 3 }, (_, i) => `<rect x="${-w / 2 + 60}" y="${h / 2 - 170 + i * 46}" width="${w - 120 - (i % 2) * 120}" height="14" rx="7" fill="#d8d8d8"/>`).join('')}</g>`;
}

// ---------- Titel ----------
function titleScene(t, fileNo, title, deco = '') {
  const a = S('s05');
  let s = bgGrad('tbg', '#06121c', '#0e2a3a') + grid(.06);
  const scan = ((t - a) * 500) % (H + 200) - 100;
  s += `<rect x="0" y="${scan}" width="${W}" height="6" fill="${MINT}" opacity=".25" filter="url(#soft)"/>`;
  s += `<g opacity="${.2 * prog(t, a, a + 1)}">${deco}</g>`;
  const k1 = back(prog(t, a + .1, a + .5));
  s += `<g transform="translate(960 300) scale(${k1})" opacity="${clamp(k1)}"><rect x="-340" y="-56" width="680" height="112" rx="18" fill="none" stroke="${MINT}" stroke-width="6"/>${text('PATENT FUTURE', 0, 4, { size: 70, fill: MINT, ls: 6, glow: MINT })}</g>`;
  const k2 = prog(t, F('s05', .36), F('s05', .46));
  if (k2 > 0) { const str = ('FILE ' + fileNo).slice(0, Math.ceil(k2 * 8)); s += text(str, 960, 450, { size: 56, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee', ls: 10 }); }
  const k3 = prog(t, F('s05', .6), F('s05', .68));
  if (k3 > 0) {
    const g = 1 - prog(t, F('s05', .68), F('s05', .9));
    const jx = noise(t, 80, 1) * 14 * g, jy = noise(t, 70, 2) * 6 * g, sz = title.length > 14 ? 120 : 140;
    s += `<g transform="translate(960 640) scale(${lerp(1.3, 1, easeOut(k3))})" opacity="${k3}">
      ${text(title, jx, jy, { size: sz, fill: CORAL, op: .7 * g })}${text(title, -jx, -jy, { size: sz, fill: MINT, op: .7 * g })}
      ${text(title, 0, 0, { size: sz, fill: '#ffffff', glow: MINT })}</g>`;
  }
  return s;
}

// ---------- Urteil ----------
function verdictScene(t, id, rows, note) {
  let s = darkBg('vd');
  s += stamp('VERDICT', 960, 120, prog(t, S(id), S(id) + .4), MINT, 0, 70);
  rows.forEach(([a, b, what, verdict, col], i) => {
    const y = 340 + i * 240, k = prog(t, F(id, a), F(id, a) + .4);
    if (k <= 0) return;
    s += `<g opacity="${clamp(k * 2)}" transform="translate(${(1 - easeOut(k)) * -60} 0)"><rect x="140" y="${y - 80}" width="1640" height="160" rx="26" fill="#10283a" stroke="${col}" stroke-opacity=".5" stroke-width="4"/>
      <circle cx="230" cy="${y}" r="44" fill="${col}" opacity=".9"/>${text(String(i + 1), 230, y + 2, { size: 50, fill: '#06121c' })}
      ${text(what, 310, y + 2, { size: 46, anchor: 'start', fill: '#fff' })}</g>`;
    s += stamp(verdict, 1440, y, prog(t, F(id, b), F(id, b) + .3), col, -3, 28);
  });
  if (note) s += text(note[0], 960, 830, { size: 54, fill: SUN, glow: SUN, op: prog(t, F(id, note[1]), F(id, note[1]) + .1) });
  s += tag('OUR OWN ESTIMATE', 60, 1010, prog(t, F(id, .86), F(id, .92)), SUN);
  return s;
}

// ---------- Schluss: Stempel, Frage, Ankündigung ----------
function outroScene(t, idQ, idN, fileLabel, docInner, question, nextLines, nextArt) {
  let s = darkBg('ot');
  const toNext = ease(prog(t, S(idN) - .3, S(idN) + .4));
  const pk = back(prog(t, S(idQ) - 1, S(idQ) - .4)) * (1 - toNext);
  if (pk > 0) {
    s += `<g transform="translate(700 560) rotate(-3) scale(${pk})"><rect x="-330" y="-430" width="660" height="860" rx="10" fill="#f4efe6"/>
      ${text('PATENT FUTURE', 0, -370, { size: 46, fill: INK, ls: 4 })}${text(fileLabel, 0, -320, { size: 28, font: 'JetBrains Mono', weight: 800, fill: '#555' })}
      <line x1="-280" y1="-290" x2="280" y2="-290" stroke="#999" stroke-width="3"/>${docInner}
      ${Array.from({ length: 4 }, (_, i) => `<rect x="-280" y="${280 + i * 34}" width="${560 - (i % 2) * 140}" height="12" rx="6" fill="#c9c2b6"/>`).join('')}</g>`;
    s += `<g opacity="${1 - toNext}">${stamp('PENDING', 700, 880, prog(t, F(idQ, .15), F(idQ, .23)), CORAL, -12, 80)}</g>`;
  }
  s += `<g opacity="${1 - toNext}">${headline(question, 1420, 400, t, F(idQ, .3), E(idQ) + 5, { size: 64 })}</g>`;
  const ck = back(prog(t, F(idQ, .72), F(idQ, .8))) * (1 - toNext);
  if (ck > 0) s += `<g transform="translate(1420 700) scale(${ck})"><rect x="-260" y="-60" width="520" height="120" rx="60" fill="#fff"/><path d="M-190 50 L-210 100 L-150 56 Z" fill="#fff"/>${text('Tell us in the comments', 0, 2, { size: 38, fill: INK })}</g>`;
  if (toNext > 0) {
    const k2 = back(prog(t, S(idN), S(idN) + .6));
    s += `<g transform="translate(600 540)"><circle r="320" fill="${SUN}" opacity=".08" filter="url(#glow)"/></g><g transform="translate(600 540) scale(${k2})">${nextArt}</g>`;
    s += headline(nextLines, 1380, 300, t, S(idN) + .1, E(idN) + 5, { size: 64, hl: 2 });
    const sb = back(prog(t, F(idN, .62), F(idN, .72)));
    const click = pulse(t, F(idN, .85), .4);
    if (sb > 0) s += `<g transform="translate(1380 740) scale(${sb * (1 - click * .08)})"><rect x="-250" y="-60" width="500" height="120" rx="60" fill="${click > 0 || t > F(idN, .9) ? '#555' : CORAL}"/>${text(t > F(idN, .9) ? 'SUBSCRIBED ✓' : 'SUBSCRIBE', 0, 3, { size: 48, fill: '#fff' })}</g>
      <g transform="translate(${lerp(1700, 1440, ease(prog(t, F(idN, .7), F(idN, .84))))} ${lerp(970, 780, ease(prog(t, F(idN, .7), F(idN, .84))))})"><path d="M0 0 L0 60 L16 46 L28 72 L40 66 L28 42 L48 42 Z" fill="#fff" stroke="${INK}" stroke-width="4"/></g>`;
  }
  return s;
}

// ---------- Ablauf ----------
let CUTS = [];
function buildCuts() {
  const endOf = i => { const [, b, fn] = SCENES[i]; return i === SCENES.length - 1 ? TL.duration : fn === PAYOFF ? S(SCENES[i + 1][0]) - .5 : (E(b) + S(SCENES[i + 1][0])) / 2; };
  CUTS = SCENES.map(([a, b, fn], i) => ({ start: i === 0 ? 0 : endOf(i - 1), end: endOf(i), fn }));
}
function chapterBanner(t) {
  let s = '';
  Object.keys(TL.chapters).forEach((id, i) => {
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
// Grund-Soundeffekte für Schnitte und Kapitel
function baseSfx() {
  const L = [];
  CUTS.forEach((c, i) => { if (i > 0) L.push([c.start - .15, 'whoosh']); });
  Object.keys(TL.chapters).forEach(id => { if (id !== 's01') L.push([S(id) + .2, 'swish']); });
  L.push([S('s05') + .1, 'boom'], [F('s05', .62), 'glitch']);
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
  ${redThread(t)}
  <rect width="${W}" height="${H}" fill="url(#vig)"/>
  <rect width="${W}" height="${H}" fill="#000" opacity="${Math.max(dip * .85, fadeIn, fadeOut)}"/>`;
}
function init(tl) { setTimeline(tl); buildCuts(); window.SFX = sfxList(); window.DURATION = TL.duration; }
