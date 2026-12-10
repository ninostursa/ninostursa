/* Short + Thumbnails File 007. Zeiten im Short: Teil A ab 0 s, Teil B schließt direkt an. */
var SHORTCFG = {
  capY: 1560, file: '007', video: 'ghost-app.mp4', hook: ['WOULD YOU TALK TO', 'YOUR MOM AGAIN?'], title: ['THE GHOST', 'APP'],
  A: [0, 14.2], B: [180.3, 203.4], AUDIO_B_END: 204.3,   // A: Sophie, "Mom?" · B: Tag 7, Testphase vorbei, echte Sprachnachricht
  pan: [[0, 880], [14.2, 880], [14.21, 1200], [17.5, 1200], [17.9, 960], [24.6, 960], [25.0, 780], [32.4, 780], [33.0, 1150]],
  caps: [
    [1.2, 2.6, 'This is Sophie.'], [2.6, 4.8, 'Her mother died|last year.'], [5.4, 8.0, 'This morning…|her phone buzzed.'],
    [8.6, 10.9, '“Good morning, sweetheart.|Did you sleep well?”'], [11.8, 13.9, '“Mom?”'],
    [14.4, 17.2, 'Day seven.|The phone buzzes.'], [17.9, 20.4, '“Sweetheart… your|free trial has ended.”'], [20.4, 23.1, '“To keep talking to me…|please upgrade.”'],
    [25.0, 27.0, 'Sophie put the phone down.'], [27.0, 30.0, 'She found an old|voicemail from her mom.'], [30.0, 32.6, 'A real one.|Six seconds long.'],
    [33.2, 36.9, 'And she watered the fern.|Just once.'],
  ],
  endArt: t => person({ ...SOPHIE, x: 370, neck: 930, s: 1.0, legs: 'stand', foot: 1370, t, look: [10, -4], mouth: 'o', brows: 'worried' }) + momScreen(740, 1130, .62, t, { msg: 'Hi,|sweetheart.' }),
  thumbWords: ['SHE DIED.', 'SHE CALLS.'], vThumbWords: ['DEAD MOM', 'CALLING?'],
  thumbArt: t => `<circle cx="1330" cy="520" r="320" fill="${GHOST}" opacity=".12" filter="url(#glow)"/>` + momScreen(1300, 540, 1.1, t, { msg: 'Good morning,|sweetheart.' }) +
    person({ ...SOPHIE, x: 1745, neck: 600, s: .82, legs: 'stand', foot: 1010, t, look: [-14, -4], mouth: 'o', brows: 'worried', blink: 1 }),
  vThumbArt: t => `<circle cx="720" cy="1000" r="360" fill="${GHOST}" opacity=".12" filter="url(#glow)"/>` + momScreen(740, 1040, 1.05, t, { msg: 'Hi,|sweetheart.' }) +
    person({ ...SOPHIE, x: 250, neck: 1290, s: 1.15, legs: 'stand', foot: 1850, t, look: [14, -8], mouth: 'o', brows: 'worried', blink: 1 }),
};
