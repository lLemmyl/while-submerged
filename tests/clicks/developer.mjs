// Klicktest: Entwicklermodus. Öffnen, zu allen Missionen springen, jeden Knopf der Leiste einmal drücken, zurück zum eigenen Spiel.
// node tests/clicks/developer.mjs de|en [GRÖSSE] [jump|buttons]   ohne den letzten Teil beides
import fs from 'node:fs';
import path from 'node:path';
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850', german = lang === 'de', only = process.argv[4];
const { say, bad, ev, click, shot, api, close, data } = await open({ name: `developer_${lang}_${size}${only ? `_${only}` : ''}`, lang, mission: 'size', speed: '4', size, minutes: 14 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = (selector) => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const save = () => JSON.parse(fs.readFileSync(path.join(data, 'save.json'), 'utf8'));
const calm = () => ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.querySelector('#tour:not([hidden]) button')?.click(); })()`);
/** Klick in die Leiste. Fenster mit Erklärungen gehen nach einem Sprung erst etwas später auf */
const tap = async (selector) => {
  let still = 0;   // erst wenn eine Weile keins mehr kam. Ein langsamer Rechner braucht dafür schon mal ein paar Sekunden
  await until(async () => { still = await ev(`Boolean(document.querySelector('dialog[open]'))`) ? 0 : still + 1; await calm(); return still > (process.env.NO_GPU ? 6 : 2); }, 9000, 150);
  return click(selector);
};
const chosen = () => ev(`document.querySelector('#dev select').value`);
/** Knopf der Leiste mit dieser Aufschrift, mit der Maus */
const press = async (label) => {
  await ev(`(() => { for (const b of document.querySelectorAll('#dev button')) b.removeAttribute('data-now');
    const b = [...document.querySelectorAll('#dev button')].find((b) => b.textContent === ${JSON.stringify(label)}); b.closest('details')?.setAttribute('open', ''); b.dataset.now = 1; })()`);
  return tap('#dev [data-now]');
};
/** Wartet, bis das Ende vorbei ist. quick: den Film überspringen, sonst läuft er einmal ganz durch */
const over = async (quick = false) => {
  for (const end = Date.now() + (process.env.NO_GPU ? 400000 : 240000); Date.now() < end && await ev(`document.body.classList.contains('ending')`);) { await ev(`document.querySelector('#ending .close')?.click()`); if (quick) await ev(`document.querySelector('#skip').checkVisibility() && document.querySelector('#skip').click()`); await sleep(500); }
  return !(await ev(`document.body.classList.contains('ending')`));
};
const quiet = async () => { await sleep(500); await calm(); await sleep(200); };

// --- Öffnen: fünf Klicks auf die Versionsnummer
T('Ohne Entwicklermodus ist die Leiste weg', await ev(`document.querySelector('#dev').hidden`));
await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 8000);
await calm();
await sleep(1200);
const mine = save();
await click('#open-menu');
for (let i = 0; i < 4; i++) await click('#version');
T('Vier Klicks reichen nicht', !(await ev(`document.querySelector('#dialog').open`)));
await click('#version');
const asks = () => until(() => ev(`document.querySelector('#dialog').open`), 3000);
let asked = await asks();
// Zwischen zwei Klicks dürfen höchstens 2 Sekunden liegen. Das schafft ein überlasteter Testrechner nicht immer, dann noch einmal von vorn
for (let round = 0; round < 3 && !asked; round++) { await sleep(2500); for (let i = 0; i < 5; i++) await click('#version'); asked = await asks(); }
T('Fünf Klicks fragen nach', asked);
await shot('frage');
await click('#dialog .primary');
T('Leiste ist da', await until(() => ev(`document.readyState === 'complete' && !document.querySelector('#dev').hidden`), 20000));
await sleep(1500);
if (await ev(`!document.querySelector('#start').hidden`)) await shot('startseite');
T('Keine Einführung im Entwicklermodus', await ev(`document.querySelector('#tour').hidden`));
await tap('#dev > button');
if (await ev(`document.querySelector('.dev-body').hidden`)) await tap('#dev > button');
await shot('leiste');
T('Leiste passt in der Breite', await ev(`(() => { const b = document.querySelector('.dev-body'); return [...b.querySelectorAll('button, select, label')].every((e) => e.getBoundingClientRect().right <= b.getBoundingClientRect().right); })()`));

// --- Zu jeder Mission: Die Karte nennt sie, und die Lösung steht zum Eintragen bereit
const missions = await ev(`[...document.querySelectorAll('#dev optgroup option')].map((o) => [o.value, o.textContent.replace(/^\\d+\\. /, '')])`);
T('Alle Missionen stehen zur Wahl', missions.length > 170, missions.length);
if (only !== 'buttons') {
  let wrong = [];
  const power = [];
  for (const [key, title] of missions) {
    await ev(`(() => { const s = document.querySelector('#dev select'); s.value = ${JSON.stringify(key)}; s.dispatchEvent(new Event('change')); })()`);
    if (!(await until(async () => (await text('#mission')).includes(title), process.env.NO_GPU ? 25000 : 6000, 40))) wrong.push([key, (await text('#mission')).slice(0, 80)]);
    power.push([key, parseInt(await ev(`document.querySelector('#power .value').textContent`))]);
  }
  T('Jeder Sprung zeigt seine Mission', !wrong.length, wrong);
  const full = power.findIndex(([, percent]) => percent === 100);
  T('Der Strom ist voll, sobald man auftauchen kann', power[0][1] === 0 && power[full]?.[0] === 'surface' && power.slice(full).every(([, percent]) => percent === 100), power[full]);
  await until(() => ev(`document.querySelector('#concept').open`), 6000);
  await quiet();
}

if (only !== 'jump') {
  // --- Lösung eintragen und starten: Die Mission ist danach geschafft
  for (const key of ['first_run', 'speed', 'tour', 'own_file', 'station']) {
    await ev(`(() => { const s = document.querySelector('#dev select'); s.value = ${JSON.stringify(key)}; s.dispatchEvent(new Event('change')); s.blur(); })()`);
    await sleep(1200);
    await calm();
    const next = missions[missions.findIndex(([k]) => k === key) + 1]?.[0] ?? 'end', rush = await ev(`document.querySelector('#dev [type=checkbox]').checked`);
    if (!rush) {
      await ev(`document.querySelector('#dev [type=checkbox]').closest('details').open = true`);
      await tap('#dev [type=checkbox]');
    }
    await press(german ? '… und starten' : '… and start');
    T(`Lösung schafft ${key}`, await until(async () => { await calm(); return (await chosen()) === next; }, 45000), [await chosen(), await text('#console')]);
  }
  await shot('ende');
  T('Nach der Station läuft das Ende', await until(() => ev(`document.body.classList.contains('ending')`), 8000));
  await sleep(1500);
  T('Und hört wieder auf', await over());
  await quiet();
  await press(german ? '◀ Vorige' : '◀ Previous');
  T('Vorige springt zurück', await until(async () => (await chosen()) === 'station', 5000), await chosen());
  await quiet();
  await press(german ? 'Nächste ▶' : 'Next ▶');
  T('Nächste springt weiter', await until(async () => (await chosen()) === 'end', 5000), await chosen());
  await quiet();

  // --- Jeder übrige Knopf einmal. Fehler auf der Seite meldet browser.mjs
  const skip = german ? ['Zurück zu meinem Spiel', '… und starten', '◀ Vorige', 'Nächste ▶'] : ['Back to my game', '… and start', '◀ Previous', 'Next ▶'];
  const labels = await ev(`[...document.querySelectorAll('.dev-body button')].map((b) => b.textContent)`);
  for (const [i, label] of labels.filter((l) => !skip.includes(l)).entries()) {
    await press(label);
    await sleep(1500);
    if ([german ? 'Auftauchen' : 'Surfacing', german ? 'Station' : 'Station'].includes(label)) {
      T(`${label}: Ende läuft`, await until(() => ev(`document.body.classList.contains('ending')`), 5000));
      await sleep(2500);
      await shot(`ende_${i}`);
      T(`${label}: Ende hört auf`, await over(true));
    } else if (label === (german ? 'Umzug' : 'Moving in')) {
      T(`${label}: Film läuft`, await until(() => ev(`document.body.classList.contains('ending')`), 15000));
      await sleep(2500); await shot('umzug');
      await until(() => ev(`(() => { const b = document.querySelector('#skip'); if (b.checkVisibility()) b.click(); return !document.body.classList.contains('ending'); })()`), 60000, 400);
      T(`${label}: Film hört auf`, await ev(`!document.body.classList.contains('ending')`));
    } else if (label === (german ? 'Anfang' : 'Opening')) {
      T(`${label}: Film läuft`, await until(() => ev(`!document.querySelector('#prologue').hidden`), 5000));
      await ev(`document.querySelector('#skip').click()`);
      T(`${label}: Film hört auf`, await until(() => ev(`document.querySelector('#prologue').hidden && !document.body.classList.contains('ending')`), 20000));
    } else await shot(`knopf_${i}`);
    await quiet();
    await ev(`(() => { for (const id of ['#upgrades', '#handbook', '#menu']) document.querySelector(id).hidden = true; })()`);
  }
  T('Töne lassen sich alle abspielen', await ev(`(async () => { const s = document.querySelector('#dev [aria-label=${german ? 'Ton' : 'Sound'}]'), b = s.nextElementSibling;
    for (const o of s.options) { s.value = o.value; b.click(); await new Promise((r) => setTimeout(r, 30)); } return s.options.length > 15; })()`));
}

// --- Leiste zuklappen, zurück zum eigenen Spiel
await tap('#dev > button');
T('Zugeklappt ist nur die Überschrift da', (await ev(`document.querySelector('#dev').offsetHeight`)) < 50);
await shot('zugeklappt');
await tap('#dev > button');
await press(german ? 'Zurück zu meinem Spiel' : 'Back to my game');
T('Zurück: Leiste ist weg', await until(() => ev(`document.readyState === 'complete' && document.querySelector('#dev').hidden && !document.querySelector('#version').textContent.includes('undefined')`), 20000));
await sleep(1500);
const now = save();
T('Das eigene Spiel ist unverändert', JSON.stringify([mine.missions, mine.levels, mine.name]) === JSON.stringify([now.missions, now.levels, now.name]), now.missions?.length);
T('Und nimmt keine Befehle an', Boolean((await api('dev', { action: 'stock', value: 5 })).error));
await close();
