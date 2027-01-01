// Neugierig? Wer auf etwas am Meeresgrund zeigt, es antippt oder mit den Pfeiltasten hinschaut, liest auf einem Zettel, was es ist.
// Die Texte stehen in game/sights.py. Die Felder gehen immer vor: Über ihnen meldet sich der Zettel nie.
import * as T from '../vendor/three.js';

const HOLD = 320, PROBE = 110, STAY = 16000;   // so lange muss die Maus ruhen, so oft wird nachgesehen, so lange bleibt ein angetippter Zettel (ms)
const NEAR = { mouse: 7, pen: 10, touch: 20 };   // dünne Dinge trifft man auch ein Stück daneben (Punkte auf dem Bildschirm)
const ray = new T.Raycaster(), spot = new T.Vector2(), v = new T.Vector3(), box = new T.Box3(), solid = new T.MeshBasicMaterial({ side: T.DoubleSide });
const twins = new WeakMap();   // Geometrie → Netz zum Antasten
const twin = (geometry, matrix) => { let mesh = twins.get(geometry); if (!mesh) twins.set(geometry, mesh = new T.Mesh(geometry, solid)); mesh.matrixWorld = matrix; return mesh; };

/** Alles Feste, was gerade dasteht: [Schlüssel oder nichts, Netze]. Auch die Kamera im Fotomodus stößt daran, siehe lens.js */
export function props({ environment, surroundings }) {
  const boat = environment.meridian, mark = surroundings.marks[surroundings.mark], list = [], whole = (group) => { const out = []; group.updateMatrixWorld(true); group.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && m.visible) out.push(twin(m.geometry, m.matrixWorld)); }); return out; };
  boat.yard.updateWorldMatrix(true, false); boat.boat.updateWorldMatrix(true, false);
  for (const thing of boat.after) {
    if (!thing.shapes) continue;
    const matrix = boat[thing.where].matrixWorld, meshes = Object.entries(thing.shapes).filter(([name]) => name !== 'beam').map(([, g]) => twin(g, matrix));
    if (thing.sight === 'sonar') { boat.dish.updateWorldMatrix(true, false); meshes.push(twin(boat.dish.geometry, boat.dish.matrixWorld)); }
    if (meshes.length) list.push([thing.sight, meshes]);
  }
  list.push(['meridian', [twin(boat.ship.geometry, boat.boat.matrixWorld)]]);
  if (mark?.up === 1) list.push([mark.sight, whole(mark.group)]);
  if (environment.station.visible && environment.built === 1) list.push(['station', whole(environment.station)]);
  return list;
}

/** Liegt an dieser Stelle etwas vor der Szene? Manche Meldungen lassen die Maus durch, damit man darunter weiter die Kamera drehen kann. Gelesen wird trotzdem nur, was oben liegt (#326) */
const THROUGH = ['#toast', '#tour', '#power', '#clock', '#sea', '#stores'];
export function covered(canvas, x, y) {
  const top = document.elementFromPoint(x, y);
  return Boolean(top && top !== canvas) || THROUGH.some((id) => { const box = document.querySelector(id), r = box && !box.hidden && box.getBoundingClientRect(); return r && r.width > 0 && x > r.left - 4 && x < r.right + 4 && y > r.top - 4 && y < r.bottom + 4; });
}

export class Sights {
  /** card: der Zettel, pin: der kleine Ring am Ding, texts: siehe every() in game/sights.py, allowed(): gerade im Spiel?, top(): Unterkante der Schilder */
  constructor(scene, { card, pin, texts, allowed, top, onShow }) {
    Object.assign(this, { scene, card, pin, texts, allowed, top, onShow, key: null, over: null, since: 0, last: 0, moved: 0, away: 0 });
    this.title = card.querySelector('h2'); this.text = card.querySelector('p');
    const canvas = scene.canvas; let down = null;   // t: wann getippt wurde, nicht wann das Spiel dazu kommt. Sonst geht ein Tipp verloren, wenn das Bild gerade stockt
    canvas.addEventListener('pointermove', (e) => {
      this.mouse = { x: e.clientX, y: e.clientY, kind: e.pointerType, held: e.buttons > 0 }; this.moved = performance.now();
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) { down = null; if (this.how !== 'keys') this.hide(); }   // die Kamera wird gedreht
    });
    canvas.addEventListener('pointerleave', () => { this.mouse = null; });
    canvas.addEventListener('pointerdown', (e) => { down = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
    canvas.addEventListener('pointercancel', () => { down = null; });
    canvas.addEventListener('pointerup', (e) => { if (down && e.timeStamp - down.t < 500 && this.ready()) this.tap(e.clientX, e.clientY, e.pointerType); down = null; });
    canvas.addEventListener('keydown', (e) => {
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 'first', End: 'last' }[e.key];
      if (e.ctrlKey || e.altKey || e.metaKey || !this.ready()) return;
      if (by) { e.preventDefault(); this.step(by); }
      else if (e.key === 'Escape' && this.key) { e.preventDefault(); e.stopPropagation(); this.hide(); }
    });
    canvas.addEventListener('focus', () => { if (canvas.matches(':focus-visible') && this.ready()) this.step('first'); });
    canvas.addEventListener('blur', () => { if (this.how === 'keys') this.hide(); });
  }

  ready() { return Boolean(this.scene.state) && this.allowed() && this.scene.mode === 'play' && !this.scene.cover && !this.scene.environment.meridian.landing; }

  /** Was gerade dasteht und einen Text hat */
  all() { return props(this.scene).filter(([key]) => key && this.entry(key)); }

  /** Name und Text, soweit man im Spiel ist */
  entry(key) { const now = Math.min(this.scene.environment.meridian.chapter, 23); return this.texts[key]?.findLast(([from]) => from <= now); }

  /** Welches Ding liegt unter dem Punkt? Trifft der Strahl nichts, zählt auch, was knapp daneben steht */
  at(x, y, kind = 'mouse', stay = 0) {
    const { scene } = this; if (scene.cellAt(x, y) || covered(scene.canvas, x, y)) return null;
    const list = this.all(), meshes = list.flatMap(([, m]) => m), pad = Math.max(NEAR[kind] ?? 10, stay);
    const rings = kind === 'touch' ? [pad / 4, pad / 2, pad * 3 / 4, pad] : [pad];   // von innen nach außen und versetzt, sonst liegt eine dünne Kette unter dem Finger zwischen zwei Strahlen
    for (let i = -1; i < 8 * rings.length; i++) {
      const a = (i + (i >> 3) % 2 / 2) * Math.PI / 4, r = i < 0 ? 0 : rings[i >> 3];
      spot.set((x + Math.cos(a) * r) / scene.width * 2 - 1, 1 - (y + Math.sin(a) * r) / scene.height * 2); ray.setFromCamera(spot, scene.camera);
      const hit = ray.intersectObjects(meshes, false)[0];
      if (hit) return list.find(([, m]) => m.includes(hit.object))[0];
    }
    return null;
  }

  /** Mitte eines Dings auf dem Bildschirm */
  middle(meshes) {
    box.makeEmpty();
    for (const mesh of meshes) { mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox(); box.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)); }
    box.getCenter(v).project(this.scene.camera);
    return [(v.x + 1) / 2 * this.scene.width, (1 - v.y) / 2 * this.scene.height, v.z];
  }

  /** Alles, was man gerade sieht, von links nach rechts: [Schlüssel, x, y] */
  tour() {
    const { width, height } = this.scene, top = this.top();
    return this.all().map(([key, meshes]) => [key, ...this.middle(meshes)]).filter(([, x, y, z]) => z < 1 && x > 24 && x < width - 24 && y > top - 30 && y < height - 40 && !this.scene.cellAt(x, y)).sort((a, b) => a[1] - b[1]);
  }

  step(by) {
    const list = this.tour(); if (!list.length) return;
    const i = list.findIndex(([key]) => key === this.key), next = by === 'first' ? 0 : by === 'last' ? list.length - 1 : i < 0 ? 0 : (i + by + list.length) % list.length;
    this.show(...list[next].slice(0, 3), 'keys');
  }

  tap(x, y, kind) { const key = this.at(x, y, kind); if (key && !(key === this.key && this.how === 'tap')) this.show(key, x, y, 'tap'); else this.hide(); }

  show(key, x, y, how) {
    const [, name, text] = this.entry(key), fresh = this.key !== key; Object.assign(this, { key, how, shown: performance.now() });
    this.title.textContent = name; this.text.textContent = text;
    this.card.hidden = false; this.card.dataset.key = key;
    this.point = [x, y]; this.place();
    if (fresh && !this.scene.reduced) this.card.animate([{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }], { duration: 160, easing: 'ease-out' });
    this.onShow?.(key);
  }

  /** Neben dem Ding, nie darauf und nie unter den Schildern oder dem Editor */
  place() {
    const { card, scene, point: [x, y] } = this, w = card.offsetWidth, h = card.offsetHeight, gap = 26, left = x + gap + w < scene.width - 14 ? x + gap : x - gap - w;
    card.style.transform = `translate(${Math.round(Math.max(14, Math.min(left, scene.width - w - 14)))}px, ${Math.round(Math.max(this.top() + 6, Math.min(y - h * 0.35, scene.height - h - 14)))}px)`;
    this.pin.hidden = this.how === 'hover'; this.pin.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  hide() { if (!this.key) return; this.key = this.over = null; this.card.hidden = this.pin.hidden = true; delete this.card.dataset.key; }

  frame(now) {
    const { scene, mouse } = this;
    if (!this.ready()) { this.hide(); if (scene.canvas.style.cursor) scene.canvas.style.cursor = ''; return; }
    if (this.key && !this.entry(this.key)) this.hide();
    if (this.how === 'tap' && this.key && now - this.shown > STAY) this.hide();
    if (this.how === 'keys' && this.key) { const mine = this.tour().find(([key]) => key === this.key); if (mine) { this.point = [mine[1], mine[2]]; this.place(); } else this.hide(); }
    if (!mouse || mouse.kind === 'touch' || mouse.held) { if (this.key && this.how === 'hover') this.hide(); this.over = null; return; }
    if (this.key && this.how === 'hover' && covered(scene.canvas, mouse.x, mouse.y)) { this.hide(); scene.canvas.style.cursor = ''; return; }   // eine Meldung hat sich davorgeschoben
    if (now - this.last < PROBE) return;
    if (this.moved > this.last || now - this.last > 700) {
      const key = this.at(mouse.x, mouse.y, mouse.kind, this.key && this.how === 'hover' ? 18 : 0); this.last = now;   // steht er schon da, flackert er am Rand nicht
      if (key !== this.over) { this.over = key; this.since = now; }
      scene.canvas.style.cursor = key ? 'help' : '';
    }
    if (this.over && this.over !== this.key && now - this.since > HOLD && now - this.moved < 4000) this.show(this.over, mouse.x, mouse.y, 'hover');
    else if (!this.over && this.key && this.how === 'hover' && now - this.since > 120) this.hide();
  }
}
