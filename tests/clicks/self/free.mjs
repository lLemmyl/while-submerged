// Freies Spiel, Kapitelende und Ereignisse im Meer
import { begin, sleep, until } from './kit.mjs';
import fs from 'node:fs';
import path from 'node:path';
const t = await begin('free', { mission: 'station', speed: '8', asked: 'once', prepare: (folder) => { const file = path.join(folder, 'save.json'), save = JSON.parse(fs.readFileSync(file, 'utf8')); save.won_at ??= 1; save.free = { task: null, own: null, counts: [0, 0] }; fs.writeFileSync(file, JSON.stringify(save)); } });
const { P, vis, text, key, press, click, ev, api, close, type, shot, data, reloaded, command, dialog } = t, F = 'Ende › Freies Spiel › ', K = 'Ende › Fenster am Kapitelende › ', M = 'Meer › Ereignisse › ';
// --- Station bauen, Kapitelende, danach die Feedback-Frage
await api('grant', { keys: Object.keys((await api('farm')).items) }); await sleep(500); await click('#mission-buy'); await sleep(600); await click('.node.goal button');
await t.waitFor(`document.body.classList.contains('ending')`, 15000); await sleep(1500); await ev(`document.querySelector('#skip').click()`);
await t.waitFor(`document.querySelector('#ending').open`, 60000); await sleep(600); const pages = [];
for (let i = 0; i < 8; i++) { pages.push((await text('.ending-body')).replace(/\s+/g, ' ')); const word = await text('#ending .primary'); if (word !== 'Weiter') break; await click('#ending .primary'); await sleep(800); }
const credits = pages.at(-1), last = await text('#ending .primary');
P(K + 'Abspann', /© 2026 lLemmyl/.test(credits) && /du\. Danke fürs Spielen!/.test(credits), credits);
await click('#ending .primary'); await sleep(1500);
P(K + 'Weiterspielen', /Weiterspielen/.test(last) && !(await ev(`document.body.classList.contains('ending') || document.body.classList.contains('menu')`)) && !(await vis('#ending')), last);
const thanks = await until(async () => { const d = await dialog(); return d; }, 40000);
P('Ende › Station (Ende von Kapitel 2) › Feedback-Frage', thanks?.title === 'Danke, dass du bis hierher getaucht bist', thanks);
if (thanks) await click('#dialog [data-cancel]'); await sleep(500); await t.calm();
// Noch einmal ansehen
await click('#mission-all'); await sleep(500); await ev(`document.querySelectorAll('.missions-list details').forEach(d => d.open = true)`); const knobs = await ev(`[...document.querySelectorAll('.missions-list .again')].map(b => b.textContent)`);
const chapters = []; for (const words of knobs.slice(1)) { if (!(await vis('#missions'))) { await click('#mission-all'); await sleep(500); await ev(`document.querySelectorAll('.missions-list details').forEach(d => d.open = true)`); } await ev(`(b => { document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit')); b.setAttribute('data-hit', ''); b.scrollIntoView({ block: 'center' }); })([...document.querySelectorAll('.missions-list .again')].find(b => b.textContent === ${JSON.stringify(words)}))`); await sleep(200); await click('[data-hit]'); const scene = await t.waitFor(`document.body.classList.contains('ending')`, 8000); await sleep(1200); await ev(`document.querySelector('#skip').click()`); await t.waitFor(`document.querySelector('#ending').open`, 60000); await sleep(500); chapters.push([words, scene, await text('#ending h2')]); await click('#ending .close'); await t.waitFor(`!document.body.classList.contains('ending')`, 10000); await sleep(400); }
P(K + 'Noch einmal ansehen', chapters.length === 2 && chapters.every(([w, s, h]) => s && w.endsWith(h)), chapters);

// --- Karte und Tagesaufgaben
await sleep(800); P(F + 'Karte', /^Aufgabe des Tages/i.test(await text('#mission .mission-count')) && (await ev(`document.querySelectorAll('#mission .goals > div').length`)) > 0, (await text('#mission')).replace(/\s+/g, ' '));
await click('#mission-free'); await sleep(500); await ev(`document.querySelector('.free-room').scrollIntoView({ block: 'center' })`); await click('#free [data-upgrades]'); await sleep(700);
const field = await ev(`(n => [n.hidden, n.innerText])([...document.querySelectorAll('.node')].find(n => /Außenfeld/.test(n.innerText)))`); await t.calm(); await api('unlock', { key: 'size' });
for (let i = 0; i < 8; i++) await api('unlock', { key: 'size' }); for (let i = 0; i < 2; i++) await api('unlock', { key: 'outer_field' }); await t.run('print(get_size())'); const sixteen = await t.waitFor(`document.querySelector('#console').innerText.includes('16')`, 12000);
P(F + 'Mehr Platz', !field[0] && sixteen, field);
const set = async (kind, amount, item) => { await click('#mission-free'); await sleep(400); await t.choose('#free [name=kind]', kind); await t.choose('#free [name=amount]', String(amount)); await t.choose('#free [name=item]', item); await ev(`document.querySelector('.free-own .primary').scrollIntoView({ block: 'center' })`); await click('.free-own .primary'); await sleep(700); const line = (await text('.free-own .goals')).replace(/\s+/g, ' '); await click('#free .close'); return line; };
const line1 = await set('total', 9, 'nodule'); await ev(`window.toasts = []`); await t.run('while count(Item.NODULE) >= 0:\n    collect()\n    move(East)'); const got = await t.toast('Dein Ziel', 60000); await t.stop();
P(F + 'Eigenes Ziel ab jetzt', /^Knollen.* 0 von 9$/.test(line1), line1);
P(F + 'Ziel erreicht', got?.join(' – ').includes('Dein Ziel – Erreicht!'), got);
const line2 = await set('minute', 30, 'nodule'); await ev(`window.toasts = []`); await t.run('for i in range(400):\n    collect()\n    move(East)'); const minute = await t.toast('Dein Ziel', 60000); const own = await api('poke', { code: 'out = [world.free.own, world.free.counts, world.time, len(world.gains)]' }); await t.stop();
P(F + 'Eigenes Ziel in einer Minute', /30/.test(line2) && /0 von 30/.test(line2) && /Minute/i.test(line2) && minute, { line2, minute, own });

// --- Alte Aufgabe: einen Tag zurückdatieren und neu laden
const later = async (change) => { await t.stop(); await t.stop(); };
// --- Entwicklermodus: jede Art, bis sie geschafft ist
await t.developer(); if (!(await ev(`document.querySelector('.dev-body').hidden`))) await click('#dev > button'); await t.jump('end'); await sleep(900); await t.calm();
const goals = {}, seen = () => text('#mission h2');
for (let i = 0; i < 8; i++) { goals[await seen()] ??= { text: await text('#mission p'), ziele: (await text('#mission .goals')).split('\n').filter(Boolean) }; const was = await seen(); await t.dev('daily'); await until(async () => (await seen()) !== was, 8000); await sleep(300); }
const go = async (title) => { for (let i = 0; i < 6 && (await seen()) !== title; i++) { const was = await seen(); await t.dev('daily'); await until(async () => (await seen()) !== was, 8000); await sleep(300); } return (await seen()) === title; };
P(F + 'Großbestellung', goals.Großbestellung?.ziele.length === 6 && /alles ab jetzt/.test(goals.Großbestellung.text), goals.Großbestellung);
P(F + 'Im Eiltempo', goals['Im Eiltempo']?.ziele.length === 2 && /innerhalb von einer Spielminute/.test(goals['Im Eiltempo'].text), goals['Im Eiltempo']);
P(F + 'Aus der Werkstatt', goals['Aus der Werkstatt'] && /Ersatzteile/.test(goals['Aus der Werkstatt'].text) && /Legierung|Glas|Platine|Schaltkreis|Motor/.test(goals['Aus der Werkstatt'].ziele.join()), goals['Aus der Werkstatt']);
await go('Funkdienst'); const need = goals.Funkdienst?.ziele.join(' '); await ev(`window.toasts = []`); const mod = (await api('farm')).items.module; await t.pace(20);
await t.run('build(Thing.BEACON)\nwhile True:\n    signal = receive()\n    if signal is None:\n        wait(1)\n    elif signal[0] in ("sum", "max", "reverse"):\n        task, data = signal\n        send(sum(data) if task == "sum" else max(data) if task == "max" else data[::-1])\n    else:\n        cancel()\n        build(Thing.BEACON)'.replace('        cancel()\n        build(Thing.BEACON)', '        send(None)'));
await sleep(8000); const part = (await text('#mission .goals')).replace(/\s+/g, ' '); await t.stop();
P(F + 'Funkdienst', /25/.test(need) && !/\b0 von 25/.test(part), { need, part, ausgabe: (await t.output()).slice(0, 200) });
// Geschafft: Werkstatt-Aufgabe ist mit Vorräten schnell gebaut
await go('Im Eiltempo'); await click('#mission-free'); await sleep(400); const reward = await text('.free-day small'); await click('#free .close'); await t.dev('forward', 60); await ev(`window.toasts = []`);
await go('Großbestellung'); await click('#mission-free'); await sleep(300); await click('#free .close');
const farmed = 'def full():\n    for x in range(get_size()):\n        for y in range(get_size()):\n            harvest()\n            collect()\n            move(North)\n        move(East)\n';
await t.pace(40); await go('Aus der Werkstatt'); const parts = goals['Aus der Werkstatt'].ziele.join(' '), m0 = (await api('farm')).items.module; say2(parts);
function say2(x) { t.say('Werkstatt:', x); }
await t.run('while True:\n    for item in (Item.ALLOY, Item.GLASS, Item.CIRCUIT, Item.ENGINE):\n        craft(item)'); const doneDay = await t.toast('Aufgabe des Tages', 90000); await t.stop(); await sleep(600); const m1 = (await api('farm')).items.module; await click('#mission-free'); await sleep(400); const words = await text('.free-day p');
P(F + 'Geschafft', doneDay?.some((x) => /1 Modul/.test(x)) && m1 === m0 + 1 && words === 'Geschafft! Morgen wartet die nächste auf dich.', { doneDay, m0, m1, words, reward, ausgabe: (await t.output()).slice(0, 200) }); await t.calm(); await t.pace(8);

// --- Meer: Strömung, Zeitbalken, Klick
await t.pace(2); await t.dev('event', null, 'current'); await sleep(700); const sea = await text('#sea'), item = sea.match(/Strömung: (.+) doppelt/)?.[1], bar = () => ev(`Number(document.querySelector('#sea').style.getPropertyValue('--left'))`), l0 = await bar();
const factor = async () => { const f0 = (await api('farm')).items; await t.run('harvest()\ncollect()'); await t.waitFor(`document.querySelector('#stop').disabled`, 9000); const f1 = (await api('farm')).items; return f1.nodule - f0.nodule; };
await t.run('wait(5)'); await sleep(2500); const l1 = await bar(); await t.stop();
await click('#sea'); await sleep(700); const chapter = await text('#handbook article h2'); await t.calm();
P(M + 'Anklicken', chapter === 'Ereignisse im Meer', chapter);
await t.pace(10); await t.run('wait(60)'); const g0 = (await api('farm')).time, over = await t.vanish('#sea', 30000), took = (await api('farm')).time - g0; const f = await api('farm'); await t.stop();
P(M + 'Zeitbalken', l0 > 0.7 && l0 <= 1 && l1 < l0 && over && took <= 48, { l0, l1, spielsekunden: took });
await t.pace(2); let times = null; for (let i = 0; i < 12 && !times; i++) { await t.dev('event', null, 'current'); await sleep(400); const n = (await text('#sea')).match(/Strömung: (.+) doppelt/)?.[1]; if (n === 'Knollen') { await t.dev('forward', 1); times = n; } }
let twice = null; if (times) { await t.dev('level', 1, 'nodules').catch(() => {}); const a = await factor(); await t.pace(20); await t.run('wait(60)'); await t.vanish('#sea', 20000); await t.stop(); await t.pace(2); await t.run('wait(10)'); await sleep(5500); const b = await factor(); twice = [a, b]; }
P(M + 'Strömung', /^Strömung: .+ doppelt$/.test(sea) && twice && twice[0] === 2 * twice[1], { sea, mitStroemung: twice?.[0], ohne: twice?.[1] });
await close();
