// Spielt die Klänge. Von vielen gibt es echte Aufnahmen (web/sounds/, gebaut mit richpack/sounds.py), die übrigen rechnet foley.js nebenher in einem Worker aus.
// Lässt sich eine Aufnahme nicht laden oder kann der Browser kein MP3, springt der gerechnete Klang ein. Solange einer fehlt, bleibt es an seiner Stelle still.
const made = {}, wanted = new Set(), waiting = [], always = new Set();
let worker, busy = false, book, decoder;

/** Die Aufnahmen zu einem Klang: { parts: [{ buffer, gain, note, loop }] }. Instrumente haben mehrere Tonhöhen, Geräusche mehrere Aufnahmen. „ore~2“ ist nur die zweite */
async function recorded(name) {
  const at = (file) => new URL(`../sounds/${file}`, import.meta.url);
  book ??= fetch(at('sounds.json')).then((r) => r.ok ? r.json() : {}, () => ({}));
  const [base, take] = name.split('~'), all = (await book)[base];
  if (!all) return null;
  decoder ??= new OfflineAudioContext(1, 1, 44100);
  const parts = await Promise.all((take ? [all[(take - 1) % all.length]] : all).map(async ({ file, gain, note, loop }) => {
    const r = await fetch(at(`${file}.mp3`)); if (!r.ok) throw new Error(file);
    return { buffer: await decoder.decodeAudioData(await r.arrayBuffer()), gain, note, loop };
  }));
  return { parts, turn: 0 };
}
const EDGE = 0.1;   // So viel läuft vor und nach einer Schleife weiter. MP3 verschiebt den Anfang um ein paar Millisekunden, das hört man so nicht

async function next() {
  if (busy || !waiting.length) return;
  busy = true;
  const name = waiting.shift();
  try { made[name] = await recorded(name); } catch { made[name] = null; }
  if (made[name]) { busy = false; if (!wanted.has(name)) delete made[name]; next(); return; }
  delete made[name];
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

  /** { buffer, gain, note, loop }: die Aufnahme, die der Tonhöhe am nächsten liegt, sonst reihum die nächste */
  part(name, note) {
    const m = made[name];
    if (!m) { delete this.buffers[name]; return null; }
    if (m.parts) return m.parts[0].note === undefined ? m.parts[m.turn++ % m.parts.length] : m.parts.reduce((a, b) => Math.abs(b.note - (note ?? 60)) < Math.abs(a.note - (note ?? 60)) ? b : a);
    return { buffer: this.buffer(name, m), gain: 1, note: m.note, loop: m.loop && 0 };
  }
  buffer(name, m) {
    if (this.buffers[name]) return this.buffers[name];
    const b = this.ctx.createBuffer(m.channels.length, m.channels[0].length, m.rate);
    m.channels.forEach((d, i) => b.copyToChannel(d, i));
    return this.buffers[name] = b;
  }

  /** Spielt einen Klang ab.
   *  to: wohin, hall und wet: wie viel davon in den Raum geht, at: in wie vielen Sekunden, rate: schneller und höher, note: Tonhöhe statt rate,
   *  cut: dumpfer ab dieser Frequenz, floor: ohne alles darunter, attack, hold, release: Hüllkurve (hold fehlt: bis der Klang von selbst endet) */
  play(name, { to, hall, wet = 0, at = 0, level = 1, rate = 1, note, pan = 0, cut = 0, low = 0, attack = 0, hold, release = 0.4, offset = 0, bend = 0 }) {
    const part = this.part(name, note);
    if (!part) return null;
    const { buffer, loop } = part, c = this.ctx, t = c.currentTime + at, source = c.createBufferSource(), gain = c.createGain();
    level *= part.gain; source.buffer = buffer; this.around(source, loop);
    source.playbackRate.setValueAtTime(note === undefined ? rate : 2 ** ((note - part.note) / 12) * rate, t);
    if (bend) source.playbackRate.exponentialRampToValueAtTime(source.playbackRate.value * bend, t + (hold ?? buffer.duration));
    let last = source;
    for (const [type, f] of [['lowpass', cut], ['highpass', low]]) if (f) { const filter = c.createBiquadFilter(); filter.type = type; filter.frequency.value = f; filter.Q.value = 0.5; last = last.connect(filter); }
    last = last.connect(gain);
    if (pan) { const side = c.createStereoPanner(); side.pan.value = pan; last = last.connect(side); }
    last.connect(to);
    if (wet && hall) { const send = c.createGain(); send.gain.value = wet; last.connect(send).connect(hall); }
    if (attack) { gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(level, t + attack); } else gain.gain.setValueAtTime(level, t);
    source.start(t, loop ? EDGE + offset % loop : offset % buffer.duration);
    if (hold !== undefined) { const end = t + Math.max(attack, hold); gain.gain.setValueAtTime(level, end); gain.gain.setTargetAtTime(0, end, release / 4); source.stop(end + release * 1.6); }
    return { source, gain };
  }

  /** loop: undefined einmal, 0 der ganze Klang immer wieder, sonst so viele Sekunden zwischen den beiden Rändern */
  around(source, loop) { if (loop === undefined) return; source.loop = true; if (loop) { source.loopStart = EDGE; source.loopEnd = EDGE + loop; } }

  /** Ein Klang, der ständig läuft und dessen Lautstärke und Farbe man führt: set(level, cut) */
  bed(name, { to, type = 'lowpass', cut = 18000, q = 0.5, pan = 0, rate = 1 }) {
    const part = this.part(name);
    if (!part) return null;
    const { buffer } = part, c = this.ctx, source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain(), side = c.createStereoPanner();
    source.buffer = buffer; this.around(source, part.loop ?? 0); source.playbackRate.value = rate; filter.type = type; filter.frequency.value = cut; filter.Q.value = q; gain.gain.value = 0; side.pan.value = pan;
    source.connect(filter).connect(gain).connect(side).connect(to); source.start(0, buffer.duration * 0.37);
    const now = [0, cut, rate], params = [gain.gain, filter.frequency, source.playbackRate], least = [0.004, 0, 0];
    // Nur was sich hörbar ändert, geht an die Tonausgabe weiter
    return { source, filter, gain, side, set(...values) { const [level, f, soon = 0.09, speed] = values; [level, f, speed].forEach((v, i) => { if (v !== undefined && Math.abs(v - now[i]) > Math.max(least[i], now[i] * 0.03) || i === 0 && !v && now[0]) { now[i] = v; params[i].setTargetAtTime(i ? v : v * part.gain, c.currentTime, soon); } }); } };
  }
}
