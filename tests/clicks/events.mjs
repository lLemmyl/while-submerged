// Klicktest: Ereignisse im Meer. Anzeige, Modelle, ein Programm holt die Kiste, das Upgrade steht im Baum.
// node tests/clicks/events.mjs de|en [GRÖSSE]
import fs from 'node:fs';
import path from 'node:path';
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850', german = lang === 'de';
const { say, bad, ev, click, type, shot, close, data } = await open({ name: `events_${lang}_${size}`, lang, mission: 'mussel_bed', speed: '4', size, minutes: 7,
  prepare: (folder) => change(folder, Number(process.env.AGO ?? 12)) });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
/** Der Ausguck ist schon gekauft. ago: Sekunden seitdem. 12 = Kiste, 200 bis 240 meist Strömung, 320 bis 360 meist Schildkröte */
function change(folder, ago) {
  const file = path.join(folder, 'save.json'), save = JSON.parse(fs.readFileSync(file, 'utf8'));
  save.time = Math.max(save.time, 1000);
  save.levels.lookout = 1;
  save.sea = { seed: 5, since: save.time - ago, taken: -1 };
  fs.writeFileSync(file, JSON.stringify(save));
}
const text = (selector) => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 6000);
await ev(`document.querySelector('#concept').open && document.querySelector('#concept').close()`);
await sleep(2500);
if (process.env.AGO) { say(await text('#sea')); await shot('bild'); await close(); }
T('Anzeige nennt die Kiste', (german ? /^Kiste auf Feld \d+, \d+$/ : /^Chest on tile \d+, \d+$/).test((await text('#sea')).trim()), await text('#sea'));
const over = await ev(`(() => { const [a, b, p] = ['#sea', '#resources', '#panel'].map((id) => document.querySelector(id).getBoundingClientRect()); return [b.bottom - a.top, a.right - p.left, 40 - a.height]; })()`);
T('Sitzt unter den Rohstoffen und ist groß genug', over.every((n) => n <= 0), over);
await shot('kiste');
await click('#sea');
T('Klick öffnet das Handbuch', await until(async () => /get_event\(\)/.test(await text('#handbook article')), 5000), (await text('#handbook article')).slice(0, 80));
await shot('handbuch');
await click('#handbook .close');

// --- Ein Programm liest das Ereignis und holt die Kiste
await type('kind, data = get_event()\nx, y = data\nbefore = count(Item.RELIC)\nwhile get_x() < x: move(East)\nwhile get_x() > x: move(West)\nwhile get_y() < y: move(North)\nwhile get_y() > y: move(South)\nprint(kind, salvage(), get_event(), count(Item.RELIC) > before)');
await click('#run');
T('Programm holt die Kiste', await until(async () => /chest True None True/.test(await text('#console')), 100000), await text('#console'));
T('Danach ist die Anzeige weg', await until(() => ev(`document.querySelector('#sea').hidden`), 8000));

// --- Upgrade im Baum
await click('#open-upgrades');
await sleep(600);
T('Ausguck steht im Baum', (german ? /Ausguck/ : /Lookout/).test(await text('#tree')));
await shot('baum');
await click('#upgrades .close');
await close();
