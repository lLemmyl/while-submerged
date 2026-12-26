// Spielt die Klänge aus foley.js. Ausgerechnet werden sie nebenher in einem Worker, das dauert ein paar Sekunden. Solange einer fehlt, bleibt es an seiner Stelle still.
const made = {}, wanted = new Set(), waiting = [], always = new Set();
let worker, busy = false;

async function next() {
  if (busy || !waiting.length) return;
  busy = true;
  const name = waiting.shift();
  try {
    made[name] = await new Promise((done, fail) => {
      worker ??= new Worker(new URL('./foley.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => done(data); worker.onerror = fail; worker.postMessage(name);
    });
  } catch {   // ohne Worker rechnet die Seite selbst, zwischendurch kommt sie zu Atem
    worker = null; await new Promise((go) => setTimeout(go, 30));
    try { made[name] = (await import('./foley.js')).render(name); } catch { wanted.delete(name); }
  }
  busy = false; next();
  if (!busy) { worker?.terminate(); worker = null; }   // alles fertig, der Speicher wird frei
}
/** Diese Klänge werden bald gebraucht. first: vor allen anderen, stay: Sie bleiben, solange das Spiel läuft */
export function prepare(names, first = false, stay = false) {
  if (stay) for (const name of names) always.add(name);
  const fresh = names.filter((name) => !wanted.has(name) || first && waiting.includes(name));
  for (const name of fresh) { wanted.add(name); const i = waiting.indexOf(name); if (i >= 0) waiting.splice(i, 1); }
  if (first) waiting.unshift(...fresh); else waiting.push(...fresh);
  next();
}
export const ready = (names) => names.every((name) => made[name]);
/** Was nur der Film brauchte, muss danach keinen Speicher mehr belegen */
export function forget(names) { for (const name of names) if (!always.has(name)) { delete made[name]; wanted.delete(name); } }

export class Kit {
  constructor(context) { this.ctx = context; this.buffers = {}; }

  buffer(name) {
    const m = made[name];
    if (!m) { delete this.buffers[name]; return null; }
    if (this.buffers[name]) return this.buffers[name];
    const b = this.ctx.createBuffer(m.channels.length, m.channels[0].length, m.rate);
    m.channels.forEach((d, i) => b.copyToChannel(d, i));
    return this.buffers[name] = b;
  }

  /** Spielt einen Klang ab.
   *  to: wohin, hall und wet: wie viel davon in den Raum geht, at: in wie vielen Sekunden, rate: schneller und höher, note: Tonhöhe statt rate,
   *  cut: dumpfer ab dieser Frequenz, floor: ohne alles darunter, attack, hold, release: Hüllkurve (hold fehlt: bis der Klang von selbst endet) */
  play(name, { to, hall, wet = 0, at = 0, level = 1, rate = 1, note, pan = 0, cut = 0, low = 0, attack = 0, hold, release = 0.4, offset = 0, bend = 0 }) {
    const buffer = this.buffer(name);
    if (!buffer) return null;
    const c = this.ctx, t = c.currentTime + at, source = c.createBufferSource(), gain = c.createGain();
    source.buffer = buffer; source.loop = Boolean(made[name].loop);
    source.playbackRate.setValueAtTime(note === undefined ? rate : 2 ** ((note - made[name].note) / 12) * rate, t);
    if (bend) source.playbackRate.exponentialRampToValueAtTime(source.playbackRate.value * bend, t + (hold ?? buffer.duration));
    let last = source;
    for (const [type, f] of [['lowpass', cut], ['highpass', low]]) if (f) { const filter = c.createBiquadFilter(); filter.type = type; filter.frequency.value = f; filter.Q.value = 0.5; last = last.connect(filter); }
    last = last.connect(gain);
    if (pan) { const side = c.createStereoPanner(); side.pan.value = pan; last = last.connect(side); }
    last.connect(to);
    if (wet && hall) { const send = c.createGain(); send.gain.value = wet; last.connect(send).connect(hall); }
    if (attack) { gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(level, t + attack); } else gain.gain.setValueAtTime(level, t);
    source.start(t, offset % buffer.duration);
    if (hold !== undefined) { const end = t + Math.max(attack, hold); gain.gain.setValueAtTime(level, end); gain.gain.setTargetAtTime(0, end, release / 4); source.stop(end + release * 1.6); }
    return { source, gain };
  }

  /** Ein Klang, der ständig läuft und dessen Lautstärke und Farbe man führt: set(level, cut) */
  bed(name, { to, type = 'lowpass', cut = 18000, q = 0.5, pan = 0, rate = 1 }) {
    const buffer = this.buffer(name);
    if (!buffer) return null;
    const c = this.ctx, source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain(), side = c.createStereoPanner();
    source.buffer = buffer; source.loop = true; source.playbackRate.value = rate; filter.type = type; filter.frequency.value = cut; filter.Q.value = q; gain.gain.value = 0; side.pan.value = pan;
    source.connect(filter).connect(gain).connect(side).connect(to); source.start(0, buffer.duration * 0.37);
    const now = [0, cut, rate], params = [gain.gain, filter.frequency, source.playbackRate], least = [0.004, 0, 0];
    // Nur was sich hörbar ändert, geht an die Tonausgabe weiter
    return { source, filter, gain, side, set(...values) { const [level, f, soon = 0.09, speed] = values; [level, f, speed].forEach((v, i) => { if (v !== undefined && Math.abs(v - now[i]) > Math.max(least[i], now[i] * 0.03) || i === 0 && !v && now[0]) { now[i] = v; params[i].setTargetAtTime(v, c.currentTime, soon); } }); } };
  }
}
