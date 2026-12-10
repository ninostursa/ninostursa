/* Szenen für "Patent Future – File 008: The Broken Lock". Gerüst (Räume, Titel, Urteil, Schluss, render) in common.js. */

const JONAS = { hair: 'ben', hairCol: '#b07a3a', skin: '#e8b48c', shirt: '#3a8a6a', pants: '#2b2b3a' };
const MIA = { hair: 'lily', hairCol: '#b07a3a', skin: '#efc6a2', shirt: '#f3a7c0', pants: '#5a7aa8' };

// Vorhängeschloss: open 0..1 (Bügel hoch), crack 0..1 (Riss)
function padlock(x, y, s, o = {}) {
  const { open = 0, crack = 0, col = SUN, label = '' } = o;
  let g = `<path d="M-60 -40 v-50 a60 60 0 0 1 120 0 v${50 - 60 * open}" stroke="${mix(col, '#888888', .35)}" stroke-width="22" fill="none" transform="translate(0 ${-40 * open})"/>
    <rect x="-90" y="-40" width="180" height="150" rx="24" fill="${col}"/><circle cx="0" cy="20" r="16" fill="#06121c"/><rect x="-6" y="24" width="12" height="40" rx="5" fill="#06121c"/>`;
  if (crack > 0) g += `<path d="M-20 -40 L10 0 L-14 30 L16 70 L-6 110" stroke="#06121c" stroke-width="7" fill="none" stroke-dasharray="${200 * crack} 400"/>`;
  if (label) g += text(label, 0, 160, { size: 34, font: 'JetBrains Mono', weight: 800, fill: '#fff' });
  return `<g transform="translate(${x} ${y}) scale(${s})">${g}</g>`;
}
// Tagebuch mit kleinem goldenen Schloss (roter Faden)
function diary(x, y, s, o = {}) {
  const { open = 0, glow = 0 } = o;
  let g = glow ? `<circle r="220" fill="${SUN}" opacity="${.2 * glow}" filter="url(#glow)"/>` : '';
  g += `<rect x="-120" y="-150" width="240" height="300" rx="14" fill="#7a3a6a"/><rect x="-120" y="-150" width="30" height="300" rx="10" fill="#5a2a4a"/>
    ${text('DIARY', 15, -80, { size: 40, fill: '#f4d9a0' })}<circle cx="15" cy="10" r="36" fill="none" stroke="#f4d9a0" stroke-width="5"/>${text('♥', 15, 12, { size: 40, fill: '#f4d9a0' })}
    ${text('AGE 12', 15, 100, { size: 26, font: 'JetBrains Mono', weight: 800, fill: '#f4d9a0' })}
    <rect x="110" y="-30" width="40" height="70" rx="6" fill="#d8a83a"/>`;
  g += `<g transform="translate(150 -20) scale(.32)">${padlock(0, 0, 1, { open })}</g>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">${g}</g>`;
}
function laptop(x, y, screen = '', col = '#9fe8ff') {
  return `<g transform="translate(${x} ${y})"><rect x="-90" y="-120" width="180" height="120" rx="8" fill="#2a2a3a"/><rect x="-80" y="-112" width="160" height="104" rx="4" fill="${col}" opacity=".85"/>
    ${screen ? text(screen, 0, -60, { size: 18, font: 'JetBrains Mono', weight: 800, fill: '#06121c' }) : ''}<rect x="-110" y="0" width="220" height="14" rx="6" fill="#4a4a5a"/></g>`;
}
function shelf(t, x = 1500, y = 600) {
  return `<rect x="${x - 160}" y="${y}" width="320" height="16" rx="6" fill="#5a3a3a"/>
    <rect x="${x - 140}" y="${y - 90}" width="34" height="90" rx="4" fill="#4c6ef5"/><rect x="${x - 100}" y="${y - 76}" width="30" height="76" rx="4" fill="${SUN}"/><rect x="${x - 64}" y="${y - 96}" width="36" height="96" rx="4" fill="#3fae7a"/>`;
}

// ======================= s01–s03 =======================
function sceneIntro(t) {
  const X = 800, a2 = S('s02');
  const icons = [['BANK', 'bank', 420, 260], ['MESSAGES', 'chat', 1180, 220], ['PHOTOS', 'photo', 360, 560], ['FRONT DOOR', 'door', 1250, 520]];
  let w = livingRoom(t) + shelf(t) + sofaBack(X) + sofaSeat(X);
  const ask = t > S('s03') - .2;
  w += sitter(JONAS, X, { look: ask ? [0, -4] : t > a2 ? [10, -6] : [4, 8], mouth: ask ? (t < E('s03') ? 'talk' : 'o') : 'smile', brows: ask ? 'worried' : 'neutral', blink: blinkAt(t, 3),
    item: (x, y) => phone(x - 30, y - 30, 1, -10) }, t);
  w += sofaFront(X);
  let s = `<g transform="${cam(ask ? 1.3 : lerp(1.15, 1.0, ease(prog(t, 0, S('s01') + 2))), ask ? 820 : 960, ask ? 560 : 580)}">${w}</g>`;
  s += counter('~100', 1520, 300, 'LOCKS EVERY DAY', prog(t, F('s01', .3), F('s01', .4)) * (1 - prog(t, a2 - .3, a2)), { size: 150, color: SUN });
  if (!ask) icons.forEach(([l, ic, x, y], i) => {
    const k = back(prog(t, F('s02', .05 + i * .12), F('s02', .12 + i * .12)));
    if (k <= 0) return;
    const math = t > F('s02', .62);
    s += `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-130" y="-70" width="260" height="140" rx="24" fill="#08121b" opacity=".88" stroke="${MINT}" stroke-width="4"/>
      ${math ? text(['p × q', 'mod n', 'x³+7', '2²⁵⁶'][i], 30, -8, { size: 40, font: 'JetBrains Mono', weight: 800, fill: MINT }) : text(l, 30, -8, { size: l.length > 8 ? 26 : 32, fill: '#fff' })}
      <g transform="translate(-92 -8) scale(.28)">${padlock(0, 0, 1)}</g>${text(math ? 'MATH' : '', 30, 40, { size: 24, font: 'JetBrains Mono', weight: 800, fill: SUN })}</g>`;
  });
  s += bubble(620, 240, 'Wait... my door is math?', inOut(t, S('s03'), S('s03') + .25, E('s03') + .7, E('s03') + 1), { tail: 100, size: 44 });
  return s;
}

function sceneHook(t) {
  let s = darkBg('hk');
  s += headline(['THIS MONTH,', 'SOMETHING CRACKED.'], 960, 260, t, S('s04') + .1, F('s04', .38), { size: 96 });
  s += padlock(960, 640, 1.6 * back(prog(t, F('s04', .05), F('s04', .12))) * (1 - prog(t, F('s04', .36), F('s04', .4))), { crack: prog(t, F('s04', .15), F('s04', .3)) });
  s += headline(['ARE YOUR LOCKS', 'STILL SAFE?'], 960, 360, t, F('s04', .4), F('s04', .62), { size: 110 });
  s += text('ONE LOCK WAS NEVER SAFE AT ALL', 960, 880, { size: 50, fill: '#fff', op: prog(t, F('s04', .68), F('s04', .74)) * (1 - prog(t, E('s04'), E('s04') + .3)) });
  return s;
}
function sceneTitle(t) { return titleScene(t, '008', 'THE BROKEN LOCK', padlock(1640, 860, 1.4, { crack: 1 }) + padlock(260, 240, .9)); }

// ======================= SCHON REAL =======================
function quantumComputer(x, y, s, t) {
  let g = '';
  for (let i = 0; i < 4; i++) { const yy = -200 + i * 110, w = 300 - i * 50;
    g += `<rect x="${-w / 2}" y="${yy}" width="${w}" height="26" rx="13" fill="#d8a83a"/>`;
    for (let j = 0; j < 5; j++) g += `<path d="M${-w / 2 + 20 + j * (w - 40) / 4} ${yy + 26} C ${-w / 2 + 30 + j * (w - 40) / 4} ${yy + 60}, ${-w / 2 + j * (w - 40) / 4} ${yy + 80}, ${-w / 2 + 25 + j * (w - 40) / 4} ${yy + 110}" stroke="#e8c070" stroke-width="5" fill="none"/>`; }
  g += `<circle cx="0" cy="${260}" r="30" fill="${MINT}" opacity="${.6 + .4 * Math.sin(t * 5)}" filter="url(#glowS)"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">${g}</g>`;
}
function sceneHow(t) {
  let s = darkBg('hw');
  const seg = id => ease(prog(t, S(id) - .2, S(id) + .3));
  const k7 = seg('s07'), k8 = seg('s08'), k9 = seg('s09');
  if (k7 < 1) {
    let g = '';
    const a = prog(t, F('s06', .15), F('s06', .3)), b = prog(t, F('s06', .3), F('s06', .45)), c = prog(t, F('s06', .45), F('s06', .6));
    const box = (x, str, col, k) => k > 0 ? `<g transform="translate(${x} 460) scale(${back(k)})"><rect x="-170" y="-80" width="340" height="160" rx="26" fill="#10283a" stroke="${col}" stroke-width="5"/>${text(str, 0, 4, { size: 60, font: 'JetBrains Mono', weight: 800, fill: col })}</g>` : '';
    g += box(360, 'Hi!', '#fff', a) + box(960, 'x7#Q!', CORAL, b) + box(1560, 'Hi!', MINT, c);
    const key = (x, k) => k > 0 ? `<g transform="translate(${x} 300) scale(${k})"><circle cx="-30" cy="0" r="30" fill="none" stroke="${SUN}" stroke-width="12"/><path d="M0 0 L70 0 M50 0 L50 24 M66 0 L66 18" stroke="${SUN}" stroke-width="12" stroke-linecap="round"/></g>` : '';
    g += key(660, back(b)) + key(1260, back(c));
    g += `<path d="M560 460 L740 460 M1160 460 L1340 460" stroke="#4f86b8" stroke-width="8" stroke-dasharray="20 12" opacity="${b}"/>`;
    g += text('ONLY THE RIGHT KEY', 960, 680, { size: 46, fill: SUN, op: prog(t, F('s06', .5), F('s06', .58)) });
    g += counter('> AGE OF THE', 960, 830, 'UNIVERSE · TO GUESS THE KEY', prog(t, F('s06', .75), F('s06', .85)), { size: 70, color: MINT });
    s += `<g opacity="${1 - k7}">${g}</g>`;
  }
  if (k7 > 0 && k8 < 1) {
    let g = tag('1994 · PETER SHOR', 60, 70, prog(t, S('s07'), S('s07') + .4), SUN);
    g += quantumComputer(560, 500, 1.2 * back(prog(t, F('s07', .3), F('s07', .45))), t);
    g += text('QUANTUM COMPUTER', 560, 920, { size: 40, font: 'JetBrains Mono', weight: 800, fill: '#d9f7ee', op: prog(t, F('s07', .4), F('s07', .5)) });
    for (let i = 0; i < 3; i++) { const k = ease(prog(t, F('s07', .65 + i * .08), F('s07', .85 + i * .05)));
      if (k > 0) g += `<g transform="translate(${lerp(1400, 760, k)} ${lerp(260 + i * 220, 560, k)}) rotate(${k * 300}) scale(.9)"><circle cx="-30" cy="0" r="30" fill="none" stroke="${SUN}" stroke-width="12"/><path d="M0 0 L70 0 M50 0 L50 24" stroke="${SUN}" stroke-width="12" stroke-linecap="round"/></g>`; }
    g += stamp('FAST', 1460, 860, prog(t, F('s07', .88), F('s07', .95)), CORAL, -5, 60);
    s += `<g opacity="${k7 * (1 - k8)}">${g}</g>`;
  }
  if (k8 > 0 && k9 < 1) {
    let g = tag('2024 · NIST · USA', 60, 70, prog(t, S('s08'), S('s08') + .4));
    const k = back(prog(t, F('s08', .3), F('s08', .45)));
    g += `<g transform="translate(960 500) scale(${k})"><path d="M0 -300 L260 -210 L230 90 Q 0 300 -230 90 L-260 -210 Z" fill="#10283a" stroke="${MINT}" stroke-width="10"/></g>`;
    g += padlock(960, 470, 1.3 * k, { col: MINT });
    g += text('POST-QUANTUM', 960, 900, { size: 64, fill: MINT, glow: MINT, op: prog(t, F('s08', .5), F('s08', .6)) });
    s += `<g opacity="${k8 * (1 - k9)}">${g}</g>`;
  }
  if (k9 > 0) {
    let g = tag('DECEMBER 2026 · NSA', 60, 70, prog(t, S('s09'), S('s09') + .4), CORAL);
    g += docCard(500, 540, prog(t, F('s09', .1), F('s09', .2)), 'NSA ADVISORY', ['SWITCH', 'FASTER.'], { rot: -4, h: 560 });
    const lk = back(prog(t, F('s09', .45), F('s09', .55)));
    g += padlock(1360, 560, 1.4 * lk, { crack: prog(t, F('s09', .75), F('s09', .9)) });
    [['OPENAI', -1], ['ANTHROPIC', 1]].forEach(([l, d], i) => { const k = back(prog(t, F('s09', .55 + i * .06), F('s09', .62 + i * .06)));
      if (k > 0) g += `<g transform="translate(${1360 + d * 330} 340) scale(${k})"><rect x="-140" y="-56" width="280" height="112" rx="20" fill="#22384f" stroke="${MINT}" stroke-width="4"/>${text('AI', 0, -16, { size: 30, font: 'JetBrains Mono', weight: 800, fill: MINT })}${text(l, 0, 24, { size: 34, fill: '#fff' })}</g>`; });
    const mk = prog(t, F('s09', .7), F('s09', .8));
    if (mk > 0) g += `<g opacity="${mk}" transform="translate(${1420 + Math.sin(t * 2) * 30} 620)"><circle r="70" fill="#9fd3ff" fill-opacity=".2" stroke="#fff" stroke-width="12"/><path d="M50 50 L120 120" stroke="#fff" stroke-width="20" stroke-linecap="round"/></g>`;
    g += text('WEAKNESSES FOUND', 1360, 930, { size: 44, font: 'JetBrains Mono', weight: 800, fill: CORAL, op: prog(t, F('s09', .85), F('s09', .92)) });
    s += `<g opacity="${k9}">${g}</g>`;
  }
  return s;
}

// ======================= DER HAKEN =======================
function sceneCatch(t) {
  let s = darkBg('ct');
  if (t < S('s11') - .2) return s + headline(['SO IS EVERYTHING', 'OPEN NOW?'], 960, 420, t, S('s10') + .05, E('s10') + .2, { size: 110 });
  const to12 = ease(prog(t, S('s12') - .2, S('s12') + .3));
  if (to12 < 1) {
    let g = headline(['NOT YET.'], 960, 200, t, S('s11'), E('s11') + 3, { size: 110, hl: 1 });
    [['NO IMMEDIATE THREAT', 'SAY THE COMPANIES', .25], ['NEW LOCKS', 'NOT AFFECTED', .6]].forEach(([a, b, f], i) => {
      const k = prog(t, F('s11', f), F('s11', f) + .08), y = 480 + i * 200;
      if (k <= 0) return;
      g += `<g opacity="${k}" transform="translate(${(1 - easeOut(k)) * -60} 0)"><rect x="360" y="${y - 76}" width="1200" height="152" rx="26" fill="#10283a" stroke="${MINT}" stroke-opacity=".6" stroke-width="4"/>
        <path d="M430 ${y} l22 24 l44 -52" stroke="${MINT}" stroke-width="12" fill="none" stroke-linecap="round"/>${text(a, 540, y - 22, { size: 48, anchor: 'start', fill: '#fff' })}${text(b, 540, y + 32, { size: 30, anchor: 'start', font: 'JetBrains Mono', weight: 800, fill: MINT })}</g>`;
    });
    s += `<g opacity="${1 - to12}">${g}</g>`;
  }
  if (to12 > 0) {
    let g = headline(['HARVEST NOW,', 'DECRYPT LATER'], 960, 150, t, S('s12'), E('s12') + 3, { size: 84 });
    // Kisten mit Schloss wandern in einen Sack
    for (let i = 0; i < 4; i++) { const k = ease(prog(t, F('s12', .2 + i * .06), F('s12', .32 + i * .06)));
      g += `<g transform="translate(${lerp(300 + i * 150, 760, k)} ${lerp(560, 700, k) - Math.sin(k * Math.PI) * 120}) scale(${1 - k * .4})"><rect x="-60" y="-50" width="120" height="100" rx="12" fill="#4f86b8"/><g transform="scale(.3)">${padlock(0, 0, 1)}</g></g>`; }
    g += `<path d="M640 820 Q 600 600 700 600 L820 600 Q 920 600 880 820 Z" fill="#8a6a4a"/><path d="M690 600 Q 760 560 830 600" stroke="#5a4030" stroke-width="12" fill="none"/>`;
    // Kalender blättert, dann geht ein Schloss auf
    const ck = prog(t, F('s12', .5), F('s12', .7));
    if (ck > 0) { const yr = 2026 + Math.floor(ck * 9);
      g += `<g transform="translate(1200 600)" opacity="${clamp(ck * 4)}"><rect x="-130" y="-120" width="260" height="240" rx="16" fill="#fff"/><rect x="-130" y="-120" width="260" height="60" rx="16" fill="${CORAL}"/>${text(String(yr) + '?', 0, 30, { size: 64, fill: INK })}</g>`; }
    g += padlock(1580, 600, 1.1 * back(prog(t, F('s12', .7), F('s12', .76))), { open: prog(t, F('s12', .76), F('s12', .84)) });
    g += text('YOUR OLD MESSAGES?', 1400, 900, { size: 48, fill: CORAL, op: prog(t, F('s12', .82), F('s12', .9)) });
    s += `<g opacity="${to12}">${g}</g>`;
  }
  return s;
}

// ======================= LEBEN MIT ZERBROCHENEN SCHLÖSSERN =======================
function sceneLife(t) {
  const X = 820, pw = Math.floor(prog(t, F('s13', .5), E('s13')) * 14);
  const locked = t > S('s15') - .2;
  let w = livingRoom(t) + shelf(t) + sofaBack(X) + sofaSeat(X);
  const scr = locked ? 'LOCKED OUT' : '•'.repeat(Math.max(1, pw));
  w += sitter(JONAS, X, { look: locked ? [0, 6] : [0, 8], mouth: locked ? 'o' : t > S('s14') && t < E('s14') ? 'talk' : 'flat', brows: locked ? 'worried' : 'up', blink: blinkAt(t, 3),
    item: (x, y) => laptop(X, y - 6, scr, locked ? CORAL : '#9fe8ff') }, t);
  w += sofaFront(X);
  let s = `<g transform="${cam(1.25, 860, 560)}">${w}</g>`;
  s += tag('PASSWORD CHANGED · ×2', 60, 70, prog(t, F('s13', .5), F('s13', .6)), SUN);
  s += bubble(1340, 260, 'Thirty-seven characters. Nobody will ever guess this.', inOut(t, S('s14'), S('s14') + .3, F('s14', .62), F('s14', .7)), { tail: -160, size: 36, maxW: 520 });
  s += bubble(1340, 260, 'Including me.', inOut(t, F('s14', .7), F('s14', .76), E('s14') + .4, E('s14') + .7), { tail: -160, size: 44 });
  if (locked) s += stamp('LOCKED OUT OF HIS EMAIL', 1300, 880, prog(t, F('s15', .3), F('s15', .4)), CORAL, -4, 40);
  return s;
}

// ======================= DAS RENNEN =======================
function sceneRace(t) {
  let s = darkBg('rc');
  s += headline(['WHO FINDS THE', 'CRACKS FIRST?'], 960, 140, t, S('s16') + .05, E('s16') + 3, { size: 76 });
  const run = prog(t, F('s16', .15), F('s16', .55));
  s += padlock(1640, 600, 1.2, { crack: .6 });
  s += `<line x1="200" y1="760" x2="1500" y2="760" stroke="#2e4a66" stroke-width="6" stroke-dasharray="20 14"/>`;
  const ai = `<rect x="-80" y="-80" width="160" height="160" rx="22" fill="#22384f" stroke="${MINT}" stroke-width="6"/>${text('AI', 0, 4, { size: 64, fill: MINT })}`;
  const crook = `<circle r="80" fill="#2a2a3a"/><rect x="-70" y="-26" width="140" height="40" rx="18" fill="#08121b"/><circle cx="-30" cy="-6" r="10" fill="#fff"/><circle cx="30" cy="-6" r="10" fill="#fff"/>${text('?', 0, 50, { size: 40, fill: CORAL })}`;
  s += `<g transform="translate(${lerp(300, 1180, run)} ${640 + Math.abs(Math.sin(t * 8)) * -20})">${ai}</g>`;
  s += `<g transform="translate(${lerp(300, 1120, run * .97)} ${880 + Math.abs(Math.sin(t * 8 + 1)) * -20})">${crook}</g>`;
  s += text('AI LABS', lerp(300, 1180, run), 520, { size: 30, font: 'JetBrains Mono', weight: 800, fill: MINT, op: prog(t, F('s16', .2), F('s16', .3)) });
  s += text('CRIMINALS', lerp(300, 1120, run * .97), 1000, { size: 30, font: 'JetBrains Mono', weight: 800, fill: CORAL, op: prog(t, F('s16', .3), F('s16', .4)) });
  s += stamp('RESEARCH PAUSED', 640, 420, prog(t, F('s16', .55), F('s16', .65)), SUN, -6, 44);
  s += caption('FIX THE LOCKS FIRST', prog(t, F('s16', .82), F('s16', .9)), MINT, 300);
  return s;
}

function sceneVerdict(t) {
  return verdictScene(t, 's17', [[.04, .18, 'AI finds cracks in old encryption', 'ALREADY HAPPENING', CORAL], [.3, .42, 'Every lock on the internet broken', 'NOT TODAY', MINT]], ['NEW LOCKS: READY · SWITCHING: YEARS', .6]);
}

// ======================= AUFLÖSUNG =======================
function scenePayoff(t) {
  if (t < S('s19') - .2) return darkBg('pq') + headline(['THE LOCK THAT', 'WAS NEVER SAFE'], 960, 200, t, S('s18') - .3, E('s18') + 5, { size: 84 });
  if (t < S('s20') - .2) {
    let s = bgGrad('pd', '#3a2440', '#5a3a50');
    s += diary(960, 540, 2.2 * back(prog(t, S('s19') - .2, S('s19') + .4)), { glow: .6 + .4 * Math.sin(t * 4) });
    s += caption('A TINY GOLDEN PADLOCK', prog(t, F('s19', .6), F('s19', .7)), SUN);
    return s;
  }
  // s20: kleine Schwester mit Haarnadel
  const MX = 900, op = prog(t, F('s20', .35), F('s20', .45));
  let w = livingRoom(t) + shelf(t, 1500, 600);
  w += person({ ...MIA, x: MX, neck: 700, s: .6, legs: 'stand', foot: 1000, t, look: [10, -2], mouth: op > 0 ? 'grin' : 'smile', brows: 'up', blink: blinkAt(t, 2),
    hR: [MX + 96, 800], item: (x, y) => `<path d="M${x} ${y} l40 -50" stroke="#c0c6ce" stroke-width="6" stroke-linecap="round"/><circle cx="${x + 42}" cy="${y - 52}" r="6" fill="#c0c6ce"/>` });
  w += `<rect x="950" y="900" width="220" height="18" rx="6" fill="#6a4a3a"/><rect x="975" y="918" width="16" height="${FLOOR - 918}" fill="#5a3a2a"/><rect x="1149" y="918" width="16" height="${FLOOR - 918}" fill="#5a3a2a"/>`;
  w += diary(1050, 832, .45, { open: op });
  let s = `<g transform="${cam(1.25, 940, 640)}">${w}</g>`;
  s += counter(String(Math.min(4, Math.max(1, Math.ceil(prog(t, F('s20', .1), F('s20', .35)) * 4)))) + ' SEC', 960, 170, 'WITH A HAIRPIN', prog(t, F('s20', .1), F('s20', .2)), { size: 120, color: SUN });
  s += caption('NO AI NEEDED.', prog(t, F('s20', .7), F('s20', .8)), MINT);
  return s;
}
const PAYOFF = scenePayoff;

function heartPrinter(t) {
  return `<rect x="-220" y="-160" width="440" height="320" rx="30" fill="#dfe6ee"/><rect x="-190" y="-130" width="380" height="200" rx="14" fill="#1c3550"/>
    <path d="M0 40 C -90 -20, -70 -110, 0 -70 C 70 -110, 90 -20, 0 40 Z" fill="${CORAL}" transform="scale(${1 + .06 * Math.sin(t * 6)})"/>
    <rect x="-40" y="-140" width="80" height="30" rx="8" fill="#9aa6b0" transform="translate(${Math.sin(t * 3) * 80} 0)"/><rect x="-150" y="100" width="300" height="20" rx="8" fill="#9aa6b0"/>`;
}
function sceneOutro(t) {
  return outroScene(t, 's21', 's22', 'FILE 008 · THE BROKEN LOCK', padlock(0, 0, 1.3, { crack: 1 }), ['WOULD YOU TRUST', 'A COMPUTER?'], ['NEXT TIME:', 'PRINT ME A', 'NEW HEART?'], heartPrinter(t));
}

const SCENES = [
  ['s01', 's03', sceneIntro], ['s04', 's04', sceneHook], ['s05', 's05', sceneTitle], ['s06', 's09', sceneHow],
  ['s10', 's12', sceneCatch], ['s13', 's15', sceneLife], ['s16', 's16', sceneRace], ['s17', 's17', sceneVerdict],
  ['s18', 's20', scenePayoff], ['s21', 's22', sceneOutro],
];

// Roter Faden: das Tagebuch, parkt oben rechts
function redThread(t) {
  const born = F('s04', .7), park = F('s04', .95), back0 = S('s18'), gone = S('s19') - .2;
  if (t < born || t > gone) return '';
  let x, y, sc;
  if (t < park) { const k = ease(prog(t, F('s04', .82), park)); x = lerp(960, 1800, k); y = lerp(560, 120, k); sc = lerp(1.1, .3, k) * back(prog(t, born, born + .4)); }
  else if (t < back0) { x = 1800; y = 120; sc = .3 * (1 + .06 * pulse((t - park) % 9, 0, .6)); }
  else { const k = ease(prog(t, back0, back0 + 1)); x = lerp(1800, 960, k); y = lerp(120, 600, k); sc = lerp(.3, 1.2, k); }
  return `<g opacity="${1 - prog(t, gone - .4, gone)}">${diary(x, y, sc, { glow: t > back0 ? .6 + .4 * Math.sin(t * 4) : 0 })}</g>`;
}

function sfxList() {
  const L = baseSfx();
  L.push([F('s01', .3), 'count']);
  for (let i = 0; i < 4; i++) L.push([F('s02', .05 + i * .12), 'lock']);
  L.push([F('s02', .62), 'glitch'], [S('s03'), 'pop']);
  L.push([S('s04') + .1, 'boom'], [F('s04', .15), 'scratch'], [F('s04', .4), 'stamp'], [F('s04', .7), 'pop'], [F('s04', .95), 'swish']);
  L.push([F('s06', .15), 'pop'], [F('s06', .3), 'glitch'], [F('s06', .45), 'unlock'], [F('s06', .75), 'count']);
  L.push([S('s07'), 'pop'], [F('s07', .3), 'power'], [F('s07', .65), 'whoosh'], [F('s07', .88), 'stamp']);
  L.push([S('s08'), 'pop'], [F('s08', .3), 'lock'], [F('s08', .5), 'chime_low']);
  L.push([S('s09'), 'pop'], [F('s09', .1), 'pop'], [F('s09', .55), 'blip'], [F('s09', .61), 'blip'], [F('s09', .75), 'scratch'], [F('s09', .85), 'warn']);
  L.push([F('s11', .25), 'tick2'], [F('s11', .6), 'tick2']);
  for (let i = 0; i < 4; i++) L.push([F('s12', .2 + i * .06), 'swish']);
  L.push([F('s12', .5), 'tick'], [F('s12', .76), 'unlock'], [F('s12', .82), 'warn']);
  L.push([F('s13', .5), 'typing'], [F('s14', .7), 'pop'], [F('s15', .1), 'warn'], [F('s15', .3), 'stamp']);
  L.push([F('s16', .15), 'whoosh'], [F('s16', .55), 'stamp'], [F('s16', .82), 'chime_low']);
  L.push([S('s17'), 'stamp'], [F('s17', .18), 'stamp'], [F('s17', .42), 'stamp'], [F('s17', .6), 'chime_low']);
  L.push([S('s18'), 'swish'], [F('s18', .6), 'chime_low'], [S('s19'), 'pop'], [F('s19', .6), 'chime_low']);
  L.push([F('s20', .1), 'tick'], [F('s20', .2), 'tick'], [F('s20', .3), 'tick'], [F('s20', .38), 'unlock'], [F('s20', .7), 'jingle']);
  L.push([F('s21', .15), 'stamp'], [F('s22', .85), 'click']);
  return L;
}
