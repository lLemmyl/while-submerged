// Klicktest: Wer schon programmieren kann, steigt weiter vorn ein.
// node tests/clicks/headstart.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, api, click, shot, close } = await open({ name: `headstart_${lang}_${size}`, lang, speed: '4', size, minutes: 4 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const isOpen = () => ev(`document.querySelector('#head').open`);
const press = async (selector, words) => { await ev(`(() => { document.querySelectorAll('[data-hit]').forEach((n) => n.removeAttribute('data-hit')); [...document.querySelectorAll(${JSON.stringify(selector)})].find((n) => n.checkVisibility() && ${words}.test(n.textContent))?.setAttribute('data-hit', ''); })()`); await click('[data-hit]'); };
const reply = async (words) => { const before = await text('#head small'); await ev(`(() => { document.querySelectorAll('[data-hit]').forEach((n) => n.removeAttribute('data-hit')); [...document.querySelectorAll('#head .cards button')].find((n) => n.textContent === ${JSON.stringify(words)}).setAttribute('data-hit', ''); })()`); await click('[data-hit]'); await until(async () => (await text('#head small')) !== before, 5000); };
const fits = async (name) => {
  const over = await ev(`(() => { const d = document.querySelector('#head').getBoundingClientRect(), b = document.querySelector('.head-body');
    return [b.scrollWidth - b.clientWidth, d.bottom - innerHeight, -d.top, Math.min(...[...document.querySelectorAll('#head button')].filter((n) => n.checkVisibility()).map((n) => n.getBoundingClientRect().height))]; })()`);
  T(`Passt: ${name}`, over[0] <= 1 && over[1] <= 0 && over[2] <= 0 && over[3] >= 30, over);
};
const right = { loop_end: 'Ping\nPing\nPong', in_quotes: 'ore\n3', both_true: 'Pong' };

// --- Neues Spiel, in der Einführung „Kann ich schon“
await click('#play');
T('Einführung', await until(() => ev(`document.querySelector('#tour')?.checkVisibility()`), 10000));
await press('#tour button', '/Kann ich schon|I can already/');
await sleep(400);
if (await ev(`document.querySelector('#dialog').open`)) await click('#dialog .primary');
for (let i = 0; i < 14 && (await ev(`document.querySelector('#tour').checkVisibility()`)); i++) {
  // „Probier es aus“ geht erst weiter, wenn das Programm wirklich gelaufen ist
  if (await ev(`![...document.querySelectorAll('#tour button')].some((b) => b.checkVisibility() && b.matches('.primary'))`)) {
    const at = await text('#tour small');
    await click('#run');
    await until(async () => (await text('#tour small')) !== at, 20000);
  }
  if (await ev(`document.querySelector('#tour button:last-child').checkVisibility() && !document.querySelector('#tour button:last-child').disabled`)) await click('#tour button:last-child');
  await sleep(500);
}
await ev(`import('/js/main.js').then(({ seen }) => seen.add('tip:help', 'tip:book', 'tip:step', 'tip:fast'))`);   // hier geht es nicht um die Hinweise
T('Danach kommt das Angebot', await until(isOpen, 8000));
await fits('Frage');
await shot('frage');

// --- Drei richtig, dann „Weiß ich nicht“
const { stations } = await api('init');
for (const s of stations.slice(0, 3)) await reply(right[s.question]);
T('Vierte Frage', /^\S+ 4 /.test(await text('#head small')), await text('#head small'));
await click('#head .unsure');
T('Vorschlag passt', await until(async () => (await ev(`document.querySelector('#head select')?.value`)) === '2', 5000), await text('#head'));
await fits('Vorschlag');
await shot('vorschlag');
const gives = await text('#head .gives');
await ev(`(() => { const s = document.querySelector('#head select'); s.value = 1; s.dispatchEvent(new Event('change')); })()`);
T('Andere Wahl, andere Vorräte', (await text('#head .gives')) !== gives, gives);
await ev(`(() => { const s = document.querySelector('#head select'); s.value = 2; s.dispatchEvent(new Event('change')); })()`);
await click('#head .primary');
// Übungen überspringt „Kann ich schon“, also wartet die Knobelaufgabe des gewählten Abschnitts
T('Dort geht es weiter', await until(async () => /Eigene Befehle|Your own commands/.test(await text('#mission .mission-count')), 20000), await text('#mission'));
await until(() => ev(`!document.querySelector('#loading')?.checkVisibility()`), 8000);
await sleep(500);
T('Vorräte sind da', await until(async () => /100/.test((await text('#resources')).replace(/\s/g, '')), 10000), await text('#resources'));   // die Zahlen zählen hoch, jede Ziffer ist ein eigenes Zählrad
await shot('angekommen');

// --- Später noch weiter, jetzt gleich beim ersten Mal falsch
if (await ev(`document.querySelector('#concept').open`)) { await ev(`document.querySelector('#concept').close()`); await sleep(300); }
await click('#open-menu');
await click('#open-head');
T('Nur noch, was vor einem liegt', await until(async () => (await isOpen()) && new RegExp(` ${stations.length - 3}$`).test(await text('#head small')), 5000), await text('#head small'));
await click('#head .unsure');
T('Rat: lieber bleiben', await until(() => ev(`document.querySelector('#head .primary').classList.contains('calm')`), 5000));
await click('#head [data-cancel]');
T('Abbrechen ändert nichts', !(await isOpen()) && /Eigene Befehle|Your own commands/.test(await text('#mission .mission-count')), await text('#mission .mission-count'));
await close();
