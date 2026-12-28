// Leuchtende Punkte mit eigener Bewegung: Blasen, Sand, Funken. Wer welche braucht, ruft spawn() auf.
import * as T from '../vendor/three.js';
import { PARTICLE_FRAGMENT, PARTICLE_VERTEX, SILT_VERTEX, uniforms } from './shaders.js';

export class Particles {
  /** fragment: eigenes Aussehen der Punkte, sonst weiche Lichtflecken */
  constructor(scene, count = 900, fragment = PARTICLE_FRAGMENT, cloud = false) {   // cloud: Schwaden, die decken statt zu leuchten und dabei größer werden
    this.cloud = cloud;
    this.count = count;
    this.next = 0;
    this.data = new Float32Array(count * 8);   // Geschwindigkeit, Leben, Dauer, Größe, Auftrieb, Alpha
    this.position = new T.BufferAttribute(new Float32Array(count * 3).fill(-999), 3);
    this.color = new T.BufferAttribute(new Float32Array(count * 4), 4);
    this.size = new T.BufferAttribute(new Float32Array(count), 1);
    const g = new T.BufferGeometry();
    g.setAttribute('position', this.position);
    g.setAttribute('aColor', this.color);
    g.setAttribute('aSize', this.size);
    this.material = new T.ShaderMaterial({ uniforms: { uScale: { value: 800 }, uRich: uniforms.uRich, uTime: uniforms.uTime, tSand: uniforms.tSand, tGround: uniforms.tGround, uGround: uniforms.uGround, uDim: uniforms.uDim }, vertexShader: cloud ? SILT_VERTEX : PARTICLE_VERTEX,
      fragmentShader: fragment, transparent: true, depthWrite: false, blending: cloud ? T.NormalBlending : T.AdditiveBlending });
    const points = this.points = new T.Points(g, this.material);
    points.frustumCulled = false;
    points.renderOrder = 5;
    scene.add(points);
  }

  spawn(x, y, z, vx, vy, vz, life, size, tint, alpha = 1, lift = 0) {
    const i = this.next;
    this.next = (i + 1) % this.count;
    this.position.setXYZ(i, x, y, z);
    this.color.setXYZW(i, tint.r, tint.g, tint.b, alpha);
    this.data.set([vx, vy, vz, life, life, size, lift, alpha], i * 8);
  }

  update(dt) {
    const d = this.data, p = this.position.array, drag = Math.exp(-2.2 * dt);
    for (let i = 0; i < this.count; i++) {
      const k = i * 8;
      if (d[k + 3] <= 0) { this.size.array[i] = 0; continue; }
      d[k + 3] -= dt;
      d[k] *= drag; d[k + 2] *= drag;
      d[k + 1] = d[k + 1] * drag + d[k + 6] * dt;
      p[i * 3] += d[k] * dt; p[i * 3 + 1] += d[k + 1] * dt; p[i * 3 + 2] += d[k + 2] * dt;
      const t = Math.max(0, d[k + 3] / d[k + 4]);
      this.color.array[i * 4 + 3] = d[k + 7] * (this.cloud ? t ** 1.4 : Math.min(1, t * 2.5)) * Math.min(1, (1 - t) * 8);
      this.size.array[i] = d[k + 5] * (this.cloud ? 0.35 + 1.05 * Math.sqrt(1 - t) : 0.5 + 0.5 * t);
    }
    this.position.needsUpdate = this.color.needsUpdate = this.size.needsUpdate = true;
  }
}
