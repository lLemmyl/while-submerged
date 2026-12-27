// Langzeitbelichtung in „Ultra Ultra“ im Fotomodus: abbrechen, belichten, zurück zur alten Stufe. Braucht das echte Bildpaket (web/rich) und eine Grafikkarte.
// node tests/clicks/exposure.mjs de [Größe] [Mission]
import { open, sleep, until } from './browser.mjs';
const [, , lang = 'de', size = '1100x700', mission = 'part_make'] = process.argv;
const { ev, click, shot, say, bad, close } = await open({ name: `exposure_${lang}`, lang, mission, speed: '1', size, minutes: 14, before: `try { localStorage.setItem('quality', 'medium'); } catch {}` });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
await ev(`import('/js/scene.js').then(({ Scene }) => { const { frame } = Scene.prototype; Scene.prototype.frame = function (...a) { window.S = this; return frame.apply(this, a); }; })`);
await until(() => ev(`Boolean(window.S?.ready)`), 60000);
await click('#play');
await sleep(2500);
await ev(`(() => { document.querySelector('#tour:not([hidden]) button')?.click(); for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.querySelector('#photo').click(); })()`);
await until(() => ev(`document.querySelector('#photo-long').checkVisibility()`), 5000);
await sleep(1500);
const now = () => ev(`[S.level, S.quality, Boolean(S.exposing), S.pending, document.querySelector('#exposure').open, document.body.classList.contains('photo')].join()`);
await click('#photo-long');
T('Das Meer steht still, das Fenster ist offen', await until(async () => (await now()).startsWith('medium,beyond,true') && (await now()).endsWith('true,true'), 5000), await now());
await click('#exposure [data-cancel]');
T('Abgebrochen: alles wie vorher, noch im Fotomodus', await until(async () => (await now()) === 'medium,medium,false,false,false,true', 20000), await now());
await click('#photo-long');
T('Belichtet', await until(() => ev(`document.querySelector('#exposure').classList.contains('done')`), 500000), await ev(`document.querySelector('#exposure p').textContent`));
await shot('fertig');
const [wide, high, light, spread] = await ev(`(() => { const c = document.querySelector('#exposure canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, a = 0, b = 0; for (let i = 0; i < d.length; i += 404) { n++; a += d[i + 1]; b += d[i + 1] ** 2; } a /= n; return [c.width, c.height, a, Math.sqrt(b / n - a * a)]; })()`);
T('Ein großes Bild mit Inhalt', Math.max(wide, high) >= 2500 && light > 25 && light < 230 && spread > 12, [wide, high, light, spread]);
await click('#exposure [data-cancel]');
T('Danach wieder die gewählte Stufe', await until(async () => (await now()) === 'medium,medium,false,false,false,true', 5000), await now());
await close();
