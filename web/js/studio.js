// Die Drohne aus der Nähe, von allen Seiten: das Bild im Fenster „Deine Drohne“, siehe look.js.
// Gezeichnet wird mit derselben Grafik wie das Spiel, immer abwechselnd: einmal die Drohne für das Fenster, einmal das Meer dahinter. Das Meer
// liegt so lange als Bild über der Welt, sonst sähe man dort die Nahaufnahmen aufblitzen. Es kostet also nicht mehr als das Spiel selbst.
import * as T from '../vendor/three.js';

const FRONT = 0.85, UP = 0.49, LOW = 0.05, HIGH = 1.42, TURN = 0.3;   // erster Blick schräg von vorn, wie tief und wie hoch man darf, Bogenmaß je Sekunde von selbst
const aim = new T.Vector3(), { clamp, damp } = T.MathUtils;
/** Kürzester Weg von a nach b, damit sie sich nie einmal ganz herum dreht */
const nearest = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Studio {
  constructor(scene, canvas, calm) {
    Object.assign(this, { scene, canvas, calm, count: 0, pace: 0.016, spin: 0, side: 0, own: false });
    this.sea = document.createElement('canvas');
    this.sea.className = 'sea-still';
    this.sea.setAttribute('aria-hidden', 'true');
    scene.canvas.after(this.sea);
    const d = this.drone;
    this.yaw = this.goalYaw = (d?.yaw ?? 0) + FRONT;
    this.pitch = this.goalPitch = UP;
    this.controls = new AbortController();
    const on = (type, act) => canvas.addEventListener(type, act, { signal: this.controls.signal });
    on('pointerdown', (e) => { if (e.button) return; canvas.setPointerCapture(e.pointerId); this.held = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() }; this.touch(); });
    on('pointermove', (e) => {
      const h = this.held;
      if (h?.id !== e.pointerId) return;
      const now = performance.now(), by = (h.x - e.clientX) * 0.0095;
      this.turn(by, (e.clientY - h.y) * 0.0075);
      this.spin = damp(this.spin, by / Math.max(0.004, (now - h.at) / 1000), 18, (now - h.at) / 1000);
      Object.assign(h, { x: e.clientX, y: e.clientY, at: now });
    });
    const loose = (e) => { if (this.held?.id !== e.pointerId) return; if (this.calm || performance.now() - this.held.at > 90) this.spin = 0; this.held = null; };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(type, loose);
    on('dblclick', () => this.front());
    on('keydown', (e) => {
      const by = { ArrowLeft: [-0.22, 0], ArrowRight: [0.22, 0], ArrowUp: [0, 0.14], ArrowDown: [0, -0.14] }[e.key];
      if (by) { this.touch(); this.turn(...by); } else if (e.key === 'Home') this.front(); else return;
      e.preventDefault();
    });
  }

  get drone() { return this.scene.drones.get(0); }
  touch() { this.own = true; this.side = 0; this.spin = 0; }
  turn(yaw, pitch) { this.goalYaw += yaw; this.goalPitch = clamp(this.goalPitch + pitch, LOW, HIGH); }
  /** Wieder der erste Blick */
  front() { this.touch(); this.goalYaw = nearest(this.yaw, (this.drone?.yaw ?? 0) + FRONT); this.goalPitch = UP; }
  /** Der Aufkleber sitzt links und rechts am Rumpf: zu der Seite, die gerade näher ist */
  sticker() { this.touch(); const left = nearest(this.yaw, this.drone.yaw + 1.42), right = nearest(this.yaw, this.drone.yaw - 1.42); this.side = Math.abs(left - this.yaw) <= Math.abs(right - this.yaw) ? 1.42 : -1.42; this.goalPitch = 0.52; }

  /** Ein Bild: die Drohne oder das Meer dahinter. Auf langsamen Rechnern bekommt die Drohne den größeren Teil. */
  frame(dt, time) {
    const { scene } = this, d = this.drone;
    if (!d || !scene.state || scene.above) return scene.draw();
    if (this.side) this.goalYaw = nearest(this.goalYaw, d.yaw + this.side);
    else if (!this.own && !this.calm) this.goalYaw += TURN * dt;
    else if (!this.held && Math.abs(this.spin) > 0.02) { this.goalYaw += clamp(this.spin, -7, 7) * dt; this.spin = damp(this.spin, 0, 3.2, dt); }   // Schwung vom Ziehen
    const k = this.calm && !this.held ? 60 : this.held ? 26 : this.side ? 3.6 : 9;
    this.yaw = damp(this.yaw, this.goalYaw, k, dt); this.pitch = damp(this.pitch, this.goalPitch, k, dt);
    this.pace = damp(this.pace, dt, 1.5, dt);
    const share = this.pace > 0.022 ? 4 : 2, sea = this.count++ % share === share - 1 || !this.sea.width || this.sea.width !== scene.canvas.width || this.sea.height !== scene.canvas.height;
    if (this.count === 1 || !sea) this.paint(d, time);
    if (!sea) return;
    scene.turn = 1;   // die Schatten rechnet immer die Nahaufnahme, sonst träfe es stets dasselbe der beiden Bilder
    scene.draw();
    const { width, height } = scene.canvas;
    if (this.sea.width !== width || this.sea.height !== height) Object.assign(this.sea, { width, height });
    this.sea.getContext('2d', { alpha: false }).drawImage(scene.canvas, 0, 0);
  }

  paint(d, time) {
    const { scene, canvas: to } = this, c = scene.camera, { width: w, height: h } = scene.canvas;
    if (!w || !h || !to.width || !to.height) return;
    // Ausgeschnitten wird die Mitte. Der Abstand richtet sich danach, damit die Drohne in jedem Fenster ganz hineinpasst
    const share = to.width / to.height, take = Math.min(w, h * share), away = Math.max(0.88, 1.16 / share) / (2 * Math.tan(c.fov * Math.PI / 360) * (take / share / h)), at = d.group.position;
    c.position.set(at.x + Math.sin(this.yaw) * Math.cos(this.pitch) * away, at.y + 0.02 + Math.sin(this.pitch) * away, at.z + Math.cos(this.yaw) * Math.cos(this.pitch) * away);
    c.near = Math.max(0.05, away - 0.6);   // Pflanzen, Felsen und andere Drohnen zwischen ihr und der Kamera stehen so nie im Weg
    c.clearViewOffset();
    c.updateProjectionMatrix();
    c.lookAt(aim.set(at.x, at.y + 0.02, at.z));
    scene.post.focus(0, away + 0.75, 2.6);   // was weiter hinten liegt, wird weich wie auf einem Foto
    const marks = [...scene.drones.values()].map((one) => one.mark).filter((mark) => mark.visible);
    for (const mark of marks) mark.visible = false;   // der Ring hilft beim Finden, hier läge er quer durchs Bild
    scene.turn = 0;
    scene.draw();
    for (const mark of marks) mark.visible = true;
    to.getContext('2d', { alpha: false }).drawImage(scene.canvas, (w - take) / 2, (h - take / share) / 2, take, take / share, 0, 0, to.width, to.height);
    this.canvas.dataset.view = `${(this.yaw - d.yaw).toFixed(3)} ${this.pitch.toFixed(3)}`;
    scene.moveCamera(0, time);
  }

  close() { this.controls.abort(); this.sea.remove(); }
}
