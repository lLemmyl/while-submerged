// Was das Spiel von selbst zeigt: Hinweise, Erklärungen, „Fast geschafft“, Rätsel und Projekte.
// node tests/clicks/tips.mjs SPRACHE TEIL [GRÖSSE]
// TEIL 1: Hinweise in einem neuen und einem zweiten Spiel. TEIL 2: Karte, Rätsel und Projekte. TEIL 3: Vorspringen, Können, Entwicklermodus. TEIL 4: ein zweites Spiel
import fs from 'node:fs';
import { open, sleep, until } from './browser.mjs';
const [, , lang = 'de', part = '1', size = '1400x850'] = process.argv;
const { data, say, bad, command, ev, api, click, type, shot, reloaded, close } = await open({
  name: `tips_${lang}_${part}_${size}`, lang, speed: '4', size, minutes: 5, mission: { 2: 'loop', 3: 'speed', 4: 'loop' }[part],
});
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const L = (de, en) => (lang === 'en' ? en : de);
const text = selector => ev(`(n => n && n.getClientRects().length ? n.innerText : '')(document.querySelector(${JSON.stringify(selector)}))`);
const shown = selector => ev(`Boolean(document.querySelector(${JSON.stringify(selector)})?.getClientRects().length)`);
const calm = () => ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.querySelector('#menu').hidden = true; })()`);
const tip = () => text('#tour h2');
const poke = code => api('poke', { code });
/** Stellt das Spiel vor diese Mission, als wären alle davor geschafft */
const goTo = key => poke(`from game import missions\nworld.mission = [m.key for m in missions.MISSIONS].index('${key}')`);
/** Wartet auf die Erklärung der Mission und schließt sie wie ein Spieler */
const explained = async () => { const came = await until(() => shown('#concept'), 25000); await sleep(400); await calm(); return came; };
const tours = () => ev(`document.querySelector('#tour').hidden === false`);

const names = { help: L(/Ein Fehler/, /A mistake/), book: L(/Zum Nachlesen/, /To look things up/), step: L(/Zeile für Zeile/, /Watch line by line/), fast: L(/Zeitraffer/, /Fast-forward/) };

if (part === '1') {
  const begin = async () => { await click('#play'); T('Die Einführung kommt', await until(tours, 15000)); };
  await begin();
  await ev(`[...document.querySelectorAll('#tour button')].find((b) => /^(Überspringen|Skip)$/.test(b.textContent)).click()`);
  T('… und lässt sich überspringen', await until(async () => !(await tours()), 3000));
  await sleep(1200);
  await calm();
  await type('collekt()');
  await click('#run');
  T('Trotzdem hilft beim ersten Fehler ein Hinweis', await until(async () => names.help.test(await tip()), 12000), await tip());
  await shot('hilfe');
  await click('#tour .primary');
  // Ein Fenster ist offen: Der Hinweis wartet, statt verloren zu gehen
  await goTo('first_move');
  T('Die Erklärung geht auf', await explained());
  await click('#open-handbook');
  await sleep(6000);
  T('Neben einem offenen Fenster kommt kein Hinweis', !(await tours()));
  await click('#handbook .close');
  T('Danach kommt er', await until(async () => names.book.test(await tip()), 60000), await tip());
  await shot('nachlesen');
  await click('#tour .primary');
  T('Im Spielstand vermerkt', await until(() => { const { seen } = JSON.parse(fs.readFileSync(data + '/desk.json')); return ['tour', 'tip:help', 'tip:book'].every(n => seen.includes(n)); }, 5000));
  // Mitten im Tippen nie
  await goTo('repeat');
  await explained();
  await reloaded(() => command('Page.reload'));
  await click('#play');
  for (let i = 0; i < 9; i++) { await type(`wait(${i})`); await sleep(700); }
  T('Mitten im Tippen kommt keiner', !(await tours()));
  T('In der Pause danach schon', await until(async () => names.step.test(await tip()), 15000), await tip());
  await click('#tour .primary');
  // Ausschalten und wieder einschalten
  await click('#open-menu');
  await click('#tips');
  T('Ausgeschaltet', await until(() => JSON.parse(fs.readFileSync(data + '/save.json')).tips === false, 5000));
  await poke(`world.levels['fast_forward'] = 1`);
  await calm();
  await sleep(5000);
  T('Ohne Hinweise bleibt es still', !(await tours()) && (await shown('#pace')));
  await click('#open-menu');
  await click('#tips');
  await sleep(300);
  await reloaded(() => command('Page.reload'));
  await click('#play');
  T('Wieder an: Zeitraffer wird erklärt', await until(async () => names.fast.test(await tip()), 20000), await tip());
  await click('#tour .primary');
  await poke(`world.levels['fast_forward'] = 2`);
  T('Mehr Tempo: nur eine kurze Meldung', await until(async () => /3×/.test(await text('#toast')), 8000), await text('#toast'));
}

if (part === '2') {
  await click('#play');
  T('Die Erklärung kommt', await explained());
  T('Danach leuchtet der Knopf nicht mehr', !(await ev(`document.querySelector('#mission-news').classList.contains('new')`)));
  // --- Fast geschafft
  await type('collect()\nwait(4)\ncollect()\nwait(4)\ncollect()\nwait(4)\ncollect()\nwait(4)');
  await click('#run');   // der Hinweis kommt erst, wenn es so gestartet wurde, nie beim Tippen
  T('„Fast geschafft“ steht groß da', await until(async () => L(/Fast geschafft/, /Almost there/).test(await text('#mission-almost b')), 15000), await text('#mission-almost'));
  await sleep(800);
  await shot('fast');
  await api('stop');
  await type('while True:\n    collect()\n    wait(4)');
  T('„Sieht richtig aus“', await until(async () => L(/Sieht richtig aus/, /Looks right/).test(await text('#mission-almost b')), 25000), await text('#mission-almost'));
  await shot('richtig');
  await click('#run');
  T('„Läuft“ oder schon geschafft', await until(async () => L(/Läuft/, /Running/).test(await text('#mission-almost b')) || (await api('peek')).key !== 'loop', 6000), await text('#mission-almost'));
  await shot('laeuft');
  // --- Kaufen: der Weg zum Upgrade ist von Anfang an zu sehen
  await until(async () => (await api('peek')).key === 'speed' || (await api('peek')).key !== 'loop', 25000);
  await api('stop');
  await goTo('drive');
  await poke(`world.items['nodule'] = 0`);
  await explained();
  T('Der Kaufknopf zeigt den Weg', await until(() => ev(`document.querySelector('#mission-buy').classList.contains('goal') && document.querySelector('#open-upgrades').classList.contains('goal')`), 6000));
  await shot('kaufen');
  await click('#open-upgrades');
  await sleep(500);
  T('Das gesuchte Upgrade ist in der Mitte und markiert', await ev(`(() => { const a = document.querySelector('.tree-scroll').getBoundingClientRect(), b = document.querySelector('.node.goal').getBoundingClientRect(); return b.left >= a.left && b.right <= a.right && b.top >= a.top && b.bottom <= a.bottom; })()`));
  await shot('upgrades');
  await click('#upgrades .close');
  await poke(`world.items['nodule'] = 500`);
  T('Reicht es, leuchtet „Jetzt kaufen“', await until(() => ev(`(b => b.classList.contains('call') && !b.classList.contains('goal') && /Jetzt kaufen|Buy now/.test(b.textContent))(document.querySelector('#mission-buy'))`), 6000));
  // --- Rätsel: bleiben auf der Karte, bis sie gelöst oder weggelegt sind
  await goTo('calculate');
  await explained();
  T('Das Rätsel bleibt auf der Karte', await until(() => shown('#mission-riddle'), 5000));
  await click('#mission-riddle');
  await until(() => ev(`document.querySelector('#riddles').open`), 4000);
  await shot('raetsel');
  await click('#riddles .aside');
  await click('#riddles .close');
  T('Weggelegt', await until(async () => !(await shown('#mission-riddle')), 4000));
  await goTo('shop');
  T('Ein neues kommt wieder dazu', await until(() => shown('#mission-riddle'), 9000));
  T('Und ist als neu markiert', await ev(`document.querySelector('#mission-riddle').classList.contains('fresh')`));
  await explained();
  await click('#open-menu');
  T('Im Menü stehen beide', (await shown('#open-riddles')) && (await shown('#open-projects')), [await text('#open-riddles'), await text('#open-projects')]);
  await shot('menue');
  await calm();
  // --- Projekt: Meldung, Karte, weglegen
  const init = await api('init'), at = init.projects[1].after, next = init.missions[at + 1].key;
  await goTo(init.missions[at].key);
  await sleep(800);
  await calm();
  // Mitschreiben, was gemeldet wird: Auf einem langsamen Rechner ist die Meldung sonst schon wieder weg, bevor jemand hinsieht
  await ev(`(() => { const box = document.querySelector('#toast'); window.told = []; new MutationObserver(() => told.push(box.textContent)).observe(box, { childList: true, subtree: true, characterData: true }); })()`);
  await goTo(next);
  T('Ein neues Projekt meldet sich', await until(async () => { await calm(); return ev(`told.some((line) => line.includes(${JSON.stringify(init.projects[1].title)}))`); }, 30000), await ev('told'));
  await shot('projekt');
  await calm();
  T('Es steht auf der Karte', await until(() => shown('#mission-project'), 5000));
  await click('#mission-project');
  await until(() => ev(`document.querySelector('#projects').open`), 4000);
  await shot('projekte');
  await click('#projects > .aside');
  await click('#projects .close');
  T('Auch das lässt sich weglegen', await until(async () => !(await shown('#mission-project')), 4000));
}

if (part === '3') {
  await click('#play');
  await explained();
  // --- Wer schon programmieren kann
  await click('#open-menu');
  await click('#experienced');
  await until(() => shown('#dialog'), 5000);
  await click('#dialog [value=ok]');
  await calm();
  await goTo('ask');
  T('Könner: Kein Fenster, aber „Neu“ am Knopf', await until(() => ev(`document.querySelector('#mission-news').classList.contains('new') && !document.querySelector('#concept').open`), 6000));
  T('Könner bekommen auch Rätsel', await until(() => shown('#mission-riddle'), 6000));
  await sleep(1500);
  await shot('neu');
  await click('#mission-news');
  await until(() => ev(`document.querySelector('#concept').open`), 4000);
  await calm();
  T('Gelesen: nicht mehr neu', await until(() => ev(`!document.querySelector('#mission-news').classList.contains('new')`), 3000));
  // --- Entwicklermodus: springen zeigt alles wie beim ersten Mal, auch zweimal dieselbe Mission
  await api('developer', { on: true });
  await reloaded(() => command('Page.reload'));
  await click('#play');
  await sleep(800);
  await calm();
  const jump = key => ev(`(s => { s.value = '${key}'; s.onchange(); })(document.querySelector('#dev select'))`);
  for (const key of ['choose', 'choose', 'lookup']) {
    await jump(key);
    T(`Sprung: ${key} wird erklärt`, await until(() => ev(`document.querySelector('#concept').open`), 15000));
    await calm();
    await sleep(500);
  }
  T('Nach dem Sprung gibt es Rätsel und Projekte', (await shown('#mission-riddle')) || (await shown('#mission-project')));
  await click('#open-menu');
  T('Sie sind offen, nicht gelöst', /^0 \/ \d+$/.test(await text('#open-riddles small')) && /^0 \/ \d+$/.test(await text('#open-projects small')), [await text('#open-riddles small'), await text('#open-projects small')]);
  await calm();
  await api('dev', { action: 'done', value: true, key: null });
  T('„Alles geschafft“ löst sie', await until(() => ev(`/^(\\d+) \\/ \\1$/.test(document.querySelector('#open-riddles small').textContent)`), 6000));
  await ev(`[...document.querySelectorAll('#dev button')].find((b) => /Rätsel und Projekte|Puzzles and projects/.test(b.textContent)).click()`);
  T('Ein Knopf macht sie wieder auf', await until(() => ev(`/^0 /.test(document.querySelector('#open-riddles small').textContent)`), 6000));
}

if (part === '4') {
  // Nach einem weiter gespielten Spiel fängt ein zweites wieder ganz von vorn an
  await click('#play');
  await explained();
  await click('#open-menu');
  await click('#to-start');
  await click('#start-new');
  await until(() => shown('#dialog'), 5000);
  T('Zweites Spiel', await reloaded(() => click('#dialog .primary')), [await text('#dialog'), await ev('document.body.className'), await ev('window.old'), await text('#toast')]);
  await shot('zweites');
  if (await ev(`document.body.classList.contains('menu')`)) await click('#play');
  T('Auch dort kommt die Einführung', await until(tours, 15000));
  await ev(`[...document.querySelectorAll('#tour button')].find((b) => /^(Überspringen|Skip)$/.test(b.textContent)).click()`);
  await sleep(1200);
  await calm();
  await type('collekt()');
  await click('#run');
  T('… und der Hinweis beim ersten Fehler', await until(async () => names.help.test(await tip()), 12000), await tip());
}
close();
