// Fenster „Upgrades“ und jede Stufe auf ihrer Karte: Preis, Punkte, Knopf
import { begin, sleep, until } from './kit.mjs';
const t = await begin('upgrades', { mission: 'speed' });
const { P, vis, text, key, click, ev, api, close, shot } = t, U = 'Upgrades › Das Fenster › ';
await t.developer(); if (!(await ev(`document.querySelector('.dev-body').hidden`))) await click('#dev > button');
const node = (title) => ev(`(n => n && !n.hidden ? { preis: n.querySelector('.price').innerText.trim(), knopf: n.querySelector('button').textContent, aus: n.querySelector('button').disabled, an: n.querySelectorAll('.pips .on').length, von: n.querySelectorAll('.pips i').length, art: n.className, zeigen: n.querySelector('.price [title]')?.title ?? '', farbe: n.querySelector('.short') ? getComputedStyle(n.querySelector('.short')).color : '', normal: getComputedStyle(n.querySelector('p')).color } : null)([...document.querySelectorAll('.node')].find(n => n.querySelector('h3').textContent === ${JSON.stringify(title)}))`);
const buy = async (title) => { await ev(`(() => { document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit')); const b = [...document.querySelectorAll('.node')].find(n => n.querySelector('h3').textContent === ${JSON.stringify(title)}).querySelector('button'); b.setAttribute('data-hit', ''); b.scrollIntoView({ block: 'center', inline: 'center' }); })()`); await sleep(150); const was = (await node(title))?.an ?? 0; await click('[data-hit]'); await until(async () => ((await node(title))?.an ?? 99) > was, 6000); };
const shows = (title, n) => until(async () => { const c = await node(title); return c && c.an === n && !c.aus; }, 6000);
await t.jump('speed'); await t.explained(); await t.dev('stock', 5); await sleep(700);
const none = await vis('#badge'); await click('#open-upgrades'); await sleep(700);
const poor = await node('Tempo') ?? {}, all = await ev(`[...document.querySelectorAll('.node:not([hidden]) h3')].map(n => n.textContent)`), locked = await ev(`[...document.querySelectorAll('.node.locked:not([hidden])')].map(n => [n.querySelector('h3').textContent, n.querySelector('.price').textContent, n.querySelector('button').textContent, n.querySelector('button').disabled])`);
P(U + 'Preis', /^5 \/ 20 Knollen$/.test(poor.preis) && poor.zeigen === 'Es fehlen noch 15 Knollen' && poor.farbe !== poor.normal && poor.aus, poor);
P(U + 'Gesperrt', locked.length > 5 && locked.every(([, need, knob, off]) => /^Braucht /.test(need) && knob === 'Gesperrt' && off), locked);
await click('#upgrades .close'); await t.dev('stock', 20); const lit = await until(() => vis('#badge'), 6000);
P(U + 'Punkt am Knopf', !none && lit, [none, lit]);
await ev(`(() => { window.tones = 0; for (const n of ['OscillatorNode', 'AudioBufferSourceNode']) { const k = window[n].prototype, s = k.start; k.start = function (...a) { window.tones++; return s.apply(this, a); }; } })()`);
await click('#open-upgrades'); await shows('Tempo', 0); const b0 = (await api('farm')).items.nodule, p0 = await node('Tempo'), t0 = await ev(`window.tones`);
await buy('Tempo'); const p1 = await node('Tempo'), b1 = (await api('farm')).items.nodule, t1 = await ev(`window.tones`);
P(U + 'Kaufen', b0 === 20 && b1 === 0 && p0.an === 0 && p1.an === 1 && p1.art.includes('bought') && t1 > t0 && /Freischalten|Ausbauen/.test(p0.knopf), { b0, b1, vorher: p0.knopf, danach: p1.knopf, toene: t1 - t0 });
await t.calm();
// Jedes Upgrade in der Oberfläche von null bis voll, mit genau dem Preis
const init = await api('init'), chapter2 = init.upgrades.filter((u) => ['mussels', 'market', 'workshop', 'station'].includes(u.key)).map((u) => u.title), outer = init.upgrades.find((u) => u.key === 'outer_field').title;
await t.jump('surface'); await t.explained(); await click('#open-upgrades'); await sleep(600); const deep = await ev(`[...document.querySelectorAll('.node:not([hidden]) h3')].map(n => n.textContent)`); await t.calm();
await t.jump('mussel_bed'); await t.explained(); await click('#open-upgrades'); await sleep(600); const above = await ev(`[...document.querySelectorAll('.node:not([hidden]) h3')].map(n => n.textContent)`); await t.calm();
await t.jump('end'); await sleep(900); await t.calm(); await click('#open-upgrades'); await sleep(600); const late = await ev(`[...document.querySelectorAll('.node:not([hidden]) h3')].map(n => n.textContent)`);
P(U + 'Kapitel 2', !chapter2.some((x) => all.includes(x) || deep.includes(x)) && chapter2.every((x) => above.includes(x)) && !above.includes(outer) && late.includes(outer) && late.length === init.upgrades.length, { deep: deep.length, above: above.length, late: late.length });
const wallet = (await text('#wallet')).replace(/\s+/g, ' ');
P(U + 'Lager oben', init.items.every((i) => wallet.includes(i.name) || wallet.includes(i.one)), wallet);
const wrong = []; let steps = 0, last;
for (const u of init.upgrades) {
  await t.dev('level', 0, u.key); await t.dev('stock', 5000000); await shows(u.title, 0);
  for (let i = 0; i < u.costs.length; i++) {
    const card = await node(u.title), before = (await api('farm')).items; if (!card) { wrong.push([u.key, 'Karte fehlt']); break; }
    if (card.an !== i || card.von !== u.costs.length || card.aus || card.knopf !== (i ? 'Ausbauen' : 'Freischalten')) wrong.push([u.key, i, card]);
    await buy(u.title); const after = (await api('farm')).items; steps++;
    if (!Object.entries(before).every(([k, v]) => v - after[k] === (u.costs[i][k] ?? 0))) wrong.push([u.key, i, 'Preis falsch']);
    if (document_ending()) await t.calm();
  }
  last = await node(u.title); if (last?.knopf !== 'Voll ausgebaut' || !last.aus || last.an !== last.von) wrong.push([u.key, 'voll', last]);
  if (['surface', 'station'].includes(u.key)) { for (let i = 0; i < 60 && (await ev(`document.body.classList.contains('ending')`)); i++) { await ev(`document.querySelector('#ending button.close')?.click(); document.querySelector('#skip').click()`); await sleep(400); } await t.calm(); }
  if (!(await vis('#upgrades'))) { await click('#open-upgrades'); await sleep(500); }
}
function document_ending() { return false; }
P(U + 'Voll', !wrong.length && steps > 40, { stufen: steps, wrong });
// Verschieben: ziehen auf einem Kaufknopf kauft nichts
await t.dev('level', 0, 'speed'); await t.dev('stock', 5000000); await sleep(500); await t.command('Emulation.setDeviceMetricsOverride', { width: 1100, height: 640, deviceScaleFactor: 1, mobile: false }); await sleep(700);
await ev(`(() => { document.querySelectorAll('[data-hit]').forEach(n => n.removeAttribute('data-hit')); const b = [...document.querySelectorAll('.node')].find(n => n.querySelector('h3').textContent === 'Tempo').querySelector('button'); b.setAttribute('data-hit', ''); document.querySelector('.tree-scroll').scrollTo(0, 0); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); })()`); await sleep(300);
const scroll = () => ev(`(v => [v.scrollLeft, v.scrollTop])(document.querySelector('.tree-scroll'))`), s0 = await scroll(); await t.drag('[data-hit]', -180, -60); const s1 = await scroll(), kept = (await node('Tempo')).an;
P(U + 'Verschieben', (s1[0] > s0[0] + 100 || s1[1] > s0[1] + 30) && kept === 0, { s0, s1, stufe: kept });
await click('#upgrades .close'); const c1 = !(await vis('#upgrades')); await click('#open-upgrades'); await sleep(400); await key('Escape'); await sleep(200);
P(U + 'Schließen', c1 && !(await vis('#upgrades')), c1);
await close();
