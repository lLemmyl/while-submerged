// Nimmt alle bewegten Szenen und Bilder der Webseite neu auf: node tests/clicks/site.mjs [opening|fleet|play|paper] [de|en|pack] [Szene]   (braucht Grafikkarte und Pillow)
// opening: Szenen aus dem Film am Anfang, auf Wunsch nur eine, fleet: die Flotte, play: das Spiel von der ersten Schleife bis zur Flotte, paper: Logbuch und Hilfe. pack: nur neu packen, was schon aufgenommen ist (opening und fleet)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { open, sleep, until } from './browser.mjs';
import { build, CLOCK, closeWindows, masterFarm, ROOT, SHARP, sharp, slowly } from './stage.mjs';
import { encode } from './video.mjs';

const [, , part, lang = 'en', only] = process.argv;
const RESULTS = path.join(ROOT, 'tests/results'), SITE = path.join(ROOT, 'docs/site');
const WIDE = { width: 1600, height: 896 };   // Seiten durch 16 teilbar, sonst bleibt am Rand ein grüner Strich
if (!part) {
  for (const job of [['opening'], ['fleet'], ['play', 'de'], ['play', 'en'], ['paper', 'de'], ['paper', 'en']]) execFileSync(process.execPath, [fileURLToPath(import.meta.url), ...job], { stdio: 'inherit' });
  process.exit();
}

// Ausschnitte aus dem Film am Anfang: von und bis in seinen Sekunden (siehe CUT in prologue.js), und wie viel davon auf ein Bild kommt. Unter 1/30 ist es Zeitlupe
export const SHOTS = { storm: [0.5, 6.0, 1 / 30], sink: [11.4, 14.1, 1 / 75], wreck: [31.9, 35.8, 1 / 55], drone: [43.0, 44.75, 1 / 120] };
// Eine Uhr, die nur weitergeht, wenn hier jemand film.step ruft. So kommt jedes Bild, auch wenn das Zeichnen länger dauert
const FROZEN = `(() => {
  const real = performance.now.bind(performance), next = window.requestAnimationFrame.bind(window), stop = window.cancelAnimationFrame.bind(window);
  let held = false, now = 0, waiting = [], id = 1e9;
  performance.now = () => (held ? now : real());
  window.requestAnimationFrame = (f) => { if (held) { waiting.push([++id, f]); return id; } return next((t) => (held ? waiting.push([++id, f]) : f(t))); };
  window.cancelAnimationFrame = (n) => { waiting = waiting.filter(([m]) => m !== n); stop(n); };
  window.film = { hold() { now = real(); held = true; },
    step(seconds) { now += seconds * 1000; const list = waiting; waiting = []; for (const [, f] of list) f(now); return new Promise((done) => next(() => next(done))); } };
})();`;
const VIEW = { turn: 0, tilt: -110, near: 8 }, CALM = 4;   // Blick auf die Flotte, und so viel langsamer als im Spiel fährt sie
const BARE = `document.head.insertAdjacentHTML('beforeend', '<style>body > *:not(#world) { opacity: 0 !important; } body::before, body::after { display: none !important; }</style>')`;

/** Bilder für die Webseite als WebP, auf Wunsch kleiner: [Quelle, Name, Güte, Breite] */
function pictures(list) {
  fs.mkdirSync(SITE, { recursive: true });
  execFileSync(process.env.PYTHON ?? 'python', ['-c', `
import json, sys
from PIL import Image
for source, target, quality, *width in json.loads(sys.argv[1]):
    image = Image.open(source).convert("RGB")
    if width: image = image.resize((width[0], round(image.height * width[0] / image.width)), Image.LANCZOS)
    image.save(target, quality=quality, method=6)
`, JSON.stringify(list.map(([source, name, ...rest]) => [source, path.join(SITE, `${name}.webp`), ...rest]))], { stdio: 'inherit' });
}
/** Endlosschleife: Am Schluss blendet sie in den Anfang über. first: mit welchem Bild sie losgeht */
function loop(files, first = 0, blend = 24) {
  const length = files.length - blend, frames = [];
  for (let i = 0; i < length; i++) frames.push(i < blend ? [files[length + i], files[i], (i + 1) / (blend + 1)] : [files[i]]);
  return [...frames.slice(first), ...frames.slice(0, first)];
}
/** Sucht das Stück, dessen Ende seinem Anfang am ähnlichsten sieht, damit die Schleife unbemerkt von vorn beginnt. least: wie viele Bilder es mindestens hat */
function matching(files, least, blend = 24) {
  const [start, length] = JSON.parse(execFileSync(process.env.PYTHON ?? 'python', ['-c', `
import json, sys
from PIL import Image, ImageChops, ImageStat
files, least, blend = json.load(sys.stdin)
small = [Image.open(file).convert("RGB").resize((80, 45)) for file in files]
def far(a, length):
    return sum(ImageStat.Stat(ImageChops.difference(small[a + i], small[a + length + i])).sum[0] for i in range(0, blend, 4))
print(json.dumps(min((far(a, n), a, n) for n in range(least, len(files) - blend) for a in range(len(files) - blend - n))[1:]))
`], { input: JSON.stringify([files, least, blend]) }).toString());
  console.log('Schleife ab Bild', start, 'mit', length, 'Bildern');
  return files.slice(start, start + length + blend);
}
/** 30 gleichmäßige Bilder pro Sekunde aus einer Aufnahme mit times.json */
function even(folder) {
  const times = JSON.parse(fs.readFileSync(path.join(folder, 'times.json'), 'utf8')), files = [];
  for (let i = 0, shown = 0; i < (times.at(-1) - times[0]) * 30 / 1000 - 1; i++) {
    while (times[shown + 1] <= times[0] + i * 1000 / 30) shown++;
    files.push(path.join(folder, `${String(shown).padStart(4, '0')}.jpg`));
  }
  return files;
}
const all = name => fs.readdirSync(path.join(RESULTS, name)).filter(file => file.endsWith('.jpg')).sort().map(file => path.join(RESULTS, name, file));

if (part === 'opening') {
  if (lang !== 'pack') await opening();
  const storm = all('site_storm').slice(0, 146), slow = ['sink', 'wreck', 'drone'].map(name => [name, all(`site_${name}`)]), blend = 45;
  await encode(loop(storm, 121), path.join(SITE, 'storm.mp4'), { ...WIDE, bitrate: 5.5e6 });
  // Jede Szene fängt mit ihrem Anfang an und blendet am Schluss langsam wieder dorthin zurück
  for (const [name, files] of slow) await encode(loop(files, blend, blend), path.join(SITE, `${name}.mp4`), { ...WIDE, bitrate: name === 'drone' ? 2.5e6 : 4e6 });
  // Zu jeder Szene ein Bild, falls der Film nicht läuft, und das erste, bevor er losläuft
  pictures([[storm[121], 'storm', 84], [storm[66], 'calm', 82], ...slow.flatMap(([name, files]) => [[files.at(-1), name, 84], [files[blend], `${name}-first`, 60]])]);
  process.exit();
}
async function opening() {
  const { command, ev, click, bad, say, stop } = await open({ name: 'site_opening', lang, speed: '1', size: '1600x900', minutes: 9, before: FROZEN + SHARP, film: true });
  await click('#play');
  await ev(BARE);
  // Am Anfang wird aus Schwarz aufgeblendet, daran lässt sich ablesen, bei welcher Sekunde er steht
  if (!(await until(() => ev(`Number(document.querySelector('#prologue .veil').style.opacity) < 0.97 && (film.hold(), true)`), 20000, 5))) bad('Der Film beginnt nicht');
  let s = 1.6 * (1 - await ev(`Number(document.querySelector('#prologue .veil').style.opacity)`));
  say('Angehalten bei', s);
  for (const [name, [from, to, pace]] of Object.entries(SHOTS)) {
    if (only && only !== name) continue;
    const folder = path.join(RESULTS, `site_${name}`);
    fs.rmSync(folder, { recursive: true, force: true });
    fs.mkdirSync(folder, { recursive: true });
    while (s < from) { await ev(`film.step(1 / 30)`); s += 1 / 30; }
    for (let i = 0; s < to; i++) {
      await ev(`film.step(${pace})`);
      s += pace;
      const { data } = await command('Page.captureScreenshot', { format: 'jpeg', quality: 96 });
      fs.writeFileSync(path.join(folder, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64'));
    }
    say(name, fs.readdirSync(folder).length, 'Bilder');
    await sharp(ev, bad);
  }
  await stop();
}

if (part === 'fleet') {
  if (lang === 'pack') { await pack(); process.exit(); }
  const slow = 6, game = await open({ name: 'site_fleet', lang, mission: 'station', speed: '1', size: '1600x900', minutes: 4, before: CLOCK + SHARP, prepare: data => build(data, null) }), { command, heard, ev, click, type, bad, stop } = game;
  await click('#play');
  await closeWindows(ev);
  await type(masterFarm(lang));
  await sleep(300);
  await click('#run');
  await sleep(18000);
  await ev(`document.querySelector('#photo').click()`);
  await ev(BARE);
  await sleep(3000);
  // Näher heran und ein Stück um das Feld herum, wie mit der Maus
  const mouse = (type, x, y) => command('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: 1, clickCount: 1 });
  await mouse('mousePressed', 800, 420);
  for (let i = 1; i <= 20; i++) await mouse('mouseMoved', 800 + VIEW.turn * i / 20, 420 + VIEW.tilt * i / 20);
  await mouse('mouseReleased', 800 + VIEW.turn, 420 + VIEW.tilt);
  for (let i = 0; i < VIEW.near; i++) { await command('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 800, y: 420, deltaX: 0, deltaY: -120 }); await sleep(60); }
  await sleep(4000);
  const folder = path.join(RESULTS, 'site_fleet'), times = [];
  heard['Page.screencastFrame'] = ({ data, metadata, sessionId }) => {
    command('Page.screencastFrameAck', { sessionId });
    fs.writeFile(path.join(folder, `${String(times.length).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64'), () => {});
    times.push(metadata.timestamp * 1000 / slow);
  };
  await slowly(game, slow * CALM);
  await command('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
  await sleep(9000 * slow);
  await command('Page.stopScreencast');
  await sleep(500);
  fs.writeFileSync(path.join(folder, 'times.json'), JSON.stringify(times));
  console.log('Bilder pro Sekunde:', Math.round(times.length / (times.at(-1) - times[0]) * 1000));
  await sharp(ev, bad);
  await stop();
  await pack();
  process.exit();
}
async function pack() {
  const files = matching(even(path.join(RESULTS, 'site_fleet')), 105);
  await encode(loop(files), path.join(SITE, 'fleet.mp4'), { ...WIDE, bitrate: 5e6 });
  pictures([[files[24], 'fleet', 82]]);
}

if (part === 'play') {
  const files = [];
  for (const scene of [0, 1, 2]) {
    execFileSync(process.execPath, [path.join(ROOT, 'tests/clicks/film.mjs'), lang, String(scene)], { stdio: 'inherit', env: { ...process.env, FILM_SIZE: '1440x896', FILM_NAME: 'site_play', FILM_SLOW: 4 } });
    files.push(...even(path.join(RESULTS, `site_play_${lang}_${scene}`)));
  }
  await encode(files.map(file => [file]), path.join(SITE, `play-${lang}.mp4`), { width: 1440, height: 896, bitrate: 3e6 });
  pictures([[files[210], `play-${lang}`, 82]]);
  process.exit();
}

if (part === 'paper') {
  const { command, ev, click, type, bad, close } = await open({ name: `site_paper_${lang}`, lang, mission: 'compare', speed: '1', size: '1440x900', minutes: 3, before: SHARP });
  await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
  const shot = async (name, selector) => {
    await ev(`document.activeElement?.blur()`);
    const clip = await ev(`(() => { const { x, y, width, height } = document.querySelector('${selector}').getBoundingClientRect(); return { x, y, width, height, scale: 1 }; })()`);
    const { data } = await command('Page.captureScreenshot', { format: 'png', clip }), file = path.join(RESULTS, `site_paper_${lang}`, `${name}.png`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    pictures([[file, `${name}-${lang}`, 80, 1080]]);
  };
  await click('#play');
  if (!(await until(() => ev(`document.querySelector('#concept').open`), 8000))) bad('Die Erklärung kommt nicht');
  await sleep(2500);
  await click('#concept .dialog-buttons .primary');   // davor steht das Logbuch
  await sleep(1500);
  await shot('explain', '#concept');
  await closeWindows(ev);
  await type('while True\n    collect()\n    move(North)');
  await sleep(800);
  await click('#open-coach');
  if (!(await until(() => ev(`document.querySelector('.coach-now')?.innerText.length > 20`), 8000))) bad('Die Hilfe kommt nicht');
  await sleep(1500);
  await shot('help', '#coach');
  close();
}
