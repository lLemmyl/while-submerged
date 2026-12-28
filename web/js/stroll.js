// Der Rundgang durch die fertige Station, soweit er im Meer spielt (Issue 309): zum Dock schwimmen, und nach den Räumen (visit.js) der Garten unter der Kuppel
// und der letzte Blick aus dem Bullauge. Orte in den Maßen der Station (x, y über dem Grund, z zur Kamera), die Kamera rechnet selbst mit z um.
import * as T from '../vendor/three.js';
import { along, wobble } from './boarding.js';
import { createDiver } from './diver.js';
import { Particles } from './particles.js';
import { relief } from './relief.js';
import { OWNSUIT, seaMaterial, uniforms } from './shaders.js';
import { DOCK } from './station.js';

const { clamp, lerp, smoothstep: smooth } = T.MathUtils, V = (x, y, z) => new T.Vector3(x, y, z);
/** In Sekunden. Bei gate geht es drinnen weiter, siehe visit.js, danach hier ab garden */
export const PATH = { swim: 0, gate: 7.4, garden: 7.4, leaves: 10.6, out: 14.4, window: 19.4, end: 26.4 };
const SIZE = 0.52, STROKE = 2.3, METRE = 0.2185, a = DOCK.turn, O = V(Math.sin(a), 0, Math.cos(a)), S = V(Math.cos(a), 0, -Math.sin(a)), GATE = V(DOCK.x, 0.53, DOCK.z).addScaledVector(O, DOCK.r * 0.985);
const gate = (out, side, up) => GATE.clone().addScaledVector(O, out).addScaledVector(S, side).add(V(0, up, 0)).toArray();
const EYE = [[0, gate(1.95, -1.05, 0.62)], [2.4, gate(1.30, -0.98, 0.42)], [4.4, gate(0.72, -0.62, 0.16)], [5.8, gate(0.36, -0.20, 0.03)], [6.8, gate(0.13, -0.03, 0.0)], [7.4, gate(0.02, 0, 0)]], LOOK = [[0, gate(0, 0.2, 0.05)], [2.4, gate(0, 0.05, 0.02)], [5.0, gate(-0.1, 0.02, 0.0)], [7.4, gate(-0.7, 0, 0)]];
const GROVE = { garden: [[0, [0.26, 0.98, 0.42]], [2.0, [0.26, 1.18, 0.43]], [3.4, [0.24, 1.20, 0.47]], [6.0, [-0.02, 1.16, 0.53]], [8.0, [-0.12, 1.19, 0.50]], [12.0, [-0.18, 1.21, 0.52]]], look: [[0, [0.10, 1.95, 0.10]], [1.6, [0.05, 1.75, -0.10]], [3.2, [0.45, 1.05, 0.95]], [5.4, [0.10, 1.02, 0.98]], [7.2, [-0.40, 1.15, 1.10]], [9.2, [-0.90, 1.55, 2.4]], [12.0, [-0.3, 1.35, 3.0]]] };

export class Stroll {
  constructor(scene) {
    this.scene = scene; const { environment: env } = scene; this.at = env.station.position.clone(); this.fov = scene.camera.fov; const root = this.root = new T.Group(); root.position.copy(this.at); env.group.add(root);
    const d = this.diver = createDiver({ whole: true, boots: false, mine: true, dress: (c) => seaMaterial(c, { caustics: '0.6', skin: OWNSUIT() }) }); d.group.scale.setScalar(SIZE); d.head.visible = false; root.add(d.group); this.bubbles = new Particles(scene.scene, 900, scene.ascent.bubbles.material.fragmentShader);
    this.yaw = Math.atan2(-this.at.x, -this.at.z); this.s = 0; this.active = true;
  }
  /** Die Fensterbank fürs letzte Bild */
  async load(renderer, base, index) {
    if (!index?.reliefs?.window) return; const m = this.sill = await relief(renderer, base, 'window', index.reliefs.window, uniforms.uTime), holder = this.holder = new T.Group(), o = V(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    holder.scale.setScalar(METRE); holder.rotation.y = this.yaw + Math.PI; holder.position.copy(o).multiplyScalar(1.52).add(V(0, 0.60 - 1.27 * METRE, 0)); holder.add(m); holder.visible = false; this.root.add(holder); this.outward = o;
  }

  advance() {}   // die Zeit gibt main.js vor

  film(z, aspect, eye, look) {
    const { s } = this, t = s - PATH.garden; let e, l; this.scene.camera.fov = s < PATH.garden ? 62 : s < PATH.window ? 60 : 66;
    if (s < PATH.gate) {
      e = V(...along(EYE, s)); l = V(...along(LOOK, s)); const beat = s / STROKE * Math.PI * 2, swims = 1 - smooth(s, 5.6, 6.6); this.beat = beat; this.swims = swims; e.y += 0.018 * swims * Math.sin(beat); e.x += 0.005 * wobble(s, 2); e.z += 0.005 * wobble(s, 4);
    } else if (s < PATH.window) {
      e = V(...along(GROVE.garden, t)); l = V(...along(GROVE.look, t)); const walk = smooth(t, 2.4, 3.0) * (1 - smooth(t, 6.2, 7)), k = t * 1.5 * Math.PI; e.y += 0.0022 * walk * Math.abs(Math.sin(k)) + 0.0010 * Math.sin(t * 1.5); e.x += 0.0014 * wobble(t, 2); e.z += 0.0014 * wobble(t, 6); l.x += 0.010 * wobble(t, 8); l.y += 0.008 * wobble(t, 12);
    } else {
      const k = s - PATH.window, o = this.outward ?? V(0, 0, 1), side = V(o.z, 0, -o.x), near = lerp(-0.02, 0.16, 1 - (1 - clamp(k / 7, 0, 1)) ** 1.6); e = o.clone().multiplyScalar(1.52 + near * METRE).addScaledVector(side, (-0.05 + 0.05 * smooth(k, 0, 6)) * METRE); e.y = 0.60 + (1.30 - 1.27 + 0.006 * Math.sin(k * 1.4)) * METRE; l = e.clone().addScaledVector(o, 1).addScaledVector(side, 0.03 * smooth(k, 1, 6) - 0.015); l.y = e.y - 0.06 + 0.03 * smooth(k, 0, 6);
    }
    this.eye = e; this.goal = l; eye.copy(e).add(this.at).multiplyScalar(z); look.copy(l).add(this.at).multiplyScalar(z); return 1;
  }

  update(dt, z, time) {
    const { s, diver: d, eye } = this; if (!eye) return; const g = d.group, look = this.goal.clone().sub(eye).normalize(); if (this.holder) this.holder.visible = s >= PATH.window; g.visible = s < PATH.gate; this.scene.environment.station.visible = s < PATH.window;
    if (s < PATH.gate) {
      const flat = 1 - 0.55 * smooth(s, 5.4, 6.8), body = V(0, 1, 0).lerp(look.clone().add(V(0, 0.12, 0)).normalize(), flat).normalize(), face = look.clone().lerp(V(0, -1, 0), flat); face.addScaledVector(body, -face.dot(body)).normalize();
      g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(body.clone().cross(face), body, face)); g.position.copy(eye).sub(V(0, 0.300 + 0.034 * (1 - flat), 0.070).multiplyScalar(SIZE).applyQuaternion(g.quaternion)); g.updateMatrixWorld(); d.pose(time, { rest: 0 }); d.kick(time, 0.85, 0.1);
      const back = g.quaternion.clone().invert(), local = (p) => p.clone().sub(g.position).applyQuaternion(back).divideScalar(SIZE).toArray(), way = (v) => v.clone().applyQuaternion(back).toArray(), right = look.clone().cross(V(0, 1, 0)).normalize(), high = right.clone().cross(look).normalize(), hold = (arm, at, palm, fingers, pole, k, hand) => { if (k > 0.001) d.reach(arm, { at: local(at), palm: way(palm), fingers: way(fingers), pole: way(pole), hand }, k); };
      for (const arm of d.arms) {
        const q = arm.side > 0 ? -1 : 1, u = (this.beat / (Math.PI * 2) % 1 + 1) % 1, k = SIZE / 0.95, out = along([[0, 0.040], [0.22, 0.045], [0.55, 0.155], [0.74, 0.12], [0.88, 0.045], [1, 0.040]], u), fore = along([[0, 0.190], [0.22, 0.200], [0.55, 0.130], [0.74, 0.075], [0.88, 0.115], [1, 0.190]], u), low = along([[0, -0.034], [0.3, -0.034], [0.55, -0.050], [0.74, -0.095], [0.88, -0.080], [1, -0.034]], u), turn = along([[0, 0.2], [0.3, 0.9], [0.62, 1], [0.82, 0.1], [1, 0.2]], u);
        hold(arm, eye.clone().addScaledVector(look, fore * k).addScaledVector(right, q * out * k).addScaledVector(high, low * k), V(0, 0, 0).addScaledVector(high, -1 + 0.4 * turn).addScaledVector(right, q * turn * 0.5).addScaledVector(look, -0.8 * turn), look.clone().addScaledVector(right, q * 0.35 * turn), right.clone().multiplyScalar(q).addScaledVector(high, -0.6), this.swims, 'open');
        // Am Rahmen des Tors festhalten und hineinziehen
        const grab = smooth(s, 5.5, 6.3) * (1 - smooth(s, 7.1, 7.4)); hold(arm, V(...gate(0.080, q * 0.215, q > 0 ? 0.07 : 0.03)), S.clone().multiplyScalar(q).addScaledVector(O, -0.6), O.clone().multiplyScalar(-1).add(V(0, 0.7, 0)), S.clone().multiplyScalar(q).add(V(0, -0.8, 0)), grab, 'flat');
      }
      const n = (s % 3.9 < 1.1 ? 40 : 0) * dt, r = () => Math.random() - 0.5; for (let i = Math.floor(n) + Number(Math.random() < n % 1); i--;) { const p = eye.clone().addScaledVector(right, r() > 0 ? 0.055 : -0.055).add(this.at).add(V(r() * 0.02, -0.03, r() * 0.02)).multiplyScalar(z); this.bubbles.spawn(p.x, p.y, p.z, r() * 0.2 * z, 0.2 * z, r() * 0.2 * z, 1.4 + Math.random() * 1.6, 0.007 * z * (0.3 + 1.4 * Math.random() ** 3), this.tint ??= new T.Color(0.55, 0.95, 1), 0.7, 1.4 * z); }
    }
    this.bubbles.material.uniforms.uScale.value = this.scene.particles.material.uniforms.uScale.value; this.bubbles.update(dt);
  }

  end() { if (!this.active) return; this.active = false; this.scene.environment.station.visible = true; this.scene.camera.fov = this.fov; this.root.removeFromParent(); this.sill?.drop(); this.bubbles.points.removeFromParent(); this.bubbles.points.geometry.dispose(); this.diver.group.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose?.(); }); }
}
