// Der Weg vom kleinen Boot zur Luke der Meridian, mit deinen eigenen Augen. Danach geht es drinnen weiter, siehe boarding.js.
// Alles im Maß der Umgebung (Gruppe environment.group), die Kamera rechnet selbst mit z um.
import * as T from '../vendor/three.js';
import { along, wobble } from './boarding.js';
import { createDiver } from './diver.js';
import { HATCH, swing } from './meridian.js';
import { Particles } from './particles.js';
import { named } from './polish.js';
import { rich, seaMaterial, SUITED, uniforms } from './shaders.js';

const { clamp, lerp, smoothstep: smooth } = T.MathUtils, V = (x, y, z) => new T.Vector3(x, y, z);
/** In Sekunden: im kleinen Boot, hinaus, schwimmen, an der Luke, am Rad drehen, aufstemmen, hineinschauen */
export const LEG = { sit: 0, rise: 6.2, swim: 8.6, land: 17.6, wheel: 19.2, lift: 22.6, look: 24.8, end: 26.4 };
const SIZE = 0.95, STROKE = 2.3, OPEN = 0.62;   // Größe der Person wie im Film über Wasser, ein Schwimmzug, wie weit der Deckel aufgeht

export class Crossing {
  constructor(scene) {
    this.scene = scene; const { environment: env } = scene, m = this.m = env.meridian, root = this.root = new T.Group(); env.group.add(root);
    const d = this.diver = createDiver({ whole: true, boots: false, dress: (c) => seaMaterial(c, { caustics: '0.6', skin: SUITED }) }); d.group.scale.setScalar(SIZE); d.head.visible = false; root.add(d.group);
    this.bubbles = new Particles(scene.scene, 1600, scene.ascent.bubbles.material.fragmentShader);
    if (rich.on && named('yard-lidwheel')) { this.handle = new T.Mesh(named('yard-lidwheel'), m.fittings); this.handle.position.set(0, 0.062, 0.225); m.lid.add(this.handle); }
    this.skiff = m.loose(); const { group, home, lean, turn } = this.skiff; group.position.copy(home); group.rotation.set(lean[0], turn, lean[1], 'YXZ'); group.updateMatrixWorld(); m.boat.updateMatrixWorld();
    const own = env.group.matrixWorld.clone().invert(), inside = (o, x, y, z) => o.localToWorld(V(x, y, z)).applyMatrix4(own);
    this.seat = inside(group, 0.40, 1.06, 0); this.top = inside(group, 0.32, 1.95, 0); this.hatch = inside(m.boat, HATCH[0], HATCH[1], 0); this.bow = inside(m.boat, HATCH[0] + 1, HATCH[1], 0).sub(this.hatch).normalize(); this.up = inside(m.boat, HATCH[0], HATCH[1] + 1, 0).sub(this.hatch).normalize(); this.side = this.bow.clone().cross(this.up).normalize();
    // HATCH ist das Scharnier, die Öffnung liegt eine Handbreit davor. Der Weg: aus der Kuppel nach oben, im Bogen an der Flanke hinauf und von oben auf die Luke zu
    const h = this.hatch, way = h.clone().sub(this.top), mid = (k, up, out) => this.top.clone().addScaledVector(way, k).add(V(0, up, 0)).addScaledVector(this.side, out);
    this.stand = h.clone().addScaledVector(this.up, 0.46).addScaledVector(this.side, 0.40);   // Augen, wenn man vor der Luke kniet
    this.path = new T.CatmullRomCurve3([this.seat, this.top, mid(0.18, 0.55, 0.15), mid(0.45, 1.15, 0.35), mid(0.75, 1.25, 0.45), this.stand.clone().add(V(0, 0.35, 0)).addScaledVector(this.side, 0.25), this.stand], false, 'centripetal');
    this.s = 0; this.active = true;
  }

  advance(dt) { this.s = Math.min(LEG.end, this.s + dt); }
  get over() { return this.s >= LEG.end; }

  film(z, aspect, eye, goal) {
    const { s, hatch: h, up, side, bow } = this, p = along([[0, 0], [LEG.rise, 0], [LEG.swim, 0.16], [LEG.land, 0.965], [LEG.wheel, 1]], s), at = this.path.getPointAt(clamp(p, 0, 1));
    const swims = smooth(s, LEG.swim - 0.6, LEG.swim + 0.4) * (1 - smooth(s, LEG.land - 0.8, LEG.land + 0.3)), beat = (s - LEG.swim) / STROKE * Math.PI * 2; this.beat = beat; this.swims = swims;
    at.y += 0.030 * swims * Math.sin(beat) + 0.006 * Math.sin(s * 1.6); at.x += 0.007 * wobble(s, 2); at.z += 0.007 * wobble(s, 4);
    const peek = smooth(s, LEG.look - 0.5, LEG.end - 0.2); at.lerp(h.clone().addScaledVector(up, 0.30).addScaledVector(side, 0.06), peek);
    const ahead = this.path.getPointAt(clamp(p + 0.10, 0, 1)), front = this.m.boat.position.clone().add(V(0, 0.9, 0)), target = along([[0, this.near().toArray()], [2.2, this.near().toArray()], [4.0, front.toArray()], [LEG.rise, front.clone().add(V(0, 0.3, 0)).toArray()], [LEG.swim, ahead.lerp(front, 0.8).toArray()], [LEG.swim + 4, front.clone().lerp(h, 0.5).toArray()], [LEG.land, h.toArray()], [LEG.end, h.clone().addScaledVector(up, -0.5).addScaledVector(side, -0.01).toArray()]], s);
    this.eye = at; this.goal = V(...target); eye.copy(at).multiplyScalar(z); goal.copy(this.goal).multiplyScalar(z); return 1;
  }
  /** Erst der Blick auf die eigenen Instrumente */
  near() { return this.dash ??= (() => { const { group } = this.skiff; return group.localToWorld(V(0.80, 0.98, 0)).applyMatrix4(this.scene.environment.group.matrixWorld.clone().invert()); })(); }

  update(dt, z, time) {
    const { s, m, diver: d, hatch: h, up, side, bow } = this; if (!this.eye) return; const g = d.group, look = this.goal.clone().sub(this.eye).normalize();
    // Im kleinen Boot flackert das Licht und geht aus
    const { lamps, beam, cabin } = this.skiff, glow = s < 2.6 ? 0.8 + 0.2 * Math.sin(s * 3) : s < 4.6 ? 0.45 + 0.45 * Math.sign(Math.sin(s * 31) + Math.sin(s * 17)) * (1 - smooth(s, 4.0, 4.6)) : 0; lamps.color.setRGB(1.25 * glow + 0.012, 1.15 * glow + 0.016, 1.0 * glow + 0.018); cabin.value = glow; beam.material.uniforms.uPower.value = glow ** 1.5; beam.visible = glow > 0.02;
    // Das Rad auf dem Deckel, dann geht er auf
    const spun = 4.4 * along([[LEG.wheel, 0], [LEG.wheel + 0.9, 0.32], [LEG.wheel + 1.2, 0.32], [LEG.wheel + 2.0, 0.66], [LEG.wheel + 2.3, 0.66], [LEG.lift - 0.2, 1]], s), open = OPEN * along([[LEG.lift, 0], [LEG.lift + 0.5, 0.06], [LEG.look, 0.95], [LEG.end, 1]], s); this.spun = spun;
    if (this.handle) this.handle.rotation.y = -spun; swing(m.lid, open); m.lid.updateMatrixWorld();
    // Der Körper liegt beim Schwimmen flach, vor der Luke kniet er
    const flat = Math.max(this.swims, 0), body = V(0, 1, 0).lerp(look.clone().add(V(0, 0.12, 0)).normalize(), flat).normalize(), face = look.clone().lerp(V(0, -1, 0), flat); face.addScaledVector(body, -face.dot(body)).normalize();
    g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(body.clone().cross(face), body, face)); const neck = V(0, 0.300 + 0.034 * (1 - flat), 0.070).multiplyScalar(SIZE).applyQuaternion(g.quaternion); g.position.copy(this.eye).sub(neck); g.visible = s > LEG.rise - 0.5; g.updateMatrixWorld();
    d.pose(time, { rest: 0 }); d.kick(time, 0.25 + 0.6 * flat, 1 - flat);
    if (flat < 0.5) for (const { hip, knee } of d.legs) { const k = 1 - flat * 2; hip.rotation.x = lerp(hip.rotation.x, -1.5, k); knee.rotation.x = lerp(knee.rotation.x, 1.9, k); }
    const back = g.quaternion.clone().invert(), local = (p) => p.clone().sub(g.position).applyQuaternion(back).divideScalar(SIZE).toArray(), way = (v) => v.clone().applyQuaternion(back).toArray(), right = look.clone().cross(V(0, 1, 0)).normalize(), high = right.clone().cross(look).normalize(), hold = (arm, at, palm, fingers, pole, k) => { if (k > 0.001) d.reach(arm, { at: local(at), palm: way(palm), fingers: way(fingers), pole: way(pole) }, k); }, within = (a, b, c, e) => smooth(s, a, b) * (1 - smooth(s, c, e));
    const own = this.scene.environment.group.matrixWorld.clone().invert(), lid = (x, y, w) => m.lid.localToWorld(V(x, y, w)).applyMatrix4(own), lidWay = (x, y, w) => V(x, y, w).transformDirection(m.lid.matrixWorld);
    for (const arm of d.arms) {
      const q = arm.side > 0 ? -1 : 1, e = V(0, 0, 0);   // q: 1 rechts im Bild
      { // Brustzug: vorstrecken, seitlich nach außen ziehen, unter der Brust zusammen
        const a = (this.beat / (Math.PI * 2) % 1 + 1) % 1, out = along([[0, 0.055], [0.22, 0.06], [0.55, 0.23], [0.74, 0.16], [0.88, 0.05], [1, 0.055]], a), fore = along([[0, 0.25], [0.22, 0.26], [0.55, 0.13], [0.74, 0.05], [0.88, 0.11], [1, 0.25]], a), low = along([[0, -0.065], [0.3, -0.07], [0.55, -0.10], [0.74, -0.15], [0.88, -0.12], [1, -0.065]], a), turn = along([[0, 0.2], [0.3, 0.9], [0.62, 1], [0.82, 0.1], [1, 0.2]], a);
        e.copy(this.eye).addScaledVector(look, fore).addScaledVector(right, q * out).addScaledVector(high, low); hold(arm, e, V(0, 0, 0).addScaledVector(high, -1 + 0.4 * turn).addScaledVector(right, q * turn * 0.5).addScaledVector(look, -0.8 * turn), look.clone().addScaledVector(right, q * 0.35 * turn), right.clone().multiplyScalar(q).addScaledVector(high, -0.6), flat); }
      { // Aus dem Sitz hochdrücken
        const k = within(LEG.rise - 0.4, LEG.rise + 0.2, LEG.swim - 1.2, LEG.swim - 0.5); e.copy(this.eye).addScaledVector(right, q * 0.20).addScaledVector(look, 0.14).add(V(0, -0.17, 0)); hold(arm, e, V(0, -1, 0), look, right.clone().multiplyScalar(q), k); }
      { // Am Rad: greifen, drehen, nachgreifen
        const k = within(LEG.land + 0.4, LEG.wheel - 0.1, LEG.lift - 0.1, LEG.lift + 0.25), u = (s - LEG.wheel) / (LEG.lift - LEG.wheel) * 3, i = clamp(Math.floor(u), 0, 2), part = clamp(u - i, 0, 1), turn = -(spun - [0, 0.32, 0.66][i] * 4.4), relax = i < 2 ? smooth(part, 0.80, 1) : 0, a = (q > 0 ? 0 : Math.PI) + 0.5 + lerp(turn, 0, relax), r = 0.060 + 0.012 * Math.sin(Math.PI * relax), y = 0.080 + 0.02 * Math.sin(Math.PI * relax);
        hold(arm, lid(Math.cos(a) * r, y, 0.225 - Math.sin(a) * r), lidWay(0, -1, 0), lidWay(-Math.cos(a) * 0.5, -0.35, Math.sin(a) * 0.5).addScaledVector(side, -0.6), side.clone().addScaledVector(bow, -q).add(V(0, 0.2, 0)), k); }
      { // Den Deckel am Rand aufstemmen
        const k = within(LEG.lift - 0.05, LEG.lift + 0.35, LEG.look - 0.3, LEG.look + 0.3); hold(arm, lid(q * 0.10, -0.004, 0.440), lidWay(0, 1, 0), lidWay(0, 0.1, -1), V(0, -1, 0).addScaledVector(bow, q * 0.8), k); }
      { // Auf den Rand stützen und hineinschauen
        const k = within(LEG.look - 0.1, LEG.look + 0.5, 98, 99); e.copy(h).addScaledVector(bow, q * 0.16).addScaledVector(side, 0.14).addScaledVector(up, 0.012); hold(arm, e, up.clone().negate(), bow.clone().multiplyScalar(-q * 0.4).addScaledVector(side, -1), side.clone().addScaledVector(bow, q), k); }
    }
    // Atemluft, und ein ganzer Schwall, wenn die Kuppel aufgeht
    const many = (rate) => { const n = rate * dt; return Math.floor(n) + Number(Math.random() < n % 1); }, breath = s % 3.9, r = () => Math.random() - 0.5, puff = (p, wide, size) => { this.bubbles.spawn((p.x + r() * wide) * z, (p.y + r() * wide * 0.5) * z, (p.z + r() * wide) * z, r() * 0.3 * z, 0.25 * z, r() * 0.3 * z, 1.4 + Math.random() * 1.6, size * z * (0.3 + 1.4 * Math.random() ** 3), this.tint ??= new T.Color(0.55, 0.95, 1), 0.7, 1.6 * z); };
    for (let i = many(s > LEG.rise && breath < 1.1 ? 46 : 0); i--;) puff(this.eye.clone().addScaledVector(right, r() > 0 ? 0.10 : -0.10).add(V(0, -0.05, 0)), 0.03, 0.012);
    for (let i = many(900 * within(LEG.rise - 0.1, LEG.rise + 0.15, LEG.rise + 0.7, LEG.rise + 1.5)); i--;) puff(this.top.clone().add(V(0, -0.35, 0)), 0.55, 0.030);
    for (let i = many(160 * within(LEG.lift + 0.1, LEG.lift + 0.4, LEG.lift + 1.0, LEG.look)); i--;) puff(h, 0.34, 0.018);
    this.bubbles.material.uniforms.uScale.value = this.scene.particles.material.uniforms.uScale.value; this.bubbles.update(dt);
  }

  end() {
    if (!this.active) return; this.active = false; const { m } = this; swing(m.lid, 0); this.handle?.removeFromParent(); this.skiff.done(); this.root.removeFromParent(); this.bubbles.points.removeFromParent(); this.bubbles.points.geometry.dispose();
    this.diver.group.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose?.(); });
  }
}
