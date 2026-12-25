// Skripte: anlegen, wechseln, löschen, ordnen, frühere Fassungen, außerhalb geändert
import fs from 'node:fs';
import path from 'node:path';
import { begin, sleep, until } from './kit.mjs';
const t = await begin('scripts', { mission: 'limit' });
const { P, vis, text, key, press, click, ev, api, data, close, code, write, dialog, type, output } = t, S = 'Code › Skripte › ', O = 'Code › Skripte ordnen › ', V = 'Code › Frühere Fassungen › ';
const tabs = () => ev(`[...document.querySelectorAll('#files [role=tab]')].map(b => b.textContent)`), current = () => text('#files [aria-selected=true]');
const add = async (name) => { await click('#new-script'); await t.waitFor(`document.querySelector('#dialog').open`, 4000); await write(name); await key('Enter'); await sleep(600); };
const go = async (name) => { await press('#files [role=tab]', name); await sleep(350); };
const idle = () => t.waitFor(`document.querySelector('#stop').disabled`, 30000);

await add('anna');
P(S + 'Neues Skript', (await tabs()).join() === 'main.py,anna.py' && (await current()) === 'anna.py' && (await code()) === '' && (await ev(`document.querySelector('#editor').contains(document.activeElement)`)), [await tabs(), await current(), await code()]);
await add('test.py');
P(S + 'Name mit .py', (await current()) === 'test.py' && !(await tabs()).some((n) => n.includes('.py.py')), await tabs());

// --- Wechseln: Cursor und Verlauf bleiben
await type('abc\ndef'); await key('ArrowUp'); await sleep(700); await write('1');
const one = await code();
await go('anna.py'); await write('xyz'); await sleep(200); await go('test.py'); await write('2');
const two = await code(); await key('z', 2); const three = await code(); await go('anna.py');
P(S + 'Wechseln', one === 'abc1\ndef' && two === 'abc12\ndef' && three.length < two.length && three.endsWith('def') && (await code()) === 'xyz', { one, two, three, anna: await code() });

// --- Löschen
await go('test.py'); await type('print("bleibt")'); await t.run('print("bleibt")'); await idle(); await sleep(700);
await type('print("neu")'); await sleep(600);
await click('#files .delete'); await sleep(300);
const ask = await dialog(); await key('Enter'); await sleep(400);
const kept = (await tabs()).includes('test.py') && !(await vis('#dialog'));
P(S + 'Enter löscht nichts', kept, await tabs());
await click('#files .delete'); await sleep(300); await click('#dialog .primary'); await sleep(700);
const gone = !(await tabs()).includes('test.py'), mainFree = (await current()) === 'main.py' && !(await vis('#files .delete'));
P(S + 'Löschen', ask?.title === 'test.py löschen?' && ask.focus === 'Abbrechen' && gone && mainFree, { ask, gone, mainFree });
await click('.console .restore'); await sleep(700);
const back = await code(), list = (await api('versions', { name: 'test.py' })).versions.map((v) => v.text);
P(S + 'Zurückholen', (await current()) === 'test.py' && back === 'print("neu")' && list.some((x) => x.trim() === 'print("bleibt")'), { back, list });

// --- Importieren, Einzelschritt springt mit
await add('helfer'); await type('def doppelt(zahl):\n    ergebnis = zahl * 2\n    return ergebnis'); await sleep(600);
await go('main.py'); await t.run('import helfer\nprint(helfer.doppelt(21))'); await t.waitFor(`document.querySelector('#console').innerText.includes('42')`, 15000);
const ran = await output(), seen = [];
await idle(); await key('F10');
for (let i = 0; i < 9; i++) { await t.waitFor(`document.querySelector('#status').className === 'pause'`, 8000); await sleep(350); seen.push(`${await current()}:${await ev(`[...document.querySelectorAll('.cm-line')].findIndex(n => n.classList.contains('running')) + 1`)}`); if (await ev(`document.querySelector('#stop').disabled`)) break; await key('F10'); }
await t.stop();
P(S + 'Importieren', /42/.test(ran) && seen.some((x) => x.startsWith('helfer.py')) && seen[0].startsWith('main.py'), { ran, seen });

// --- Außerhalb geändert
const file = path.join(data, 'scripts', 'anna.py'), wake = async () => { await ev(`dispatchEvent(new Event('focus'))`); await sleep(900); };
await go('anna.py'); await type('alt = 1'); await sleep(700);
fs.writeFileSync(file, 'von = "aussen"\n'); await wake();
const taken = await code();
const both = async (button) => { await type('mein = 1'); await ev(`document.querySelector('.cm-content')`); fs.writeFileSync(file, `fremd = ${Math.random()}\n`); await wake(); const d = await dialog(); if (d) await press('#dialog button', button); await sleep(500); return [d, await code()]; };
// die eigene Änderung darf noch nicht gespeichert sein, sonst gilt die letzte
const [d1, keepMine] = await both('Meine behalten'), [d2, loadNew] = await both('Neu laden');
P(S + 'Außerhalb geändert', taken.trim() === 'von = "aussen"' && d1?.ok === 'Neu laden' && d1.no === 'Meine behalten' && keepMine === 'mein = 1' && d2 && /^fremd/.test(loadNew), { taken, d1, keepMine, loadNew });

// --- Skripte ordnen
const names = () => ev(`[...document.querySelectorAll('#files [role=tab]')].map(b => b.textContent.replace('.py', '')).join()`);
await go('main.py'); const before = await names();
await click('#open-files'); await sleep(300); await click('#scripts [data-name="helfer.py"] .up'); await sleep(200); await click('#scripts [data-name="helfer.py"] .up'); await sleep(200);
const up = await names(); await click('#scripts [data-name="helfer.py"] .down'); await sleep(200); const down = await names();
await click('#scripts [data-name="anna.py"] .put'); await sleep(300);
const away = await names(), mainStays = !(await ev(`Boolean(document.querySelector('#scripts [data-name="main.py"] .put'))`));
await click('#scripts [data-name="helfer.py"] .name'); await sleep(400);
P(O + 'Öffnen', !(await vis('#scripts')) && (await current()) === 'helfer.py', await current());
await go('main.py'); await sleep(500); await api('save_script', { name: 'anna.py', content: 'wert = 7\n' });
await t.run('import anna\nprint(anna.wert)'); const imported = await t.waitFor(`document.querySelector('#console').innerText.includes('7')`, 15000);
P(O + 'Wegräumen', !away.includes('anna') && mainStays && imported, { vorher: down, danach: away, import: imported });
await t.reload();
P(O + 'Reihenfolge', before === 'main,anna,test,helfer' && up === 'main,helfer,anna,test' && down === 'main,anna,helfer,test' && (await names()) === 'main,helfer,test', { before, up, down, neustart: await names() });
await click('#open-files'); await sleep(300); await click('#scripts [data-name="anna.py"] .put'); await sleep(300); await click('#scripts .close');
P(O + 'Zurückholen', (await names()).includes('anna'), await names());

// --- Frühere Fassungen
await go('main.py'); await t.run('a = 1\nprint(a)'); await idle(); await sleep(900); await t.run('a = 1\nb = 2\nprint(a + b)'); await idle(); await sleep(900);
await type('a = 5\nprint(a)\nprint("ganz neu")'); await sleep(700);
await click('#open-versions'); await sleep(600);
const rows = await ev(`[...document.querySelectorAll('#versions li')].map(n => n.innerText.replace(/\\s+/g, ' '))`);
P(V + 'Entstehen', rows.length >= 2 && rows.every((r) => /^(Heute, \d\d:\d\d|\d+\. \S+, \d\d:\d\d) \d+ Zeilen?/.test(r)) && /3 Zeilen/.test(rows[0]), rows);
const bright = () => ev(`[...document.querySelectorAll('.versions-code > div')].map(n => [n.textContent.trim(), n.className === 'new'])`), first = await bright();
await click('#versions li:nth-child(2) button'); await sleep(200); const second = await bright();
const same = (all, wanted) => JSON.stringify(all.filter(([, on]) => on).map(([x]) => x)) === JSON.stringify(wanted);
P(V + 'Unterschiede', same(first, ['a = 1', 'b = 2', 'print(a + b)']) && same(second, ['a = 1']), { first, second });
await click('#versions .primary'); await sleep(900);
const old = await code(); await click('#open-versions'); await sleep(600);
const aside = await ev(`[...document.querySelectorAll('#versions li')].map(n => n.innerText.replace(/\\s+/g, ' '))`);
P(V + 'Zurückholen', old.trim() === 'a = 1\nprint(a)' && aside.some((r) => /3 Zeilen · beiseitegelegt/.test(r)), { old, aside });
await close();
