// Stufe „Ultra Ultra“: Über jedem größeren Korallenstock steht ein kleiner Schwarm Riffbarsche in der Strömung, schnappt nach Plankton und weicht der Kamera aus.
import * as T from '../vendor/three.js';
import { random } from './models.js';
import { named } from './polish.js';

const KINDS = ['chromis', 'anthias', 'jewel', 'tang'], NEAR = 2.6, FAR = 17, one = new T.Object3D(), size = new T.Vector3(), spot = new T.Vector3(), turn = new T.Quaternion(), m = new T.Matrix4(), tone = new T.Color();

export class Flock {
  /** crowds: siehe Crowd in environment.js, names: Woran ein Schwarm hängen mag, free(x, z): Darf hier einer stehen? */
  constructor(group, crowds, material, free) {
    const rnd = random(53), taken = []; this.fish = []; this.group = group;
    for (const crowd of crowds) {
      const { form, large, lush } = crowd.mesh.userData, rock = Boolean(large); if (lush || !(rock || ['branch1', 'branch2', 'table', 'fan'].includes(form?.[0]))) continue;
      for (let i = 0; i < crowd.count; i++) {
        m.fromArray(crowd.matrices, i * 16).decompose(spot, turn, size);
        const { center, radius } = crowd.spheres[i], wide = Math.min(1.5, (radius - 0.5) * 0.75);
        if (Math.hypot(spot.x, spot.z) > 19 || wide < 0.35 || !free(spot.x, spot.z) || taken.some(([x, z, r]) => Math.hypot(x - spot.x, z - spot.z) < r + wide * 0.8)) continue;
        taken.push([spot.x, spot.z, wide]);
        const kind = rock ? 1 : [0, 2, 0, 1, 3][Math.floor(rnd() * 5)], count = kind === 3 ? 4 : Math.round((rock ? 13 : 9) + rnd() * 13), top = center.y + (rock ? radius - 0.5 : wide * 0.8), way = rnd() * 0.9 - 0.45;
        for (let k = 0; k < count; k++) {
          const a = rnd() * 6.283, r = wide * Math.sqrt(rnd()) * 1.15, up = rnd() ** 1.6;
          this.fish.push({ crowd, i, kind, x: center.x + Math.cos(a) * r, y: top + 0.03 + up * (0.30 + wide * 0.35) - r * r * 0.12, z: center.z + Math.sin(a) * r, way, big: (kind === 3 ? 0.42 : 0.20 + 0.12 * rnd()) * (0.85 + 0.3 * rnd()), a: rnd() * 90, b: 0.7 + rnd() * 0.6, shy: 0, light: 0.72 + 0.5 * rnd() });
        }
      }
    }
    const make = (name, most) => { const mesh = new T.InstancedMesh(named(name), material, most); mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.setColorAt(0, tone.set('#fff')); mesh.instanceColor.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = `flock-${name}`; group.add(mesh); return mesh; };
    this.meshes = KINDS.map((name, kind) => { const most = Math.max(1, this.fish.filter((f) => f.kind === kind).length); return [make(name, most), make(`${name}-s`, most)]; });
    this.shown = true;
  }

  show(on) { this.shown = on; for (const pair of this.meshes) for (const mesh of pair) mesh.visible = on; }

  /** eye: die Kamera in Einheiten der Umgebung, frustum: was sie sieht */
  step(time, dt, eye, frustum) {
    if (!this.shown) return;
    for (const pair of this.meshes) for (const mesh of pair) mesh.count = 0;
    const tide = 0.55 + 0.35 * Math.sin(time * 0.05), ease = 1 - Math.exp(-dt * 3);
    for (const f of this.fish) {
      const far = Math.hypot(f.x - eye.x, f.y - eye.y, f.z - eye.z), alive = f.crowd.size[f.i]; if (far > FAR || !alive) continue;
      spot.set(f.x, f.y, f.z); if (far > 2 && !frustum.containsPoint(spot) && !frustum.intersectsSphere(this.ball ??= new T.Sphere(), this.ball.set(spot, 0.7))) continue;
      const t = time * f.b + f.a, slow = Math.sin(t * 0.31) + 0.5 * Math.sin(t * 0.73 + 2);
      // Alle paar Sekunden schießt einer kurz los und holt sich etwas aus dem Wasser
      const beat = t * 0.16 + f.a, part = beat - Math.floor(beat), dart = part < 0.14 ? Math.sin(part / 0.14 * Math.PI) ** 2 : 0, side = Math.sin(Math.floor(beat) * 78.2 + f.a);
      f.shy += ((far < 1.1 ? 1 : 0) - f.shy) * ease;
      const x = f.x + 0.10 * slow + 0.13 * dart * side, y = f.y + 0.05 * Math.sin(t * 0.47 + 1) + 0.07 * dart - 0.10 * f.shy, z = f.z + 0.10 * Math.sin(t * 0.38 + 4) + 0.09 * dart * Math.cos(f.a), push = f.shy * 0.35 / Math.max(0.3, far);
      one.position.set(x + (f.x - eye.x) * push, y, z + (f.z - eye.z) * push);
      one.rotation.set(-0.10 * Math.sin(t * 0.47 + 2.5) - 0.45 * dart, tide + f.way + 0.42 * Math.sin(t * 0.29 + f.a) + 0.22 * Math.sin(t * 0.83) + side * dart * 0.9, 0.06 * Math.sin(t * 0.6), 'YXZ');
      one.scale.setScalar(f.big * alive * Math.min(1, (FAR - far) * 0.5)); one.updateMatrix();
      const mesh = this.meshes[f.kind][far < NEAR ? 0 : 1]; mesh.setMatrixAt(mesh.count, one.matrix); mesh.setColorAt(mesh.count, tone.setScalar(f.light)); mesh.count++;
    }
    for (const pair of this.meshes) for (const mesh of pair) { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
  }
}
