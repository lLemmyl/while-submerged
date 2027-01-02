// Klicktest: ein Projekt finden, bauen, unterbrechen, weiterbauen und schaffen.
// node tests/clicks/projects.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, api, click, type, shot, close } = await open({ name: `projects_${lang}_${size}`, lang, mission: 'drive', speed: '4', size, minutes: 5 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const seen = selector => ev(`Boolean(document.querySelector(${JSON.stringify(selector)})?.checkVisibility())`);
const opened = () => until(() => ev(`document.querySelector('#projects').open`), 8000);
const code = () => ev(`[...document.querySelectorAll('.cm-line')].map((l) => l.textContent).join('\\n')`);
const fits = async (name) => {
  await until(() => ev(`document.querySelector('#projects').getAnimations().every((a) => a.playState !== 'running')`), 8000);   // erst wenn das Fenster steht
  const over = await ev(`(() => { const d = document.querySelector('#projects').getBoundingClientRect(), b = document.querySelector('.projects-list');
    return [b.scrollWidth - b.clientWidth, d.bottom - innerHeight, -d.top, Math.min(...[...document.querySelectorAll('#projects button')].filter((n) => n.checkVisibility()).map((n) => n.getBoundingClientRect().height))]; })()`);
  T(`Passt: ${name}`, over[0] <= 1 && over[1] <= 0 && over[2] <= 0 && over[3] >= 30, over);
};

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 4000);
await ev(`document.querySelector('#concept').close()`);
await sleep(300);

// --- Knopf auf der Karte, weil die Mission davor einen Abschnitt beendet
T('Knopf auf der Karte', await until(() => seen('#mission-project'), 8000));
await click('#mission-project');
T('Fenster offen', await opened());
T('Nur das erste ist offen', (await ev(`document.querySelectorAll('.projects-list article').length`)) === 1 && await seen('.projects-list .next'), await text('.projects-list'));
await fits('Liste');
await shot('liste');
await click('.projects-list article button');
T('Eigene Datei', await until(async () => (await text('#tabs, .tabs')).includes(lang === 'de' ? 'Projekt' : 'Project'), 8000), await text('.tabs'));
T('Karte zeigt das Projekt', await until(async () => /Der erste Bericht|The first report/.test(await text('#mission h2')), 8000), await text('#mission'));
T('Keine Erklärung nötig', !(await seen('#mission-news')) && !(await seen('#mission-project')));
T('Ohne Programm ist noch nichts fast geschafft', !(await seen('#mission-almost')), await text('#mission-almost'));
T('Ein Zettel sagt, dass der eigene Vorrat sicher ist', await until(async () => (await seen('#stores')) && /sicher an Bord|safe on board|On board|An Bord|Übungsfeld|practice field/.test(await text('#stores')), 5000), await text('#stores'));
T('Er verdeckt nichts Wichtiges', await ev(`(() => { const a = document.querySelector('#stores').getBoundingClientRect(), b = document.querySelector('#resources').getBoundingClientRect(), p = document.querySelector('#panel').getBoundingClientRect(); return a.top >= b.bottom && a.right <= p.left + 1; })()`));
await shot('projekt');

// --- Unterbrechen und weiterbauen: Der Code bleibt
await type('print("Ahoy")\n');
await sleep(1500);
await click('#mission-end');
T('Zurück bei der Farm', await until(async () => !/Der erste Bericht|The first report/.test(await text('#mission h2')), 8000), await text('#mission h2'));
T('Auf der Farm ist der Zettel weg', !(await seen('#stores')));
await click('#open-menu');
T('Zähler im Menü', /0 \/ 1/.test(await text('#open-projects')), await text('#open-projects'));
await shot('menue');
await click('#open-projects');
T('Weiterbauen', (await opened()) && /Weiterbauen|Keep building/.test(await text('.projects-list article button')), await text('.projects-list article button'));
await click('.projects-list article button');
T('Code ist noch da', await until(async () => (await code()).includes('Ahoy'), 8000), await code());

// --- Hilfe: Tipps, dann ein Beispiel statt „der“ Lösung
await click('#open-coach');
await until(() => seen('.coach-body .primary'), 15000);
// Oben kann noch etwas nachrücken und den Knopf verschieben, dann geht der Klick daneben: noch einmal, wie ein Mensch auch
const hints = () => ev(`document.querySelectorAll('.coach-more p').length`);
for (let i = 1; i <= 3; i++) for (let k = 0; k < 4 && (await hints()) < i; k++) { await click('.coach-body .primary'); await until(async () => (await hints()) >= i, 1500); }
T('Beispiel statt Lösung', /Ein Beispiel zeigen|Show an example/.test(await text('.coach-body .primary')), await text('.coach-body .primary'));
await shot('hilfe');
await click('#open-coach');

// --- Anders lösen als im Beispiel
await type('print("Ahoy, captain!")\nrounds = 0\nwhile rounds < 6:\n    if can_collect():\n        collect()\n        rounds = rounds + 1\n    wait(1)\nprint("Nodules:", count(Item.NODULE))');
T('Sieht richtig aus', await until(async () => /Sieht richtig aus|Looks right/.test(await text('#mission-almost')), 45000), await text('#mission-almost'));
const before = (await api('peek')).items?.nodule;
await click('#run');
T('Geschafft', await until(async () => /Geschafft|Done/.test(await text('#mission-note')), 90000), [await text('#mission-note'), await text('#mission-almost'), await text('#console-lab')]);
await shot('geschafft');
T('Meldung mit Belohnung', /\+\d+\s/.test(await text('#toast')), [before, await text('#toast')]);
await click('#mission-end');
await until(async () => !/Der erste Bericht|The first report/.test(await text('#mission h2')), 8000);
await sleep(300);
T('Knopf ist weg', !(await seen('#mission-project')));
await click('#open-menu');
T('Gezählt', await until(async () => /1 \/ 1/.test(await text('#open-projects')), 5000), await text('#open-projects'));
T('Erfolg zählt mit', (await api('progress')).feats.find((f) => f.key === 'projects').have === 1);

// --- Auch mit der größten Schrift
await ev(`document.documentElement.style.setProperty('--type', 1.3)`);
await click('#open-projects');
await opened();
await fits('große Schrift');
await shot('gross');
await close();
