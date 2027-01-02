/** Wohin eine Drohne fährt und schaut. Ohne Three.js, damit tests/steer.mjs es nachrechnen kann.
 *  queue: Fahrten [Drohne, von x, von y, nach x, nach y, Anfang, Ende]. Der Anfang der Liste ist als Nächstes dran */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const towards = (dx, dy) => Math.atan2(dx, -dy);

/** Fährt ein Stück weiter. Gibt zurück, ob sie gerade fährt */
export function steer(d, clock, dt, pace = 1) {
  let quick = 11, moving = false;
  while (d.queue.length && d.queue[0][5] <= clock) {
    const [fx, fy, tx, ty, a, b] = d.queue.shift();
    d.x = tx; d.y = ty;
    d.heading = towards(tx - fx, ty - fy);   // auch wenn die Fahrt zwischen zwei Bildern lag: Sonst rutscht sie seitwärts (#318)
    quick = Math.max(quick, 5 * pace / Math.max(0.01, b - a));
  }
  const move = d.queue[0];
  if (move && move[4] <= clock) {
    const [fx, fy, tx, ty, a, b] = move;
    let t = clamp((clock - a) / (b - a), 0, 1);
    if (b - a > 0.2) t = t * t * (3 - 2 * t);
    d.x = fx + (tx - fx) * t;
    d.y = fy + (ty - fy) * t;
    d.heading = towards(tx - fx, ty - fy);
    quick = Math.max(quick, 5 * pace / Math.max(0.01, b - a));   // Auf schnellen Fahrten dreht sie auch schneller: nach einem Drittel schaut sie nach vorn
    moving = true;
  } else if (!move) {
    const dx = d.goal[0] - d.x, dy = d.goal[1] - d.y;
    if (Math.hypot(dx, dy) > 0.2) d.heading = towards(dx, dy);   // ohne Fahrt versetzt, zum Beispiel an den Startplatz
    d.x = damp(d.x, d.goal[0], 14, dt);
    d.y = damp(d.y, d.goal[1], 14, dt);
  }
  d.turn = 0;
  if (d.heading !== undefined) {
    d.turn = Math.atan2(Math.sin(d.heading - d.yaw), Math.cos(d.heading - d.yaw));
    d.yaw += d.turn * (1 - Math.exp(-Math.min(quick, 70) * dt));
  }
  return moving;
}
