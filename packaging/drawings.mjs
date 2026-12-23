// Nimmt die 3D-Modelle des Spiels auf, drawings.py macht daraus die Tuschezeichnungen im Handbuch.
// Nur zum Entwickeln: node packaging/drawings.mjs ORDNER && python packaging/drawings.py ORDNER
import fs from 'node:fs';
import path from 'node:path';
import { open } from '../tests/clicks/browser.mjs';

const out = process.argv[2], only = process.argv[3]?.split(',');
fs.mkdirSync(out, { recursive: true });
const g = await open({ name: 'drawings', lang: 'de', mission: 'every_row', speed: '1', size: '900x700', minutes: 5 });
const names = await g.ev(`(async () => {
  const T = await import('/vendor/three.js'), M = await import('/js/models.js'), N = await import('/js/nature.js');
  const W = 1600, H = 1200, renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false); renderer.setClearColor(0, 0);
  const mesh = (geometry, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 } = {}) => {
    const m = new T.Mesh(geometry);
    m.position.set(...at); m.rotation.set(...turn); m.scale.setScalar(size);
    return m;
  };
  const group = (...parts) => { const all = new T.Group(); all.add(...parts); return all; };
  const drone = ({ at = [0, 0, 0], turn = [0, 0, 0], levels = {} } = {}) => {
    M.dress({ paint: 'yellow', lamp: 'warm', sticker: 'none' }, levels);
    const d = M.createDrone(0), copy = new T.Group();
    d.group.updateMatrixWorld(true);
    d.group.traverse((o) => { if (o.isMesh && !(o.material.isShaderMaterial)) { const m = new T.Mesh(o.geometry.clone().applyMatrix4(o.matrixWorld)); copy.add(m); } });
    copy.position.set(...at); copy.rotation.set(...turn);
    return copy;
  };
  const nodules = (list) => group(...list.map(([x, z, size, turn]) => mesh(M.noduleGeometry(), { at: [x, 0, z], size, turn: [0, turn, 0] })));
  const drill = () => group(mesh(M.drillBody()), mesh(M.drillBit()), mesh(M.drillCore()));
  const tiles = () => { const all = []; for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) all.push(mesh(new T.RoundedBoxGeometry(0.94, 0.1, 0.94, 2, 0.03), { at: [x, -0.5, z] })); return all; };
  // Name: [Modell, Drehung der Kamera, Höhe der Kamera]
  const all = {
    boat: () => [group(mesh(N.submarine(), { turn: [0.24, 0, 0.1] }), mesh(N.portholes(), { turn: [0.24, 0, 0.1] })), 0.5, 0.18],
    drone: () => [drone(), 0.75, 0.3],
    stuck: () => [drone({ turn: [2.75, 0, 0.35] }), 0.75, 0.2],
    school: () => [group(...[[0, 0, 0, 1], [-1.2, 0.5, -0.4, 0.8], [-1.35, -0.45, 0.4, 0.9], [-2.5, 0.05, 0, 0.75], [1.1, 0.42, -0.3, 0.7]].map(([x, y, z, size]) => mesh(N.fish(), { at: [x, y, z], turn: [0, Math.PI / 2, 0], size: size * 2 }))), 0.12, 0.08],
    circle: () => [group(...Array.from({ length: 8 }, (_, i) => mesh(N.fish(), { at: [Math.cos(i * Math.PI / 4) * 1.5, 0, Math.sin(i * Math.PI / 4) * 1.5], turn: [0, -i * Math.PI / 4, 0], size: 2 }))), 0.3, 0.62],
    beacon: () => [mesh(M.beaconBody()), 0.6, 0.25],
    coral: () => [mesh(N.branching(5, { depth: 4 })), 0.4, 0.15],
    bit: () => [mesh(M.drillBit()), 0.5, 0.2],
    row: () => [nodules([[-3.7, 0, 0.5, 0.4], [-2.1, 0, 0.75, 1.9], [0, 0, 1, 3.1], [2.8, 0, 1.3, 4.4]]), 0.15, 0.3],
    starfish: () => [mesh(N.starfish()), 0.5, 0.95],
    brain: () => [mesh(N.brain()), 0.4, 0.35],
    manta: () => [mesh(N.manta()), 0.45, 0.95],
    whale: () => [mesh(N.whale()), 0.8, 0.3],
    field: () => [group(drone({ at: [0, 0.15, 0] }), ...tiles()), 0.7, 0.55],
    sponge: () => [mesh(N.sponge(3)), 0.4, 0.25],
    table: () => [mesh(N.table(4)), 0.4, 0.22],
    anemone: () => [mesh(N.anemone()), 0.4, 0.4],
    station: () => { const s = N.station(); return [group(mesh(s.steel), mesh(s.glass), mesh(s.light)), 0.35, 0.28]; },
    collect: () => [group(drone({ at: [0, 0.42, 0] }), nodules([[0.05, 0.42, 0.13, 0.3], [-0.26, 0.3, 0.1, 2], [0.32, 0.22, 0.09, 4], [0.02, 0.05, 0.11, 1]])), 0.8, 0.22],
    drill: () => [drill(), 0.6, 0.28],
    crystal: () => [mesh(M.crystalGeometry()), 0.5, 0.25],
    fleet: () => [group(drone(), drone({ at: [-0.72, 0.12, -0.35] }), drone({ at: [0.62, 0.22, -0.7] })), 0.45, 0.25],
    mussel: () => [mesh(M.musselShell()), 0.5, 0.45],
  };
  window.draw = async (name) => {
    const [thing, turn, up] = all[name](), scene = new T.Scene(), box = new T.Box3(), ball = new T.Sphere();
    scene.add(thing);
    scene.updateMatrixWorld(true);
    box.setFromObject(thing, true).getBoundingSphere(ball);
    const camera = new T.PerspectiveCamera(22, W / H, 0.01, 200), direction = new T.Vector3(Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up));
    const far = ball.radius / Math.sin(11 * Math.PI / 180) * 1.02;
    camera.position.copy(ball.center).addScaledVector(direction, far);
    camera.lookAt(ball.center);
    camera.updateMatrixWorld(true);
    // So nah heran, dass die Zeichnung das Bild füllt: Dann ist der Strich überall gleich dick
    const view = new T.Box2(), v = new T.Vector3();
    thing.traverse((o) => { if (o.isMesh) for (let i = 0, p = o.geometry.attributes.position; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(camera); view.expandByPoint(new T.Vector2(v.x, v.y)); } });
    const zoom = Math.min(1.84 / (view.max.x - view.min.x), 1.84 / (view.max.y - view.min.y)), cx = (view.min.x + view.max.x) / 2, cy = (view.min.y + view.max.y) / 2;
    camera.setViewOffset(W, H, (cx + 1) / 2 * W - W / zoom / 2, (1 - cy) / 2 * H - H / zoom / 2, W / zoom, H / zoom);
    const light = new T.DirectionalLight('#fff', 2.6), sky = new T.HemisphereLight('#fff', '#556', 0.9);
    light.position.copy(camera.position).applyAxisAngle(new T.Vector3(0, 1, 0), -0.9).add(new T.Vector3(0, far * 0.8, 0));
    scene.add(light, sky);
    const depth = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { a: { value: far - ball.radius * 1.1 }, b: { value: far + ball.radius * 1.1 } },
      vertexShader: 'varying float d; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); d = -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying float d; uniform float a, b; void main() { float t = clamp((d - a) / (b - a), 0.0, 0.9999) * 255.0; gl_FragColor = vec4(floor(t) / 255.0, fract(t), 0.0, 1.0); }' });
    const passes = { normal: new T.MeshNormalMaterial({ side: T.DoubleSide }), depth, light: new T.MeshLambertMaterial({ color: '#fff', side: T.DoubleSide }) }, out = {};
    thing.traverse((o) => { if (o.isMesh && !o.geometry.attributes.normal) o.geometry.computeVertexNormals(); });
    for (const [key, material] of Object.entries(passes)) {
      scene.overrideMaterial = material;
      renderer.render(scene, camera);
      out[key] = renderer.domElement.toDataURL('image/png').split(',')[1];
    }
    // Die Farben der Teile geben Kanten, die man an der Form nicht sieht
    scene.overrideMaterial = null;
    const flat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), plain = new T.MeshBasicMaterial({ color: '#fff', side: T.DoubleSide });
    thing.traverse((o) => { if (o.isMesh) o.material = o.geometry.attributes.color ? flat : plain; });
    renderer.render(scene, camera);
    out.color = renderer.domElement.toDataURL('image/png').split(',')[1];
    return out;
  };
  return Object.keys(all);
})()`);
for (const name of names.filter((n) => !only || only.includes(n))) {
  try {
    const passes = await g.ev(`draw(${JSON.stringify(name)})`);
    for (const [key, data] of Object.entries(passes)) fs.writeFileSync(path.join(out, `${name}.${key}.png`), Buffer.from(data, 'base64'));
    console.log(name);
  } catch (e) { console.log('FEHLER', name, String(e).slice(0, 300)); }
}
await g.close();
