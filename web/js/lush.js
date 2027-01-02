// Was es nur auf der Stufe „Tiefsee“ gibt: Schutt, abgebrochene Korallen, Muscheln und dichter Bewuchs auf den Felsen.
import * as T from '../vendor/three.js';
import { random } from './models.js';

const place = new T.Object3D(), up = new T.Vector3(0, 1, 0), tint = new T.Color(), spin = new T.Quaternion();

/** Punkte auf der Oberfläche einer Form, die nach oben oder zur Seite zeigen: [Ort, Richtung] */
function spots(geometry, count, rnd, least = 0.15) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, out = [];
  for (let tries = 0; out.length < count && tries < count * 40; tries++) { const i = Math.floor(rnd() * p.count); if (n.getY(i) > least) out.push([new T.Vector3().fromBufferAttribute(p, i), new T.Vector3().fromBufferAttribute(n, i)]); }
  return out;
}

/**
 * height: Höhe des Grunds, free(x, z): darf hier etwas liegen?, rocks: die großen Felsen, materials: { stone, coral }
 * Gibt fertige InstancedMesh zurück. userData.forms und .reach sagen Crowd, was aus welcher Entfernung zu sehen ist.
 */
export function lush(forms, { height, free, used, rocks, stone, coral, rubble = coral, clear }) {
  const rnd = random(77), list = [];
  const make = (names, count, material, reach, put, more = {}) => {
    const mesh = new T.InstancedMesh(forms[names[0]], material, count); let n = 0;
    for (let i = 0; i < count; i++) if (put(i) !== false) { place.updateMatrix(); mesh.setMatrixAt(n, place.matrix); mesh.setColorAt(n, tint); n++; }
    mesh.count = n; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData = { forms: names, reach, lush: true, since: new Float32Array(n), ...more }; list.push(mesh); return mesh;
  };
  // Liegt in Nestern auf dem Sand, dichter um die Felsen
  let cx = 0, cz = 0;
  const lie = (i, clump, spread, near, far) => {
    for (let tries = 0; tries < 20; tries++) {
      if (i % clump === 0 || tries > 8) { const a = rnd() * 6.283, r = near + (far - near) * rnd() ** 1.25; cx = Math.cos(a) * r; cz = Math.sin(a) * r; }
      const a = rnd() * 6.283, r = spread * rnd() ** 0.8, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (Math.hypot(x, z) < near - 0.6 || !free(x, z)) continue;
      place.position.set(x, height(x, z), z); return true;
    }
    return false;
  };
  // Lässt ein Teil mit seiner jetzigen Drehung in den Sand sinken, bis ein Fünftel davon bedeckt ist. So liegt alles auf und nichts schwebt an einem Ende
  const spot = new T.Vector3(), rest = (name, deep = 0.2) => {
    const p = forms[name].attributes.position, step = Math.max(1, Math.floor(p.count / 160)), over = []; place.updateMatrix();
    for (let i = 0; i < p.count; i += step) { spot.fromBufferAttribute(p, i).applyMatrix4(place.matrix); over.push(spot.y - height(spot.x, spot.z)); }
    over.sort((a, b) => a - b); place.position.y -= over[Math.floor(over.length * deep)];
  };
  make(['pebble'], 5200, stone, [13], (i) => {
    if (!lie(i, 40, 1.7, clear - 1.0, 17)) return false;
    const { x: px, z: pz } = place.position, s = (0.006 + 0.030 * rnd() ** 3.2) * (used(px, pz) ? 0.35 : 1);   // zwischen den Geräten liegt nur feiner Kies, sonst steckt er in den Sockeln
    place.scale.set(s * (1 + rnd() * 0.6), s * (0.55 + rnd() * 0.4), s); place.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); place.position.y += s * 0.15; tint.setHSL(0.07 + rnd() * 0.07, 0.10 + rnd() * 0.2, 0.22 + rnd() * 0.42);
  });
  for (let kind = 1; kind <= 3; kind++) make([`twig${kind}`], 300, rubble, [12], (i) => {
    if (!lie(i, 24, 1.3, clear - 0.8, 15)) return false;
    const s = 0.05 + 0.13 * rnd() ** 2; place.scale.setScalar(s); place.rotation.set((rnd() - 0.5) * 0.35, rnd() * 6.283, (rnd() - 0.5) * 0.25); rest(`twig${kind}`); tint.setHSL(0.08 + rnd() * 0.05, 0.14 + rnd() * 0.22, 0.20 + rnd() ** 2 * 0.42);
  }, { cast: true });
  make(['shell-s'], 44, coral, [15], (i) => {
    if (!lie(i, 2, 1.8, clear - 0.4, 13)) return false;
    const s = 0.05 + 0.05 * rnd(); place.scale.setScalar(s); place.rotation.set((rnd() - 0.5) * 0.9, rnd() * 6.283, (rnd() - 0.5) * 0.9); rest('shell-s', 0.36); tint.setScalar(0.95);
  }, { cast: true });
  // Auf jedem Felsen wächst etwas: Ein echtes Riff hat keine kahlen Steine
  const kinds = [['branch1', 0.22, ['#c98a5a', '#b8704a', '#8f9a58']], ['branch2', 0.20, ['#9a6fb8', '#b8607a', '#c9a05a']], ['fan', 0.26, ['#a8304e', '#c9702f', '#7a3f98']], ['star', 0.26, ['#8f8a4c', '#7f9a5a', '#a07848']], ['brain', 0.24, ['#8a8048', '#98744c', '#5f8a6a']], ['table', 0.26, ['#7a7a58', '#96744c', '#5a7a80']], ['sponge', 0.24, ['#c98f2e', '#a8486c', '#5f6fa8']]];
  const holds = []; const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), at = new T.Vector3();
  for (const { matrices, count, form } of rocks) for (let i = 0; i < count; i++) {
    m.fromArray(matrices, i * 16); m.decompose(at, q, s); const size = (s.x + s.y + s.z) / 3; if (Math.hypot(at.x, at.z) > 24 || size < 0.3) continue;
    for (const [p, n] of spots(forms[form], Math.min(22, Math.round(5 + size * 7)), rnd)) holds.push([p.applyMatrix4(m), n.divide(s).applyQuaternion(q).normalize()]);
  }
  for (const [k, [form, size, colors]] of kinds.entries()) {
    const mine = holds.filter((_, i) => i % kinds.length === k);
    make([form, `${form}-s`], mine.length, coral, [4.5, 17], (i) => {
      const [p, n] = mine[i], big = size * (0.45 + rnd() ** 1.7 * 1.1); place.position.copy(p).addScaledVector(n, -0.02); n.lerp(up, form === 'table' || form === 'fan' ? 0.7 : 0.25).normalize();
      place.quaternion.setFromUnitVectors(up, n).multiply(spin.setFromAxisAngle(up, rnd() * 6.283)); place.scale.setScalar(big); tint.set(colors[Math.floor(rnd() * 3)]).multiplyScalar(0.8 + rnd() * 0.4);
    }, { cast: true, alive: true });
  }
  return list;
}
