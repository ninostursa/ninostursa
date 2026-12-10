// Short (9:16, ~43 s) aus dem fertigen Video bauen: node make-short.js  → short.mp4
// Teil A: Kalt-Einstieg 0–27,2 s (Hochzeit, "Okay... delete.") · Teil B: Büro-Gag "Why is everyone humming?" (136,4–150,9 s) · Teil C: Titelkarte + Aufruf
// Der Hochformat-Ausschnitt folgt dem Geschehen (Schwenk-Stützpunkte PAN), Untertitel für stumm schauende Zuschauer.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const dir = __dirname, parts = path.join(dir, 'short_parts');
const SRC = path.join(dir, 'memory-eraser.mp4'), OUT = path.join(dir, 'short.mp4');
const A = [0, 27.2], B = [136.4, 150.9], AUDIO_B_END = 152.4;
const PANEL_END = (A[1] - A[0]) + (B[1] - B[0]);          // 41,7 s
const TOTAL = PANEL_END + (AUDIO_B_END - B[1]);            // 43,2 s
const SCALE = 1.125, PANEL_Y = 330, CAP_Y = 1250;

// Schwenk: [Zeit im Short, Bildmitte im Original (x, 0..1920)]
const PAN = [[0, 960], [12.4, 960], [12.9, 1000], [21, 1000], [23.5, 1100], [27.2, 1100], [27.201, 1250], [33.4, 1250], [34.4, 620], [37.9, 620], [38.4, 1250], [PANEL_END, 1250]];
// Untertitel: [von, bis, Text mit | als Zeilenumbruch]
const CAPS = [
  [1.2, 2.3, 'Meet Theo.'], [2.6, 6.2, 'Ten years ago… Theo sang|at his best friend’s|wedding.'],
  [6.7, 7.8, 'Badly.'], [8.2, 12.4, 'So badly…|the band stopped playing.'],
  [13.2, 18.2, 'Every night,|before he falls asleep,|he remembers it.'], [18.6, 22.4, 'Today…|Theo deletes it.'], [22.8, 24.1, 'Forever.'],
  [24.6, 26.9, '“Okay… delete.”'],
  [27.4, 33.1, 'Week two.|Everyone at work has seen|the wedding video.'], [33.6, 37.9, 'People hum|when he walks by.|Theo has no idea why.'],
  [38.4, 41.4, '“Why is everyone…|humming?”'],
];

const px = cx => Math.max(0, Math.min(2160 - 1080, cx * SCALE - 540));
function panExpr() {
  let e = String(px(PAN[PAN.length - 1][1]));
  for (let i = PAN.length - 2; i >= 0; i--) {
    const [t0, c0] = PAN[i], [t1, c1] = PAN[i + 1], x0 = px(c0), x1 = px(c1);
    const k = `((t-${t0})/${(t1 - t0).toFixed(4)})`;
    e = `if(lt(t,${t1}),${x0}+(${x1 - x0})*${k}*${k}*(3-2*${k}),${e})`;
  }
  return e;
}

(async () => {
  fs.rmSync(parts, { recursive: true, force: true }); fs.mkdirSync(parts);
  const browser = await chromium.launch();
  const shot = async (query, file, h) => {
    const page = await browser.newPage({ viewport: { width: 1080, height: h }, deviceScaleFactor: 1 });
    page.on('pageerror', e => { console.error('Seitenfehler:', e.message); process.exitCode = 1; });
    await page.goto(pathToFileURL(path.join(dir, 'short.html')).href + '?' + query);
    await page.evaluate(() => Promise.all([800, 900].map(w => document.fonts.load(`${w} 20px Inter`)).concat([document.fonts.load('800 20px "JetBrains Mono"')])));
    await page.screenshot({ path: path.join(parts, file), omitBackground: true });
    await page.close();
  };
  await shot('mode=bg', 'bg.png', 1920);
  await shot('mode=hook', 'hook.png', 1920);
  await shot('mode=end', 'end.png', 1920);
  for (let i = 0; i < CAPS.length; i++) await shot('mode=cap&text=' + encodeURIComponent(CAPS[i][2]), `cap${i}.png`, 300);
  await browser.close();

  const args = ['-loglevel', 'error', '-y', '-i', SRC,
    '-loop', '1', '-t', String(TOTAL), '-i', path.join(parts, 'bg.png'),
    '-loop', '1', '-t', String(TOTAL), '-i', path.join(parts, 'hook.png'),
    '-loop', '1', '-t', String(TOTAL), '-i', path.join(parts, 'end.png')];
  CAPS.forEach((_, i) => args.push('-loop', '1', '-t', String(TOTAL), '-i', path.join(parts, `cap${i}.png`)));
  let f = `[0:v]trim=${A[0]}:${A[1]},setpts=PTS-STARTPTS[va];[0:v]trim=${B[0]}:${B[1]},setpts=PTS-STARTPTS[vb];` +
    `[va][vb]concat=n=2:v=1:a=0,scale=2160:1215,crop=1080:1215:x='${panExpr()}':y=0[pan];` +
    `[1:v][pan]overlay=0:${PANEL_Y}:eof_action=pass[s0];[s0][2:v]overlay=0:0:enable='lt(t,${PANEL_END})'[s1];`;
  CAPS.forEach(([a, b], i) => { f += `[s${i + 1}][${4 + i}:v]overlay=0:${CAP_Y}:enable='between(t,${a},${b})'[s${i + 2}];`; });
  const last = `s${CAPS.length + 1}`;
  f += `[3:v]format=rgba,fade=t=in:st=${PANEL_END}:d=0.35:alpha=1[end];[${last}][end]overlay=0:0:enable='gte(t,${PANEL_END})',fps=30,format=yuv420p[v];`;
  f += `[0:a]atrim=${A[0]}:${A[1]},asetpts=PTS-STARTPTS,afade=t=out:st=${A[1] - A[0] - .08}:d=0.08[a1];` +
    `[0:a]atrim=${B[0]}:${AUDIO_B_END},asetpts=PTS-STARTPTS,afade=t=in:d=0.08,afade=t=out:st=${AUDIO_B_END - B[0] - .7}:d=0.7[a2];` +
    `[a1][a2]concat=n=2:v=0:a=1[a]`;
  args.push('-filter_complex', f, '-map', '[v]', '-map', '[a]', '-t', String(TOTAL),
    '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-c:a', 'aac', '-b:a', '192k', OUT);
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
  // Untertitel-Datei zum Short (gleiche Zeilen wie im Bild)
  const ts = t => { const ms = Math.round(t * 1000); return [ms / 3600000, ms / 60000 % 60, ms / 1000 % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':') + ',' + String(ms % 1000).padStart(3, '0'); };
  const NL = String.fromCharCode(10);
  fs.writeFileSync(path.join(dir, 'short_subtitles_en.srt'), CAPS.map(([a, b, txt], k) => [k + 1, ts(a) + ' --> ' + ts(b), txt.split('|').join(NL)].join(NL)).join(NL + NL) + NL);
  console.log('Fertig:', OUT, `(${TOTAL.toFixed(1)} s)`);
})();
