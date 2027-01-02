// Was ist das da? In jedem Abschnitt auf alles zeigen, antippen, mit den Pfeiltasten hinschauen. Die Felder gehen immer vor.
// node tests/clicks/sights.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, command, ev, api, click, shot, close } = await open({ name: `sights_${lang}_${size}`, lang, mission: 'first_run', speed: '4', size, minutes: 14 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const card = () => ev(`(() => { const c = document.querySelector('#sight'); return c.hidden ? null : { key: c.dataset.key, name: c.querySelector('h2').textContent, text: c.querySelector('p').textContent, box: c.getBoundingClientRect().toJSON() }; })()`);
const mouse = (type, x, y, more = {}) => command('Input.dispatchMouseEvent', { type, x, y, ...more });
const press = async (key) => { for (const type of ['rawKeyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: { ArrowRight: 39, ArrowLeft: 37, Escape: 27, Home: 36, End: 35, Tab: 9 }[key] }); };
const goTo = async (key) => { await ev(`S.touched = performance.now()`); return api('poke', { code: `from game import missions\nworld.mission = [m.key for m in missions.MISSIONS].index('${key}')` }); };
/** Der gewohnte Blick, ohne Schwenk zu etwas Neuem */
const still = async () => { await ev(`S.glance = 0, S.lookHome()`); let was = '', at = 0; await until(async () => { const [now, drawn] = await ev(`[S.camera.position.toArray().map((v) => v.toFixed(2)).join(), window.drawn]`); if (now !== was) { was = now; at = drawn; } return drawn >= at + 4; }, 40000, 400); };   // ruhig heißt: vier gezeichnete Bilder lang, sonst zählt auf langsamen Rechnern schon eine Pause
/** Der Umzug in die Meridian ist ein Film. Er beginnt von selbst, sobald man so weit ist */
const film = async () => { await until(() => ev(`document.body.classList.contains('ending')`), 150000, 200); await until(() => ev(`(() => { const on = document.body.classList.contains('ending'), b = document.querySelector('#skip'); if (on && b.checkVisibility()) b.click(); return !on && S.mode === 'play'; })()`), 60000, 300); };
const calm = () => ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.querySelector('#menu').hidden = true; })()`);

await ev(`import('/js/scene.js').then(({ Scene }) => { const { draw } = Scene.prototype; Scene.prototype.draw = function (...a) { window.S = this; window.drawn = (window.drawn ?? 0) + 1; return draw.apply(this, a); }; }); import('/js/sights.js').then(({ Sights }) => { const { frame } = Sights.prototype; Sights.prototype.frame = function (...a) { window.W = this; return frame.apply(this, a); }; })`);
T('Szene gefunden', await until(() => ev(`Boolean(window.S?.state && window.W)`), 30000));
await click('#play').catch(() => {});
await until(() => ev(`document.querySelector('#tour').hidden === false`), 15000);
await ev(`(() => { [...document.querySelectorAll('#tour button')].find((b) => /^(Überspringen|Skip)$/.test(b.textContent))?.click(); if (document.querySelector('#tips').checked) document.querySelector('#tips').click(); })()`);   // sonst reden die Hinweise dazwischen
await ev(`setInterval(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }, 200), true`);   // die Erklärungen der Abschnitte gehen von selbst auf
await ev(`document.head.append(Object.assign(document.createElement('style'), { id: 'hush', textContent: '#toast { display: none !important; }' })), true`);   // was unter einer Meldung liegt, gilt zu Recht als verdeckt
await sleep(1200);
T('Das Spiel läuft', await ev(`!document.body.classList.contains('menu')`));

// --- Alle Abschnitte: Jedes Ding hat einen Text, und jeder Text passt zu etwas, was dasteht
const all = await ev(`(async () => {
  const { CHAPTERS, THINGS } = await import('/js/meridian.js'), { LANDMARKS } = await import('/js/landmarks.js'), texts = window.W.texts, at = (k, other) => (k ? CHAPTERS.indexOf(k) : other), wrong = [], used = new Set(['station', 'meridian']);
  for (const { sight, from, to } of [...THINGS.map((t) => ({ sight: t.sight, from: at(t.from, 0), to: at(t.to, CHAPTERS.length) })), ...LANDMARKS.map((m) => ({ sight: m.sight, from: m.from, to: m.to ?? CHAPTERS.length }))]) {
    if (!sight) continue; used.add(sight);
    const list = texts[sight]; if (!list) wrong.push(sight + ' ohne Text'); else if (list[0][0] > from) wrong.push(sight + ' ist schon in Abschnitt ' + from + ' da, der Text gilt erst ab ' + list[0][0]); }
  for (const key of Object.keys(texts)) if (!used.has(key)) wrong.push(key + ' gibt es nicht'); return { wrong, bare: THINGS.filter((t) => t.at && !t.sight).length, landmarks: LANDMARKS.length, chapters: CHAPTERS }; })()`);
T('Zu allem, was dasteht, gibt es einen Text', !all.wrong.length && all.landmarks === 8, all);

const seen = new Map();
for (const [i, key] of (process.env.ONLY ? [] : all.chapters.entries())) {
  await goTo(key);
  await until(() => ev(`window.S.environment.meridian.chapter === ${i} && !window.S.environment.meridian.landing && !window.S.environment.meridian.news.length && window.S.surroundings.marks.every((m, i) => m.up === Number(i === window.S.surroundings.mark))`), 40000);
  if (key === 'counting') await film();
  await calm(); await still();
  const view = await ev(`(() => { const W = window.W, tour = W.tour(), hits = tour.map(([key, x, y]) => [key, Math.round(x), Math.round(y), W.at(x, y, 'touch')]), found = new Set(), cells = []; W.top();
    for (let y = W.top() + 6; y < S.height - 40; y += 12) for (let x = 20; x < S.width - 20; x += 12) { const k = W.at(x, y); if (k) { found.add(k); if (S.cellAt(x, y)) cells.push(k); } }
    return { all: W.all().map(([k]) => k), hits, found: [...found], cells: cells.length }; })()`);
  for (const k of view.found) seen.set(k, (seen.get(k) ?? 0) + 1);
  T(`${key}: zu sehen und anzutippen sind ${view.found.join(', ')}`, view.found.includes('meridian') && !view.cells, view);
  if (process.env.ALL) say(JSON.stringify(view));
}
const never = process.env.ONLY ? [] : await ev(`Object.keys(window.W.texts)`).then((keys) => keys.filter((k) => !seen.has(k) && k !== 'station'));
T('Alles lässt sich im normalen Blick irgendwann anzeigen', !never.length, never);

// --- Mit der Maus: erst wenn sie ruht, nie über einem Feld, nie beim Drehen
await goTo('first_drill');
await until(() => ev(`window.S.environment.meridian.chapter === 3 && window.S.surroundings.marks[0].up === 1`), 40000); await still();
const [, x, y] = await ev(`window.W.tour().find(([k]) => k === 'anchor') ?? window.W.tour()[0]`), anchor = () => ev(`(() => { for (let y = window.W.top() + 6; y < S.height; y += 6) for (let x = 20; x < S.width; x += 6) if (window.W.at(x, y) === 'anchor') return [x + 4, y + 4]; })()`); let spot = null;
await until(async () => (spot = await anchor()), 12000, 500);   // geht gerade eine Erklärung auf, liegt sie einen Augenblick davor
T('Der Anker ist im Bild', Boolean(spot), [x, y]);
// Auf langsamen Rechnern taucht die Meridian hier noch auf. Solange zeigt das Spiel zu Recht keine Zettel
if (!(await until(() => ev(`window.W.ready()`), 60000))) say(await ev(`JSON.stringify([S.mode, S.cover, document.body.className, document.querySelector('#tour').hidden, [...document.querySelectorAll('dialog[open]')].map((d) => d.id), Boolean(S.environment.meridian.landing)])`));
let note = null;   // geht dazwischen ein Fenster auf, verschwindet der Zettel zu Recht, also noch einmal hinzeigen
for (let i = 0; i < 4 && note?.key !== 'anchor'; i++) { await mouse('mouseMoved', spot[0] + i % 2, spot[1]); await until(async () => (note = await card())?.key === 'anchor', 4000); }
T('Darüber: Name und Text', note?.key === 'anchor' && note.name.length > 5 && note.text.length > 60, note);
await sleep(400); await shot('anker');
const room = await ev(`[S.width, S.height, window.W.top()]`);
T('Der Zettel liegt ganz im Bild und verdeckt die Schilder nicht', note && note.box.left >= 0 && note.box.right <= room[0] && note.box.bottom <= room[1] && note.box.top >= room[2], [note?.box, room]);
T('Er steht dem Klicken nicht im Weg', await ev(`getComputedStyle(document.querySelector('#sight')).pointerEvents === 'none'`));
// Liegt eine Meldung darüber, gilt das Zeigen der Meldung und nicht dem Ding dahinter (#326)
await ev(`(() => { document.querySelector('#hush').remove(); const t = document.querySelector('#toast'); t.dataset.was = t.style.cssText; t.hidden = false; t.textContent = 'x'; t.style.cssText += ';position:fixed;left:${Math.round(spot[0]) - 60}px;top:${Math.round(spot[1]) - 40}px;width:120px;height:80px;translate:none;transform:none'; })()`);
await mouse('mouseMoved', spot[0] + 2, spot[1]); await sleep(300); await mouse('mouseMoved', ...spot);
T('Unter einer Meldung erscheint kein Zettel', await until(async () => !(await card()), 3000), await card()); await sleep(900); T('… auch nicht nach einer Weile', !(await card()), await card());
await ev(`(() => { const t = document.querySelector('#toast'); t.style.cssText = t.dataset.was; t.textContent = ''; t.hidden = true; })()`);
const tileAt = () => ev(`(() => { for (let y = 200; y < S.height; y += 5) for (let x = 20; x < S.width; x += 5) { const c = S.cellAt(x, y); if (c && c.x === 2 && c.y === 2) return [x + 8, y + 5]; } })()`);
await mouse('mouseMoved', ...(await tileAt()));
T('Über einem Feld verschwindet er', await until(async () => !(await card()), 3000), await card());
await sleep(700);
let tip = false;   // auf langsamen Rechnern bewegt sich das Bild unter dem Zeiger noch, also noch einmal hinzeigen
for (let i = 0; i < 4 && !tip; i++) { if (i) await mouse('mouseMoved', ...(await tileAt()).map((v) => v + i % 2)); tip = await until(() => ev(`!document.querySelector('#tip').hidden`), 4000); }
T('… und kommt dort auch nicht', !(await card()) && tip, [await card(), tip]);
await mouse('mouseMoved', ...spot); await mouse('mousePressed', ...spot, { button: 'left', clickCount: 1, buttons: 1 });
for (let i = 1; i < 6; i++) await mouse('mouseMoved', spot[0] + i * 6, spot[1], { button: 'left', buttons: 1 });
await sleep(700);
T('Beim Drehen der Ansicht stört er nicht', !(await card()));
await mouse('mouseReleased', spot[0] + 30, spot[1], { button: 'left', clickCount: 1 }); await mouse('mouseMoved', ...(await tileAt())); await still();

// --- Mit dem Finger
const near = await ev(`(() => { let all = 0, lost = 0, once = 0; for (let y = window.W.top() + 6; y < Math.min(S.height, window.W.top() + 260); y += 9) for (let x = 20; x < S.width; x += 9) if (window.W.at(x, y) === 'anchor' && !S.cellAt(x + 4, y + 4)) { all++; lost += !window.W.at(x + 4, y + 4, 'touch'); once += !window.W.at(x + 4, y + 4, 'mouse', 20); } return [all, lost, once]; })()`);
T(`Knapp daneben getippt trifft auch dünne Ketten (${near.join(', ')})`, near[0] > 20 && near[1] <= near[0] * 0.03, near);
// Der Finger wartet nicht darauf, dass das Spiel den Anfang schon bemerkt hat
const touch = async (at) => { const begun = command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] }); await sleep(60); await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await begun; await sleep(250); };
await until(() => ev(`window.W.ready()`), 60000); await touch(await anchor() ?? spot);   // nach dem Drehen liegt er woanders im Bild
await until(async () => (await card())?.key === 'anchor', process.env.NO_GPU ? 4000 : 300);
T('Antippen zeigt ihn sofort, mit einem Ring am Ding', (await card())?.key === 'anchor' && await ev(`!document.querySelector('#sight-pin').hidden`), await card());
await sleep(1500); T('Er bleibt, bis man woanders hintippt', (await card())?.key === 'anchor');
await touch(await tileAt()); T('Ein Tipp daneben schließt ihn', !(await card()), await card());

// --- Mit der Tastatur
await ev(`document.querySelector('#world').focus()`); await press('Home');
const names = []; for (let i = 0; i < 12; i++) { const c = await card(); if (!c || names.includes(c.key)) break; names.push(c.key); await press('ArrowRight'); await sleep(120); }
T(`Die Pfeiltasten gehen reihum: ${names.join(', ')}`, names.length >= 4 && names.includes('meridian') && (await card())?.key === names[0], names);
await shot('tasten');
await press('ArrowLeft'); await sleep(120); T('… und zurück', (await card())?.key === names.at(-1), await card());
await press('Escape'); await sleep(120); T('Esc schließt ihn', !(await card()));
await press('End'); await ev(`document.querySelector('#run').focus()`); await sleep(120); T('Wer weitergeht, lässt ihn nicht zurück', !(await card()), await ev(`[window.W.key, window.W.how, document.activeElement.id, document.hasFocus(), document.querySelector('#run').disabled]`));

// --- Fotomodus und Menü bleiben frei davon
await ev(`document.querySelector('#photo').click()`); await sleep(1500); await mouse('mouseMoved', spot[0] + 3, spot[1]); await sleep(900);
T('Im Fotomodus kommt keiner', !(await card()) && await ev(`document.querySelector('#world').tabIndex === -1`));
close();
