// Klicktest: Drohne gestalten, und gekaufte Upgrades sieht man ihr an.
// node tests/clicks/drone.mjs de|en [GRÖSSE]
import fs from 'node:fs';
import path from 'node:path';
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const EARNED = ['starts', 'fixed', 'fixer', 'stops', 'lines'];
const { data, say, bad, ev, click, shot, reloaded, close } = await open({ name: `drone_${lang}_${size}`, lang, mission: process.env.MISSION ?? 'limit', speed: '4', size, minutes: 4,
  prepare: (folder) => { const file = path.join(folder, 'save.json'), save = JSON.parse(fs.readFileSync(file, 'utf8')); save.record.earned = EARNED; if (process.env.LEVELS) Object.assign(save.levels, JSON.parse(process.env.LEVELS)); fs.writeFileSync(file, JSON.stringify(save)); } });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const isOpen = () => ev(`document.querySelector('#look').open`);
const pressed = () => ev(`[...document.querySelectorAll('#look [aria-pressed=true]')].map((n) => n.dataset.pick).join()`);
// Mittlere Farbe und ein Fingerabdruck des Bilds
const seen = () => ev(`(() => { const c = document.querySelector('#look canvas'), d = c.getContext('2d').getImageData(c.width * 0.35, c.height * 0.25, c.width * 0.3, c.height * 0.5).data; let r = 0, g = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const n = d.length / 4; return [r / n, g / n, b / n].map(Math.round); })()`);
const pick = async (key) => { await ev(`window.drawing = true; document.querySelector('[data-pick="${key}"]').scrollIntoView({ block: 'center' })`); await click(`[data-pick="${key}"]`); await sleep(200); };
const start = async () => { await click('#play'); await until(() => ev(`document.querySelector('#concept').open`), 4000); await ev(`document.querySelector('#concept').open && document.querySelector('#concept').close()`); await sleep(500); };

await start();
await ev(`window.drawing = true`);   // ohne Grafikkarte zeichnen die Tests sonst nur für Bilder, siehe browser.mjs
await click('#open-menu');
await click('#open-look');
T('Fenster offen', await until(isOpen, 5000));
T('Anfang: gelb, warm, kein Aufkleber', (await pressed()) === 'paint yellow,lamp warm,sticker none', await pressed());
const yellow = await seen();
T('Bild der Drohne ist da', yellow[0] + yellow[1] + yellow[2] > 40, yellow);
await shot('gelb');
const locked = await ev(`[...document.querySelectorAll('.look-row button')].map((b) => [b.dataset.pick, b.disabled])`);
T('5 Erfolge: Pink ist offen, Türkis nicht', locked.find(([k]) => k === 'paint pink')[1] === false && locked.find(([k]) => k === 'paint teal')[1] === true, locked);
await pick('paint blue');
const blue = await seen();
T('Farbe ändert sich', blue[0] + blue[1] + blue[2] > 40 && blue[2] - blue[0] > yellow[2] - yellow[0] + 25, [yellow, blue]);
await pick('sticker heart');
await pick('lamp ice');
T('Auswahl bleibt markiert', (await pressed()) === 'paint blue,lamp ice,sticker heart', await pressed());
const over = await ev(`(() => { const d = document.querySelector('#look').getBoundingClientRect(), b = document.querySelector('.look-body');
  return [b.scrollWidth - b.clientWidth, d.bottom - innerHeight, -d.top, 40 - Math.min(...[...document.querySelectorAll('.look-row button')].map((n) => n.getBoundingClientRect().height))]; })()`);
T('Passt', over.every((n) => n <= 1), over);
await ev(`document.querySelector('.look-body').scrollTop = 0`);
await shot('blau');
await ev(`document.querySelector('.look-body').scrollTop = 1e4`);
await shot('unten');
await click('#look .close');
await sleep(600);
await shot('im_spiel');
T('Gespeichert', await until(() => { try { return JSON.parse(fs.readFileSync(path.join(data, 'desk.json'), 'utf8')).look.sticker === 'heart'; } catch { return false; } }, 5000));
await reloaded(() => ev(`location.reload()`));
await start();
await click('#open-menu');
await click('#open-look');
await until(isOpen, 5000);
T('Bleibt nach dem Neustart', (await pressed()) === 'paint blue,lamp ice,sticker heart', await pressed());
await click('#look .close');

// --- Jedes Upgrade verändert die Form, und es bleibt bei einem Netz
const forms = await ev(`import('/js/models.js').then((m) => { const look = { paint: 'yellow', lamp: 'warm', sticker: 'none' }, size = (levels) => { m.dress(look, levels); return m.droneDetails().index.count / 3; };
  const bare = size({}), keys = ['drive', 'speed', 'size', 'nodules', 'drills', 'crystals', 'beacons', 'sonar', 'fleet', 'growth', 'cooling', 'tuner', 'mussels'];
  const all = size(Object.fromEntries(keys.map((k) => [k, 7]))), one = keys.map((k) => [k, size({ [k]: 1 }) - bare]); m.dress(look, {}); return { bare, all, one }; })`);
say('Dreiecke:', JSON.stringify(forms));
T('Jedes Upgrade ist zu sehen', forms.one.every(([, more]) => more > 0), forms);
T('Voll ausgebaut bleibt sparsam', forms.all < forms.bare * 2.2, forms);
await close();
