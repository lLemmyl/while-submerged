// Fenster: Erklärung, Alle Missionen, Was kann ich schon?, Handbuch
import { begin, sleep, until } from './kit.mjs';
const t = await begin('windows', { mission: 'edge', calm: false });
const { P, vis, text, key, press, click, ev, api, close, code, write, dialog, type, shot } = t, E = 'Fenster › Erklärungsfenster › ', M = 'Fenster › Alle Missionen › ', T = 'Fenster › Was kann ich schon? › ', H = 'Fenster › Handbuch bedienen › ';
await t.enter();
const init = await api('init'), inCode = () => ev(`document.querySelector('#editor').contains(document.activeElement)`), tab = () => text('#files [aria-selected=true]');
let stale = 0;
/** Beim Springen kann noch die Erklärung der alten Mission aufgehen, die zählt nicht */
const hop = async (k) => { await t.jump(k); if (await vis('#concept')) { stale++; t.say('beim Sprung zu', k, 'ging auf:', await text('#concept h2')); await click('#concept .close'); await sleep(300); } };
const waits = async () => t.waitFor(`document.querySelector('#concept').open`, 12000);
// --- Mission 38 beginnt einen Abschnitt: erst das Logbuch, dann die Erklärung
await waits(); await sleep(500);
const p1 = await ev(`({ kopf: document.querySelector('#concept small').textContent, titel: document.querySelector('#concept h2').textContent, bild: Boolean(document.querySelector('#concept .picture svg, #concept .picture img, #concept .picture *')), text: document.querySelector('#concept .what').textContent.length })`);
await click('#concept .primary'); await sleep(900); const p2 = await text('#concept small');
P(E + 'Logbuch-Seite', p1.kopf === 'Logbuch' && p1.bild && p1.text > 40 && p1.titel === init.missions[37].section[0] && /^Erklärung/i.test(p2), { p1, p2 });
for (let i = 0; i < 8 && (await text('#concept .primary')) !== 'Selbst ausprobieren'; i++) { await click('#concept .primary'); await sleep(700); }
await click('#concept .primary'); await sleep(500);
const tried = !(await vis('#concept')) && (await inCode());
await click('#mission-news'); await sleep(400); await click('#concept .close'); await sleep(400); const byX = !(await vis('#concept'));
await click('#mission-news'); await sleep(400); await key('Escape'); await sleep(400);
P(E + 'Schließen', byX && !(await vis('#concept')), [byX]);
await click('#mission-news'); await sleep(400); await click('#concept [data-book]'); await sleep(900);
const chapter = await text('#handbook article h2');
P(E + 'Handbuch', (await vis('#handbook')) && !(await vis('#concept')) && chapter === init.handbook[init.missions[37].book][0], [chapter, init.handbook[init.missions[37].book][0]]);
await click('#handbook .close');

await t.developer(); if (!(await ev(`document.querySelector('.dev-body').hidden`))) await click('#dev > button');
await hop('fix_loop'); await waits(); await sleep(400);
for (let i = 0; i < 8 && (await text('#concept .primary')) !== 'Selbst ausprobieren'; i++) { await click('#concept .primary'); await sleep(700); }
await click('#concept .primary'); await sleep(1200);
P(E + 'Selbst ausprobieren', tried && (await inCode()) && (await tab()) === 'Übung', { tried, tab: await tab() });
await hop('limit'); await waits(); await sleep(400); let early = 0;
for (let i = 0; i < 8 && (await text('#concept .primary')) !== 'Selbst ausprobieren'; i++) { early += await vis('#concept .names'); await click('#concept .primary'); await sleep(700); }
const names = (await text('#concept .names')).replace(/\s+/g, ' ');
P(E + 'So heißt es im Code', !early && /^So heißt es im Code .*Item\.ORE/i.test(names), names); await t.calm();
// Geschichte aus: anderer Abschnitt, keine Logbuch-Seite, Erklärung bleibt
await click('#open-menu'); await t.choose('#story', false); await sleep(400); await click('#close-menu');
await hop('ask'); await waits(); await sleep(500); const offHead = await text('#concept small'); await t.calm();
await click('#open-menu'); await t.choose('#story', true); await sleep(400); await click('#close-menu');
await hop('first_drill'); await waits(); await sleep(500); const onHead = await text('#concept small'); await t.calm();
P(E + 'Geschichte aus', /^Erklärung/i.test(offHead) && /^Logbuch$/i.test(onHead), { aus: offHead, an: onHead });
P('Einstellungen › Spiel › Geschichte erzählen', /^Erklärung/i.test(offHead) && /^Logbuch$/i.test(onHead), { aus: offHead, an: onHead });

// --- Alle Missionen
await t.jump('limit'); await t.explained();
await click('#mission-all'); await sleep(500);
const total = (await text('#missions-total')).trim(), width = await ev(`document.querySelector('#missions-total').style.getPropertyValue('--p')`), open = await ev(`[...document.querySelectorAll('.missions-list details[open]')].map(d => d.querySelector('summary').firstChild.textContent)`);
P(M + 'Übersicht', total === '43 von 178 geschafft' && Math.abs(parseFloat(width) - 43 / 1.78) < 0.1 && open.join() === init.missions[43].section[0], { total, width, open });
await ev(`document.querySelectorAll('.missions-list details').forEach(d => d.open = true)`);
const rows = await ev(`[...document.querySelectorAll('.missions-list li')].map(n => ({ i: n.index, art: n.className, wort: n.querySelector('small').textContent, sterne: n.querySelector('.stars')?.innerText ?? '', knopf: [...n.querySelectorAll('button')].map(b => b.textContent) }))`);
const kinds = (a) => rows.filter((r) => r.art === a);
P(M + 'Zustände', rows.length === 178 && kinds('done').length === 43 && kinds('done').every((r) => r.wort === 'geschafft') && kinds('now').length === 1 && kinds('now')[0].i === 43 && /^deine Mission · Belohnung: \+/.test(kinds('now')[0].wort) && kinds('later').every((r) => r.wort === 'kommt noch') && kinds('done').some((r) => /[★☆] Selbst gelöst/.test(r.sterne)), { jetzt: kinds('now'), sterne: kinds('done').find((r) => r.sterne) });
const shown = () => ev(`[...document.querySelectorAll('.missions-list li')].filter(n => !n.hidden).map(n => n.index)`);
const seek = async (w) => { await ev(`(() => { const n = document.querySelector('#missions-find input'); n.focus(); n.select(); })()`); await key('a', 2); await key('Backspace'); await write(w); await sleep(300); return shown(); };
const found = await seek('range'), some = found.map((i) => init.missions[i].title), junk = await seek('qwxyz'), msg = await text('.nothing');
P(M + 'Suche', found.length > 0 && found.length < 40 && found.includes(54) && junk.length === 0 && msg === 'Dazu gibt es keine Mission.', { some, msg });
await seek(' '); await press('#missions-find button', 'Köpfchen'); const smart = await shown(), skipKnob = await ev(`document.querySelectorAll('#missions-find button')[2].hidden`);
await press('#missions-find button', 'Alle'); const all = await shown(); await t.calm();
// Übersprungenes gibt es nach „Ich kann schon programmieren“, dort geht es weiter
await click('#mission-all'); await sleep(500);
await ev(`document.querySelectorAll('.missions-list details').forEach(d => d.open = true)`);
await ev(`(n => { n.setAttribute('data-again', ''); n.scrollIntoView({ block: 'center' }); })([...document.querySelectorAll('.missions-list li')].find(n => n.index === 5).querySelector('button'))`);
await t.calm(); await t.run('while True:\n    collect()\n    wait(1)'); await sleep(800); await api('dev', { action: 'done', value: false }); await sleep(500); await t.run('while True:\n    collect()\n    wait(1)');
await click('#mission-all'); await sleep(400);
const again = async (i, word = 'Noch einmal') => { if (!(await vis('#missions'))) { await click('#mission-all'); await sleep(500); } await ev(`document.querySelectorAll('.missions-list details').forEach(d => d.open = true)`); await sleep(100); await ev(`(() => { document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit')); const b = [...document.querySelectorAll('.missions-list li')].find(n => n.index === ${i}).querySelector('button'); b.setAttribute('data-hit', ''); b.scrollIntoView({ block: 'center' }); })()`); await sleep(200); const says = await text('[data-hit]'); await click('[data-hit]'); await sleep(1200); return says === word; };
const right = await again(5), note = await text('#mission-note'), run1 = (await api('peek')).running, badge = await text('#mission .badge');
P(M + 'Noch einmal', right && (await tab()) === 'Übung' && /^Übung$/i.test(badge) && (note === 'Deine Farm arbeitet dabei weiter.' || note === 'Du siehst ein Übungsfeld. Deine Farm arbeitet im Hintergrund weiter.') && run1, { note, badge, run1 });
await click('#mission-end'); await sleep(700);
P(M + 'Übung beenden', (await tab()) === 'main.py' && (await api('peek')).running && !(await vis('#mission-end')), [await tab(), (await api('peek')).running]);
const first = [];
for (const i of [10, 26]) { await again(i); first.push([await text('#mission-note'), await ev(`document.querySelector('#open-upgrades').disabled`)]); await click('#mission-end'); await sleep(600); first.push(await ev(`document.querySelector('#open-upgrades').disabled`)); }
P(M + 'Upgrades gesperrt', first[0][1] === true && /Übungsfeld/.test(first[0][0]) && first[1] === false && first[2][1] === true && first[3] === false, first);
const bank = async () => (await api('farm')).items, before = await bank();
await again(10); await type(init.missions[10].solution); await sleep(500); await ev(`window.toasts = []`); await key('F5'); const doneToast = await t.toast('Übung geschafft', 30000); await sleep(600);
const back = await text('#mission-end'); const paid = (await api('farm')).paid.length; await click('#mission-end'); await sleep(600);
P(M + 'Übung geschafft', doneToast && !doneToast.some((x) => /^\+/.test(x)) && back === 'Zurück zur Mission' && (await tab()) === 'main.py' && JSON.stringify(await bank()) === JSON.stringify(before), { doneToast, back, paid });
await t.stop();
// Auffrischung
await api('dev', { action: 'refresher' }); await sleep(900);
const dot = await ev(`document.querySelector('#mission-all').classList.contains('dot')`); await click('#mission-all'); await sleep(400); const offer = await text('#refresh span');
P(M + 'Auffrischung', dot && /^Kurz auffrischen: „.+“$/.test(offer), { dot, offer });
await click('#refresh [data-yes]'); await sleep(1000); const opened = (await tab()) === 'Übung', title = await text('#mission h2');
P(M + 'Üben', opened && offer.includes(title), { offer, title }); await click('#mission-end'); await sleep(500);
await api('dev', { action: 'refresher' }); await sleep(900); await click('#mission-all'); await sleep(400); await click('#refresh [data-no]'); await sleep(900);
const goneNow = !(await vis('#refresh')) && !(await ev(`document.querySelector('#mission-all').classList.contains('dot')`)); await t.calm(); await t.reload();
P(M + 'Heute nicht', goneNow && !(await ev(`document.querySelector('#mission-all').classList.contains('dot')`)), goneNow);

// --- Was kann ich schon?
const topics = async () => { await click('#open-menu'); await sleep(200); await click('#open-topics'); await sleep(500); };
await topics();
const head = (await text('#topics .total')).trim(), part = await ev(`[...document.querySelectorAll('.topics-list section')].map(s => [s.querySelector('h3').firstChild.textContent, s.querySelector('small').textContent, s.querySelectorAll('button.done').length, s.querySelectorAll('li').length])`);
const sum = part.reduce((n, x) => n + x[2], 0), whole = part.reduce((n, x) => n + x[3], 0);
P(T + 'Liste', head === `${sum} von ${whole} Themen` && sum > 10 && part.every((x) => x[1] === `${x[2]} von ${x[3]}`), { head, part: part.slice(0, 4) });
const grey = await ev(`(n => ({ tag: n.tagName, farbe: getComputedStyle(n).color, bunt: getComputedStyle(document.querySelector('.topics-list .done')).color, knopf: Boolean(n.closest('button')) }))([...document.querySelectorAll('.topics-list li > span')].at(-1))`);
P(T + 'Spätere Themen', grey.tag === 'SPAN' && !grey.knopf && grey.farbe !== grey.bunt, grey);
const topic = await ev(`(n => { n.setAttribute('data-topic', ''); return n.textContent.replace('✓ ', ''); })([...document.querySelectorAll('.topics-list .done')][3])`); await click('[data-topic]'); await sleep(700);
const mission = init.missions.find((m) => m.topics.includes(topic)), heading = await text('#concept h2');
P(T + 'Thema anklicken', (await vis('#concept')) && !(await vis('#topics')) && mission.concepts[0].title === heading, { topic, heading }); await t.calm();

// --- Übersprungen und nachholen
await t.jump('pause'); await t.explained(); await ev(`localStorage.setItem('asked-explain','1')`); await api('head_start', { key: 'first_drill' }); await t.reload(); await t.explained(6000);
await click('#mission-all'); await sleep(500); await press('#missions-find button', 'Übersprungen'); const skipped = await shown();
P(M + 'Filter', smart.length > 20 && smart.every((i) => init.missions[i].challenge) && skipKnob && all.length === 178 && skipped.length > 10 && skipped.every((i) => i >= 1 && i < 26), { smart: smart.length, ohne: skipKnob, skipped });
const store = await bank(), catchUp = await again(1, 'Nachholen'); await sleep(500); const explains = await vis('#concept'); for (let i = 0; i < 6 && (await vis('#concept')); i++) { await click('#concept .primary'); await sleep(500); }
const practising = (await tab()) === 'Übung'; await type(init.missions[1].solution); await sleep(500); await ev(`window.toasts = []`); await key('F5'); const prize = await t.toast('Übung geschafft', 30000); await sleep(500);
const rich = await bank(); await click('#mission-end').catch(() => {}); await sleep(400);
P(M + 'Nachholen', catchUp && explains && practising && prize?.some((x) => /^\+/.test(x)) && Object.keys(rich).some((k) => rich[k] > store[k]), { catchUp, explains, practising, prize });
await t.calm();

// --- Handbuch, breit genug für zwei Seiten nebeneinander
await t.command('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1000, deviceScaleFactor: 1, mobile: false }); await sleep(600);
await click('#open-handbook'); await sleep(700);
const place = () => ev(`document.querySelector('#handbook').innerText.match(/Seiten? \\d+( und \\d+)? von \\d+/)?.[0]`), book = () => text('#handbook article h2'), knobs = await ev(`[...document.querySelectorAll('#handbook button')].filter(b => b.getClientRects().length && /[←→‹›]|blätter|Seite/i.test(b.textContent + b.ariaLabel + b.title)).map(b => (b.ariaLabel ?? b.textContent) + '#' + b.className)`);
const s1 = await place(), k1 = await book();
await ev(`document.querySelector('#handbook .pages .after').setAttribute('data-fwd', ''); document.querySelector('#handbook .pages .before').setAttribute('data-bwd', '')`);
await click('[data-fwd]'); await sleep(900); const s2 = await place(); await click('[data-bwd]'); await sleep(900); const s3 = await place();
for (let i = 0; i < 40 && !(await ev(`document.querySelector('[data-fwd]').disabled`)); i++) { await ev(`document.querySelector('[data-fwd]').click()`); await sleep(500); }
const sLast = await place(); await click('#handbook .leafing .after'); await sleep(900); const k2 = await book(); await ev(`document.querySelector('#handbook .leafing .before').click()`); await sleep(900);
P(H + 'Umblättern', s1 && s2 !== s1 && s3 === s1 && k1 === init.handbook[0][0] && k2 === init.handbook[1][0] && (await book()) === k1, { knobs, s1, s2, s3, sLast, k1, k2 });
await key('f', 2); await sleep(200); const inField = await ev(`document.activeElement.id === 'handbook-search'`); const noFind = !(await vis('.cm-search'));
P(H + 'Strg+F', inField && noFind, { inField, noFind });
await write('Bohrer'); await sleep(300); const hits = await ev(`[...document.querySelectorAll('#handbook-found button')].map(b => b.innerText.replace(/\\n/g, ' · '))`);
await click('#handbook-found button'); await sleep(900); const there = await ev(`(n => n ? [n.textContent, n.getBoundingClientRect().top < innerHeight && n.getBoundingClientRect().left < innerWidth && n.getBoundingClientRect().left > 0] : null)(document.querySelector('#handbook .hit'))`);
P(H + 'Suche', /^Bohrer|· Bohrer$/.test(hits[0]) && ((there?.[0].startsWith('Bohrer') && there[1]) || /Bohrer/.test(await book())), { hits: hits.slice(0, 4), there, kapitel: await book() });
const find = async (w) => { await ev(`(n => { n.focus(); n.select(); })(document.querySelector('#handbook-search'))`); await key('a', 2); await key('Backspace'); await write(w); await sleep(300); };
await find('qwxyz'); const nothing = await text('#handbook-found');
P(H + 'Kein Treffer', /^Nichts gefunden\. Versuch es mit einem einzelnen Wort/.test(nothing), nothing);
await find('schleife'); const loops = await ev(`[...document.querySelectorAll('#handbook-found button')].map(b => b.innerText.replace(/\\n/g, ' · '))`);
P('Bedienung › Neu › 173: Handbuch-Suche', /^Schleife( ·|$)/.test(loops[0]), loops.slice(0, 4));
await find('Kristall'); const target = await ev(`document.querySelector('#handbook-found button').firstChild.textContent`); await key('Enter'); await sleep(800); const hit = await ev(`document.querySelector('#handbook .hit')?.textContent ?? document.querySelector('#handbook article h2').textContent`);
await find('Kristall'); await key('Escape'); await sleep(200); const still = (await vis('#handbook')) && (await ev(`document.querySelector('#handbook-search').value`)) === ''; await key('Escape'); await sleep(300); const shut = !(await vis('#handbook'));
P(H + 'Enter und Esc in der Suche', hit.includes(target) && still && shut, { target, hit, still, shut });
await click('#open-handbook'); await sleep(400); await click('#handbook .close'); await sleep(200); const c1 = !(await vis('#handbook')); await click('#open-handbook'); await sleep(400); await click('#open-handbook'); await sleep(200); const c2 = !(await vis('#handbook'));
P(H + 'Schließen', c1 && c2 && shut, [c1, c2, shut]);
await close();
