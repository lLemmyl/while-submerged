// Bildschirm, weiter hinten im Spiel: Rohstoffe, Uhr, Ziele, Rätsel, Projekte, Welt, Meldungen nacheinander
import { begin, sleep, until } from './kit.mjs';
const t = await begin('world');
const { P, vis, text, key, press, click, ev, api, say, shot, close, rect, hover, code } = t, B = 'Bildschirm › ', R = B + 'Rohstoffe › ', U = B + 'Bordstrom und Uhr › ', M = B + 'Missionskarte › ', G = B + 'Breite und Höhe › ';
const names = () => ev(`[...document.querySelectorAll('.resource')].filter(n => !n.hidden && n.getClientRects().length).map(n => n.querySelector('small').textContent)`);
const needle = async () => [Number(await ev(`document.querySelector('#power').style.getPropertyValue('--v')`)), await ev(`document.querySelector('#power .value').textContent`)];
const clock = () => text('#clock');

// --- Weiter hinten im Spiel: Entwicklermodus
await t.developer(); if (!(await ev(`document.querySelector('.dev-body').hidden`))) await click('#dev > button');
const none = await (async () => { await sleep(1500); return clock(); })();
await t.jump('pause'); await t.explained(); await sleep(1500);
const long = await clock();
await t.jump('path'); await t.explained(); await sleep(1500);
const brief = await clock();
P(U + 'Die Zeit steht', !none && long === 'Die Zeit steht. Sie vergeht nur, solange ein Programm läuft.' && brief === 'Die Zeit steht', { erste: none, zweite: long, elfte: brief });
await click('#clock'); await sleep(700);
P(U + 'Uhr anklicken', (await vis('#handbook')) && (await ev(`(n => n && n.textContent === 'Zeit' && n.getBoundingClientRect().top < innerHeight && n.getBoundingClientRect().left < innerWidth)(document.querySelector('#handbook .hit'))`)), await text('#handbook h2.x, #handbook article h2'));
await click('#handbook .close');

const few = ['Knollen'], steps = [few];
for (const k of ['ore', 'crystals', 'buoy', 'unpack', 'hunt', 'first_mussel', 'sell', 'first_part', 'report', 'end']) { await t.jump(k); await sleep(500); await t.calm(); steps.push(await names()); }
P(R + 'Neue Rohstoffe', few.length === 1 && steps.every((s, i) => !i || s.length >= steps[i - 1].length) && steps[1].join() === 'Knollen,Erz' && steps.at(-1).length === 12, steps.map((s) => s.join(' ')));

// Letztes und erstes Schild: aufklappen durch Zeigen und durch Klicken
const label = (n) => ev(`(b => { const c = b.querySelector('.in-code'), r = c.getBoundingClientRect(), s = getComputedStyle(c); return { text: c.innerText, sichtbar: s.visibility === 'visible' && Number(s.opacity) > 0.9 && r.width > 40, passt: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight }; })([...document.querySelectorAll('.resource:not([hidden])')].at(${n}))`);
await t.jump('report'); await t.explained();
const spot = (n) => ev(`(b => { document.querySelectorAll('[data-spot]').forEach(x => x.removeAttribute('data-spot')); b.setAttribute('data-spot', ''); })([...document.querySelectorAll('.resource:not([hidden])')].at(${n}))`);
const tags = [];
for (const n of [0, 3, -1]) { await spot(n); await hover('[data-spot]'); await sleep(300); tags.push(await label(n)); }
await t.mouse('mouseMoved', 500, 700); await sleep(500);
const closed = await label(0);
await spot(0); await click('[data-spot]'); await t.mouse('mouseMoved', 500, 700); await sleep(500);
const clicked = await label(0);
P(R + 'Name im Code', tags.every((x) => x.sichtbar && x.passt && / im Code: \w+\.\w+/.test(x.text)) && tags[0].text.startsWith('Knollen im Code: Item.NODULE') && !closed.sichtbar && clicked.sichtbar, { tags, clicked });
await shot('schild');

await t.jump('mussel_bed'); await t.explained(); await sleep(500);
P(U + 'Voll', (await needle())[1] === '100 %' && (await ev(`document.querySelector('#power').title`)) === 'Bordstrom: 100 %. Genug, um aufzutauchen.', [await needle(), await ev(`document.querySelector('#power').title`)]);

// --- Ziele, Köpfchen, Kaufen
await t.jump('quicker'); await t.explained(); await sleep(400);
const smart = await text('#mission .goals'), badge = await text('#mission .badge');
await t.jump('buoy_row'); await t.explained(); await sleep(400);
const row = await text('#mission .goals');
await t.jump('speed'); await t.explained(); await t.dev('stock', 0); await sleep(700);
const buy = await text('#mission .goals'), bars = await ev(`document.querySelectorAll('#mission .goals i, #mission .goals [style]').length`);
P(M + 'Ziele', /pro Minute|auf einmal/.test(smart) && /pro Minute|auf einmal/.test(row) && /0 von 20/.test(buy) && bars > 0, { smart, row, buy });
P(M + '„Köpfchen“', badge === 'KÖPFCHEN' || badge === 'Köpfchen', badge);
const poor = await text('#mission-buy');
await click('#mission-buy'); await sleep(700);
const node = await ev(`(n => { const r = n.getBoundingClientRect(), v = document.querySelector('.tree-scroll').getBoundingClientRect(); return { name: n.querySelector('h3').textContent, imBild: r.left >= v.left && r.right <= v.right && r.top >= v.top && r.bottom <= v.bottom }; })(document.querySelector('.node.goal'))`);
await click('#upgrades .close');
await t.dev('stock', 5000); await sleep(700);
P(M + 'Upgrades öffnen', poor === 'Upgrades öffnen' && node?.imBild && (await text('#mission-buy')) === 'Jetzt kaufen' && (await ev(`document.querySelector('#mission-buy').classList.contains('call')`)), { poor, node, reich: await text('#mission-buy') });
await t.explained(4000); await click('#mission-all'); await sleep(500);
const list = await vis('#missions'); await click('#missions .close');
P(M + 'Alle Missionen', list && /15 \/ 178/.test(await text('#mission-all')), await text('#mission-all'));

// --- Rätsel, Projekt, Ziele
const buttons = async () => ({ raetsel: await vis('#mission-riddle'), projekt: await vis('#mission-project'), ziele: await vis('#mission-free') });
const all = await api('init'), riddle = all.missions[all.riddles[0].after + 1].key, project = all.missions[all.projects[0].after + 1].key;
await t.dev('done', false); await t.jump(riddle); await t.explained(); await sleep(400);
const r = await buttons(); await click('#mission-riddle'); await sleep(400); const rOpen = await vis('#riddles'); await t.calm();
await t.jump(project); await t.explained(); await sleep(400);
const p = await buttons(); await click('#mission-project'); await sleep(400); const pOpen = await vis('#projects'); await t.calm();
await t.jump('end'); await sleep(900); await t.calm();
const f = await buttons(); await click('#mission-free'); await sleep(400); const fOpen = await vis('#free'); await t.calm();
P(M + 'Rätsel, Projekt, Ziele', r.raetsel && !r.ziele && rOpen && p.projekt && !p.ziele && pOpen && f.ziele && fOpen, { r, p, f });

// --- Die Welt
await t.seeScene(); await t.jump('all_tiles'); await t.explained(); await t.dev('levels', true); await sleep(1200); await t.calm();
const turn = () => ev(`[window.sc.orbit.goalYaw, window.sc.orbit.goalPitch, window.sc.orbit.goalZoom].map(n => Number(n.toFixed(3)))`), home = await turn();
const mid = await ev(`(f => [f.x + f.w / 2, f.y + f.h / 2])(window.sc.free)`);
await t.mouse('mousePressed', ...mid, 1); for (let i = 1; i < 8; i++) await t.mouse('mouseMoved', mid[0] + i * 20, mid[1] + i * 6, 1); await t.mouse('mouseReleased', mid[0] + 140, mid[1] + 42);
await t.command('Input.dispatchMouseEvent', { type: 'mouseWheel', x: mid[0], y: mid[1], deltaX: 0, deltaY: -240 }); await sleep(300);
const turned = await turn();
for (const n of [1, 2]) { await t.mouse('mousePressed', ...mid, 1, n); await t.mouse('mouseReleased', ...mid, 0, n); }
await sleep(400);
P(B + 'Die Welt › Zurücksetzen', turned[0] !== home[0] && turned[2] !== home[2] && JSON.stringify(await turn()) === JSON.stringify(home), { home, turned, danach: await turn() });
await t.pace(1); await t.dev('stock', 5000);
await t.run('def go(x, y):\n    while get_x() != x:\n        move(East)\n    while get_y() != y:\n        move(North)\n\nfor i, thing in enumerate([Thing.DRILL, Thing.CRYSTAL, Thing.BEACON, Thing.MUSSEL]):\n    go(i, 0)\n    build(thing)\nwait(600)');
await until(async () => (await ev(`[...document.querySelectorAll('.cm-line')].findIndex(n => n.classList.contains('running'))`)) === 9, 20000); await sleep(600);
const signs = {};
const tile = async (x, y) => { const s = await ev(`window.sc.project(${x}, ${y}, 0.1)`); await t.mouse('mouseMoved', s[0] - 2, s[1]); await sleep(80); await t.mouse('mouseMoved', s[0], s[1]); await sleep(300); return (await text('#tip')).replace(/\n+/g, ' | '); };
signs.knolle = await tile(4, 2); signs.bohrer = await tile(0, 0); signs.kristall = await tile(1, 0); signs.boje = await tile(2, 0); signs.muschel = await tile(3, 0);
await t.dev('forward', 60); await sleep(5000);
signs.fertig = [await tile(1, 0), await tile(3, 0), await tile(4, 2)];
await shot('feld');
P(B + 'Die Welt › Auf ein Feld zeigen', /^Manganknollen\s*x 4, y 2 \| (noch \d+,\d s|bereit)/.test(signs.knolle) && /^Bohrer\s*x 0, y 0 \| \d+ °C, \d+ Erz/.test(signs.bohrer) && /^Kristall, Frequenz \d\s*x 1, y 0 \| (noch|reif)/.test(signs.kristall) && /^Funkboje\s*x 2, y 0 \| (noch|Signal)/.test(signs.boje)
  && /^Muschel, Größe \d+\s*x 3, y 0 \| (noch|reif)/.test(signs.muschel) && /reif/.test(signs.fertig[0]) && /reif/.test(signs.fertig[1]) && /bereit/.test(signs.fertig[2]), signs);
await t.stop(); await t.pace(2);

// --- Mehrere Meldungen: Mission und Erfolg im selben Moment
await t.dev('done', false); await t.jump('keep'); await t.explained();
for (let i = 0; i < 9; i++) { await api('run', { name: 'main.py' }); await sleep(250); await api('stop', {}); await sleep(150); }
await sleep(6000); await ev('window.toasts = []');
await ev(`[...document.querySelectorAll('#dev button')].find(b => b.textContent === '… und starten').click()`);
await until(async () => (await ev(`window.toasts.length`)) >= 2, 30000);
await sleep(1500);
const line = await ev(`window.toasts.map(t => [Math.round(t.at), t.text.filter(Boolean).slice(0, 2).join(' | ')])`);
P(B + 'Meldungen › Mehrere Meldungen', line.length >= 2 && line.some(([, x]) => /Mission geschafft/.test(x)) && line.some(([, x]) => /Erfolg/.test(x)) && line.every(([at], i) => !i || at - line[i - 1][0] > 4500), line);
await close();
