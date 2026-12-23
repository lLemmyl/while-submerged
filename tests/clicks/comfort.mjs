// Klicktest: Rohstoffleiste, Missionen suchen, Tasten-Seite, weniger Bewegung, Bildrate, Programm ans Feedback anhängen, Größe der Knöpfe.
// node tests/clicks/comfort.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
process.env.SAVED_BY = '1.0.7';   // zuletzt mit einer alten Version gespielt: Das Spiel zeigt, was neu ist
const { say, bad, command, ev, click, type, shot, reloaded, close } = await open({ name: `comfort_${lang}_${size}`, lang, mission: 'limit', speed: '4', size, minutes: 6 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const count = selector => ev(`[...document.querySelectorAll(${JSON.stringify(selector)})].filter((n) => n.checkVisibility()).length`);
const clear = () => until(() => ev(`(() => { const d = document.querySelector('dialog[open]'); d?.close(); return !d; })()`), 5000);
const opened = selector => until(() => ev(`document.querySelector(${JSON.stringify(selector)}).open`), 5000);
// Alles, was man antippen kann, mit seiner kürzeren Seite in Pixeln
const small = async (where, least) => {
  const list = await ev(`[...document.querySelectorAll(${JSON.stringify(where)} )].flatMap((box) => [...box.querySelectorAll('button, summary, select, .check, label:has([type=checkbox])')]).filter((n) => n.checkVisibility({ visibilityProperty: true }))
    .map((n) => { const r = n.getBoundingClientRect(); return [n.id || n.className || n.innerText.slice(0, 20), Math.round(r.width), Math.round(r.height)]; }).filter(([, w, h]) => Math.min(w, h) < ${least})`);
  T(`Groß genug: ${where}`, !list.length, list);
};

// --- Das ist neu
await opened('#news');
const latest = await count('#news .news-list > ul li');
T('Nur die neueste Version steht da', latest >= 1 && latest <= 6 && (await count('#news h3')) === 0, latest);
await shot('neu');
await click('#news summary');
T('Frühere Neuerungen', (await until(async () => (await count('#news h3')) >= 5, 4000)) && (await ev(`document.querySelector('#news .primary').getBoundingClientRect().bottom <= innerHeight`)), await count('#news h3'));
await shot('neu_alles');
await click('#news .primary');
await sleep(500);

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 6000);
await small('#concept', 32);
await clear();
await type('collect()');
await sleep(800);
const bar = await count('.resource');
T('Nur Rohstoffe, die man schon kennt', bar >= 1 && bar < 5, bar);
await shot('leiste');
await small('#panel', 30);

// --- Missionen suchen
await click('#mission-all');
await opened('#missions');
const some = await count('.missions-list li');
await click('#missions-find input');
await command('Input.insertText', { text: 'range' });
await until(async () => (await count('.missions-list li')) !== some, 4000);
const found = await count('.missions-list li');
T('Der erste Treffer steht oben', await ev(`document.querySelector('.missions-list').scrollTop === 0`));
T('Suche nach range', found > 0 && found < 40 && (await count('.missions-list li')) === (await ev(`document.querySelectorAll('.missions-list li:not([hidden])').length`)), [some, found]);
await shot('suche');
await command('Input.insertText', { text: ' xyzxyz' });
T('Nichts gefunden', await until(async () => (await count('.missions-list li')) === 0 && (await count('.missions-list .nothing')) === 1, 4000));
await ev(`(() => { const i = document.querySelector('#missions-find input'); i.value = ''; i.dispatchEvent(new Event('input')); })()`);
T('Wieder wie vorher', (await count('.missions-list li')) === some);
await click('#missions-find button:nth-child(2)');
T('Nur Köpfchen', await until(async () => { const n = await count('.missions-list li'); return n > 3 && n < 60; }, 4000), await count('.missions-list li'));
await small('#missions', 34);
await click('#missions .close');

// --- Tasten und Maus
await click('#open-menu');
await sleep(300);
await small('#menu', 30);
await click('#open-keys');
await opened('#keys');
T('Tasten-Seite', (await count('.keys-list dl > div')) >= 18 && /F5/.test(await text('#keys')) && !(await ev(`(() => { const n = document.querySelector('.keys-list'); return n.scrollWidth > n.clientWidth + 1; })()`)));
await shot('tasten');
await click('#keys .close');

// --- Weniger Bewegung und Bildrate
await click('#open-menu');
const before = await ev(`document.querySelector('#still').checked`);   // an, wenn im System Animationen aus sind, wie auf GitHub
await click('#still');
T('Schalter wirkt', (await ev(`document.documentElement.classList.contains('still')`)) === !before);
if (before) await click('#still');
T('Weniger Bewegung', await ev(`document.documentElement.classList.contains('still') && localStorage.getItem('still') === '1'`));
await shot('menu');
await ev(`(() => { const s = document.querySelector('#limit'); s.value = '30'; s.dispatchEvent(new Event('change')); })()`);
await reloaded(() => command('Page.reload'));
await click('#play');
await sleep(1500);
await clear();
T('Bleibt nach einem Neustart', await ev(`document.documentElement.classList.contains('still') && document.querySelector('#still').checked && document.querySelector('#limit').value === '30'`));

// --- Feedback mit Programm
await click('#open-menu');
await click('#open-feedback');
await opened('#feedback');
await until(() => text('#feedback pre'), 6000);
T('Programm nur auf Wunsch', !/collect/.test(await text('#feedback pre')), await text('#feedback pre'));
await click('#feedback .check:nth-of-type(4) input');
T('Vorschau zeigt das Programm', await until(async () => /main\.py:\s+collect\(\)/.test(await text('#feedback pre')), 5000), await text('#feedback pre'));
await shot('feedback');
await small('#feedback', 34);
await click('#feedback [data-cancel]');

// --- Das Fenster „Das ist neu“ kommt nur einmal, auch nicht nach einem neuen Spiel
await click('#open-menu');
await click('#to-start');
await sleep(900);
await reloaded(async () => {
  await click('#start-new');
  await opened('#dialog');
  await click('#dialog .primary');
});
await sleep(800);
T('Neuigkeiten kommen nicht noch einmal', !(await ev(`document.querySelector('#news').open`)));
await close();
