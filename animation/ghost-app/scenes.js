/* Szenen für "Patent Future – File 007: The Ghost App". Gerüst (Räume, Titel, Urteil, Schluss, render) in common.js. */

const SOPHIE = { hair: 'pony', hairCol: '#3a241a', skin: '#f2cfae', shirt: '#c96a8a', pants: '#2b2b4a' };
const MOM = { hair: 'mom', hairCol: '#9a8a80', skin: '#efc8a8', shirt: '#7a9ac8', pants: '#2b2b4a', age: .3 };
const KMOM = { hair: 'mom', hairCol: '#1a1420', skin: '#f0d0b0', shirt: '#4a7a9a', pants: '#2b2b4a' };
const GHOST = '#8ff0ff';

// Handy-Bildschirm mit der KI-Mama (Video-Anruf). talk: Mund bewegt sich; paywall 0..1
function momScreen(x, y, sc, t, o = {}) {
  const { talk = false, msg = '', paywall = 0, mood = 'smile' } = o;
  let g = `<rect x="-215" y="-390" width="430" height="780" rx="54" fill="#1b2430" stroke="#dfe6ee" stroke-width="10"/>
    <clipPath id="scr"><rect x="-190" y="-360" width="380" height="720" rx="30"/></clipPath>
    <g clip-path="url(#scr)"><rect x="-190" y="-360" width="380" height="720" fill="#1c3550"/>
      <circle cx="0" cy="-60" r="220" fill="${GHOST}" opacity=".18" filter="url(#glow)"/>
      ${person({ ...MOM, x: 0, neck: 40, s: 1.6, legs: 'none', foot: 400, t, look: [0, 0], mouth: talk ? 'talk' : mood, brows: 'up', blink: blinkAt(t, 7) })}
      <rect x="-190" y="-360" width="380" height="80" fill="#0d1b2a" opacity=".85"/>${text('MOM ♥', -20, -318, { size: 36, fill: '#fff' })}<circle cx="120" cy="-318" r="10" fill="${MINT}"/>
      ${text('AI', 155, -318, { size: 24, font: 'JetBrains Mono', weight: 800, fill: MINT })}`;
  if (msg) g += `<rect x="-170" y="170" width="340" height="150" rx="24" fill="#fff" opacity=".95"/>${msg.split('|').map((l, i, a) => text(l, 0, 245 + (i - (a.length - 1) / 2) * 40, { size: 30, weight: 800, fill: INK })).join('')}`;
  if (paywall > 0) g += `<g opacity="${paywall}"><rect x="-190" y="-360" width="380" height="720" fill="#06121c" opacity=".82"/>
      <rect x="-30" y="-150" width="60" height="50" rx="8" fill="${SUN}"/><path d="M-20 -150 v-20 a20 20 0 0 1 40 0 v20" stroke="${SUN}" stroke-width="10" fill="none"/>
      ${text('FREE TRIAL', 0, -40, { size: 44, fill: '#fff' })}${text('ENDED', 0, 10, { size: 44, fill: CORAL })}
      <rect x="-150" y="90" width="300" height="84" rx="42" fill="${SUN}"/>${text('UPGRADE TO', 0, 116, { size: 22, font: 'JetBrains Mono', weight: 800, fill: '#5a4010' })}${text('PREMIUM', 0, 148, { size: 34, fill: INK })}</g>`;
  g += '</g>';
  return `<g transform="translate(${x} ${y}) scale(${sc})">${g}</g>`;
}
// Testphase-Abzeichen (roter Faden)
function trialBadge(x, y, sc, day, glow = 0) {
  return `<g transform="translate(${x} ${y}) scale(${sc})">${glow ? `<circle r="200" fill="${SUN}" opacity="${.2 * glow}" filter="url(#glow)"/>` : ''}
    <rect x="-170" y="-70" width="340" height="140" rx="26" fill="#0d1b2a" stroke="${SUN}" stroke-width="6"/>
    ${text('FREE TRIAL', 0, -26, { size: 34, font: 'JetBrains Mono', weight: 800, fill: SUN, ls: 3 })}
    ${text('DAY ' + day + ' / 7', 0, 28, { size: 48, fill: '#fff' })}
    <rect x="-130" y="52" width="260" height="8" rx="4" fill="#22384f"/><rect x="-130" y="52" width="${260 * day / 7}" height="8" rx="4" fill="${day >= 7 ? CORAL : SUN}"/></g>`;
}
function fern(x, y, s, t, wet = 0) {
  let g = `<path d="M-60 0 L60 0 L48 90 L-48 90 Z" fill="#c9714a"/><rect x="-66" y="-12" width="132" height="20" rx="8" fill="#b05a3a"/>`;
  if (wet > 0) g += `<ellipse cx="0" cy="-6" rx="${56 * Math.min(1, wet)}" ry="8" fill="#6fb8e8" opacity=".8"/>`;
  for (let i = 0; i < 9; i++) { const a = -150 + i * 15 + Math.sin(t * 1.5 + i) * 3, L = 150 + (i % 3) * 30;
    const ex = Math.cos(a * Math.PI / 180) * L, ey = Math.sin(a * Math.PI / 180) * L;
    g += `<path d="M0 -8 Q ${ex * .5} ${ey * .7 - 30} ${ex} ${ey}" stroke="#3f9a5a" stroke-width="8" fill="none" stroke-linecap="round"/>`;
    for (let j = 1; j < 6; j++) { const k = j / 6, px = ex * k, py = (ey * .7 - 30) * k * (2 - k) * .5 + ey * k * k * .5 - 8 * (1 - k);
      g += `<ellipse cx="${px}" cy="${py}" rx="16" ry="6" fill="#4fb86a" transform="rotate(${a + 60} ${px} ${py})"/>`; } }
  return `<g transform="translate(${x} ${y}) scale(${s})">${g}</g>`;
}
const wateringCan = (x, y, tilt = 0) => `<g transform="translate(${x} ${y}) rotate(${tilt})"><path d="M-10 -40 L70 -40 L60 30 L0 30 Z" fill="${MINT}"/><path d="M68 -20 L130 -60" stroke="${MINT}" stroke-width="12" stroke-linecap="round"/><path d="M-10 -40 Q -40 -10 -10 20" stroke="#3aa59a" stroke-width="10" fill="none"/></g>`;
const buzz = (x, y, t, k = 1) => k > 0 ? [1, 2].map(i => `<path d="M${x - 40 - i * 16} ${y - 20} q -10 20 0 40 M${x + 40 + i * 16} ${y - 20} q 10 20 0 40" stroke="#fff" stroke-width="5" fill="none" opacity="${k * (Math.sin(t * 30) > 0 ? .9 : .3)}" stroke-linecap="round"/>`).join('') : '';

// Wohnzimmer am Morgen mit Fensterbank und Farn
function sophieRoom(t, o = {}) {
  let s = livingRoom(t, { day: true, top: '#3a3450', bot: '#4d4466' });
  s += fern(1510, 500, .55, t, o.wet || 0);
  return s;
}

// ======================= s01–s03 =======================
function sceneIntro(t) {
  const X = 820, ph = t > S('s02') - .2 && t < S('s03') - .2;
  if (ph) {
    let s = darkBg('ph');
    s += momScreen(960, 560, 1.15, t, { talk: t > S('s02') && t < E('s02'), msg: t > F('s02', .1) ? 'Good morning,|sweetheart. Did you|sleep well?' : '' });
    return s;
  }
  const buzzK = t > F('s01', .7) && t < S('s02') ? 1 : 0, ask = t > S('s03') - .2;
  let w = sophieRoom(t) + sofaBack(X) + sofaSeat(X);
  w += sitter(SOPHIE, X, { look: ask ? [6, 8] : buzzK ? [4, 8] : [8, -4], mouth: ask ? (t < E('s03') ? 'o' : 'sad') : 'flat', brows: ask ? 'worried' : 'neutral', blink: blinkAt(t, 2),
    item: (x, y) => phone(x - 30, y - 30, buzzK || ask ? 1 : .2, -10) }, t);
  w += sofaFront(X);
  if (buzzK) w += buzz(X + 16, SEATY - 10, t);
  let s = `<g transform="${cam(ask ? 1.35 : lerp(1.15, 1.0, ease(prog(t, 0, S('s01') + 2))), ask ? 860 : 960, ask ? 560 : 580)}">${w}</g>`;
  s += tag('ONE YEAR LATER', 60, 70, prog(t, F('s01', .3), F('s01', .4)) * (1 - prog(t, S('s02') - .4, S('s02'))), SUN);
  s += bubble(640, 250, 'Mom?', inOut(t, S('s03'), S('s03') + .25, E('s03') + .7, E('s03') + 1), { tail: 100, size: 56 });
  return s;
}

// ---- s04 ----
function sceneHook(t) {
  let s = darkBg('hk');
  s += headline(['THIS IS', 'NOT A GHOST.'], 960, 300, t, S('s04') + .1, F('s04', .1), { size: 110 });
  s += headline(['IT IS', 'AN APP.'], 960, 300, t, F('s04', .12), F('s04', .22), { size: 110 });
  const ck = prog(t, F('s04', .22), F('s04', .3)), out = prog(t, F('s04', .45), F('s04', .5));
  if (ck > 0 && out < 1) {
    s += `<g opacity="${1 - out}">${momScreen(960, 560, .7 * back(ck), t, {})}`;
    [['HER VOICE', -560, -160], ['HER JOKES', -560, 140], ['“SWEETHEART”', 560, 0]].forEach(([l, dx, dy], i) => { const k = back(prog(t, F('s04', .24 + i * .05), F('s04', .3 + i * .05)));
      if (k > 0) s += `<g transform="translate(${960 + dx} ${560 + dy}) scale(${k})"><rect x="-${l.length * 15 + 30}" y="-40" width="${l.length * 30 + 60}" height="80" rx="40" fill="${[MINT, SUN, CORAL][i]}"/>${text(l, 0, 3, { size: 36, fill: '#08121b' })}</g>`; });
    s += '</g>';
  }
  s += headline(['HELP...', 'OR HURT?'], 960, 360, t, F('s04', .5), F('s04', .66), { size: 120 });
  s += text('THIS APP HAS A LITTLE SECRET', 960, 880, { size: 50, fill: '#fff', op: prog(t, F('s04', .7), F('s04', .76)) * (1 - prog(t, E('s04'), E('s04') + .3)) });
  return s;
}

function sceneTitle(t) { return titleScene(t, '007', 'THE GHOST APP', `<circle cx="1640" cy="860" r="170" fill="${GHOST}"/><circle cx="260" cy="240" r="110" fill="${GHOST}"/>`); }

// ======================= SCHON REAL =======================
const vrHeadset = (x, hy, s) => `<rect x="${x - 56 * s}" y="${hy - 22 * s}" width="${112 * s}" height="${40 * s}" rx="${12 * s}" fill="#2a2a3a"/><rect x="${x - 60 * s}" y="${hy - 8 * s}" width="${120 * s}" height="${8 * s}" fill="#1a1a2a"/>`;
function sceneReal(t) {
  let s = darkBg('rl');
  const to7 = ease(prog(t, S('s07') - .2, S('s07') + .3)), to8 = ease(prog(t, S('s08') - .2, S('s08') + .3));
  if (to7 < 1) {
    let g = tag('SOUTH KOREA · 2020 · TV DOCUMENTARY', 60, 70, prog(t, S('s06') + .3, S('s06') + .7), SUN);
    const kk = prog(t, F('s06', .2), F('s06', .3));
    g += `<g opacity="${kk}">${person({ ...KMOM, x: 700, neck: 500, legs: 'stand', foot: 1000, t, look: [10, 0], mouth: t > F('s06', .8) ? 'sad' : 'o', brows: 'sad', blink: 1, hat: vrHeadset })}</g>`;
    const gk = prog(t, F('s06', .45), F('s06', .6));
    if (gk > 0) g += `<g opacity="${gk * (.75 + .15 * Math.sin(t * 3))}"><circle cx="1150" cy="700" r="230" fill="${GHOST}" opacity=".2" filter="url(#glow)"/>
      ${person({ hair: 'lily', hairCol: '#1a1420', skin: '#f2d6bc', shirt: '#f3a7c0', pants: '#5a7aa8', x: 1150, neck: 690, s: .6, legs: 'stand', foot: 1000, t, look: [-10, -4], mouth: 'smile', brows: 'up', blink: blinkAt(t, 3) })}</g>`;
    g += text('“MEETING YOU”', 1500, 300, { size: 54, fill: '#fff', op: prog(t, F('s06', .3), F('s06', .4)) });
    g += counter('MILLIONS', 1500, 520, 'WATCHED HER CRY', prog(t, F('s06', .85), F('s06', .92)), { size: 90, color: SUN });
    s += `<g opacity="${1 - to7}">${g}</g>`;
  }
  if (to7 > 0 && to8 < 1) {
    let g = tag('NOVEMBER 2025 · APP “2WAI”', 60, 70, prog(t, S('s07'), S('s07') + .4), CORAL);
    const vk = back(prog(t, F('s07', .25), F('s07', .35)));
    if (vk > 0) g += `<g transform="translate(460 540) scale(${vk})"><rect x="-200" y="-140" width="400" height="280" rx="20" fill="#22384f"/><path d="M-40 -60 L60 0 L-40 60 Z" fill="#fff"/>${text('A FEW MINUTES', 0, 200, { size: 36, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee' })}${text('OF VIDEO', 0, 244, { size: 36, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee' })}</g>`;
    const ak = ease(prog(t, F('s07', .38), F('s07', .48)));
    g += `<path d="M720 540 L${720 + 260 * ak} 540" stroke="${MINT}" stroke-width="14" stroke-linecap="round"/>${ak > .9 ? `<path d="M960 510 L1000 540 L960 570" stroke="${MINT}" stroke-width="14" fill="none" stroke-linecap="round"/>` : ''}`;
    g += momScreen(1340, 560, .62 * back(prog(t, F('s07', .45), F('s07', .55))), t, { talk: true });
    g += stamp('BLACK MIRROR?', 960, 900, prog(t, F('s07', .75), F('s07', .85)), CORAL, -5, 56);
    s += `<g opacity="${to7 * (1 - to8)}">${g}</g>`;
  }
  if (to8 > 0) {
    let g = headline(['AND THERE ARE MORE.'], 960, 160, t, S('s08'), E('s08') + 3, { size: 76, hl: 1 });
    const ins = [['MESSAGES', '💬'], ['VOICE NOTES', '〰'], ['VIDEOS', '▶']];
    ins.forEach(([l, ic], i) => { const k = back(prog(t, F('s08', .1 + i * .08), F('s08', .2 + i * .08)));
      if (k > 0) g += `<g transform="translate(360 ${360 + i * 190}) scale(${k})"><rect x="-200" y="-70" width="400" height="140" rx="24" fill="#10283a" stroke="${MINT}" stroke-width="4"/>${text(l, 0, 3, { size: 40, fill: '#fff' })}</g>`; });
    const fk = prog(t, F('s08', .4), F('s08', .5));
    if (fk > 0) g += `<g opacity="${fk}"><path d="M600 300 L900 520 L600 760 Z M900 520 L1060 520" stroke="${MINT}" stroke-width="6" fill="${MINT}" fill-opacity=".1"/>
      <rect x="1060" y="420" width="260" height="200" rx="30" fill="#22384f"/><circle cx="1140" cy="510" r="18" fill="${GHOST}"/><circle cx="1240" cy="510" r="18" fill="${GHOST}"/><path d="M1130 570 Q 1190 600 1250 570" stroke="${GHOST}" stroke-width="8" fill="none"/>${text('CHATBOT', 1190, 680, { size: 36, font: 'JetBrains Mono', weight: 800, fill: GHOST })}</g>`;
    [['$', .65, 1560, 400], ['$$$$', .8, 1600, 680]].forEach(([p, f, x, y]) => { const k = back(prog(t, F('s08', f), F('s08', f) + .08));
      if (k > 0) g += `<g transform="translate(${x} ${y}) rotate(-6) scale(${k})"><path d="M-150 -60 L110 -60 L160 0 L110 60 L-150 60 Z" fill="${SUN}"/><circle cx="105" cy="0" r="12" fill="#06121c"/>${text(p, -20, 3, { size: 60, fill: INK })}</g>`; });
    s += `<g opacity="${to8}">${g}</g>`;
  }
  return s;
}

// ======================= DER HAKEN =======================
function sceneCatch(t) {
  let s = darkBg('ct');
  if (t < S('s10') - .2) return s + headline(['SO WHAT IS', 'THE PROBLEM?'], 960, 420, t, S('s09') + .05, E('s09') + .2, { size: 110 });
  const to11 = ease(prog(t, S('s11') - .2, S('s11') + .3)), to12 = ease(prog(t, S('s12') - .2, S('s12') + .3));
  if (to11 < 1) {
    let g = tag('UNIVERSITY OF CAMBRIDGE · 2024', 60, 70, prog(t, S('s10'), S('s10') + .4));
    g += docCard(520, 540, prog(t, F('s10', .05), F('s10', .2)), 'STUDY · 2024', ['Griefbots,', 'Deadbots,', 'Postmortem Avatars'], { rot: -4 });
    for (let i = 0; i < 5; i++) { const k = back(prog(t, F('s10', .45 + i * .08), F('s10', .52 + i * .08)));
      if (k > 0) g += `<g transform="translate(1340 ${260 + i * 120}) scale(${k})"><rect x="-300" y="-46" width="600" height="92" rx="20" fill="#fff"/><circle cx="-250" cy="0" r="26" fill="${GHOST}"/>${text(['Mom: Hi sweetie!', 'Mom: Are you there?', 'Mom: Call me!', 'Mom: Miss you!', 'Mom: Hello???'][i], -200, 3, { size: 34, anchor: 'start', weight: 800, fill: INK })}</g>`; }
    g += stamp('HAUNTING THE LIVING', 960, 960, prog(t, F('s10', .85), F('s10', .95)), CORAL, -3, 44);
    s += `<g opacity="${1 - to11}">${g}</g>`;
  }
  if (to11 > 0 && to12 < 1) {
    let g = '';
    const rk = ease(prog(t, S('s11'), F('s11', .3)));
    g += `<path d="M200 700 C 600 700, 900 500, ${200 + 1400 * rk} 460" stroke="#4f86b8" stroke-width="40" fill="none" stroke-linecap="round" opacity=".6"/>${text('GRIEF', 300, 790, { size: 44, font: 'JetBrains Mono', weight: 800, fill: '#9fb3c8' })}`;
    if (rk > .95) g += `<g transform="translate(1600 460)"><rect x="-4" y="-160" width="8" height="160" fill="#fff"/><path d="M4 -160 L120 -130 L4 -100 Z" fill="${MINT}"/>${text('THE END', 70, 60, { size: 40, fill: MINT })}</g>`;
    const lk = prog(t, F('s11', .45), F('s11', .6));
    if (lk > 0) g += `<g opacity="${lk}"><circle cx="980" cy="420" r="130" fill="none" stroke="${CORAL}" stroke-width="16" stroke-dasharray="40 20" transform="rotate(${t * 60} 980 420)"/>${momScreen(980, 420, .22, t, {})}${text('THE APP KEEPS YOU HERE', 980, 260, { size: 36, font: 'JetBrains Mono', weight: 800, fill: CORAL })}</g>`;
    g += headline(['GRIEF NEEDS AN ENDING.'], 960, 160, t, S('s11') + .1, E('s11') + 2, { size: 72, hl: 1 });
    s += `<g opacity="${to11 * (1 - to12)}">${g}</g>`;
  }
  if (to12 > 0) {
    let g = headline(["WHO OWNS YOUR", "MOTHER'S VOICE?"], 960, 170, t, S('s12'), E('s12') + 3, { size: 80 });
    [['THE LIVING', 'PROTECTED', MINT, 560, .35], ['AFTER DEATH', 'ALMOST NOTHING', CORAL, 1360, .6]].forEach(([a, b, col, x, f]) => { const k = back(prog(t, F('s12', f), F('s12', f) + .1));
      if (k > 0) g += `<g transform="translate(${x} 640) scale(${k})"><path d="M0 -200 L180 -140 L160 60 Q 0 200 -160 60 L-180 -140 Z" fill="#10283a" stroke="${col}" stroke-width="8"/>${text(a, 0, -60, { size: 40, font: 'JetBrains Mono', weight: 800, fill: '#fff' })}${text(b, 0, 20, { size: b.length > 10 ? 30 : 46, fill: col })}</g>`; });
    s += `<g opacity="${to12}">${g}</g>`;
  }
  return s;
}

// ======================= LEBEN MIT DER APP =======================
function windowRoom(t, o = {}) {
  let s = bgGrad('wr', '#efe2d0', '#f8eee0');
  s += `<rect x="900" y="140" width="700" height="460" rx="14" fill="#c9a27a"/><rect x="920" y="160" width="660" height="420" fill="#9fd0f0"/><rect x="1244" y="160" width="12" height="420" fill="#c9a27a"/><circle cx="1450" cy="260" r="50" fill="${SUN}" opacity=".8"/>`;
  s += `<rect x="880" y="590" width="740" height="30" rx="8" fill="#b08a64"/>`;
  s += `<rect x="-400" y="${FLOOR}" width="${W + 800}" height="400" fill="#a0785a"/><rect x="-400" y="${FLOOR - 12}" width="${W + 800}" height="14" fill="#7a5a40"/>`;
  return s;
}
function sceneLife(t) {
  const X = 1040;
  const ask = t > S('s14') - .2, water = t > S('s15') - .2;
  const wetK = water ? prog(t, F('s15', .15), F('s15', .6)) * 1.4 : 0;
  let w = windowRoom(t);
  w += fern(1420, 590, .7, t, wetK);
  // Handy lehnt auf der Fensterbank
  w += `<g transform="translate(1260 520) rotate(-8)">${momScreen(0, 0, .16, t, { talk: t > S('s14') && t < E('s14') })}</g>`;
  w += stander(SOPHIE, X, { look: ask ? [10, -2] : [8, -4], mouth: water ? 'grin' : ask ? 'smile' : 'flat', brows: water ? 'up' : 'neutral', blink: blinkAt(t, 2),
    ...(water ? { hR: holdR(X), item: (x, y) => wateringCan(x - 10, y - 10, -10 - 15 * Math.max(0, Math.sin(t * 2))) } : {}) }, t);
  // Wasser läuft über
  if (wetK > 1) for (let i = 0; i < 4; i++) { const ph = (t * 1.2 + i / 4) % 1; w += `<circle cx="${1380 + i * 30}" cy="${600 + ph * 380}" r="9" fill="#6fb8e8" opacity="${1 - ph}"/>`; }
  let s = w;
  s += tag('DAY 3', 60, 70, prog(t, S('s13') + .2, S('s13') + .6), SUN);
  s += bubble(1260, 250, 'Did you water my fern, sweetheart? Twice a week. Not more!', inOut(t, S('s14'), S('s14') + .3, E('s14') + .5, E('s14') + .8), { tail: 0, size: 36, maxW: 520 });
  if (water) s += stamp('FERN: DROWNING', 1460, 860, prog(t, F('s15', .45), F('s15', .55)), '#6fb8e8', -4, 44);
  return s;
}

// ======================= REGELN =======================
function sceneRules(t) {
  let s = darkBg('ru');
  s += headline(['SHOULD THIS BE ALLOWED?'], 960, 170, t, S('s16') + .05, E('s16') + 3, { size: 80, hl: 0 });
  [['ASK PEOPLE BEFORE THEY DIE', .3, MINT], ['A GENTLE WAY TO SAY GOODBYE', .5, MINT], ['A DIGITAL FUNERAL?', .75, SUN]].forEach(([l, f, col], i) => {
    const k = prog(t, F('s16', f), F('s16', f) + .08), y = 380 + i * 170;
    if (k <= 0) return;
    s += `<g opacity="${k}" transform="translate(${(1 - easeOut(k)) * -60} 0)"><rect x="360" y="${y - 60}" width="1200" height="120" rx="24" fill="#10283a" stroke="${col}" stroke-opacity=".6" stroke-width="4"/>
      ${i < 2 ? `<path d="M420 ${y} l22 24 l44 -52" stroke="${col}" stroke-width="12" fill="none" stroke-linecap="round"/>` : `<rect x="430" y="${y - 30}" width="24" height="60" rx="6" fill="#f4efe6"/><ellipse cx="442" cy="${y - 44 + Math.sin(t * 9) * 2}" rx="8" ry="16" fill="${SUN}"/>`}
      ${text(l, 520, y + 2, { size: 46, anchor: 'start', fill: '#fff' })}</g>`;
  });
  s += tag('CAMBRIDGE TEAM', 60, 70, prog(t, F('s16', .2), F('s16', .3)));
  return s;
}

function sceneVerdict(t) {
  return verdictScene(t, 's17', [[.04, .2, 'Talk to an AI copy of someone you lost', 'POSSIBLE TODAY', MINT], [.32, .48, 'Is it good for us?', 'NOBODY KNOWS YET', CORAL]], ['A COMFORT... OR A TRAP?', .62]);
}

// ======================= AUFLÖSUNG =======================
function scenePayoff(t) {
  if (t < S('s19') - .2) return darkBg('pq') + headline(['THE LITTLE', 'SECRET'], 960, 200, t, S('s18') - .3, E('s18') + 5, { size: 84 });
  if (t < S('s20') - .2) {
    const X = 820;
    let w = sophieRoom(t) + sofaBack(X) + sofaSeat(X);
    w += sitter(SOPHIE, X, { look: [4, 8], mouth: 'smile', brows: 'up', blink: blinkAt(t, 2), item: (x, y) => phone(x - 30, y - 30, 1, -10) }, t);
    w += sofaFront(X) + buzz(X + 16, SEATY - 10, t, prog(t, F('s19', .4), F('s19', .5)));
    let s = `<g transform="${cam(1.2, 860, 580)}">${w}</g>`;
    s += trialBadge(1560, 200, 1.1, 7, 1);
    return s;
  }
  if (t < S('s21') - .2) {
    let s = darkBg('pw');
    s += momScreen(960, 560, 1.15, t, { talk: t > S('s20') && t < F('s20', .45), msg: t < F('s20', .5) ? 'Sweetheart... your|free trial has ended.' : '', paywall: prog(t, F('s20', .5), F('s20', .6)) });
    s += caption('$$$ / MONTH', prog(t, F('s20', .75), F('s20', .85)), CORAL);
    return s;
  }
  // s21: Handy liegt weg, echte Sprachnachricht, einmal gießen
  const X = 1040;
  const pour = prog(t, F('s21', .7), F('s21', .9));
  let w = windowRoom(t);
  w += fern(1420, 590, .7, t, pour > 0 ? .5 : 0);
  w += `<rect x="1230" y="576" width="80" height="14" rx="4" fill="#1b2430"/>`;   // Handy, Bildschirm nach unten
  w += stander(SOPHIE, X, { look: [10, -2], mouth: t > F('s21', .6) ? 'smile' : 'flat', brows: 'sad', blink: blinkAt(t, 2),
    ...(pour > 0 ? { hR: holdR(X), item: (x, y) => wateringCan(x - 10, y - 10, -10 - 20 * Math.sin(pour * Math.PI)) } : {}) }, t);
  let s = w;
  const vk = back(prog(t, F('s21', .25), F('s21', .35)));
  if (vk > 0) { s += `<g transform="translate(420 260) scale(${vk})"><rect x="-260" y="-80" width="520" height="160" rx="28" fill="#08121b" opacity=".9"/>${text('VOICEMAIL · MOM', 0, -40, { size: 30, font: 'JetBrains Mono', weight: 800, fill: MINT })}`;
    for (let i = 0; i < 24; i++) { const h = 10 + Math.abs(Math.sin(i * 1.7 + t * 6)) * 40; s += `<rect x="${-220 + i * 18}" y="${20 - h / 2}" width="10" height="${h}" rx="5" fill="#fff"/>`; }
    s += text('0:06', 220, -40, { size: 30, font: 'JetBrains Mono', weight: 800, fill: '#fff' }) + '</g>'; }
  s += caption('A REAL ONE.', inOut(t, F('s21', .4), F('s21', .48), F('s21', .65), F('s21', .7)), SUN);
  s += caption('JUST ONCE.', prog(t, F('s21', .85), F('s21', .92)), MINT);
  return s;
}
const PAYOFF = scenePayoff;

function sceneOutro(t) {
  const lock = `<rect x="-150" y="-60" width="300" height="240" rx="30" fill="${SUN}"/><path d="M-90 -60 v-80 a90 90 0 0 1 180 0 v${-20 + 60 * Math.max(0, Math.sin(t * 2))}" stroke="${SUN}" stroke-width="40" fill="none"/>
    <path d="M-30 20 L10 70 L-20 110 L20 160" stroke="#06121c" stroke-width="10" fill="none"/>`;
  return outroScene(t, 's22', 's23', 'FILE 007 · THE GHOST APP', momScreen(0, 0, .55, t, {}), ['WOULD YOU TALK', 'TO THEM AGAIN?'], ['NEXT TIME:', 'CAN AI OPEN', 'EVERY LOCK?'], lock);
}

const SCENES = [
  ['s01', 's03', sceneIntro], ['s04', 's04', sceneHook], ['s05', 's05', sceneTitle], ['s06', 's08', sceneReal],
  ['s09', 's12', sceneCatch], ['s13', 's15', sceneLife], ['s16', 's16', sceneRules], ['s17', 's17', sceneVerdict],
  ['s18', 's21', scenePayoff], ['s22', 's23', sceneOutro],
];

// Roter Faden: Testphase-Abzeichen, parkt oben rechts, zählt die Tage
function redThread(t) {
  const born = F('s04', .72), park = F('s04', .96), back0 = S('s18'), gone = S('s19') - .2;
  if (t < born || t > gone) return '';
  const day = t < S('s13') ? 1 : 3;
  let x, y, sc;
  if (t < park) { const k = ease(prog(t, F('s04', .85), park)); x = lerp(960, 1740, k); y = lerp(560, 90, k); sc = lerp(1.2, .45, k) * back(prog(t, born, born + .4)); }
  else if (t < back0) { x = 1740; y = 90; sc = .45 * (1 + .06 * pulse((t - park) % 9, 0, .6)); }
  else { const k = ease(prog(t, back0, back0 + 1)); x = lerp(1740, 960, k); y = lerp(90, 600, k); sc = lerp(.45, 1.3, k); }
  return `<g opacity="${1 - prog(t, gone - .4, gone)}">${trialBadge(x, y, sc, day, t > back0 ? .6 + .4 * Math.sin(t * 4) : 0)}</g>`;
}

function sfxList() {
  const L = baseSfx();
  for (let i = 0; i < 3; i++) L.push([F('s01', .7) + i * .35, 'blip']);
  L.push([S('s02') - .2, 'chime_low'], [S('s03'), 'pop']);
  L.push([S('s04') + .1, 'boom'], [F('s04', .12), 'stamp'], [F('s04', .24), 'pop'], [F('s04', .29), 'pop'], [F('s04', .34), 'pop'], [F('s04', .5), 'whoosh'], [F('s04', .72), 'pop'], [F('s04', .96), 'swish']);
  L.push([F('s06', .2), 'pop'], [F('s06', .45), 'chime_low'], [F('s06', .85), 'count']);
  L.push([S('s07'), 'pop'], [F('s07', .25), 'pop'], [F('s07', .38), 'whoosh'], [F('s07', .45), 'power'], [F('s07', .75), 'stamp']);
  for (let i = 0; i < 3; i++) L.push([F('s08', .1 + i * .08), 'pop']);
  L.push([F('s08', .4), 'scan'], [F('s08', .65), 'count'], [F('s08', .8), 'count']);
  L.push([F('s10', .05), 'pop']);
  for (let i = 0; i < 5; i++) L.push([F('s10', .45 + i * .08), 'blip']);
  L.push([F('s10', .85), 'stamp'], [F('s11', .45), 'warn'], [F('s12', .35), 'pop'], [F('s12', .6), 'warn']);
  L.push([S('s14') - .1, 'blip'], [F('s15', .15), 'glug'], [F('s15', .45), 'stamp']);
  for (let i = 0; i < 3; i++) L.push([F('s16', [.3, .5, .75][i]), 'tick2']);
  L.push([S('s17'), 'stamp'], [F('s17', .2), 'stamp'], [F('s17', .48), 'stamp'], [F('s17', .62), 'chime_low']);
  L.push([S('s18'), 'swish'], [F('s18', .6), 'chime_low']);
  for (let i = 0; i < 3; i++) L.push([F('s19', .4) + i * .35, 'blip']);
  L.push([F('s20', .5), 'lock'], [F('s20', .75), 'count'], [F('s21', .25), 'chime_low'], [F('s21', .7), 'glug']);
  L.push([F('s22', .15), 'stamp'], [F('s23', .85), 'click']);
  return L;
}
