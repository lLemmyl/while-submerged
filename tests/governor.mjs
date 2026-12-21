// Spielt verschiedene Rechner durch und prüft, wo sich die automatische Grafik einpendelt. Start: node tests/governor.mjs
import assert from 'node:assert';
import { Governor, guess } from '../web/js/governor.js';

const BASE = { low: 2, medium: 5, high: 7, ultra: 12 };   // Millisekunden je Bild bei Auflösung 1 auf einem Vergleichsrechner
/** power: Tempo der Grafikkarte, cap: Bilder pro Sekunde, die höchstens möglich sind, timer: Messung verfügbar? */
function play({ name = 'auto', power = 1, cap = 60, timer = true, density = 2, seconds = 900, saved, load = () => 1 }) {
  const g = new Governor(name, density, saved);
  let time = 0, changes = 0, late = 0, slow = 0, bottom = null;
  while (time < seconds) {
    const gpu = BASE[g.level] * g.ratio ** 1.6 / power * load(time), dt = Math.max(1 / cap, gpu / 1000);
    time += dt;
    if (dt > 1 / 45) slow += dt;
    if (g.step(dt, timer ? gpu : null)) { changes += 1; if (time > seconds / 2) late += 1; }
    if (!g.index && bottom === null) bottom = time;
  }
  return { id: g.id, level: g.level, index: g.index, changes, late, slow, held: g.held, bottom, tired: g.tired };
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
assert.equal(new Governor('auto', 2, 'medium:1').id, 'medium:1');
assert.equal(new Governor('auto', 1, 'ultra:2').id, 'ultra:1');
assert.equal(new Governor('auto', 2, 'quatsch').level, 'high');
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
assert.equal(guess('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)'), 'low:0.6');
assert.equal(guess('ANGLE (Intel, Intel(R) HD Graphics 520 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'low:1');
assert.equal(guess('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A8) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'low:1');
assert.equal(guess('ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'low:1');
assert.equal(guess('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'high:1.15');
assert.equal(guess('ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'high:1.15');
assert.equal(guess('ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'high:1.15');
assert.equal(guess(''), 'high:1.15');
console.log('OK');
