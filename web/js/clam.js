// Stufe „Tiefsee“: die Muscheln wie echte Riesenmuscheln. Dicke, krustige Schalen, deren Zuwachsringe als Schuppen abstehen, und ein fleischiger
// Mantel, der sich über den Rand wölbt. Grundform und Maße kommen aus shell.js, damit Deckel, Perle und Größe gleich bleiben.
import * as T from '../vendor/three.js';
import { fbm } from './nature.js';

const PI = Math.PI, smooth = T.MathUtils.smoothstep, RINGS = 8;
export const SKIN = /* glsl */`{ float u = vShell.x, t = vShell.y, kind = vShell.z, facing = clamp(abs(dot(nw, normalize(cameraPosition - vWorld))), 0.0, 1.0); vec3 tint = diffuseColor.rgb;
    vec4 big_ = texture2D(tRock, stuck.xz * 1.3 + stuck.y * 0.9 + tint.rg), small_ = texture2D(tRock, stuck.zy * 5.7 + stuck.x * 3.1); totalEmissiveRadiance = vec3(0.0); float low_ = dot(tint, vec3(0.3, 0.55, 0.15));
    if (kind < 0.5) {   // außen: Kalk, vom Rand zum Schloss immer älter, mit Kalkalgen und braunem Aufwuchs
      float ring = fract(pow(t, 1.35) * ${RINGS.toFixed(1)}), fresh = smoothstep(0.72, 1.0, t);
      vec3 c = mix(vec3(0.36, 0.32, 0.25), vec3(0.60, 0.55, 0.46), big_.b); c = mix(c, mix(vec3(low_), tint, 0.75) * 0.95 + 0.05, 0.22 + 0.34 * fresh * (0.5 + big_.a));
      c = mix(c, vec3(0.33, 0.13, 0.17), 0.75 * smoothstep(0.52, 0.62, big_.b * 0.55 + small_.b * 0.45)); c = mix(c, vec3(0.085, 0.090, 0.040), 0.80 * smoothstep(0.50, 0.62, big_.a * 0.6 + small_.a * 0.4) * (1.0 - 0.7 * fresh));
      diffuseColor.rgb = c * vec3(0.74, 0.76, 0.70) * mix(0.55, 1.05, smoothstep(0.0, 0.45, ring)); roughnessFactor = 0.92; dress(CRUST, 1.9, 0.18, 1.15, diffuseColor, nw, roughnessFactor, high); roughnessFactor = max(roughnessFactor, 0.80);
    } else if (kind < 1.5) {   // innen: Porzellan mit zartem Schimmer, am Rand der Ton der Schale
      vec3 sheen = 0.5 + 0.5 * cos(6.28318 * (vec3(0.02, 0.36, 0.70) + facing * 0.7 + big_.b * 0.9 + 0.35 * small_.b));
      vec3 c = mix(vec3(0.56, 0.52, 0.44), vec3(0.68, 0.65, 0.60), 0.4 + 0.6 * small_.b) * (0.90 + 0.16 * sheen); c = mix(c, vec3(0.45, 0.36, 0.22), 0.45 * smoothstep(0.42, 0.10, t)); c = mix(c, tint * 0.55 + 0.05, 0.75 * smoothstep(0.84, 0.97, t + 0.05 * (big_.b - 0.5)));
      diffuseColor.rgb = c * (0.90 + 0.10 * texture2D(tRock, vec2(u * 2.3, t * 9.0 + 0.5 * big_.a)).a + 0.10 * texture2D(tRock, vec2(u * 21.0, t * 0.7)).a) * (1.0 - 0.45 * vWear.x); roughnessFactor = 0.34 + 0.22 * small_.a;
      vec3 look_ = normalize(cameraPosition - vWorld), up_ = reflect(-look_, nw); totalEmissiveRadiance = diffuseColor.rgb * vec3(0.13, 0.115, 0.09) * (0.6 - 0.4 * nw.y) + waterColor(up_) * (0.06 + 0.60 * pow(1.0 - facing, 4.0)) * uDim; nw = normalize(nw + vTurned * (vec3(small_.x, 0.5, small_.y) - 0.5) * 0.16);
    } else if (kind < 2.5) {   // Mantel: samtiges Gewebe voller Algen, darin schillernde Flecken. Die Mitte ist blasses, feuchtes Fleisch
      float hem = smoothstep(0.50, 0.60, t + 0.05 * (big_.b - 0.5)), field = texture2D(tRock, vec2(u * 3.1, t * 1.5) + tint.gb).a, vein = texture2D(tRock, vec2(u * 9.0, t * 1.1)).a;
      vec3 brown = vec3(0.115, 0.075, 0.040) * (0.7 + 0.7 * small_.b), vivid = mix(vec3(low_), tint, 0.92); vivid = max(vivid, 0.0) * 0.50;
      float web_ = texture2D(tRock, vec2(u * 7.3 + 0.3 * field, t * 3.7) + tint.br).a, bands = smoothstep(-0.16, 0.16, (field - 0.52) * 0.7 + (web_ - 0.52) * 0.9 + 0.10 * sin(u * 118.0 + 9.0 * field + 6.0 * web_ + t * 24.0) + (small_.a - 0.5) * 0.35); float frill = smoothstep(0.62, 1.00, t + 0.10 * (field - 0.5)), net_ = texture2D(tRock, vec2(u * 19.0 + 0.6 * web_, t * 8.5)).a, line_ = smoothstep(0.075, 0.015, abs(net_ - 0.48)) * (0.35 + 0.65 * frill);
      // Riesenmuschel: zur Mitte braun und samtig, zum Saum immer bunter, darin ein Netz schillernder Linien
      vec3 cloth = mix(brown * vec3(1.0, 1.05, 0.95), mix(brown * 1.5, vivid * (0.55 + 0.7 * small_.a), 0.35 + 0.65 * frill), smoothstep(0.15, 0.85, bands * 0.55 + 0.45 * web_)); cloth = mix(cloth, vivid * 1.35 + vec3(0.05, 0.07, 0.065), 0.62 * line_); cloth *= 0.72 + 0.50 * vein;
      vec2 grid = vec2(u * 88.0 + 3.0 * field, t * 34.0 + 2.0 * vein), cell = floor(grid), dice = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453); float dot_ = smoothstep(0.16 + 0.22 * dice.y, 0.06 + 0.10 * dice.y, distance(fract(grid), 0.3 + 0.4 * dice)) * step(0.50, dice.x) * smoothstep(0.9, 0.3, fwidth(grid.x) + fwidth(grid.y));
      cloth = mix(cloth, mix(vec3(0.10, 0.42, 0.44), vivid * 1.7 + 0.06, dice.y), 0.60 * dot_); cloth = mix(cloth, vivid * 0.6 + vec3(0.10, 0.09, 0.07), 0.6 * smoothstep(1.02, 1.08, t));
      vec3 flesh = mix(vec3(0.33, 0.25, 0.18), vec3(0.46, 0.38, 0.29), small_.b) * mix(vec3(1.0), tint / max(0.08, low_), 0.22) * (0.80 + 0.35 * vein);
      diffuseColor.rgb = mix(flesh, cloth, hem) * (1.0 - 0.5 * vWear.x); roughnessFactor = mix(0.30, 0.46, hem) + 0.15 * (small_.a - 0.5); nw = normalize(nw + vTurned * (vec3(small_.x, small_.a, small_.y) - 0.5) * 0.55 + vTurned * vec3((vein - 0.5) * 0.7, 0.0, (net_ - 0.5) * 0.3) * (0.4 + 0.6 * hem));
      totalEmissiveRadiance = diffuseColor.rgb * 0.07 + waterColor(reflect(-normalize(cameraPosition - vWorld), nw)) * (0.03 + 0.35 * pow(1.0 - facing, 4.0)) * uDim + vivid * 0.14 * pow(1.0 - facing, 3.0) * hem;
    } else { diffuseColor.rgb = vec3(0.075, 0.045, 0.028) * (0.7 + 0.6 * big_.b); roughnessFactor = 0.60; } }`;

/** Fläche aus Reihen: row.at(u, out) setzt den Punkt, row.t und row.kind sind für den Shader, row.dim die Verdeckung */
function sheet(rows, n, flip) {
  const w = n + 1, count = rows.length * w, position = new Float32Array(count * 3), shell = new Float32Array(count * 3), along = new Float32Array(count * 3), wear = new Float32Array(count * 4), index = [], p = new T.Vector3();
  rows.forEach((row, j) => { for (let i = 0; i <= n; i++) {
    const k = j * w + i, u = i / n * 2 - 1; row.at(u, p); position.set([p.x, p.y, p.z], k * 3); shell.set([u, row.t, row.kind], k * 3); along.set([0, 0, 1], k * 3); wear.set([row.dim ?? 0, 0, 0, 1], k * 4);
    if (j < rows.length - 1 && i < n) { const q = k, r = k + w; index.push(...(flip ? [q, q + 1, r, q + 1, r + 1, r] : [q, r, q + 1, q + 1, r, r + 1])); }
  } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(position, 3)); g.setAttribute('aShell', new T.BufferAttribute(shell, 3)); g.setAttribute('aAlong', new T.BufferAttribute(along, 3)); g.setAttribute('aWear', new T.BufferAttribute(wear, 4));
  g.setIndex(index); g.computeVertexNormals(); return g;
}

/** point: Punkt auf der Grundform, siehe shell.js. FOLDS: Zahl der Wellen am Rand */
export function valve(point, FOLDS, side, fine = 1) {
  const rows = [], seed = side * 3.7, rib = (u) => Math.max(0, Math.cos(u * PI * FOLDS) * -side) * (1 - u ** 6), rag = (u) => 0.045 * fbm(u * 4 + seed, 1.7, seed) + 0.018 * fbm(u * 19, 3.1, seed);
  for (let k = 0; k < RINGS; k++) for (const part of fine > 1 ? [0, 0.09, 0.18, 0.28, 0.38, 0.48, 0.58, 0.67, 0.75, 0.82, 0.88, 0.93, 0.97, 0.99] : [0, 0.22, 0.48, 0.72, 0.90, 0.985]) {
    const t = Math.max(0.03, ((k + part) / RINGS) ** (1 / 1.35)), wild = (u) => fbm(u * 11 + k * 5.3, k * 2.1 + seed, 0.5, 3);
    rows.push({ t, kind: 0, dim: 0.55 * (1 - smooth(part, 0, 0.45)) * (k ? 1 : 0), at: (u, out) => {
      const flat = 1 - u ** 6, crest = rib(u), lift = part ** 2.4 * t * (0.010 + 0.060 * crest ** 1.6 * (0.75 + 0.8 * wild(u))) * flat, rough = 0.011 * fbm(u * 16, t * 13, seed + 2, 3) * smooth(t, 0.05, 0.3);
      return point(u, t + (rag(u) * t ** 3 + 0.016 * wild(u) * t) * flat + lift * 0.85, side, -lift * 0.75 - rough - 0.004, out);
    } });
  }
  const end = (t, grow, sink, kind, dim = 0) => rows.push({ t, kind, dim, at: (u, out) => { const flat = 1 - u ** 6; return point(u, t + rag(u) * t ** 3 * flat + (grow + (grow > 0 ? 0.030 * rib(u) ** 1.6 : 0)) * flat, side, sink, out); } });
  end(1, 0.012, 0.006, 0); end(1, 0.010, 0.022, 0); end(1, 0.001, 0.036, 1); end(1, -0.014, 0.044, 1);
  for (const t of [0.95, 0.90, 0.83, 0.74, 0.63, 0.50, 0.36, 0.22, 0.08]) end(t, 0, 0.046 * smooth(t, 0, 0.3) + 0.010, 1, 0.35 * (1 - t));
  return sheet(rows, 150 * fine, side < 0);
}

export function mantle(point, PEARL, fine = 1) {
  const rows = [], curl = (u) => { const w = u + 0.05 * fbm(u * 3, 8.1, 2.5, 2); return 0.85 * Math.cos(w * PI * 5) + 0.45 * Math.sin(w * PI * 11 + 2) + 0.26 * Math.sin(w * PI * 23 + 4) + 0.14 * Math.sin(w * PI * 41 + 1); };
  const body = (u, t, out) => {
    const flat = 1 - u ** 8; point(u, t, -1, 0.063, out); const dip = Math.hypot(out.x / 0.13, (out.z - PEARL[2]) / 0.13), lump = 0.012 * fbm(u * 5, t * 6, 1.3, 3) + 0.004 * fbm(u * 30, t * 22, 4.1, 2);
    out.y += (0.050 * smooth(t, 0.02, 0.25) * (1 - smooth(t, 0.48, 0.66)) - 0.040 * Math.exp(-dip * dip) + 0.036 * Math.exp(-(((t - 0.63) / 0.045) ** 2)) * (1 + 0.30 * curl(u * 1.3)) + 0.030 * smooth(t, 0.66, 0.80) + lump) * flat; return out;
  };
  for (const t of [0.05, 0.12, 0.20, 0.28, 0.35, 0.41, 0.47, 0.52, 0.56, 0.59, 0.61, 0.63, 0.65, 0.67, 0.70, 0.73, 0.76, 0.79]) rows.push({ t, kind: 2, dim: t > 0.65 && t < 0.72 ? 0.5 : 0.1, at: (u, out) => body(u, t, out) });
  const low = new T.Vector3();
  for (let i = 0; i <= 13; i++) {   // der Wulst liegt in der Schale, sein Saum kräuselt sich knapp unter ihrem Rand
    const a = PI * (0.93 - i / 13 * 1.12);
    rows.push({ t: 0.80 + i / 13 * 0.30, kind: 2, dim: i > 10 ? 0.5 : 0, at: (u, out) => {
      const flat = 1 - u ** 8, c = curl(u) * flat, big = 1 + 0.13 * c, q = 0.865 + 0.016 * c + 0.078 * Math.cos(a) * big; body(u, Math.min(0.79, q), low); point(u, Math.min(q, 0.975), -1, 0.050, out);
      out.y += (0.016 + 0.034 * Math.sin(a) * big + 0.007 * c + 0.007 * fbm(u * 21, i * 0.6, 2.2, 2)) * flat; if (i < 3) out.lerp(low, (3 - i) / 3 * 0.5); return out;
    } });
  }
  return sheet(rows, 260 * fine, false);
}
