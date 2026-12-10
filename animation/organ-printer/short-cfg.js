/* Short + Thumbnails File 009. */
var SHORTCFG = {
  capY: 1560, file: '009', video: 'organ-printer.mp4', hook: ['WHAT IF DOCTORS COULD', 'PRINT YOU A HEART?'], title: ['THE ORGAN', 'PRINTER'],
  A: [0, 21.6], B: [199.4, 212.6], AUDIO_B_END: 213.2,   // A: Sam wartet mit dem Pager · B: neues Herz, Pager piept, "Give it to the next person"
  pan: [[0, 860], [12.9, 860], [13.5, 1560], [16.2, 1560], [16.7, 820], [21.6, 820], [21.61, 980], [30.3, 980], [30.7, 1150]],
  caps: [
    [1.2, 2.4, 'This is Sam.'], [2.4, 4.4, 'His heart is tired.'], [5.2, 8.2, 'And he is waiting|for a new one.'],
    [8.82, 10.6, 'He carries a little pager.'], [10.6, 13.6, 'When it beeps,|a donor heart is ready.'], [13.6, 16.2, 'He has carried it|for two years.'],
    [16.73, 18.4, '“Still nothing.”'], [18.6, 21.3, '“Every morning…|still nothing.”'],
    [21.84, 25.0, 'The new printed heart is in.|Sam feels great.'], [25.6, 27.6, 'And then… beep.'], [27.6, 30.1, 'A donor heart is ready.'],
    [30.68, 34.0, '“I’m good, thanks. Give it to|the next person on the list.”'],
  ],
  endArt: t => person({ ...SAM, x: 370, neck: 930, s: 1.0, legs: 'stand', foot: 1370, t, look: [10, -4], mouth: 'smile', brows: 'up' }) + bioprinter(760, 1130, .7, t, .9),
  thumbWords: ['PRINT ME', 'A HEART'], vThumbWords: ['PRINTED', 'HEART?'],
  thumbArt: t => `<circle cx="1390" cy="520" r="320" fill="${CORAL}" opacity=".12" filter="url(#glow)"/>` + bioprinter(1390, 560, 1.0, t, .85, { screen: '85%' }) +
    person({ ...SAM, x: 1745, neck: 600, s: .82, legs: 'stand', foot: 1010, t, look: [-14, -4], mouth: 'o', brows: 'up', blink: 1 }),
  vThumbArt: t => `<circle cx="720" cy="1000" r="360" fill="${CORAL}" opacity=".12" filter="url(#glow)"/>` + bioprinter(740, 1080, 1.0, t, .85, { screen: '85%' }) +
    person({ ...SAM, x: 250, neck: 1290, s: 1.15, legs: 'stand', foot: 1850, t, look: [14, -8], mouth: 'o', brows: 'up', blink: 1 }),
};
