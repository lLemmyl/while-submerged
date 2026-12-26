// Spielt verschiedene Rechner durch und prüft, wo sich die automatische Grafik einpendelt. Start: node tests/governor.mjs
import assert from 'node:assert';
import { Governor, guess, TRIM } from '../web/js/governor.js';

const LESS = [1, 0.95, 0.85, 0.75, 0.6];   // so viel kostet ein Bild noch, wenn Einzelheiten fehlen
const BASE = { low: 2, medium: 5, high: 7, ultra: 12, beyond: 45 };   // Millisekunden je Bild bei Auflösung 1 auf einem Vergleichsrechner
/** power: Tempo der Grafikkarte, cap: Bilder pro Sekunde, die höchstens möglich sind, timer: Messung verfügbar? */
function play({ name = 'auto', power = 1, cap = 60, timer = true, density = 2, seconds = 900, saved, soft = false, load = () => 1 }) {
  const g = new Governor(name, density, saved, soft);
  let time = 0, changes = 0, late = 0, slow = 0, bottom = null;
  while (time < seconds) {
    const gpu = BASE[g.level] * g.ratio ** 1.6 * LESS[g.trim] / power * load(time), dt = Math.max(1 / cap, gpu / 1000);
    time += dt;
    if (dt > 1 / 45) slow += dt;
    if (g.step(dt, timer ? gpu : null)) { changes += 1; if (time > seconds / 2) late += 1; }
    if (!g.index && bottom === null) bottom = time;
  }
  return { id: g.id, level: g.level, index: g.index, changes, late, slow, held: g.held, bottom, tired: g.tired, failed: g.failed };
}

for (const timer of [true, false]) {
  const strong = play({ power: 8, timer }), middle = play({ power: 1, timer }), weak = play({ power: 0.45, timer }), tiny = play({ power: 0.12, timer });
  console.log(timer ? 'mit Messung ' : 'ohne Messung', [strong, middle, weak, tiny].map((r) => `${r.id} (${r.changes} Wechsel, ${r.slow.toFixed(0)} s langsam)`).join('  '));
  assert.equal(strong.id, 'ultra:2');
  assert.equal(middle.level, 'high');
  assert.ok(weak.index < middle.index && weak.level !== 'ultra');
  assert.equal(tiny.level, 'low');
  for (const r of [strong, middle, weak]) { assert.ok(r.late <= 4, 'pendelt hin und her'); assert.ok(r.slow < 40, 'zu lange langsam'); }
}
// Ein Energiesparmodus mit 30 Bildern ist kein Grund für schlechte Grafik
const saver = play({ power: 8, cap: 30, seconds: 100 });
assert.ok(saver.level === 'high', saver.id);
// Wird die Szene schwerer, geht es runter, danach wieder hoch
assert.ok(play({ power: 8, seconds: 60, load: (t) => (t > 30 ? 12 : 1) }).level === 'high');
assert.equal(play({ power: 8, load: (t) => (t > 100 && t < 200 ? 12 : 1) }).id, 'ultra:2');
// Fest gewählte Stufen bleiben, kleine Bildschirme werden nicht überzeichnet, Gemerktes gilt weiter
for (const name of ['low', 'medium', 'high', 'ultra']) assert.equal(play({ name, power: 0.2 }).level, name);
assert.ok(new Governor('auto', 1).steps.every(([, ratio]) => ratio <= 1));
assert.equal(new Governor('auto', 2, 'medium:1').id, 'medium:1:1');
assert.equal(new Governor('auto', 1, 'ultra:2').id, 'ultra:1');
assert.equal(new Governor('auto', 2, 'quatsch').level, 'high');
// Schwache Rechner lassen erst Einzelheiten weg, dann ein wenig Auflösung, nie unter 70 %. Nur ohne Grafikkarte geht es tiefer
assert.ok(new Governor('auto', 1).steps.every(([, ratio]) => ratio >= 0.7));
assert.equal(play({ power: 0.004, seconds: 60 }).id, 'low:0.7:4');
assert.equal(play({ power: 0.004, seconds: 60, soft: true, saved: 'low:0.5:4' }).id, 'low:0.35:4');
assert.equal(new Governor('auto', 1, 'low:0.45').id, 'low:0.7:4');      // vor Version 1.2 gemerkt
assert.equal(new Governor('auto', 1, 'low:1').id, 'low:1:1');
for (const at of new Governor('auto', 2).steps.keys()) { const g = new Governor('auto', 2); g.index = at; assert.equal(new Governor('auto', 2, g.id).index, at, g.id); }
// Fest gewählt sieht jede Stufe aus wie immer, solange der Rechner sie schafft. Starke Rechner lassen nie etwas weg
for (const name of ['low', 'medium', 'high', 'ultra']) assert.equal(new Governor(name, 2).trim, 0);
assert.ok(new Governor('auto', 2).steps.every(([level, , trim]) => trim === 0 || level === 'low' || (level === 'medium' && trim === 1)));
for (const key of ['fine', 'lush', 'reach', 'crowd']) for (let i = 1; i < TRIM.length; i++) assert.ok(TRIM[i][key] <= TRIM[i - 1][key], key);
// „Ultra Ultra“ gibt es nur, wo der Rechner es wirklich schafft. Sonst geht es schnell und endgültig zurück auf „Ultra“
for (const timer of [true, false]) {
  const best = play({ name: 'beyond', power: 14, timer }), fair = play({ name: 'beyond', power: 2.2, timer }), poor = play({ name: 'beyond', power: 1, timer }), hopeless = play({ name: 'beyond', power: 0.1, timer, seconds: 60 });
  console.log('Ultra Ultra', [best, fair, poor, hopeless].map((r) => `${r.id} (${r.changes} Wechsel, ${r.slow.toFixed(0)} s langsam)`).join('  '));
  assert.equal(best.id, 'beyond:2');
  for (const r of [best, fair]) { assert.equal(r.level, 'beyond'); assert.ok(!r.failed && !r.late, 'pendelt hin und her'); }
  for (const r of [poor, hopeless]) { assert.ok(r.failed && r.level === 'ultra' && r.changes === 1, 'bleibt auf einer Stufe, die ruckelt'); assert.ok(r.bottom < 9, 'zu spät aufgegeben'); }
}
assert.ok(new Governor('auto', 2).steps.every(([level]) => level !== 'beyond'));   // nie von allein
// Hängt der Rechner schon beim Start, geht es sofort ganz nach unten, nicht erst nach vielen Sekunden.
// Reicht selbst das nicht, bekommt die Grafikkarte Pausen (tired), damit Editor und Knöpfe bedienbar bleiben.
for (const power of [0.004, 0.02, 0.05]) {
  const frozen = play({ power, seconds: 60, saved: 'high:1.15' });
  console.log('hängt', power, frozen.id, `unten nach ${frozen.bottom?.toFixed(1)} s`, frozen.tired ? 'mit Pausen' : '');
  assert.equal(frozen.level, 'low');
  assert.ok(frozen.bottom < 6, 'zu langsam heruntergeregelt');
}
assert.ok(play({ power: 0.004, seconds: 60 }).tired);
// Hakt nur der Prozessor (lange Bilder, die Grafikkarte hat aber Luft), bleibt die Grafik, wie sie ist
{
  const g = new Governor('auto', 1, 'high:1');
  for (let i = 0; i < 600; i++) g.step(i % 40 < 2 ? 0.4 : i % 7 ? 1 / 60 : 0.03, 6);
  assert.equal(g.id, 'high:1');
}
assert.ok(!play({ power: 1, seconds: 60 }).tired);
// Erster Start: schwache Grafik fängt unten an, starke wie bisher
assert.equal(guess('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)'), 'low:0.5:4');
assert.equal(guess('ANGLE (Intel, Intel(R) HD Graphics 520 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'low:1');
assert.equal(guess('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A8) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'low:1');
assert.equal(guess('ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'low:1');
assert.equal(guess('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'high:1.15');
assert.equal(guess('ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'high:1.15');
assert.equal(guess('ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'high:1.15');
assert.equal(guess(''), 'high:1.15');
console.log('OK');
