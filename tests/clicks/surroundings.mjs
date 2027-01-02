// Klicktest: Das Meer verändert sich mit jedem Abschnitt, sofort beim Laden und langsam beim Weiterspielen. Dazu: Tageszeit und große Momente, verdecktes Meer, Kamera, Ring der Drohne.
// node tests/clicks/surroundings.mjs de|en [GRÖSSE], mit MENU=1 auch Bilder aller Stimmungen im Hauptmenü
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, click, shot, close } = await open({ name: `surroundings_${lang}_${size}`, lang, mission: process.env.MISSION ?? 'mussel_bed', speed: '4', size, minutes: 4 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const NAMES = ['ankommen', 'riff', 'werkstatt', 'tief', 'licht'], MARKS = [0, 1, 3, 5, 7];   // Wahrzeichen in der Mitte jeder Stimmung

// Die Szene ist nicht von außen zu erreichen: Beim nächsten Bild verrät sie sich selbst
await ev(`import('/js/surroundings.js').then(({ Surroundings }) => { const { update } = Surroundings.prototype;
  Surroundings.prototype.update = function (...a) { window.around = this; return update.apply(this, a); }; })`);
T('Umgebung gefunden', await until(() => ev(`Boolean(window.around)`), 20000));
const now = () => ev(`(() => { const s = window.around; return { index: s.index, t: s.t, marks: s.marks.map((m) => (m ? m.up : null)), shown: s.marks.map((m) => Boolean(m?.group.visible)), water: s.scene.fog.color.toArray(), lit: s.now.glow[0] }; })()`);
const loaded = await now();
T('Beim Laden gilt die Stimmung sofort', loaded.t === 1 && loaded.index === 3 && loaded.marks[5] === 1 && loaded.shown.filter(Boolean).length === 1, loaded);
await shot('menue');
if (process.env.MENU) for (const [i, name] of NAMES.entries()) { await ev(`window.around.index = null; window.around.set(${(i + 0.5) / NAMES.length})`); await sleep(400); await shot(`menue_${name}`); }
await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 4000);
await ev(`document.querySelector('#concept').open && document.querySelector('#concept').close()`);
await sleep(2500);
for (const [i, name] of NAMES.entries()) {
  await ev(`window.around.index = null; window.around.set(${(i + 0.5) / NAMES.length})`);
  let s;   // sichtbar wird es erst mit dem nächsten Bild, und das dauert auf langsamen Rechnern
  T(`Stimmung ${name}`, await until(async () => { s = await now(); return s.index === i && s.shown.every((on, k) => on === (k === MARKS[i])); }, 10000), s);
  await shot(name);
}

// --- Der Übergang: erst ist alles wie vorher, in der Mitte liegt es dazwischen, am Ende steht nur das neue Wahrzeichen
// Die Seite schreibt jedes Bild selbst mit: Wer von außen nachfragt, verpasst die Mitte, wenn der Rechner gerade langsam ist
await ev(`(() => { const s = window.around; s.index = null; s.set(0.3); s.set(0.5); window.mixed = null;
  const look = () => { if (s.t > 0.3 && s.t < 1) window.mixed ??= { t: s.t, lit: s.now.glow[0] }; if (s.t < 1) requestAnimationFrame(look); }; look(); })()`);
const before = await now();
T('Übergang fängt beim alten Stand an', before.index === 2 && before.t < 0.3 && before.marks[3] === 0 && before.marks[1] > 0.2, before);
const middle = await until(() => ev(`window.mixed`), 40000);
T('Dazwischen gemischt', middle && middle.lit < 1.25 && middle.lit > 0.8, middle);
const after = await until(async () => { const s = await now(); return s.t === 1 && s.marks[3] === 1 && s; }, 60000);
T('Am Ende nur das neue Wahrzeichen', after && after.shown.filter(Boolean).length === 1 && after.lit === 0.8, after ?? await now());

await ev(`import('/js/scene.js').then(({ Scene }) => { const { draw } = Scene.prototype; window.drawn = 0;
  Scene.prototype.draw = function (...a) { window.S = this; window.drawn++; return draw.apply(this, a); }; })`);
await until(() => ev(`Boolean(window.S)`), 20000);

// --- Jeder Abschnitt bringt etwas Neues ins Meer: ein Wahrzeichen, ein Tier, mehr Riff, anderes Licht. Die Meridian ändert sich ohnehin jedes Mal
const steps = await ev(`import('/js/meridian.js').then(({ CHAPTERS }) => CHAPTERS.map((_, i) => { const s = window.around, r = window.S.residents; s.index = null; s.set(i / CHAPTERS.length); r.chapter = null; r.set(i);
  return { mark: s.mark, water: s.goal.water.map((v) => v.toFixed(3)).join(), reef: s.environment.goal, animals: r.kinds.filter((k) => k.size === 1).length + r.home.size }; }))`);
T('Mit fast jedem Abschnitt ändert sich das Wasser', steps.slice(3, 22).every((s, i) => s.water !== steps[i + 2].water), steps.map((s) => s.water));
T('Das Riff wird immer dichter', steps.every((s, i) => !i || s.reef > steps[i - 1].reef));
T('Immer steht ein Wahrzeichen da, nur ganz am Anfang nicht', steps.every((s, i) => (i ? s.mark >= 0 : s.mark === -1)) && new Set(steps.map((s) => s.mark)).size === 9, steps.map((s) => s.mark));
T('Tiere ziehen ein und bleiben', steps[0].animals === 0 && steps.at(-1).animals === 8 && steps.every((s, i) => !i || s.animals >= steps[i - 1].animals), steps.map((s) => s.animals));

// --- Tageszeit: Auch nachts ist das Feld gut zu sehen
const bright = (time) => ev(`(() => { const S = window.S, W = S.wonders; W.name = W.was = null; W.settle('${time}'); W.update(0.001, 1, 1, false, false); window.around.update(0.001, false, W.light); S.draw();
  const gl = S.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, n = Math.round(Math.min(w, h) * 0.3), c = (S.state.size - 1) / 2, [x, y] = S.project(c, c, 0), px = new Uint8Array(n * n * 4); gl.readPixels(Math.round(x / S.width * w - n / 2), Math.round((1 - y / S.height) * h - n / 2), n, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let sum = 0; for (let i = 0; i < px.length; i += 4) sum += px[i] * 0.21 + px[i + 1] * 0.72 + px[i + 2] * 0.07; return sum / (n * n); })()`);
await ev(`window.around.index = null; window.around.set(0.7); window.drawing = true`);
const day = await bright('noon'), night = await bright('night');
T('Nachts dunkler, aber gut zu sehen', day > 25 && night < day * 0.95 && night > day * 0.45, [day, night]);
// Das Licht springt nie, egal was es umstellt: andere Tageszeit im Entwicklermodus, ein großer Moment, der mittendrin abbricht, ein übersprungener Film, „Weniger Bewegung“
const course = await ev(`(() => { const W = window.S.wonders, spots = {}; let last = null, worst = 0;
  const run = (what, seconds, reduced = false) => { worst = 0; for (let i = 0; i < seconds * 30; i++) { W.update(1 / 30, i / 30, 1, false, reduced); const now = Object.values(W.light).flat(); if (last) now.forEach((v, k) => { worst = Math.max(worst, Math.abs(v - last[k]) / Math.max(0.5, last[k])); }); last = now; } spots[what] = Number(worst.toFixed(4)); };
  W.name = W.was = null; W.settle('noon'); run('Mittag', 1);
  W.fixed = 'night'; run('Mittag, dann Nacht', 3); W.fixed = 'evening'; run('mittendrin Abend', 8); W.fixed = 'morning'; run('Morgen', 8); W.fixed = null; run('echte Zeit', 8);
  W.play('plankton'); run('Leuchten', 20); W.play('eruption'); run('Ausbruch bricht es ab', 12); W.play('eruption'); run('Ausbruch noch einmal', 12); run('Weniger Bewegung', 8, true); W.fixed = 'night'; run('Nacht bei Weniger Bewegung', 8, true);
  W.fixed = null; W.play('whale'); run('Wal bis zum Ende', 40); W.play('swarm'); run('Schwarm bis zum Ende', 40); return spots; })()`);
T('Das Licht springt nie', Object.values(course).every((v) => v < 0.04), course);
await ev(`window.S.wonders.fixed = null; window.drawing = false`);

// --- Die großen Momente laufen an und hören von selbst wieder auf. Bei „Weniger Bewegung“ kommen sie nicht
for (const name of ['whale', 'swarm', 'eruption', 'plankton']) {
  const seen = await ev(`(() => { const W = window.S.wonders; W.play('${name}'); const step = (n) => { for (let i = 0; i < n; i++) W.update(0.1, i, 1, true, false); }; step(${name === 'plankton' ? 350 : 110}); const mid = [W.name, W.whale.visible, W.shoal.visible, W.rain.visible, W.power > 0.9]; step(${name === 'plankton' ? 900 : 430}); return { mid, end: W.name }; })()`);
  T(`Großer Moment: ${name}`, seen.mid[0] === name && seen.mid[4] && seen.mid[1] === (name === 'whale') && seen.mid[2] === (name === 'swarm') && seen.mid[3] === (name === 'plankton') && seen.end === null, seen);
}
T('Weniger Bewegung lässt sie weg', await ev(`(() => { const W = window.S.wonders; W.play('whale'); W.update(0.1, 1, 1, true, true); W.wait = 0; W.update(0.1, 1, 1, true, true); return W.name === null && !W.whale.visible; })()`));
T('Sonst kommt ab und zu einer', await ev(`(() => { const W = window.S.wonders; W.name = null; W.wait = 0; W.update(0.1, 1, 1, true, false); const name = W.name; W.name = null; return Boolean(name) && W.wait > 300; })()`));

// --- Verdecktes Meer kostet nichts, und nach dem Schließen ist es sofort wieder da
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
