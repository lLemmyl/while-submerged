// Klicktest: Passt alles in jede Fenstergröße und Schrift? Missionskarte mit mehreren Zielen, Tasten unten, Zähler, Handbuch als Doppelseite.
// node tests/clicks/layout.mjs de|en 1|2   (1 = Karte und Tasten, 2 = Zähler und Handbuch)
import fs from 'node:fs';
import path from 'node:path';
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', part = process.argv[3] ?? '1';
const { say, bad, ev, api, click, type, command, shot, close } = await open({ name: `layout_${lang}_${part}`, lang, mission: 'every_row', speed: '1', size: '1400x850', minutes: 6,
  prepare: (d) => { const f = path.join(d, 'save.json'), s = JSON.parse(fs.readFileSync(f, 'utf8')); s.developer = true; fs.writeFileSync(f, JSON.stringify(s)); } });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const shut = () => ev(`for (const d of document.querySelectorAll('dialog[open]')) d.close(); for (const s of ['#handbook', '#coach', '#upgrades']) if (!document.querySelector(s).hidden) document.querySelector(s + ' .close').click(); document.querySelector('#menu').hidden = true; document.querySelector('#tour:not([hidden]) .primary')?.click()`);
const pick = (id, value) => ev(`(s => { s.value = '${value}'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('${id}'))`);
const size = (width, height) => command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
/** Wartet, bis sich eine Messung nicht mehr ändert. */
async function still(probe) { let last = await probe(); for (let i = 0; i < 25; i++) { await sleep(180); const now = await probe(); if (JSON.stringify(now) === JSON.stringify(last)) return now; last = now; } return last; }

/** Nach einem Sprung kommen Logbuch und Erklärung nacheinander. Weiter geht es erst, wenn eine Weile keins mehr aufgeht. */
async function calm() { for (let quiet = 0; quiet < 6; quiet++) { await sleep(250); if (await ev(`Boolean(document.querySelector('dialog[open]'))`)) { quiet = -1; await shut(); } } }

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 6000);
await calm();
await ev(`document.head.append(Object.assign(document.createElement('style'), { textContent: '#dev, #toast { display: none !important }' }))`);

if (part === '1') {
  // --- Die Tasten unten stehen in einer Reihe und springen beim Starten nicht
  await type('while True:\n    wait(1)\n');
  await calm();
  const row = () => ev(`(() => { const box = document.querySelector('.controls'), r = box.getBoundingClientRect(), all = [...box.children].filter((n) => n.offsetWidth), middle = all.map((n) => { const q = n.getBoundingClientRect(); return q.top + q.height / 2; });
    return [Math.max(...middle) - Math.min(...middle) < 3 && all.every((n) => n.getBoundingClientRect().right < r.right - 2 && n.scrollWidth <= n.clientWidth + 1), all.map((n) => Math.round(n.getBoundingClientRect().left)).join()]; })()`);
  const status = (words) => until(async () => words.test(await ev(`document.querySelector('#status').textContent`)), 5000);
  const crooked = [];
  for (const font of ['normal', 'dyslexic']) for (const letters of [1, 1.3]) {
    await pick('#font', font); await pick('#type', letters);
    for (const w of [760, 1000, 1400]) {
      await size(w, w < 1000 ? 560 : 850);
      const before = await still(row);
      await click('#run'); await status(/läuft|running/); await sleep(120);
      const after = await row();
      await click('#stop'); await status(/bereit|ready/);
      if (!before[0] || !after[0] || before[1] !== after[1]) crooked.push([font, letters, w, before, after]);
    }
  }
  T('Tasten unten in einer Reihe, nichts springt', !crooked.length, crooked);
  await pick('#font', 'normal'); await pick('#type', 1);

  // --- Die Karte zeigt immer Überschrift, Text und jeden Knopf ganz, auch mit fünf Zielen
  const card = () => ev(`(() => { const m = document.querySelector('#mission'), r = m.getBoundingClientRect(), p = m.querySelector('p'), text = m.classList.contains('roll') ? p.parentNode : p;
    return { buttons: [...m.querySelectorAll('.mission-actions button')].filter((b) => b.offsetWidth).every((b) => { const q = b.getBoundingClientRect(); return q.bottom < r.bottom - 4 && q.right < r.right - 4 && b.scrollWidth <= b.clientWidth + 1; }), goals: m.querySelectorAll('.goals > div').length,
      title: m.querySelector('h2').getBoundingClientRect().top >= r.top, whole: m.scrollHeight <= m.clientHeight + 1, lines: Math.min(text.clientHeight, text.scrollHeight) / parseFloat(getComputedStyle(p).lineHeight), wants: p.scrollHeight / parseFloat(getComputedStyle(p).lineHeight), how: m.className }; })()`);
  for (const mission of ['longer', 'surface', 'station']) {
    await api('dev', { action: 'jump', value: null, key: mission });
    await sleep(600);
    await calm();
    const wrong = [];
    for (const [w, h, letters, font] of [[1400, 850, 1, 'normal'], [1366, 700, 1.3, 'dyslexic'], [1000, 600, 1.3, 'normal'], [760, 560, 1, 'normal'], [760, 560, 1.15, 'normal'], [760, 560, 1.3, 'dyslexic']]) {
      await size(w, h); await pick('#type', letters); await pick('#font', font);
      const seen = await still(card);
      if (!seen.buttons || !seen.title || !seen.whole || !seen.goals || seen.lines < Math.min(seen.wants, 1.4) - 0.1) wrong.push([w, h, letters, font, seen]);
      await shot(`karte_${mission}_${w}_${letters}`);
    }
    T(`Karte passt überall: ${mission}`, !wrong.length, wrong);
  }

  await close();
  process.exit();
}

// --- Alle zwölf Zähler, auch im kleinsten Fenster mit großer Schrift
await api('grant', { keys: ['nodule', 'ore', 'crystal', 'data', 'relic', 'pearl', 'coin', 'alloy', 'glass', 'circuit', 'engine', 'module'] });
await until(async () => (await ev(`document.querySelectorAll('.resource:not([hidden])').length`)) === 12, 8000);
await sleep(1500);
/** Was an den Zählern abgeschnitten ist: erst die eine Reihe, dann die heruntergeklappte Tafel mit allen zwölf */
const cut = async () => {
  const found = [];
  for (const open of [false, true]) {
    if (open) { if (!(await ev(`document.querySelector('#all-counters').checkVisibility()`))) break; await ev(`document.querySelector('#all-counters').click()`); await sleep(450); }
    const seen = await ev(`[...document.querySelectorAll('.resource')].filter((n) => n.checkVisibility()).length`), out = await ev(`(() => { const p = document.querySelector('#panel').getBoundingClientRect(), rows = new Set(); let out = 0; for (const n of document.querySelectorAll('.resource, #all-counters')) if (n.checkVisibility()) { const r = n.getBoundingClientRect(); rows.add(Math.round(r.top)); if (r.left < 0 || r.right > p.left + 1 || r.bottom > innerHeight) out++; } return [out, rows.size]; })()`);
    if (out[0] || (open ? seen !== 12 : seen < 2 || out[1] > 1)) found.push([open ? 'offen' : 'zu', seen, ...out]);
    found.push(...await names());
    if (open) await ev(`document.querySelector('#all-counters').click()`);
  }
  return found;
};
const names = () => ev(`[...document.querySelectorAll('.resource')].filter((n) => n.checkVisibility()).flatMap((box) => { const r = box.getBoundingClientRect(); return [...box.querySelectorAll('small, b')].filter((n) => n.getClientRects().length || !n.matches('.low small')).flatMap((n) => { const g = document.createRange(); g.selectNodeContents(n); const q = g.getBoundingClientRect(); return n.scrollWidth > n.clientWidth + 1 || q.right > r.right - 3 || q.left < r.left + 2 ? [n.textContent] : []; }); })`);
const narrow = [];
for (const font of ['normal', 'dyslexic']) for (const letters of [1, 1.3]) {
  await pick('#font', font); await pick('#type', letters);
  for (const [w, h] of [[760, 560], [1280, 720], [2560, 1080]]) { await size(w, h); const found = await still(cut); if (found.length) narrow.push([font, letters, w, ...found]); }
}
T('Zähler überall ganz zu lesen', !narrow.length, narrow);
await pick('#font', 'normal'); await pick('#type', 1);

// --- Das Handbuch ist auf breiten Bildschirmen ein aufgeschlagenes Buch
await size(2560, 1300);
await click('#open-handbook');
await until(() => ev(`document.querySelector('#handbook article').classList.contains('spread')`), 4000);
const pages = () => ev(`(() => { const a = document.querySelector('#handbook article'), b = document.querySelector('.pages'), r = a.getBoundingClientRect(); return { on: a.classList.contains('spread'), text: b.children[1].textContent, back: !b.children[0].disabled, next: !b.children[2].disabled && !b.children[2].hidden, left: a.scrollLeft }; })()`);
await ev(`document.querySelectorAll('#handbook nav button')[1].click()`);
const first = await still(pages);
T('Doppelseite', first.on && first.next && !first.back && first.left === 0 && /1.*2/.test(first.text), first);
await shot('buch_1');
await click('.pages .after');
const second = await still(pages);
T('Umblättern', second.left > 0 && second.back, second);
await shot('buch_2');
await ev(`document.querySelector('#handbook article').dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true, cancelable: true }))`);
T('Zurück mit der Taste', (await still(pages)).left === 0, await pages());
const lost = await ev(`(async () => { const out = [], a = document.querySelector('#handbook article'), next = document.querySelector('.pages .after');
  for (const b of document.querySelectorAll('#handbook nav button')) { b.click(); await new Promise((r) => setTimeout(r, 380)); for (let i = 0; i < 30 && !next.disabled && !next.hidden; i++) { next.click(); await new Promise((r) => setTimeout(r, 20)); } await new Promise((r) => setTimeout(r, 40));
    const end = [...a.lastElementChild.getClientRects()].pop(), r = a.getBoundingClientRect(); if (end.right > r.right || end.left < r.left || end.bottom > r.bottom) out.push(b.textContent); } return out; })()`);
T('Jedes Kapitel endet auf der letzten Seite', !lost.length, lost);
await ev(`(i => { i.value = '${lang === 'de' ? 'Schleife' : 'loop'}'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('#handbook input'))`);
await until(() => ev(`Boolean(document.querySelector('#handbook-found button'))`), 4000);
await ev(`[...document.querySelectorAll('#handbook-found button')].find((b) => !/^(Ganzes Kapitel|Whole chapter)$/.test(b.querySelector('small').textContent)).id = 'inside'`);   // ein Treffer mitten im Kapitel
await click('#inside');
await still(pages);
T('Treffer steht auf der aufgeschlagenen Seite', await ev(`(() => { const r = document.querySelector('#handbook article').getBoundingClientRect(), q = document.querySelector('#handbook .hit')?.getBoundingClientRect(); return Boolean(q) && q.left >= r.left && q.right <= r.right && q.top >= r.top && q.bottom <= r.bottom; })()`));
await size(1400, 850);
T('Schmaler: wieder eine Seite', await until(async () => !(await pages()).on, 20000), await pages());
await close();
