// Nimmt den kurzen Film oben in der README auf: node tests/clicks/film.mjs de|en   (braucht Grafikkarte und Pillow)
// Drei Szenen: erste Schleife tippen und starten, das ganze Gebiet abfahren, die Flotte auf der fertigen Farm.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'en', scene = Number(process.argv[3] ?? -1);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), RESULTS = path.join(ROOT, 'tests/results');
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
// Für die Farmen: ausgebaute Upgrades (siehe balance.py), volles Lager, keine Fenster mit Erklärungen
const PREPARE = `
import json, os, sys
sys.path.insert(0, sys.argv[1])
from game import balance, missions, world
from game.desktop import VERSION
data, levels = sys.argv[2], json.loads(sys.argv[3])
path = os.path.join(data, "save.json")
w = world.World.from_dict(json.load(open(path, encoding="utf-8")))
if levels is None:
    levels = {key: len(upgrade[3]) for key, upgrade in balance.UPGRADES.items()}
    w.mission, w.won_at, w.station_at = len(missions.MISSIONS), 40000, 80000
    w.items.update({item: 5_000_000 for item in w.items})
w.levels.update(levels)
w._resize(balance.SIZES[w.levels["size"]])
json.dump({"app": VERSION, "name": "Test", **w.to_dict()}, open(path, "w", encoding="utf-8"))
path = os.path.join(data, "settings.json")
settings = json.load(open(path, encoding="utf-8"))
json.dump({**settings, "experienced": True, "explain": False}, open(path, "w", encoding="utf-8"))
`;
// Das Programm ohne seine deutschen Kommentare
const plain = source => source.replace(/^ *""".*?"""\n/gms, '').replace(/^ *#.*\n/gm, '').replace(/ *#.*$/gm, '').replace(/\n{2,}/g, '\n\n').trimStart();
// Mission, Programm, Sekunden vor der Aufnahme, Sekunden Aufnahme nach dem Start
const SCENES = [
  { mission: 'loop', code: 'while True:\n    collect()', typed: true, seconds: 4.5 },
  { mission: 'tour', code: TOUR, levels: { size: 2, speed: 5 }, before: 1, seconds: 6 },
  { mission: 'station', code: plain(fs.readFileSync(path.join(ROOT, 'extras/meisterfarm.py'), 'utf8')).replaceAll('ZIEL', lang === 'en' ? 'GOAL' : 'ZIEL'), levels: null, before: 40, seconds: 8.5 },
];

if (scene < 0) {
  for (const i of SCENES.keys()) execFileSync(process.execPath, [fileURLToPath(import.meta.url), lang, String(i)], { stdio: 'inherit' });
  execFileSync(process.env.PYTHON ?? 'python', ['-c', `
import glob, json, os, sys
from PIL import Image
frames, times = [], []
for folder in sorted(glob.glob(os.path.join(sys.argv[1], "film_" + sys.argv[2] + "_[0-9]"))):
    at = json.load(open(os.path.join(folder, "times.json")))
    for i in range(0, len(at) - 1, 2):   # jedes zweite Bild und 880 breit reicht für GitHub: 3 statt 10 MB
        frames.append(Image.open(os.path.join(folder, f"{i:04}.jpg")).convert("RGB").resize((880, 550), Image.LANCZOS))
        times.append(round(at[min(i + 2, len(at) - 1)] - at[i]))
frames[0].save(sys.argv[3], save_all=True, append_images=frames[1:], duration=times, loop=0, quality=40, method=4)
print(len(frames), "Bilder,", sum(times) / 1000, "Sekunden,", os.path.getsize(sys.argv[3]) // 1024, "KB")
`, RESULTS, lang, path.join(ROOT, `docs/play-${lang}.webp`)], { stdio: 'inherit' });
  process.exit();
}

const { mission, code, typed, levels, before = 0, seconds } = SCENES[scene];
const { command, ev, click, type, close } = await open({ name: `film_${lang}_${scene}`, lang, mission, speed: '1', size: '960x600', minutes: 3,
  prepare: data => levels !== undefined && execFileSync(process.env.PYTHON ?? 'python', ['-B', '-X', 'utf8', '-c', PREPARE, ROOT, data, JSON.stringify(levels)], { stdio: 'inherit' }) });
await click('#play');
// Fenster wie „Das ist neu“ und die Erklärung der Mission schließen
await until(() => ev(`(() => { const d = document.querySelector('dialog[open]'); d?.close(); return !d && document.body.classList.contains('wide') === false; })()`), 3000);
await sleep(2500);
await ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); const t = document.querySelector('#tour:not([hidden]) button'); t?.click(); })()`);
await type(typed ? ' ' : code);
await sleep(300);
await ev(`document.querySelector('.cm-scroller').scrollTop = 0`);
await sleep(800);
if (!typed) await click('#run');
await sleep(before * 1000);

const folder = path.join(RESULTS, `film_${lang}_${scene}`), times = [];
let recording = true;
const record = (async () => {
  while (recording) {
    const next = sleep(80);
    times.push(performance.now());
    const { data } = await command('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
    fs.writeFileSync(path.join(folder, `${String(times.length - 1).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64'));
    await next;
  }
  times.push(performance.now());
})();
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
recording = false;
await record;
fs.writeFileSync(path.join(folder, 'times.json'), JSON.stringify(times));
close();
