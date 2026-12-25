// Einstellungen: Anzeige und Spiel, Deine Drohne, Programm mitnehmen
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { begin, sleep, until } from './kit.mjs';
const t = await begin('settings', { mission: 'edge' });
const { P, vis, text, key, press, click, ev, api, close, code, type, choose, command, reloaded } = t, A = 'Einstellungen › Anzeige › ', G = 'Einstellungen › Spiel › ', M = 'Einstellungen › Programm mitnehmen … › ';
const menu = async () => { if (!(await vis('#menu'))) await click('#open-menu'); await sleep(250); }, playing = () => ev(`!document.body.classList.contains('menu') && document.querySelector('#panel').checkVisibility()`);
// --- Sprache
const mine = 'eigenes = 1\nprint(eigenes)'; await type(mine); await sleep(800);
const words = () => ev(`[document.querySelector('#stop span').textContent, document.querySelector('#open-handbook').textContent, document.querySelector('#mission h2').textContent, document.querySelector('#mission-all').firstChild.textContent, document.querySelector('.resource:not([hidden]) small').textContent, document.documentElement.lang]`), de = await words();
const tongue = async (l) => { await menu(); await reloaded(() => choose('#language', l)); await sleep(1500); await t.calm(); return { woerter: await words(), imSpiel: await playing(), code: await code() }; };
const en = await tongue('en'), auto = await tongue('auto'), back = await tongue('de');
P(A + 'Sprache Automatisch, Deutsch, English', en.woerter[0] === 'Stop' && en.woerter[1] === 'Handbook' && en.woerter[4] === 'Nodules' && en.woerter.every((w, i) => i === 0 || w !== de[i]) && [en, auto, back].every((x) => x.imSpiel && x.code === mine) && ['de', 'en'].includes(auto.woerter[5]) && JSON.stringify(back.woerter) === JSON.stringify(de), { de, en, auto, back });
P('Bedienung › Englisch › Zurück auf Deutsch', JSON.stringify(back.woerter) === JSON.stringify(de), back);
// --- Grafik, Codegröße
await menu(); await choose('#quality', 'auto'); await until(async () => /\(/.test(await ev(`document.querySelector('#quality option').textContent`)), 5000); const auto2 = await ev(`document.querySelector('#quality option').textContent`); await choose('#quality', 'low');
P(A + 'Grafik Automatisch', /^Automatisch \((Ultra|Hoch|Mittel|Niedrig)\)$/.test(auto2), auto2);
const sizes = []; const measure = () => ev(`[parseFloat(getComputedStyle(document.querySelector('.cm-content')).fontSize), parseFloat(getComputedStyle(document.querySelector('.console')).fontSize), parseFloat(getComputedStyle(document.querySelector('#mission p')).fontSize), parseFloat(getComputedStyle(document.querySelector('#run')).fontSize)]`);
for (const v of ['0.88', '1', '1.2', '1.45', '1.8']) { await menu(); await choose('#code', v); await sleep(300); sizes.push(await measure()); } await choose('#code', '1');
P(A + 'Größe des Codes', sizes.every((s, i) => !i || s[0] > sizes[i - 1][0] && s[2] === sizes[0][2] && s[3] === sizes[0][3]), sizes);
// --- Vorlesen: erst mit deutscher Stimme, dann ohne
const voices = (list) => ev(`(() => { speechSynthesis.getVoices = () => ${JSON.stringify(list)}; speechSynthesis.dispatchEvent(new Event('voiceschanged')); })()`);
await voices([{ name: 'Probe', lang: 'de-DE', localService: true, default: true }]); await menu(); await choose('#read', false); await choose('#read', true); await sleep(200); const noNote = !(await vis('#read-note')); await t.calm();
const spots = { mission: await ev(`[...document.querySelectorAll('#mission .read, [data-read]')].some(n => n.checkVisibility() && n.closest('#mission') && n.textContent === 'Vorlesen')`) };
await key('F1'); await sleep(700); spots.hilfe = await text('#coach .read'); await click('#coach .close'); await click('#mission-news'); await sleep(500); spots.erklaerung = await text('#concept .read'); await t.calm();
await voices([{ name: 'Probe', lang: 'fr-FR', localService: true }]); await menu(); await sleep(200); const note = await text('#read-note'); await choose('#read', false); await t.calm();
P(A + 'Knöpfe zum Vorlesen', noNote && spots.mission && spots.hilfe === 'Vorlesen' && spots.erklaerung === 'Vorlesen' && /fehlt noch eine deutsche Stimme/.test(note), { noNote, spots, note });

// --- Erklären, warum nichts passiert ist
const answers = async () => { await t.run('if get_x() == 99:\n    print(1)'); await t.waitFor(`document.querySelector('#stop').disabled`, 15000); await sleep(900); return ev(`document.querySelectorAll('.cm-line[data-answer]').length`); };
const a0 = await answers(); await menu(); await choose('#explain', false); await sleep(400); await t.calm(); const gone = await ev(`document.querySelectorAll('.cm-line[data-answer]').length`), a1 = await answers(); await menu(); await choose('#explain', true); await sleep(400); await t.calm(); const a2 = await answers();
P(G + 'Erklären, warum nichts passiert ist', a0 === 1 && gone === 0 && a1 === 0 && a2 === 1, { an: a0, sofort: gone, aus: a1, wiederAn: a2 });
// --- Knöpfe
await menu(); await click('#photo'); await sleep(500); P(G + 'Fotomodus F2', (await vis('#photo-bar')) && (await ev(`document.body.classList.contains('photo')`)), 'Fotomodus offen'); await key('Escape'); await sleep(500);
await menu(); await click('#show-tour'); await sleep(1200); const tour = await text('#tour small'); await key('Escape'); await sleep(500); P(G + 'Einführung', /^1 von [5-9]|^1 von 1\d/.test(tour), tour);
await menu(); await click('#open-feedback'); await sleep(500); P(G + 'Feedback geben', await vis('#feedback'), await text('#feedback h2')); await click('#feedback [data-cancel]'); await sleep(200);
await menu(); await click('#move-game'); await sleep(600); const move = await text('#runs'); await click('#runs [data-cancel]'); P(G + 'Spielstand mitnehmen', /Als Datei/.test(move) && /Spiel laden/.test(move), move);
await menu(); await click('#new-game'); await sleep(600); const reset = await text('#runs'), knobs = await ev(`[...document.querySelectorAll('#runs li button')].map(b => b.textContent)`); await click('#runs [data-cancel]'); P(G + 'Spielstand zurücksetzen', knobs.length > 0 && knobs.every((k) => k === 'Zurücksetzen') && /Welcher soll wieder bei null anfangen/.test(reset), reset);
await t.run('while True:\n    wait(1)'); await sleep(800); await menu(); await click('#to-start'); await sleep(900); const inMenu = await ev(`document.body.classList.contains('menu') && document.querySelector('#play').checkVisibility()`), p1 = await api('peek'); await sleep(1500); const p2 = await api('peek');
P(G + 'Hauptmenü', inMenu && p2.running && p2.time > p1.time, { inMenu, laeuft: p2.running, zeit: [p1.time, p2.time] }); await click('#play'); await sleep(900); await t.stop(); await t.calm();

// --- Deine Drohne: Gesperrtes
await menu(); await click('#open-look'); await sleep(700);
const looks = await ev(`[...document.querySelectorAll('.look-row button')].map(b => [b.disabled, b.querySelector('small')?.textContent ?? '', b.ariaPressed])`), earned = parseInt((await text('.look-count')).match(/\d+/)[0]);
const chosen = await ev(`document.querySelector('.look-row [aria-pressed=true]').dataset.pick`); const [x, y, w, h] = await t.rect('.look-row button:disabled'); await t.mouse('mousePressed', x + w / 2, y + h / 2, 1); await t.mouse('mouseReleased', x + w / 2, y + h / 2); await sleep(300);
P('Einstellungen › Deine Drohne › Gesperrt', looks.some(([off]) => off) && looks.every(([off, words]) => off === /^ab \d+ Erfolg(en)?$/.test(words)) && looks.every(([off, words]) => !off || parseInt(words.slice(3)) > earned) && chosen === (await ev(`document.querySelector('.look-row [aria-pressed=true]').dataset.pick`)), { earned, gesperrt: looks.filter(([off]) => off).map(([, x]) => x) }); await t.calm();

// --- Programm mitnehmen
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'self-')); await command('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: folder });
const add = async (name, content) => { await api('create_script', { name }); await api('save_script', { name, content }); };
await add('helfer.py', 'def gruss(name):\n    print("Ahoi", name)\n'); await add('party.py', 'import helfer\nhelfer.gruss("Ada")\n'); await add('drohne.py', 'collect()\nmove(North)\n'); await add('kaputt.py', 'print("a")\nprint("b"\n'); await t.reload();
await menu(); await click('#open-takeaway'); await t.waitFor(`document.querySelector('#takeaway').open`, 8000); await sleep(300);
const cards = await ev(`[...document.querySelectorAll('#takeaway article')].map(n => n.innerText.replace(/\\n+/g, ' | '))`), card = (n) => cards.find((c) => c.startsWith(n)) ?? '';
P(M + 'Mit Drohne', /Bleibt im Spiel, denn es benutzt collect\(\), move\(\)/.test(card('drohne')), card('drohne'));
await ev(`(n => { n.setAttribute('data-hit', ''); n.scrollIntoView({ block: 'center' }); })([...document.querySelectorAll('#takeaway article')].find(n => n.innerText.startsWith('party')).querySelector('.primary'))`); await click('[data-hit]'); const zip = await until(() => fs.readdirSync(folder).find((f) => f.endsWith('.zip')), 10000); await sleep(500);
const inside = zip ? (await import('node:child_process')).spawnSync(process.env.PYTHON ?? 'python', ['-c', 'import sys,zipfile,tempfile,subprocess,os; z=zipfile.ZipFile(sys.argv[1]); print(sorted(z.namelist())); d=tempfile.mkdtemp(); z.extractall(d); p=[os.path.join(r,f) for r,_,fs in os.walk(d) for f in fs if f=="party.py"][0]; print(subprocess.run([sys.executable,p],input="\\n",capture_output=True,text=True).stdout)', path.join(folder, zip)], { encoding: 'utf8' }).stdout : '';
P(M + 'Mehrere Dateien', /party\.py/.test(inside) && /helfer\.py/.test(inside) && /Ahoi Ada/.test(inside), { zip, inside, karte: card('party') });
await ev(`document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit'))`); const has = /kaputt\.py, Zeile 2/.test(card('kaputt')); await ev(`(n => { n.setAttribute('data-hit', ''); n.scrollIntoView({ block: 'center' }); })([...document.querySelectorAll('#takeaway article')].find(n => n.innerText.startsWith('kaputt')).querySelector('button'))`); await click('[data-hit]'); await sleep(800);
const line = await ev(`(() => { const s = getSelection(), n = s.anchorNode?.nodeType === 3 ? s.anchorNode.parentElement : s.anchorNode; return [...document.querySelectorAll('.cm-line')].indexOf(n?.closest('.cm-line')) + 1; })()`);
P(M + 'Mit Fehler', has && !(await vis('#takeaway')) && (await text('#files [aria-selected=true]')) === 'kaputt.py' && line === 2, { karte: card('kaputt'), datei: await text('#files [aria-selected=true]'), line });

// --- Ich kann schon programmieren
await t.calm(); await press('#files [role=tab]', 'main.py'); await t.jumpTo?.();
await menu(); await click('#experienced'); await sleep(1500); if (await vis('#dialog')) await click('#dialog .primary'); await sleep(500); await t.calm();
const k0 = await api('peek'), sk0 = (await api('init')).missions[k0.mission];
await ev(`localStorage.setItem('explained', '')`); await t.run(k0.solution); await until(async () => (await api('peek')).mission !== k0.mission, 60000); const pop = await t.waitFor(`document.querySelector('#concept').open`, 6000), k1 = await api('peek');
await t.stop(); await t.run('print(1'); await sleep(1500); const glow = await ev(`document.querySelector('#open-coach').classList.contains('call')`);
await click('#mission-all'); await sleep(500); const skipped = await ev(`[...document.querySelectorAll('.missions-list li')].filter(n => /übersprungen/i.test(n.innerText)).length`); await t.calm();
P(G + 'Ich kann schon programmieren', k1.mission > k0.mission && !pop && !glow && skipped > 0, { vorher: [k0.mission, sk0.title], nachher: k1.mission, fenster: pop, leuchtet: glow, uebersprungen: skipped });
await menu(); await click('#experienced'); await sleep(900); await t.calm(); await t.run('print(1'); await sleep(1500); const glow2 = await ev(`document.querySelector('#open-coach').classList.contains('call')`);
await click('#mission-all'); await sleep(500); await ev(`document.querySelectorAll('.missions-list details').forEach(d => d.open = true)`); const catchUp = await ev(`[...document.querySelectorAll('.missions-list li button')].filter(b => b.textContent === 'Nachholen').length`); await t.calm();
const q0 = await api('peek'); for (const [name, content] of q0.files ?? []) await api('save_script', { name, content }); await t.pace(12); await t.run(q0.solution); await until(async () => (await api('peek')).mission !== q0.mission, 90000); const q1 = await api('peek'), pop2 = await t.waitFor(`document.querySelector('#concept').open || document.querySelector('#mission-news').classList.contains('new')`, 12000);
P(G + 'Wieder aus', glow2 && catchUp === skipped && q1.mission === q0.mission + 1 && pop2, { leuchtet: glow2, nachholen: catchUp, weiter: [q0.mission, q1.mission], erklaerung: Boolean(pop2) });
await close();
