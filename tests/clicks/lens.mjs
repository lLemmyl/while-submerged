// Die Kamera: Zoom zur Maus, verschieben, und der freie Gang im Fotomodus.
// node tests/clicks/lens.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, command, ev, api, click, shot, close } = await open({ name: `lens_${lang}_${size}`, lang, mission: 'mussel_bed', speed: '4', size, minutes: 8 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const mouse = (type, x, y, more = {}) => command('Input.dispatchMouseEvent', { type, x, y, ...more });
const wheel = async (x, y, deltaY, times = 1) => { for (let i = 0; i < times; i++) { await mouse('mouseWheel', x, y, { deltaX: 0, deltaY }); await sleep(40); } };
/** Bis die Kamera ruht, das leichte Wiegen zählt nicht */
const calm = () => until(() => ev(`(() => { const o = S.orbit, L = S.lens; return !L.hold && Math.abs(o.zoom - o.goalZoom) < .001 && Math.abs(o.yaw - o.goalYaw) < .001 && Math.abs(o.pitch - o.goalPitch) < .001 && S.glance === 0 && S.peek < .002 && (S.mode !== 'photo' || S.look.distanceTo(L.goal) < .02 && S.framed > .98) && (S.mode === 'photo' || L.aim.distanceTo(L.goal) < .005); })()`), 20000);
const under = (x, y) => ev(`(() => { const p = S.lens.under(${x}, ${y}); return p && [p.x, p.z]; })()`), away = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const eye = () => ev(`S.camera.position.toArray()`);

await ev(`import('/js/scene.js').then(({ Scene }) => { const { draw } = Scene.prototype; Scene.prototype.draw = function (...a) { window.S = this; return draw.apply(this, a); }; })`);
T('Szene gefunden', await until(() => ev(`Boolean(window.S?.state)`), 30000));
await click('#play'); await until(() => ev(`!document.body.classList.contains('menu')`), 15000);
await ev(`setInterval(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); S.touched = performance.now(); }, 200), S.reduced = true, true`);
/** Feld in einer anderen Größe: Die Stufen im Spielstand, 16 ist das größte mit Station und Außenfeld */
const LEVELS = { 3: [0, 0, 0], 16: [6, 2, 1] };
const field = async (n) => {
  const [size, outer, station] = LEVELS[n], code = `from game import developer as D\nfor k, v in (('station', ${station}), ('size', ${size}), ('outer_field', ${outer})): D.level(world, k, v)\nout = world.size`;
  await api('poke', { code });
  T(`Feld ${n} steht`, await until(() => ev(`S.state.size === ${n} && Math.abs(S.span - ${n}) < .02`), 40000), await ev(`[S.state.size, S.span]`)); await sleep(1500); await ev(`document.querySelector('#skip')?.checkVisibility() && document.querySelector('#skip').click()`);   // der Film vom Bau der Station
  await until(() => ev(`!document.querySelector('#skip')?.checkVisibility()`), 9000); await sleep(1500); await ev(`S.lookHome()`); await sleep(1500); await calm();
  let last = null; await until(async () => { const now = await ev(`S.distance`), still = last != null && Math.abs(now - last) < 0.002; last = now; if (!still) await sleep(400); return still; }, 30000);   // die Kamera steht, auch wenn der Rechner langsam zeichnet
};

for (const n of process.env.ONLY === 'photo' ? [] : process.env.ONLY === '16' ? [16] : [3, 16]) {
  await field(n);
  const start = await eye(), box = await ev(`S.free`), corner = async (x, z) => ev(`(() => { const v = S.camera.position.clone().set(${x}, .13, ${z}).project(S.camera); return [(v.x + 1) / 2 * S.width, (1 - v.y) / 2 * S.height]; })()`);
  const edge = n / 2 - 0.5, over = []; for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) for (const [a, b] of [[0, 0], [0.4, 0], [0.4, -0.4]]) { const p = await corner(x * (edge + a), z * (edge + b)), on = await ev(`document.elementFromPoint(${p})?.closest('[id]').id`); if (on !== 'world') over.push([x, z, on]); }
  T(`Feld ${n}: Nichts verdeckt die Ecken`, !over.length, [over, await ev(`[S.lens.aim.toArray(), S.camera.position.toArray(), S.distance, S.orbit.zoom, S.orbit.goalZoom, S.loose, S.span, S.glance, S.peek]`)]); if (over.length) await shot(`ecken_${n}`);
  for (const [x, z] of [[-edge, -edge], [edge, edge], [edge, -edge], [0, 0]]) {
    const [px, py] = await corner(x, z), before = await under(px, py);
    await wheel(px, py, -120, 16); await sleep(300); await calm();
    let after; await until(async () => away(before, after = await under(px, py)) < 0.12, 8000);   // ein langsamer Rechner ist noch unterwegs
    const near = await ev(`S.camera.position.distanceTo(S.lens.aim)`), aim = await ev(`[S.lens.aim.x, S.lens.aim.z]`);
    T(`Feld ${n}: Ganz nah an ${x}, ${z}, der Punkt bleibt unter der Maus`, away(before, after) < 0.12 && near < 5.2, { before, after, near, aim });
    if (x === edge && z === -edge) await shot(`nah_${n}`);
    const old = aim; await mouse('mouseMoved', px, py); await mouse('mousePressed', px, py, { button: 'right', buttons: 2, clickCount: 1 });
    const grip = await under(px, py); for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', px - x * 4 / n * i, py - z * 4 / n * i, { button: 'right', buttons: 2 }); await sleep(40); } await sleep(300);
    const there = await under(px - x * 24 / n, py - z * 24 / n), limits = await ev(`(() => { const k = S.environment.group.scale.x, { x, z } = S.lens.aim; return Math.max(Math.abs(x) - Math.max(9.5 * k, ${n / 2}), z - ${n / 2} - 2 * k, -13 * k - z); })()`);
    await mouse('mouseReleased', px, py, { button: 'right', clickCount: 1 });
    T(`Feld ${n}: Verschieben zieht den Grund mit, auch über das Feld hinaus`, limits < 0.01 && (away(grip, there) < 0.15 || limits > -0.6), { grip, there, limits, old });
    await mouse('mousePressed', px, py, { button: 'left', buttons: 1, clickCount: 1 }); await mouse('mouseReleased', px, py, { button: 'left', clickCount: 1 }); await mouse('mousePressed', px, py, { button: 'left', buttons: 1, clickCount: 2 }); await mouse('mouseReleased', px, py, { button: 'left', clickCount: 2 });
    await sleep(500); await calm(); await sleep(900);
    const back = await eye(); T(`Feld ${n}: Doppelklick bringt genau den gewohnten Blick zurück`, Math.hypot(...back.map((q, i) => q - start[i])) < 0.05 * Math.sqrt(n), [start, back]);
  }
  // Neben dem Feld: heran an das Boot, nie hinein, und ein Knopf führt zurück
  const boat = () => ev(`(() => { const b = S.environment.meridian.boat, v = b.localToWorld(S.camera.position.clone().set(-.1, .28, .8)).project(S.camera); return [(v.x + 1) / 2 * S.width, (1 - v.y) / 2 * S.height]; })()`);
  T(`Feld ${n}: Auf dem Feld gibt es keinen Knopf zurück`, await ev(`document.querySelector('#to-field').hidden`));
  for (let i = 0; i < 24; i++) { const [x, y] = await boat(); await wheel(x, y, -120); } await sleep(500); await calm(); await sleep(600);
  const reach = await ev(`(async () => { const T = await import('/vendor/three.js'), { height } = await import('/js/environment.js'), b = S.environment.meridian.boat, p = S.camera.position, k = S.environment.group.scale.x, ray = new T.Raycaster(); let tight = 9;
    for (const way of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0]]) { ray.set(p, new T.Vector3(...way)); ray.far = 1; tight = Math.min(tight, ray.intersectObjects(S.lens.things, false)[0]?.distance ?? 9); }
    return { far: p.distanceTo(b.localToWorld(p.clone().set(-.1, .28, .8))), tight, ground: p.y - height(p.x / k, p.z / k) * k }; })()`);
  T(`Feld ${n}: Man kommt ganz nah an die Meridian heran, aber nicht hinein`, reach.far < 4 + n / 10 && reach.tight > 0.12 && reach.ground > 0.2, reach); await shot(`boot_${n}`);
  T(`Feld ${n}: Dort steht „Zurück zum Feld“`, await ev(`document.querySelector('#to-field').checkVisibility()`)); await click('#to-field'); await sleep(500); await calm(); await sleep(900);
  const home = await eye(); T(`Feld ${n}: Der Knopf führt zurück`, Math.hypot(...home.map((q, i) => q - start[i])) < 0.05 * Math.sqrt(n) && await ev(`document.querySelector('#to-field').hidden`), [start, home]);
  await wheel(box.x + 60, box.y + 60, 120, 14); await calm(); T(`Feld ${n}: Weit weg bleibt das Feld in der Mitte`, away(await ev(`[S.lens.aim.x, S.lens.aim.z]`), [0, 0]) < 0.02);
  await ev(`S.lookHome()`); await calm();
}
await ev(`document.querySelector('#world').focus()`); await command('Input.insertText', { text: '' });
await ev(`for (const key of ['+', '+', '+', '+']) S.canvas.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))`); await sleep(400); await calm();
await ev(`for (let i = 0; i < 5; i++) S.canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', shiftKey: true, bubbles: true }))`); await sleep(500); await calm();
T('Mit den Tasten + und Umschalt+Pfeil geht es auch', await ev(`S.orbit.goalZoom < .6 && S.lens.aim.x > .3 && document.querySelector('#sight').hidden`), await ev(`[S.orbit.goalZoom, S.lens.aim.x]`));

// --- Fotomodus: überall hin, durch nichts hindurch, nie aus der Welt
for (const n of process.env.ONLY === '16' ? [] : [3, 16]) {
  await field(n); await click('#open-menu').catch(() => {}); await ev(`document.querySelector("#photo").click()`); await sleep(800); await calm(); await sleep(1500);
  T(`Foto, Feld ${n}: Die Steuerung steht kurz da`, await ev(`getComputedStyle(document.querySelector('#photo-keys')).visibility === 'visible' && document.querySelector('#photo-keys').getBoundingClientRect().right <= innerWidth`)); await shot(`foto_${n}`);
  const first = await eye();
  const hole = async () => ev(`(() => { const b = S.environment.meridian.boat, v = b.localToWorld(S.camera.position.clone().set(-.1, .28, .8)).project(S.camera); return [(v.x + 1) / 2 * S.width, (1 - v.y) / 2 * S.height]; })()`);
  for (let i = 0; i < 40; i++) { const [x, y] = await hole(); await wheel(x, y, -120); } await sleep(500); await calm();
  const gap = await ev(`(() => { const b = S.environment.meridian.boat; return S.camera.position.distanceTo(b.localToWorld(S.camera.position.clone().set(-.1, .28, .8))) / S.environment.group.scale.x; })()`);
  T(`Foto, Feld ${n}: bis ans Bullauge heran, aber nicht hinein`, gap < 2.2 && gap > 0.1, gap); await shot(`bullauge_${n}`);
  // Kreuz und quer mit Tasten und Drehen, an jeder Stelle nachmessen
  const walk = await ev(`(async () => {
    const T = await import('/vendor/three.js'), { height } = await import('/js/environment.js'), codes = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'], bad = [], seen = { far: 0, low: 9 }, L = S.lens; let frames = 0;
    const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: code.slice(-1), bubbles: true }));
    const { draw } = S.constructor.prototype; S.draw = function (...a) { frames++; const p = this.camera.position, k = this.environment.group.scale.x, g = p.y - height(p.x / k, p.z / k) * k, off = p.distanceTo(L.first) / this.far; seen.low = Math.min(seen.low, g); seen.far = Math.max(seen.far, off);
      if (g < 0.2 || off > 1.95 || !Number.isFinite(p.x)) bad.push(['draussen', g, off]);
      if (frames % 4 === 0) { const ray = new T.Raycaster(); for (const way of [[1,0,0],[0,1,0],[0,0,1],[-1,0,0],[0,0,-1]]) { ray.set(p, new T.Vector3(...way)); ray.far = 0.1; const h = ray.intersectObjects(L.things, false)[0]; if (h) bad.push(['zu nah', h.distance, p.toArray().map((q) => +(q / k).toFixed(2))]); } }
      return draw.apply(this, a); };
    for (let i = 0; i < 26; i++) { const code = codes[(i * 7 + (i >> 2)) % 6]; S.orbit.goalYaw += Math.sin(i * 2.3) * 1.3; S.orbit.goalPitch = -0.3 + (i * 0.37) % 1.3; key('keydown', code); await new Promise((r) => setTimeout(r, 900)); key('keyup', code); }
    delete S.draw; return { bad: bad.slice(0, 6), count: bad.length, frames, seen }; })()`);
  T(`Foto, Feld ${n}: Beim Umhergehen nie durch Boden oder Dinge, nie aus der Welt`, !walk.count && walk.frames > 20, walk); await shot(`irgendwo_${n}`);
  await mouse('mousePressed', 300, 300, { button: 'left', buttons: 1, clickCount: 1 }); await mouse('mouseReleased', 300, 300, { button: 'left', clickCount: 1 }); await mouse('mousePressed', 300, 300, { button: 'left', buttons: 1, clickCount: 2 }); await mouse('mouseReleased', 300, 300, { button: 'left', clickCount: 2 });
  await sleep(1200); await calm(); await sleep(1200); const back = await eye(); T(`Foto, Feld ${n}: Doppelklick geht zum ersten Blick`, Math.hypot(...back.map((q, i) => q - first[i])) < 0.3 * Math.sqrt(n / 3), [first, back]);
  await ev(`document.querySelector('#photo-close').click()`); await sleep(1500); await calm();
}
close();
