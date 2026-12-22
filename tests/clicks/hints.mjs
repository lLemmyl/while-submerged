// Hinweise und Namen: Code-Namen, gesperrte Befehle, Hilfe nur zur offenen Datei, Cursor bleibt im Bild.
// node tests/clicks/hints.mjs SPRACHE TEIL      TEIL 1: „Eins von beiden reicht“, TEIL 2: „Schau auf das Thermometer“
import fs from 'node:fs';
import { open, sleep, until } from './browser.mjs';
const [, , lang = 'de', part = '1'] = process.argv;
const { data, say, bad, command, ev, api, click, type, shot, close } = await open({
  name: `hints_${lang}_${part}`,
  lang,
  mission: part === '1' ? 29 : 26,
  speed: '4',
  size: '1366x768',
  minutes: 5,
});
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const L = (de, en) => (lang === 'en' ? en : de);
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText`);
const shows = (selector, wanted, ms = 8000) => until(async () => wanted.test((await text(selector)) ?? ''), ms);
const list = '.cm-tooltip-autocomplete li';
/** Tippt code und liefert die Vorschläge als [Text, gesperrt?]. */
const suggestions = async code => {
  await type('');
  await command('Input.insertText', { text: code.slice(0, -1) });
  await command('Input.dispatchKeyEvent', { type: 'keyDown', key: code.at(-1), text: code.at(-1) });
  await command('Input.dispatchKeyEvent', { type: 'keyUp', key: code.at(-1) });
  await until(() => ev(`document.querySelector('${list}') !== null`), 4000);
  await sleep(300);
  return ev(`[...document.querySelectorAll('${list}')].map(n => [n.innerText.replace(/\\s+/g, ' '), n.classList.contains('locked')])`);
};

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 15000);
if (part === '1') {
  while ((await ev(`document.querySelector('#concept .names').hidden`)) && (await click('#concept .primary'))) await sleep(200);
  T('Erklärung nennt den Code-Namen', /(Erz|Ore) = Item\.ORE/.test(await text('#concept .names')), await text('#concept .names'));
  await shot('names');
  await ev(`document.querySelector('#concept').close()`);

  await click('.resource:nth-child(2)');
  T('Rohstoff nennt den Code-Namen', await shows('.resource:nth-child(2) .in-code', /Item\.ORE/));
  await sleep(300);
  await shot('resource');
  await click('#open-upgrades');
  await sleep(500);
  T('Upgrades nennen den Code-Namen', /Upgrade\.SIZE/.test(await text('#tree')));
  await shot('upgrades');
  await click('#upgrades .close');

  const items = await suggestions('Item.');
  T('Vorschläge mit Übersetzung', items.some(([line]) => L(/ORE Erz/, /ORE Ore/).test(line)), items);
  const things = await suggestions('Thing.');
  T('Gesperrtes steht grau am Ende', things.at(-1)?.[1] && !things[0]?.[1] && things.some(([line, locked]) => !locked && /DRILL/.test(line)), things);
  await shot('locked_things');
  const commands = await suggestions('me');
  T('measure ist frei', commands.some(([line, locked]) => /^measure/.test(line) && !locked), commands);
  const tune = await suggestions('tun');
  T('tune ist gesperrt', tune.some(([line, locked]) => locked && L(/gesperrt: Resonanz/, /locked: Resonance/).test(line)), tune);
  await shot('locked');

  // Die Aufgabe ist in einer anderen Datei gelöst: Dann ist sie in dieser hier nicht abgehakt
  await type('print(1)');
  await sleep(800);
  await api('save_script', { name: 'other.py', content: 'if count(Item.NODULE) < 20 or count(Item.ORE) < 20:\n    print("x")\n' });
  await sleep(800);
  const { steps, finding } = await api('help', { name: 'main.py' });
  T('Hilfe hakt nichts aus anderen Dateien ab', steps.filter(([name]) => /count|\bor\b/.test(name)).every(([, done]) => !done) && finding, steps);
  const other = await api('help', { name: 'other.py' });
  T('Hilfe zur richtigen Datei', other.steps.filter(([name]) => /count|\bor\b/.test(name)).every(([, done]) => done), other.steps);
} else {
  await ev(`document.querySelector('#concept').close()`);
  const lines = ['build(Thing.DRILL)', ...Array.from({ length: 24 }, (_, i) => `# ${i}`)];
  for (let i = 0; i < 5; i++) lines.push('print(measure())', 'wait(2)');
  lines.push('collect()');
  await type(lines.join('\n'));
  await sleep(900);
  const seen = () =>
    ev(`(() => { const box = document.querySelector('.cm-scroller').getBoundingClientRect(), line = document.querySelector('.cm-activeLine')?.getBoundingClientRect();
      return Boolean(line) && line.bottom <= box.bottom + 1 && line.top >= box.top - 1; })()`);
  const height = () => ev(`document.querySelector('.cm-scroller').clientHeight`);
  const before = await height();
  T('Cursor am Ende sichtbar', await seen());
  T('Beim Tippen noch kein Hinweis', await ev(`document.querySelector('#mission-almost').hidden`));
  await click('#run');
  T('Hinweis: ausgeschrieben statt Schleife', await shows('#mission-almost', L(/An sich richtig.*Schleife/s, /Right as far.*loop/s)), await text('#mission-almost'));
  await until(async () => (await height()) < before, 3000);
  await sleep(300);
  T('Codefenster ist kleiner geworden', (await height()) < before, [before, await height()]);
  T('Cursor bleibt sichtbar', await seen());
  await shot('cursor');
  const { finding } = await api('help', { name: 'main.py' });
  T('Hilfe erklärt den kürzeren Weg', L(/kürzer/, /shorter/).test(finding.title), finding);
  // Absichtlich nach oben gescrollt: dort bleiben
  await ev(`document.querySelector('.cm-scroller').scrollTop = 0`);
  await sleep(300);
  await type('build(Thing.DRILL)\nfor i in range(5):\n    wait(2)\n    print(measure())\ncollect()');
  await until(() => ev(`!document.querySelector('#stop').disabled`), 1000);
  if (!(await ev(`document.querySelector('#stop').disabled`))) await click('#stop');
  await sleep(2500);
  await click('#run');
  T('Mit Schleife geschafft', await until(async () => (await api('peek')).mission > 26, 30000), await text('#mission'));
}
close();
