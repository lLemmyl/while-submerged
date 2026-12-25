// Schreiben im Editor: Vorschläge, Klammern, Rückgängig, Suchen, Einfügen
import { begin, sleep, until } from './kit.mjs';
const t = await begin('code');
const { P, vis, text, key, press, click, ev, api, shot, close, rect, hover, code, write, dialog, type } = t, C = 'Code › Schreiben › ', F = 'Befehle › Befehle › ';
const focus = () => ev(`document.querySelector('.cm-content').focus()`);
const wipe = async (words = '') => { await type(words || ' '); if (!words) { await key('Backspace'); } await sleep(150); };
const list = () => ev(`[...document.querySelectorAll('.cm-tooltip-autocomplete li')].map(n => ({ name: n.querySelector('.cm-completionLabel').textContent, dabei: (n.querySelector('.cm-completionDetail')?.textContent ?? '').trim(), grau: n.classList.contains('locked'), farbe: getComputedStyle(n).color, gewaehlt: n.ariaSelected === 'true' }))`);
const opened = (ms = 4000) => t.waitFor(`document.querySelectorAll('.cm-tooltip-autocomplete li').length`, ms);

// --- Vorschläge
await wipe(); await write('col'); await opened();
await sleep(300); const a = await list(); await key('Tab'); await sleep(200);
const viaTab = await code();
await wipe(); await write('col'); await opened(); await sleep(300); await key('Enter'); await sleep(200);
const viaEnter = await code();
await wipe(); await write('col'); await opened(); await key('Escape'); await sleep(300);
const shut = !(await vis('.cm-tooltip-autocomplete'));
P(C + 'Vorschläge', a[0]?.name === 'collect' && viaTab.startsWith('collect') && viaEnter.startsWith('collect') && shut && (await code()) === 'col', { erster: a[0], tab: viaTab, enter: viaEnter, esc: shut });
await wipe(); await focus(); await key(' ', 2);
const quick = await opened(1500);
P(C + 'Vorschläge holen', quick > 5, `${quick} Vorschläge`);
await key('Escape');
await wipe(); await write('mo'); await opened();
const mo = await list(), move = mo.find((o) => o.name === 'move');
P(C + 'Gesperrte Befehle', move?.grau && move.dabei === 'gesperrt: Antrieb' && mo.at(-1).name === 'move' || (move?.grau && mo.slice(mo.indexOf(move)).every((o) => o.grau) && move.dabei === 'gesperrt: Antrieb'), mo);
await key('Escape');

// --- Nach dem Punkt: alle Namen mit deutscher Erklärung, Pfeiltasten und Enter
const known = Object.fromEntries((await api('init')).api.filter((x) => x.members).map((x) => [x.name, x.members])), points = {};
for (const name of ['Item', 'Thing', 'Upgrade']) {
  await wipe(); await write(`${name}.`); await opened(); await sleep(200);
  const all = await list(), first = all.findIndex((o) => o.gewaehlt);
  await key('ArrowDown'); await key('ArrowDown'); await key('ArrowUp');
  const now = (await list()).findIndex((o) => o.gewaehlt), wanted = (await list())[now]?.name;
  await key('Enter'); await sleep(200);
  const line = await code(), whole = all.length === known[name].length && known[name].every((m) => all.some((o) => o.name === m.name && o.dabei.length > 2));
  points[name] = { alle: whole, zahl: all.length, zuerst: all[0], pfeile: [first, now], gewaehlt: line };
  P(`${F}${name} zeigt Vorschläge`, whole && now === first + 1 && line === `${name}.${wanted}`, points[name]);
}
P(C + 'Vorschläge nach dem Punkt', Object.values(points).every((p) => p.alle), points);

// --- Auf einen Befehl zeigen
await wipe('collect()\nItem.ORE');
await key('Escape');
const word = (w) => ev(`(() => { const walk = document.createTreeWalker(document.querySelector('.cm-content'), 4); for (let n; (n = walk.nextNode());) { const at = n.data.indexOf(${JSON.stringify(w)}); if (at < 0) continue; const r = document.createRange(); r.setStart(n, at); r.setEnd(n, at + ${w.length}); const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; } })()`);
const tips = [];
for (const w of ['collect', 'ORE']) { await hover([200, 600]); await sleep(400); await hover(await word(w)); await t.waitFor(`document.querySelector('.api-tip')`, 3000); tips.push(await text('.api-tip')); }
P(C + 'Auf einen Befehl zeigen', /^collect\(\)/.test(tips[0]) && tips[0].length > 20 && /^Item\.ORE\s*Erz/.test(tips[1]), tips);
await hover([200, 600]);

// --- Einrücken, Tab, Klammern
await wipe(); await write('while True:'); await key('Escape'); await key('Enter'); await write('x');
P(C + 'Einrücken', (await code()) === 'while True:\n    x', await code());
await wipe('a = 1\nb = 2\nc = 3'); await focus(); await key('a', 2); await key('Tab');
const inside = await code(); await key('Tab', 8);
P(C + 'Tab und Umschalt+Tab', inside === '    a = 1\n    b = 2\n    c = 3' && (await code()) === 'a = 1\nb = 2\nc = 3', [inside, await code()]);
await wipe(); await write('('); const pair = await code(); await write(')'); const once = await code();
await wipe(); await write('"'); const quote = await code(); await write('"');
P(C + 'Klammern und Anführungszeichen', pair === '()' && once === '()' && quote === '""' && (await code()) === '""', [pair, once, quote, await code()]);

// --- Rückgängig, je Skript ein eigener Verlauf
await wipe('eins'); await sleep(700); await key('End'); await write('X'); await sleep(700); await write('Y'); await sleep(600);
const full = await code(); await key('z', 2); const back1 = await code(); await key('z', 2); const back2 = await code(); await key('y', 2); await key('y', 2); const again = await code();
await click('#new-script'); await sleep(300); await write('zwei'); await key('Enter'); await sleep(500);
await write('Q'); await sleep(200); await key('z', 2); const own = await code(); await key('z', 2);
await press('#files [role=tab]', 'main.py'); await sleep(300);
const untouched = await code(); await key('z', 2); const later = await code();
P(C + 'Rückgängig', full === 'einsXY' && back1.length < full.length && back2.length < back1.length && again === full && own === '' && untouched === full && later.length < full.length, { full, back1, back2, again, anderes: own, main: untouched, danach: later });

// --- Suchen und Ersetzen
await wipe('rot = 1\nblau = rot\nrost = rot + 1'); await focus(); await key('f', 2); await sleep(400);
const panel = await vis('.cm-search');
await ev(`document.querySelector('.cm-search [name=search]').focus()`); await key('a', 2); await write('rot');
await ev(`document.querySelector('.cm-search [name=replace]').focus()`); await key('a', 2); await write('grau');
await click('.cm-search [name=replaceAll]'); await sleep(300);
const changed = await code(); await key('Escape'); await focus(); await key('z', 2);
P(C + 'Ersetzen', panel && changed === 'grau = 1\nblau = grau\nrost = grau + 1' && (await code()) === 'rot = 1\nblau = rot\nrost = rot + 1', [changed, await code()]);

// --- Alles markieren, auch von außerhalb
await click('#mission h2'); await ev(`document.activeElement.blur()`); await sleep(200);
const outside = await ev(`!document.querySelector('#editor').contains(document.activeElement)`);
await key('a', 2); await sleep(200);
const marked = await ev(`getSelection().toString()`), inEditor = await ev(`document.querySelector('#editor').contains(document.activeElement)`);
await write('n');
P(C + 'Alles markieren', outside && inEditor && marked.trim() === 'rot = 1\nblau = rot\nrost = rot + 1' && (await code()) === 'n', { outside, marked, danach: await code() });

// --- Speichern
await ev(`window.toasts = []`);
const saved = async () => (await api('scripts')).scripts['main.py'];
await wipe('gespeichert = 1'); await key('s', 2); await sleep(150);
const now = await saved(), lines = await ev(`document.querySelector('#console').innerText`);
await key('End'); await write('2'); await sleep(900);
const byItself = await saved();
await t.reload();
P(C + 'Speichern', now === 'gespeichert = 1' && byItself === 'gespeichert = 12' && (await code()) === 'gespeichert = 12' && !/speicher/i.test(lines) && !(await ev(`window.toasts.length`)), { sofort: now, vonSelbst: byItself, neustart: await code(), meldung: lines });

// --- Einfügen
const paste = async (words) => { await wipe(); await ev(`(() => { const data = new DataTransfer(); data.setData('text/plain', ${JSON.stringify(words)}); document.querySelector('.cm-content').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); })()`); await sleep(500); const d = await dialog(); return d; };
const shutIt = async () => { if (await vis('#dialog')) await click('#dialog .primary'); await sleep(250); };
const five = await paste('a = 1\nb = 2\nc = 3\nd = 4\ne = 5'); await shutIt();
const six = await paste('a = 1\nb = 2\nc = 3\nd = 4\ne = 5\nf = 6'); const pasted = await code(); await shutIt();
const os = await paste('import os'); await shutIt(); const two = await paste('import os\nprint(os.name)'); await shutIt();
P(C + 'Fremder Code', !five && six?.title === 'Weißt du, was dieser Code macht?' && !/Darin steht/.test(six.text) && pasted.includes('f = 6') && os && /Darin steht „os“/.test(os.text), { five, six: six?.title, os: os?.text.slice(-120) ?? 'keine Warnung', 'import os und eine Zeile': two?.text.slice(-120) ?? 'keine Warnung' });
await click('#open-handbook'); await sleep(500);
const page = (await api('init')).handbook.map(([, x]) => (x.match(/(?:^ {4}.*\n?){6,}/m) ?? [])[0]).find(Boolean)?.replace(/^ {4}/gm, '').trim();
await click('#handbook .close');
await wipe('g1 = 1\ng2 = 2\ng3 = 3\ng4 = 4\ng5 = 5\ng6 = 6'); await focus(); await key('a', 2);
await ev(`(() => { const data = new DataTransfer(); data.setData('text/plain', getSelection().toString()); document.querySelector('.cm-content').dispatchEvent(new ClipboardEvent('copy', { clipboardData: data, bubbles: true })); })()`);
const mine = await paste('g1 = 1\ng2 = 2\ng3 = 3\ng4 = 4\ng5 = 5\ng6 = 6'), book = page ? await paste(page) : null;
P(C + 'Eigener Code', !mine && !book && page, { mine, book, seite: page?.slice(0, 60) }); await shutIt();
const ask = await paste('import shutil');
await ev(`document.querySelector('#dialog .check input').click()`); await shutIt();
P(C + 'Nicht mehr zeigen', ask && !(await paste('import subprocess')), await dialog());
await close();
