// Klickt durch die Geschichte: Logbuch-Einträge, das Ende beider Kapitel, Zusammenfassung und Urkunde.
// node tests/clicks/story.mjs SPRACHE KAPITEL [BREITExHÖHE] [calm]     KAPITEL 1 oder 2, calm: mit „reduzierter Bewegung“
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { open, sleep, until } from './browser.mjs';
const [, , lang = 'de', part = '1', size, calm] = process.argv,
  one = part === '1',
  end = one ? 'surface' : 'station',
  name = `story_${lang}_${part}${calm ? '_calm' : ''}`;
const { data, say, bad, command, ev, api, click, shot, light, reloaded, close } = await open({
  name,
  lang,
  size,
  mission: one ? 'surface' : 'station',
  speed: '4',
  minutes: 8,
});
const T = (what, okay, info = '') => (okay ? say('ok', what) : bad(what, '>>', JSON.stringify(info)));
const L = (a, b) => (lang === 'en' ? b : a);
const text = s => ev(`document.querySelector(${JSON.stringify(s)})?.innerText ?? ''`);
const shows = s => ev(`document.querySelector(${JSON.stringify(s)})?.open === true`);
const has = name => ev(`document.body.classList.contains('${name}')`);
/** Nichts darf seitlich aus dem Fenster ragen, und die Knöpfe unten müssen zu sehen sein. */
const fits = async name =>
  T(
    name,
    await ev(`(() => { const box = document.querySelector('#ending'), body = box.querySelector('.ending-body'), r = box.querySelector('.primary').getBoundingClientRect();
      return body.scrollWidth <= body.clientWidth + 1 && r.bottom <= innerHeight && r.right <= innerWidth; })()`),
  );

const downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'submerged-saved-'));
await command('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: calm ? 'reduce' : 'no-preference' }] });
await api('desk', { seen: ['tour', 'tip:help', 'tip:book', 'tip:step', 'tip:look', 'tip:fast'] });
await reloaded(() => command('Page.reload'));
await click('#play');

// --- Logbuch: Der Eintrag kommt einmal je Abschnitt, vor der Erklärung
T('Erklärung geht auf', await until(() => shows('#concept'), 40000));
T('zuerst der Logbuch-Eintrag', (await text('#concept small')).toUpperCase() === L('LOGBUCH', 'LOGBOOK') || /^Log/.test(await text('#concept small')), await text('#concept small'));
T('Eintrag erzählt etwas', (await text('#concept .what')).length > 80 && (await ev(`[...document.querySelectorAll('#concept .how, #concept .words')].every(n => !n.getClientRects().length)`)));
await shot('logbook');
await click('#concept .primary');
await sleep(300);
T('danach die Erklärung', new RegExp(L('Erklärung', 'Explanation')).test(await text('#concept small')) && !(await ev(`document.querySelector('#concept').classList.contains('story')`)), await text('#concept small'));
await ev(`document.querySelector('#concept').close()`);
await sleep(300);
await click('#mission-news');
T('von Hand geöffnet nur die Erklärung', !(await ev(`document.querySelector('#concept').classList.contains('story')`)));
await ev(`document.querySelector('#concept').close()`);
await click('#mission-all');
await sleep(300);
const entries = await ev(`document.querySelectorAll('#missions .story').length`);
T('nachlesbar, aber nur bis hierher', entries === (one ? 16 : 24), entries);
await shot('missions');
await click('#missions .close');

// --- Schalter in den Einstellungen
const setting = on => until(() => JSON.parse(fs.readFileSync(data + '/settings.json')).story === on, 10000);
await click('#open-menu');
await click('#story');
T('Geschichte aus', await setting(false));
await click('#story');
T('Geschichte an', await setting(true));
await ev(`document.querySelector('#menu').hidden = true`);

// --- Das Ende des Kapitels
await api('grant', { keys: ['nodule', 'ore', 'crystal', 'data', 'relic', 'pearl', 'coin', 'alloy', 'glass', 'circuit', 'engine', 'module'] });
await sleep(2500);   // die geschenkten Vorräte schieben die Knöpfe noch einmal um
await click('#mission-news');   // ein Logbuch-Eintrag, der gerade noch offen ist
T('Eintrag ist noch offen', await until(() => shows('#concept'), 10000));
await api('unlock', { key: end });
T('Szene beginnt', await until(() => has('ending'), 15000));
T('Nichts liegt über der Szene', !(await ev(`document.querySelector('dialog[open]') !== null`)));
await sleep(calm ? 700 : 2500);
await shot('scene_1');
const film = Date.now();
if (!calm) for (const [i, wait] of (one ? [8000, 7000, 8000, 7000, 7000, 8000, 7000] : [6000, 6000, 6000, 6000, 6000, 6000]).entries()) {   // aus jeder Einstellung ein Bild
  await sleep(wait);
  await shot(`scene_${i + 2}`);
}
T('Fenster am Ende', await until(() => shows('#ending'), 90000));
if (!calm) T('Der Film ist nicht plötzlich vorbei', Date.now() - film > (one ? 45000 : 40000), Date.now() - film);
await sleep(600);
T('Geschichte zu Ende erzählt', (await text('#ending h2')) === (one ? L('Aufgetaucht!', 'Surfaced!') : L('Die Station steht!', 'The station is built!')), await text('#ending h2'));
await fits('Seite 1 passt');
await sleep(1200);
const behind = await light(await shot('ending_1'));
T('Hinter dem Fenster sieht man die Welt', behind > 14, behind);
await click('#ending .primary');
await sleep(300);
const facts = await ev(`[...document.querySelectorAll('.facts b')].filter((n) => !n.closest('.leaf')).map(n => n.textContent)`);
T('fünf Zahlen, zuerst die gespielte Zeit', facts.length === 5 && facts.every(Boolean) && Number(facts[2]) === (one ? 157 : 190), facts);
T('gelernte Themen', (await ev(`document.querySelectorAll('.topics li').length`)) >= 11, await text('.topics'));
await fits('Seite 2 passt');
await shot('ending_2');
await click('#ending .primary');
await sleep(300);
await click('#ending input');
await command('Input.insertText', { text: 'Käpt’n Müller-Lüdenscheidt' });
await sleep(300);
await fits('Seite 3 passt');
await shot('ending_3');
await click('#ending [data-save]');
const file = await until(() => fs.readdirSync(downloads).find(n => n.endsWith('.png')), 60000);
T('Urkunde gespeichert', file?.startsWith(L('while-submerged-urkunde', 'while-submerged-certificate')) && fs.statSync(path.join(downloads, file)).size > 20000, file);
if (file) fs.copyFileSync(path.join(downloads, file), path.join(import.meta.dirname, '../results', name, 'certificate.png'));
await click('#ending .primary');
await sleep(300);
await fits('Seite 4 passt');
await shot('ending_4');
await click('#ending [data-back]');
T('Zurück geht', (await ev(`document.querySelector('#ending input').value`)).startsWith('Käpt'));
await click('#ending .primary');
await click('#ending .primary');
T('zurück im Spiel', await until(async () => !(await has('ending')) && !(await shows('#ending')), 10000));
await sleep(1500);
await shot('back');

// --- Noch einmal ansehen, diesmal übersprungen
await until(async () => (await ev(`document.querySelector('#concept').close(); !document.querySelector('dialog[open]')`)), 5000);
await click('#mission-all');
// Der erste Knopf gehört zum Film am Anfang (opening.mjs), der letzte zu diesem Kapitel
await ev(`(() => { const b = [...document.querySelectorAll('#missions .again')].at(-1); b.id = 'watch'; b.closest('details').open = true; })()`);
await click('#watch');
T('Szene kommt noch einmal', await until(() => has('ending'), 10000));
await sleep(1400);
if (!calm && !(await shows('#ending'))) await click('#skip', () => shows('#ending'));
T('Fenster kommt noch einmal', await until(() => shows('#ending'), 30000));
T('Name gemerkt', (await ev(`document.querySelector('#ending input').value`)).startsWith('Käpt'));
await click('#ending .close');
T('wieder im Spiel', await until(async () => !(await has('ending')), 10000));
fs.rmSync(downloads, { recursive: true, force: true });
await close();
