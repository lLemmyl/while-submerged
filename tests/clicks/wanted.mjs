// Klicktest: Upgrades gibt es, wenn sie dran sind, und die Missionskarte sagt, was jetzt zu kaufen ist (#317).
// node tests/clicks/wanted.mjs de|en [GRÖSSE]
import fs from 'node:fs';
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, click, shot, close } = await open({ name: `wanted_${lang}_${size}`, lang, mission: 'limit', speed: '4', size, minutes: 4, prepare: (folder) => {
  const file = `${folder}/save.json`, save = JSON.parse(fs.readFileSync(file));
  Object.assign(save.items, { nodule: 5000, ore: 5000 });
  Object.assign(save.levels, { speed: 1, nodules: 0 });
  fs.writeFileSync(file, JSON.stringify(save));
} });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const wanted = () => ev(`document.querySelector('#mission-wanted').hidden ? '' : document.querySelector('#mission-wanted').textContent`);
const node = (key) => ev(`(() => { const n = [...document.querySelectorAll('.node')].find((n) => n.querySelector('code').textContent === 'Upgrade.${key}'); return n && { class: n.className, price: n.querySelector('.price').textContent, off: n.querySelector('.buy').disabled }; })()`);
const buy = (key) => ev(`[...document.querySelectorAll('.node')].find((n) => n.querySelector('code').textContent === 'Upgrade.${key}').querySelector('.buy').click()`);

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 6000);
await ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); })()`);
T('Die Karte nennt das nächste Upgrade', await until(async () => /^(Greifarm kaufen|Buy Grabber arm)$/.test(await wanted()), 5000), await wanted());
await sleep(500); await shot('karte');
await click('#mission-wanted');
T('Die Tafel geht auf und zeigt es', await until(() => ev(`/Greifarm|Grabber/.test(document.querySelector('#part h3')?.textContent)`), 4000));
await sleep(900); await shot('tafel');
const [arm, speed, drills] = [await node('NODULES'), await node('SPEED'), await node('DRILLS')];
T('Was dran ist, lässt sich kaufen', arm.class.includes('wanted') && !arm.off && speed.class.includes('wanted') && !speed.off, [arm, speed]);
T('Was später kommt, ist gesperrt und sagt ab wann', drills.off && /Mission \d+|mission \d+/.test(drills.price), drills);
await buy('NODULES');
T('Gekauft: Die nächste Stufe ist noch nicht dran', await until(async () => (await node('NODULES')).class.includes('later'), 5000), await node('NODULES'));
await buy('SPEED'); await until(async () => /3/.test(await wanted()), 5000); await sleep(300); await buy('SPEED');
T('Ist alles gekauft, verschwindet der Knopf', await until(async () => !(await wanted()), 5000), await wanted());
await sleep(600); await shot('fertig');
await close();
