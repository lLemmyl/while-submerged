// Der Film am Anfang eines neuen Spiels: kommt einmal, erzählt alles der Reihe nach, endet im Spiel, lässt sich überspringen
// und später noch einmal ansehen. node tests/clicks/opening.mjs SPRACHE [BREITExHÖHE] [calm]     calm: mit „reduzierter Bewegung“
import { open, sleep, until } from './browser.mjs';
const [, , lang = 'de', size, calm] = process.argv;
const { say, bad, command, ev, api, click, shot, light, reloaded, close } = await open({ name: `opening_${lang}${calm ? '_calm' : ''}`, lang, size, speed: '4', minutes: 9, film: true });
const T = (what, okay, info = '') => (okay ? say('ok', what) : bad(what, '>>', JSON.stringify(info)));
const runs = () => ev(`!document.querySelector('#prologue').hidden && document.body.classList.contains('ending')`);
const over = () => ev(`document.querySelector('#prologue').hidden && !document.body.classList.contains('ending')`);
const press = async key => {
  for (const type of ['keyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: key === 'Escape' ? 27 : 13, ...(key === 'Enter' && type === 'keyDown' ? { text: '\r' } : {}) });
};
/** Alles, was zu sehen ist, liegt im Fenster und nicht übereinander */
const FITS = `(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), inside = (b) => b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
  const p = r('#prologue p'), k = r('#skip'), y = r('#prologue .years'); if (document.querySelector('#prologue').hidden || inside(p) && inside(k) && inside(y) && (p.bottom <= k.top || p.right <= k.left || p.left >= k.right) && y.bottom < p.top) return '';
  return [p, k, y].map((b) => [b.left, b.top, b.right, b.bottom].map(Math.round).join(' ')).join(' | ') + ' ' + document.querySelector('#prologue p').textContent; })()`;

await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: calm ? 'reduce' : 'no-preference' }] });   // Windows Server hat Bewegungen von sich aus abgeschaltet
await reloaded(() => command('Page.reload'));
// Mitschreiben: jeder Satz, und bei welcher Filmsekunde er kam und ging
await ev(`window.told = []; window.when = []; import('/js/prologue.js').then(({ Prologue }) => { const { advance } = Prologue.prototype; Prologue.prototype.advance = function (dt) { window.reel = this; return advance.call(this, dt); }; });
  new MutationObserver(() => { const p = document.querySelector('#prologue p'), s = window.reel?.active ? window.reel.s : 0, on = p.classList.contains('on'); if (on && told.at(-1) !== p.textContent) { told.push(p.textContent); when.push([s, s]); } else if (on && when.length && window.reel?.active) when.at(-1)[1] = s; }).observe(document.querySelector('#prologue'), { subtree: true, childList: true, attributes: true, characterData: true })`);

// --- Ein neues Spiel beginnt mit dem Film, und danach mit der Einführung
await click('#play');
T('Der Film beginnt', await until(runs, 3000));
T('Der erste Satz steht sofort da', /Meridian/.test(await ev(`document.querySelector('#prologue p.on')?.textContent ?? ''`)));
T('Nichts liegt darüber', !(await ev(`document.querySelector('dialog[open]')`)));
await until(() => ev(`told.length > 1`), 40000);
let misfit = '', brightest = 0;
for (let i = 0; i < 130 && !(await over()); i++) {
  misfit ||= await ev(FITS);
  if (i % (calm ? 3 : 8) === 2) brightest = Math.max(brightest, await light(await shot(`film_${i}`)));
  await sleep(1000);
}
T('Er endet von selbst im Spiel', await until(over, 30000));
T('Der Film zeigt Bilder', brightest > 5, brightest);   // es ist Nacht, ein schwarzes Bild hat 0
T('Text, Zählwerk und Knopf passen ins Fenster', !misfit, misfit);
const told = await ev(`told`), stills = await ev(`document.querySelector('#prologue').classList.contains('stills')`);
if (stills && !calm) say('   Dieser Rechner war zu langsam für den Film, er wurde zu Standbildern');
T('Alle Sätze kamen der Reihe nach', (calm ? told.length === 7 : stills ? told.length >= 7 : told.length === 9) && /60|sechzig|Sixty/.test(told[0]) && /Drohne|drone/.test(told.at(-1)), told);
// Jeder Satz gehört zu dem, was gerade zu sehen ist: Er kommt in seiner Einstellung, und man hat genug Zeit zum Lesen (etwa 15 Zeichen je Sekunde und eine zum Finden)
if (!stills) {
  const { SAID, CUT } = await ev(`import('/js/prologue.js').then(({ SAID, CUT }) => ({ SAID, CUT }))`), when = await ev('when'), plan = Object.values(SAID), late = [], short = [];
  plan.forEach(([from, to], i) => { if (!when[i] || Math.abs(when[i][0] - from) > 0.8 || when[i][1] > to + 0.8) late.push([told[i], when[i], from, to]); if (to - from < 1 + told[i]?.length / 15) short.push([told[i], to - from]); });
  T('Jeder Satz kommt in seiner Einstellung', !late.length, late);
  T('Jeder Satz steht lange genug', !short.length, short);
  T('Der Film dauert 75 bis 100 Sekunden', CUT.end >= 75 && CUT.end <= 100, CUT.end);
}
T('Danach beginnt die Einführung', await until(() => ev(`Boolean(document.querySelector('#tour:not([hidden])')?.getClientRects().length)`), 8000));
await shot('after');

// --- Er kommt kein zweites Mal von selbst
await reloaded(() => command('Page.reload'));
await click('#play');
await sleep(800);
T('Beim zweiten Mal geht es gleich los', await over());

// --- Noch einmal ansehen, Esc und Knopf
await until(async () => (await ev(`document.querySelector('#concept').close(); document.querySelector('#tour:not([hidden]) button')?.click(); !document.querySelector('dialog[open]')`)), 5000);
for (const way of ['Escape', 'button']) {
  await click('#mission-all');
  await sleep(400);
  await click('#missions .again');
  T(`Noch einmal ansehen (${way})`, await until(runs, 5000));
  if (way === 'Escape') { await sleep(4000); await press('Escape'); } else await click('#skip', over);   // einmal mittendrin, einmal noch beim Vorbereiten
  T(`Überspringen (${way})`, await until(over, 15000));
  await sleep(600);
}
await shot('back');
T('Das Spiel läuft danach normal', (await ev(`document.querySelector('#run').disabled === false && getComputedStyle(document.querySelector('#panel')).visibility === 'visible'`)));

// --- Wer die Geschichte abgeschaltet hat, bekommt ihn nicht
await api('set_story', { on: false });
await ev(`localStorage.setItem('opening', '')`);
await reloaded(() => command('Page.reload'));
await click('#play');
await sleep(800);
T('Ohne Geschichte kein Film', await over());

// --- Ein zweites Spiel aus dem Hauptmenü: Die Seite lädt neu, der Film kommt ganz ohne Klick
await api('set_story', { on: true });
await ev(`document.querySelector('#tour:not([hidden]) button')?.click()`);
await until(async () => (await ev(`document.querySelector('#concept').close(); !document.querySelector('dialog[open]')`)), 5000);
await ev(`document.querySelector('#to-start').click()`);
await sleep(600);
await reloaded(async () => {
  await ev(`(document.querySelector('#start-new').hidden = false, document.querySelector('#start-new').click())`);
  await until(() => ev(`document.querySelector('#dialog').open`), 5000);
  await ev(`document.querySelector('#dialog .primary').click()`);
});
T('Neues Spiel: Der Film kommt von selbst', await until(runs, 20000));

// --- Kein Tier steckt in einem Boot, und die Propeller laufen, solange es fährt. Gerechnet, nicht gezeichnet: Das geht auch auf langsamen Rechnern
if (!calm) {
  await ev(`import('/js/prologue.js').then(({ Prologue, CUT, TOUCH, FALL }) => { window.cuts = { ...CUT, TOUCH, FALL }; const { update } = Prologue.prototype; Prologue.prototype.update = function (...a) { window.film = this; return update.apply(this, a); }; })`);
  T('Der Film läuft am Grund', await until(() => ev(`Boolean(window.film)`), 100000));
  const seen = await ev(`(() => { const film = window.film, { cuts } = window, { scene } = film, env = scene.environment, z = env.group.scale.x, back = film.s, hits = new Set(), turns = {}; let nearest = 9, worst = '', boats = [];
    const deep = ([x, y, z], own) => Math.min(...boats.filter((o) => o.k).map(({ at, r, turn }) => { const a = x - at[0], b = y - at[1], d = z - at[2], c = Math.cos(turn), s = Math.sin(turn); return Math.hypot((a * c - d * s) / (r[0] * 0.92 + own), b / (Math.min(r[1], 1.5) * 0.9 + own), (a * s + d * c) / (r[2] * 0.85 + own)); }));
    for (let start = 0; start < 130; start += 13) for (film.s = cuts.sink + 0.1; film.s < cuts.fail + 5; film.s += film.s > cuts.TOUCH && film.s < cuts.boat - 1 ? 0.15 : 0.05) {   // immer dieselben Zeiten, sonst scheitert es nur manchmal
      const time = start + film.s, before = film.skiff.props[1].rotation.x;
      boats = env.movers; env.update(time, z, 0, false, scene.camera); film.update(0.05, z, time);
      const turned = film.skiff.props[1].rotation.x - before; for (const [name, from, to] of [['fährt', cuts.boat + 0.6, cuts.fail - 0.6], ['liegt', cuts.FALL + 0.5, cuts.dark]]) if (film.s > from && film.s < to) (turns[name] ??= []).push(turned);
      const see = (what, d) => { if (d < nearest) { nearest = d; worst = what + ' bei ' + film.s.toFixed(1) + ' s, Start ' + start + ', kleines Boot ' + Boolean(boats[1]?.k); } if (d < 1) hits.add(what); };
      env.jellyList.forEach((j) => { if (j.g.visible) see('Qualle', deep(j.g.position.toArray(), 0.55 * j.g.scale.x)); });
      env.travellers.forEach((t) => see('Rochen', deep(t.mesh.position.toArray(), t.size * 0.5)));
      const m = env.fishMesh.instanceMatrix.array; for (let i = 0; i < env.fishData.length; i++) if (m[i * 16]) see('Fisch', deep([m[i * 16 + 12], m[i * 16 + 13], m[i * 16 + 14]], 0.05));
    }
    film.s = back; return { hits: [...hits], nearest, worst, runs: Math.min(...turns['fährt']), still: Math.max(...turns['liegt']) }; })()`);
  T('Kein Tier steckt in einem Boot', !seen.hits.length && seen.nearest < 9, seen);
  T('Die Propeller drehen sich, solange das Boot fährt, und stehen am Grund', seen.runs > 0.2 && seen.still === 0, seen);
}
await press('Enter');
T('Enter überspringt', await until(over, 15000));
await close();
