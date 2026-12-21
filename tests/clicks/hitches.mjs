// Sucht Aussetzer bei einzelnen Aktionen (Erklärung öffnen, Code starten) auf einem langsamen Prozessor.
// node tests/clicks/hitches.mjs [CPU-BREMSE]     Zeigt das längste Bild je Aktion und was der Prozessor dabei am längsten rechnet.
import { open, sleep, until } from './browser.mjs';

const [, , throttle = '4'] = process.argv;
const METER = `window.meter = { longest: 0 };
  { let last = performance.now(); const f = (t) => { meter.longest = Math.max(meter.longest, t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); }`;
const { say, command, ev, click, type, close } = await open({ name: 'hitches', lang: 'de', mission: 3, speed: '1', size: '1600x900', minutes: 6, before: METER });
await command('Emulation.setCPUThrottlingRate', { rate: Number(throttle) });
await command('Profiler.enable');
await command('Profiler.setSamplingInterval', { interval: 200 });
await sleep(8000);   // die anderen Grafikstufen werden im Hintergrund vorbereitet

/** Führt action aus und meldet das längste Bild danach und die Funktionen mit der meisten Rechenzeit. */
async function measure(name, action, ms = 2500) {
  await ev('meter.longest = 0');
  await command('Profiler.start');
  await action();
  await sleep(ms);
  const { profile } = await command('Profiler.stop');
  const longest = Math.round(await ev('meter.longest')), level = await ev(`localStorage.getItem('quality-auto')`);
  const self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((id, i) => {
    const n = byId.get(id), f = n.callFrame, key = `${f.functionName || '(anonym)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`;
    self.set(key, (self.get(key) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000);
  });
  const top = [...self].filter(([k]) => !k.startsWith('(idle)') && !k.startsWith('(program)')).sort((a, b) => b[1] - a[1]).slice(0, 8);
  say(`${name}: längstes Bild ${longest} ms, Stufe ${level}`);
  for (const [k, v] of top) say(`   ${String(Math.round(v)).padStart(5)} ms  ${k}`);
}

await measure('Abtauchen mit Erklärung', async () => {
  await click('#play');
  await until(() => ev(`document.querySelector('#concept').open`), 15000);
});
await measure('Erklärung blättern', () => click('#concept .primary'), 1500);
await ev(`document.querySelector('#concept').close()`);
await sleep(1500);
await type('for i in range(3):\n    move("north")\n');
await sleep(1000);
await measure('Code starten', () => click('#run'), 3000);
await measure('Nichts tun', () => sleep(0), 2000);
close();
