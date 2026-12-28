// Der Weg vom kleinen Boot zur Luke der Meridian, mit deinen eigenen Augen. Danach geht es drinnen weiter, siehe boarding.js.
// Alles im Maß der Umgebung (Gruppe environment.group), die Kamera rechnet selbst mit z um.
import * as T from '../vendor/three.js';
import { along, wobble } from './boarding.js';
import { createDiver } from './diver.js';
import { HATCH, swing } from './meridian.js';
import { Particles } from './particles.js';
import { named } from './polish.js';
import { rich, seaMaterial, OWNSUIT, uniforms } from './shaders.js';

const { clamp, lerp, smoothstep: smooth } = T.MathUtils, V = (x, y, z) => new T.Vector3(x, y, z);
/** In Sekunden: im kleinen Boot, hinaus, schwimmen, an der Luke, am Rad drehen, aufstemmen, hineinschauen */
export const LEG = { sit: 0, rise: 6.2, swim: 8.6, land: 17.6, wheel: 19.2, lift: 22.6, look: 24.8, end: 26.4 };
const SIZE = 0.95, STROKE = 2.3, OPEN = 0.62;   // Größe der Person wie im Film über Wasser, ein Schwimmzug, wie weit der Deckel aufgeht

export class Crossing {
  constructor(scene) {
    this.scene = scene; const { environment: env } = scene, m = this.m = env.meridian, root = this.root = new T.Group(); env.group.add(root);
    const d = this.diver = createDiver({ whole: true, boots: false, mine: true, dress: (c) => seaMaterial(c, { caustics: '0.6', skin: OWNSUIT() }) }); d.group.scale.setScalar(SIZE); d.head.visible = false; root.add(d.group);
    this.bubbles = new Particles(scene.scene, 1600, scene.ascent.bubbles.material.fragmentShader);
    if (rich.on && named('yard-lidwheel')) { this.handle = new T.Mesh(named('yard-lidwheel'), m.fittings); this.handle.position.set(0, 0.062, 0.225); m.lid.add(this.handle); }
    m.boat.updateMatrixWorld(); this.fov = scene.camera.fov;
    const own = env.group.matrixWorld.clone().invert(), inside = (o, x, y, z) => o.localToWorld(V(x, y, z)).applyMatrix4(own);
    // Im kleinen Boot sitzt du selbst: dieselbe eingerichtete Kabine wie im Film am Anfang, dafür verschwindet das Boot vom Hof so lange
    this.things = m.things; m.build(this.fewer = m.things.filter(({ sight }) => sight !== 'skiff')); const own_ = this.skiff = m.loose(true); own_.group.position.copy(own_.home); own_.group.rotation.set(own_.lean[0], own_.turn, own_.lean[1], 'YXZ'); own_.group.updateMatrixWorld(); own_.crash.value = 1; own_.beam.visible = false;
    this.seat = m.aboard(0.562, 0.880, 0); this.dash = m.aboard(0.70, 0.53, 0.015); this.ahead = m.aboard(2.6, 0.62, 0.0); this.deck = m.aboard(0.10, 1.30, 0); this.top = this.deck.clone().add(V(0, 0.42, 0)); this.hatch = inside(m.boat, HATCH[0], HATCH[1], 0); this.bow = inside(m.boat, HATCH[0] + 1, HATCH[1], 0).sub(this.hatch).normalize(); this.up = inside(m.boat, HATCH[0], HATCH[1] + 1, 0).sub(this.hatch).normalize(); this.side = this.bow.clone().cross(this.up).normalize();
    // HATCH ist das Scharnier, die Öffnung liegt eine Handbreit davor. Der Weg: aus der Kuppel nach oben, im Bogen an der Flanke hinauf und von oben auf die Luke zu
    const h = this.hatch, way = h.clone().sub(this.top), mid = (k, up, out) => this.top.clone().addScaledVector(way, k).add(V(0, up, 0)).addScaledVector(this.side, out);
    this.stand = h.clone().addScaledVector(this.up, 0.285).addScaledVector(this.side, 0.185);   // Augen, wenn man vor der Luke kniet
    this.path = new T.CatmullRomCurve3([this.top, mid(0.18, 0.55, 0.15), mid(0.45, 1.15, 0.35), mid(0.75, 1.25, 0.45), this.stand.clone().add(V(0, 0.35, 0)).addScaledVector(this.side, 0.25), this.stand], false, 'centripetal');
    this.s = 0; this.active = true;
  }

  advance(dt) { this.s = Math.min(LEG.end, this.s + dt); }
  get over() { return this.s >= LEG.end; }

  film(z, aspect, eye, goal) {
    const { s, hatch: h, up, side, bow } = this, sit = s < LEG.rise, p = along([[LEG.rise, 0], [LEG.swim, 0.035], [LEG.land, 0.965], [LEG.wheel, 1]], s), at = sit ? this.seat.clone() : this.path.getPointAt(clamp(p, 0, 1)); this.sit = sit; this.scene.camera.fov = sit ? 66 : 62;
    const swims = smooth(s, LEG.swim - 0.6, LEG.swim + 0.4) * (1 - smooth(s, LEG.land - 0.8, LEG.land + 0.3)), beat = (s - LEG.swim) / STROKE * Math.PI * 2; this.beat = beat; this.swims = swims;
    const calm = sit ? 0.25 : 1; at.y += 0.030 * swims * Math.sin(beat) + 0.006 * calm * Math.sin(s * 1.6) + (sit ? 0 : 0.22 * (smooth(s, LEG.rise, LEG.rise + 1.6) - 1)); at.x += 0.007 * calm * wobble(s, 2); at.z += 0.007 * calm * wobble(s, 4);
    const peek = smooth(s, LEG.look - 0.5, LEG.end - 0.2); at.lerp(h.clone().addScaledVector(up, 0.25).addScaledVector(side, 0.05), peek);
    const ahead = this.path.getPointAt(clamp(p + 0.10, 0, 1)), front = this.m.boat.position.clone().add(V(0, 0.9, 0)), target = sit ? along([[0, this.dash.toArray()], [1.8, this.dash.toArray()], [3.4, this.ahead.toArray()], [5.0, this.ahead.clone().add(V(0, 0.5, 0)).toArray()], [LEG.rise, this.seat.clone().lerp(this.ahead, 0.25).add(V(0, 0.9, 0)).toArray()]], s) : along([[LEG.rise, this.deck.clone().lerp(front, 0.16).toArray()], [LEG.rise + 0.5, this.deck.clone().lerp(front, 0.20).toArray()], [LEG.swim - 0.2, front.clone().add(V(0, 0.3, 0)).toArray()], [LEG.swim + 0.6, ahead.lerp(front, 0.8).toArray()], [LEG.swim + 4, front.clone().lerp(h, 0.5).toArray()], [LEG.land, h.toArray()], [LEG.end, h.clone().addScaledVector(up, -0.5).addScaledVector(side, -0.01).toArray()]], s);
    this.eye = at; this.goal = V(...target); eye.copy(at).multiplyScalar(z); goal.copy(this.goal).multiplyScalar(z); return 1;
  }

  update(dt, z, time) {
    const { s, m, diver: d, hatch: h, up, side, bow } = this; if (!this.eye) return; const g = d.group, look = this.goal.clone().sub(this.eye).normalize();
    // Das Rad auf dem Deckel, dann geht er auf
    const spun = 2.7 * along([[LEG.wheel, 0], [LEG.wheel + 0.9, 0.32], [LEG.wheel + 1.2, 0.32], [LEG.wheel + 2.0, 0.66], [LEG.wheel + 2.3, 0.66], [LEG.lift - 0.2, 1]], s), open = OPEN * along([[LEG.lift, 0], [LEG.lift + 0.5, 0.06], [LEG.look, 0.95], [LEG.end, 1]], s); this.spun = spun;
    if (this.handle) this.handle.rotation.y = -spun; swing(m.lid, open); m.lid.updateMatrixWorld();
    // Der Körper liegt beim Schwimmen flach, vor der Luke kniet er
    const flat = Math.max(this.swims, 0), kneel = smooth(s, LEG.land - 0.8, LEG.land + 0.6), body = V(0, 1, 0).addScaledVector(side, -0.85 * kneel).lerp(look.clone().add(V(0, 0.12, 0)).normalize(), flat).normalize(), face = look.clone().lerp(V(0, -1, 0), flat); face.addScaledVector(body, -face.dot(body)).normalize();
    g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(body.clone().cross(face), body, face)); const neck = V(0, 0.300 + 0.034 * (1 - flat), lerp(0.070, -0.045, flat)).multiplyScalar(SIZE).applyQuaternion(g.quaternion); g.position.copy(this.eye).sub(neck); g.visible = !this.sit; g.updateMatrixWorld();
    d.pose(time, { rest: 0 }); d.kick(time, 0.25 + 0.6 * flat, 1 - flat);
    if (flat < 0.5) for (const { hip, knee } of d.legs) { const k = 1 - flat * 2; hip.rotation.x = lerp(hip.rotation.x, -1.5, k); knee.rotation.x = lerp(knee.rotation.x, 1.9, k); }
    const back = g.quaternion.clone().invert(), local = (p) => p.clone().sub(g.position).applyQuaternion(back).divideScalar(SIZE).toArray(), way = (v) => v.clone().applyQuaternion(back).toArray(), right = look.clone().cross(V(0, 1, 0)).normalize(), high = right.clone().cross(look).normalize(), hold = (arm, at, palm, fingers, pole, k, hand = 'rest') => { if (k > 0.001) d.reach(arm, { at: local(at), palm: way(palm), fingers: way(fingers), pole: way(pole), hand }, k); }, within = (a, b, c, e) => smooth(s, a, b) * (1 - smooth(s, c, e));
    const own = this.scene.environment.group.matrixWorld.clone().invert(), lid = (x, y, w) => m.lid.localToWorld(V(x, y, w)).applyMatrix4(own), lidWay = (x, y, w) => V(x, y, w).transformDirection(m.lid.matrixWorld);
    for (const arm of d.arms) {
      const q = arm.side > 0 ? -1 : 1, e = V(0, 0, 0);   // q: 1 rechts im Bild
      { // Brustzug: vorstrecken, seitlich nach außen ziehen, unter der Brust zusammen
        const a = (this.beat / (Math.PI * 2) % 1 + 1) % 1, out = along([[0, 0.034], [0.22, 0.040], [0.55, 0.150], [0.74, 0.12], [0.88, 0.045], [1, 0.040]], a), fore = along([[0, 0.190], [0.22, 0.200], [0.55, 0.130], [0.74, 0.075], [0.88, 0.115], [1, 0.190]], a), low = along([[0, -0.066], [0.3, -0.064], [0.55, -0.072], [0.74, -0.110], [0.88, -0.098], [1, -0.066]], a), turn = along([[0, 0.2], [0.3, 0.9], [0.62, 1], [0.82, 0.1], [1, 0.2]], a);
        e.copy(this.eye).addScaledVector(look, fore).addScaledVector(right, q * out).addScaledVector(high, low); hold(arm, e, V(0, 0, 0).addScaledVector(high, -1 + 0.4 * turn).addScaledVector(right, q * turn * 0.5).addScaledVector(look, -0.8 * turn), look.clone().addScaledVector(right, q * 0.35 * turn), right.clone().multiplyScalar(q).addScaledVector(high, -1.1), flat, 'open'); }
      { // Aus dem Sitz hochdrücken
        const k = within(LEG.rise - 0.4, LEG.rise + 0.2, LEG.swim - 1.2, LEG.swim - 0.5); e.copy(this.eye).addScaledVector(right, q * 0.20).addScaledVector(look, 0.14).add(V(0, -0.17, 0)); hold(arm, e, V(0, -1, 0), look, right.clone().multiplyScalar(q), k, 'flat'); }
      { // Am Rad: greifen, drehen, nachgreifen
        const k = within(LEG.land + 0.4, LEG.wheel - 0.1, LEG.lift - 0.1, LEG.lift + 0.25), u = (s - LEG.wheel) / (LEG.lift - LEG.wheel) * 3, i = clamp(Math.floor(u), 0, 2), part = clamp(u - i, 0, 1), relax = i < 2 ? smooth(part, 0.80, 1) : 0, sweep = spun - [0, 0.32, 0.66][i] * 2.7, free = Math.sin(Math.PI * relax), a = (q > 0 ? -0.80 : 0.80 - Math.PI) + 0.45 - sweep * (1 - relax), r = 0.066 + 0.010 * free, y = 0.090 + 0.024 * free;
        hold(arm, lid(Math.cos(a) * r, y, 0.225 - Math.sin(a) * r), lidWay(-Math.cos(a) * 0.25, -1, Math.sin(a) * 0.25), lidWay(-Math.cos(a), -0.10, Math.sin(a)), side.clone().addScaledVector(bow, q).add(V(0, 0.35, 0)), k, 'grip'); if (arm.glove && k > 0.001) { const w = arm.glove.morphTargetInfluences; w[1] *= 1 - 0.75 * free * k; } }
      { // Rechts am Bügel ziehen, links unter dem Rand aufstemmen
        const k = within(LEG.lift - 0.05, LEG.lift + 0.35, LEG.look - 0.3, LEG.look + 0.3); if (q > 0) hold(arm, lid(0.004, 0.050, 0.421), lidWay(0, -0.75, -0.65), lidWay(0.12, 0.65, -0.75), V(0, -1, 0).addScaledVector(bow, 0.8), k, 'grip'); else hold(arm, lid(-0.10, -0.004, 0.440), lidWay(0, 1, 0), lidWay(0, 0.1, -1), V(0, -1, 0).addScaledVector(bow, -0.8), k, 'grip'); }
      { // Auf den Rand stützen und hineinschauen
        const k = within(LEG.look - 0.1, LEG.look + 0.5, 98, 99); e.copy(h).addScaledVector(bow, q * 0.16).addScaledVector(side, 0.14).addScaledVector(up, 0.012); hold(arm, e, up.clone().negate(), bow.clone().multiplyScalar(-q * 0.4).addScaledVector(side, -1), side.clone().addScaledVector(bow, q), k, 'flat'); }
    }
    // Atemluft, und ein ganzer Schwall, wenn die Kuppel aufgeht
    const many = (rate) => { const n = rate * dt; return Math.floor(n) + Number(Math.random() < n % 1); }, breath = s % 3.9, r = () => Math.random() - 0.5, puff = (p, wide, size) => { this.bubbles.spawn((p.x + r() * wide) * z, (p.y + r() * wide * 0.5) * z, (p.z + r() * wide) * z, r() * 0.3 * z, 0.25 * z, r() * 0.3 * z, 1.4 + Math.random() * 1.6, size * z * (0.3 + 1.4 * Math.random() ** 3), this.tint ??= new T.Color(0.55, 0.95, 1), 0.7, 1.6 * z); };
    for (let i = many(s > LEG.rise && breath < 1.1 ? 46 : 0); i--;) puff(this.eye.clone().addScaledVector(right, r() > 0 ? 0.10 : -0.10).add(V(0, -0.05, 0)), 0.03, 0.012);
    for (let i = many(900 * within(LEG.rise - 0.1, LEG.rise + 0.15, LEG.rise + 0.7, LEG.rise + 1.5)); i--;) puff(this.deck.clone().add(V(0, -0.05, 0)), 0.5, 0.030);
    for (let i = many(160 * within(LEG.lift + 0.1, LEG.lift + 0.4, LEG.lift + 1.0, LEG.look)); i--;) puff(h, 0.34, 0.018);
    // Die Lichter im kleinen Boot gehen aus, mit jedem Relais eins. Danach sitzt dort niemand mehr
    { const { lamps, cabin, steer, pilot } = this.skiff, glow = [[2.6, 0.28], [2.95, 0.18], [3.15, 0.18], [3.7, 0.16], [4.05, 0.10], [4.6, 0.10]].reduce((left, [t, k]) => left - k * smooth(s, t, t + 0.07), 1); lamps.color.setRGB(1.25 * glow + 0.012, 1.15 * glow + 0.016, glow + 0.018); cabin.value = 0.5 * glow; if (pilot) { pilot.group.visible = this.sit; if (this.sit) steer(s, z, 0, 0.6); } }
    this.bubbles.material.uniforms.uScale.value = this.scene.particles.material.uniforms.uScale.value; this.bubbles.update(dt);
  }

  end() {
    if (!this.active) return; this.active = false; const { m } = this; this.skiff.done(); if (m.things === this.fewer) m.build(this.things); swing(m.lid, 0); this.handle?.removeFromParent(); this.scene.camera.fov = this.fov; this.root.removeFromParent(); this.bubbles.points.removeFromParent(); this.bubbles.points.geometry.dispose();
    this.diver.group.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose?.(); });
  }
}
