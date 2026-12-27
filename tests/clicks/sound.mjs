// Prüft Musik und Geräusche ohne Lautsprecher: Der echte Ton wird berechnet und gemessen.
// node tests/clicks/sound.mjs de|en [GRÖSSE]
import { open, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, click, close } = await open({ name: `sound_${lang}_${size}`, lang, mission: 'either', speed: '4', size, minutes: 5 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));

// Rechnet `seconds` Ton aus. each(sound, t) wird alle 50 ms gerufen, compose() wie im Spiel alle 0,4 s
await ev(`(async () => {
  window.audio = await import('/js/audio.js');
  window.render = async (Sound, seconds, { music = 60, effects = 70, prepare = () => {}, each = () => {} } = {}) => {
    const rate = 22050, offline = new OfflineAudioContext(2, rate * seconds, rate), real = [window.AudioContext, window.setInterval];
    Object.defineProperty(offline, 'state', { get: () => 'running' });
    let compose;
    window.AudioContext = function () { return offline; };
    window.setInterval = (action) => { compose = action; return 0; };
    const sound = new Sound(music, effects);
    let sounds = 0;
    prepare(sound);
    try { sound.start(); } finally { [window.AudioContext, window.setInterval] = real; }
    for (const it of [sound, sound.kit]) if (it) { const play = it.play.bind(it); it.play = (...options) => { sounds++; return play(...options); }; }
    for (let t = 0.05, i = 1; t < seconds; t = ++i * 0.05) offline.suspend(t).then(() => { if (i && Math.round(t * 20) % 8 === 0) compose(); each(sound, t); offline.resume(); });
    const buffer = await offline.startRendering(), d = buffer.getChannelData(0), from = Math.floor(d.length * 0.3);
    let sum = 0, peak = 0;
    for (let i = 0; i < d.length; i++) { if (i >= from) sum += d[i] * d[i]; peak = Math.max(peak, Math.abs(d[i])); }
    return { loud: 10 * Math.log10(sum / (d.length - from)), peak, sounds };
  };
})()`);

// --- Musik
// Ob die Töne zur Tonart passen und nichts sich ständig wiederholt, prüft tests/score.mjs
await ev(`(async () => { const kit = await import('/js/kit.js'), { HANDY } = await import('/js/foley.js'), s = new audio.Sound(0, 0); s.start(); for (let i = 0; i < 600 && !kit.ready([...HANDY, 'choir', 'bell', 'violins', 'ore~2']); i++) await new Promise((r) => setTimeout(r, 100)); window.built = kit.ready(HANDY); s.ctx.close(); })()`);
T('Alle Klänge sind gebaut', await ev('built'));
const moods = [];
for (let i = 0; i < 5; i++) moods.push(await ev(`render(audio.Sound, 36, { prepare: (s) => s.setMood(${i / 5}) })`));
say('Lautstärke der Stimmungen:', moods.map((m) => `${m.loud.toFixed(1)} dB (Spitze ${m.peak.toFixed(2)})`).join(', '));
T('Alle Stimmungen gleich laut', Math.max(...moods.map((m) => m.loud)) - Math.min(...moods.map((m) => m.loud)) < 8, moods);
T('Nichts übersteuert', moods.every((m) => m.peak < 0.95), moods);

// --- Schnelle Farm: 60 Ernten und 40 Bauten je Sekunde, dagegen eine langsame mit einer Ernte je Sekunde
const farm = (sound, gains, builds) => `render(${sound}, 8, { music: 0, each: (s, t) => { for (let i = 0; i < ${gains}; i++) s.gain('ore'); for (let i = 0; i < ${builds}; i++) s.build(); } })`;
const fast = await ev(farm('audio.Sound', 3, 2)), slow = await ev(`render(audio.Sound, 8, { music: 0, each: (s, t) => { if (Math.round(t * 20) % 20 === 0) s.gain('ore'); } })`);
say('Schnelle Farm:', JSON.stringify(fast), 'langsame:', JSON.stringify(slow));
T('Schnelle Farm bleibt ruhig', fast.sounds / 8 < 25 && fast.peak < 0.95, fast);
T('Langsame Farm: jede Ernte ein Klang', slow.sounds === 7, slow);
if (process.env.OLD) {   // zum Vergleichen eine frühere audio.js neben die jetzige legen, OLD=Dateiname
  await ev(`import('/js/${process.env.OLD}').then((m) => { window.old = m; })`);
  say('Vorher:', JSON.stringify({ musik: await ev(`render(old.Sound, 36)`), farm: await ev(farm('old.Sound', 3, 2)) }));
}

// --- Melodien
for (const [name, call, least] of [['kurz', `s.mission()`, 8], ['Abschnitt', `s.mission('section')`, 20], ['Köpfchen', `s.mission('smart')`, 10], ['Neues Upgrade', `s.unlocked()`, 12], ['Upgrade', `s.upgrade()`, 4], ['Auszeichnung', `s.medal()`, 6]]) {
  const m = await ev(`render(audio.Sound, 6, { music: 0, each: (s, t) => { if (Math.round(t * 20) === 2) ${call}; } })`);
  T(`Melodie ${name}`, m.sounds >= least && m.peak > 0.03 && m.peak < 0.95, m);
}

// --- Im Spiel: Die Stimmung passt zur Mission
await click('#play');
T('Seite läuft weiter', await until(() => ev(`document.querySelector('#mission h2').innerText.length > 0`), 8000));
await close();
