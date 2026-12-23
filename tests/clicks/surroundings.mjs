// Klicktest: Das Meer verändert sich mit dem Fortschritt, sofort beim Laden und langsam beim Weiterspielen. Dazu: verdecktes Meer, Kamera, Ring der Drohne.
// node tests/clicks/surroundings.mjs de|en [GRÖSSE], mit MENU=1 auch Bilder aller Stimmungen im Hauptmenü
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, click, shot, close } = await open({ name: `surroundings_${lang}_${size}`, lang, mission: process.env.MISSION ?? 'mussel_bed', speed: '4', size, minutes: 4 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const NAMES = ['ankommen', 'riff', 'werkstatt', 'tief', 'licht'];

// Die Szene ist nicht von außen zu erreichen: Beim nächsten Bild verrät sie sich selbst
await ev(`import('/js/surroundings.js').then(({ Surroundings }) => { const { update } = Surroundings.prototype;
  Surroundings.prototype.update = function (...a) { window.around = this; return update.apply(this, a); }; })`);
T('Umgebung gefunden', await until(() => ev(`Boolean(window.around)`), 20000));
const now = () => ev(`(() => { const s = window.around; return { index: s.index, t: s.t, marks: s.marks.map((m) => (m ? m.up : null)), shown: s.marks.map((m) => Boolean(m?.group.visible)), water: s.scene.fog.color.toArray(), lit: s.now.glow[0] }; })()`);
const loaded = await now();
T('Beim Laden gilt die Stimmung sofort', loaded.t === 1 && loaded.index === 3 && loaded.marks[3] === 1 && loaded.shown.filter(Boolean).length === 1, loaded);
await shot('menue');
if (process.env.MENU) for (const [i, name] of NAMES.entries()) { await ev(`window.around.index = null; window.around.set(${(i + 0.5) / NAMES.length})`); await sleep(400); await shot(`menue_${name}`); }
await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 4000);
await ev(`document.querySelector('#concept').open && document.querySelector('#concept').close()`);
await sleep(2500);
for (const [i, name] of NAMES.entries()) {
  await ev(`window.around.index = null; window.around.set(${(i + 0.5) / NAMES.length})`);
  let s;   // sichtbar wird es erst mit dem nächsten Bild, und das dauert auf langsamen Rechnern
  T(`Stimmung ${name}`, await until(async () => { s = await now(); return s.index === i && s.shown.every((on, k) => on === (k === i && i > 0)); }, 10000), s);
  await shot(name);
}

// --- Der Übergang: erst ist alles wie vorher, in der Mitte liegt es dazwischen, am Ende steht nur das neue Wahrzeichen
// Die Seite schreibt jedes Bild selbst mit: Wer von außen nachfragt, verpasst die Mitte, wenn der Rechner gerade langsam ist
await ev(`(() => { const s = window.around; s.index = null; s.set(0.3); s.set(0.5); window.mixed = null;
  const look = () => { if (s.t > 0.3 && s.t < 1) window.mixed ??= { t: s.t, lit: s.now.glow[0] }; if (s.t < 1) requestAnimationFrame(look); }; look(); })()`);
const before = await now();
T('Übergang fängt beim alten Stand an', before.index === 2 && before.t < 0.3 && before.marks[2] === 0, before);
const middle = await until(() => ev(`window.mixed`), 40000);
T('Dazwischen gemischt', middle && middle.lit < 1.25 && middle.lit > 0.8, middle);
const after = await until(async () => { const s = await now(); return s.t === 1 && s.marks[2] === 1 && s; }, 60000);
T('Am Ende nur das neue Wahrzeichen', after && after.shown.filter(Boolean).length === 1 && after.lit === 0.8, after ?? await now());

// --- Verdecktes Meer kostet nichts, und nach dem Schließen ist es sofort wieder da
await ev(`import('/js/scene.js').then(({ Scene }) => { const { draw } = Scene.prototype; window.drawn = 0;
  Scene.prototype.draw = function (...a) { window.S = this; window.drawn++; return draw.apply(this, a); }; })`);
await until(() => ev(`Boolean(window.S)`), 20000);
for (const id of ['#upgrades', '#handbook']) {
  await click(`#open-${id.slice(1)}`);
  T(`${id} verdeckt das Meer`, await until(() => ev(`window.S.cover === 2`), 15000));
  const count = await ev(`window.drawn`);
  await sleep(1500);
  T(`Hinter ${id} ruht die Grafikkarte`, await ev(`window.drawn`) === count, await ev(`window.drawn`) - count);
  await ev(`document.querySelector('${id} .close').click()`);
  T('Danach läuft es weiter', await until(() => ev(`window.S.cover === 0 && window.drawn > ${count}`), 15000));
}
// --- Die Kamera kommt weder in Felsen und Wrack noch unter den Grund, die Drohne bleibt auf großen Feldern zu finden
const inside = await ev(`(() => { const e = window.S.environment, k = e.group.scale.x, V = window.S.camera.position.constructor; let wrong = 0;
  for (let d = 4; d < 26; d += 1) for (let a = 0; a < 6.28; a += 0.05) { const p = new V(Math.sin(a) * d, 0.15 * d, Math.cos(a) * d); e.keepClear(p); const [x, y, z] = p.toArray().map((v) => v / k);
    if (y < e.height(x, z) + 0.4 || e.solids.some(({ at, r, turn = 0, k: there = 1 }) => { const u = x - at[0], w = z - at[2], c = Math.cos(turn), s = Math.sin(turn); return there === 1 && Math.hypot((u * c - w * s) / r[0], (y - at[1]) / r[1], (u * s + w * c) / r[2]) < 1; })) wrong++; }
  return wrong; })()`);
T('Kamera bleibt im freien Wasser', inside === 0, inside);
await ev(`window.S.orbit.goalZoom = 1.8`);
T('Ring unter der kleinen Drohne', await until(() => ev(`window.S.drones.get(0).mark.visible`), 20000));
await ev(`window.S.orbit.goalZoom = 0.45`);
T('Aus der Nähe kein Ring', await until(() => ev(`!window.S.drones.get(0).mark.visible`), 20000));
close();
