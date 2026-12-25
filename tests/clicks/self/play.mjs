// Fenster „Rätsel“ und „Projekte“
import { begin, sleep, until } from './kit.mjs';
const t = await begin('play', { mission: 'edge' });
const { P, vis, text, key, press, click, ev, api, close, code, type, output } = t, R = 'Fenster › Rätsel › ', J = 'Fenster › Projekte › ';
await t.developer(); if (!(await ev(`document.querySelector('.dev-body').hidden`))) await click('#dev > button');
await t.dev('done', false); await t.jump('sort'); await t.explained();
const init = await api('init'), right = (await api('answers')), bank = async () => (await api('farm')).items, list = init.riddles.filter((r) => r.after < 150);
await click('#open-menu'); await sleep(200); await click('#open-riddles'); await sleep(500);
const all = list.length, head = () => text('#riddles small'), seek = async (kind) => { for (let i = 0; i < all; i++) { const n = parseInt(await head()) - 1; if (list[n].kind === kind && !(await head()).includes('gelöst')) return list[n]; if (await ev(`document.querySelector('#riddles [data-next]').disabled`)) break; await click('#riddles [data-next]'); await sleep(120); } };
const card = async (words, root = '#riddles .cards button') => { await ev(`(() => { document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit')); [...document.querySelectorAll(${JSON.stringify(root)})].find(b => b.textContent === ${JSON.stringify(words)} && !b.disabled).setAttribute('data-hit', ''); })()`); await click('[data-hit]'); await sleep(350); };
const verdict = () => text('#riddles .verdict');
// Ausgabe wählen: erst falsch, dann richtig, dann noch einmal
const one = await seek('print'), [good] = right.riddles[one.key][1], wrongCard = one.cards.find((c) => c !== good);
await card(wrongCard); const no = await verdict(), dead = await ev(`(b => b.disabled && b.classList.contains('wrong'))([...document.querySelectorAll('#riddles .cards button')].find(b => b.textContent === ${JSON.stringify(wrongCard)}))`), goOn = await ev(`[...document.querySelectorAll('#riddles .cards button')].some(b => !b.disabled)`);
P(R + 'Falsche Antwort', /^Noch nicht\. .{10,}/.test(no) && dead && goOn, { no, dead });
const b0 = await bank(); await card(good); const yes = await verdict(), b1 = await bank();
P(R + 'Richtige Antwort', /^Richtig! .{10,}\+\d/.test(yes) && Object.keys(b1).some((k) => b1[k] > b0[k]), yes);
const at = parseInt(await head()); await click(at > 1 ? '#riddles [data-back]' : '#riddles [data-next]'); await sleep(200); await click(at > 1 ? '#riddles [data-next]' : '#riddles [data-back]'); await sleep(200);
const solved = await head(); await card(good); const twice = await verdict(), b2 = await bank();
P(R + 'Noch einmal', /^Richtig!/.test(twice) && !/\+\d/.test(twice) && JSON.stringify(b1) === JSON.stringify(b2), twice);
P(R + 'Zurück und Weiter', solved === `${at} von ${all} · ✓ gelöst`, solved);
// Zeilen ordnen
await click('#riddles [data-back]').catch(() => {}); while (!(await ev(`document.querySelector('#riddles [data-back]').disabled`))) { await click('#riddles [data-back]'); await sleep(60); }
const two = await seek('order'), order = right.riddles[two.key][1], lines = () => ev(`[...document.querySelectorAll('#riddles .line code')].map(n => n.textContent)`), start = await lines();
await click('#riddles .line:nth-child(1) [data-by="1"]'); await sleep(200); const down = await lines(); await click('#riddles .line:nth-child(2) [data-by="-1"]'); await sleep(200); const up = await lines();
await click('#riddles .primary'); await sleep(400); const early = await verdict();
for (let i = 0; i < order.length; i++) for (let n = (await lines()).indexOf(order[i], i); n > i; n--) { await click(`#riddles .line:nth-child(${n + 1}) [data-by="-1"]`); await sleep(120); }
await click('#riddles .primary'); await sleep(400);
P(R + 'Zeilen ordnen', down[0] === start[1] && down[1] === start[0] && JSON.stringify(up) === JSON.stringify(start) && /^Noch nicht/.test(early) && /^Richtig/.test(await verdict()), { start, down, early, ende: await verdict() });
// Lücken füllen
while (!(await ev(`document.querySelector('#riddles [data-back]').disabled`))) { await click('#riddles [data-back]'); await sleep(60); }
let gap; for (;;) { gap = await seek('gap'); if (!gap || gap.gaps > 1) break; await click('#riddles [data-next]'); await sleep(100); }
const fills = right.riddles[gap.key][1], holes = () => ev(`[...document.querySelectorAll('#riddles .hole')].map(n => n.textContent.trim())`), empty = await holes(), off = await ev(`document.querySelector('#riddles .primary').disabled`);
await card(fills[0]); const h1 = await holes(); await click('#riddles .hole'); await sleep(200); const h2 = await holes(); for (const f of fills) await card(f); const h3 = await holes();
await click('#riddles .primary'); await sleep(400);
P(R + 'Lücken füllen', empty.every((h) => h === '?') && off && h1[0] === fills[0] && h1[1] === '?' && h2[0] === '?' && JSON.stringify(h3) === JSON.stringify(fills) && /^Richtig/.test(await verdict()), { empty, h1, h2, h3, v: await verdict() });
await t.calm();

// --- Projekte
const menu = async () => { await click('#open-menu'); await sleep(200); await click('#open-projects'); await sleep(500); }, open = init.projects.filter((p) => p.after < 150), next = init.projects[open.length], tab = () => text('#files [aria-selected=true]');
await menu(); const titles = () => ev(`[...document.querySelectorAll('#projects article')].map(n => [n.querySelector('h3').firstChild.textContent, n.className, n.querySelector('button').textContent])`), before = await titles(), tail = await text('#projects .next');
const first = open[0], row = async (title) => { await ev(`(() => { document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit')); const b = [...document.querySelectorAll('#projects article')].find(n => n.querySelector('h3').firstChild.textContent === ${JSON.stringify(title)}).querySelector('button'); b.setAttribute('data-hit', ''); b.scrollIntoView({ block: 'center' }); })()`); await sleep(150); const words = await text('[data-hit]'); await click('[data-hit]'); await sleep(1200); return words; };
const w1 = await row(first.title), tab1 = await tab(), note = await text('#mission-note');
P(J + 'Anfangen', w1 === 'Anfangen' && tab1 === 'Projekt' && /Übungsfeld/.test(note), { w1, tab1, note });
await type('# mein Anfang\nx = 1'); await sleep(700); await key('F1'); await sleep(900); const words = [];
for (let i = 0; i < 9 && (await vis('.coach-more .primary')); i++) { words.push(await text('.coach-more .primary')); await click('.coach-more .primary'); await sleep(250); }
P(J + 'Hilfe', words[0] === 'Gib mir einen Tipp' && words.at(-1) === 'Ein Beispiel zeigen' && /So könnte es gehen/.test(await text('.coach-more')), words); await key('F1'); await sleep(300);
const pause = await text('#mission-end'); await click('#mission-end'); await sleep(800); const home = await tab(); await menu(); const w2 = await row(first.title);
P(J + 'Pausieren', pause === 'Projekt pausieren' && home === 'main.py' && w2 === 'Weiterbauen' && (await code()).startsWith('# mein Anfang'), { pause, home, w2, code: await code() });
await type(right.projects[first.key]); await sleep(600); await t.pace(10); await ev(`window.toasts = []`); await key('F5'); const won = await t.toast('Projekt geschafft', 60000); await sleep(400); await click('#mission-end'); await sleep(700);
await menu(); const after = await titles(); const w3 = await row(first.title); await type(right.projects[first.key]); await sleep(600); const c0 = await bank(); await ev(`window.toasts = []`); await key('F5'); const again = await t.toast('Projekt geschafft', 60000); await sleep(1000);
P(J + 'Belohnung', won?.some((x) => /^\+\d/.test(x)) && again && !again.some((x) => /^\+\d/.test(x)) && JSON.stringify(c0) === JSON.stringify(await bank()) && w3 === 'Noch einmal öffnen', { won, again, w3 });
P(J + 'Fenster', JSON.stringify(before.map((x) => x[0])) === JSON.stringify([...open].reverse().map((p) => p.title)) && tail === `Das nächste Projekt kommt nach der Mission „${init.missions[next.after].title}“.` && after.at(-1)[0] === first.title && after.at(-1)[1] === 'done', { before, tail, letztes: after.at(-1) });
await close();
