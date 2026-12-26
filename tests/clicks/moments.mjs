// Klicktest: „Die Zeit steht“, solange kein Programm läuft, und die einmalige Frage nach Feedback.
// node tests/clicks/moments.mjs de|en [GRÖSSE] [early]   early: nur der ganze Satz am Anfang des Spiels
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850', german = lang === 'de', early = process.argv[4] === 'early';
const { say, bad, ev, click, type, shot, close, api } = await open({ name: `moments_${lang}_${size}${early ? '_early' : ''}`, lang, mission: early ? 'sequence' : 'first_drill', speed: '4', size, minutes: 4, asked: '' });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = (selector) => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const shows = (selector) => ev(`document.querySelector(${JSON.stringify(selector)}).checkVisibility()`);
const asks = () => ev(`document.querySelector('#dialog').open`);
const shut = async () => { await until(() => ev(`document.querySelector('#concept').open`), 12000); await ev(`document.querySelector('#concept').close()`); await sleep(500); };

// --- Die Zeit steht
T('Im Hauptmenü steht nichts davon', !(await shows('#clock')));
await click('#play');
await shut();
T('Ohne Programm steht die Zeit', await until(() => shows('#clock'), 5000));
T(early ? 'Am Anfang steht ein ganzer Satz da' : 'Später reicht der kurze Hinweis', (early ? /Programm läuft\.$|program is running\.$/ : /^(Die Zeit steht|Time stands still)$/).test((await text('#clock')).trim()), await text('#clock'));
const free = await ev(`(() => { const [c, p, r] = ['#clock', '#panel', '#resources'].map((id) => document.querySelector(id).getBoundingClientRect()); return c.left >= 0 && c.right <= p.left && c.bottom <= innerHeight && c.top > r.bottom && c.height >= 40; })()`);
T('Sitzt frei unten in der Welt', free);
await shot('zeit_steht');
if (early) await close();
await click('#clock');
T('Klick erklärt es im Handbuch', await until(() => ev(`document.querySelector('#handbook .hit')?.textContent === '${german ? 'Zeit' : 'Time'}'`), 4000));
T('Und steht dort oben auf der Seite', await until(() => ev(`(() => { const top = document.querySelector('#handbook .hit').getBoundingClientRect().top - document.querySelector('#handbook article').getBoundingClientRect().top; return top > -5 && top < 80; })()`), 3000));
await shot('handbuch');
await click('#handbook .close');
await type('wait(20)');
await click('#run');
T('Mit Programm ist der Hinweis weg', await until(async () => !(await shows('#clock')), 3000));
await sleep(1500);
T('Und bleibt weg', !(await shows('#clock')));
T('Danach kommt er wieder', await until(() => shows('#clock'), 15000));

// --- Die Frage kommt nach einer geschafften Mission in einem ruhigen Moment, und nur einmal
T('Vorher fragt niemand', !(await asks()));
await type('build(Thing.DRILL)\nwait(10)\ncollect()');
await click('#run');
T('Mission geschafft', await until(() => ev(`!document.querySelector('#toast').hidden`), 30000));
T('Nicht gleich', !(await asks()));
await until(() => ev(`document.querySelector('#concept').open`), 12000);
await click('#concept .close');   // ein echter Klick: Ab hier zählt die Ruhe von vorn
await sleep(500);
await click('.cm-content');
await sleep(3000);
T('Nicht, während jemand etwas tut', !(await asks()));
T('In Ruhe fragt das Spiel', await until(asks, 15000));
await shot('frage');
T('Passt ohne Schieben ins Fenster', await ev(`(() => { const d = document.querySelector('#dialog'); return d.scrollHeight <= d.clientHeight + 1; })()`));
await click('#dialog .primary');
T('Ja öffnet das Fenster für Feedback', await until(() => ev(`document.querySelector('#feedback').open`), 5000));
T('Ohne Text geht nichts ab', await ev(`document.querySelector('#feedback .primary').disabled && document.querySelector('#feedback select').value === 'other'`));
await shot('feedback');
await click('#feedback [data-cancel]');
T('Gemerkt', (await ev(`localStorage.getItem('asked')`)) === 'once');
await close();
