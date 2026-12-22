// Klicktest: Teil 1 Programm reparieren und Zeitlupe, Teil 2 „Was kann ich schon?“ und „Geht auch so“.
// node tests/clicks/learn.mjs de|en 1|2 [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', part = Number(process.argv[3] ?? 1), size = process.argv[4] ?? '1400x850';
const { say, bad, ev, click, type, shot, close } = await open({ name: `learn_${lang}_${part}_${size}`, lang, mission: part === 1 ? 'fix_loop' : 'lookup', speed: '1', size, minutes: 5 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const count = selector => ev(`[...document.querySelectorAll(${JSON.stringify(selector)})].filter((n) => n.checkVisibility()).length`);
const L = (de, en) => (lang === 'de' ? de : en);
const opened = selector => until(() => ev(`document.querySelector(${JSON.stringify(selector)}).open`), 6000);
const clear = () => until(() => ev(`(() => { const d = document.querySelector('dialog[open]'); d?.close(); return !d; })()`), 5000);
const mark = async (list, words) => ev(`(() => { const n = [...document.querySelectorAll(${JSON.stringify(list)})].find((n) => n.checkVisibility() && n.innerText.includes(${JSON.stringify(words)})); document.querySelectorAll('[data-hit]').forEach((o) => o.removeAttribute('data-hit')); n?.setAttribute('data-hit', ''); return Boolean(n); })()`);

await ev(`localStorage.setItem('tour', '1'); localStorage.setItem('pace', '4')`);
await click('#play');
await opened('#concept');
await clear();
if (part === 1) {
  await click('#mission-file');
  T('Kaputtes Programm liegt in der Übung', await until(async () => /Ahoy/.test(await text('.cm-content')), 6000), await text('#mission'));
  await click('#run');
  T('Meldung mit Zeile', await until(async () => /1/.test(await text('#console-lab')) && /SyntaxError/.test(await text('#console-lab')), 10000), await text('#console-lab'));
  await shot('kaputt');
  // Zeitlupe
  await type('for i in range(3):\n    print("Ahoy!")');
  await sleep(700);
  await click('#step');
  T('Zeitlupe wird beim Schritt angeboten', await until(() => count('#slow button'), 8000));
  await click('#slow button');
  T('Eine Zeile nach der anderen', await until(async () => (await text('#console-lab')).split('Ahoy!').length === 2, 8000), await text('#console-lab'));
  await shot('zeitlupe');
  T('läuft von selbst zu Ende', await until(async () => (await text('#console-lab')).split('Ahoy!').length === 4, 15000), await text('#console-lab'));
  T('Reparatur geschafft', await until(async () => !/Reparier|Repair/.test(await text('#mission h2')), 20000), await text('#mission'));
  T('Zeitlupe wieder weg', await until(async () => !(await count('#slow')), 4000));
} else {
  await click('#mission-all');
  await opened('#missions');
  await click('#open-topics');
  await opened('#topics');
  const done = await count('.topics-list .done'), later = await count('.topics-list span');
  T('Gelernte und kommende Themen', done > 30 && later > 10, [done, later]);
  T('Nichts ragt heraus', !(await ev(`(() => { const n = document.querySelector('.topics-list'); return n.scrollWidth > n.clientWidth + 1; })()`)));
  await sleep(300);
  await shot('themen');
  await mark('.topics-list .done', 'range()');
  await click('[data-hit]');
  T('Thema öffnet die Erklärung', (await opened('#concept')) && /range/.test(await text('#concept')), await text('#concept h2'));
  await clear();
  await sleep(300);
  await click('#mission-all');
  await opened('#missions');
  await ev(`document.querySelectorAll('.missions-list details').forEach((d) => { d.open = true; })`);
  T('„Geht auch so“ steht dabei', await mark('.missions-list li button', L('Geht auch so', 'Another way')));
  await shot('liste');
  await click('[data-hit]');
  await opened('#better');
  T('Beide Wege nebeneinander', (await count('#better pre')) === 2 && (await text('#better p')).length > 40, await text('#better'));
  await shot('auchso');
  await click('#better .close');
}
await close();
