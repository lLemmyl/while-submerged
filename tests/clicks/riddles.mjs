// Klicktest: Rätsel lösen, alle drei Arten, mit Maus und Tastatur.
// node tests/clicks/riddles.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, command, ev, api, click, shot, close } = await open({ name: `riddles_${lang}_${size}`, lang, mission: 'either', speed: '4', size, minutes: 4 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const press = async (name, code) => { for (const type of ['keyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: code, ...(name === 'Enter' && type === 'keyDown' ? { text: '\r' } : {}) }); };
const verdict = (wanted) => until(async () => wanted.test(await text('#riddles .verdict')), 8000);
const card = async (words) => { await ev(`(() => { document.querySelectorAll('[data-hit]').forEach((n) => n.removeAttribute('data-hit')); [...document.querySelectorAll('#riddles .cards button')].find((n) => n.textContent === ${JSON.stringify(words)}).setAttribute('data-hit', ''); })()`); await click('[data-hit]'); };
const fits = async (name) => {
  await until(() => ev(`document.querySelector('#riddles').getAnimations().every((a) => a.playState !== 'running')`), 8000);   // erst wenn das Fenster steht
  const over = await ev(`(() => { const d = document.querySelector('#riddles').getBoundingClientRect(), b = document.querySelector('.riddle-body'), m = document.querySelector('#riddles .dialog-buttons').getBoundingClientRect();
    return [b.scrollWidth - b.clientWidth, d.bottom - innerHeight, m.bottom - d.bottom, Math.min(...[...document.querySelectorAll('#riddles button')].filter((n) => n.checkVisibility()).map((n) => n.getBoundingClientRect().height))]; })()`);
  T(`Passt: ${name}`, over[0] <= 1 && over[1] <= 0 && over[2] <= 0 && over[3] >= 30, over);
};

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 15000);
await ev(`document.querySelector('#concept').close()`);
await sleep(300);
const { riddles, missions } = await api('init');
const goTo = async (key) => {
  const at = riddles.findIndex((r) => r.key === key);
  for (let i = 0; i < 20 && !(await text('#riddles small')).startsWith(`${at + 1} `); i++) await click(`#riddles [data-${Number((await text('#riddles small')).split(' ')[0]) > at + 1 ? 'back' : 'next'}]`);
  await sleep(150);
};

// --- Knopf auf der Karte: bleibt, bis das Rätsel gelöst oder weggelegt ist, auch wenn es schon eine Weile offen ist
const here = missions.findIndex((m) => m.key === 'either');
T('Auf der Karte steht das offene Rätsel', !riddles.some((r) => r.after === here - 1) && (await ev(`document.querySelector('#mission-riddle').checkVisibility()`)));

// --- Ausgabe vorhersagen
await click('#open-menu');
await shot('menue');
T('Zähler im Menü', /0 \/ \d/.test(await text('#open-riddles')), await text('#open-riddles'));
await click('#open-riddles');
T('Fenster offen', await until(() => ev(`document.querySelector('#riddles').open`), 5000));
await fits('print');
await card('Ping\nPong');
T('Falsch mit Hinweis', await verdict(/Noch nicht|Not yet/), await text('.verdict'));
await shot('falsch');
await card('Ping\nPong\nPing');
T('Richtig mit Erklärung', await verdict(/Richtig|Correct/), await text('.verdict'));
T('Belohnung', /\+\d+ /.test(await text('.verdict')), await text('.verdict'));
await fits('gelöst');
await shot('richtig');
await until(async () => (await api('peek')) && ev(`document.querySelector('#open-riddles small').textContent.startsWith('1 ')`), 5000);
await click('#riddles .primary');
T('Nächstes Rätsel', await until(async () => (await text('#riddles small')).startsWith('2 '), 4000), await text('#riddles small'));

// --- Reihenfolge, nur mit der Tastatur
await goTo('build_loop');
await fits('order');
await shot('reihenfolge');
const lines = ['for i in range(3):', '    print("Ping")', 'print("Pong")'];
for (let i = 0; i < lines.length; i++) {
  for (let turn = 0; turn < 3; turn++) {
    const at = await ev(`[...document.querySelectorAll('.cards .line code')].findIndex((n) => n.textContent === ${JSON.stringify(lines[i])})`);
    if (at === i) break;
    await ev(`document.querySelectorAll('.cards .line')[${at}].querySelector('[data-by="-1"]').focus()`);
    await press('Enter', 13);
    await sleep(120);
  }
}
await click('#riddles .primary');
T('Reihenfolge richtig', await verdict(/Richtig|Correct/), await text('.cards'));

// --- Lücken
await goTo('compare_gap');
T('Erst füllen, dann prüfen', await ev(`document.querySelector('#riddles .primary').disabled`));
await card('<');
await card('else');
await fits('gap');
await shot('luecke');
await click('#riddles .primary');
T('Lücke falsch', await verdict(/Noch nicht|Not yet/), await text('.verdict'));
await click('#riddles .hole');
await card('>');
await click('#riddles .primary');
T('Lücke richtig', await verdict(/Richtig|Correct/), [await text('.source'), await text('.verdict')]);
await click('#riddles .close');
T('Gespeichert', (await api('progress')).feats.find((f) => f.key === 'riddles').have === 3);

// --- Auch mit der größten Schrift
await ev(`document.documentElement.style.setProperty('--type', 1.3)`);
await click('#open-menu');
await click('#open-riddles');
await sleep(300);
await fits('große Schrift');
await shot('gross');
await close();
