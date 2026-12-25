// Spielstände, Fotomodus, Feedback und Absturzbericht. Gesendet wird nie etwas: Jede Anfrage dafür wird abgefangen
import fs from 'node:fs';
import path from 'node:path';
import { begin, sleep, until } from './kit.mjs';
const t = await begin('saves', { mission: 'edge', calm: false, prepare: (f) => fs.writeFileSync(path.join(f, 'crash.json'), JSON.stringify([{ where: 'Python', text: 'RuntimeError: Probe', version: '1.0.0', time: '2026-12-24 10:00' }])) });
const { P, vis, text, key, press, click, ev, api, close, code, type, command, reloaded, dialog, data } = t, L = 'Spielstände › Spiel laden › ', N = 'Bedienung › Neu › ', B = 'Spielstände › Feedback › ';
// --- Absturzbericht: Nicht senden
const guard = () => ev(`(() => { if (window.guarded) return; window.guarded = 1; window.sent = []; const real = window.fetch; window.fetch = (u, o) => { const b = JSON.parse(o?.body ?? '{}'); if (/crash_report/.test(u) && b.send || /api\\/feedback/.test(u) && !b.preview) { window.sent.push(String(u)); return Promise.resolve(new Response('{"sent":false,"text":""}')); } return real(u, o); }; })()`);
await guard(); await t.waitFor(`document.querySelector('#crashed').open`, 10000); await sleep(400); const report = await text('#crashed pre');
await click('#crashed [data-no]'); await sleep(900); const kept = fs.existsSync(path.join(data, 'crash.json')) && fs.readFileSync(path.join(data, 'crash.json'), 'utf8').includes('Probe'), nothing = (await ev(`window.sent.length`)) === 0;
await t.enter(); await t.explained(5000); await guard();
P('Spielstände › Absturzbericht › Nicht senden', /RuntimeError: Probe/.test(report) && !kept && nothing && !(await vis('#crashed')), { report, kept, nothing });

const menu = async () => { await t.calm(); await click('#open-menu'); await sleep(250); };
const runs = () => ev(`[...document.querySelectorAll('#runs li')].map(n => ({ name: n.querySelector('b').textContent, zeilen: [...n.querySelectorAll('small')].map(s => s.textContent), knoepfe: [...n.querySelectorAll('button')].map(b => b.textContent) }))`);
const knob = async (name, word) => { await ev(`(() => { document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit')); [...document.querySelectorAll('#runs li')].find(n => n.querySelector('b').textContent === ${JSON.stringify(name)}).querySelectorAll('button').forEach(b => { if (b.textContent === ${JSON.stringify(word)}) b.setAttribute('data-hit', ''); }); })()`); await click('[data-hit]'); await sleep(500); };
const list = async (reset = false) => { if (await vis('#runs')) await click('#runs [data-cancel]'); await menu(); await click(reset ? '#new-game' : '#move-game'); await sleep(700); }, shutList = async () => { await click('#runs [data-cancel]'); await sleep(200); };
const mine = 'erstes = 1\nprint(erstes)'; await type(mine); await sleep(900); const farm1 = await api('farm');
// --- Zweites Spiel anlegen
await menu(); await click('#to-start'); await sleep(900); await click('#start-new'); await sleep(400); await t.write('Probe'); await reloaded(() => click('#dialog .primary'), true); await sleep(1000);
if (await vis('#play')) { await click('#play'); await sleep(1500); } await key('Escape'); await sleep(500); await t.calm(); await t.watchToasts(); await guard();
const farm2 = await api('farm'), code2 = await code(); await type('zweites = 2'); await sleep(900);
await t.run('zweites = 2\ncollect()'); await until(async () => (await api('peek')).mission === 1, 20000); await t.calm(); await t.explained(5000); const farm3 = await api('farm');
await list(); const both = await runs(), old = both.find((r) => r.name !== 'Probe');
P(L + 'Liste', both.length === 2 && both.find((r) => r.name === 'Probe').zeilen.includes('Wird gerade gespielt') && both.find((r) => r.name === 'Probe').zeilen.some((x) => /^Mission 2 von 178, gespielt: \d+ min$/.test(x)) && old.zeilen.some((x) => /^Mission 38 von 178, gespielt: /.test(x)) && old.zeilen.some((x) => /^Zuletzt: .*\d{4}, \d\d:\d\d/.test(x)), both);
await shutList();
// Enter und Zurücksetzen
await list(true); await knob('Probe', 'Zurücksetzen'); const ask = await dialog(); await key('Enter'); await sleep(500); const e1 = await vis('#dialog');
await knob('Probe', 'Zurücksetzen'); await ev(`document.querySelector('#dialog .check input').focus()`); await key('Enter'); await sleep(400); const e2 = await vis('#dialog'), same = await api('farm'); if (e2) await click('#dialog [data-cancel]'); await sleep(300);
P(L + 'Enter setzt nichts zurück', ask.focus === 'Abbrechen' && !e1 && same.mission === farm3.mission && JSON.stringify(same.items) === JSON.stringify(farm3.items), { ask, nachEnterAufHaken: { fensterNochOffen: e2 }, mission: [farm3.mission, same.mission] });
await list(); await knob(old.name, 'Löschen'); const del = await dialog(); await key('Enter'); await sleep(500); const still = (await runs()).length;
P(N + '159: Nichts aus Versehen löschen', ask.focus === 'Abbrechen' && del.focus === 'Abbrechen' && !e1 && still === 2, { zuruecksetzen: ask.focus, loeschen: del.focus, still });
await list(true); await knob('Probe', 'Zurücksetzen'); await reloaded(() => click('#dialog .primary')); await sleep(1500); await key('Escape'); await t.calm(); const r1 = await api('farm'), sc1 = (await api('scripts')).scripts['main.py'];
P(L + 'Zurücksetzen', farm3.mission === 1 && r1.mission === 0 && Object.values(r1.items).every((n) => n === 0) && sc1.startsWith('zweites = 2'), { vorher: farm3.mission, nachher: r1.mission, skript: sc1 });
if (await vis('#play')) { await click('#play'); await sleep(1500); await key('Escape'); } await t.calm(); await guard();
await list(true); await knob('Probe', 'Zurücksetzen'); await click('#dialog .check input'); await reloaded(() => click('#dialog .primary')); await sleep(1500); await key('Escape'); await t.calm(); const sc2 = (await api('scripts')).scripts;
const backup = []; const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.name === 'edge') continue; if (f.isDirectory()) walk(p); else if (p.includes('scripts_backup')) backup.push([path.relative(data, p), fs.readFileSync(p, 'utf8').slice(0, 30)]); } }; walk(data);
P(L + 'Zurücksetzen mit Skripten', !Object.values(sc2).some((x) => x.includes('zweites')) && backup.some(([, x]) => x.includes('zweites = 2')), { skripte: sc2, backup });
if (await vis('#play')) { await click('#play'); await sleep(1500); await key('Escape'); } await t.calm(); await guard();
// Laden und löschen
await list(); await reloaded(() => knob(old.name, 'Laden')); await sleep(1500); if (await vis('#play')) await click('#play'); await sleep(900); await t.calm(); await guard(); const l1 = await api('farm'), c1 = await code();
P(L + 'Laden', l1.mission === farm1.mission && c1 === mine && JSON.stringify(l1.items) === JSON.stringify(farm1.items) && farm2.mission === 0 && !code2.includes('erstes'), { mission: [farm1.mission, l1.mission], c1 });
await list(); await knob('Probe', 'Löschen'); const d2 = await dialog(); await click('#dialog .primary'); await sleep(900); const left = await runs();
P(L + 'Löschen', d2.title === '„Probe“ löschen?' && d2.focus === 'Abbrechen' && left.length === 1 && /„Probe“ ist gelöscht/.test(await text('#runs p')), { d2, left });
// Falsche Datei
const junk = path.join(data, 'falsch.submerged'); fs.writeFileSync(junk, 'das ist nur ein Text'); const { root } = await command('DOM.getDocument'), { nodeId } = await command('DOM.querySelector', { nodeId: root.nodeId, selector: '#runs [type=file]' });
await command('DOM.setFileInputFiles', { files: [junk], nodeId }); await t.waitFor(`document.querySelector('#dialog').open`, 5000); const know = await dialog(); await click('#dialog .primary'); await sleep(900); const wrongFile = await text('#runs p');
P(L + 'Falsche Datei', wrongFile === 'Diese Datei ist kein Spielstand oder beschädigt.' && (await runs()).length === 1, { know: know?.title, wrongFile }); await shutList();

// --- Fotomodus
await t.seeScene(); await sleep(400); await t.run('while True:\n    collect()\n    wait(0.5)'); await sleep(800);
const look = () => ev(`[window.sc.orbit.goalYaw, window.sc.orbit.goalPitch, window.sc.orbit.goalZoom].map(n => Number(n.toFixed(3)))`), home = await look(), ways = {}; let ran;
for (const [name, out] of [['Esc', () => key('Escape')], ['F2', () => key('F2')], ['Knopf', () => click('#photo-close')]]) { await ev(`document.activeElement.blur()`); await key('F2'); await sleep(700); const inside = await ev(`document.body.classList.contains('photo')`), a = await api('peek'); await sleep(1300); const b = await api('peek'); ran ??= a.running && b.running && b.time > a.time; await out(); await sleep(700); ways[name] = [inside, !(await ev(`document.body.classList.contains('photo') || document.body.classList.contains('menu')`)), JSON.stringify(await look()) === JSON.stringify(home)]; }
P('Spielstände › Fotomodus › Läuft weiter', ran, 'Zeit und Programm laufen'); P('Spielstände › Fotomodus › Zurück', Object.values(ways).every((w) => w.every(Boolean)), ways); await t.stop();

// --- Feedback, ohne je zu senden
await type('mein_programm = 42'); await sleep(800); await menu(); await click('#open-feedback'); await sleep(700);
P(B + 'Vier Arten', JSON.stringify(await ev(`[...document.querySelectorAll('#feedback option')].map(o => o.textContent)`)) === JSON.stringify(['Etwas funktioniert nicht', 'Ich habe eine Idee', 'Ich habe etwas nicht verstanden', 'Etwas anderes']), 'vier Einträge');
const off = () => ev(`document.querySelector('#feedback .primary').disabled`), o1 = await off(); await ev(`document.querySelector('#feedback textarea').focus()`); await t.write('  '); const o2 = await off(); await t.write('hi'); const o3 = await off(); for (let i = 0; i < 4; i++) await key('Backspace'); const o4 = await off();
P(B + 'Leer', o1 && o2 && !o3 && o4, [o1, o2, o3, o4]);
const pre = () => text('#feedback pre'), d1 = await pre(); await ev(`document.querySelectorAll('#feedback [type=checkbox]')[0].click()`); await sleep(600); const d0 = await vis('#feedback pre'); await ev(`document.querySelectorAll('#feedback [type=checkbox]')[1].click()`); await sleep(600); const d3 = await pre(); await ev(`document.querySelectorAll('#feedback [type=checkbox]')[0].click()`); await sleep(600); const d4 = await pre();
P(B + 'Technische Angaben', /Version: 1\.1\.\d+/.test(d1) && /Mission: edge/.test(d1) && /System: /.test(d1) && !d0 && !/mein_programm/.test(d1), { an: d1, aus: d0 });
P(B + 'Mein Programm anhängen', /^main\.py:\s*mein_programm = 42$/.test(d3.trim()) && /Version: /.test(d4) && /mein_programm = 42/.test(d4), { nurProgramm: d3, beides: d4 });
const small = {}; for (const [w, h] of [[900, 600], [980, 640], [1024, 700]]) { await command('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(600); small[`${w}x${h}`] = await ev(`[...document.querySelectorAll('#feedback .dialog-buttons button')].every(b => { const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && b.contains(at) || b.disabled && r.bottom <= innerHeight; })`); }
P(N + '181: Knöpfe im Feedback-Fenster', Object.values(small).every(Boolean), small);
if (await ev(`window.sent.length`)) t.bad('Es sollte etwas gesendet werden');
await close();
