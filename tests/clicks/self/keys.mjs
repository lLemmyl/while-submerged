// Tastatur, Englisch und Entwicklermodus
import { begin, sleep, until } from './kit.mjs';
const t = await begin('keys', { mission: 'edge' });
const { P, vis, text, key, press, click, ev, api, close, code, type, command, reloaded, dialog, choose } = t, K = 'Bedienung › Nur mit der Tastatur › ', D = 'Bedienung › Entwicklermodus › ', N = 'Bedienung › Neu › ';
const inCode = () => ev(`document.querySelector('#editor').contains(document.activeElement)`), here = () => ev(`(n => n.id || n.closest('[id]')?.id + ' ' + n.tagName + ' ' + (n.textContent ?? '').slice(0, 20))(document.activeElement)`);
const init = await api('init');
// --- Aus dem Code heraus
await type('a = 1'); await ev(`document.querySelector('.cm-content').focus()`); const c0 = await inCode(); await key('Tab'); const c1 = await inCode(), typed = await code(); await type('a = 1'); await key('Escape'); await key('Tab'); await sleep(200); const c2 = await inCode(), where = await here();
await click('#open-menu'); await sleep(200); await click('#open-keys'); await sleep(400); const listed = (await text('#keys')).replace(/\s+/g, ' '); await t.calm();
P(K + 'Aus dem Code heraus', c0 && c1 && /^ {4}|    $/.test(typed) && !c2, { mitTabAllein: c1, danach: where }); P(N + '207: Code mit der Tastatur verlassen', !c2 && /Esc ?,? ?dann ?Tab/i.test(listed), listed.slice(0, 900));
// --- Fenster nur mit Tasten: öffnen, Tab bleibt drin, Esc schließt und bringt zurück
const windows = {};
for (const [name, opener, box] of [['Alle Missionen', '#mission-all', '#missions'], ['Erklärung', '#mission-news', '#concept'], ['Frühere Fassungen', '#open-versions', '#versions'], ['Neues Skript', '#new-script', '#dialog'], ['Handbuch', '#open-handbook', '#handbook'], ['Upgrades', '#open-upgrades', '#upgrades'], ['Hilfe', '#open-coach', '#coach'], ['Was kann ich schon', '#open-topics', '#topics'], ['Rätsel', '#open-riddles', '#riddles'], ['Projekte', '#open-projects', '#projects'], ['Mitnehmen', '#open-takeaway', '#takeaway'], ['Deine Drohne', '#open-look', '#look'], ['Statistik', '#open-progress', '#progress'], ['Tasten', '#open-keys', '#keys'], ['Feedback', '#open-feedback', '#feedback'], ['Spielstände', '#move-game', '#runs']]) {
  await t.calm(); if (await ev(`Boolean(document.querySelector('#menu').contains(document.querySelector('${opener}')))`)) { await ev(`document.querySelector('#open-menu').focus()`); await key('Enter'); await sleep(300); }
  if (!(await vis(opener))) { windows[name] = 'Knopf fehlt'; continue; }
  await ev(`document.querySelector('${opener}').focus()`); await key('Enter'); await sleep(900); const open = await vis(box), modal = await ev(`document.querySelector('${box}').tagName === 'DIALOG'`); let out = 0;
  if (modal) for (let i = 0; i < 14; i++) { await key('Tab'); if (!(await ev(`document.querySelector('${box}').contains(document.activeElement) || document.activeElement === document.body`))) out++; }
  await key('Escape'); await sleep(400); windows[name] = { auf: open, raus: out, zu: !(await vis(box)), danach: await here() };
}
P(K + 'Fenster', Object.values(windows).every((w) => w.auf && !w.raus && w.zu), windows);
await t.calm(); await ev(`window.old = 1`); const n0 = (await api('peek')).start; const pressed = {};
for (const [opener, box] of [['#mission-all', '#missions'], ['#new-script', '#dialog'], ['#mission-news', '#concept']]) { await click(opener); await sleep(500); for (const k of ['F5', 'F1', 'F10']) await key(k); await sleep(500); pressed[box] = [await vis(box), await ev(`window.old === 1`), !(await vis('#coach')), (await api('peek')).start === n0]; await t.calm(); }
P(K + 'F-Tasten in Fenstern', Object.values(pressed).every((x) => x.every(Boolean)), pressed);
// --- Kleinstes Fenster, Mission mit zwei Zielen
await t.developer(); await ev(`document.querySelector('.dev-body').hidden || document.querySelector('#dev > button').click()`); const small = {};
const least = (await api('poke', { code: 'from game import place\nout = [list(place.LEAST), [m.key for m in missions.MISSIONS if len(m.goals(world) or []) >= 2][:3]]' })) ?? {}; const [[W, H], twos] = least.out ?? [[960, 640], []];
for (const k of twos) { await t.jump(k); await t.explained(5000); await command('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }); await sleep(700); small[k] = await ev(`(b => { const r = b.getBoundingClientRect(), m = document.querySelector('#mission').getBoundingClientRect(); return [r.top >= m.top && r.bottom <= m.bottom && r.right <= innerWidth && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + 3)) && b.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 3)), document.querySelectorAll('#mission .goals > *').length]; })(document.querySelector('#mission-all'))`); await t.shot(`klein_${k}`); await command('Emulation.setDeviceMetricsOverride', { width: 1400, height: 850, deviceScaleFactor: 1, mobile: false }); await sleep(500); }
P(N + '165: „Alle Missionen“ sichtbar', twos.length > 0 && Object.values(small).every(([ok]) => ok), { fenster: [W, H], small });

// --- Entwicklermodus
const leave = async () => { if (await ev(`document.querySelector('.dev-body').hidden`)) await click('#dev > button'); await ev(`(b => { b.scrollIntoView({ block: 'center' }); b.setAttribute('data-hit', ''); })([...document.querySelectorAll('#dev button')].find(b => b.textContent === 'Zurück zu meinem Spiel'))`); await reloaded(() => click('[data-hit]')); await sleep(600); if (await vis('#play')) await click('#play'); await sleep(900); await t.calm(); };
await leave(); await type('mein = 7'); await sleep(900); const own = await api('farm'), ownCode = await code(); await click('#open-menu'); await sleep(300); await ev(`document.querySelector('#version').scrollIntoView()`);
for (let i = 0; i < 4; i++) await click('#version'); await sleep(200); const four = await vis('#dialog'); await click('#version'); await sleep(500); const ask = await dialog(); await reloaded(() => click('#dialog .primary')); await sleep(900); if (await vis('#play')) await click('#play'); await sleep(900); await t.calm(); await t.watchToasts();
const devFarm = await api('farm'), devOn = await vis('#dev'); const isDev = (await api('init')).developer;
const bar = async (words) => { if (await ev(`document.querySelector('.dev-body').hidden`)) await click('#dev > button'); await ev(`(b => { document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit')); b.closest('details')?.setAttribute('open', ''); b.setAttribute('data-hit', ''); b.scrollIntoView({ block: 'center' }); })([...document.querySelectorAll('#dev button')].find(b => b.textContent === ${JSON.stringify(words)}))`); await sleep(200); await click('[data-hit]'); await sleep(900); };
const fold = () => ev(`document.querySelector('.dev-body').hidden`), f0 = await fold(); await click('#dev > button'); const f1 = await fold(); await t.reload(); const f2 = await fold(); await click('#dev > button'); await t.reload(); const f3 = await fold();
P(D + 'Leiste', f0 !== f1 && f2 === f1 && f3 === f0, [f0, f1, f2, f3]);
const at = async () => (await api('peek')).key, find = (k) => init.missions.findIndex((m) => m.key === k); await t.jump('crystals'); const j1 = await at(), lv = (await api('farm')).levels; await bar('◀ Vorige'); const j2 = await at(); await bar('Nächste ▶'); const j3 = await at();
P(D + 'Springen', j1 === 'crystals' && j2 === init.missions[find('crystals') - 1].key && j3 === 'crystals' && lv.drive === 1 && lv.drills > 0 && lv.crystals > 0, { j1, j2, j3, lv });
await t.calm(); await bar('Lösung eintragen'); const sol = await code(); await sleep(300); const m0 = (await api('peek')).solution;
P(D + 'Lösung eintragen', sol.trim() === m0.trim() || sol.replace(/\s/g, '') === m0.replace(/\s/g, ''), [sol.slice(0, 120), m0.slice(0, 120)]);
await t.pace(12); await t.jump('ask'); await t.calm(); await bar('… und starten'); const won = await until(async () => (await api('peek')).mission === find('ask') + 1, 40000), said = await t.toast('Mission geschafft', 8000);
P(D + '… und starten', won && said, said); await t.stop(); await t.calm(); await t.pace(1);
await t.jump('all_tiles'); await t.calm(); await api('stop', {}); const z0 = await api('farm'); await bar('+1 Minute'); const z1 = await api('farm'); await bar('+10 Minuten'); const z2 = await api('farm');
await api('poke', { code: 'for row in world.cells:\n    for c in row:\n        c.t0 = world.time' }); const ripe = () => api('poke', { code: 'out = sum(world.progress(c) >= 1 for row in world.cells for c in row)' }), g0 = (await ripe()).out; await bar('+1 Minute'); const g1 = (await ripe()).out;
P(D + 'Zeit vor', Math.abs(z1.time - z0.time - 60) < 1.5 && Math.abs(z2.time - z1.time - 600) < 1.5 && g0 === 0 && g1 > 0, { sekunden: [z1.time - z0.time, z2.time - z1.time], reif: [g0, g1] });
const lasts = async () => { await t.run('wait(12)'); await t.waitFor(`document.querySelector('#status').innerText.includes('läuft')`, 8000); const from = Date.now(); await t.waitFor(`document.querySelector('#stop').disabled`, 30000); return Date.now() - from; };
const slow = await lasts(); await ev(`(n => { n.closest('details').open = true; n.click(); })(document.querySelector('#dev input[type=checkbox]'))`); await sleep(500); const fast = await lasts(); await ev(`document.querySelector('#dev input[type=checkbox]').click()`); await sleep(300);
P(D + '20× so schnell', slow > 9000 && fast < slow / 4, { slow, fast });
const score = async () => { const p = await api('progress'); return [p.feats.filter((f) => f.done).length, p.stars[0]]; }; await bar('Alles offen'); const s0 = await score(); await bar('Alles geschafft'); const s1 = await score(); await sleep(300);
const riddlesDone = await (async () => { await t.calm(); await click('#open-menu'); await sleep(200); const x = [await text('#open-riddles small'), await text('#open-projects small')]; await t.calm(); return x; })(); await bar('Alles offen'); const s2 = await score();
P(D + 'Alles geschafft, Alles offen', s0[1] === 0 && s1[0] === 20 && s1[1] > 100 && s2[1] === 0 && s2[0] < 20, { s0, s1, s2, riddlesDone });
await t.calm(); const hints = []; for (let i = 0; i < 4; i++) { await bar('Hinweise'); await sleep(500); hints.push((await text('#tour')).replace(/\s+/g, ' ').slice(0, 70)); await key('Escape'); await sleep(400); }
P(D + 'Hinweise', new Set(hints).size === 4 && hints.every(Boolean), hints);
await t.jump('end'); await sleep(900); await t.calm(); const free = [await text('#mission .mission-count'), await vis('#mission-free'), (await api('peek')).mission]; P(D + 'Freies Spiel', /^Aufgabe des Tages/i.test(free[0]) && free[1] && free[2] === 178, free);
await leave(); const back = await api('farm'), backCode = await code();
P(D + 'Öffnen', !four && ask?.title === 'Entwicklermodus' && ask.ok === 'Öffnen' && devOn && isDev && devFarm.time < 1, { four, ask, devOn, zeit: devFarm.time });
P(D + 'Zurück zu meinem Spiel', !(await vis('#dev')) && back.mission === own.mission && JSON.stringify([back.items, back.levels, back.scripts]) === JSON.stringify([own.items, own.levels, own.scripts]) && Math.abs(back.time - own.time) < 0.01 && backCode === ownCode, { mission: [own.mission, back.mission], zeit: [own.time, back.time], code: [ownCode, backCode] });

// --- Englisch
await click('#open-menu'); await reloaded(() => choose('#language', 'en')); await sleep(1500); await t.calm(); await click('#open-handbook'); await sleep(600); await ev(`document.querySelector('#handbook-search').focus()`); await t.write('drill'); await sleep(400);
const hits = await ev(`[...document.querySelectorAll('#handbook-found button')].map(b => b.innerText.replace(/\\n/g, ' · '))`); await click('#handbook .close'); P('Bedienung › Englisch › Handbuch und Suche', /Drill/i.test(hits[0]) && /· ?Drills?$|^Drills?/i.test(hits[0]), hits.slice(0, 4));
const words = await api('poke', { code: 'import random\nfrom game import puzzles\nout = sorted({puzzles.TASKS[1]["reverse"](random.Random(i))[0] for i in range(60)})' });
await api('poke', { code: `for u in world.levels: world.levels[u] = max(world.levels[u], 1)\nc = world._cell(world.drones[0])\nc.kind = "beacon"\nc.t0 = -10 ** 6\nc.signal = ["reverse", ${JSON.stringify(words.out[0])}, "", 1]` }); await t.run('print(receive())'); await t.waitFor(`document.querySelector('.console:not([hidden])').innerText.includes('reverse')`, 9000);
P('Bedienung › Englisch › Funkrätsel', words.out.length > 5 && /reverse/.test(await t.output()) && !words.out.some((w) => /[äöüß]|tauch|meer|boje|welle|fisch$/i.test(w)), { woerter: words.out, ausgabe: await t.output() });
await close();
