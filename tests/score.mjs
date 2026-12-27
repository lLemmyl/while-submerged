// Prüft die Musik (web/js/score.js) und die Klänge (web/js/foley.js), ohne etwas abzuspielen. Start: node tests/score.mjs
import assert from 'node:assert';
import { Composer, MOODS, THEME } from '../web/js/score.js';
import { HANDY, RECIPES, render } from '../web/js/foley.js';

const dice = (seed) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const LOWEST = 28, HIGHEST = 101;

for (const [m, mood] of MOODS.entries()) {
  const c = new Composer(dice(m + 1)); c.begin(m);
  const bars = []; let time = 0, count = 0, quiet = 0, busiest = 0; const used = new Set();
  while (time < 3600) {
    const bar = c.bar(); time += bar.seconds; bars.push(bar); count += bar.notes.length; if (!bar.notes.length) quiet += bar.seconds;
    busiest = Math.max(busiest, bar.notes.length / bar.seconds);
    for (const n of bar.notes) {
      used.add(n.name);
      assert.ok(RECIPES[n.name], `${mood.name}: ${n.name} gibt es nicht`);
      assert.ok(n.at >= 0 && n.at < bar.seconds + 0.1 && n.level > 0 && n.level < 0.5, JSON.stringify(n));
      if (n.note === undefined || n.cut === 3000) continue;   // Ticken, Dampf und Hammer haben keine Tonleiter
      assert.ok(n.note >= LOWEST && n.note <= HIGHEST, `${mood.name}: ${n.name} ${n.note}`);
      assert.ok(mood.scale.includes((((n.note - mood.tonic) % 12) + 12) % 12), `${mood.name}: ${n.note} gehört nicht zur Tonart`);
    }
  }
  // Eine Stunde lang kehrt keine Folge von vier Takten genau so wieder
  const print = bars.map(({ notes }) => notes.filter((n) => n.note).map((n) => `${n.name}${n.note}@${Math.round(n.at * 8)}`).sort().join()), seen = new Set(); let again = 0;
  for (let i = 0; i + 4 <= print.length; i++) { const four = print.slice(i, i + 4).join('|'); if (four.length > 30 && seen.has(four)) again++; seen.add(four); }
  console.log(mood.name.padEnd(10), `${(count / time).toFixed(1)} Töne je Sekunde, höchstens ${busiest.toFixed(1)}, still ${(quiet / time * 100).toFixed(0)} %, wiederholt ${again} von ${print.length}, ${[...used].join(' ')}`);
  assert.ok(again < print.length * 0.03, 'zu oft dasselbe');
  assert.ok(busiest < 14, 'zu viel auf einmal'); assert.ok(quiet / time > 0.05 && quiet / time < 0.35, 'Atempausen');
}
// Alle Stücke spielen dieselbe kleine Melodie, jedes in seiner Tonart, und unterscheiden sich sonst in Tonart oder Geschlecht, Tempo und Instrumenten
assert.deepEqual(THEME, [0, 4, 3, 6, 7]);
for (const [m, mood] of MOODS.entries()) {
  const c = new Composer(dice(7)); c.begin(m); const tune = c.tune(Array(8).fill(0), true, false).slice(0, 5).map((n) => n.step);
  assert.deepEqual(tune.map((s) => s - tune[0]), THEME, mood.name); assert.equal(mood.theme.length, THEME.length);
}
for (const key of ['bpm', 'name', 'voice']) assert.equal(new Set(MOODS.map((m) => String(m[key]))).size, MOODS.length, key);
assert.equal(new Set(MOODS.map((m) => m.tonic + String(m.scale))).size, MOODS.length);
// Wechsel: ein Schlussakkord, Ruhe, dann das neue Stück
{ const c = new Composer(dice(3)); c.begin(0); for (let i = 0; i < 6; i++) c.bar(); c.want(3); const last = c.bar(); assert.ok(last.seconds >= 6 && last.notes.length); c.bar(); assert.equal(c.piece.name, 'Tiefe'); assert.equal(c.key, -2); }

// --- Klänge: keiner kaputt, keine zwei Ressourcen klingen ähnlich
const print = (name) => {   // Wie sich die Stärke auf Tonhöhen und Zeit verteilt
  const { rate, channels: [d] } = render(name), out = [];
  for (const [from, to] of [[0, 0.06], [0.06, 0.16], [0.16, 0.4], [0.4, 0.9]]) for (let b = 0; b < 14; b++) {
    const f = 140 * 2 ** (b * 0.44), w = 2 * Math.PI * f / rate; let re = 0, im = 0; for (let i = Math.floor(from * rate); i < Math.min(d.length, to * rate); i++) { re += d[i] * Math.cos(w * i); im += d[i] * Math.sin(w * i); }
    out.push(Math.log10(1e-4 + Math.hypot(re, im) / rate));
  }
  const mean = out.reduce((a, b) => a + b) / out.length; return out.map((v) => v - mean);
};
const same = (a, b) => { let ab = 0, aa = 0, bb = 0; a.forEach((v, i) => { ab += v * b[i]; aa += v * v; bb += b[i] * b[i]; }); return ab / Math.sqrt(aa * bb); };
for (const name of HANDY) { const { channels: [d] } = render(name); assert.ok(d.every(Number.isFinite), name); assert.ok(Math.max(...[0, 1, 2, 3].map((k) => Math.abs(d.at(-1 - k)))) < 0.02, `${name} bricht ab`); }
const items = ['nodule', 'ore', 'crystal', 'data', 'relic', 'pearl', 'coin', 'alloy', 'glassware', 'circuit', 'engine', 'module'], prints = items.map(print); let worst = [-1];
for (let i = 0; i < items.length; i++) { for (let j = 0; j < i; j++) { const s = same(prints[i], prints[j]); if (s > worst[0]) worst = [s, items[i], items[j]]; } assert.ok(same(prints[i], print(`${items[i]}~2`)) > 0.8, `${items[i]}: Aufnahmen zu verschieden`); }
console.log('Am ähnlichsten:', worst[1], worst[2], worst[0].toFixed(2)); assert.ok(worst[0] < 0.9);
console.log('ALLES OK');
