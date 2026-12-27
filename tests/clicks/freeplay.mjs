// Klicktest: freies Spiel nach der Station. Aufgabe des Tages, eigenes Ziel und das Außenfeld.
// node tests/clicks/freeplay.mjs de|en [GRÖSSE]
import fs from 'node:fs';
import path from 'node:path';
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, api, click, type, shot, close } = await open({ name: `freeplay_${lang}_${size}`, lang, mission: 'station', speed: '8', size, minutes: 8,
  prepare: (folder) => {   // die Station steht schon
    const file = path.join(folder, 'save.json'), save = JSON.parse(fs.readFileSync(file, 'utf8'));
    save.missions.push('station');
    save.levels.station = save.levels.surface = 1;
    save.won_at ??= 1;
    save.station_at = save.time;
    fs.writeFileSync(file, JSON.stringify(save));
  } });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = (selector) => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const seen = (selector) => ev(`Boolean(document.querySelector(${JSON.stringify(selector)})?.checkVisibility())`);
const isOpen = () => ev(`document.querySelector('#free').open`);
const field = () => ev(`document.querySelector('#free .free-own .goals')?.innerText ?? ''`);
const fits = async (name) => {
  await until(() => ev(`document.querySelector('#free').getAnimations().every((a) => a.playState !== 'running')`), 8000);   // erst wenn das Fenster steht
  const over = await ev(`(() => { const d = document.querySelector('#free').getBoundingClientRect(), b = document.querySelector('.free-body');
    return [b.scrollWidth - b.clientWidth, d.bottom - innerHeight, -d.top, 36 - Math.min(...[...document.querySelectorAll('#free .free-body :is(button, input, select)')].filter((n) => n.checkVisibility()).map((n) => n.getBoundingClientRect().height))]; })()`);
  T(`Passt: ${name}`, over.every((n) => n <= 1), over);
};
const put = (selector, value) => ev(`(() => { const n = document.querySelector(${JSON.stringify(selector)}); n.value = ${JSON.stringify(value)}; n.dispatchEvent(new Event('change', { bubbles: true })); })()`);

await click('#play');
await sleep(600);

// --- Die Karte zeigt die Aufgabe des Tages
T('Karte: Aufgabe des Tages', await until(async () => /Aufgabe des Tages|Task of the day/.test(await text('#mission .mission-count')), 8000), await text('#mission'));
T('Balken und Knopf', (await ev(`document.querySelectorAll('#mission .goals > div').length`)) > 0 && await seen('#mission-free'), await text('#mission'));
const filled = () => ev(`parseFloat(document.querySelector('#mission .mission-count i').style.getPropertyValue('--p'))`), start = await filled();
T('Der Balken oben ist nicht schon voll', start < 60, start);
await shot('karte');
await click('#mission-free');
T('Fenster offen', await until(isOpen, 5000));
await fits('Fenster');
T('Belohnung steht da', /1 Modul|1 module/.test(await text('.free-day small')), await text('.free-day'));
T('Heute gibt es nichts zu tauschen', !(await seen('[data-swap]')));
await shot('fenster');

// --- Eigenes Ziel setzen und erreichen
await put('#free [name=item]', 'nodule');
await put('#free [name=amount]', '40');
await ev(`document.querySelector('.free-own .primary').scrollIntoView({ block: 'center' })`);
await click('.free-own .primary');
T('Ziel steht da', await until(async () => /\b40\b/.test(await field()), 5000), await field());
await put('#free [name=amount]', '');
await click('.free-own .primary');
await sleep(400);
T('Ohne Zahl passiert nichts', /\b40\b/.test(await field()), await field());
await shot('ziel');
await click('#free .close');
T('Ziel auch auf der Karte', await until(async () => /\b40\b/.test(await text('#mission .goals')), 5000), await text('#mission .goals'));
await type('while True:\n    collect()\n    move(North)\n');
await sleep(400);
await click('#run');
T('Ziel erreicht', await until(async () => /Dein Ziel|Your goal/.test(await text('#toast')), 180000), [await text('#toast'), await text('#mission .goals')]);
await shot('erreicht');
await click('#stop');

// --- Das Menü führt auch dorthin, mit der größten Schrift
await ev(`document.documentElement.style.setProperty('--type', 1.3)`);
await click('#open-menu');
await click('#open-free');
T('Über das Menü', await until(isOpen, 5000));
T('Fenster sagt: erreicht', /Erreicht|Reached/.test(await text('.free-own p')), await text('.free-own'));
await fits('große Schrift');
await shot('gross');
await ev(`document.documentElement.style.removeProperty('--type')`);

// --- Außenfeld: 14, dann 16 Felder breit
await api('grant', { keys: ['pearl', 'coin', 'module', 'nodule', 'ore', 'crystal', 'data', 'relic'] });
await ev(`document.querySelector('[data-upgrades]').scrollIntoView({ block: 'center' })`);
await click('[data-upgrades]');
T('Upgrades offen', await until(() => seen('#upgrades'), 5000));
const known = await ev(`(() => { const n = [...document.querySelectorAll('#tree .node')].at(-1); return [n.innerText, n.hidden, document.querySelector('#tree').classList.contains('wide')]; })()`);
T('Außenfeld steht im Baum', /Außenfeld|Outer field/.test(known[0]) && !known[1] && known[2], known);
for (let level = 6; level > 0; level--) await api('unlock', { key: 'size' });
await ev(`[...document.querySelectorAll('#tree .node')].at(-1).scrollIntoView({ block: 'center', inline: 'center' })`);
await shot('baum');
for (const level of [1, 2]) {
  T(`Stufe ${level} gekauft`, await until(async () => (await ev(`[...document.querySelectorAll('#tree .node')].at(-1).querySelectorAll('.on').length`)) >= level
    || (await ev(`(() => { const b = [...document.querySelectorAll('#tree .node')].at(-1).querySelector('.buy'); if (!b.disabled) b.click(); return false; })()`)), 8000));
}
await click('#upgrades .close');
T('Kein Platz mehr zu kaufen', await until(async () => { await click('#mission-free'); await sleep(300); const gone = !(await seen('.free-room')); await click('#free .close'); return gone; }, 8000));
await type('print(get_size())\n');
await sleep(400);
await click('#run');
T('Das Feld ist 16 breit', await until(async () => /\b16\b/.test(await text('#console')), 20000), await text('#console'));
await sleep(3500);
await shot('feld16');
await close();
