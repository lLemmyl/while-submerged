// Der große Schwarm, einer der seltenen großen Momente (siehe wonders.js): tausend Sardinen, die sich wie ein einziges Wesen bewegen.
// Wo jeder Fisch ist, rechnet allein die Grafikkarte. Der Prozessor gibt nur die Bahn, die Uhr und das, was im Weg steht.
import * as T from '../vendor/three.js';
import { part, weld } from './models.js';
import { body, fin } from './nature.js';
import { rich, seaMaterial } from './shaders.js';

const COUNT = 1000, MANY = 3400, NODES = 160, BLOCKS = 20, LENGTH = 6.5;   // LENGTH: so weit zieht er sich auf seiner Bahn auseinander
export const SHOAL_SECONDS = 34;
/** Der gedachte Weg: Er kommt von links, wendet zweimal plötzlich und zieht rechts wieder hinaus. Um Hindernisse legt ihn lanes.js */
const WAY = new T.CatmullRomCurve3([[-19, 3.6, -13], [-13, 3.4, -10], [-7, 3.1, -7.4], [0.5, 2.9, -6.6], [6.2, 2.7, -6.8], [7.6, 3.5, -8.6], [4.2, 4.2, -9.4], [-1.5, 4.0, -8.0], [-5.6, 3.3, -6.9], [-4.4, 2.8, -6.0], [1.0, 2.9, -6.3], [9.0, 3.3, -8.4], [15, 3.8, -11.5], [21, 4.1, -15]].map((p) => new T.Vector3(...p)), false, 'centripetal');

/** Schlanke Sardine: dunkler Rücken, silberne Seite */
function sardine(fine = false) {
  const side = [0, Math.PI / 2, 0];
  if (fine) {   // Tiefsee: runder Körper, tief gegabelter Schwanz, alle Flossen
    const line = new T.CatmullRomCurve3([[0.205, 0.0015, 0.002, 0.003], [0.196, 0.0065, 0.009, 0.002], [0.170, 0.0150, 0.022, 0.001], [0.125, 0.0225, 0.035, 0], [0.060, 0.0265, 0.0435, -0.002], [0, 0.0265, 0.0440, -0.002], [-0.060, 0.0215, 0.0375, -0.001], [-0.115, 0.0130, 0.0235, 0], [-0.150, 0.0065, 0.0125, 0], [-0.176, 0.0038, 0.0100, 0], [-0.188, 0.0015, 0.0125, 0]].map(([z, w, h]) => new T.Vector3(z, w, h)), false, 'centripetal').getPoints(30).map((p) => [p.x, p.y, p.z, -0.001]);
    return T.mergeGeometries([body(line, '#31505c', '#e9f2f2', 20),
      fin([[0, 0.0105], [0.030, 0.026], [0.066, 0.056], [0.094, 0.074], [0.082, 0.048], [0.052, 0.014], [0.040, 0], [0.052, -0.014], [0.082, -0.048], [0.094, -0.074], [0.066, -0.056], [0.030, -0.026], [0, -0.0105]], '#6f8b94', { at: [0, 0, -0.180], turn: side }, 0.0016),
      fin([[-0.030, 0.039], [-0.022, 0.066], [-0.012, 0.073], [0.004, 0.062], [0.022, 0.050], [0.032, 0.040]], '#5d7a84', { at: [0, 0, 0], turn: side }, 0.0014), fin([[0.085, -0.030], [0.094, -0.041], [0.118, -0.034], [0.140, -0.020], [0.132, -0.015]], '#a9c0c6', { at: [0, 0, 0], turn: side }, 0.0014), fin([[0.004, -0.043], [0.018, -0.058], [0.030, -0.041]], '#a9c0c6', { at: [0, 0, 0], turn: side }, 0.0014),
      ...[-1, 1].flatMap((s) => [fin([[0, 0.004], [0.040, -0.006], [0.046, -0.013], [0.026, -0.016], [0, -0.007]], '#9db4bb', { at: [s * 0.0195, -0.020, 0.108], turn: [0.25, s > 0 ? 1.12 : 2.02, 0] }, 0.0012), part(new T.SphereGeometry(0.0074, 16, 12), '#b9c4c0', { at: [s * 0.0133, 0.0065, 0.160], scale: [0.55, 1, 1] }), part(new T.SphereGeometry(0.0048, 14, 10), '#030303', { at: [s * 0.0157, 0.0065, 0.1605], scale: [0.55, 1, 1] })])]);
  }
  return T.mergeGeometries([body([[0.205, 0.002, 0.003, 0.002], [0.175, 0.014, 0.020, 0.001], [0.11, 0.024, 0.038], [0.02, 0.027, 0.045, -0.002], [-0.08, 0.019, 0.034, -0.001], [-0.155, 0.007, 0.013], [-0.185, 0.004, 0.012]], '#31505c', '#e9f2f2', 8),
    fin([[0, 0.010], [0.085, 0.066], [0.052, 0], [0.085, -0.066], [0, -0.010]], '#7f9aa2', { at: [0, 0, -0.178], turn: side }), fin([[-0.045, 0.040], [-0.01, 0.075], [0.045, 0.036]], '#6d8a93', { at: [0, 0, 0], turn: side }),
    ...[-1, 1].map((s) => part(new T.SphereGeometry(0.0068, 7, 5), '#050505', { at: [s * 0.016, 0.006, 0.160] }))]);
}

const PLACE = /* glsl */`
uniform sampler2D uWay; uniform float uClock, uPace; uniform vec4 uAt[${BLOCKS}], uSize[${BLOCKS}]; uniform vec3 uShock; varying vec3 vFlank;
float dice(float n) { return fract(sin(n * 91.345 + 4.7) * 47453.5453); }
vec3 node(int i) { return texelFetch(uWay, ivec2(clamp(i, 0, ${NODES - 1}), 0), 0).xyz; }
vec3 way(float d) { float f = clamp(d, 0.0, 0.9999) * ${(NODES - 1).toFixed(1)}; int i = int(f); float t = f - float(i); vec3 a = node(i - 1), b = node(i), c = node(i + 1), e = node(i + 2); return b + 0.5 * t * (c - a + t * (2.0 * a - 5.0 * b + 4.0 * c - e + t * (3.0 * (b - c) + e - a))); }
/** Läuft gerade ein Schreck durch den Schwarm? at: Zeit, seit er begann. Er wandert von vorn nach hinten durch alle hindurch */
float startle(float at) { return smoothstep(0.0, 0.22, at) * exp(-max(at, 0.0) * 1.7); }
/** Ort eines Fisches zur Zeit now. a, b, q: sein Platz im Schwarm */
vec3 place(float id, float now) {
  float turn = dice(id) * 6.283 + now * (0.10 + 0.16 * dice(id + 0.45)) + 0.5 * sin(now * 0.21), b = dice(id + 0.3) * 2.0 - 1.0, q = pow(dice(id + 0.6), 0.42), flat_ = sqrt(max(0.0, 1.0 - b * b));
  vec3 o = vec3(cos(turn) * flat_, b, sin(turn) * flat_) * q; float along = o.z * ${(LENGTH / 2).toFixed(2)};
  float beat = now * 0.62 - along * 0.55, breath = 0.80 + 0.26 * sin(beat) + 0.14 * sin(beat * 2.3 + 1.0);   // er zieht sich zusammen und geht wieder auf, und das wandert hindurch
  vec2 off = vec2(o.x * 1.75 * breath, o.y * 0.95 * (1.55 - 0.65 * breath));
  float thin = 1.0 - 0.42 * smoothstep(0.35, 1.0, abs(o.z)); off *= thin;
  // Zweimal teilt er sich wie vor einem Räuber: Die Hälften weichen auseinander und schließen sich wieder
  float gap = 0.0; for (int k = 0; k < 2; k++) { float at = now - (k == 0 ? 8.5 : 19.5) + along * 0.28; gap += smoothstep(0.0, 1.3, at) * smoothstep(5.0, 2.4, at); }
  float half_ = dice(id + 0.71) < 0.5 ? -1.0 : 1.0; off += vec2(half_ * 1.10, half_ * 0.42) * gap; off *= 1.0 - 0.22 * gap;
  // Wellen: eine seitlich, eine auf und ab
  off += vec2(0.30 * sin(along * 1.25 + now * 2.1), 0.26 * sin(along * 1.7 + now * 1.55 + off.x * 0.9));
  for (int k = 0; k < 3; k++) { float at = now - uShock[k] + along * 0.22; off *= 1.0 - 0.30 * startle(at); off.y += 0.35 * startle(at) * (dice(id + 0.9) - 0.4); }
  off += 0.10 * vec2(sin(now * (1.1 + dice(id + 0.2)) + id), cos(now * (0.9 + dice(id + 0.25)) + id * 1.7));
  float d = now * uPace + (along - ${(LENGTH / 2).toFixed(2)}) * uSize[0].w; vec3 here = way(d), ahead = way(d + 0.006) - way(d - 0.006), dir = normalize(ahead + vec3(0.0, 0.0, 1e-5)), side = normalize(cross(vec3(0.0, 1.0, 0.0), dir)), up = cross(dir, side);
  vec3 p = here + side * off.x + up * off.y;
  for (int k = 0; k < ${BLOCKS}; k++) {   // dieselbe Rechnung wie around() in environment.js
    if (uSize[k].x <= 0.0) continue;
    vec3 to = p - uAt[k].xyz; float c = cos(uAt[k].w), s = sin(uAt[k].w), far = max(1e-3, length(vec3(to.x * c - to.z * s, to.y, to.x * s + to.z * c) / uSize[k].xyz));
    if (far < 2.5) p = uAt[k].xyz + to * pow(pow(far, 4.0) + 1.0, 0.25) / far;
  }
  return p;
}`;

export class Shoal {
  constructor(environment) {
    this.environment = environment;
    this.lane = environment.lane((t) => WAY.getPointAt(t).toArray(), { margin: 1.7, low: 1.9, loop: false, count: NODES });
    this.nodes = new Float32Array(NODES * 4); this.way = new T.DataTexture(this.nodes, NODES, 1, T.RGBAFormat, T.FloatType);
    const list = () => Array.from({ length: BLOCKS }, () => new T.Vector4());
    this.uniforms = { uWay: { value: this.way }, uClock: { value: 0 }, uPace: { value: 0 }, uAt: { value: list() }, uSize: { value: list() }, uShock: { value: new T.Vector3(5.2, 13.4, 23.0) } };
    const material = seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.30, envMapIntensity: 1.7, side: T.DoubleSide }), { relief: true, uniforms: this.uniforms, vertexHead: PLACE, vertex: /* glsl */`
      { float id = float(gl_InstanceID), now = uClock + 0.35 * (dice(id + 0.8) - 0.5); vec3 here = place(id, now), next = place(id, now + 0.12), go = next - here + vec3(0.0, 0.0, 1e-5); go.y = clamp(go.y, -0.5 * length(go.xz), 0.5 * length(go.xz)); vec3 dir = normalize(go);
        #ifdef RICH
          { float own_ = dice(id + 0.37) * 6.283; dir = normalize(dir + vec3(sin(now * (0.9 + dice(id + 0.41)) + own_), 0.55 * sin(now * (0.7 + dice(id + 0.43)) + own_ * 2.0), cos(now * (0.8 + dice(id + 0.47)) + own_)) * (0.10 + 0.16 * dice(id + 0.49) * dice(id + 0.49))); }   // keiner schwimmt genau wie der Nachbar
        #endif
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), dir)), up = cross(dir, side);
        // Beim Schreck kippen alle nacheinander zur Seite, und ihre Flanken blitzen auf
        float along = (here.x * dir.x + here.z * dir.z), roll = 0.10 * sin(now * 0.8 + id), lay = sin(dice(id) * 6.283 + now * 0.18) * ${(LENGTH / 2).toFixed(2)};
        for (int k = 0; k < 3; k++) roll += 1.15 * startle(now - uShock[k] + lay * 0.22 - 0.25 * dice(id + 0.33)) * (dice(id + 0.52) < 0.82 ? 1.0 : -0.6);
        roll += 0.40 * sin(now * 1.3 - lay * 1.1) * smoothstep(0.55, 1.0, sin(now * 0.47 - lay * 0.35));
        float c = cos(roll), s = sin(roll), size = 0.86 + 0.50 * dice(id + 0.1); vec3 a = side * c + up * s, b = up * c - side * s; mat3 look = mat3(a, b, dir);
        float beat = uTime * (10.0 + 7.0 * dice(id + 0.15)) + id * 1.7, swing = (0.022 + 0.020 * dice(id + 0.85)) * smoothstep(0.14, -0.20, position.z); transformed.x += sin(beat - position.z * 10.0) * swing;
        vFlank = vec3(abs(objectNormal.x), position.yz);
        float d = now * uPace; size *= smoothstep(0.0, 0.02, d) * smoothstep(1.0, 0.98, d);
        transformed = look * transformed * size + here; objectNormal = look * objectNormal; }`,
      fragmentHead: 'varying vec3 vFlank;', fragment: /* glsl */`{ float dark = smoothstep(0.010, 0.021, vFlank.y + 0.003 * sin(vFlank.z * 90.0)) * step(-0.17, vFlank.z), side = smoothstep(0.35, 0.85, vFlank.x) * (1.0 - 0.92 * dark), shine = pow(max(nw.y, 0.0), 2.2) * side, scale = 0.88 + 0.24 * texture2D(tRock, vWorld.xy * 2.7 + vWorld.z).b;
        vec3 back = vec3(0.020, 0.050, 0.060), silver = vec3(0.66, 0.74, 0.74) * scale; float spots = smoothstep(0.0045, 0.002, length(vec2(mod(vFlank.z + 0.01, 0.034) - 0.017, vFlank.y - 0.006))) * step(-0.09, vFlank.z) * step(vFlank.z, 0.10); silver *= 1.0 - 0.75 * spots; diffuseColor.rgb = mix(back, silver, clamp(side * smoothstep(0.02, 0.30, diffuseColor.g) + smoothstep(0.55, 0.9, diffuseColor.g) * 0.8 * (1.0 - dark), 0.0, 1.0)) * smoothstep(0.0, 0.02, diffuseColor.g);
        totalEmissiveRadiance += uDim * (vec3(0.60, 0.78, 0.80) * shine * 1.5 + silver * side * vec3(0.055, 0.100, 0.105) * step(0.02, diffuseColor.g)); }` });   // die spiegelnde Flanke wirft das Licht von oben zurück
    this.mesh = new T.InstancedMesh(weld(sardine()), material, MANY);
    this.mesh.geometry.userData.better = () => weld(sardine(true));
    const one = new T.Matrix4(); for (let i = 0; i < MANY; i++) this.mesh.setMatrixAt(i, one);
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }

  /** seconds: seit Beginn, null = er ist nicht da. drones: [x, z] in den Maßen der Umgebung */
  update(seconds, drones = [], moving = this.environment.yields) {
    if (!(this.mesh.visible = seconds !== null)) return;
    this.mesh.count = rich.on ? MANY : COUNT;
    const { lane, uniforms, nodes, environment } = this, { uAt, uSize } = uniforms;
    for (let i = 0; i < NODES; i++) { nodes[i * 4] = lane.now[i * 3]; nodes[i * 4 + 1] = lane.now[i * 3 + 1]; nodes[i * 4 + 2] = lane.now[i * 3 + 2]; }
    this.way.needsUpdate = true;
    uniforms.uClock.value = seconds; uniforms.uPace.value = (1 + LENGTH / lane.long) / SHOAL_SECONDS;
    // Was seiner Bahn am nächsten kommt, dazu alle Drohnen und alles, was sich gerade bewegt
    const list = [...drones.slice(0, 6).map(([x, z]) => ({ at: [x, environment.height(x, z) + 0.6, z], r: [0.55, 0.9, 0.55] })), ...moving, ...environment.travellers.slice(0, 2).map((t) => ({ at: t.mesh.position.toArray(), r: [1.3 * t.size, 0.6 * t.size, 1.0 * t.size] })), ...this.reefs(), ...environment.jellyList.filter((j) => j.g.visible).map((j) => { const { x, y, z } = j.g.position, s = j.g.scale.x; return { at: [x, y - 0.45 * j.long * s, z], r: [0.55 * s, (0.35 + 0.5 * j.long) * s, 0.55 * s] }; })].slice(0, BLOCKS);
    for (let k = 0; k < BLOCKS; k++) { const o = list[k]; if (o) uAt.value[k].set(...o.at, o.turn ?? 0); uSize.value[k].set(...(o ? o.r.map((v) => v + 0.18) : [0, 0, 0]), 0); }
    uSize.value[0].w = 1 / lane.long;
  }

  /** Feste Dinge dicht an der Bahn. Neu gesucht wird nur, wenn sich die Bahn geändert hat */
  reefs() {
    const { lane, environment } = this;
    if (this.known !== lane.goal) {
      this.known = lane.goal; const near = (o) => { let best = 99; for (let i = 0; i < NODES; i += 2) best = Math.min(best, Math.hypot((lane.goal[i * 3] - o.at[0]) / (o.r[0] + 2.4), (lane.goal[i * 3 + 1] - o.at[1]) / (o.r[1] + 1.8), (lane.goal[i * 3 + 2] - o.at[2]) / (o.r[2] + 2.4))); return best; };
      this.close = environment.solids.filter((o) => o.on !== false && (o.k !== 0 || o.on)).map((o) => [near(o), o]).filter(([d]) => d < 1).sort((a, b) => a[0] - b[0]).map(([, o]) => o);
    }
    return this.close;
  }
}
