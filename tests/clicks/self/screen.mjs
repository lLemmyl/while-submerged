// Bildschirm: Rohstoffe, Bordstrom, Uhr, Missionskarte, Welt, Meldungen, Breite und Höhe
import { begin, sleep, until } from './kit.mjs';
const t = await begin('screen');
const { P, vis, text, key, press, click, ev, api, say, shot, close, rect, hover, code } = t, B = 'Bildschirm › ', R = B + 'Rohstoffe › ', U = B + 'Bordstrom und Uhr › ', M = B + 'Missionskarte › ', G = B + 'Breite und Höhe › ';
const names = () => ev(`[...document.querySelectorAll('.resource')].filter(n => !n.hidden && n.getClientRects().length).map(n => n.querySelector('small').textContent)`);
const needle = async () => [Number(await ev(`document.querySelector('#power').style.getPropertyValue('--v')`)), await ev(`document.querySelector('#power .value').textContent`)];
const clock = () => text('#clock');

// --- Ganz neues Spiel: erste Mission
const few = await names(), start = await needle(), none = await clock();
await t.run('collect()');
await until(async () => (await api('peek')).mission === 1, 30000);
const won = await t.toast('Mission geschafft'), shown = Date.now();
const gone = await t.vanish('#toast', 12000), lasted = Date.now() - shown;
P(B + 'Meldungen › Mission geschafft', won?.join('|').includes('Starte dein erstes Programm') && won.join('|').includes('Als Nächstes: Leg eine Pause ein') && gone && lasted > 3000 && lasted < 7500, { won, sichtbar: lasted });
const after = await needle();
await t.explained();
await sleep(1500);
const first = await clock();
// Erste Mission ist 1 von 144 bis zum Auftauchen: der Zeiger bewegt sich, die Prozentzahl wächst erst ab zwei
await t.run(await t.solution());
await until(async () => (await api('peek')).mission === 2, 40000);
await sleep(600);
const later = await needle();
P(U + 'Zeiger', start[0] === 0 && after[0] > start[0] && later[0] > after[0] && /^\d+ %$/.test(later[1]), { start, after, later });
await t.explained();
P(U + 'Zeigen', /^Bordstrom: \d+ %\. Am Ende der Skala ist eine kleine Sonne eingeritzt\.$/.test(await ev(`document.querySelector('#power').title`)), await ev(`document.querySelector('#power').title`));
await click('#power'); await sleep(400);
P(U + 'Klick', await vis('#missions'), await text('#missions-total'));
await click('#missions .close');

// --- Sieht richtig aus, ohne zu starten
await t.stop();
await t.type(await t.solution());
const right = await t.waitFor(`document.querySelector('#mission-almost').textContent.startsWith('Sieht richtig aus! Klick auf Start') && !document.querySelector('#mission-almost').hidden && document.querySelector('#run').classList.contains('call')`, 9000);
P(M + 'Sieht richtig aus', right, await text('#mission-almost'));

// --- Erklärung, zweimal
await click('#mission-news'); await sleep(500);
const one = await text('#concept h2'); await click('#concept .close'); await sleep(300);
await click('#mission-news'); await sleep(500);
P(M + 'Erklärung', one && one === await text('#concept h2'), one);
await click('#concept .close');

// --- Menge pro Minute, danach fällt sie
await t.pace(8);
await t.run('while True:\n    collect()\n    wait(2)');
const rate = () => ev(`[...document.querySelectorAll('.resource:not([hidden]) .rate')].map(n => n.textContent)[0]`);
const some = await until(async () => { const r = await rate(); return parseInt(r) > 0 && r; }, 40000), seenRate = await ev(`document.querySelector('.resource .rate').getClientRects().length > 0`);
await sleep(3000);
const high = await rate();
await t.stop();
await sleep(5000);
const still = await rate();   // ohne Programm steht die Zeit, also auch dieser Wert
await t.run('wait(70)');
const low = await until(async () => { const r = await rate(); return r === '0/min' && r; }, 60000);
P(R + 'Menge pro Minute', /^\d+\/min$/.test(some) && seenRate && low, { laeuft: high, '5 s nach dem Stoppen': still, 'nach 70 s Spielzeit ohne Ernte': low });
await t.stop();
await t.pace(2);
await until(async () => { await t.calm(); return !(await vis('#toast')); }, 9000);

// --- Einklappen
await t.calm();
await t.run('print(1)'); await sleep(1500);
const size = async () => [(await rect('#mission'))[3], (await rect('#editor'))[3]], open = await size();
await click('#mission-fold'); await sleep(600);
const small = await size(), folded = await ev(`document.querySelector('#mission').classList.contains('folded')`);
await click('#mission h2'); await sleep(600);
const back = await size();
await click('#mission-fold'); await sleep(400);
const now = (await api('peek')).mission;
await t.run(await t.solution());
await until(async () => (await api('peek')).mission === now + 1, 40000);
await sleep(700);
const fresh = !(await ev(`document.querySelector('#mission').classList.contains('folded')`));
P(M + 'Einklappen', folded && small[0] < open[0] - 30 && small[1] > open[1] + 30 && Math.abs(back[1] - open[1]) < 3 && Math.abs(back[0] - open[0]) < 3 && fresh, { offen: open, klein: small, wieder: back, naechsteOffen: fresh });
await t.explained();

// --- Neue Mission, sofort weitertippen
const at = (await api('peek')).mission;
await t.run(await t.solution());
await until(async () => (await api('peek')).mission === at + 1, 60000);
let burst = false;
for (let i = 0; i < 16; i++) { await ev(`document.querySelector('.cm-content').focus()`); await key('a'); await sleep(450); burst ||= await vis('#concept'); }
await sleep(3500); burst ||= await vis('#concept');
P(M + 'Erklärung leuchtet', !burst && (await ev(`document.querySelector('#mission-news').classList.contains('new') && getComputedStyle(document.querySelector('#mission-news')).animationName !== 'none' || document.querySelector('#mission-news.new') !== null`)), { fenster: burst, knopf: await ev(`document.querySelector('#mission-news').className`) });
P('Bedienung › Neu › 176: Erklärung unterbricht nicht', !burst && (await ev(`document.querySelector('#mission-news').classList.contains('new')`)), 'kein Fenster in 11 s, Knopf leuchtet');
await click('#mission-news'); await sleep(300); await t.calm();

// --- Leere Ausgabe
await t.run('print("Hallo")'); await sleep(1500);
const tall = (await rect('#console'))[3];
await t.reload(); await t.explained(3000);
await click('#new-script'); await sleep(300); await t.write('leer'); await key('Enter'); await sleep(5000);
P(G + 'Leere Ausgabe', (await rect('#console'))[3] < tall - 10 && (await ev(`getComputedStyle(document.querySelector('#console'), '::before').content + getComputedStyle(document.querySelector('#console'), '::after').content`)).includes('Hier erscheint, was du mit print() ausgibst.'), { vorher: tall, danach: (await rect('#console'))[3], inhalt: await ev(`document.querySelector('#console').innerHTML`), panel: await ev(`document.querySelector('#panel').className`), kante: await ev(`localStorage.getItem('console')`) });

// --- Breite und Höhe
const wide = async () => (await rect('#panel'))[2], normal = await wide();
await t.seeScene(); await sleep(300);
const sea = () => ev(`window.sc.free.w`), seaBefore = await sea();
await t.drag('#grip', -160, 0);
const wider = await wide(), seaAfter = await sea();
await t.drag('#grip', 90, 0);
const less = await wide();
await t.reload();
const kept = await wide();
P(G + 'Breite', wider > normal + 120 && less < wider - 50 && Math.abs(kept - less) < 2 && seaAfter < seaBefore - 100, { normal, breiter: wider, schmaler: less, neustart: kept, meer: [seaBefore, seaAfter] });
await t.double('#grip'); await sleep(400);
P(G + 'Breite zurück', Math.abs((await wide()) - normal) < 2, [normal, await wide()]);
await click('#files [role=tab]'); await t.run('print("Hallo")'); await sleep(1200);
const out = async () => (await rect('#console'))[3], usual = await out();
await t.drag('#split', 0, -120);
const more = await out();
await t.drag('#split', 0, 50);
const fewer = await out();
await t.reload(); await t.run('print("Hallo")'); await sleep(1200);
const stays = await out();
P(G + 'Höhe der Ausgabe', more > usual + 90 && fewer < more - 30 && Math.abs(stays - fewer) < 4, { usual, more, fewer, neustart: stays });
await ev(`document.querySelector('#split').focus()`);
const h0 = await out(); await key('ArrowUp'); const h1 = await out(); await key('ArrowDown'); await key('ArrowDown'); const h2 = await out();
await ev(`document.querySelector('#grip').focus()`);
const w0 = await wide(); await key('ArrowLeft'); const w1 = await wide(); await key('ArrowRight'); const w2 = await wide();
P(G + 'Mit Pfeiltasten', h1 - h0 > 18 && h1 - h0 < 30 && h1 - h2 > 40 && h1 - h2 < 56 && w1 - w0 === 24 && w2 === w0, { hoehe: [h0, h1, h2], breite: [w0, w1, w2] });
await t.double('#split'); await sleep(400);
P(G + 'Höhe zurück', Math.abs((await out()) - usual) < 4, [usual, await out()]);
await t.double('#grip');


// --- Uhr: ganzer Satz am Anfang (der kurze Hinweis ab Mission 11 steht in world.mjs)
await close();
