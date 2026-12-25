// Statistik, die 20 Erfolge und die Sterne. Der Spielstand steht kurz vor jedem Erfolg, der letzte Schritt ist echt gespielt
import { begin, sleep, until } from './kit.mjs';
const t = await begin('feats', { mission: 'edge' });
const { P, vis, text, key, press, click, ev, api, close, type, hover, shot, say } = t, A = 'Erfolge › Erfolge › ', S = 'Erfolge › Statistik und Erfolge › ', Q = 'Erfolge › Sterne › ';
const poke = async (code) => (await api('poke', { code })).out, init = await api('init'), right = await api('answers');
const NAMES = { starts: 'Los geht’s', fixed: 'Selbst repariert', fixer: 'Fehlerjäger', stops: 'Genau hingesehen', lines: '100 Zeilen', files: 'Gut aufgeteilt', steady: 'Dauerläufer', crew: 'Eine ganze Flotte', minute: 'Volle Minute', built: 'Voll ausgebaut', own: 'Eigener Kopf', short: 'Kurz und gut', again: 'Übung macht den Meister', smart: 'Köpfchen', riddles: 'Scharfer Blick', projects: 'Eigene Ideen', signals: 'Alle Funkrätsel', surface: 'Zurück am Licht', station: 'Zuhause in der Tiefe', duty: 'Im Dienst der Station' };
// Meldungen mit Zeit und Ton
const listen = () => ev(`(() => { window.notes = []; window.beeps = []; for (const n of ['OscillatorNode', 'AudioBufferSourceNode']) { const k = window[n].prototype, s = k.start; k.start = function (...a) { window.beeps.push(performance.now()); return s.apply(this, a); }; }
  new MutationObserver(() => { const t = document.querySelector('#toast'), at = performance.now(); if (!t.childElementCount) return; const last = window.notes.at(-1); if (last && last.bis === undefined) last.bis = at - last.at;
    const note = { at, text: [...t.children].map((n) => n.textContent).filter(Boolean), zeichen: Boolean(t.querySelector('svg')), ton: 0 }; window.notes.push(note); setTimeout(() => { note.ton = window.beeps.filter((b) => Math.abs(b - at) < 60).length; }, 80); }).observe(document.querySelector('#toast'), { childList: true }); })()`);
const again = async () => { await t.reload(); await listen(); };
const feats = async () => Object.fromEntries((await api('progress')).feats.map((f) => [f.key, f]));
const board = async () => { await t.calm(); await click('#open-menu'); await sleep(200); await click('#open-progress'); await sleep(500); const all = await ev(`[...document.querySelectorAll('.feats li')].map(n => ({ titel: n.querySelector('b').textContent, fertig: n.classList.contains('done'), wie: n.querySelector('small')?.textContent ?? '', abzeichen: Boolean(n.querySelector('svg')) }))`), title = await text('.feats-title'); return { all, title }; };
const got = {}, bars = {};
/** Wartet auf Meldung, Eintrag und Ton */
const won = async (k, ms = 25000) => {
  const find = () => ev(`window.notes.find(n => n.text[0] === 'Erfolg' && n.text[1] === ${JSON.stringify(NAMES[k])})`); let note = await until(find, ms); if (note) { await sleep(5000); note = await find(); } const f = (await feats())[k];
  if (!note) say('ohne Meldung', k, JSON.stringify(await ev(`[window.notes.map(n => n.text.slice(0, 2)), document.querySelector('dialog[open]')?.id, document.body.className]`)));
  got[k] = { meldung: note?.text, ton: note?.ton, sichtbarMs: note?.bis === undefined ? 5000 : Math.round(note.bis), zeichen: note?.zeichen, fertig: f.done };
  say(k, JSON.stringify(got[k]));
};
const bar = async (k, label) => { const f = (await feats())[k]; bars[k] = [f.have, f.need, label ?? '']; };

// --- Statistik ohne Entwicklermodus, alles von vorn
await poke(`world.record = feats.Record(); world.riddles = set(); world.projects = set(); world.practised = {}; world.kinds = set(); world.solved = 0`);
await again();
await click('#open-menu'); await sleep(200); await click('#open-progress'); await sleep(400);
const zero = await ev(`[...document.querySelectorAll('.tiles div')].map(n => n.innerText.replace(/\\n+/g, ': '))`); await t.calm();
await t.pace(12);
if (!process.env.HALF) {
// Zehnmal starten, dabei zwei Fehler, einer davon behoben
await t.run('print(1'); await until(async () => /SyntaxError/.test(await t.output()), 15000);
await t.run('print(1)'); await won('fixed');
for (let i = 0; i < 7; i++) { await t.stop(); await ev(`document.querySelector('.cm-content').focus()`); await key('F5'); await sleep(500); }
const before10 = (await feats()).starts; await bar('starts');
for (let i = before10.have; i < 10; i++) { await t.stop(); await ev(`document.querySelector('.cm-content').focus()`); await key('F5'); await sleep(500); }
await won('starts'); bars.starts.push(before10.have);

// 100 Zeilen: erst 60, Notizen und leere Zeilen zählen nicht
await t.stop(); await type(Array.from({ length: 60 }, (_, i) => `a${i} = ${i}`).join('\n') + '\n# Notiz\n\n'); await sleep(1500); await bar('lines');
await type(Array.from({ length: 100 }, (_, i) => `a${i} = ${i}`).join('\n')); await won('lines');
// Haltepunkt mit F9
await type('a = 1\nb = 2'); await sleep(500); await ev(`document.querySelector('.cm-content').focus()`); await key('End', 2); await t.command('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'F9', code: 'F9', windowsVirtualKeyCode: 120 }); await sleep(300);
await key('F5'); await won('stops'); await t.stop(); await type('a = 1');
// Eigenes Skript mit import
await click('#new-script'); await sleep(300); await t.write('helfer'); await key('Enter'); await sleep(500); await type('def gruss():\n    print("hi")'); await sleep(900);
await press('#files [role=tab]', 'main.py'); await t.run('import helfer\nhelfer.gruss()'); await won('files');
// Zehn Spielminuten ohne Fehler, dabei entsteht die Kurve
await t.pace(40); await t.run('while True:\n    if can_collect():\n        collect()\n    wait(0.5)'); await sleep(5000); await bar('steady'); await won('steady', 60000);
const all = await api('progress'); await t.pace(1);
await click('#open-menu'); await sleep(200); await click('#open-progress'); await sleep(500);
const tiles = await ev(`[...document.querySelectorAll('.tiles div')].map(n => n.innerText.replace(/\\n+/g, ': '))`), best = await text('.reading'), points = (await ev(`document.querySelector('.chart .line')?.getAttribute('points') ?? ''`)).split(' ').length;
P(S + 'Kacheln', zero.join().includes('0: Programme gestartet') && tiles.includes(`${all.counts.starts}: Programme gestartet`) && tiles.includes(`${all.counts.fixed}: Fehler behoben`) && all.counts.fixed === 1 && tiles.some((x) => /^100: Meiste Zeilen/.test(x)) && tiles.some((x) => /^\d+ min: Spielzeit|^\d+ h \d+ min: Spielzeit/.test(x)) && tiles.some((x) => /^\d+ \/ \d+: Sterne/.test(x)), { zero, tiles, zaehler: all.counts });
P(S + 'Ernte je Spielminute', /^Beste Minute: [\d.]+ Knollen?/.test(best) && points >= 9 && (await vis('.chart')), { best, punkte: points });
const [x, y, w, h] = await t.rect('.chart svg'); await t.mouse('mouseMoved', x + w / 2, y + h / 2); await sleep(200); const over = await text('.reading'), dot = await ev(`!document.querySelector('.dot').hidden`); await t.mouse('mouseMoved', x + w / 2, y - 120); await sleep(200); const away = await text('.reading');
await ev(`document.querySelector('.chart svg').focus()`); await key('ArrowLeft'); const k1 = await text('.reading'); await key('ArrowLeft'); await key('ArrowLeft'); const k2 = await text('.reading'); await key('ArrowRight'); const k3 = await text('.reading');
P(S + 'Auf die Kurve zeigen', /^Vor \d+ min: [\d.]+ Knollen?$/.test(over) && dot && away === best && /^Vor 1 min/.test(k1) && /^Vor 3 min/.test(k2) && /^Vor 2 min/.test(k3), { over, away, k1, k2, k3 });
const line = () => ev(`getComputedStyle(document.querySelector('.chart .line') ?? document.body).stroke`), colours = [await line()], picks = await ev(`[...document.querySelectorAll('.pick button')].map(n => n.innerText.trim())`);
await press('.pick button', picks[1]); await sleep(200); colours.push(await line()); const other = await text('.reading'), pressed = await ev(`document.querySelector('.pick [aria-pressed=true]').innerText.trim()`);
P(S + 'Rohstoff wählen', pressed === picks[1] && other !== best && JSON.stringify(points) !== JSON.stringify(await ev(`document.querySelector('.chart .line')?.getAttribute('points') ?? ''`)), { picks, pressed, other, colours });
await shot('statistik'); await t.calm(); await t.stop();

}
// --- Kurz vor allen übrigen
await poke(`
from game import projects, riddles, puzzles
w = world
smart = [m.key for m in missions.MISSIONS if m.challenge]
w.record.counts["fixed"] = 24
starred = [m.key for m in missions.MISSIONS if feats.starred(m)]
w.record.stars = {k: "os" for k in starred[:24]}
w.riddles = {r.key for r in riddles.RIDDLES[1:10]}
w.projects = {p.key for p in projects.PROJECTS[1:5]}
w.practised = {m.key: (today - 1, 1) for m in missions.MISSIONS[1:5]}
w.practised["order_done"] = (today - 1, 0)
w.kinds = {k for v in puzzles.TASKS.values() for k in v} - {"sum"}
for k, (_, _, _, costs, _) in B.UPGRADES.items():
    w.levels[k] = len(costs) - 1 if len(costs) >= 3 else len(costs) if k not in ("surface", "station", "outer_field", "lookout") else 0
w.levels["speed"] = 9
for i in w.items: w.items[i] = w.total[i] = 10 ** 9
from game import developer
developer.resize(w)
w.mission = next(i for i, m in enumerate(missions.MISSIONS) if m.key == "caesar")
w.skipped = set(smart) - set(smart[:4])
w.skipped.discard("caesar")
`);
await again(); await sleep(1500); await t.explained(4000);
const mid = await feats(); for (const k of ['fixer', 'own', 'short', 'again', 'smart', 'riddles', 'projects', 'signals']) bars[k] = [mid[k].have, mid[k].need];
bars.mission = (await api('peek')).key;
const shownBars = await board(); await t.calm(); await shot('balken');
await t.pace(6);
// Fehlerjäger
await t.run('print(1'); await until(async () => /SyntaxError/.test(await t.output()), 15000); await t.run('print(1)'); await won('fixer');
// Voll ausgebaut: letzte Stufe kaufen
await bar('built'); await api('unlock', { key: 'speed' }); await won('built');
// Flotte
await t.run('def work():\n    while True:\n        wait(1)\n\nlaunch(work)\nlaunch(work)\nlaunch(work)\nwhile True:\n    wait(1)'); await won('crew'); bars.crew = [(await api('progress')).counts.crew, 4]; await t.stop();
// Volle Minute
await poke(`m = int(world.time // 60)\nworld.time = m * 60 + 1.0\nworld.record.minutes.append([m, {"nodule": 9990}])\nworld.record.best["nodule"] = 9990\nfor row in world.cells:\n    for c in row:\n        c.t0 = -10 ** 6`); await bar('minute');
await t.run('for i in range(get_size()):\n    if can_collect():\n        collect()\n    move(East)'); await won('minute'); await t.stop();
// Rätsel, das zehnte
const riddle = init.riddles[0], [good] = right.riddles[riddle.key][1];
await t.calm(); await click('#open-menu'); await sleep(200); await click('#open-riddles'); await sleep(500);
for (let i = 0; i < 40 && (await ev(`parseInt(document.querySelector('#riddles small').innerText)`)) !== 1; i++) { await click(`#riddles [data-back]`); await sleep(100); }
await ev(`[...document.querySelectorAll('#riddles .cards button')].find(b => b.textContent === ${JSON.stringify(good)}).setAttribute('data-hit', '')`); await click('[data-hit]'); await sleep(500); await t.calm(); await won('riddles');
// Projekt, das fünfte
const plan = init.projects[0]; await click('#open-menu'); await sleep(200); await click('#open-projects'); await sleep(500);
await ev(`(() => { document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit')); const b = [...document.querySelectorAll('#projects article')].find(n => n.querySelector('h3').firstChild.textContent === ${JSON.stringify(plan.title)}).querySelector('button'); b.setAttribute('data-hit', ''); b.scrollIntoView({ block: 'center' }); })()`); await click('[data-hit]'); await sleep(1200);
await type(right.projects[plan.key]); await sleep(500); await key('F5'); await won('projects', 60000); await click('#mission-end'); await sleep(800);
// Eine Mission an einem späteren Tag noch einmal, dabei ein neuer Stern
const old = init.missions.findIndex((m) => m.key === 'edge') - 0, target = await poke(`
w = world
m = next(m for m in missions.MISSIONS if feats.starred(m) and m.bench is None and missions.MISSIONS.index(m) > 5)
w.practised.pop("order_done", None)
w.practised[m.key] = (today - 1, 0)
w.record.stars[m.key] = "o"
out = [missions.MISSIONS.index(m), m.key]`);
await sleep(500); await click('#mission-all'); await sleep(500);
await ev(`document.querySelectorAll('.missions-list details').forEach(d => d.open = true)`);
await ev(`(n => { document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit')); n.setAttribute('data-hit', ''); n.scrollIntoView({ block: 'center' }); })([...document.querySelectorAll('.missions-list li')].find(n => n.index === ${target[0]}).querySelector('button'))`); await click('[data-hit]'); await sleep(1500); await t.calm();
await ev('window.notes = []'); await type(init.missions[target[0]].solution); await sleep(500); await key('F5');
const star = await until(() => ev(`window.notes.find(n => n.text[0] === 'Neuer Stern')`), 60000);
P(Q + 'Nachholen', star?.text.join(' ').includes('★ Kurz gefasst') && star.text.includes(init.missions[target[0]].title), { mission: target, star });
await won('again'); await click('#mission-end').catch(() => {}); await sleep(900); await t.calm();
// Funkrätsel, die letzte Art
await poke(`c = world._cell(world.drones[0])\nc.kind = "beacon"\nc.t0 = -10 ** 6\nc.signal = ["sum", [1, 2, 3], 6, 1]\nfrom game import engine`);
await t.run('task, data = receive()\nif task == "sum":\n    send(sum(data))\nelse:\n    print(task)'); await won('signals'); await t.stop();
// Mission schaffen: Eigener Kopf, Kurz und gut, Köpfchen
const now = await api('peek'); await ev('window.notes = []');
for (const [name, content] of now.files ?? []) await api('save_script', { name, content });
await t.pace(20); await t.run(now.solution); await until(async () => (await api('peek')).mission !== now.mission, 120000);
const stars = await until(() => ev(`window.notes.find(n => n.text[0] === 'Mission geschafft')`), 15000);
P(Q + 'Selbst gelöst', stars?.text.join(' ').includes('★ Selbst gelöst'), stars); P(Q + 'Kurz gefasst', stars?.text.join(' ').includes('★ Kurz gefasst'), stars);
await won('own', 40000); await won('short', 40000); await t.stop(); await t.explained(3000);
await won('smart', 12000); const five = (await feats()).smart; say('Köpfchen', JSON.stringify(five), 'geschaffte Köpfchen-Aufgaben:', await poke(`out = sum(m.challenge for m in missions.MISSIONS[:world.mission] if m.key not in world.skipped)`));

// Auftauchen und Station: kaufen, Film überspringen
const film = async () => { await until(() => ev(`document.querySelector('#skip').checkVisibility()`), 15000); await ev(`document.querySelector('#skip').click()`); await until(() => vis('#ending'), 25000); await sleep(600); await t.calm(); await sleep(400); if (await vis('#play')) await click('#play'); await sleep(1200); await t.calm(); };
await poke(`world.levels["surface"] = 0\nfor i in world.items: world.items[i] = 10 ** 9`); await sleep(400);
await api('unlock', { key: 'surface' }); await film(); await won('surface', 30000);
await poke(`world.levels["workshop"] = 3\nfor i in world.items: world.items[i] = 10 ** 9`); await sleep(400);
await api('unlock', { key: 'station' }); await film(); await won('station', 30000);
await poke(`world.free.counts = [2, 0]`); await sleep(300);
const dutyBar = (await feats()).duty; bars.duty = [dutyBar.have, dutyBar.need];
await poke(`world.free.task = freeplay._daily(world, today)\nfor g in world.free.task["goals"]: g["need"] = 0`); await won('duty', 30000);

const end = await board(); await shot('erfolge'); await t.calm();
for (const k in NAMES) {
  if (!got[k]) continue;
  const row = end.all.find((r) => r.titel.includes(NAMES[k])), b = bars[k], need = (await feats())[k].need, counts = need < 2 || b && b[0] > 0 && b[0] < need;
  P(A + NAMES[k], got[k].meldung && got[k].sichtbarMs > 3000 && got[k].ton > 0 && got[k].zeichen && got[k].fertig && row.fertig && row.titel.startsWith('✓') && row.abzeichen && counts, { ...got[k], liste: row, balkenVorher: b });
}
say('Balken in der Liste', JSON.stringify(shownBars.all.filter((r) => r.wie).map((r) => [r.titel, r.wie])));
await close();
