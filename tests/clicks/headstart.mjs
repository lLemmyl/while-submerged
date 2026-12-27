// Klicktest: Wer schon programmieren kann, steigt weiter vorn ein, sieht seine Befehle und kann auch wieder zurück.
// node tests/clicks/headstart.mjs de|en [GRÖSSE]
import { execFileSync } from 'node:child_process';
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, api, click, command, shot, close } = await open({ name: `headstart_${lang}_${size}`, lang, speed: '4', size, minutes: 7 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const isOpen = () => ev(`document.querySelector('#head').open`);
const press = async (selector, words) => { await ev(`(() => { document.querySelectorAll('[data-hit]').forEach((n) => n.removeAttribute('data-hit')); [...document.querySelectorAll(${JSON.stringify(selector)})].find((n) => n.checkVisibility() && ${words}.test(n.textContent))?.setAttribute('data-hit', ''); })()`); await click('[data-hit]'); };
const mark = (code) => ev(`(() => { document.querySelectorAll('[data-hit]').forEach((n) => n.removeAttribute('data-hit')); const n = ${code}; n?.setAttribute('data-hit', ''); return Boolean(n); })()`);
const questions = JSON.parse(execFileSync(process.env.PYTHON ?? 'python', ['-X', 'utf8', '-c', 'import json; from game import placement; print(json.dumps({q.key: [q.topic, q.kind, q.solution, q.code] for q in placement.QUESTIONS}))'], { encoding: 'utf8' }));
/** Beantwortet die Frage, die gerade zu sehen ist. Rückgabe: [Thema, Art] */
const reply = async (knows) => {
  const before = await text('#head .head-body');
  const shown = (await ev(`[...document.querySelectorAll('#head .head-body > pre')][0].textContent`)).replace(/\s/g, ''), field = await ev(`Boolean(document.querySelector('#head .write'))`);
  const [topic, kind, solution] = Object.values(questions).find(([, kind, , code]) => (kind === 'line') === field && code.replace(/‹\d›/g, kind === 'gap' ? '?' : '').replace(/\s/g, '') === shown);
  if (topic > knows) await click('#head .unsure');
  else if (kind === 'line') { await click('#head .write'); await command('Input.insertText', { text: solution[0] }); for (const type of ['keyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); }
  else for (const words of solution) { await mark(`[...document.querySelectorAll('#head .cards button')].find((n) => n.textContent === ${JSON.stringify(words)})`); await click('[data-hit]'); }
  if (topic <= knows && kind === 'gap') await click('#head .primary');
  await until(async () => (await text('#head .head-body')) !== before && (await ev(`!document.querySelector('#head button:disabled:not(.primary)')`)), 15000);
  return [topic, kind];
};
const asking = () => ev(`document.querySelector('#head').open && Boolean(document.querySelector('#head .unsure'))`);
const fits = async (name) => {
  await until(() => ev(`document.querySelector('#head').getAnimations().every((a) => a.playState !== 'running')`), 8000);   // erst wenn das Fenster steht
  const over = await ev(`(() => { const d = document.querySelector('#head').getBoundingClientRect(), b = document.querySelector('.head-body');
    return [b.scrollWidth - b.clientWidth, d.bottom - innerHeight, -d.top, Math.min(...[...document.querySelectorAll('#head button')].filter((n) => n.checkVisibility()).map((n) => n.getBoundingClientRect().height))]; })()`);
  T(`Passt: ${name}`, over[0] <= 1 && over[1] <= 0 && over[2] <= 0 && over[3] >= 30, over);
};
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
await ev(`import('/js/main.js').then(({ seen }) => seen.add('tip:help', 'tip:book', 'tip:step', 'tip:look', 'tip:fast'))`);   // hier geht es nicht um die Hinweise
T('Danach kommt das Angebot', await until(isOpen, 8000));
await until(asking, 8000);
await fits('Frage');
await shot('frage');

// --- Wer vier Themen kann, landet bei den Kristallen
const seenKinds = new Set(), topics = [];
while (await asking() && topics.length < 12) {
  const [topic, kind] = await reply(4);
  if (!seenKinds.has(kind) && (await asking())) { await fits(`Frage ${topics.length + 2}`); await shot(`frage_${topics.length + 2}`); }
  seenKinds.add(kind);
  topics.push(topic);
}
T('Nicht zu lang', topics.length >= 4 && topics.length <= 10, topics);
T('Wird schwerer', Math.max(...topics) > topics[0], topics);
const stations = (await api('init')).stations, picked = () => ev(`document.querySelector('#head select')?.value`);
T('Vorschlag passt', stations[await picked()]?.key === 'first_crystal', await text('#head'));
T('Klares Bild', (await ev(`[document.querySelectorAll('#head .topics .new').length, document.querySelectorAll('#head .topics li').length].join()`)) === '5,9', await text('#head .topics'));
T('Begründung', (await text('#head .why')).length > 40);
await fits('Vorschlag');
await shot('vorschlag');
await click('#head summary');
T('Antworten ansehen', (await ev(`document.querySelectorAll('#head details section').length`)) === topics.length);
await sleep(700);
await shot('antworten');
await click('#head summary');
const gives = await text('#head .gives'), ahead = await text('#head .ahead');
const choose = (value) => ev(`(() => { const s = document.querySelector('#head select'); s.value = ${value}; s.dispatchEvent(new Event('change')); })()`);
await choose(1);
T('Andere Wahl, andere Vorräte', (await text('#head .gives')) !== gives && (await text('#head .ahead')) !== ahead, gives);
await choose(3);
await click('#head .primary');

// --- Dort angekommen: erst die Befehle bis hierher
const toolsOpen = () => ev(`document.querySelector('#tools')?.open === true`), chapter = () => text('#mission .mission-count');
T('Befehle gehen auf', await until(async () => { try { return await toolsOpen(); } catch { return false; } }, 25000));
await until(() => ev(`!document.querySelector('#loading')?.checkVisibility()`), 8000);
await sleep(600);
const groups = await ev(`[...document.querySelectorAll('.tools-body section')].map((n) => n.dataset.group).join()`);
T('Nur, was davor kam', groups === 'collect,move,shop,drill,crystal', groups);
await until(() => ev(`document.querySelector('#tools').getAnimations().every((a) => a.playState !== 'running')`), 8000);   // erst wenn das Fenster steht
const over = await ev(`(() => { const d = document.querySelector('#tools').getBoundingClientRect(), b = document.querySelector('.tools-body'); return [b.scrollWidth - b.clientWidth, d.bottom - innerHeight, -d.top]; })()`);
T('Übersicht passt', over[0] <= 1 && over[1] <= 0 && over[2] <= 0, over);
await shot('befehle');
await mark(`document.querySelectorAll('#tools nav button')[3]`);
await click('[data-hit]');
await sleep(900);
await shot('befehle_bohrer');
await mark(`document.querySelector('[data-group="drill"] .try')`);
await click('[data-hit]');
T('Beispiel ist offen', await until(() => ev(`/Thing\\.DRILL/.test(document.querySelector('.cm-content').innerText) && !document.querySelector('#tools').open`), 6000));
await click('#run');
T('Und läuft', await until(async () => /\d{2}/.test(await text('#console')), 25000), await text('#console'));
await shot('probiert');
T('Dort geht es weiter', /Kristalle|crystals/i.test(await chapter()), await chapter());
T('Vorräte sind da', await until(async () => /29\d|300/.test((await text('#resources')).replace(/\s/g, '')), 10000), await text('#resources'));   // die Zahlen zählen hoch, jede Ziffer ist ein eigenes Zählrad

// --- Später noch weiter: Gefragt wird nur, was vor einem liegt
const openMenu = async (id) => { await click('#open-menu'); await ev(`document.querySelector('${id}').scrollIntoView({ block: 'center' })`); await sleep(200); await click(id); };
await openMenu('#open-head');
T('Wieder Fragen', await until(asking, 6000));
const later = [];
while (await asking() && later.length < 12) later.push((await reply(0))[0]);
T('Nur Neues', Math.min(...later) > 4, later);
T('Rat: lieber bleiben', await ev(`document.querySelector('#head .primary').classList.contains('calm')`));
await shot('bleiben');
await click('#head [data-cancel]');
T('Abbrechen ändert nichts', !(await isOpen()) && /Kristalle|crystals/i.test(await chapter()), await chapter());

// --- Läuft es schlecht, kommt das Angebot, früher einzusteigen
for (let i = 0; i < 9; i++) { await api('run', { name: 'main.py', restart: true }); await sleep(120); }
T('Angebot kommt', await until(() => ev(`document.querySelector('#earlier').checkVisibility()`), 8000));
await shot('angebot');
await click('#earlier button');
T('Früher einsteigen', await until(isOpen, 6000));
await fits('Früher');
await shot('frueher');
const { places } = await api('earlier');
await choose(places.findIndex((p) => p.key === 'first_drill'));
await click('#head .primary');
T('Übersicht wieder passend', await until(async () => { try { return (await ev(`[...document.querySelectorAll('#tools[open] .tools-body section')].map((n) => n.dataset.group).join()`)) === 'collect,move,shop'; } catch { return false; } }, 25000));
await click('#tools .primary');
T('Ein Stück zurück', /Erz|ore/i.test(await chapter()), await chapter());
T('Vorräte sind noch da', /[23]\d\d/.test((await text('#resources')).replace(/\s/g, '')), await text('#resources'));
T('Übungen sind wieder dabei', !(await api('init')).experienced);
await until(() => ev(`document.querySelector('#concept').open`), 3000);   // auf langsamen Rechnern geht die Erklärung der Mission erst jetzt auf
await ev(`document.querySelector('#concept').open && document.querySelector('#concept').close()`);
await openMenu('#open-tools');
T('Übersicht jederzeit', await until(toolsOpen, 6000));
await close();
