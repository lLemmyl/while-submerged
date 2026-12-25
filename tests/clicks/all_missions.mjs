// Prüft jede Mission einzeln in der echten Oberfläche: gelöst, richtige Belohnung und Meldung, neue Rätsel und Projekte, noch einmal als Übung.
// node tests/clicks/all_missions.mjs TEIL VON        zum Beispiel 1 8. Was herauskam, steht in tests/results/all_missions_TEIL/punkte.jsonl
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, sleep, until } from './browser.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), [, , part = '1', parts = '1', only] = process.argv;
const list = JSON.parse(fs.readFileSync(path.join(HERE, 'all_missions.json'), 'utf8')), name = `all_missions_${part}`;
const { say, bad, ev, click, type, shot, api, command, reloaded, close } = await open({ name, lang: 'de', mission: 0, speed: process.env.SPEED ?? '10', minutes: 100 });
const file = path.join(HERE, '../results', name, 'punkte.jsonl');
const note = (k, wo, ok, proof) => { fs.appendFileSync(file, JSON.stringify({ k, wo, ok: Boolean(ok), nachweis: proof }) + '\n'); (ok ? say : bad)(ok ? 'ok' : '', wo, ok ? '' : `>> ${proof}`); };
const text = (selector) => ev(`(n => n && n.getClientRects().length ? n.innerText : '')(document.querySelector(${JSON.stringify(selector)}))`);
const key = async (key, code) => { for (const type of ['keyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code }); };
/** Klickt, auch wenn genau dann die Erklärung zur nächsten Mission aufgeht */
const tap = async (selector) => { for (let k = 0; k < 4; k++) { if (await click(selector, () => ev(`document.querySelector('#concept').open`))) return true; await calm(); } return false; };
const calm = () => ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.querySelector('#tour:not([hidden]) button')?.click(); for (const id of ['#menu', '#upgrades', '#handbook']) document.querySelector(id).hidden = true; })()`);
const shut = async (ms = 0) => { await until(() => ev(`Boolean(document.querySelector('#concept').open)`), ms); await calm(); };

await ev(`localStorage.setItem('tour','1');localStorage.setItem('pace','4');localStorage.setItem('quality','low');localStorage.setItem('asked-explain','1')`);
await api('developer', { on: true });
await reloaded(() => command('Page.reload'));
await sleep(500);
if (await text('#play')) await click('#play');
await sleep(1000);
await calm();
await ev(`(() => { window.toasts = []; new MutationObserver(() => { const t = document.querySelector('#toast'); if (t.childElementCount) window.toasts.push([...t.children].map((n) => n.textContent)); }).observe(document.querySelector('#toast'), { childList: true }); })()`);
const keys = await ev(`[...document.querySelectorAll('#dev optgroup option')].map((o) => o.value)`);
const jump = async (i) => {
  await ev(`(() => { const s = document.querySelector('#dev select'); s.value = ${JSON.stringify(keys[i])}; s.dispatchEvent(new Event('change')); s.blur(); })()`);
  await until(async () => (await api('peek')).mission === i && (await text('#mission h2')) === list[i + 1].title, 20000);
};
const input = async (words) => {
  if (!(await ev(`!document.querySelector('#ask').hidden`))) return;
  const question = await text('#ask label');
  await ev(`document.querySelector('#ask-field').focus()`);
  await command('Input.insertText', { text: words(question) });
  await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
  await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
};
/** Tippt die Lösung, drückt F5 und antwortet auf Fragen, bis done() stimmt */
const play = async (p, i, done, ms = 180000) => {
  await calm();
  await type(p.solution);
  await sleep(700);
  await calm();
  await ev(`document.querySelector('.cm-content').focus()`);
  await key('F5', 116);
  let guess = 0, starts = 1;
  return until(async () => {
    if (await done()) return starts;
    await input(() => (p.key === 'ask_name' ? 'Ada' : p.key === 'guess' ? String(++guess) : '21'));
    // unpack: Das Signal kommt erst nach ein paar Sekunden, die Erklärung sagt das
    if (starts < 4 && (await ev(`document.querySelector('#stop').disabled && Boolean(document.querySelector('.console:not([hidden]) .error'))`))) { starts++; await sleep(1500); await calm(); await key('F5', 116); }
  }, ms, 200);
};

const numbers = Object.keys(list).map(Number).filter((n) => (only ? only.split(',').includes(String(n)) : (n - 1) % Number(parts) === Number(part) - 1));
for (const n of numbers) {
  const want = list[n], i = n - 1, at = `Mission ${n} „${want.title}“`, began = Date.now();
  const say1 = (what, ok, proof) => want[what] && note(want[what][0], `${at} › ${what}`, ok, proof);
  await api('stop', {}); await calm();
  await jump(i);
  await shut(6000);
  const p = await api('peek');
  await ev('window.toasts.length = 0');

  if (want.Kaufen) {
    // Leeres Lager, halbvolles, volles: Balken, Knopf, Kauf
    await api('dev', { action: 'stock', value: 0 });
    const look = async () => { await sleep(700); return ev(`({ buy: document.querySelector('#mission-buy').textContent, call: document.querySelector('#mission-buy').classList.contains('call'), bars: [...document.querySelectorAll('#mission .goals > *')].map((n) => n.innerText.replace(/\\s+/g, ' ')), fill: document.querySelector('#mission .goals').outerHTML.match(/style="[^"]*"/g) })`); };
    const empty = await look();
    const goals = (await api('peek')).goals;
    await api('dev', { action: 'stock', value: Math.max(1, Math.floor(Math.min(...goals.map((g) => g[2])) / 2)) });
    const half = await look();
    await api('dev', { action: 'stock', value: 5000000 });
    const full = await look();
    const before = await api('farm');
    await tap('#mission-buy');
    await sleep(900);
    const goal = await ev(`document.querySelector('.node.goal h3')?.innerText`);
    await click('.node.goal button', async () => (await api('peek')).mission !== i);
    const done = await until(async () => (await api('peek')).mission === i + 1, 8000, 50);
    const ms = Date.now();
    const seen = await until(() => ev(`window.toasts.find((t) => t[0] === 'Mission geschafft')`), 8000);
    const after = await api('farm'), cost = Object.fromEntries(goals.map((g) => [g[0], g[2]]));
    const paid = Object.entries(before.items).every(([k, v]) => v - after.items[k] === (cost[k] ?? 0));
    const fine = !empty.call && !half.call && full.call && full.buy === 'Jetzt kaufen' && JSON.stringify(empty.fill) !== JSON.stringify(half.fill) && JSON.stringify(half.fill) !== JSON.stringify(full.fill);
    say1('Kaufen', fine && done && paid && goal && seen, `Balken ${empty.bars.join(' ')} → ${half.bars.join(' ')} → ${full.bars.join(' ')}, Knopf „${full.buy}“ leuchtet ${full.call} (leer ${empty.call}, halb ${half.call}), Karte „${goal}“, geschafft ${Boolean(done)}, Preis genau abgezogen ${paid}, Meldung ${JSON.stringify(seen)}`);
    say1('Geschafft', seen && seen[1] === want.title && !seen.some((t) => /^\+|Belohnung/.test(t)) && paid, `Meldung ${JSON.stringify(seen)}`);
    if (['surface', 'station'].includes(p.key)) { await until(() => ev(`document.querySelector('#ending').open`), 60000); await ev(`document.querySelector('#ending .close')?.click()`); await until(() => ev(`!document.body.classList.contains('ending')`), 20000); }
    await calm();
    continue;
  }

  if (p.practice || want.Startprogramm) {
    if (/Übung öffnen/.test(await text('#mission-file'))) await tap('#mission-file');
    await until(() => ev(`/Übung/.test(document.querySelector('#files [aria-selected=true]')?.textContent)`), 8000);
  }
  if (want.Startprogramm) {
    const farm = await api('farm', { starter: i }), code = await ev(`[...document.querySelectorAll('.cm-line')].map((l) => l.textContent.replace(/\\s*←.*$/, '')).join('\\n')`);
    say1('Startprogramm', code.trim() === farm.starter.trim() && farm.scripts['main.py'].trim() === '# leer' | Object.keys(farm.scripts).length === 1 && !farm.scripts['main.py'].includes(farm.starter.trim().split('\n')[0]), `im Editor: ${JSON.stringify(code.slice(0, 90))}, eigenes Skript: ${JSON.stringify(farm.scripts['main.py'].slice(0, 40))}`);
  }
  if (want['Neue Datei']) {
    await tap('#new-script');
    await until(() => ev(`document.querySelector('#dialog').open`), 4000);
    await command('Input.insertText', { text: 'tools' });
    await click('#dialog .primary');
    const tab = await until(() => ev(`[...document.querySelectorAll('#files [role=tab]')].some((t) => t.textContent === 'tools.py' && t.ariaSelected === 'true')`), 5000);
    for (const [, code] of p.files) await type(code);
    await sleep(900);
    await tap('#mission-file');
    await until(() => ev(`/Übung/.test(document.querySelector('#files [aria-selected=true]')?.textContent)`), 5000);
    want.newfile = tab;
  } else for (const [file, code] of p.files ?? []) await api('save_script', { name: file, content: code });

  // Diese beiden bauen auf der Mission davor auf: Die Boje und die zwei Muscheln stehen im echten Spiel schon da
  const base = { unpack: 'build(Thing.BEACON)\nwait(7)', swap_if: 'build(Thing.MUSSEL)\nmove(East)\nbuild(Thing.MUSSEL)\nwait(20)', read_file: 'with open("log.txt", "w") as file:\n    file.write("Tag 1\\nTag 2\\n")' }[p.key];
  if (base) { await type(base); await sleep(600); await calm(); await ev(`document.querySelector('.cm-content').focus()`); await key('F5', 116); await sleep(500); await until(() => ev(`document.querySelector('#stop').disabled`), 60000); }

  // --- Lösen und Meldung
  const starts = await play(p, i, async () => (await api('peek')).mission > i);
  const seen = starts && (await until(() => ev(`window.toasts.find((t) => t[0] === 'Mission geschafft')`), 10000));
  const farm = await api('farm'), paid = farm.paid.filter(([k]) => k === p.key).at(-1)?.[1] ?? {};
  if (!starts) await shot(`${n}_offen`);
  say1('Lösen', starts && (starts === 1 || p.key === 'unpack'), starts ? `mit F5 gestartet, nach ${starts} Start(s) erkannt` : `nicht erkannt: ${await text('#mission-almost')} ${(await text('.console:not([hidden])')).slice(-300)}`);
  if (want['Neue Datei']) say1('Neue Datei', want.newfile && starts, `Reiter tools.py da ${Boolean(want.newfile)}, Import läuft ${Boolean(starts)}`);
  const hoped = (want.Geschafft?.[1] ?? '').replace(/^Belohnung: /, '').split('. Sterne')[0], stars = /Sterne/.test(want.Geschafft?.[1] ?? '');
  const reward = seen?.find((t) => /\+\d/.test(t)) ?? '';
  const sum = (hoped.match(/[\d.]+(?= )/g) ?? []).map((v) => Number(v.replace('.', ''))).join(), got = Object.values(paid).join();
  say1('Geschafft', seen && seen[1] === want.title && reward.endsWith(hoped.split(', ').map((t) => `+${t}`).join(', ')) && (!stars || /★ Selbst gelöst   ★ Kurz gefasst/.test(reward)) && sum.split(',').sort().join() === got.split(',').sort().join(), `Meldung ${JSON.stringify(seen)}, ins Lager ${JSON.stringify(paid)}, erwartet ${hoped}`);
  await api('stop', {}); await api('stop', { name: `practice_${p.key}.py` });
  await sleep(500);
  await calm();
  if (n % 20 === 1) await shot(`${n}_danach`);

  // --- Neue Rätsel und Projekte
  if (want['Neues Rätsel']) {
    await sleep(600); await calm();
    const button = await text('#mission-riddle');
    if (button) await tap('#mission-riddle');
    const head = await until(() => ev(`document.querySelector('#riddles').open && document.querySelector('#riddles').innerText`), 4000);
    await calm();
    await tap('#open-menu'); await sleep(300);
    const menu = await text('#open-riddles');
    await calm();
    const open = Number(menu.match(/\/ (\d+)/)?.[1]);
    for (const [k, number] of want['Neues Rätsel']) note(k, `${at} › Neues Rätsel Nr. ${number}`, button === 'Rätsel' && open === Math.max(...want['Neues Rätsel'].map((r) => r[1])) && head, `Knopf „${button}“, Menü „${menu.replace(/\s+/g, ' ')}“, Fenster ${JSON.stringify(String(head).slice(0, 80))}`);
  }
  if (want['Neues Projekt']) {
    const button = await text('#mission-project');
    if (button) await tap('#mission-project');
    const box = await until(() => ev(`document.querySelector('#projects').open && document.querySelector('#projects').innerText`), 4000);
    await calm();
    await tap('#open-menu'); await sleep(300);
    const menu = await text('#open-projects');
    await calm();
    say1('Neues Projekt', button === 'Projekt' && box?.includes(want['Neues Projekt'][1]) && /Projekte/.test(menu), `Knopf „${button}“, Menü „${menu.replace(/\s+/g, ' ')}“, im Fenster „${want['Neues Projekt'][1]}“: ${Boolean(box?.includes(want['Neues Projekt'][1]))}`);
  }

  // --- Noch einmal
  if (want['Noch einmal']) {
    const before = await api('farm');
    // Die Erklärung zur nächsten Mission geht von selbst auf, manchmal genau vor dem Klick
    for (let k = 0; k < 6 && !(await ev(`document.querySelector('#missions').open`)); k++) {
      await calm();
      await click('#mission-all', () => ev(`document.querySelector('#concept').open`));
      await sleep(300);
      if (await ev(`document.querySelector('#concept').open`)) await calm();
    }
    await ev(`(() => { const row = [...document.querySelectorAll('.missions-list li')].find((r) => r.index === ${i}); row.closest('details').open = true; const b = [...row.querySelectorAll('button')].find((b) => b.textContent === 'Noch einmal'); if (b) b.dataset.now = 1; })()`);
    await click('[data-now]');
    const begun = await until(async () => /Übung/.test(await text('#mission .mission-count')) && ev(`/Übung/.test(document.querySelector('#files [aria-selected=true]')?.textContent)`), 8000);
    const heading = await text('#mission h2');
    await ev('window.toasts.length = 0');
    const again = begun && (await play(p, i, async () => (await text('#mission-note')) === 'Geschafft!'));
    const cheer = again && (await until(() => ev(`window.toasts.find((t) => t[0] === 'Übung geschafft')`), 8000));
    if (!again) await shot(`${n}_nochmal`);
    if (again) await tap('#mission-end'); else { await api('end_practice'); }
    const back = await until(async () => (await text('#mission-note')) === '' && !/Übung/.test(await text('#mission .badge')), 8000);
    const after = await api('farm'), same = ['items', 'levels', 'mission', 'cells', 'drone', 'scripts', 'time'].filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
    say1('Noch einmal', begun && heading === want.title && again && cheer?.[1] === want.title && !cheer.some((t) => /\+\d/.test(t)) && !same.length && back, `Übung begonnen ${Boolean(begun)} „${heading}“, geschafft ${Boolean(again)}, Meldung ${JSON.stringify(cheer)}, auf der Farm verändert: ${same.join() || 'nichts'}, zurück ${Boolean(back)}${again ? '' : ` ${await text('#mission-almost')} ${(await text('.console:not([hidden])')).slice(-200)}`}`);
  }
  say(`   ${((Date.now() - began) / 1000).toFixed(0)} s`);
}
await close();
