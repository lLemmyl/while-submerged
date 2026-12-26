// Prüft, dass das Spiel auf langsamen Rechnern bedienbar bleibt: Start, automatische Grafik und Wechsel der Grafikstufe.
// node tests/clicks/slowpc.mjs [CPU-BREMSE]   mit der echten Grafikkarte (Laptop): Kein Bild hängt, alles bleibt flüssig.
// SOFT_GPU=1 node tests/clicks/slowpc.mjs      Grafik rechnet der Prozessor, viel langsamer als jede alte Grafikkarte
//                                              (GitHub): Die Grafik geht schnell ganz herunter, Eingaben bleiben möglich.
import { open, sleep, until } from './browser.mjs';

const SOFT = Boolean(process.env.SOFT_GPU), [, , throttle = '1'] = process.argv;
// Zählt Bilder, das längste Bild (longest), wie lange JavaScript nicht auf Eingaben reagieren konnte (late)
// und wie lange eine Änderung höchstens warten musste, bis sie zu sehen war (paint). Alles in Millisekunden.
const METER = `window.meter = { frames: 0, longest: 0, late: 0, paint: 0 };
  { let last = performance.now(); const f = (t) => { meter.frames++; meter.longest = Math.max(meter.longest, t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); }
  { let due = performance.now() + 50; setInterval(() => { const now = performance.now(); meter.late = Math.max(meter.late, now - due); due = now + 50; }, 50); }
  setInterval(() => { const t = performance.now(); requestAnimationFrame(() => { meter.paint = Math.max(meter.paint, performance.now() - t); }); }, 200);`;
const { say, bad, command, ev, reloaded, close } = await open({ name: SOFT ? 'slowpc_soft' : 'slowpc', lang: 'de', speed: '1', size: '1920x1080', minutes: 6, before: METER });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
if (Number(throttle) > 1) await command('Emulation.setCPUThrottlingRate', { rate: Number(throttle) });
say('Bis zum Hauptmenü:', Math.round(await ev('performance.now()')), 'ms');

const sample = () => ev(`(() => { const m = window.meter, r = { fps: m.frames, longest: Math.round(m.longest), late: Math.round(m.late),
  paint: Math.round(m.paint), level: localStorage.getItem('quality-auto') }; m.frames = m.longest = m.late = m.paint = 0; return r; })()`);
await sample();   // das Laden selbst zählt nicht
const seconds = [];
for (let t = 1; t <= (SOFT ? 25 : 15); t++) {
  await sleep(1000);
  seconds.push(await sample());
  say(String(t).padStart(3), JSON.stringify(seconds.at(-1)));
}
const after = (from, key) => Math.max(...seconds.slice(from).map((s) => s[key]));

if (SOFT) {
  const bottom = seconds.findIndex((s) => s.level === 'low:0.35:4') + 1;
  T('Grafik geht schnell ganz herunter', bottom > 0 && bottom <= 15, seconds.at(-1).level + ` nach ${bottom} s`);
  // Einmal hängt es hier in jedem Lauf rund eine Sekunde, mal früher, mal später. Öfter oder länger darf es nicht vorkommen
  const [most, second] = seconds.slice(10).map((s) => s.late).sort((a, b) => b - a);
  T('Eingaben werden weiter angenommen', second < 600 && most < 2000, [most, second]);
  // Der Film am Anfang darf so einen Rechner nicht festhalten: Was ruckeln würde, wird zu Standbildern, und Überspringen geht sofort
  const film = (expression) => ev(`(() => { const box = document.querySelector('#prologue'); return ${expression}; })()`);
  await ev(`document.querySelector('#play').click()`);
  T('Der Film fängt an', await until(() => film(`!box.hidden && Number(box.querySelector('.veil').style.opacity) < 0.9`), 60000));
  const began = Date.now();
  while (Date.now() - began < 12000 && !(await film(`box.classList.contains('stills')`))) await sleep(500);
  say('   nach 12 s:', await film(`box.classList.contains('stills')`) ? 'Standbilder' : 'läuft als Film');
  await ev(`document.querySelector('#skip').click()`);
  T('Der Film lässt sich sofort überspringen', await until(() => film(`box.hidden && !document.body.classList.contains('ending')`), 20000));
} else {
  // Die anderen Grafikstufen werden in den ersten Sekunden im Hintergrund vorbereitet, das darf kurz zu merken sein
  T('Kein Bild hängt', after(2, 'longest') < 400, after(2, 'longest'));
  T('Änderungen sind sofort zu sehen', after(2, 'paint') < 400, after(2, 'paint'));
  // Eine einzelne schlechte Sekunde kann von einem anderen Programm kommen
  T('Flüssig', seconds.slice(-5).map((s) => s.fps).sort((a, b) => a - b)[1] >= 45, seconds.slice(-5));
  for (const level of ['ultra', 'low', 'medium', 'high', 'auto']) {
    await ev(`(() => { meter.longest = 0; const q = document.querySelector('#quality'); q.value = '${level}'; q.dispatchEvent(new Event('change')); })()`);
    await sleep(1500);
    const longest = Math.round(await ev('meter.longest'));
    T(`Wechsel auf ${level} ohne Hänger`, longest < 400, longest);
  }
  // Setzt Windows die Grafikkarte zurück, lädt das Spiel mit deutlich weniger Grafik neu, statt schwarz zu bleiben
  const before = await ev(`localStorage.getItem('quality-auto')`);
  const back = await reloaded(() => ev(`document.querySelector('#world').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`));
  const now = await ev(`localStorage.getItem('quality-auto')`);
  T('Nach Absturz der Grafik neu geladen, mit weniger Grafik', back && (now !== before || before.startsWith('low:0.7:4') || before.startsWith('low:0.35')), [before, now]);
}
close();
