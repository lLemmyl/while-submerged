// Die Kristallspalte neben der Meridian: eine geborstene Felsplatte mit einem dunklen Riss, aus dessen Wänden in Gruppen Kristalle wachsen.
import * as T from '../vendor/three.js';
import { part, random } from './models.js';
import { fbm, rock } from './nature.js';
import { CRYSTAL, QUARTZ, seaMaterial, uniforms } from './shaders.js';

const V = (x, y, z) => new T.Vector3(x, y, z), clamp = T.MathUtils.clamp, smooth = T.MathUtils.smoothstep, lerp = T.MathUtils.lerp;
const CYAN = '#38cfff', BLUE = '#4a8dff', VIOLET = '#a060ff', WIDE = 0.98, DEEP = 0.66;

/** Verlauf des Risses: z in der Mitte und halbe Breite an der Stelle x */
const crack = (x) => { const k = x / WIDE; return [0.10 + 0.10 * Math.sin(k * 4.2 + 0.5) + 0.035 * Math.sign(Math.sin(k * 11)) * Math.abs(Math.sin(k * 11)) ** 0.6 - 0.10 * k, 0.185 * Math.max(0, 1 - Math.abs(k / 0.95) ** 2.6) ** 0.75 * (0.82 + 0.25 * Math.sin(k * 7 + 1))]; };

/** Ecken mit weichen Übergängen auf einer Fläche und harten Kanten dazwischen */
function creased(g, limit = 0.80) {
  const p = g.attributes.position, faces = [], at = new Map(), a = V(), b = V(), c = V();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const n = V().crossVectors(b.clone().sub(a), c.clone().sub(a)); n.unit = n.clone().normalize();
    for (const q of [a, b, c]) { const key = `${q.x.toFixed(4)},${q.y.toFixed(4)},${q.z.toFixed(4)}`; if (!at.has(key)) at.set(key, []); at.get(key).push(n); faces.push([n, at.get(key)]); }
  }
  g.setAttribute('normal', new T.Float32BufferAttribute(faces.flatMap(([n, near]) => { const s = V(); for (const o of near) if (o.unit.dot(n.unit) > limit) s.add(o); return s.normalize().toArray(); }), 3));
  return g;
}

function slab() {
  const rnd = random(77), plates = Array.from({ length: 17 }, () => ({ x: (rnd() * 2 - 1) * WIDE, z: (rnd() * 2 - 1) * DEEP, up: (rnd() - 0.5) * 0.13, tx: (rnd() - 0.5) * 0.42, tz: (rnd() - 0.5) * 0.50, tone: 0.78 + rnd() * 0.4 }));
  const U = 74, W = [-1, -0.86, -0.72, -0.59, -0.47, -0.36, -0.26, -0.18, -0.11, -0.055, 0], half = W.length, rows = 2 * half + 5;
  const spots = [], tones = [], glows = [], tone = new T.Color(), base = new T.Color('#5a5652'), glow = new T.Color();
  /** Höhe der Felsplatte ohne den Riss. Der Riss selbst reicht nur bis knapp über den Sand, tiefer wirkt er, weil es unten dunkel ist */
  const surface = (x, z) => {
    const d = 1 - (x / WIDE) ** 2 - (z / DEEP) ** 2;
    let first = 9, second = 9, plate = plates[0], next = plates[1];
    for (const q of plates) { const far = Math.hypot(x - q.x, (z - q.z) * 1.25) + 0.05 * fbm(x * 5 + q.x, 1, z * 5); if (far < first) { second = first; next = plate; first = far; plate = q; } else if (far < second) { second = far; next = q; } }
    const near = smooth(second - first, 0, 0.11), groove = 1 - smooth(second - first, 0, 0.06), rim = smooth(d, 0, 0.42), of = (q) => q.up + q.tx * (x - q.x) + q.tz * (z - q.z);   // an der Bruchkante gehen die Platten steil, aber ohne Zacken ineinander über
    return { h: -0.12 + 0.47 * Math.max(0, d) ** 0.55 + rim * (lerp((of(plate) + of(next)) / 2, of(plate), near) - groove * 0.030) + 0.030 * fbm(x * 7, 4, z * 7), shade: lerp((plate.tone + next.tone) / 2, plate.tone, near) * (1 - groove * 0.45) };
  };
  for (let i = 0; i <= U; i++) {
    const x = (i / U * 2 - 1) * WIDE, [mid, wide] = crack(x), reach = DEEP * Math.sqrt(Math.max(0, 1 - (x / WIDE) ** 2)) + 0.015;
    const color = glow.set(CYAN).lerp(new T.Color(VIOLET), smooth(x, -0.25, 0.55)), open = smooth(wide, 0.01, 0.08);
    for (let k = 0; k < rows; k++) {
      const s = k < rows / 2 ? -1 : 1, j = k < half ? k : k >= rows - half ? rows - 1 - k : half + Math.min(k - half, rows - half - 1 - k);
      const inner = Math.max(0, j - half + 1), edge = j < half ? -W[j] : 0, ragged = 1 + 0.22 * fbm(x * 9 + s * 3, inner, 7);
      let z = mid + s * wide * ragged, y;
      if (!inner) z = lerp(z, s * reach, edge);
      const { h, shade } = surface(x, z);
      if (inner) { const down = [0, 0.35, 0.80, 1][inner]; z = mid + s * wide * ragged * [1, 0.92, 0.55, 0][inner]; y = lerp(h, Math.min(h, 0.03), open * down); } else y = h + open * (1 - smooth(edge, 0, 0.10)) * 0.035;   // der Rand ist etwas aufgeworfen
      spots.push([x, y, z]);
      const dark = inner ? [1, 0.42, 0.16, 0.06][inner] : 1 - 0.25 * open * (1 - smooth(edge, 0, 0.08));
      tones.push(tone.copy(base).multiplyScalar(shade * dark).toArray());
      const lit = open * (inner ? [0, 0.80, 0.42, 0.20][inner] : 0.62 * (1 - smooth(edge, 0, 0.42)) ** 2);
      glows.push([color.r * lit, color.g * lit, color.b * lit]);
    }
  }
  const g = new T.BufferGeometry(), order = [];
  for (let i = 0; i < U; i++) for (let k = 0; k < rows - 1; k++) { const a = i * rows + k, b = a + 1, c = a + rows, d = c + 1; order.push(a, b, c, b, d, c); }
  for (const [name, list] of [['position', spots], ['color', tones], ['aGlow', glows]]) g.setAttribute(name, new T.Float32BufferAttribute(order.flatMap((i) => list[i]), 3));
  return { stone: creased(g), surface };
}

/** Ein Kristall: sechs Flächen, die sich nach oben leicht verjüngen, und eine schiefe Spitze. Unten dunkel und satt, oben hell. */
function gem(radius, long, color, at, dir, spin, rnd) {
  const g = new T.CylinderGeometry(1, 1, 1, 6, 3).toNonIndexed(), p = g.attributes.position, c = new T.Color(color), pale = c.clone().lerp(new T.Color('#ffffff'), 0.16).multiplyScalar(0.80), low = c.clone().multiplyScalar(0.16), tones = [], tone = new T.Color(), off = [(rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.7], wide = Array.from({ length: 6 }, () => 0.84 + rnd() * 0.3);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5, x = p.getX(i), z = p.getZ(i), side_ = Math.round(((Math.atan2(z, x) / Math.PI * 3) + 6)) % 6, mid = Math.hypot(x, z) < 0.01;
    // Drei Ringe: Fuß, Schulter, Spitze
    const ring = Math.round(t * 3), up = [0, 0.34, 0.63 + 0.06 * Math.sin(side_ * 2.1 + spin), 1][ring], r = mid ? 0 : [0.80, 1, 0.92, 0.06][ring] * (ring === 3 ? 1 : wide[side_]);
    p.setXYZ(i, (r * Math.cos(side_ * Math.PI / 3) + (ring === 3 ? off[0] : 0)) * radius, up * long, (r * Math.sin(side_ * Math.PI / 3) + (ring === 3 ? off[1] : 0)) * radius);
    tone.copy(low).lerp(c.clone().multiplyScalar(0.55), smooth(up, 0, 0.5)).lerp(pale, smooth(up, 0.5, 1)).toArray(tones, i * 3);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(tones, 3));
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g.applyMatrix4(new T.Matrix4().compose(at, new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize()).multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), spin)), V(1, 1, 1)));
}

export function crevice() {
  const { stone, surface } = slab(), gems = [], rnd = random(5);
  // Gruppen an den Wänden: Stelle x, Seite, Größe, Farbe. In jeder ein großer, drum herum kleinere
  for (const [x, s, size, color] of [[-0.56, -1, 0.30, BLUE], [-0.30, 1, 0.24, CYAN], [-0.13, -1, 0.56, CYAN], [0.10, 1, 0.22, BLUE], [0.27, -1, 0.46, VIOLET], [0.46, 1, 0.20, VIOLET], [0.62, -1, 0.26, VIOLET]]) {
    const count = 4 + Math.round(size * 7);
    for (let i = 0; i < count; i++) {
      const k = i ? 0.22 + 0.45 * rnd() : 1, px = x + (i ? (rnd() - 0.5) * (0.12 + size * 0.42) : 0), [mid, wide] = crack(px), long = size * k * 1.15 + 0.05, r = long * (0.100 + 0.045 * rnd());
      const z = mid + s * wide * (0.86 - 0.35 * rnd() * (i ? 1 : 0)), y = surface(px, mid + s * wide).h - 0.10 - 0.05 * rnd();
      gems.push(gem(r, long + 0.08, color, V(px, y, z), V((px - x) * 2.4 + (rnd() - 0.5) * 0.5, 1, -s * (0.10 + 0.28 * rnd()) + 0.06), rnd() * 6, rnd));
    }
  }
  // Splitter, die abgeplatzt sind
  for (const [x, z, turn, color, long] of [[-0.62, 0.62, 0.7, CYAN, 0.13], [0.72, 0.52, 2.4, VIOLET, 0.15], [0.12, 0.74, 1.4, BLUE, 0.09]]) gems.push(gem(long * 0.2, long, color, V(x, 0.03, z), V(Math.cos(turn), 0.12, Math.sin(turn)), turn, rnd));
  const chunks = [[-0.80, 0.42, 0.13], [0.86, 0.30, 0.11], [0.50, 0.66, 0.09], [-0.36, 0.70, 0.07], [-0.92, -0.24, 0.12]].map(([x, z, r], i) => {
    const g = part(rock(i + 21, 4), '#5f5a54', { at: [x, r * 0.35, z], scale: [r, r * 0.75, r * 0.9], turn: [i, i * 2, 0] });
    const flatGeo = g.index ? g.toNonIndexed() : g; if (flatGeo.attributes.uv) flatGeo.deleteAttribute('uv');
    return flatGeo.setAttribute('aGlow', new T.Float32BufferAttribute(new Float32Array(flatGeo.attributes.position.count * 3), 3));
  });
  return { cleft: [stone, ...chunks], gem: gems };
}

/** Der Fels der Spalte: Stein wie überall, aber der Rand des Risses fängt das Leuchten der Kristalle auf */
export const cleft = (stone) => seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), { ...stone, vertexHead: 'attribute vec3 aGlow; varying vec3 vGlow;', vertex: 'vGlow = aGlow;', fragmentHead: 'varying vec3 vGlow;',
  fragment: `${stone.fragment}\n{ float shut = smoothstep(0.05, 0.30, dot(vColor.rgb, vec3(0.333)) * 3.0); diffuseColor.rgb *= shut; float lit = 0.55 + 0.10 * sin(uTime * 0.9 + vWorld.x * 3.0);
    #ifdef RICH
      lit *= 0.10;
    #endif
    totalEmissiveRadiance += vGlow * vGlow * lit; }` });
/** Kristall, durch den Licht fällt: derselbe Stoff wie auf dem Feld, innen glimmt er vom Fuß her */
export const gemstone = () => seaMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.10, metalness: 0.05, envMapIntensity: 2.4 }), { caustics: '0.3', skin: `if (vWear.z > 0.5) { totalEmissiveRadiance *= 0.0; float lie = smoothstep(0.55, 0.92, nw.y) * smoothstep(0.36, 0.62, stain * 0.6 + blot * 0.4); metalnessFactor = 0.0; roughnessFactor = 0.92; dress(ROCK, 1.7, 0.10, 1.1, diffuseColor, nw, roughnessFactor, high); diffuseColor.rgb *= vec3(0.80, 0.76, 0.70) * (0.65 + 0.7 * blot); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.28, 0.23) * (0.7 + 0.5 * blot), 0.75 * lie); } else { ${QUARTZ} }`, fragment: `${CRYSTAL}\n totalEmissiveRadiance += vColor.rgb * (0.10 + 0.04 * sin(uTime * 0.9 + vWorld.x * 3.0));` });
