// Klicktest: Jedes Fenster ist ganz zu sehen, nichts liegt auf einer Schraube, Zähler und Upgrades bleiben auch bei großer Schrift lesbar.
// node tests/clicks/windows.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1366x768';
const { say, bad, ev, api, click, type, shot, close } = await open({ name: `windows_${lang}_${size}`, lang, mission: 'every_row', speed: '1', size, minutes: 6 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const key = (at, k) => ev(`document.querySelector(${JSON.stringify(at)}).dispatchEvent(new KeyboardEvent('keydown', { key: '${k}', code: 'Key${k.toUpperCase()}', keyCode: ${k.toUpperCase().charCodeAt(0)}, ctrlKey: true, bubbles: true, cancelable: true }))`);
const letters = (value) => ev(`(s => { s.value = '${value}'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('#type'))`);
const shut = () => ev(`for (const d of document.querySelectorAll('dialog[open]')) d.close(); for (const s of ['#handbook', '#coach', '#upgrades']) if (!document.querySelector(s).hidden) document.querySelector(s + ' .close').click(); document.querySelector('#menu').hidden = true; document.querySelector('#tour:not([hidden]) .primary')?.click()`);
// Was in den vier Ecken einer Stahlplatte auf einer Schraube liegt, und welche Knöpfe aus dem Fenster ragen. In den Upgrades wandert die Karte unter den Rand, dort zählt nur der Kopf
const look = () => ev(`(() => {
  const seam = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--seam')), a = seam * 1.18, z = seam * 2.02, wrong = [];
  for (const box of document.querySelectorAll('dialog[open], #menu:not([hidden]), #upgrades:not([hidden])')) {
    const r = box.getBoundingClientRect(), found = [], plate = getComputedStyle(box).borderImageSource.includes('plate');
    if (r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1) wrong.push(box.id + ' ragt aus dem Bild');
    for (const b of box.querySelectorAll('.close, .dialog-buttons button')) if (b.checkVisibility()) { const q = b.getBoundingClientRect(); if (q.bottom > r.bottom || q.right > r.right || q.top < r.top) wrong.push(box.id + ' schneidet ab: ' + (b.textContent || b.className)); }
    if (!plate) continue;
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), inside = (n) => n.checkVisibility() && !n.closest('.tree-scroll');
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data.trim() && inside(n.parentElement)) { const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) found.push([n.data.trim().slice(0, 24), q]); }
    for (const b of box.querySelectorAll('button, input, select, textarea, canvas')) if (inside(b)) found.push([b.tagName + ' ' + (b.id || b.className || b.textContent.slice(0, 16)), b.getBoundingClientRect()]);
    for (const [what, q] of found) for (const [x, y] of [[r.left + a, r.top + a], [r.right - z, r.top + a], [r.left + a, r.bottom - z], [r.right - z, r.bottom - z]])
      if (q.right > x + 1 && q.left < x + z - a - 1 && q.bottom > y + 2 && q.top < y + z - a - 2) wrong.push(box.id + ' auf einer Schraube: ' + what);
  }
  return wrong; })()`);
const counters = () => ev(`[...document.querySelectorAll('.resource')].filter((n) => n.checkVisibility()).flatMap((box) => { const r = box.getBoundingClientRect(); return [...box.querySelectorAll('small, b')].filter((n) => n.checkVisibility()).flatMap((n) => {
  const g = document.createRange(); g.selectNodeContents(n); const q = g.getBoundingClientRect(); return n.scrollWidth > n.clientWidth + 1 || q.right > r.right || q.left < r.left ? [n.textContent] : []; }); })`);

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 6000);
await shut();
await type('for y in range(3):\n    print(y)\n');
await sleep(500);

// Schrift unter 12 Pixeln und Knöpfe, die man mit dem Finger kaum trifft
const tiny = () => ev(`(() => {
  const wrong = new Set(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), seen = { visibilityProperty: true, opacityProperty: true };
  for (let n = walk.nextNode(); n; n = walk.nextNode()) { const e = n.parentElement; if (n.data.trim() && !e.closest('canvas, option') && e.checkVisibility(seen) && parseFloat(getComputedStyle(e).fontSize) < 12) wrong.add('Schrift: ' + n.data.trim().slice(0, 20)); }
  for (const e of document.querySelectorAll('button, summary, select, input')) { if (!e.checkVisibility(seen) || e.closest('.tree-scroll, .cm-editor') || e.closest('label')?.offsetHeight >= 34) continue; const r = e.getBoundingClientRect(); if (r.width && Math.min(r.width, r.height) < 30) wrong.add('Knopf: ' + (e.id || e.className || e.textContent.slice(0, 16)) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
  return [...wrong]; })()`);

// --- Jedes Fenster
const all = ['#open-menu', '#open-upgrades', '#mission-all', '#open-topics', '#open-riddles', '#open-projects', '#open-look', '#open-progress', '#open-takeaway', '#open-keys', '#open-feedback', '#open-head', '#open-versions', '#new-game'];
const windows = async (note) => {
  const wrong = [];
  for (const at of all) {
    if (!(await ev(`(b => { if (!b) return false; b.hidden = false; b.click(); return true; })(document.querySelector('${at}'))`))) { wrong.push(`${at} fehlt`); continue; }
    await until(() => ev(`Boolean(document.querySelector('dialog[open], #menu:not([hidden]), #upgrades:not([hidden])'))`), 4000);
    // Erst messen, wenn das Fenster nicht mehr hereinrutscht
    await until(() => ev(`[...document.querySelectorAll('dialog[open], #menu:not([hidden]), #upgrades:not([hidden])')].every((n) => n.getAnimations().every((a) => a.playState !== 'running' || a.timeline !== document.timeline))`), 5000);
    await sleep(200);
    wrong.push(...await look(), ...await tiny());
    if (at === '#open-versions') T(`Leeres Fenster ist klein${note}`, await ev(`document.querySelector('#versions').offsetHeight < 260`), await ev(`document.querySelector('#versions').offsetHeight`));
    await shut();
    const moved = await ev(`[scrollX, scrollY, document.body.scrollLeft, document.body.scrollTop, document.querySelector('#panel').getBoundingClientRect().top].map(Math.round).join()`);
    if (moved !== '0,0,0,0,0') wrong.push(`${at} verschiebt das Bild: ${moved}`);
  }
  await ev(`document.querySelector('#crashed pre').textContent = Array(40).fill('Traceback').join('\\n'); document.querySelector('#crashed').showModal()`);
  await sleep(500);   // die Luke braucht einen Moment zum Aufgehen
  wrong.push(...await look());
  await shut();
  T(`Alle Fenster ganz zu sehen${note}`, !wrong.length, wrong);
};
await windows('');

// --- Suchen im Code, Strg+A
await click('.cm-content');
await key('.cm-content', 'f');
await until(() => ev(`Boolean(document.querySelector('.cm-search'))`), 4000);
T('Suchleiste ganz zu sehen', await ev(`(() => { const bar = document.querySelector('.cm-search').getBoundingClientRect(), frame = document.querySelector('.cm-panels').getBoundingClientRect();
  return bar.bottom <= frame.bottom + 1 && [...document.querySelectorAll('.cm-search .cm-textfield, .cm-search button')].filter((n) => n.checkVisibility()).every((n) => { const r = n.getBoundingClientRect(); return r.right <= frame.right && r.width >= 34 && r.height >= 28; }); })()`));
await shot('suche');
await ev(`document.querySelector('.cm-search [name=close], .cm-search .cm-dialog-close').click()`);
await ev(`document.querySelector('#run').focus()`);
await key('#run', 'a');
T('Strg+A wählt den Code', (await ev(`getSelection().toString()`)).startsWith('for y') && !(await ev(`getSelection().toString()`)).includes('Start'), await ev(`getSelection().toString().slice(0, 60)`));

// --- Alle zwölf Zähler, in jeder Schriftgröße
await api('grant', { keys: ['nodule', 'ore', 'crystal', 'data', 'relic', 'pearl', 'coin', 'alloy', 'glass', 'circuit', 'engine', 'module'] });
await until(async () => (await ev(`document.querySelectorAll('.resource:not([hidden])').length`)) === 12, 8000);
await sleep(2500);
for (const value of ['1', '1.15', '1.3']) {
  await letters(value);
  await sleep(700);
  T(`Zähler bei Schrift ${value}`, !(await counters()).length, await counters());
  await click('#all-counters'); await sleep(500);
  T(`Alle zwölf Zähler bei Schrift ${value}`, !(await counters()).length && (await ev(`[...document.querySelectorAll('.resource')].filter((n) => n.checkVisibility()).length`)) === 12, await counters());
  await shot(`zaehler_${value}`);
  await click('#all-counters');
}
await click('#open-upgrades');
await sleep(500);
const font = await ev(`(n => n.getBoundingClientRect().height / n.offsetHeight * parseFloat(getComputedStyle(n).fontSize))(document.querySelector('.node h3'))`);
T('Upgrades bei sehr großer Schrift lesbar', font >= 15, font);
T('Wand dahinter ist leer', await ev(`!document.querySelector('#mission').checkVisibility({ visibilityProperty: true })`));
await shot('upgrades_gross');
await shut();
await windows(' bei sehr großer Schrift');
await close();
