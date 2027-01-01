// Klicktest: bis Tag 9 sitzt man im kleinen Boot, dann zieht man in die Meridian um, mit einem Film. Nichts verschiebt sich, überspringen geht, hin und zurück.
// node tests/clicks/moving.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, click, shot, api, command, close } = await open({ name: `moving_${lang}_${size}`, lang, mission: 'crystals', speed: '12', size, minutes: 4 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const small = () => ev(`document.documentElement.classList.contains('skiff')`), dark = () => ev(`Boolean(document.querySelector('#blackout'))`);
const shut = () => ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); })()`);
/** Wo alles liegt, was man bedient */
const places = () => ev(`JSON.stringify([...document.querySelectorAll('#panel button, #mission, #editor, #power, #grip, .resource')].filter((n) => n.checkVisibility()).map((n) => { const r = n.getBoundingClientRect(); return [n.id || n.className, ...[r.x, r.y, r.width, r.height].map(Math.round)]; }))`);
/** Welche Bilder der Bauteile gerade benutzt werden */
const parts = () => ev(`getComputedStyle(document.querySelector('#start:not(nav), .controls button')).borderImageSource + getComputedStyle(document.body, '::before').borderImageSource`);

/** Der Umzug, ohne eine Mission zu schaffen */
const go = (back, calm = false) => ev(`import('./js/moving.js').then((m) => { m.move(${back}, { calm: ${calm} }); })`);

await click('#play');
await sleep(1500);
await shut();
T('Vor Tag 9: kleines Boot', await small() && /small/.test(await parts()), await parts());
T('Kein Umzug beim Öffnen', !(await dark()));
await sleep(600);
await shot('klein');

// --- Die letzte Aufgabe davor schaffen: Jetzt wird umgezogen
await api('save_script', { name: 'main.py', content: (await api('peek')).solution });
await sleep(1200);
await shut();
const film = () => ev(`!document.querySelector('#prologue').hidden`), line = () => ev(`document.querySelector('#prologue p').classList.contains('on') ? document.querySelector('#prologue p').textContent : ''`);
await click('#run');
T('Der Film vom Umzug beginnt', await until(film, 90000, 100), (await api('peek')).key);
T('Mit einem Satz dazu', await until(async () => Boolean(await line()), 60000, 100));
T('Kein Fenster mitten im Film', !(await ev(`Boolean(document.querySelector('dialog[open]'))`)));
await sleep(3000);
await shot('film');
await click('#skip');
T('Überspringen beendet den Film', await until(async () => !(await film()), 30000, 100));
T('Danach ist es wieder hell', await until(async () => !(await dark()), 15000, 40));
T('Jetzt die Meridian', !(await small()) && !/small/.test(await parts()), await parts());
T('Danach erzählt das Logbuch', await until(() => ev(`document.querySelector('#concept').open && /9/.test(document.querySelector('#concept').innerText)`), 60000));
await shut();
await click('#stop');
await sleep(1500);
await shot('meridian');

// --- Nichts verschiebt sich, ein Klick überspringt, bei weniger Bewegung flackert nichts
const before = await places();
await go(true);
await until(dark, 3000, 40);
const begin = Date.now();
await command('Input.dispatchMouseEvent', { type: 'mousePressed', x: 300, y: 300, button: 'left', clickCount: 1 });
await command('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 300, y: 300, button: 'left', clickCount: 1 });
T('Klick überspringt', await until(async () => !(await dark()) && await small(), 5000, 40), Date.now() - begin);
await sleep(300);
T('Jeder Knopf am selben Platz', before === (await places()), [before, await places()]);
await go(false, true);
await until(dark, 3000, 40);
await sleep(700);
T('Ruhig ohne Flackern', await ev(`document.querySelector('#blackout')?.className.includes('calm') && !document.querySelector('#blackout i')`));
await until(async () => !(await dark()), 8000);
T('Wieder in der Meridian', !(await small()));

// --- Noch einmal ansehen: derselbe Film, danach sitzt man da, wo man war
await shut();
await click('#mission-all');
const again = `[...document.querySelectorAll('#missions .again')].find((n) => /Umzug|Moving in/.test(n.textContent))`;
T('Knopf zum Wiederansehen', await until(() => ev(`Boolean(${again})`), 5000));
await ev(`{ const n = ${again}; n.closest('details').open = true; n.click(); }`);
T('Noch einmal ansehen', await until(film, 20000, 100));
await sleep(1500);
await click('#skip');
T('Und wieder zurück', await until(async () => !(await film()), 60000, 100) && !(await small()));

// --- Überspringen, solange noch geladen wird: Der Film darf sich danach nicht doch noch melden und die Kamera festhalten
await ev(`import('/js/scene.js').then(({ Scene }) => { const { draw } = Scene.prototype; Scene.prototype.draw = function (...a) { window.S = this; return draw.apply(this, a); }; })`);
await until(() => ev(`Boolean(window.S)`), 10000);
await shut();
await click('#mission-all');
await until(() => ev(`Boolean(${again})`), 5000);
await ev(`{ const n = ${again}; n.closest('details').open = true; n.click(); }`);
await until(film, 20000, 20);
await ev(`document.querySelector('#skip').click()`);
await until(async () => !(await film()), 60000, 100);
await sleep(9000);
T('Nach sofortigem Überspringen gehört die Kamera wieder dem Spiel', await ev(`S.mode === 'play' && !S.crossing && !S.boarding && S.camera.position.length() > 5`), await ev(`[S.mode, Boolean(S.crossing), Boolean(S.boarding), ...S.camera.position.toArray()]`));
await close();
