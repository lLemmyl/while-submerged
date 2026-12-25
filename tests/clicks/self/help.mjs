// Das Hilfe-Blatt und was es zu falschem Code sagt
import { spawnSync } from 'node:child_process';
import { begin, sleep, until } from './kit.mjs';
const t = await begin('help', { mission: 'edge', size: '1900x1000' });
const { P, vis, text, key, press, click, ev, api, close, code, type, command, reloaded } = t, H = 'Hilfe › Das Hilfe-Blatt › ', N = 'Bedienung › Neu › ';
const init = await api('init'), open = async () => { if (!(await vis('#coach'))) { await key('F1'); await sleep(900); } await t.waitFor(`document.querySelector('.coach-now h2')`, 8000); await sleep(300); }, shut = async () => { if (await vis('#coach')) await click('#coach .close'); await sleep(300); };
await t.seeScene(); await sleep(400);
const sea = () => ev(`Math.round(window.sc.free.x)`), before = await sea();
await key('F1'); await sleep(900); const s1 = await vis('#coach'), moved = await sea();
const free = await ev(`(() => { const c = document.querySelector('#coach').getBoundingClientRect(), all = [...document.querySelectorAll('.resource')].filter(n => n.checkVisibility()).map(n => n.getBoundingClientRect()); return all.length > 0 && all.every(r => r.bottom <= c.top + 1); })()`);
await key('F1'); await sleep(500); const s2 = await vis('#coach'); await key('F1'); await sleep(500); await click('#coach .close'); await sleep(500); const s3 = await vis('#coach'); await key('F1'); await sleep(500); await key('Escape'); await sleep(500);
P(H + 'Öffnen und schließen', s1 && !s2 && !s3 && !(await vis('#coach')) && free && moved > before + 100 && Math.abs((await sea()) - before) < 3, { s1, s2, s3, esc: !(await vis('#coach')), rohstoffeFrei: free, meer: [before, moved, await sea()] });

// --- Fehler: Zeile zeigen
await t.run('print("a")\nprnt("b")\nprint("c")'); await t.waitFor(`document.querySelector('.console:not([hidden])').innerText.includes('NameError')`, 15000); await sleep(500);
const glowError = await ev(`document.querySelector('#open-coach').classList.contains('call')`);
await open(); const knob = await press('.coach-now button', 'Zeile 2 zeigen'); await sleep(500);
const at = await ev(`(() => { const s = getSelection(), n = s.anchorNode?.nodeType === 3 ? s.anchorNode.parentElement : s.anchorNode, line = n?.closest('.cm-line'); return { zeile: [...document.querySelectorAll('.cm-line')].indexOf(line) + 1, art: line?.className, imCode: document.querySelector('#editor').contains(document.activeElement) }; })()`);
P(H + 'Zeile zeigen', knob && at.zeile === 2 && at.imCode && /failed|cm-activeLine/.test(at.art), at);
await shut();

// --- Kapitel, Häufige Probleme, Einführung
const peek = async () => api('peek'), m = init.missions[(await peek()).mission];
await open(); await press('.coach-more button', 'Kapitel im Handbuch'); await sleep(900); const book = await text('#handbook article h2'); await click('#handbook .close'); await sleep(300);
await open(); await press('.coach-more button', 'Häufige Probleme'); await sleep(900); const trouble = await text('#handbook article h2'); await click('#handbook .close'); await sleep(300);
await open(); await press('.coach-more button', 'Einführung noch einmal zeigen'); await sleep(1200); const tour = await text('#tour'); await key('Escape'); await sleep(600);
P(H + 'Kapitel im Handbuch, Häufige Probleme, Einführung noch einmal zeigen', book === init.handbook[m.book][0] && /Problem/.test(trouble) && /1 von \d+/.test(tour) && !(await vis('#tour')), { book, erwartet: init.handbook[m.book][0], trouble, tour: tour.slice(0, 80) });

// --- Leuchten: drei Minuten nicht weiter, oder ein Fehler
await t.stop(); await type('a = 1'); await sleep(900); await t.reload(); await sleep(1200);
const calm = await ev(`document.querySelector('#open-coach').classList.contains('call')`);
await ev(`(() => { const now = performance.now.bind(performance); performance.now = () => now() + 170000; })()`); await sleep(1200); const early = await ev(`document.querySelector('#open-coach').classList.contains('call')`);
await ev(`(() => { const now = performance.now.bind(performance); performance.now = () => now() + 11000; })()`); await sleep(1500);
const late = await ev(`document.querySelector('#open-coach').classList.contains('call')`);
P(H + 'Leuchten', glowError && !calm && !early && late, { fehler: glowError, frisch: calm, 'nach 2:50': early, 'nach 3:01': late });
await t.reload(); await t.explained(4000);

// --- Kein altes Zeug, Lösung kopieren, Stern weg
await command('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
await t.watchToasts(); await open();
for (let i = 0; i < 9 && (await vis('.coach-more .primary')); i++) { await click('.coach-more .primary'); await sleep(250); }
const oldHelp = await text('.coach-more'), copyKnob = await press('.coach-more button', 'Lösung kopieren'); await sleep(400); const said = await ev(`[...document.querySelectorAll('.coach-more button')].map(b => b.textContent)`);
const clip = await ev(`navigator.clipboard.readText()`), was = await peek();
await type(' '); await ev(`document.querySelector('.cm-content').focus()`); await key('a', 2);
await ev(`(() => { const data = new DataTransfer(); data.setData('text/plain', ${JSON.stringify(clip ?? '')}); document.querySelector('.cm-content').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); })()`); await sleep(600);
const asked = await vis('#dialog'), pasted = (await code()).trim(), helpOpen = await vis('#coach');
await key('F5'); const won = await until(async () => (await peek()).mission > was.mission, 60000); const note = await t.toast('Mission geschafft', 12000);
await sleep(700); const nowHelp = await text('#coach .coach-body'), shown = await ev(`document.querySelector('.coach-body').dataset.mission`);
const hint = m.hints[0];
P(H + 'Lösung kopieren', copyKnob && said.includes('Kopiert') && clip === was.solution && pasted === was.solution.trim() && !asked && won, { said, gleich: clip === was.solution, asked, won: Boolean(won) });
P(H + 'Kein altes Zeug', helpOpen && oldHelp.includes(hint) && won && !nowHelp.includes(hint) && !nowHelp.includes('Lösung, Zeile für Zeile'), { helpOpen, mission: shown, jetzt: nowHelp.slice(0, 160) });
await t.stop(); await t.calm(); await click('#mission-all'); await sleep(500);
const stars = await ev(`[...document.querySelectorAll('.missions-list li')].find(n => n.index === ${was.mission}).querySelector('.stars')?.innerText`); await t.calm();
P(H + 'Stern weg', note && !note.join(' ').includes('Selbst gelöst') && !/★ ?Selbst|★.*★/.test(stars ?? ''), { meldung: note, sterne: stars });

// --- Was die Hilfe zu falschem Code sagt
const says = async (source) => { await shut(); await t.stop(); await type(source); await sleep(900); await open(); await sleep(700); return ev(`({ art: document.querySelector('.coach-now').className, titel: document.querySelector('.coach-now h2').innerText, falsch: document.querySelector('.coach-now .wrong')?.innerText, richtig: document.querySelector('.coach-now .right')?.innerText, text: document.querySelector('.coach-now p').innerText })`); };
const ways = {}; for (const [w, right] of [['Süd', 'South'], ['oben', 'North'], ['rechts', 'East'], ['Westen', 'West'], ['unten', 'South']]) ways[w] = [right, await says(`move(${w})`)];
P(N + '160: Himmelsrichtungen auf Deutsch', Object.values(ways).every(([right, s]) => s.richtig?.includes(`move(${right})`) && s.art.includes('problem')), ways);
const quoted = await says(`build('DRILL')`); P(N + '163: Namen in Anführungszeichen', quoted.art.includes('problem') && /Thing\.DRILL/.test(quoted.richtig ?? '') && !/Sieht gut aus/.test(quoted.titel), quoted);
const wrong = { 'while (True) {': '\n    pass', "print('Ich hab's')": '' }, tried = {};
for (const [w, tail] of Object.entries(wrong)) { const s = await says(w), r = spawnSync(process.env.PYTHON ?? 'python', ['-c', 'import sys; compile(sys.stdin.read(), "x", "exec")'], { input: (s.richtig ?? '') + tail, encoding: 'utf8' }); tried[w] = { vorschlag: s.richtig, laeuft: Boolean(s.richtig) && r.status === 0, titel: s.titel }; }
P(N + '166: Vorschläge stimmen', Object.values(tried).every((x) => x.laeuft), tried);
await shut();

// --- Falsche Datei
await t.developer(); if (!(await ev(`document.querySelector('.dev-body').hidden`))) await click('#dev > button');
await t.jump('fix_loop'); await t.explained(); await click('#mission-file'); await sleep(900); const inLab = await text('#files [aria-selected=true]');
await press('#files [role=tab]', 'main.py'); await sleep(400); await open(); const h = await text('.coach-now');
P(H + 'Falsche Datei', inLab === 'Übung' && /Diese Aufgabe löst du in der Übungsdatei/.test(h), { inLab, h });
await close();
