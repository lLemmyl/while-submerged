// Nimmt den kurzen Film oben in der README auf: node tests/clicks/film.mjs de|en   (braucht Grafikkarte und Pillow ab 11.3)
// Drei Szenen: erste Schleife tippen und starten, das ganze Gebiet abfahren, die Flotte auf der fertigen Farm.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { open, sleep } from './browser.mjs';
import { build, closeWindows, masterFarm, ROOT, SHARP } from './stage.mjs';

const lang = process.argv[2] ?? 'en', scene = Number(process.argv[3] ?? -1);
const RESULTS = path.join(ROOT, 'tests/results');
const TOUR = `def column():
    for i in range(get_size() - 1):
        collect()
        move(North)
    collect()

while True:
    column()
    move(East)
    move(North)
`;
// Mission, Programm, Sekunden vor der Aufnahme, Sekunden Aufnahme nach dem Start
const SCENES = [
  { mission: 'loop', code: 'while True:\n    collect()', typed: true, seconds: 4.5 },
  { mission: 'tour', code: TOUR, levels: { size: 2, speed: 5 }, before: 1, seconds: 6 },
  { mission: 'station', code: masterFarm(lang), levels: null, before: 40, seconds: 8.5 },
];

if (scene < 0) {
  for (const i of SCENES.keys()) execFileSync(process.execPath, [fileURLToPath(import.meta.url), lang, String(i)], { stdio: 'inherit' });
  execFileSync(process.env.PYTHON ?? 'python', [path.join(ROOT, 'tests/clicks/film.py'), RESULTS, lang, path.join(ROOT, 'docs')], { stdio: 'inherit' });
  process.exit();
}

const { mission, code, typed, levels, before = 0, seconds } = SCENES[scene];
const { command, heard, ev, click, type, close } = await open({ name: `film_${lang}_${scene}`, lang, mission, speed: '1', size: '960x600', minutes: 3, before: SHARP,
  prepare: data => levels !== undefined && build(data, levels) });
await click('#play');
await closeWindows(ev);
await type(typed ? ' ' : code);
await sleep(300);
await ev(`document.querySelector('.cm-scroller').scrollTop = 0`);
await sleep(800);
if (!typed) await click('#run');
await sleep(before * 1000);

const folder = path.join(RESULTS, `film_${lang}_${scene}`), times = [];
// Der Browser schickt jedes gezeichnete Bild selbst, etwa 50 pro Sekunde. Einzelne Bildschirmfotos schaffen nur 8
heard['Page.screencastFrame'] = ({ data, metadata, sessionId }) => {
  command('Page.screencastFrameAck', { sessionId });
  fs.writeFile(path.join(folder, `${String(times.length).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64'), () => {});
  times.push(metadata.timestamp * 1000);
};
await command('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
if (typed) {
  await type('');
  await sleep(500);
  for (const letter of 'while True:') { await command('Input.insertText', { text: letter }); await sleep(95); }
  for (const type of ['keyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : undefined });
  await sleep(250);
  for (const letter of 'collect()') { await command('Input.insertText', { text: letter }); await sleep(95); }
  await sleep(500);
  await click('#run');
}
await sleep(seconds * 1000);
await command('Page.stopScreencast');
await sleep(500);
fs.writeFileSync(path.join(folder, 'times.json'), JSON.stringify(times));
close();
