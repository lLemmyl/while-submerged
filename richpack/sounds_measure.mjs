// rendert alle Kunstklänge und misst sie: Dauer, lautestes 300-ms-Stück (K-artig gewichtet), Gesamt-RMS
import { RECIPES, render } from '../web/js/foley.js'; import { writeFileSync } from 'fs';
const out = {};
for (const n of Object.keys(RECIPES)) { const m = render(n), r = m.rate; let best = 0, all = 0, N = m.channels[0].length, peak = 0; const w = Math.floor(r * .3);
  const e = new Float64Array(N); for (const d of m.channels) { let y = 0, x0 = 0; const a = Math.exp(-2 * Math.PI * 120 / r); for (let i = 0; i < N; i++) { y = a * (y + d[i] - x0); x0 = d[i]; e[i] += y * y / m.channels.length; peak = Math.max(peak, Math.abs(d[i])); } }
  let s = 0; for (let i = 0; i < N; i++) { s += e[i]; all += e[i]; if (i >= w) s -= e[i - w]; best = Math.max(best, s / Math.min(w, N)); }
  out[n] = { sec: +(N / r).toFixed(2), loud: +Math.sqrt(best).toFixed(4), rms: +Math.sqrt(all / N).toFixed(4), peak: +peak.toFixed(2), loop: !!m.loop, note: m.note }; }
writeFileSync(process.argv[2], JSON.stringify(out)); for (const [k, v] of Object.entries(out)) console.log(k, v.sec, v.loud, v.loop ? 'S' : '', v.note ?? '');
