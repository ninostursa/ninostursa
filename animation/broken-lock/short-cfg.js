/* Short + Thumbnails File 008. */
var SHORTCFG = {
  capY: 1560, file: '008', video: 'broken-lock.mp4', hook: ['CAN AI OPEN', 'EVERY LOCK?'], title: ['THE BROKEN', 'LOCK'],
  A: [0, 23.1], B: [193.6, 211.5], AUDIO_B_END: 212.4,   // A: Jonas, hundert Schlösser, "my door is math?" · B: Tagebuch, Haarnadel
  pan: [[0, 900], [2.8, 900], [3.4, 1520], [8.6, 1520], [9.2, 760], [12.5, 760], [14.5, 910], [18, 910], [19, 820], [23.1, 820], [23.11, 960], [30.2, 960], [30.6, 1000]],
  caps: [
    [1.2, 2.4, 'This is Jonas.'], [2.4, 5.6, 'Every day, he opens|about a hundred locks.'], [6.2, 8.4, 'He just never sees them.'],
    [9.05, 11.6, 'His bank app.|His messages.'], [11.6, 14.8, 'His photos in the cloud.|Even his front door.'], [14.8, 17.6, 'Each one is protected|by math.'], [17.8, 19.9, 'Secret math.'],
    [20.45, 22.8, '“Wait…|my door is math?”'],
    [23.3, 26.6, 'Jonas’s diary.|From when he was twelve.'], [26.6, 29.85, 'With a tiny|golden padlock.'],
    [30.45, 32.6, 'His little sister|opened it.'], [32.6, 34.2, 'With a hairpin.'], [34.2, 36.4, 'In four seconds.'], [37.6, 40.3, 'No AI needed.'],
  ],
  endArt: t => person({ ...JONAS, x: 370, neck: 930, s: 1.0, legs: 'stand', foot: 1370, t, look: [10, -4], mouth: 'o', brows: 'worried' }) + padlock(760, 1150, 1.3, { crack: 1 }),
  thumbWords: ['EVERY LOCK', 'BROKEN?'], vThumbWords: ['EVERY LOCK', 'BROKEN?'],
  thumbArt: t => `<circle cx="1400" cy="540" r="320" fill="${SUN}" opacity=".12" filter="url(#glow)"/>` + padlock(1400, 600, 2.2, { crack: 1, open: .3 }) +
    person({ ...JONAS, x: 1745, neck: 600, s: .82, legs: 'stand', foot: 1010, t, look: [-14, -4], mouth: 'o', brows: 'worried', blink: 1 }),
  vThumbArt: t => `<circle cx="720" cy="1000" r="360" fill="${SUN}" opacity=".12" filter="url(#glow)"/>` + padlock(740, 1080, 2.2, { crack: 1, open: .3 }) +
    person({ ...JONAS, x: 250, neck: 1290, s: 1.15, legs: 'stand', foot: 1850, t, look: [14, -8], mouth: 'o', brows: 'worried', blink: 1 }),
};
