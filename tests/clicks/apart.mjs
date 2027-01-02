// Klicktest: Nichts steckt ineinander. Zerlegt alles auf dem Meeresgrund in kleine Würfel und vergleicht es in jedem Abschnitt und bei jeder Feldgröße.
// node tests/clicks/apart.mjs de|en [GRÖSSE]. ALL=1 zeigt auch die erlaubten Paare, PLAN=datei.json schreibt den Lageplan von oben (alle Plätze je Abschnitt und Feldgröße)
import fs from 'node:fs';
import { open, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, close } = await open({ name: `apart_${lang}_${size}`, lang, mission: 'mussel_bed', speed: '4', size, minutes: 8 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));

await ev(`import('/js/scene.js').then(({ Scene }) => { const { draw } = Scene.prototype; Scene.prototype.draw = function (...a) { window.S = this; return draw.apply(this, a); }; })`);
T('Szene gefunden', await until(() => ev(`Boolean(window.S?.state)`), 30000));

// --- Schüssel und Suchscheinwerfer drehen sich frei, und ihr Licht trifft nie den eigenen Rumpf
const turned = await ev(`(async () => {
  const T = await import('/vendor/three.js'), { BERTHS, CHAPTERS, BOARD } = await import('/js/meridian.js'), { sweep, dishMount, lampMounts, DISH } = await import('/js/fixtures.js');
  const S = window.S, env = S.environment, boat = env.meridian, STEP = 0.03, first = CHAPTERS.indexOf('blueprint'), touch = {}, shaded = {}, v = [0, 1, 2].map(() => new T.Vector3());
  const each = (g, matrix, call) => { const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count; for (let i = 0; i < n; i += 3) { v.forEach((q, k) => { q.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k); if (matrix) q.applyMatrix4(matrix); });
    const [a, b, c] = v, steps = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (STEP * 0.8))); for (let s = 0; s <= steps; s++) for (let t = 0; t <= steps - s; t++) { const u = s / steps, w = t / steps, r = 1 - u - w; call(a.x * r + b.x * u + c.x * w, a.y * r + b.y * u + c.y * w, a.z * r + b.z * u + c.z * w); } } };
  const key = (x, y, z) => (Math.round(x / STEP) + 512) * 1048576 + (Math.round(y / STEP) + 512) * 1024 + Math.round(z / STEP) + 512;
  const stages = [...new Set([...BERTHS.map((b) => CHAPTERS.indexOf(b.from)).filter((c) => c >= first), first, CHAPTERS.length - 1])];
  let turns = 0;
  for (const c of stages) {
    boat.chapter = null; boat.set(c); boat.show(); env.group.updateMatrixWorld(true);
    // eigene Sockel zählen nicht
    const own = new Set(); for (const g of [dishMount(), lampMounts()].flat()) each(g, null, (x, y, z) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) own.add(key(x + i * STEP, y + j * STEP, z + k * STEP)); });
    const solid = new Set(), rest = boat.boat.children.filter((m) => m.visible && m.geometry?.attributes.position && !m.isInstancedMesh && m !== boat.dish && !boat.heads.includes(m) && !m.material.transparent);
    for (const m of rest) { m.updateMatrix(); each(m.geometry, m.matrix, (x, y, z) => { const k = key(x, y, z); if (!own.has(k)) solid.add(k); }); }
    const test = (name, mesh, turn) => { mesh.updateMatrix(); each(mesh.geometry, mesh.matrix, (x, y, z) => { if (solid.has(key(x, y, z))) { const o = touch[name] ??= { n: 0, chapter: c, turn, at: [x, y, z].map((q) => +q.toFixed(2)) }; o.n++; } }); turns++; };
    for (let i = 0; i < 36; i++) { boat.dish.rotation.y = i / 36 * Math.PI * 2; test('Schüssel', boat.dish, i * 10); }
    const ray = new T.Raycaster(), from = new T.Vector3(), way = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(); rest.forEach((m) => m.updateMatrixWorld(true));
    for (let i = 0; i < 40; i++) { sweep(boat.heads, true, i * 7.3, env.group, boat.station, BOARD, false, false); boat.heads.forEach((head, k) => { if (i % 4 === 0) test('Scheinwerfer ' + k, head, i);
      head.updateMatrixWorld(true); const e = head.matrixWorld.elements; from.setFromMatrixPosition(head.matrixWorld); way.set(e[8], e[9], e[10]).normalize(); side.set(e[0], e[1], e[2]).normalize(); up.set(e[4], e[5], e[6]).normalize();
      for (let r = 0; r < 17; r++) { const a = r * Math.PI / 4, w = r === 16 ? 0 : r < 8 ? 0.155 : 0.095, d = way.clone().addScaledVector(side, Math.cos(a) * w).addScaledVector(up, Math.sin(a) * w).normalize(); ray.set(from.clone().addScaledVector(d, 0.25 * env.group.scale.x), d); const hit = ray.intersectObjects(rest, false)[0]; if (hit) { const o = shaded['Scheinwerfer ' + k] ??= { n: 0, chapter: c, time: i * 7.3, at: hit.point.toArray().map((q) => +q.toFixed(2)) }; o.n++; } } }); }
  }
  return { turns, stages, touch, shaded };
})()`);
T(`Schüssel und Scheinwerfer berühren beim Drehen nichts (${turned.turns} Stellungen)`, turned.turns > 80 && !Object.keys(turned.touch).length, turned);
T('Das Licht der Scheinwerfer trifft nie den eigenen Rumpf', !Object.keys(turned.shaded).length, turned.shaded);
if (process.env.ONLY === 'turn') { close(); process.exit(0); }

const found = await ev(`(async () => {
  const T = await import('/vendor/three.js'), { BERTHS, THINGS, CHAPTERS } = await import('/js/meridian.js'), { LANDMARKS } = await import('/js/landmarks.js'), { shifts } = await import('/js/traces.js');
  const S = window.S, env = S.environment, boat = env.meridian, STEP = 0.05, LAST = CHAPTERS.length - 1, sizes = [3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20];
  const scaleOf = (n) => Math.max(0.6, (n + 1.2) / 7.9), v = [0, 1, 2].map(() => new T.Vector3()), rel = new T.Matrix4(), hub = env.group;
  hub.updateMatrixWorld(true);
  const key = (x, y, z) => (Math.round(x / STEP) + 512) * 1048576 + (Math.round(y / STEP) + 512) * 1024 + Math.round(z / STEP) + 512;
  /** Alle Würfel, durch die die Oberfläche geht. Was im Sand steckt, zählt nicht. */
  const cells = (list, into = new Set(), near = null) => {
    for (const { geometry: g, matrix, keep, move } of list) {
      const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
      for (let i = 0; i < n; i += 3) {
        const at = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k));
        if (keep && !keep(at[0], g)) continue;
        at.forEach((q, k) => { v[k].fromBufferAttribute(p, q); if (move) move(v[k], q, g); if (matrix) v[k].applyMatrix4(matrix); });
        const [a, b, c] = v, steps = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (STEP * 0.8)));
        for (let s = 0; s <= steps; s++) for (let t = 0; t <= steps - s; t++) {
          const u = s / steps, w = t / steps, r = 1 - u - w, x = a.x * r + b.x * u + c.x * w, y = a.y * r + b.y * u + c.y * w, z = a.z * r + b.z * u + c.z * w;
          if (Math.abs(x) > 14 || Math.abs(z) > 16 || y > 12 || y < env.height(x, z) + 0.015) continue;
          into.add(key(x, y, z));
        }
      }
    }
    return into;
  };
  const items = [], when = (k, other) => (k ? CHAPTERS.indexOf(k) : other), inHub = (mesh) => new T.Matrix4().copy(hub.matrixWorld).invert().multiply(mesh.matrixWorld);
  const add = (name, kind, set, from = 0, to = LAST, more = {}) => { if (set.size && from <= to) items.push({ name, kind, set, from, to, ...more }); };

  // Das Boot selbst und alles, was mit ihm und in seinem Hof steht
  const bare = boat.boat.children.filter((m) => m.geometry && !m.isInstancedMesh && !Object.values(boat.fixed.boat).includes(m) && m !== boat.dish && !boat.heads.includes(m));
  const hulls = BERTHS.map((berth, i) => { const from = when(berth.from, 0), to = i + 1 < BERTHS.length ? when(BERTHS[i + 1].from) - 1 : LAST; boat.chapter = null; boat.set(to); boat.show(); boat.boat.updateMatrixWorld(true); boat.yard.updateMatrixWorld(true);
    add('Meridian ' + i, 'boat', cells(bare.map((m) => ({ geometry: m.geometry, matrix: inHub(m) }))), from, to); return { from, to, matrix: inHub(boat.boat) }; });
  THINGS.forEach((thing, i) => {
    const shapes = Object.entries(boat.shapes(thing)).filter(([name]) => name !== 'beam');
    for (const { from, to, matrix } of thing.where === 'boat' ? hulls : [{ from: 0, to: LAST, matrix: undefined }]) {
    add('Hof ' + i + ' ' + (['make', ''].includes(thing.make.name) ? String(thing.make).match(/=> *([A-Za-z]+)/)[1] : thing.make.name) + (thing.from ? ' ab ' + thing.from : ''), thing.where === 'boat' ? 'boat' : thing.station ? 'station' : 'yard', cells(shapes.map(([, geometry]) => ({ geometry, matrix }))), Math.max(from, when(thing.from, 0)), Math.min(to, thing.to ? when(thing.to) - 1 : LAST)); }
  });
  // Wahrzeichen
  const home = env.station, stood = home.visible; env.base.show(1, 1); home.updateMatrixWorld(true); const rooms = []; home.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && !m.material.transparent) rooms.push({ geometry: m.geometry, matrix: inHub(m) }); });
  add('Station', 'station', cells(rooms), LAST); home.visible = stood;
  LANDMARKS.forEach((mark, i) => { const { group, ground } = S.surroundings.marks[i], was = group.position.y; group.position.y = ground; group.updateMatrixWorld(true);
    add('Wahrzeichen ' + mark.make.name, 'mark', cells(group.children.map((m) => ({ geometry: m.geometry, matrix: inHub(m) }))), mark.from, (mark.to ?? LAST + 1) - 1); group.position.y = was; });
  // Heiße Quellen
  for (const m of hub.children) if (m.isMesh && !m.isInstancedMesh && m.geometry.type === 'CylinderGeometry' && m.position.length() < 16) add('Schlot ' + m.position.x.toFixed(1), 'vent', cells([{ geometry: m.geometry, matrix: inHub(m) }]));
  add('Riff', 'rock', cells(hub.children.filter((m) => m.name === 'nook').map((m) => ({ geometry: m.geometry, matrix: inHub(m) }))));
  // Was mit dem Feldrand mitrückt: Lager, Geräte, Kabel. aHave.x ist der Platz, aHave.y die Stufe
  const traces = env.traces, solid = traces.group.children.filter((_, i) => i < 3), slots = new Map();
  for (const m of solid) { const h = m.geometry.attributes.aHave; for (let i = 0; i < h.count; i++) slots.set(h.getX(i) + '/' + (h.getX(i) < traces.roots.length - 11 ? 0 : h.getY(i)), 0); }
  const crates = traces.roots.length - 11;
  // Eckpfosten und Feld in den Maßen der Umgebung
  const moving = (n) => {
    const scale = scaleOf(n), half = n / 2 / scale, out = [], [back, sides, corner] = shifts(half, scale);
    for (const id of slots.keys()) { const [slot, order] = id.split('/').map(Number);
      const list = solid.map((m) => ({ geometry: m.geometry, keep: (i, g) => { const h = g.attributes.aHave; return h.getX(i) === slot && (slot < crates || h.getY(i) === order); }, move: (q, i, g) => { const u = g.attributes.aPush, a = u.getX(i), b = u.getZ(i), edge = Math.abs(a) > 1.5; q.x += a * (edge ? corner / 2 : sides); q.z += b * (edge ? corner / 2 : back); } }));
      out.push({ name: (slot < crates ? 'Lager ' : 'Gerät ') + id, kind: 'gear', set: cells(list), from: 0, to: LAST, size: n }); }
    const post = n / 2 + 0.2, low = -hub.position.y / scale, posts = [];
    for (let i = 0; i < 4; i++) posts.push({ geometry: S.posts.mesh.geometry, matrix: new T.Matrix4().makeTranslation((i & 1 ? 1 : -1) * post / scale, low - 0.5 / scale, (i & 2 ? 1 : -1) * post / scale).scale(new T.Vector3(1 / scale, 1 / scale, 1 / scale)) });
    out.push({ name: 'Eckpfosten', kind: 'field', set: cells(posts), from: 0, to: LAST, size: n });
    const w = (n + 0.22) / scale; out.push({ name: 'Feld', kind: 'field', set: cells([{ geometry: new T.BoxGeometry(w, 0.6 / scale, w), matrix: new T.Matrix4().makeTranslation(0, low - 0.3 / scale, 0) }]), from: 0, to: LAST, size: n });
    return out;
  };
  // Tiere, die einen festen Platz oder Weg haben, über eine Weile. Clownfische und Delfine schwimmen umher
  const R = S.residents, sizesWere = R.kinds.map((k) => k.size), clock = R.clock; for (const k of R.kinds) k.size = 1;
  const homes = R.kinds.map(() => new Set());
  for (let time = 0; time < 1200; time += 1) { R.update(0.25, time % 160 > 130 ? [[4.2, 1.5], [-3, 0], [-3, -4]] : [], 1, false); R.kinds.forEach((kind, k) => { const often = { Krabben: 3, Seepferdchen: 4 }[kind.name] ?? 300; if (!kind.name || time % often) return;   // fünf Minuten, ab und zu kommt eine Drohne vorbei
    for (let i = 0; i < kind.count; i++) { const m = new T.Matrix4(); kind.mesh.getMatrixAt(i, m); cells([{ geometry: kind.mesh.geometry, matrix: m }], homes[k]); } }); }
  const octo = R.octopus, eight = new Set(), trip = [1, 2, 1, 0]; octo.size = 1; octo.update(0, [], false, true);
  for (let i = 0; i < 8; i++) { octo.go(trip[i % 4], i > 3); for (let t = 0; t < 14; t += 0.1) { octo.update(0.1, [], false, true); octo.wait = 99; if (Math.round(t * 10) % 5 === 0) { octo.group.updateMatrixWorld(true); octo.group.traverse((m) => { if (m.isMesh) cells([{ geometry: m.geometry, matrix: inHub(m) }], eight); }); } } }
  add('Tier Krake', 'animal', eight, when('ping'));
  R.kinds.forEach((k, i) => { k.size = sizesWere[i]; add('Tier ' + k.name, 'animal', homes[i], k.from); }); R.clock = clock;
  // Pflanzen und Steine: nur die in der Nähe
  const plants = [];
  env.crowds.forEach((crowd, k) => { const m4 = new T.Matrix4();
    for (let i = 0; i < crowd.count; i++) { m4.fromArray(crowd.matrices, i * 16); const x = m4.elements[12], z = m4.elements[14]; if (k === 5 || Math.hypot(x, z) > 13 || crowd.since?.[i] > 1) continue;
      const box = crowd.spheres[i].radius - 0.5; if (box < 0.13) continue;
      plants.push({ name: (k === 6 || k === 8 ? 'Gras ' : k < 5 ? 'Stein ' : 'Pflanze ') + k + '/' + i + ' @' + x.toFixed(1) + ',' + z.toFixed(1), kind: k < 5 ? 'rock' : 'plant', crowd: k, set: cells([{ geometry: crowd.mesh.geometry, matrix: m4.clone() }]), from: 0, to: LAST }); } });
  const flat = (it, size) => ({ name: it.name, kind: it.kind, from: it.from, to: it.to, size, spots: [...new Set([...it.set].map((c) => (Math.floor(c / 1048576) - 512) + ',' + (c % 1024 - 512)))] });
  const plan = ${Boolean(process.env.PLAN)} ? [...items.map((i) => flat(i, 0)), ...[3, 6, 12].flatMap((n) => moving(n).map((i) => flat(i, n))), ...plants.map((i) => flat(i, 0))] : null;
  const pairs = [], hit = (a, b, size) => {
    const from = Math.max(a.from, b.from), to = Math.min(a.to, b.to); if (from > to) return;
    const [s, l] = a.set.size < b.set.size ? [a.set, b.set] : [b.set, a.set]; let n = 0, first = null;
    for (const c of s) if (l.has(c)) { n++; first ??= c; }
    if (n) { const c = first, z = c % 1024 - 512, y = Math.floor(c / 1024) % 1024 - 512, x = Math.floor(c / 1048576) - 512; pairs.push({ a: a.name, b: b.name, n, size, from, to, at: [x, y, z].map((q) => +(q * STEP).toFixed(2)) }); }
  };
  for (let i = 0; i < items.length; i++) { for (let j = i + 1; j < items.length; j++) { const a = items[i], b = items[j]; if (a.kind === 'boat' && b.kind === 'boat') continue; hit(a, b, 0); } for (const p of plants) hit(items[i], p, 0); }
  for (const n of sizes) { const out = moving(n); for (let i = 0; i < out.length; i++) { for (let j = i + 1; j < out.length; j++) hit(out[i], out[j], n); for (const it of items) hit(out[i], it, n); for (const p of plants) hit(out[i], p, n); } }
  // Steht etwas aus dem Hof zwischen dem üblichen Blick und dem Namen am Rumpf?
  const hidden = [], { pitch, distance } = S.frameField(), eye = new T.Vector3(0, Math.sin(pitch), Math.cos(pitch)).multiplyScalar(distance / scaleOf(S.state.size));
  for (const { from, matrix } of hulls) for (let u = -1.2; u <= 1.2; u += 0.12) for (const a of [0.72, 0.90]) { const letter = new T.Vector3(u, Math.cos(a) * 0.83, Math.sin(a) * 0.83).applyMatrix4(matrix), way = eye.clone().sub(letter), long = way.length(); way.normalize();
    for (let d = 0.3; d < Math.min(9, long); d += 0.04) { const c = key(letter.x + way.x * d, letter.y + way.y * d, letter.z + way.z * d); for (const it of items) if (it.kind !== 'boat' && it.kind !== 'animal' && Math.max(it.from, from) <= it.to && it.from <= (hulls.find((h) => h.from === from).to) && it.set.has(c)) hidden.push(it.name); } }
  window.found = { items, plants };
  return { plan, hidden: [...new Set(hidden)], pairs, items: items.map((i) => [i.name, i.set.size]), plants: plants.length };
})()`);
if (process.env.PLAN) fs.writeFileSync(process.env.PLAN, JSON.stringify(found.plan));
// Was sich berühren darf, weil es so gebaut ist
const MEANT = [/^Eckpfosten <> Feld$/, /^Gerät 12\/0 <> Feld$/,                         // die Pfosten stehen am Feld, das Kabel läuft darunter
  /^Schlot .* <> Schlot/, /^Gerät (\d+)\/\d <> Gerät \1\/\d$/,                        // die Schlote sind verwachsen, jede Stufe baut auf der vorigen auf
  /^(Meridian \d|Gerät 12\/0|Hof \d+ \w+) <> Hof \d+ lead|^Hof \d+ lead.* <> Hof \d+ saddles/,   // die Leitung kommt aus dem Rumpf und geht in den Kasten
  /^(Meridian \d|Hof \d+ (coaming|chain|crust|patches)).* <> Hof \d+ (lights|lampions)/,   // Ketten und Seile hängen am selben Turm
  /^Tier (Halme|Seepferdchen) <> Tier (Halme|Seepferdchen)$/,   // sie halten sich fest
  /^Hof \d+ (site|hoist|marks).* <> (Station|Hof \d+ (site|hoist|marks).*)$/, /^Wahrzeichen .* <> Gras/];                             // auf dem Bauplatz steht am Ende die Station, dann sind Kran und Markierungen weg, um alte Wracks wächst Gras
const seen = new Map();
for (const p of found.pairs) { const k = `${p.a} <> ${p.b}`, o = seen.get(k) ?? { ...p, n: 0, sizes: [] }; o.n = Math.max(o.n, p.n); if (p.size) o.sizes.push(p.size); seen.set(k, o); }
const wrong = [...seen].filter(([k, o]) => o.n > 2 && !MEANT.some((rule) => rule.test(k))).sort((a, b) => b[1].n - a[1].n).map(([k, o]) => `${k}: ${o.n} Würfel bei ${o.at.join(' ')}, Abschnitt ${o.from} bis ${o.to}${o.sizes.length ? `, Feldgröße ${o.sizes.join(' ')}` : ''}`);
if (process.env.ALL) for (const [k, o] of [...seen].sort((a, b) => b[1].n - a[1].n)) console.log(String(o.n).padStart(5), k, o.sizes.join(',') || '-', `${o.from}-${o.to}`, o.at.join(' '));
T(`Alles gefunden: ${found.items.length} Dinge, ${found.plants} Pflanzen und Steine`, found.items.length > 60 && found.plants > 400, [found.items.length, found.plants]);
T('Nichts steckt ineinander', wrong.length === 0, wrong);
T('Der Name der Meridian bleibt frei', found.hidden.length === 0, found.hidden);

// --- Alle schwimmen um alles herum: in jedem Abschnitt ein paar Minuten lang, dazu zuletzt um die fertige Station
const swum = await ev(`(async () => {
  const T = await import('/vendor/three.js'), { around } = await import('/js/environment.js'), { CHAPTERS } = await import('/js/meridian.js'), S = window.S, env = S.environment, sea = S.surroundings, R = S.residents, boat = env.meridian, { items, plants } = window.found, STEP = 0.05, hits = new Map(), jumps = new Map(), seen = new Set();
  const key = (x, y, z) => (Math.round(x / STEP) + 512) * 1048576 + (Math.round(y / STEP) + 512) * 1024 + Math.round(z / STEP) + 512, m4 = new T.Matrix4(), v = new T.Vector3(), hub = new T.Matrix4(), LAST = CHAPTERS.length;
  /** Ein paar hundert Punkte der Form reichen: Er bewegt sich ja weiter */
  const points = (g) => { const p = g.attributes.position, n = Math.max(1, Math.floor(p.count / 160)), out = []; for (let i = 0; i < p.count; i += n) out.push(p.getX(i), p.getY(i), p.getZ(i)); return out; };
  const shapes = new Map(), shape = (g) => shapes.get(g) ?? shapes.set(g, points(g)).get(g), fishy = [0, 0, 0.12, 0, 0, 0, 0, 0, -0.18];
  for (const k of [...R.kinds, R.home]) k.was = k.size;
  for (let chapter = 0; chapter <= LAST; chapter++) {
    const c = Math.min(chapter, LAST - 1), stands = chapter === LAST, cells = new Map(), last = new Map();
    for (const it of [...items, ...plants.filter((p) => p.kind === 'rock')]) if (it.from <= c && it.to >= c && it.kind !== 'animal' && (it.name !== 'Station' || stands)) for (const q of it.set) cells.set(q, it.name);
    boat.chapter = null; boat.set(c); sea.index = null; sea.set(c / LAST); sea.update(0, false, S.wonders.light); R.chapter = null; R.set(c); env.built = Number(stands); env.update(chapter * 300, 1, 0, stands, S.camera); for (const lane of env.lanes) lane.plan(env.solids, env.height, true); env.due.clear();
    const check = (who, matrix, list) => {
      const e = matrix.elements, was = last.get(who); seen.add(who.split(' ')[0]);
      if (was) { const step = Math.hypot(e[12] - was[0], e[13] - was[1], e[14] - was[2]); if (step > (jumps.get(who.split(' ')[0]) ?? 0)) jumps.set(who.split(' ')[0], step); }
      last.set(who, [e[12], e[13], e[14]]);
      for (let i = 0; i < list.length; i += 3) { v.set(list[i], list[i + 1], list[i + 2]).applyMatrix4(matrix); const thing = cells.get(key(v.x, v.y, v.z)); if (thing) { const name = who.split(' ')[0] + ' <> ' + thing, o = hits.get(name) ?? { n: 0, chapters: new Set(), at: [v.x, v.y, v.z].map((q) => +q.toFixed(1)) }; o.n++; o.chapters.add(chapter); hits.set(name, o); } }
    };
    // Die Wale biegen sich im Shader, also wird jede geprüfte Ecke hier nachgerechnet
    const skin = S.wonders.whale.geometry, pick = [], corner = new T.Vector3(), one = new T.Matrix4(); for (let i = 0; i < skin.attributes.position.count; i += 41) pick.push([new T.Vector3().fromBufferAttribute(skin.attributes.position, i), skin.attributes.aSkin.getW(i)]);
    const bent = (who, whale) => { const list = []; for (const [p, fin] of pick) { whale.point(p, fin, corner); list.push(corner.x, corner.y, corner.z); } const { x, y, z } = whale.spine[4]; check(who, one.makeTranslation(x, y, z), list.map((q, i) => q - [x, y, z][i % 3])); };
    for (let t = 0.02; t < 1; t += 0.35 / 36) { S.wonders.pass(t, 0.35, t * 36, 1); bent('Riesenwal', S.wonders.giant); } S.wonders.pass(null);
    // Der große Schwarm rechnet auf der Grafikkarte: Hier schwimmen Punkte aus seiner Breite dieselbe Bahn mit denselben Hindernissen
    const swarm = S.wonders.swarm;
    for (let t = 0; t < 34; t += 0.25) { swarm.update(t, []); const { uAt, uSize, uPace } = swarm.uniforms, blocks = uAt.value.map((a, k) => ({ at: [a.x, a.y, a.z], turn: a.w, r: uSize.value[k].toArray().slice(0, 3) })).filter((b) => b.r[0]);
      for (let i = 0; i < 40; i++) { const at = swarm.lane.at(t * uPace.value), p = around([at[0] + 1.7 * Math.sin(i * 2.4), at[1] + 1.3 * Math.cos(i * 3.7), at[2] + 1.7 * Math.cos(i * 2.4)], blocks); v.set(...p); const thing = cells.get(key(v.x, v.y, v.z)); if (thing) { const name = 'Schwarm <> ' + thing, o = hits.get(name) ?? { n: 0, chapters: new Set(), at: p.map((q) => +q.toFixed(1)) }; o.n++; o.chapters.add(chapter); hits.set(name, o); } } } swarm.update(null);
    for (let time = 0; time < 300; time += 0.35) {
      env.update(time + chapter * 300, 1, 0, stands, S.camera); R.update(0.35, [], 1, false); env.group.updateMatrixWorld(true); hub.copy(env.group.matrixWorld).invert();
      for (let i = 0; i < env.fishData.length; i++) { env.fishMesh.getMatrixAt(i, m4); if (m4.elements[0]) check('Fisch ' + i, m4, fishy); }
      const mesh = (who, o) => o.traverse((q) => { if (q.isMesh && !q.isInstancedMesh) check(who, m4.multiplyMatrices(hub, q.matrixWorld), shape(q.geometry)); });
      env.travellers.forEach((t, i) => (t.whale ? bent('Wal', t.whale) : mesh('Rochen ' + i, t.mesh)));
      env.jellyList.forEach((j, i) => { if (j.g.visible) mesh('Qualle ' + i, j.g.children[0]); });
      if (R.home.group.visible) mesh('Schildkröte', R.home.group);
      const pod = R.kinds.at(-1); if (pod.mesh.visible) for (let i = 0; i < pod.count; i++) { pod.mesh.getMatrixAt(i, m4); if (Math.hypot(m4.elements[0], m4.elements[1], m4.elements[2]) > 0.3) check('Delfin ' + i, m4, shape(pod.mesh.geometry)); }
    }
  }
  return { seen: [...seen], hits: [...hits].sort((a, b) => b[1].n - a[1].n).map(([k, o]) => k + ': ' + o.n + ' mal bei ' + o.at.join(' ') + ', Abschnitt ' + [...o.chapters].join(' ')), jumps: Object.fromEntries([...jumps].map(([k, d]) => [k, +(d / 0.35).toFixed(2)])) };
})()`);
if (process.env.ALL) say(JSON.stringify(swum.jumps), '\n' + swum.hits.join('\n'));
T(`Alle Schwimmer dabei: ${swum.seen.join(', ')}`, swum.seen.length === 7, swum.seen);
T('Alle schwimmen ruhig, keins springt zur Seite', Math.max(...Object.values(swum.jumps)) < 3.5, swum.jumps);
T('Kein Tier schwimmt durch etwas hindurch', swum.hits.length === 0, swum.hits);
close();
