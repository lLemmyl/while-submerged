// Hauptmenü, neues Spiel, Film, Einführung und die vier kleinen Hinweise
import { begin, sleep, until } from './kit.mjs';
const t = await begin('start', { calm: false, film: true });
const { P, vis, text, key, press, click, ev, command, reloaded, api, dialog, choose, write, say, shot, close } = t;
const play = () => ev(`!document.body.classList.contains('menu') && !document.body.classList.contains('ending') && !document.body.classList.contains('photo')`);
const S = 'Start › Hauptmenü › ', E = 'Start › Die Einführung › ', film = () => vis('#prologue');
await ev(`localStorage.setItem('quality','low')`);
await reloaded(() => command('Page.reload')).catch(() => {});
await until(() => ev(`document.querySelector('#play').disabled === false`), 60000);

// --- Hauptmenü eines ganz neuen Spiels
await click('#start-settings');
await sleep(300);
const order = await ev(`(m => { const all = [...m.querySelectorAll('#menu-progress, #language, #music, #version')].map(n => n.id); return all; })(document.querySelector('#menu'))`);
P(S + 'Einstellungen', await vis('#menu') && order[0] === 'language' && order.indexOf('menu-progress') > order.indexOf('music'), order);
P('Start › Starten › Version stimmt', (await text('#version')) === 'Version 1.1.12 · © 2026 lLemmyl', await text('#version'));
await click('#close-menu');
await click('#start-photo');
await sleep(700);
const photo = await ev(`document.body.classList.contains('photo')`);
await key('Escape');
await sleep(600);
P(S + 'Fotomodus', photo && (await ev(`document.body.classList.contains('menu') && !document.body.classList.contains('photo')`)), `offen ${photo}, nach Esc Hauptmenü`);
const big = await text('#play');
await ev(`document.querySelector('#play').click()`);
const started = await until(film, 30000);
P(S + 'Abtauchen', /^Abtauchen\s+178 Missionen, echtes Python$/.test(big) && started, `${big.replace(/\s+/g, ' ')}, Film ${Boolean(started)}`);
await sleep(500);
await ev(`document.querySelector('#skip').click()`);
await until(() => vis('#tour'), 25000);

// --- Einführung
const title = () => text('#tour h2');
const first = await title();
await press('#tour button', 'Zeig es mir');
const second = await title();
await press('#tour button', 'Zurück');
P(E + 'Zurück', first !== second && (await title()) === first, [first, second, await title()]);
await press('#tour button', 'Überspringen');
const gone = !(await vis('#tour')), left = await ev(`localStorage.getItem('tips')`);
await sleep(400);
await t.watchToasts();
await t.explained(4000);
await t.run('collct()');
await sleep(3000);
P(E + 'Überspringen', gone && left === '' && !(await vis('#tour')), `weg ${gone}, offene Hinweise „${left}“, nach einem Fehler kein Hinweis`);

// --- Fortschritt, dann Weiterspielen
await t.run('collect()');
await until(async () => (await api('peek')).mission === 1, 20000);
await sleep(500); await t.calm();
await click('#open-menu'); await click('#to-start');
await sleep(800);
const go = (await text('#play')).replace(/\s+/g, ' ');
await click('#start-load');
await until(() => vis('#runs'), 5000);
P(S + 'Spiel laden', /Spiel laden/.test(await text('#runs h2')) && (await ev(`document.querySelectorAll('#runs li').length`)) === 1, (await text('#runs ul')).replace(/\s+/g, ' '));
await click('#runs [data-cancel]');

// --- Neues Spiel abbrechen, mit Knopf und Esc
const runs = async () => (await api('runs')).runs.map((r) => [r.name, r.mission, r.active]);
const before = JSON.stringify(await runs());
await click('#start-new'); await sleep(300);
const asks = await dialog();
await click('#dialog [data-cancel]'); await sleep(300);
const one = JSON.stringify(await runs());
await click('#start-new'); await sleep(300); await key('Escape'); await sleep(300);
P(S + 'Neues Spiel abbrechen', one === before && JSON.stringify(await runs()) === before && !(await vis('#dialog')), before);

// --- Neues Spiel ohne Namen, mit der Einführung für Könner
await ev(`localStorage.removeItem('tour');localStorage.setItem('asked-explain','')`);
await click('#start-new'); await sleep(300);
await reloaded(() => click('#dialog .primary'), false).catch(() => {});
await until(film, 40000);
const filmed = await film();
await ev(`document.querySelector('#skip').click()`);
await until(() => vis('#tour'), 25000);
const now = await runs(), empty = await api('init');
P(S + 'Neues Spiel', /bisheriges Spiel bleibt erhalten/.test(asks?.text) && asks.ok === 'Beginnen' && now.length === 2 && now.some((r) => r[0] === 'Spiel 2' && r[2] && r[1] === 0) && filmed, { asks, now });
await press('#tour button', 'Kann ich schon');
const question = await until(dialog, 6000);
await click('#dialog .primary');
let steps = 0;
for (; steps < 12 && (await vis('#tour')); steps++) {
  if (await t.tag('#tour button', 'Los geht’s')) { await press('#tour button', 'Los geht’s'); break; }
  if (await t.tag('#tour button', 'Weiter')) await press('#tour button', 'Weiter');
  else { await click('#run'); await sleep(2500); }
}
const head = await until(() => vis('#head'), 8000);
P(E + 'Kann ich schon', question?.title === 'Erklärungen anzeigen?' && head && (await ev(`document.querySelector('#experienced').checked`)), { question, schritte: steps, einstieg: await text('#head h2') });
await t.calm();

// --- Zwei Spiele: Der Name steht davor
await click('#open-menu'); await click('#to-start'); await sleep(800);
await click('#start-load'); await sleep(600);
await reloaded(() => press('#runs li:not(.active) button', 'Laden')).catch(() => {});
await sleep(1500); await t.calm();
await click('#open-menu'); await click('#to-start'); await sleep(900);
const both = (await text('#play')).replace(/\s+/g, ' ');
await click('#play'); await sleep(900);
P(S + 'Weiterspielen', /^Weiterspielen Mission 2 von 178: Leg eine Pause ein$/.test(go) && /^Weiterspielen Spiel 1 · Mission \d+ von 178: .+$/.test(both) && (await play()), [go, both]);

// --- Ohne Geschichte kein Film
await t.calm();
await click('#open-menu'); await choose('#story', false); await sleep(400); await click('#to-start'); await sleep(700);
await click('#start-new'); await sleep(300); await write('Ohne Film');
await reloaded(() => click('#dialog .primary')).catch(() => {});
let seen = false;
for (let i = 0; i < 25; i++) { seen ||= await film(); await sleep(150); }
P('Start › Der Film am Anfang › Geschichte aus', !seen && (await play()) && (await runs()).some((r) => r[0] === 'Ohne Film' && r[2]), `Film ${seen}, im Spiel ${await play()}`);
await close();
