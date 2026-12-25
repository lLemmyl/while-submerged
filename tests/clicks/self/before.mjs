// Nach einem Update und an einem neuen Tag: „Frühere Neuerungen“ und „Alte Aufgabe“
import { begin, sleep } from './kit.mjs';
import fs from 'node:fs';
import path from 'node:path';
process.env.SAVED_BY = '1.1.1';
const today = Math.round((Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) - Date.UTC(1970, 0, 1)) / 864e5) + 719163;   // wie date.toordinal()
const t = await begin('before', { calm: false, mission: 'station', prepare: (folder) => {
  const file = path.join(folder, 'save.json'), save = JSON.parse(fs.readFileSync(file, 'utf8'));
  save.missions.push('station'); save.levels.station = save.levels.surface = 1; save.won_at ??= 1; save.station_at = save.time; save.total.nodule = 5000;
  save.free = { task: { day: today - 1, kind: 'order', done: false, goals: [{ kind: 'total', item: 'nodule', need: 700, since: 0, base: 4877, best: 0 }] }, own: null, counts: [3, 0] };
  fs.writeFileSync(file, JSON.stringify(save));
} });
const { P, text, click, ev, api, vis, shot } = t;
await ev(`localStorage.setItem('tour','1')`);
await t.waitFor(`document.querySelector('#news').open`, 20000);
const folded = await ev(`document.querySelector('.news-list details')?.open`), h3 = () => ev(`[...document.querySelectorAll('.news-list details h3')].map((n) => [n.checkVisibility(), n.textContent, n.nextElementSibling.children.length])`);
const before = await h3(); await click('.news-list summary'); await sleep(400); const after = await h3(), first = await ev(`document.querySelector('.news-list > ul').children.length`); await shot('neuerungen');
P('Start › Starten › Frühere Neuerungen', folded === false && before.every(([v]) => !v) && after.length > 2 && after.every(([v, name, n]) => v && /^Version 1\.\d+\.\d+$/.test(name) && n > 0) && !after.some(([, name]) => name === 'Version 1.1.1') && first > 0, after);
await click('#news .primary'); await sleep(600); await click('#play'); await sleep(1200); await t.explained(3000); await sleep(400);
const card = (await text('#mission')).replace(/\s+/g, ' '); await click('#mission-free'); await sleep(600);
const old = { titel: await text('.free-day h4'), ziele: (await text('.free-day .goals')).replace(/\s+/g, ' '), knopf: await vis('[data-swap]') && await text('[data-swap]') }; await shot('alte_aufgabe');
await click('[data-swap]'); await sleep(900);
const now = { titel: await text('.free-day h4'), ziele: (await text('.free-day .goals')).replace(/\s+/g, ' '), knopf: await vis('[data-swap]') }, task = (await api('poke', { code: 'out = [world.free.task, today]' })).out;
P('Ende › Freies Spiel › Alte Aufgabe', /123 von 700/.test(old.ziele) && /123 von 700/.test(card) && old.knopf === 'Lieber die von heute' && !now.knopf && task[0].day === task[1] && now.ziele !== old.ziele, { card, old, now, tag: [task[0].day, task[1]] });
await t.close();
