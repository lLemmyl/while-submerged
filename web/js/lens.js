// Womit man die Kamera führt: Maus, Finger und Tasten. Im Spiel dreht, zoomt und verschiebt man den Blick auf das Feld,
// im Fotomodus geht man frei durch die Welt. Wie der gewohnte Blick entsteht, steht in frameField() und moveCamera() in scene.js.
import * as T from '../vendor/three.js';
import { around, height } from './environment.js';
import { props } from './sights.js';

const clamp = T.MathUtils.clamp, damp = T.MathUtils.damp, V = (...p) => new T.Vector3(...p);
const CLOSE = 3.6, NEAR = 1.5, FAR = 1.8, ROOM = 0.24, FLOOR = 0.13;   // so nah kommt man an ein Feld heran, so nah an alles andere, so weit weg, so viel Abstand bleibt zu allem, Höhe der Felder
const ray = new T.Raycaster(), a = V(), b = V(), c = V(), side = V(), up = V();
const KEYS = { KeyW: [0, 0, 1], ArrowUp: [0, 0, 1], KeyS: [0, 0, -1], ArrowDown: [0, 0, -1], KeyA: [-1, 0, 0], ArrowLeft: [-1, 0, 0], KeyD: [1, 0, 0], ArrowRight: [1, 0, 0], KeyE: [0, 1, 0], PageUp: [0, 1, 0], KeyQ: [0, -1, 0], PageDown: [0, -1, 0] };
const FEELERS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1]].map((d) => V(...d).normalize());

export class Lens {
  constructor(scene, canvas) {
    Object.assign(this, { scene, canvas, aim: V(), goal: V(), first: V(), hold: null, held: new Set(), last: null, sharp: null, used: 0 });
    let drag = null, pinch = null;
    const { orbit } = scene, fingers = new Map(), pair = () => { const [p, q] = [...fingers.values()]; return { gap: Math.max(1, Math.hypot(p.x - q.x, p.y - q.y)), x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; };
    canvas.addEventListener('pointerdown', (e) => {
      this.used = performance.now();
      if (e.pointerType === 'touch') fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) { pinch = pair(); drag = null; this.grip(pinch.x, pinch.y, true); return; }
      const slide = e.button === 1 || e.button === 2 || e.shiftKey;   // mittlere oder rechte Taste verschiebt, sonst wird gedreht
      drag = { x: e.clientX, y: e.clientY, yaw: orbit.goalYaw, pitch: orbit.goalPitch, slide };
      if (slide) { e.preventDefault(); this.grip(e.clientX, e.clientY, true); }
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      scene.pointer = { x: e.clientX, y: e.clientY };
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && fingers.size === 2) {
        const now = pair();
        if (this.photo) this.slide(now.x - pinch.x, now.y - pinch.y);
        this.zoom(pinch.gap / now.gap, now.x, now.y, false);
        if (this.hold) Object.assign(this.hold, { x: now.x, y: now.y });
        pinch = now;
        return;
      }
      if (!drag) return;
      if (drag.slide) {
        if (this.photo) this.slide(e.clientX - drag.x, e.clientY - drag.y); else if (this.hold) Object.assign(this.hold, { x: e.clientX, y: e.clientY });
        Object.assign(drag, { x: e.clientX, y: e.clientY });
        return;
      }
      orbit.own = true;
      orbit.goalYaw = drag.yaw - (e.clientX - drag.x) * 0.006;
      orbit.goalPitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.005, this.low, 1.45);
    });
    const stop = (e) => { fingers.delete(e.pointerId); if (drag?.slide || pinch) this.hold = null; drag = pinch = null; };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('pointerleave', () => { scene.pointer = null; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    const wheel = (e) => { e.preventDefault(); this.used = performance.now(); this.zoom(Math.exp(e.deltaY * 0.0012), e.clientX, e.clientY); };
    // auch über den Schildern und der Stromanzeige, die vor der Welt hängen
    for (const place of [canvas, ...document.querySelectorAll('#resources, #power, #clock, #sea, #toast')]) place.addEventListener('wheel', wheel, { passive: false });
    canvas.addEventListener('dblclick', () => (this.photo ? scene.framePhoto() : scene.lookHome()));
    // Im Spiel wirken die Tasten nur, wenn das Bild gewählt ist, im Fotomodus immer
    canvas.addEventListener('keydown', (e) => {
      if (this.photo || scene.mode !== 'play' || e.ctrlKey || e.altKey || e.metaKey) return;
      const step = e.shiftKey && KEYS[e.code]?.[1] === 0 && e.code.startsWith('Arrow') && KEYS[e.code], x = scene.width / 2, y = scene.free.y + scene.free.h / 2;
      if (step) { e.preventDefault(); e.stopImmediatePropagation(); this.nudge(step[0], -step[2]); } else if (e.key === '+' || e.key === '-') { e.preventDefault(); this.zoom(e.key === '+' ? 0.85 : 1.18, x, y); }
    });
    addEventListener('keydown', (e) => {
      if (!this.photo || e.ctrlKey || e.altKey || e.metaKey) return;
      if (KEYS[e.code]) { e.preventDefault(); this.held.add(e.code); this.used = performance.now(); }
      else if (e.key === '+' || e.key === '-') this.zoom(e.key === '+' ? 0.85 : 1.18, scene.width / 2, scene.height / 2);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
  }

  get photo() { return this.scene.mode === 'photo'; }

  /** So flach darf man schauen. Im Spiel von weitem nur von oben, aus der Nähe fast waagerecht */
  get low() { return this.photo ? -0.55 : 0.28 - 0.2 * clamp((0.8 - this.scene.orbit.goalZoom) / 0.4, 0, 1); }

  /** Ob der Blick im Spiel das Feld verlassen hat. Dann gilt wie im Fotomodus: nicht durch Dinge hindurch, siehe clear() */
  get out() { const half = this.half + 0.4, { aim } = this; return !this.photo && (Math.abs(aim.x) > half || Math.abs(aim.z) > half || aim.y > 0.5); }
  get half() { return (this.scene.state?.size ?? 3) / 2; }

  /** Zurück auf Anfang: im Spiel in die Mitte des Felds */
  home() { this.hold = null; this.goal.set(0, 0, 0); }

  /** Blickrichtung durch einen Punkt auf dem Bildschirm */
  way(x, y, out) { const { camera, width, height: h } = this.scene; return out.set(x / width * 2 - 1, 1 - y / h * 2, 0.5).unproject(camera).sub(camera.position).normalize(); }

  /** Der Punkt auf Höhe der Felder, der gerade an dieser Stelle des Bildschirms liegt. null: Dort ist nur Wasser */
  under(x, y) { const w = this.way(x, y, a), t = (FLOOR - this.scene.camera.position.y) / w.y; return t > 0 && t < 150 ? this.scene.camera.position.clone().addScaledVector(w, t) : null; }

  /** Im Spiel hält man damit einen Punkt des Felds fest: Er bleibt unter der Maus oder zwischen den Fingern, siehe follow() */
  grip(x, y, drag = false) { const at = this.photo ? null : this.under(x, y); this.hold = at && { x, y, at, drag, t: performance.now(), zoom: this.scene.orbit.zoom, high: this.aim.y }; }

  nudge(x, z) { const step = this.scene.distance * this.scene.orbit.goalZoom * 0.13; this.hold = null; a.set(x * step, 0, z * step).applyAxisAngle(b.set(0, 1, 0), this.scene.orbit.yaw); this.goal.add(a); }

  /** by < 1: näher heran, und zwar an das, was bei x, y zu sehen ist */
  zoom(by, x, y, grip = true) {
    const { scene } = this, { orbit } = scene;
    if (this.photo) {
      const from = scene.far * orbit.goalZoom, to = clamp(from * by, 0.7, Math.max(0.7, FAR * scene.far - this.goal.distanceTo(this.first))), k = to / from;
      if (k === 1 && by > 1) return;
      if (by < 1) { const hit = this.touch(x, y); this.goal.sub(hit).multiplyScalar(k).add(hit); if (k > by) this.goal.addScaledVector(this.way(x, y, a), Math.max(0, hit.distanceTo(scene.camera.position) - 0.8) * 0.16); }
      orbit.goalZoom = to / scene.far;
      return;
    }
    if (grip && (!this.hold || Math.hypot(this.hold.x - x, this.hold.y - y) > 3)) this.grip(x, y);
    const inside = !grip || this.hold && Math.abs(this.hold.at.x) <= this.half && Math.abs(this.hold.at.z) <= this.half, least = Math.min(0.45, (inside ? CLOSE : NEAR) / Math.max(1, scene.distance)), from = orbit.goalZoom;
    orbit.goalZoom = clamp(from * by, Math.min(from, least), FAR);
    if (!inside) {   // neben dem Feld geht es auf das zu, worauf man zeigt: ein Boot, ein Tier, der Grund
      this.hold = null;
      this.things = props(scene).flatMap(([, meshes]) => meshes);
      const hit = this.touch(x, y);
      if (this.felt.hit) this.goal.sub(hit).multiplyScalar(orbit.goalZoom / from).add(hit);
      return;
    }
    if (this.hold) this.hold.t = performance.now();
  }

  /** Was im Fotomodus an dieser Stelle liegt: ein Ding, ein Feld oder der Boden */
  touch(x, y) {
    const now = performance.now(), { camera } = this.scene;
    if (this.felt && now - this.felt.t < 500 && Math.hypot(x - this.felt.x, y - this.felt.y) < 4) { this.felt.t = now; return this.felt.at; }
    const way = this.way(x, y, V()), most = Math.max(26, (this.photo ? this.scene.far : this.scene.distance) * 1.8), far = this.reach(camera.position, way, most), at = camera.position.clone().addScaledVector(way, far);
    this.felt = { t: now, x, y, at, hit: far < most };
    return at;
  }

  /** Wie weit der Strahl kommt */
  reach(from, way, most) {
    const { scene } = this, k = scene.environment.group.scale.x, half = (scene.state?.size ?? 3) / 2;
    ray.set(from, way); ray.far = most;
    let far = ray.intersectObjects(this.things, false)[0]?.distance ?? most;
    for (let t = 0.1; t < far; t += 0.12 + t * 0.03) {
      c.copy(from).addScaledVector(way, t); const deck = Math.abs(c.x) < half && Math.abs(c.z) < half ? FLOOR + 0.12 : -9;
      if (c.y < Math.max(deck, height(c.x / k, c.z / k) * k)) { far = t; break; }
      if ([...scene.drones.values()].some((d) => d.group.visible && d.group.position.distanceTo(c) < 0.5)) { far = t; break; }
    }
    return far;
  }

  slide(dx, dy) {
    const { camera, height: h } = this.scene, unit = 2 * Math.tan(camera.fov * Math.PI / 360) * Math.max(1, this.scene.far * this.scene.orbit.goalZoom) / h;
    camera.matrixWorld.extractBasis(side, up, a);
    this.goal.addScaledVector(side, -dx * unit).addScaledVector(up, dy * unit);
  }

  /** Erster Blick im Fotomodus */
  frame(middle) { this.goal.copy(middle); this.first.copy(middle); this.last = this.felt = this.sharp = null; this.held.clear(); }

  /** Fotomodus, vor jedem Bild: gehen, und die Mitte des Blicks bleibt in der Welt */
  walk(dt, look) {
    const { scene } = this, k = scene.environment.group.scale.x, near = scene.far * scene.orbit.zoom;
    if (this.held.size) {
      a.set(0, 0, 0); for (const key of this.held) a.add(b.fromArray(KEYS[key])); const pace = clamp(near * 0.9, 1.0, 7) * dt, { yaw } = scene.orbit;
      this.goal.x += (a.x * Math.cos(yaw) - a.z * Math.sin(yaw)) * pace; this.goal.z += (-a.x * Math.sin(yaw) - a.z * Math.cos(yaw)) * pace; this.goal.y += a.y * pace * 0.7;
    }
    const half = (scene.state?.size ?? 3) / 2;
    this.goal.set(clamp(this.goal.x, -Math.max(9.5 * k, half), Math.max(9.5 * k, half)), clamp(this.goal.y, -0.4, 5.5 * k), clamp(this.goal.z, -13 * k, half + 2 * k));
    for (const axis of ['x', 'y', 'z']) look[axis] = damp(look[axis], this.goal[axis], 9, dt);
  }

  /** Wie weit man den Blick verschieben darf: überall hin, wo es etwas zu sehen gibt. Geht man weiter weg, kommt das Feld von selbst wieder in die Mitte */
  limit(p) {
    const r = clamp((1.35 - this.scene.orbit.zoom) / 0.6, 0, 1), k = this.scene.environment.group.scale.x, { half } = this, wide = Math.max(9.5 * k, half) * r;
    return p.set(clamp(p.x, -wide, wide), clamp(p.y, 0, 5.5 * k * r), clamp(p.z, -13 * k * r, (half + 2 * k) * r));
  }

  /** Im Spiel, vor jedem Bild: Der Blick folgt dahin, wohin er verschoben wurde. target: worauf die Kamera schaut */
  drift(dt, target) {
    const { orbit } = this.scene, { hold } = this;
    if (orbit.own) orbit.goalPitch = Math.max(orbit.goalPitch, this.low);
    if (hold) this.aim.y = hold.high * Math.min(1, orbit.zoom / hold.zoom);   // dicht über dem Feld sinkt der Blick wieder auf den Grund
    else { this.limit(this.goal); for (const axis of ['x', 'y', 'z']) this.aim[axis] = damp(this.aim[axis], this.goal[axis], 9, dt); }
    target.add(this.aim); this.scene.camera.position.add(this.aim);
  }

  /** Was man festhält, bleibt genau unter der Maus. Gedreht wird dabei nichts, nur verschoben */
  follow() {
    const { hold, scene: { camera, orbit } } = this; if (!hold) return;
    camera.updateMatrixWorld();
    const now = this.under(hold.x, hold.y);
    if (now && !this.blocked) { a.copy(this.aim); this.limit(this.aim.add(hold.at).sub(now)); camera.position.add(a.subVectors(this.aim, a)); camera.updateMatrixWorld(); this.goal.copy(this.aim); }
    if (!hold.drag && performance.now() - hold.t > 250 && Math.abs(orbit.zoom - orbit.goalZoom) < 0.002) this.hold = null;
  }

  /** Fotomodus: Die Kamera geht nicht durch den Boden, das Feld, Felsen oder Dinge, sondern an ihnen entlang */
  clear(p, dt, look) {
    const wish = c.copy(p).toArray();
    const { scene } = this, { environment, state } = scene, { meridian } = environment, k = environment.group.scale.x, half = (state?.size ?? 3) / 2;
    this.things = props(scene).flatMap(([, meshes]) => meshes);
    if (this.last) {   // nie in einem Satz durch eine Wand
      const far = a.subVectors(p, this.last).length();
      if (far > 1e-4) { ray.set(this.last, a.divideScalar(far)); ray.far = far + ROOM; const hit = ray.intersectObjects(this.things, false)[0]; if (hit) p.copy(this.last).addScaledVector(a, Math.max(0, hit.distance - ROOM)); }
    }
    const set = new Set([...meridian.solids, ...meridian.blocks, environment.home, ...scene.surroundings.marks.map((m) => m.block)]), rocks = environment.solids.filter((s) => !set.has(s));
    p.fromArray(around([p.x / k, p.y / k, p.z / k], rocks, 0.3, 8)).multiplyScalar(k);
    const feel = (way) => { ray.set(p, way); ray.far = ROOM; return ray.intersectObjects(this.things, false)[0]?.distance ?? ROOM; };
    let tight = ROOM;
    for (let turn = 0; turn < 3; turn++) { tight = ROOM; for (const way of FEELERS) { const far = feel(way); tight = Math.min(tight, far); if (far < ROOM) p.addScaledVector(way, far - ROOM); } if (tight > ROOM - 0.02) break; }
    if (tight < ROOM * 0.6 && this.last) p.copy(this.last);   // in einer engen Ecke bleibt sie, wo sie war
    for (const d of scene.drones.values()) if (d.group.visible) { const far = b.subVectors(p, d.group.position).length(); if (far < 0.85) p.addScaledVector(b.divideScalar(Math.max(far, 1e-3)), 0.85 - far); }
    let floor = height(p.x / k, p.z / k) * k + ROOM;
    if (Math.abs(p.x) < half + 0.4 && Math.abs(p.z) < half + 0.4) {
      const kind = state.cells[Math.floor(clamp(half - p.z, 0, state.size - 1)) * state.size + Math.floor(clamp(p.x + half, 0, state.size - 1))]?.[0];
      floor = Math.max(floor, FLOOR + (kind && kind !== 'n' ? 1.25 : 0.62));
    }
    if (p.y < floor) p.y = floor;
    (this.last ??= V()).copy(p);
    this.blocked = Math.hypot(...wish.map((q, i) => q - p.getComponent(i))) > 0.02;
    // Scharf ist, was in der Mitte des Bilds liegt
    if (!((this.turn = (this.turn ?? 0) + 1) % 3) || !this.sharp) { a.subVectors(look, p).normalize(); this.seen = this.reach(p, a, 30); }
    this.sharp = damp(this.sharp ?? this.seen, this.seen, 5, dt);
  }
}
