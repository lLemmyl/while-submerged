// Die Muscheln: zwei dicke, gerippte Schalen mit Zuwachsstreifen, innen Perlmutt und ein weicher, gekräuselter Mantel, in dem die Perle liegt.
// Maße: Die Schale ist 1 breit und knapp 1 tief. Der Nullpunkt liegt am Schloss, dort dreht sich der Deckel. Nach vorn (+z) geht sie auf.
import * as T from '../vendor/three.js';
import { mantle as flesh, perch, SKIN, valve as crusty } from './clam.js';
import { seaMaterial } from './shaders.js';

export const DEEP = 0.92, LOW = 0.155, PEARL = [0, 0.012, 0.49];   // Tiefe, wie weit sie unter das Schloss reicht, Platz der Perle
const FOLDS = 5, BOWL = 0.17, LID = 0.20, PI = Math.PI, clamp = T.MathUtils.clamp, smooth = T.MathUtils.smoothstep;
/** Punkt auf der Schale: u läuft am Rand entlang (−1 bis 1), t vom Schloss (0) zum Rand (1). side: −1 unten, 1 oben. thick: so viel weiter innen */
function point(u, t, side, thick, out) {
  const phi = u * 2.45, flat = 1 - u ** 6, wave = Math.cos(u * PI * FOLDS), r = t * (1 + 0.030 * wave * flat * t * t + 0.012 * Math.sin(u * 23 + 1) * t);   // der Rand ist nicht ganz gleichmäßig
  const dome = 1.55 * t ** 0.7 * (1 - t ** 3) * flat * (side < 0 ? BOWL : LID), fold = 0.046 * wave * flat * t ** 1.8;   // beide Hälften schwingen gleich, deshalb greifen sie ineinander
  return out.set(0.5 * Math.sin(phi) * r, side * (dome - thick) + fold, (0.46 + 0.46 * Math.cos(phi)) * r);
}
const a = new T.Vector3(), b = new T.Vector3();
/** Fläche aus Reihen. rows: [t, Dicke, Art]. Art: 0 außen, 1 Perlmutt, 2 Mantel */
function sheet(rows, n, at, flip) {
  const position = [], shell = [], along = [], index = [];
  rows.forEach(([t, thick, kind], j) => {
    for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1; at(u, t, thick, a); at(u, Math.max(0.01, t - 0.03), thick, b);
      position.push(a.x, a.y, a.z); shell.push(u, t, kind); b.subVectors(a, b).normalize(); along.push(b.x, b.y, b.z);
      if (j < rows.length - 1 && i < n) { const q = j * (n + 1) + i, p = q + n + 1; index.push(...(flip ? [q, q + 1, p, q + 1, p + 1, p] : [q, p, q + 1, q + 1, p, p + 1])); }
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('aShell', new T.Float32BufferAttribute(shell, 3)); g.setAttribute('aAlong', new T.Float32BufferAttribute(along, 3));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}
const VALVE = [[0.03, 0, 0], [0.16, 0, 0], [0.32, 0, 0], [0.48, 0, 0], [0.63, 0, 0], [0.77, 0, 0], [0.90, 0, 0], [1, 0, 0], [0.985, 0.017, 1], [0.86, 0.022, 1], [0.66, 0.024, 1], [0.40, 0.024, 1], [0.12, 0.012, 1]];
const valve = (side) => sheet(VALVE, 48, (u, t, thick, out) => point(u, t, side, thick, out), side < 0);
/** Der Mantel füllt die untere Hälfte: in der Mitte eine Mulde für die Perle, außen zwei Säume, der äußere kräuselt sich über den Rand */
function mantle() {
  return sheet([0.05, 0.26, 0.46, 0.60, 0.68, 0.74, 0.80, 0.87, 0.93, 0.965].map((t) => [t, 0.030, 2]), 88, (u, t, thick, out) => {
    const flat = 1 - u ** 8, over = smooth(t, 0.84, 0.95), curl = Math.sin(u * PI * 12 + 0.6) + 0.45 * Math.sin(u * PI * 21 + 2);
    point(u, t + 0.012 * over * curl * flat, -1, thick, out);
    const dip = Math.hypot(out.x / 0.15, (out.z - PEARL[2]) / 0.15);
    const body = 0.066 * smooth(t, 0.02, 0.30) * (1 - smooth(t, 0.52, 0.74)), inner = 0.026 * Math.exp(-(((t - 0.68) / 0.055) ** 2)) * (1 + 0.35 * Math.sin(u * PI * 15));
    out.y += (body - 0.040 * Math.exp(-dip * dip) + inner + smooth(t, 0.74, 0.90) * (0.046 + 0.017 * curl) + 0.004) * flat;
    return out;
  }, false);
}
/** Das Schlossband hält beide Hälften hinten zusammen */
function ligament() {
  const g = new T.CapsuleGeometry(0.026, 0.20, 4, 10).rotateZ(PI / 2).translate(0, 0.004, -0.004), n = g.attributes.position.count;
  g.deleteAttribute('uv');
  g.setAttribute('aShell', new T.Float32BufferAttribute(new Float32Array(n * 3).fill(3), 3)); g.setAttribute('aAlong', new T.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0]).flat(), 3));
  return g;
}
/** Auf „Tiefsee“ steht dort die Riesenmuschel aus clam.js */
const worn = (g) => g.setAttribute('aWear', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4));
/** fine: wie viel feiner, für die riesige aus landmarks.js */
export const fineBowl = (fine = 1) => T.mergeGeometries([crusty(point, FOLDS, -1, fine), flesh(point, PEARL, fine), worn(ligament()), perch(-LOW, fine)]), fineLid = (fine = 1) => crusty(point, FOLDS, 1, fine);
const known = (g, better) => { g.userData.better = better; return g; };
export const shellBowl = () => known(T.mergeGeometries([valve(-1), mantle(), ligament()]), () => fineBowl()), shellLid = () => known(valve(1), () => fineLid());

// Von klein nach groß: Schiefer, Meergrün, Sand, Koralle, Weinrot. Jede Größe hat ihre eigene Farbe, dazu kommt die echte Größe
const TONES = ['#4c7f9c', '#4f9a94', '#8fa870', '#cda257', '#d97f52', '#c4505a', '#9b3a63'].map((c) => new T.Color(c));
/** part: 0 kleinste, 1 größte */
export function shellTone(part, out) {
  const k = clamp(part, 0, 1) * (TONES.length - 1), i = Math.min(TONES.length - 2, Math.floor(k));
  return out.lerpColors(TONES[i], TONES[i + 1], k - i);
}

export const shellMaterial = () => seaMaterial(new T.MeshStandardMaterial({ roughness: 0.6, envMapIntensity: 0.6, side: T.DoubleSide }), { caustics: '0.7', relief: true, skin: SKIN,
  vertexHead: 'attribute vec3 aShell, aAlong; varying vec3 vShell, vAlong;',
  vertex: /* glsl */`vShell = aShell; vAlong = aAlong;
    #ifdef USE_INSTANCING
      vAlong = mat3(instanceMatrix) * aAlong;
      if (aShell.z > 1.5 && aShell.z < 2.5) transformed.y += 0.007 * smoothstep(0.55, 0.9, aShell.y) * sin(uTime * 0.9 + aShell.x * 13.0 + instanceMatrix[3].x * 5.0 + instanceMatrix[3].z * 3.0);   // der Mantel wogt ganz leicht
    #endif`,
  fragmentHead: 'varying vec3 vShell, vAlong;',
  fragment: /* glsl */`
  #ifndef RICH
  {
    float u = vShell.x, t = vShell.y, kind = vShell.z; vec3 tint = diffuseColor.rgb, eye = normalize(vViewPosition);
    float facing = clamp(abs(dot(normalize(normal), eye)), 0.0, 1.0);
    vec4 grit = texture2D(tRock, vec2(u * 1.3, t * 0.55) + tint.rg), fine = texture2D(tRock, vec2(u * 4.1, t * 1.9));
    if (kind < 0.5) {   // außen: Zuwachsstreifen, Farbstrahlen, vorn am Schloss abgerieben, dazwischen etwas Algen
      float ring = pow(t, 1.35) * 9.0 + 0.16 * sin(u * 9.0) + 0.10 * sin(u * 23.0 + t * 7.0) + 0.05 * sin(u * 61.0), part = fract(ring), wide = fwidth(ring), clear_ = smoothstep(0.55, 0.12, wide);
      float shade = mix(0.42, 1.0, smoothstep(0.0, 0.55, part)) * mix(1.0, 0.45, smoothstep(0.93, 0.99, part));   // jede Lage liegt wie ein Dachziegel über der nächsten
      float ray = smoothstep(-0.35, 0.75, cos(u * 15.708) + 0.7 * (grit.a - 0.5)), thin = smoothstep(0.2, 0.9, sin(u * 58.0 + 2.0 * grit.b)), old = smoothstep(0.30, 0.10, t + 0.22 * (fine.b - 0.5));
      vec3 c = mix(vec3(0.075, 0.058, 0.044), vec3(0.24, 0.195, 0.145), 0.15 + 0.85 * grit.b);
      c = mix(c, tint * (0.34 + 0.34 * grit.a), 0.42 + 0.42 * ray); c = mix(c, tint * 0.75 + 0.03, 0.30 * thin * ray); c *= mix(0.75, shade, clear_);
      c = mix(c, vec3(0.34, 0.32, 0.29), 0.70 * old); c = mix(c, vec3(0.045, 0.085, 0.035), 0.60 * smoothstep(0.50, 0.70, grit.b) * smoothstep(0.80, 0.35, t));
      diffuseColor.rgb = c; roughnessFactor = 0.78;
      nw = normalize(nw + normalize(vAlong) * (0.60 * smoothstep(0.90, 1.0, part) - 0.25 * (1.0 - part)) * clear_ + vec3(fine.x - 0.5, 0.0, fine.y - 0.5) * 0.5);
    } else if (kind < 1.5) {   // innen: Perlmutt, das je nach Blick die Farbe wechselt, am Rand der Ton der Schale
      vec3 sheen = 0.5 + 0.5 * cos(6.28318 * (vec3(0.02, 0.36, 0.70) + facing * 1.05 + t * 0.70 + 0.12 * sin(u * 7.0) + grit.b * 0.20));
      vec3 c = mix(vec3(0.50, 0.48, 0.45), vec3(0.62, 0.57, 0.58) * (0.50 + 0.80 * sheen), 0.80);
      c = mix(c, tint * 0.55, 0.10 + 0.90 * smoothstep(0.80, 0.95, t + 0.06 * (grit.b - 0.5)));
      c *= 0.72 + 0.28 * smoothstep(0.09, 0.16, distance(vec2(u * 0.42, t), vec2(0.0, 0.44))) + 0.05 * sin(t * 70.0);   // der Abdruck des Schließmuskels und feine Wachstumslinien
      diffuseColor.rgb = c; roughnessFactor = 0.22;
      totalEmissiveRadiance += c * (0.10 + 0.20 * (0.5 - 0.5 * nw.y)) + max(sheen - 0.4, 0.0) * 0.05 * pow(1.0 - facing, 1.5) * smoothstep(0.95, 0.75, t);   // unten hell, das wirft Licht in den Deckel
    } else if (kind < 2.5) {   // der Mantel: weich, feucht glänzend, die Säume gemustert, ganz außen ein heller Rand
      float hem = smoothstep(0.58, 0.76, t), field = texture2D(tRock, vec2(u * 2.3, t * 1.1) + tint.gb).b;
      float spots = smoothstep(0.50, 0.62, field + 0.16 * sin(u * 46.0) * sin(t * 60.0)), veins = smoothstep(0.55, 1.0, sin(u * 75.0 + 5.0 * field)) * smoothstep(0.98, 0.70, t);
      vec3 body = mix(vec3(0.30, 0.125, 0.085), tint * 0.52, 0.62) * (0.88 + 0.24 * grit.b) * (0.86 + 0.14 * sin(u * 40.0) * smoothstep(0.1, 0.4, t)), cloth = mix(tint * 0.85, tint * tint * 0.35, 0.65 * spots);
      vec3 c = mix(body, cloth, hem); c = mix(c, tint * 0.5 + vec3(0.34, 0.33, 0.28), 0.35 * veins * hem); c = mix(c, tint * 0.35 + vec3(0.45, 0.43, 0.36), 0.85 * smoothstep(0.935, 0.962, t));
      diffuseColor.rgb = c * 0.80; roughnessFactor = 0.26;
      nw = normalize(nw + vec3(grit.x - 0.5, 0.0, grit.y - 0.5) * 0.10);
      totalEmissiveRadiance += c * (0.05 + 0.22 * pow(1.0 - facing, 2.0) * hem);   // Licht scheint durch den dünnen Rand
    } else { diffuseColor.rgb = vec3(0.085, 0.050, 0.032) * (0.7 + 0.6 * grit.b); roughnessFactor = 0.55; }
  }
  #endif` });

export const pearlMaterial = () => seaMaterial(new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.24, metalness: 0.0, envMapIntensity: 1.5 }), { caustics: '0.45', skin: '', fragment: /* glsl */`{
    float facing = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0); vec3 sheen = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + facing * 0.85 + 0.12));
    diffuseColor.rgb = mix(vec3(0.70, 0.66, 0.62), vec3(0.62, 0.56, 0.60) + 0.22 * sheen, 0.75) * (0.80 + 0.20 * facing);
    #ifdef RICH   // eine echte Perle ist cremeweiß, der Schimmer liegt nur wie ein Hauch darüber
      float cloud_ = texture2D(tRock, vWorld.xy * 2.3 + vWorld.z * 1.7).a, speck_ = texture2D(tRock, vWorld.zy * 11.0 + vWorld.x * 7.0).a; vec3 out_ = normalize(vWorldNormal); diffuseColor.rgb = vec3(0.80, 0.69, 0.56) * (0.92 + 0.10 * sheen) * (0.40 + 0.60 * facing) * (0.80 + 0.26 * cloud_ + 0.16 * speck_) * (0.62 + 0.38 * smoothstep(-0.9, 0.5, out_.y)); roughnessFactor = 0.20 + 0.16 * speck_; nw = normalize(nw + (vec3(cloud_, speck_, cloud_) - 0.5) * 0.10); totalEmissiveRadiance += vec3(0.090, 0.066, 0.042) * pow(facing, 2.0) * (0.6 + 0.4 * out_.y);
      { vec3 look_ = normalize(cameraPosition - vWorld), up_ = reflect(-look_, normalize(mix(out_, nw, 0.4))); float rim_ = pow(1.0 - facing, 3.0), lit_ = mix(0.16, 1.0, smoothstep(-0.75, 0.80, dot(out_, normalize(vec3(-0.30, 1.0, 0.25))))); diffuseColor.rgb *= 0.55 + 0.45 * lit_;   // unten liegt sie im Schatten der Schale und spiegelt sie   // Lüster: Das Meer spiegelt sich weich in vielen dünnen Schichten, oben liegt der helle Punkt der Wasseroberfläche
        vec3 sea_ = waterColor(up_); sea_ = mix(vec3(dot(sea_, vec3(0.33))), sea_, 0.30) * vec3(1.32, 1.0, 0.84); sea_ = mix(vec3(0.15, 0.115, 0.095), sea_, smoothstep(-0.35, 0.25, up_.y + 0.12 * (cloud_ - 0.5))); totalEmissiveRadiance *= lit_; totalEmissiveRadiance += (sea_ * (0.16 + 0.60 * rim_) * (0.35 + 0.65 * lit_) + mix(vec3(0.5), sheen, 0.45) * vec3(0.17, 0.115, 0.125) * lit_ * smoothstep(0.95, 0.35, facing) + vec3(0.95, 0.92, 0.86) * (0.30 * smoothstep(0.70, 0.98, dot(up_, normalize(vec3(-0.35, 1.0, 0.30)))) + 1.15 * smoothstep(0.965, 0.998, dot(up_, normalize(vec3(-0.35, 1.0, 0.30)))))) * uDim; }
    #else
    totalEmissiveRadiance += (0.25 + 0.75 * sheen) * vec3(0.10, 0.085, 0.09) * (0.35 + pow(1.0 - facing, 2.0));
    #endif
    }` });   // tiefer Glanz: das Licht kommt aus mehreren Schichten

/** Eine halb offene Muschel mit eingebrannten Farben, für den Hof der Meridian und die Zeichnungen im Logbuch. part: 0 klein, 1 groß */
export function shellModel(part = 0.6, gape = 0.55) {
  const tint = shellTone(part, new T.Color()), tone = new T.Color(), lid = shellLid().rotateX(-gape);
  return T.mergeGeometries([shellBowl(), lid].map((g) => {
    const { aShell, position } = g.attributes, colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const u = aShell.getX(i), t = aShell.getY(i), kind = aShell.getZ(i), ring = 0.72 + 0.28 * Math.sin(t ** 1.35 * 62);
      if (kind === 0) tone.set('#8a7a64').lerp(tint, 0.45 + 0.2 * Math.cos(u * PI * FOLDS)).multiplyScalar(ring); else if (kind === 1) tone.set('#d8d2cc').lerp(tint, smooth(t, 0.82, 1)); else if (kind === 2) tone.set('#cf9a88').lerp(tint, 0.35 + 0.5 * smooth(t, 0.6, 0.9)); else tone.set('#4a372b');
      tone.toArray(colors, i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3)); g.deleteAttribute('aShell'); g.deleteAttribute('aAlong');
    return g.toNonIndexed();
  })).translate(0, LOW, -DEEP / 2);
}
