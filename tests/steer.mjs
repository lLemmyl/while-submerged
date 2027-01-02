// Die Drohne schaut immer dorthin, wohin sie fährt (#318). node tests/steer.mjs
import { steer } from '../web/js/steer.js';

const WAYS = { North: [0, 1, Math.PI], East: [1, 0, Math.PI / 2], South: [0, -1, 0], West: [-1, 0, -Math.PI / 2] };
const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
let wrong = 0, checks = 0;
const ok = (good, name) => { checks++; if (!good) { wrong++; console.log('FEHLER', name); } };

// Alle Richtungswechsel, langsam bis sehr schnell, mit 20, 60 und 144 Bildern pro Sekunde, normal und im Zeitraffer
for (const first in WAYS) for (const second in WAYS) for (const long of [0.6, 0.2, 0.06, 0.02]) for (const fps of [20, 60, 144]) for (const pace of [1, 5]) {
  const drone = { x: 5, y: 5, yaw: Math.PI, queue: [], goal: [5, 5] };
  let [x, y, at] = [5, 5, 1];
  for (const way of [first, second, second]) {
    const [dx, dy] = WAYS[way];
    drone.queue.push([x, y, x + dx, y + dy, at, at + long]);
    [x, y, at] = [x + dx, y + dy, at + long];
  }
  drone.goal = [x, y];
  let clock = 0.99, seen = null;
  while (clock < at) { clock += pace / fps; steer(drone, Math.min(clock, at), 1 / fps, pace); if (clock > at - long * 0.5 && seen === null) seen = off(drone.yaw, WAYS[second][2]); }
  const steps = long * 1.5 / pace * fps;   // so viele Bilder gab es, um sich zu drehen
  if (steps >= 3) ok(seen < 0.35, `${first} → ${second}, ${long} s, ${fps} Bilder, ${pace}×: schaut ${(seen * 57.3).toFixed()} Grad daneben`);
  for (let i = 0; i < fps; i++) steer(drone, at + 1, 1 / fps, pace);
  ok(off(drone.yaw, WAYS[second][2]) < 0.05 && Math.hypot(drone.x - x, drone.y - y) < 0.01, `${first} → ${second}, ${long} s, ${fps} Bilder, ${pace}×: Ende`);
}
// Die Fahrt lag zwischen zwei Bildern oder kam gar nicht an: trotzdem drehen
for (const way in WAYS) {
  const [dx, dy, look] = WAYS[way];
  for (const queue of [[[5, 5, 5 + dx, 5 + dy, 1, 1.3]], []]) {
    const drone = { x: 5, y: 5, yaw: 1, queue, goal: [5 + dx, 5 + dy] };
    for (let i = 0; i < 60; i++) steer(drone, 2, 1 / 60);
    ok(off(drone.yaw, look) < 0.05, `${way}, ${queue.length ? 'verpasst' : 'ohne Fahrt'}`);
  }
}
console.log(wrong ? `${wrong} FEHLER` : `ALLES OK (${checks} Prüfungen)`);
process.exitCode = wrong ? 1 : 0;
