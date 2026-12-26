// Klicktest: alle Projekte nacheinander öffnen, bauen und schaffen, so wie jemand, der sie der Reihe nach durchspielt.
// node tests/clicks/allprojects.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, api, command, click, type, shot, close } = await open({ name: `allprojects_${lang}_${size}`, lang, mission: 'part_make', speed: '4', size, minutes: 25 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = (selector) => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`), seen = (selector) => ev(`Boolean(document.querySelector(${JSON.stringify(selector)})?.checkVisibility())`);
const shut = () => ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); })()`);

const all = JSON.parse((await api('poke', { code: 'import json\nfrom game import projects as P\nout = json.dumps([[p.key, p.solution] for p in P.PROJECTS])' })).out);
T('14 Projekte', all.length === 14, all.length);
await click('#play'); await sleep(2500); await shut();
for (const [key, solution] of all) {
  await shut(); await click('#open-menu'); await click('#open-projects'); await until(() => ev(`document.querySelector('#projects').open`), 8000);
  const name = (await api('poke', { code: `from game import projects as P\nout = next(p['title'] for p in P.overview() if p['key'] == '${key}')` })).out;
  const there = await ev(`(() => { const a = [...document.querySelectorAll('.projects-list article')].find((n) => n.querySelector('h3').firstChild.textContent === ${JSON.stringify(name)}); if (!a) return false; const b = a.querySelector('button'); b.scrollIntoView({ block: 'center' }); b.dataset.now = 1; return !a.classList.contains('done'); })()`);
  T(`${key}: steht in der Liste`, there, [name, await text('.projects-list')]);
  await click('.projects-list button[data-now]');
  T(`${key}: auf der Karte`, await until(async () => (await text('#mission h2')) === name, 10000), await text('#mission h2'));
  await type(solution); await sleep(700); await click('#run');
  const answers = [...solution.matchAll(/ask\(".*?", "(.*?)"\)/g)].map((m) => m[1]);
  for (const answer of answers) {
    await until(() => ev(`!document.querySelector('#ask').hidden && !document.querySelector('#ask-field').value && document.querySelector('#ask').dataset.key !== window.asked`), 20000);
    await ev(`window.asked = document.querySelector('#ask').dataset.key; document.querySelector('#ask-field').focus()`); await command('Input.insertText', { text: answer }); await ev(`document.querySelector('#ask-field').form.requestSubmit()`);
  }
  T(`${key}: geschafft`, await until(async () => /Geschafft|Done/.test(await text('#mission-note')), 120000), [await text('#mission-note'), await text('#mission-almost'), await text('#console-lab'), (await text('#console')).slice(-300)]);
  if (key === 'aquarium' || key === 'mirror') await shot(key);
  await click('#mission-end'); await until(async () => (await text('#mission h2')) !== name, 10000);
}
await shut(); await click('#open-menu');
T('Alle gezählt', await until(async () => /14 \/ 14/.test(await text('#open-projects')), 8000), await text('#open-projects'));
await close();
