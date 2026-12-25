// Weiter vorn einsteigen, danach eine übersprungene Mission nachholen
import { begin, sleep, until } from './kit.mjs';
const t = await begin('head');
const { P, vis, text, key, press, click, ev, api, close, type, say } = t, W = 'Einstellungen › Weiter vorn einsteigen › ', title = () => text('#mission h2');
const init = await api('init'), right = { loop_end: 'Ping\nPing\nPong', in_quotes: 'ore\n3', both_true: 'Pong' }, start = [await title(), JSON.stringify((await api('farm')).items)];
const open = async () => { await t.calm(); await click('#open-menu'); await sleep(250); await click('#open-head'); await sleep(600); };
await open(); const q1 = await text('#head'), n1 = await text('#head small');
P('Einstellungen › Spiel › Weiter vorn einsteigen …', await vis('#head'), n1);
await ev(`[...document.querySelectorAll('#head .cards button')].find(b => b.textContent === ${JSON.stringify(right[init.stations[0].question])}).setAttribute('data-hit', '')`); await click('[data-hit]'); await sleep(700); const n2 = await text('#head small');
P(W + 'Fragen', /Was gibt dieses Programm aus\?/.test(q1) && /^Frage 1 von höchstens [1-6]$/.test(n1) && /^Frage 2 von höchstens/.test(n2) && init.stations.length <= 6, { n1, n2, zahl: init.stations.length });
await click('#head .unsure'); await sleep(500); const idea = await text('#head'), choice = await ev(`document.querySelector('#head select').value`);
P(W + 'Weiß ich nicht', !(await vis('#head .unsure')) && /Das passt zu deinen Antworten/.test(idea) && choice === '0', idea);
const gifts = []; for (let i = 0; i < init.stations.length; i++) { await t.choose('#head select', String(i)); await sleep(150); gifts.push(await text('#head .gives')); }
P(W + 'Anderer Einstieg', new Set(gifts).size === gifts.length && gifts.every((g) => g.startsWith('Du bekommst dafür: ')), gifts);
await click('#head [data-cancel]'); await sleep(400); const c1 = [await title(), JSON.stringify((await api('farm')).items)];
await open(); await click('#head .unsure'); await sleep(500); const first = await text('#head [data-cancel]'); await click('#head [data-cancel]'); await sleep(400); const c2 = [await title(), JSON.stringify((await api('farm')).items)];
P(W + 'Ganz vorn anfangen, Abbrechen', first === 'Ganz vorn anfangen' && JSON.stringify([c1, c2]) === JSON.stringify([start, start]), { first, start, c1, c2 });
await open(); await click('#head .unsure'); await sleep(500); const last = init.stations.length - 1; await t.choose('#head select', String(last)); await sleep(200); const give = await text('#head .gives'); await click('#head .primary'); await sleep(2500); await t.explained(6000);
const farm = await api('farm'), at = init.stations[last], levels = Object.values(farm.levels).filter((n) => n > 0).length;
await click('#mission-all'); await sleep(500); await ev(`document.querySelectorAll('.missions-list details').forEach(d => d.open = true)`); const skipped = await ev(`[...document.querySelectorAll('.missions-list li button')].filter(b => b.textContent === 'Nachholen').length`);
P(W + 'Hier einsteigen', farm.mission === at.index && at.items.every(([item, n]) => farm.items[item] >= n) && levels > 2 && skipped > 20, { mission: farm.mission, soll: at.index, give, items: farm.items, levels, skipped }); await t.calm();
// Jede übersprungene Mission mit Übung lässt sich mit ihrer Lösung auch wirklich nachholen
await t.pace(12); const broken = [], done = [];
for (const key2 of (process.env.SELF_KEYS ?? 'unpack').split(',')) {
  const i = init.missions.findIndex((m) => m.key === key2); await t.calm(); await click('#mission-all'); await sleep(500); await ev(`document.querySelectorAll('.missions-list details').forEach(d => d.open = true)`);
  const there = await ev(`(n => { document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit')); const b = [...n.querySelectorAll('button')].find(b => b.textContent === 'Nachholen'); b?.setAttribute('data-hit', ''); b?.scrollIntoView({ block: 'center' }); return Boolean(b); })([...document.querySelectorAll('.missions-list li')].find(n => n.index === ${i}))`); if (!there) { broken.push([key2, 'kein Nachholen']); continue; }
  await click('[data-hit]'); await sleep(1500); await t.calm(); await type(init.missions[i].solution); await sleep(500); await ev(`document.querySelector('.cm-content').focus()`); await key('F5');
  const okay = await until(() => ev(`!/übersprungen/.test('') && [...document.querySelectorAll('#mission-note, #mission')].some(n => /geschafft/i.test(n.innerText))`), 25000); (okay ? done : broken).push([key2, okay ? 'ok' : (await t.output()).slice(0, 200)]); await click('#mission-end').catch(() => {}); await sleep(600);
}
say('NACHHOLEN geht:', JSON.stringify(done), 'geht nicht:', JSON.stringify(broken));
await close();
