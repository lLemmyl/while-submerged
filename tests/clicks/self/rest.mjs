// Punkte, bei denen das erste Skript zu früh geklickt oder falsch verglichen hat. node rest.mjs TEIL
import { begin, sleep, until } from './kit.mjs';
const part = process.argv[2] ?? 'a', free = part === 'c';
const t = await begin(`rest_${part}`, { mission: free ? 'station' : part === 'd' ? '26' : part === 'e' ? '1' : 'edge', asked: part === 'd' ? '' : 'end', speed: part === 'd' ? '4' : '2' });
const { P, vis, text, key, press, click, ev, api, close, code, type, reloaded, dialog, choose, say } = t, H = 'Hilfe › Das Hilfe-Blatt › ', D = 'Bedienung › Entwicklermodus › ', N = 'Bedienung › Neu › ', E = 'Fenster › Erklärungsfenster › ', F = 'Ende › Freies Spiel › ', M = 'Meer › Ereignisse › ';
const init = await api('init'), flat = (x) => (x ?? '').replace(/\s+/g, ' ').trim(), poke = async (c) => (await api('poke', { code: c })).out;
const inCode = () => ev(`document.querySelector('#editor').contains(document.activeElement)`), tab = () => text('#files [aria-selected=true]');
/** Fenster zu, die irgendwann von selbst aufgehen. Ruhig ist es, wenn 3,5 s nichts mehr kommt */
const quiet = async () => { for (let last = Date.now(); Date.now() - last < 3500;) { if (await ev(`Boolean(document.querySelector('dialog[open], #tour:not([hidden])'))`)) { await t.calm(); last = Date.now(); } await sleep(200); } };
const bar = async (words) => { await t.calm(); if (await ev(`document.querySelector('.dev-body').hidden`)) await click('#dev > button'); await ev(`(b => { document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit')); b.closest('details')?.setAttribute('open', ''); b.setAttribute('data-hit', ''); b.scrollIntoView({ block: 'center' }); })([...document.querySelectorAll('#dev button')].find(b => b.textContent === ${JSON.stringify(words)}))`); await sleep(200); await click('[data-hit]'); await sleep(900); };

if (part === 'a') {
  // --- Esc, dann Tab: in Ruhe, wie ein Mensch, einmal mit und einmal ohne offene Vorschläge
  await ev(`document.querySelector('.cm-content').focus()`); await key('a', 2); await key('Backspace'); await t.write('a = 1'); await sleep(900);
  await key('Tab'); await sleep(200); const c1 = await inCode(), line1 = await code(); await key('Escape'); await key('Tab'); await sleep(200); const c2 = await inCode(), line2 = await code();
  await ev(`document.querySelector('.cm-content').focus()`); await key('Enter'); await t.write('col'); await sleep(900); const popup = await vis('.cm-tooltip-autocomplete'); await key('Escape'); await sleep(200); const gone = !(await vis('.cm-tooltip-autocomplete')); await key('Escape'); await key('Tab'); await sleep(200); const c3 = await inCode();
  await click('#open-menu'); await sleep(300); await click('#open-keys'); await sleep(500); const listed = flat(await text('#keys')); await t.calm();
  const good = c1 && line1 !== 'a = 1' && !c2 && line2 === line1 && popup && gone && !c3;
  P('Bedienung › Nur mit der Tastatur › Aus dem Code heraus', good, { c1, line1, c2, line2, popup, gone, c3 }); P(N + '207: Code mit der Tastatur verlassen', good && /Esc ?,? ?dann ?Tab/i.test(listed), listed.slice(0, 700));
  // --- Falsche Datei: eine Übung aus „Alle Missionen“ läuft, aber main.py ist offen
  await click('#mission-all'); await sleep(500); await ev(`document.querySelectorAll('.missions-list details').forEach(d => d.open = true); (b => { b.setAttribute('data-hit', ''); b.scrollIntoView({ block: 'center' }); })([...document.querySelectorAll('.missions-list li')].find(n => n.index === 5).querySelector('button'))`); await sleep(200); await click('[data-hit]'); await sleep(1200);
  const lab = await tab(); await press('#files [role=tab]', 'main.py'); await sleep(500); await key('F1'); await sleep(900); await t.waitFor(`document.querySelector('.coach-now h2')`, 8000); const h = flat(await text('.coach-now')); await key('F1'); await sleep(500);
  P(H + 'Falsche Datei', lab === 'Übung' && /Diese Aufgabe löst du in der Übungsdatei/.test(h), { lab, h }); await click('#mission-end'); await sleep(700);
  // --- Kapitel, Probleme, Einführung
  const m = init.missions[(await api('peek')).mission], help = async () => { if (!(await vis('#coach'))) await key('F1'); await sleep(900); };
  await help(); await press('.coach-more button', 'Kapitel im Handbuch'); await sleep(900); const book = await text('#handbook article h2'); await click('#handbook .close'); await sleep(300);
  await help(); await press('.coach-more button', 'Häufige Probleme'); await sleep(900); const trouble = await text('#handbook article h2'); await click('#handbook .close'); await sleep(300);
  await help(); await press('.coach-more button', 'Einführung noch einmal zeigen'); await sleep(1200); const tour = await text('#tour'); await key('Escape'); await sleep(600);
  P(H + 'Kapitel im Handbuch, Häufige Probleme, Einführung noch einmal zeigen', book === init.handbook[m.book][0] && trouble === 'Was tun, wenn …?' && /1 von \d+/.test(tour) && !(await vis('#tour')), { book, trouble, tour: tour.slice(0, 80) });
  // --- Hilfe zu fremder Schreibweise, ganze Schleife
  const says = async (source) => { if (await vis('#coach')) await key('F1'); await type(source); await sleep(900); await help(); await sleep(500); return ev(`({ titel: document.querySelector('.coach-now h2').innerText, richtig: document.querySelector('.coach-now .right')?.innerText })`); };
  const w1 = await says('while (True) {\n    collect()\n}'), w2 = await says(`print('Ich hab's')`); P(N + '166: Vorschläge stimmen', w1.richtig?.includes('while (True):') && w2.richtig?.includes(`print("Ich hab's")`), [w1, w2]);
  // --- Lösung kopieren: echte Zwischenablage, also nur auf GitHub
  if (process.env.CI) {
    await t.command('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }); await type('a = 1'); await help(); for (let i = 0; i < 9 && (await vis('.coach-more .primary')); i++) { await click('.coach-more .primary'); await sleep(250); }
    await press('.coach-more button', 'Lösung kopieren'); await sleep(400); const said = await ev(`[...document.querySelectorAll('.coach-more button')].map(b => b.textContent)`), clip = await ev(`navigator.clipboard.readText()`), was = await api('peek'), same = (a) => (a ?? '').replace(/\r\n/g, '\n').trim();
    await key('F1'); await sleep(300); await ev(`document.querySelector('.cm-content').focus()`); await key('a', 2); await t.command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: 2, commands: ['paste'] }); await sleep(800); const asked = await vis('#dialog'), pasted = await code(); await key('F5'); const won = await until(async () => (await api('peek')).mission > was.mission, 60000);
    P(H + 'Lösung kopieren', said.includes('Kopiert') && same(pasted) === same(was.solution) && !asked && won, { said, clip: JSON.stringify(clip?.slice(0, 80)), soll: JSON.stringify(was.solution.slice(0, 80)), pasted, asked, won: Boolean(won) });
  }
}

if (part === 'b') {
  // --- Entwicklermodus
  await type('mein = 7'); await sleep(900); const own = await api('farm'); await click('#open-menu'); await sleep(300); await ev(`document.querySelector('#version').scrollIntoView()`);
  for (let i = 0; i < 4; i++) await click('#version'); await sleep(200); const four = await vis('#dialog'); await click('#version'); await sleep(500); const ask = await dialog(); await reloaded(() => click('#dialog .primary')); await sleep(900); if (await vis('#play')) await click('#play'); await sleep(900); await quiet();
  const devOn = await vis('#dev'), isDev = (await api('init')).developer, there = await api('farm');
  P(D + 'Öffnen', !four && ask?.title === 'Entwicklermodus' && ask.ok === 'Öffnen' && devOn && isDev && JSON.stringify(there.scripts) !== JSON.stringify(own.scripts), { four, ask, devOn });
  await t.jump('all_tiles'); await quiet(); const z0 = await api('farm'); await bar('+1 Minute'); const z1 = await api('farm'); await bar('+10 Minuten'); const z2 = await api('farm');
  const ripe = () => poke('out = sum(world.progress(c) >= 1 for row in world.cells for c in row if c.kind)'); await poke('for row in world.cells:\n    for c in row:\n        c.t0 = world.time'); const g0 = await ripe(); await bar('+1 Minute'); const g1 = await ripe();
  P(D + 'Zeit vor', Math.abs(z1.time - z0.time - 60) < 1.5 && Math.abs(z2.time - z1.time - 600) < 1.5 && g1 > g0, { sekunden: [z1.time - z0.time, z2.time - z1.time], reif: [g0, g1] });
  const lasts = async () => { await t.run('wait(24)'); await until(async () => (await api('peek')).running, 8000, 40); const from = Date.now(); await until(async () => !(await api('peek')).running, 60000, 60); return Date.now() - from; };
  const slow = await lasts(); await ev(`(n => { n.closest('details').open = true; n.click(); })(document.querySelector('#dev input[type=checkbox]'))`); await sleep(500); const fast = await lasts(); await ev(`document.querySelector('#dev input[type=checkbox]').click()`); await sleep(300);
  P(D + '20× so schnell', slow > 8000 && fast < slow / 8, { slow, fast });
  const score = async () => { const p = await api('progress'); return [p.feats.filter((f) => f.done).length, p.stars]; }, kept = async () => { await t.calm(); await click('#open-menu'); await sleep(300); const x = [await text('#open-riddles small'), await text('#open-projects small')]; await t.calm(); return x; };
  await quiet(); await bar('Alles offen'); const s0 = await score(), r0 = await kept(); await bar('Alles geschafft'); await quiet(); const s1 = await score(), r1 = await kept(); await bar('Alles offen'); await quiet(); const s2 = await score(), r2 = await kept(), full = (x) => { const [a, b] = x.split('/').map(Number); return a === b; };
  P(D + 'Alles geschafft, Alles offen', s1[0] >= 19 && s0[0] < 5 && s2[0] < 5 && r1.every(full) && !r0.some(full) && !r2.some(full), { s0, s1, s2, r0, r1, r2 });
  await bar('Zurück zu meinem Spiel').catch(() => {}); await until(async () => !(await vis('#dev')) && (await ev(`document.querySelector('#play')?.disabled === false`)), 30000); if (await vis('#play')) await click('#play'); await sleep(900); await quiet();
  const back = await api('farm'), backCode = await code();
  P(D + 'Zurück zu meinem Spiel', !(await vis('#dev')) && back.mission === own.mission && JSON.stringify([back.items, back.levels, back.scripts]) === JSON.stringify([own.items, own.levels, own.scripts]) && Math.abs(back.time - own.time) < 0.01 && backCode === 'mein = 7', { mission: [own.mission, back.mission], zeit: [own.time, back.time], backCode });
  // --- Neue Namen und Geschichte aus
  await t.developer(); await quiet(); await t.jump('limit'); await quiet(); await click('#mission-news'); await sleep(500); let early = 0;
  for (let i = 0; i < 8 && (await text('#concept .primary')) !== 'Selbst ausprobieren'; i++) { early += await vis('#concept .names'); await click('#concept .primary'); await sleep(700); }
  const names = flat(await text('#concept .names')); P(E + 'So heißt es im Code', !early && /^So heißt es im Code .+ = (Item|Upgrade|Thing)\.[A-Z]+/i.test(names), names); await t.calm();
  const tell = async (on) => { await click('#open-menu'); await sleep(300); await choose('#story', on); await sleep(500); await t.calm(); }, first = async (k) => { await t.jump(k); const came = await until(() => ev(`document.querySelector('#concept').open`), 15000); await sleep(600); const x = came && [await text('#concept small'), await text('#concept h2')]; await quiet(); return x; };
  await tell(false); const off = await first('ask'); await tell(true); const on = await first('first_drill'), good = /^Erklärung/i.test(off?.[0]) && /^Logbuch$/i.test(on?.[0]);
  P(E + 'Geschichte aus', good, { off, on }); P('Einstellungen › Spiel › Geschichte erzählen', good, { off, on });
}
if (part === 'g') {
  // --- Handbuch umblättern: zwei Seiten erst, wenn das Buch breit genug ist
  await t.command('Emulation.setDeviceMetricsOverride', { width: 2560, height: 1300, deviceScaleFactor: 1, mobile: false }); await sleep(900); await click('#open-handbook'); await sleep(1500);
  const place = () => ev(`document.querySelector('#handbook .pages').innerText.match(/Seiten? \\d+( und \\d+)? von \\d+/)?.[0]`), book = () => text('#handbook article h2'), off = (w) => ev(`document.querySelector('#handbook .pages .${w}').disabled`), turn = async (w) => { await click(`#handbook .pages .${w}`); await sleep(1100); };
  const k1 = await book(); await click('#handbook .leafing .after'); await sleep(1200); const k2 = await book();
  const s1 = await until(place, 5000), b1 = await off('before'), count = Number(s1?.split(' ').at(-1)), seen = [s1]; while (!(await off('after')) && seen.length < 20) { await turn('after'); seen.push(await place()); }
  await t.shot('handbuch'); await click('#handbook .leafing .after'); await sleep(1200); const k3 = await book(), s3 = await place(); while (!(await off('after'))) await turn('after'); await click('#handbook .leafing .before'); await sleep(1200); const k4 = await book(); while (!(await off('after'))) await turn('after'); await turn('before'); const s4 = await place();
  P('Fenster › Handbuch bedienen › Umblättern', b1 && count > 2 && seen.length === count / 2 && seen.every((x, i) => x === `Seite ${i * 2 + 1} und ${i * 2 + 2} von ${count}`) && s4 === seen.at(-2) && k1 === init.handbook[0][0] && k2 === init.handbook[1][0] && k3 === init.handbook[2][0] && k4 === k2, { seen, k1, k2, k3, s3, k4, s4 });
}
if (part === 'c') {
  // --- Freies Spiel, die Station steht
  await poke('world.unlock("station") if not world.station_at else None\nworld.station_at = world.station_at or world.time\nworld.mission = len(missions.MISSIONS)\nfor u in world.levels: world.levels[u] = max(world.levels[u], 1)'); await t.reload(); await quiet();
  await poke('world.free.task = {"day": today, "kind": "signals", "done": False, "goals": [freeplay._goal(world, "signals", "data", 25)]}'); await sleep(900); const card = flat(await text('#mission'));
  await t.pace(20); await t.run('while True:\n    if can_collect():\n        collect()\n    wait(1)'); await sleep(400); await poke('world.solved += 24'); await sleep(900); const nearly = flat(await text('#mission .goals')); await ev('window.toasts = []'); await poke('world.solved += 1'); const done = await t.toast('Aufgabe des Tages', 15000); await t.stop();
  P(F + 'Funkdienst', /Funkdienst/.test(card) && /Funkrätsel 0 von 25/.test(card) && /24 von 25/.test(nearly) && done, { card, nearly, done });
  // --- Eigenes Ziel in einer Minute: zählt nur, was in einer Spielminute zusammenkommt
  await t.pace(4); await quiet(); await click('#mission-free'); await sleep(500); const opened = await vis('#free'); await choose('#free [name=kind]', 'minute'); await choose('#free [name=amount]', '8'); await choose('#free [name=item]', 'nodule'); await ev(`document.querySelector('.free-own .primary').scrollIntoView({ block: 'center' })`); await click('.free-own .primary'); await sleep(700); const line = flat(await text('.free-own .goals')); await click('#free .close');
  const gain = (n, at) => poke(`world.gains.append((world.time - ${at}, "nodule", ${n}))\nworld.total["nodule"] += ${n}`); await poke('world.gains.clear()\nworld.free.own["goals"][0]["since"] -= 500'); await ev('window.toasts = []');
  await poke('world.gains.clear()\nworld.free.own["goals"][0]["best"] = 0'); await t.run('while True:\n    wait(1)'); await gain(5, 0); await sleep(700); const b1 = await poke('out = world.free.own["goals"][0]["best"]'); await poke('world.gains.clear()'); await gain(6, 90); await gain(3, 1); await sleep(700); const b2 = await poke('out = [world.free.own["goals"][0]["best"], world.free.own["done"]]'); await gain(6, 1); const got = await t.toast('Dein Ziel', 15000); await t.stop();
  P(F + 'Eigenes Ziel in einer Minute', /in einer Minute 0 von 8/.test(line) && b1 === 5 && b2[0] === 5 && !b2[1] && got, { opened, line, b1, b2, got });
  // --- Meer: höchstens 45 Spielsekunden, die Strömung verdoppelt
  const flow = () => poke('from game import sea\nfor i in range(200):\n    sea.stage(world, "current")\n    if sea.now(world)["item"] == "nodule": break\nout = sea.now(world)');
  await t.pace(4); const event = await flow(); await sleep(900); const words = await text('#sea'), left = () => ev(`Number(document.querySelector('#sea').style.getPropertyValue('--left'))`), had = await poke('out = dict(world.items)'); await t.run('while True:\n    wait(0.5)');
  const seen = []; let gone = null; for (let i = 0; i < 400 && gone === null; i++) { const [now, there] = [await poke('from game import sea\nout = [world.time, bool(sea.now(world))]'), await vis('#sea')]; if (there) seen.push(await left()); else if (!now[1]) gone = now[0]; await sleep(80); }
  const lost = await poke('out = dict(world.items)'); await t.stop();
  const falls = seen.every((n, i) => !i || n <= seen[i - 1]), begun = await poke('from game import sea\nimport random\nn = 1\nout = world.sea["since"] + n * sea.CYCLE + random.Random(f"{world.sea[\'seed\']} {n}").uniform(sea.FIRST, sea.CYCLE - sea.LASTS)');
  P(M + 'Zeitbalken', event.left <= 45 && falls && seen.length > 10 && seen[0] > 0.85 && seen.at(-1) < 0.12 && gone - begun < 48 && JSON.stringify(had) === JSON.stringify(lost), { balken: [seen[0], seen.at(-1)], dauer: gone - begun });
  const pick = async () => { await poke('c = world._cell(world.drones[0])\nc.kind = "nodule"\nc.t0 = -10 ** 6'); const x = (await api('farm')).items.nodule; await t.run('collect()'); await until(async () => (await api('farm')).items.nodule > x, 9000); await sleep(300); return (await api('farm')).items.nodule - x; };
  const plain = await pick(); await flow(); const twice = await pick(); P(M + 'Strömung', /^Strömung: Knollen doppelt$/.test(words) && plain > 0 && twice === 2 * plain, { words, plain, twice });
}
if (part === 'd') {
  // --- Frage nach Feedback, ab Mission 27, einmal
  await ev(`localStorage.removeItem('asked')`); await t.reload(); await quiet(); const now = (await api('peek')), before = await vis('#dialog'); await type(now.solution); await sleep(500); await key('F5'); await until(async () => (await api('peek')).mission > now.mission, 60000); await t.stop();
  const d = await until(async () => { const x = await dialog(); if (!x) await t.calm(); return x; }, 40000); await t.shot('frage'); if (d) await click('#dialog [data-cancel]'); await sleep(500); const kept = await ev(`localStorage.getItem('asked')`);
  const n2 = await api('peek'); await type(n2.solution); await sleep(500); await key('F5'); await until(async () => (await api('peek')).mission > n2.mission, 60000); await t.stop(); let again = false; for (let i = 0; i < 60; i++) { if (await vis('#dialog')) again = true; else await t.calm(); await sleep(250); }
  P('Spielstände › Feedback › Frage unterwegs', now.mission >= 25 && !before && d?.title === 'Darf ich dich kurz etwas fragen?' && d.no === 'Lieber nicht' && kept === 'once' && !again, { mission: now.mission + 1, d, kept, again });
}
if (part === 'e') {
  const was = await api('farm'), m = init.missions[was.mission], card = flat(await text('#mission p')); await t.run((await api('peek')).solution); await until(async () => (await api('farm')).mission > was.mission, 30000); const got = await api('farm');
  P(N + '171: Mission 2 sammelt wirklich etwas', was.mission === 1 && got.mission === 2 && got.items.nodule - was.items.nodule > (got.paid.find(([k]) => k === m.key)?.[1].nodule ?? 0), { card, vorher: was.items.nodule, nachher: got.items.nodule, belohnung: got.paid });
}
if (part === 'f') {
  // --- Erfolge, die im großen Skript zusammenfielen
  const NOTES = `(() => { window.notes = []; new MutationObserver(() => { const at = performance.now(), last = window.notes.at(-1); if (last && last.bis === undefined) last.bis = Math.round(at - last.at); const n = document.querySelector('#toast'); if (n.childElementCount) window.notes.push({ at, text: [...n.children].map((x) => x.textContent).filter(Boolean), zeichen: Boolean(n.querySelector('svg')) }); }).observe(document.querySelector('#toast'), { childList: true }); })()`;
  const feat = async (k) => (await api('progress')).feats.find((f) => f.key === k), note = async (name, ms = 30000) => { const get = () => ev(`window.notes.find((n) => n.text.includes(${JSON.stringify(name)}))`); const n = await until(async () => { await t.calm(); return get(); }, ms); await sleep(4600); return n && { ...n, ...(await get()) }; };
  const row = async (name) => { await t.calm(); await click('#open-menu'); await sleep(300); await click('#open-progress'); await sleep(600); const x = await ev(`(n => [n.querySelector('b').textContent, n.classList.contains('done'), n.querySelector('small')?.textContent ?? ''])([...document.querySelectorAll('.feats li')].find((n) => n.innerText.includes(${JSON.stringify(name)})))`); await t.calm(); return x; };
  await poke('for u in ("fleet", "drones", "launch"):\n    if u in world.levels: world.levels[u] = 9\nfor i in world.items: world.items[i] = world.total[i] = 10 ** 8\nfor u, k in B.UPGRADES.items():\n    if u not in ("surface", "station", "outer_field", "lookout"): world.levels[u] = len(k[3])\nfrom game import developer\ndeveloper.resize(world)'); await t.reload(); await ev(NOTES); await quiet();
  const work = (n) => `def work():\n    while True:\n        wait(1)\n\nfor i in range(${n}):\n    launch(work)\nwhile True:\n    wait(1)`; await t.run(work(2)); await until(async () => (await feat('crew')).have >= 3, 20000); await t.stop(); const c0 = await row('Eine ganze Flotte');
  await t.run(work(3)); const c1 = await note('Eine ganze Flotte'); await t.stop(); const c2 = await row('Eine ganze Flotte');
  P('Erfolge › Erfolge › Eine ganze Flotte', /3 von 4/.test(c0[2]) && !c0[1] && c1?.zeichen && (c1.bis ?? 5000) > 4000 && c2[1], { vorher: c0, meldung: c1, nachher: c2 });
  P('Bedienung › Neu › 201: Text zum Aufkleber', /Du findest (ihn|sie|es) im Spielmenü\.$/.test(c1?.text.at(-1) ?? ''), c1);
  await poke('w = world\nstarred = [m.key for m in missions.MISSIONS if feats.starred(m)]\nw.record.stars = {k: "os" for k in starred[:24] if k != "edge"}\nfor k in starred[24:]:\n    if len(w.record.stars) < 24 and k != "edge": w.record.stars[k] = "os"'); await sleep(500); const b0 = [await row('Eigener Kopf'), await row('Kurz und gut')];
  await ev('window.notes = []'); const now = await api('peek'); await t.pace(8); await t.run(now.solution); const won = await note('Mission geschafft', 60000), own = await note('Eigener Kopf'), short = await note('Kurz und gut'); await t.stop(); const b1 = [await row('Eigener Kopf'), await row('Kurz und gut')], proof = { vorher: b0, own, won, short, nachher: b1, alle: await ev('window.notes') };
  P('Erfolge › Erfolge › Kurz und gut', /24 von 25/.test(b0[1][2]) && short?.zeichen && (short.bis ?? 5000) > 4000 && b1[1][1], proof);
  P('Erfolge › Erfolge › Eigener Kopf', /24 von 25/.test(b0[0][2]) && own?.zeichen && (own.bis ?? 5000) > 4000 && b1[0][1], proof);
}
if (part === 'h') {
  // --- „Noch einmal“ bringt keine zweite Belohnung. Die Farm steht dabei still, sonst zählt deren Ernte mit
  await t.stop(); await click('#mission-all'); await sleep(500); await ev(`document.querySelectorAll('.missions-list details').forEach(d => d.open = true); (b => { b.setAttribute('data-hit', ''); b.scrollIntoView({ block: 'center' }); })([...document.querySelectorAll('.missions-list li')].find(n => n.index === 10).querySelector('button'))`); await sleep(200);
  const before = await api('farm'); await click('[data-hit]'); await sleep(1200); await type(init.missions[10].solution); await sleep(500); await ev('window.toasts = []'); await key('F5'); const toast = await t.toast('Übung geschafft', 30000); await sleep(800); const back = await text('#mission-end'); await click('#mission-end'); await sleep(800); const after = await api('farm'), where = await tab();
  P('Fenster › Alle Missionen › Übung geschafft', toast && !toast.some((x) => /^\+/.test(x)) && back === 'Zurück zur Mission' && where === 'main.py' && JSON.stringify([before.items, before.mission]) === JSON.stringify([after.items, after.mission]) && after.paid.slice(before.paid.length).every(([, x]) => !Object.keys(x).length), { toast, back, where, bezahlt: after.paid, vorher: before.items, nachher: after.items });
}
await close();
