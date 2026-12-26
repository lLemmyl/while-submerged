// Der Anfang der Geschichte, ein Film vor dem ersten Logbuch-Eintrag: Vor sechzig Jahren sinkt in einer Sturmnacht ein
// U-Boot (storm.js), kommt am Grund zur Ruhe, und das Meer überwächst es im Zeitraffer. Dann kommt das eigene kleine Boot, das
// nach ihm sucht. Dicht davor fällt der Strom aus, es sackt ab. Alles wird dunkel, nur die Lichter der Drohne gehen an, sie schwimmt auf ihr Feld, und genau dort beginnt das Spiel.
// Die Zeit s läuft in Sekunden seit dem Anfang. Worte und Blenden liegen in main.js, siehe opening().
import * as T from '../vendor/three.js';
import { uniforms } from './shaders.js';
import { bolt, BOLTS, LIP, SHOTS, STORM, Storm } from './storm.js';

/** Wann welcher Abschnitt anfängt. dark: Das Licht des eigenen Boots geht aus, wake: Die Drohne schaltet sich ein */
export const CUT = { ...SHOTS, sink: STORM, ground: 43.6, years: 51.4, boat: 63.6, fail: 69.4, dark: 74.8, wake: 77.4, home: 79.6, end: 85.2 };
/** „Weniger Bewegung“: lauter Standbilder an diesen Stellen, je SHOWN Sekunden, dazwischen wird abgeblendet */
export const STILLS = [4.1, 25.0, 48.6, 62.6, 68.0, 73.6, 79.2], SHOWN = 4.2;
const TOUCH = CUT.sink + 10.2, FALL = CUT.fail + 2.1;   // da setzen die beiden auf
/** Was gesagt wird, gehört zu dem, was man gerade sieht: von, bis. Die Worte stehen in main.js, siehe filmTexts() */
export const SAID = { storm: [CUT.wide, CUT.bow - 1.2], wave: [CUT.inside + 0.8, CUT.wave - 0.3], call: [CUT.after + 1.2, CUT.sink - 1.4], rest: [TOUCH - 1.6, CUT.years - 0.4], years: [CUT.years + 1.6, CUT.boat - 1.6], search: [CUT.boat + 1.1, CUT.fail + 0.2], fail: [CUT.fail + 0.8, CUT.dark - 0.2], dark: [CUT.dark + 0.9, CUT.home - 0.5], drone: [CUT.home + 0.5, CUT.end - 0.6] };
/** Und was man hört: Sekunde, Klang, Stärke. Der Donner kommt je nach Entfernung später, unter Wasser nur noch dumpf */
export const HEARD = [[CUT.wide, 'storm'], [CUT.bow, 'bow'], [CUT.inside, 'inside'], [CUT.wave, 'rise'], [LIP, 'lip'], [LIP + 1.6, 'wave'], [CUT.after, 'after'], [CUT.after + 2.2, 'call'], [CUT.sink, 'under'], [TOUCH, 'ground'], [CUT.years + 0.2, 'years'], [CUT.boat, 'boat'], [CUT.fail, 'fail'], [FALL, 'crash'], [CUT.dark, 'dark'], [CUT.wake, 'wake'], [CUT.home, 'home'],
  ...BOLTS.map(([at, light, , near]) => [at + (near ? 0.55 : 1.6), 'thunder', (at < CUT.sink ? light * (near ? 1 : 0.6) : light * 0.3)])].sort((a, b) => a[0] - b[0]);
const CRAWL = 0.125, ENOUGH = 2.5;   // Bilder, die länger als CRAWL Sekunden brauchen, ruckeln. Kommen sie ENOUGH Sekunden lang, geht es mit Standbildern weiter
const smooth = T.MathUtils.smoothstep, soft = T.MathUtils.smootherstep, lerp = T.MathUtils.lerp, clamp = T.MathUtils.clamp, V = () => new T.Vector3();
const v = V(), w = V(), look = V(), tint = new T.Color(), either = () => Math.random() - 0.5;

export class Prologue {
  constructor(scene) {
    this.scene = scene;
    this.storm = scene.storm ?? new Storm(scene.renderer);
    scene.storm = null;
    this.s = 0;
    this.active = false;
    this.lights = []; this.cones = []; this.power = scene.lamp.intensity; this.tiles = true;
  }

  /** Baut alles auf und übersetzt die Shader, damit gleich nichts ruckelt */
  async prepare() {
    const { scene } = this, m = scene.environment.meridian;
    if (m.chapter === null) m.set(scene.chapter ?? 0);
    m.finish();
    this.grown = m.old();                    // Tang und Krusten am Rumpf wachsen erst im Zeitraffer
    for (const mesh of this.grown) mesh.visible = false;
    m.propeller.visible = true;
    this.storm.moor(m);
    this.skiff = m.loose();
    await scene.compile(scene.level, this.storm.scene, this.storm.camera);
    m.show();
  }

  /** calm: „Weniger Bewegung“ */
  begin(calm) {
    const { scene } = this, { environment: env, drones } = scene, m = env.meridian, d = drones.get(0);
    Object.assign(this, { active: true, s: 0, calm, shown: 0, crawl: 0, hit: false, thud: false, lost: false, tiles: false });
    m.tones.forEach((tone) => { tone.now = tone.goal = 1; });
    for (const mesh of this.grown) mesh.visible = true;
    this.past(0);
    m.lamps.uTone.value.fill(1);
    scene.wonders.settle('noon');            // im Film gilt seine eigene Tageszeit
    this.skiff.group.visible = false;
    env.traces.group.visible = false;
    d.body.traverse((o) => { if (o.material?.isMeshBasicMaterial && !this.lights.some(([m]) => m === o.material)) this.lights.push([o.material, o.material.color.clone()]); });
    this.cones = d.body.children.filter((o) => o.material?.isShaderMaterial && o.material.blending === T.AdditiveBlending);
    this.power = scene.lamp.intensity;
    scene.births.fill(Infinity);             // das Feld steigt erst am Ende aus dem Sand
    scene.intro = 0;
    this.advance(0);
  }

  /** Eine Bildzeit weiter. Danach weiß die Scene, ob sie Sturm oder Meeresgrund zeichnet */
  advance(dt) {
    this.crawl = Math.max(0, this.crawl + (dt > CRAWL ? dt : -dt));
    if (!this.calm && this.crawl > ENOUGH) {   // zu langsam für einen Film: lieber ruhige Bilder als Ruckeln
      const next = STILLS.findIndex((at) => at >= this.s);
      this.calm = true; this.shown = (next < 0 ? STILLS.length : next) * SHOWN;
    }
    if (this.calm) {
      this.shown += Math.min(dt, 1.5);
      this.s = STILLS[Math.min(STILLS.length - 1, Math.floor(this.shown / SHOWN))];
      if (this.shown > STILLS.length * SHOWN) this.s = CUT.end;
    } else this.s = Math.min(CUT.end, this.s + Math.min(dt, 0.25));
    this.storm.clock = this.s; this.storm.calm = this.calm;
    this.scene.above = this.s < CUT.sink ? this.storm : null;
    this.scene.environment.meridian.look.uWet.value = Number(Boolean(this.scene.above));
    if (this.s > CUT.dark + 1.6) this.scene.wonders.settle(null);   // es ist dunkel, da fällt der Wechsel zur echten Uhrzeit nicht auf
  }

  get over() { return this.s >= CUT.end; }
  /** Wie viele Jahre es her ist, für die Schrift im Zeitraffer */
  get years() { return Math.round(60 * (1 - soft(this.s, CUT.years + 1.3, CUT.boat - 1.2))); }
  /** 0 bis 1: wie weit der Zeitraffer ist */
  get grow() { return smooth(this.s, CUT.years + 0.9, CUT.boat - 0.9); }

  /** 0 bis 1: wie weit der Rahmen des Feldes schon aus dem Sand gestiegen ist */
  get field() { return this.calm ? 0 : soft(this.s, CUT.home + 0.5, CUT.home + 2.1); }

  /** Aussehen des Rumpfs: k = 0 neu, 1 so, wie man ihn findet */
  past(k) {
    const { look: l } = this.scene.environment.meridian;
    l.uMoss.value = soft(k, 0.30, 1); l.uRust.value = smooth(k, 0.05, 0.8); l.uPaint.value = 1; l.uFray.value = smooth(k, 0.08, 0.92); l.uName.value = 1 - smooth(k, 0.12, 0.62); l.uFlood.value = 0;
  }

  /** Die Kamera. Erst am Grund auf das sinkende Boot, dann langsam herum zu dem Platz, an dem das eigene landet, zuletzt in die gewohnte Ansicht */
  film(z, aspect, eye, goal) {
    const { s } = this, m = this.scene.environment.meridian, far = Math.max(1, 1.45 / aspect);
    this.along ??= V().set(Math.cos(m.turn), 0, -Math.sin(m.turn)); this.out ??= V().set(Math.sin(m.turn), 0, Math.cos(m.turn));
    const { along, out } = this, home = w.set(m.x, m.ground, m.z).clone(), y = this.drop();
    const at = (a, o, h, base = home) => v.copy(base).addScaledVector(along, a).addScaledVector(out, o).setY(home.y + h).clone();
    const down = smooth(s, CUT.ground, TOUCH + 0.4), turn = soft(s, CUT.years - 0.6, CUT.boat + 0.8), close = soft(s, CUT.fail - 0.9, CUT.dark + 1.2), back = soft(s, CUT.home, CUT.end - 0.2);
    const shake = 0.05 * Math.exp(-Math.max(0, s - TOUCH) * 2.2) * Number(s > TOUCH) + 0.045 * Math.exp(-Math.max(0, s - FALL) * 2.6) * Number(s > FALL);
    const from = at(5.4 - 1.2 * down, 7.6 * far, 0.35 + 0.35 * down).lerp(at(6.6, 8.6 * far, 1.7), turn), to = at(-0.4, 0, y * (0.92 - 0.14 * down) + 0.7).lerp(at(1.7, 1.0, 0.45 + 0.75 * smooth(s, CUT.boat - 2, CUT.boat) * (1 - smooth(s, CUT.fail, FALL))), turn);
    const boat = this.skiff.home, near = v.set(boat.x + 2.7 * Math.max(1, far * 0.8), boat.y + 1.25, boat.z + 4.3 * far).clone();
    from.lerp(near, close); to.lerp(v.set(boat.x - 0.15, boat.y + 0.62, boat.z), close);
    from.x += Math.sin(s * 37) * shake; from.y += Math.sin(s * 43 + 1) * shake;
    if (s < CUT.ground) {   // von unten: Sie fällt aus dem Gewitterlicht, an uns vorbei und hinab ins Dunkle
      const u = clamp((s - CUT.sink) / (CUT.ground - CUT.sink), 0, 1); from.copy(at(2.9 - 0.8 * u, 4.9 * far, 9.6 - 1.5 * u)); to.copy(at(-0.16 * y * 0.4 + 0.2, 0, y + 0.35 - 0.5 * u));
    }
    if (s > CUT.home) { const d = this.scene.drones.get(0).group.position; to.lerp(v.copy(d).divideScalar(z), smooth(s, CUT.home, CUT.home + 1.4) * 0.8); }   // der Blick folgt der Drohne
    eye.lerp(from.multiplyScalar(z), 1 - back); goal.lerp(to.multiplyScalar(z), 1 - back);
    return 1 - back;
  }

  /** Höhe über ihrem Platz, während sie sinkt */
  drop() { const u = clamp((TOUCH - this.s) / (TOUCH - CUT.sink), 0, 1); return 19 * u ** 1.12; }

  /** Nach allem anderen, was die Umgebung in diesem Bild tut */
  update(dt, z, time) {
    const { s, scene, calm } = this, { environment: env, sun, sky, ascent } = scene, m = env.meridian, { boat } = m;
    if (this.scene.above) return;
    const many = (rate) => { const n = rate * dt; return Math.floor(n) + Number(Math.random() < n % 1); };

    // --- Das alte Boot: taumelt herab, setzt mit dem Heck zuerst auf und legt sich dann zur Seite
    const y = this.drop(), rest = smooth(s, TOUCH, TOUCH + 1.6), tilt = m.now.tilt, u = clamp((s - CUT.sink) / (TOUCH - CUT.sink), 0, 1), shudder = calm ? 0 : Math.exp(-Math.max(0, s - TOUCH) * 3) * Number(s > TOUCH) * 0.02;
    boat.position.set(m.x + this.along.x * -y * 0.16, m.ground + 0.12 * (1 - tilt) + y, m.z + this.along.z * -y * 0.16);
    boat.rotation.set(lerp(0.30 * Math.sin(u * 7) * (1 - u * 0.4) + 0.12, -0.16 * tilt, rest) + Math.sin(s * 61) * shudder, m.turn, lerp(0.34 * (1 - u) + 0.13 + 0.05 * Math.sin(u * 9), 0.09 * tilt, rest) + Math.sin(s * 53) * shudder);
    boat.updateMatrixWorld();
    // Beide Boote verdrängen Wasser: Kein Tier ist da, wo sie gerade hindurchfahren
    env.movers = [{ at: boat.position.toArray(), r: [3.9, 1.4 + 1.2 * (1 - rest), 1.5], turn: m.turn, k: Number(s < CUT.years + 2) }];
    m.propeller.visible = true; m.propeller.rotation.x = -time * 0.7 * (1 - rest);
    const age = this.grow; this.past(age);
    for (const [i, mesh] of this.grown.entries()) mesh.scale.setScalar(Math.max(0.001, soft(age, 0.28 + i * 0.2, 0.75 + i * 0.2)));
    env.past = -1 + age * 1.0;   // das Riff: am Anfang leer, am Ende wie im ersten Abschnitt
    const local = (x, y_, z_) => boat.localToWorld(w.set(x, y_, z_));
    if (!calm && s < CUT.years + 1) {
      for (let i = many(190 * (1 - smooth(s, TOUCH - 1, TOUCH + 2.5) * 0.85)); i--;) ascent.bubble(local(-2.6 + Math.random() * 5.2, 0.4 + Math.random() * 0.4, either() * 1.0), 0.14 * z, 0.050 * z, z);
      for (let i = many(120 * smooth(s, TOUCH, TOUCH + 0.2) * (1 - smooth(s, TOUCH + 0.8, TOUCH + 1.8))); i--;) ascent.bubble(local(0.45 + either() * 0.5, 1.4, either() * 0.4), 0.10 * z, 0.075 * z, z);
    }
    if (!this.hit && s >= TOUCH) { this.hit = true; if (!calm) { for (const [a, r] of [[-2.2, 0.9], [-0.7, 1.1], [0.9, 1.1], [2.4, 0.8]]) scene.dust(m.x + this.along.x * a, env.height(m.x + this.along.x * a, m.z + this.along.z * a) + 0.1, m.z + this.along.z * a, r, 90, z); } }
    // Ein Bullauge nach dem anderen wird dunkel: Ihr Strom geht zu Ende
    m.tones.forEach((tone, i) => { const off = CUT.years + 0.5 + [1.4, 0.5, 0, 2.2, 0.9][i] * 0.62, shiver = s > TOUCH && s < TOUCH + 0.7 || s > off - 0.35 ? 0.35 + 0.65 * Math.abs(Math.sin(s * 11 + i)) : 1; tone.now = tone.goal = s < off ? shiver : 0; m.lamps.uTone.value[i] = tone.now; });

    // --- Das eigene Boot
    const { group, home, lamps, beam, cabin, turn, props, crash } = this.skiff, on = s >= CUT.boat - 0.05, near = clamp((s - CUT.boat) / (CUT.fail - CUT.boat), 0, 1), way = 1 - (1 - near) ** 1.7, drop = clamp((s - CUT.fail) / (FALL - CUT.fail), 0, 1), still = smooth(s, FALL, FALL + 1.1), loose = smooth(s, CUT.fail, CUT.fail + 0.9);
    group.visible = on || calm && s > CUT.boat;
    // Es sucht mit seinen Scheinwerfern am alten Rumpf entlang. Dann ist der Strom weg, und es fällt
    const a = -6.4 * (1 - way) - 0.35 * (1 - drop), high = lerp(3.0, 2.0, way) + 0.07 * Math.sin(s * 1.9), o = 0.5 * (1 - way);
    group.position.set(home.x + this.along.x * a + this.out.x * o, home.y + high * (1 - drop * drop), home.z + this.along.z * a + this.out.z * o);
    group.rotation.set(lerp(lerp(0.05 * Math.sin(s * 1.6), 0.30 * Math.sin((s - CUT.fail) * 2.4), loose), this.skiff.lean[0], still), turn + 0.45 * (1 - way) + 0.34 * (1 - drop), lerp(lerp(-0.10, -0.30, loose), this.skiff.lean[1], still), 'YXZ');
    group.updateMatrixWorld();
    env.movers.push({ at: [group.position.x, group.position.y + 0.7, group.position.z], r: [1.6, 1.15, 1.15], turn, k: Number(group.visible) });
    // Die Propeller laufen schnell, solange es zügig fährt, und nach dem Stromausfall langsam aus. Beim Aufprall verbeult das Blech
    const push = s < CUT.boat ? 0 : s < CUT.fail ? 11 + 19 * (1 - near) ** 0.7 : 11 * Math.exp(-(s - CUT.fail) * 1.5) * (1 - smooth(s, FALL - 0.5, FALL));
    if (!calm) props.forEach((prop, i) => { prop.rotation.x += (i ? 1 : -1) * push * Math.min(dt, 0.05); });
    crash.value = smooth(s, FALL, FALL + 0.12);
    const sick = s > CUT.fail ? (0.12 + 0.60 * Number(Math.sin(s * 9.5) + Math.sin(s * 5.7) > 0.1)) * lerp(1, 0.55, drop) : 1, glow = (calm ? 1 : sick) * (1 - smooth(s, CUT.dark, CUT.dark + 0.9));   // flackert langsam, nie als Blitz
    lamps.color.setRGB(1.25 * glow + 0.012, 1.15 * glow + 0.016, 1.0 * glow + 0.018); cabin.value = glow; beam.material.uniforms.uPower.value = glow ** 1.5; beam.visible = glow > 0.02;
    if (on && !calm && s < CUT.dark) for (let i = many(s < CUT.fail ? 26 : s < FALL + 0.5 ? 150 : 34); i--;) ascent.bubble(group.localToWorld(w.set(-0.9 + either() * 0.5, 0.7, either() * 0.5)), 0.08 * z, 0.036 * z, z);
    if (on && !calm) for (let i = many(push * 2.6); i--;) {   // zwei Fahnen kleiner Bläschen, die sich hinter den Propellern aufdrehen
      const side = Math.random() < 0.5 ? 0 : 1, back = Math.random() ** 1.6 * 0.9, a = Math.random() * 6.28, r = 0.10 + back * 0.12, [px, py, pz] = props[side].position.toArray();
      ascent.bubble(group.localToWorld(w.set(px - 0.12 - back, py + Math.cos(a) * r, pz + Math.sin(a) * r)), 0.035 * z, 0.017 * z, z);
    }
    if (!this.thud && s >= FALL) { this.thud = true; if (!calm) { scene.dust(home.x, home.y - 0.3, home.z, 0.9, 130, z); scene.dust(home.x + 0.7, home.y - 0.3, home.z, 0.6, 60, z); } }

    // --- Licht: Sturmnacht, dann ziehen Tage und Jahre vorbei, zuletzt ist es ganz dunkel und wird mit der Drohne wieder hell
    const [flash] = bolt(s, calm), night = 1 - smooth(s, CUT.years, CUT.years + 1.6), days = smooth(s, CUT.years + 1, CUT.years + 2) * (1 - smooth(s, CUT.boat - 1.4, CUT.boat - 0.4)), dusk = smooth(s, CUT.boat - 0.6, CUT.boat + 0.8);
    const wave = calm ? 1 : 0.80 + 0.30 * Math.sin(s * 5.2), black = smooth(s, CUT.dark + 0.1, CUT.dark + 1.5) * (1 - soft(s, CUT.home + 0.2, CUT.end - 0.3));
    const level = lerp(lerp(1, 0.24 + 1.6 * flash, night), wave, days) * lerp(1, 0.52, dusk * (1 - smooth(s, CUT.home + 0.5, CUT.end))) * (1 - 0.985 * black);
    sun.color.multiplyScalar(level); sky.color.multiplyScalar(Math.max(level, 0.012)); scene.scene.environmentIntensity *= Math.max(level, 0.012);
    scene.scene.fog.color.multiplyScalar(Math.max(0.02, level ** 0.8)); scene.post.shared.uBeam.value.multiplyScalar(level); env.snowMaterial.uniforms.uTint.value.multiplyScalar(Math.max(0.05, level));
    uniforms.uGlow.value *= 1 - 0.985 * black; uniforms.uCaustics.value = 1 - black; uniforms.uDim.value = Math.max(0.012, level);
    for (const j of env.jellyList) j.g.visible &&= black < 0.4;
    if (days > 0 && !calm) uniforms.uTime.value += dt * 5.5 * days;   // Tang und Schwärme jagen im Zeitraffer vorbei
    const { r, g, b } = scene.scene.fog.color; env.skyMesh.material.uniforms.uWater.value.set(r, g, b);
    // Über dem sinkenden Boot liegt die aufgewühlte Oberfläche
    ascent.ceiling.visible = s < CUT.years + 0.2; ascent.bubbles.points.visible = true;
    if (ascent.ceiling.visible) { const l = ascent.look; l.uSize.value = z; l.uDensity.value = scene.scene.fog.density; l.uWater.value.set(r, g, b); l.uStorm.value = 1; l.uBolt.value = flash; l.uBoat.value.set(boat.position.x * z, boat.position.z * z, 0.7 * (1 - u)); ascent.ceiling.position.y = (m.ground + 21) * z; }
    ascent.bubbles.update(dt);
    this.drone(z, time, dt);
  }

  /** Die Drohne reitet auf dem Dach des Boots mit herunter. Wenn alles dunkel ist, gehen ihre Lichter an, und sie schwimmt auf ihr Feld */
  drone(z, time, dt) {
    const { s, scene, calm } = this, d = scene.drones.get(0), g = d.group, { group, turn } = this.skiff, go = soft(s, CUT.home, CUT.end - 1.2);
    const blink = calm ? Number(s > CUT.wake) : s < CUT.wake ? 0 : s < CUT.wake + 0.12 ? 0.55 : s < CUT.wake + 0.42 ? 0.05 : smooth(s, CUT.wake + 0.42, CUT.wake + 0.75);
    for (const [material, color] of this.lights) material.color.copy(color).multiplyScalar(0.012 + 0.988 * blink);
    for (const cone of this.cones) cone.visible = blink > 0.3;
    uniforms.uWake.value = smooth(s, CUT.wake + 0.5, CUT.wake + 1.25);   // die Lampe vorn geht an, eine LED nach der anderen
    scene.lamp.intensity = this.power * blink;
    if (s < CUT.end) {
      const seat = group.localToWorld(w.set(-0.42, 1.14, 0)), own = v.copy(g.position), size = 0.80 * z, yaw = turn + 1.5708 - 0.0;
      const spin = Math.atan2(Math.sin(d.yaw - yaw), Math.cos(d.yaw - yaw)), wake = smooth(s, CUT.wake + 0.5, CUT.home + 0.4);
      g.position.lerpVectors(seat, own, go); g.position.y += Math.sin(Math.PI * go) * 0.9 * z + 0.10 * z * wake * (1 - go);
      const lookout = Math.sin((s - CUT.wake - 0.6) * 1.9) * 0.55 * wake * (1 - go);   // schaut sich einmal um
      g.rotation.set(group.rotation.x * (1 - wake), yaw + spin * go + lookout, 0, 'YXZ');
      const lean = group.rotation.z * (1 - wake); d.body.rotation.x = -lean + 0.16 * Math.sin(Math.PI * go);
      g.scale.setScalar(lerp(size, 1, go));
      g.visible = this.skiff.group.visible;
      d.propeller.rotation.z += dt * 26 * wake;
      d.mark.visible = false;
      const f = g.rotation.y; scene.lamp.position.copy(g.position).add(w.set(Math.sin(f) * 0.42 * z, 0.10, Math.cos(f) * 0.42 * z)); scene.lamp.target.position.set(g.position.x + Math.sin(f) * 1.6, 0, g.position.z + Math.cos(f) * 1.6);
      if (go > 0.02 && go < 0.97 && Math.random() < dt * 40) this.scene.ascent.bubble(v.copy(g.position).addScaledVector(w.set(-Math.sin(f), 0, -Math.cos(f)), 0.45 * z), 0.10 * z, 0.030 * z, z);
    }
    if (!this.tiles && s > CUT.home + 0.9) { this.tiles = true; const now = performance.now() / 1000, n = scene.state.size; scene.environment.traces.group.visible = true; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) scene.births[y * n + x] = calm ? now - 10 : now + Math.hypot(x, y) * 0.32; }
  }

  /** Räumt auf. Danach ist alles so, als hätte es den Film nicht gegeben */
  end() {
    if (!this.grown) return;
    const { scene } = this, { environment: env } = scene, m = env.meridian, d = scene.drones.get(0), now = performance.now() / 1000;
    this.active = false;
    scene.above = null;
    scene.wonders.fixed = null;              // übersprungen: Das Licht geht weich in die echte Tageszeit über
    for (const [material, color] of this.lights) material.color.copy(color);
    for (const cone of this.cones) cone.visible = true;
    uniforms.uWake.value = uniforms.uCaustics.value = uniforms.uDim.value = 1;
    scene.lamp.intensity = this.power;
    if (!this.tiles) for (let i = 0; i < scene.state.size ** 2; i++) scene.births[i] = now - 10;
    if (d) { d.group.visible = true; d.group.rotation.set(0, d.yaw, 0, 'XYZ'); d.body.rotation.x = 0; }
    env.past = null; env.traces.group.visible = true; env.movers = [];
    m.look.uFray.value = 0;
    this.skiff.done();
    m.young(this.grown);
    m.show();
    m.tones.forEach((tone) => { tone.now = tone.goal; });
    const { ascent } = scene; ascent.look.uStorm.value = ascent.look.uBolt.value = 0; ascent.ceiling.visible = ascent.bubbles.points.visible = false; ascent.bubbles.data.fill(0);
    scene.surroundings.apply();
    this.storm.done();
  }
}
