// Spielt verschiedene Rechner durch und prüft, wo sich die automatische Grafik einpendelt. Start: node tests/governor.mjs
import assert from 'node:assert';
import { Governor } from '../web/js/governor.js';

const BASE = { low: 2, medium: 5, high: 7, ultra: 12 };   // Millisekunden je Bild bei Auflösung 1 auf einem Vergleichsrechner
/** power: Tempo der Grafikkarte, cap: Bilder pro Sekunde, die höchstens möglich sind, timer: Messung verfügbar? */
function play({ name = 'auto', power = 1, cap = 60, timer = true, density = 2, seconds = 900, saved, load = () => 1 }) {
  const g = new Governor(name, density, saved);
  let time = 0, changes = 0, late = 0, slow = 0;
  while (time < seconds) {
    const gpu = BASE[g.level] * g.ratio ** 1.6 / power * load(time), dt = Math.max(1 / cap, gpu / 1000);
    time += dt;
    if (dt > 1 / 45) slow += dt;
    if (g.step(dt, timer ? gpu : null)) { changes += 1; if (time > seconds / 2) late += 1; }
  }
  return { id: g.id, level: g.level, index: g.index, changes, late, slow, held: g.held };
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
console.log('OK');
