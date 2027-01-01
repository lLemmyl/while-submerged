// Klicktest: Haltepunkte, Skripte ordnen, Spielstand als Datei mitnehmen.
// node tests/clicks/desk.mjs de|en [GRÖSSE]
import fs from 'node:fs';
import path from 'node:path';
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { data, say, bad, command, ev, api, click, type, shot, reloaded, close } = await open({ name: `desk_${lang}_${size}`, lang, mission: 'limit', speed: '4', size, minutes: 6 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const clear = () => until(() => ev(`(() => { const d = document.querySelector('dialog[open]'); d?.close(); return !d; })()`), 5000);
const opened = selector => until(() => ev(`document.querySelector(${JSON.stringify(selector)}).open`), 5000);
const key = async (name, code, modifiers = 0) => { for (const t of ['keyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type: t, key: name, code: name, windowsVirtualKeyCode: code, modifiers }); };
// Klick auf eine Zeilennummer
const number = async n => {
  const spot = await ev(`(() => { const g = [...document.querySelectorAll('.cm-lineNumbers .cm-gutterElement')].find((e) => e.checkVisibility() && e.style.visibility !== 'hidden' && e.textContent === '${n}');
    const box = document.querySelector('.cm-scroller'), seen = box.getBoundingClientRect(), at = g.getBoundingClientRect(); if (at.top < seen.top || at.bottom > seen.bottom) box.scrollTop += at.top - seen.top - 30;   // im kleinen Fenster erst hinrollen
    const r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await sleep(150);
  for (const t of ['mousePressed', 'mouseReleased']) await command('Input.dispatchMouseEvent', { type: t, x: spot[0], y: spot[1], button: 'left', buttons: 1, clickCount: 1 });
  await sleep(250);
};
const dots = () => ev(`[...document.querySelectorAll('.cm-line')].map((e, i) => e.classList.contains('stop') ? i + 1 : 0).filter(Boolean).join()`);
const marked = () => ev(`[...document.querySelectorAll('.cm-line.stop')].map((e) => e.textContent.trim()).join('|')`);
const paused = () => until(() => ev(`document.querySelector('#status').className === 'pause' && !document.querySelector('#variables').hidden`), 45000);

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 6000);
await clear();

// --- Haltepunkte
await type('a = 0\n# Notiz\nfor i in range(3):\n    a += i\nprint(a)');
await number(4);
T('Haltepunkt gesetzt', (await dots()) === '4' && (await marked()) === 'a += i', [await dots(), await marked()]);
T('Beim ersten Mal erklärt', /Haltepunkt|Breakpoint/.test(await text('#console')), await text('#console'));
await number(2);
T('In einer Notiz gilt die nächste Zeile', (await dots()) === '3,4', await dots());
await number(3);
T('Noch ein Klick entfernt ihn', (await dots()) === '4', await dots());
await click('#run');
T('Hält an', (await paused()) && (await until(async () => /i = 0/.test(await text('#variables')), 45000)) && (await ev(`document.querySelector('.cm-line.running.stop')?.textContent.trim()`)) === 'a += i', await text('#variables'));
await shot('haltepunkt');
await click('#run');
T('Weiter bis zum nächsten Mal', await until(async () => /i = 1/.test(await text('#variables')), 45000), await text('#variables'));
await number(4);
await click('#run');
T('Entfernt wirkt sofort', await until(async () => /3/.test(await text('#console')) && ev(`document.querySelector('#stop').disabled`), 45000), await text('#console'));
await number(5);
await ev(`document.querySelector('.cm-content').focus()`);
await key('Home', 36, 2);
await command('Input.insertText', { text: 'b = 7\n' });
T('Wandert mit', await until(async () => (await dots()) === '6' && (await marked()) === 'print(a)', 4000), [await dots(), await marked()]);
await key('F9', 120);
await key('Home', 36, 2);
await key('F9', 120);
await sleep(900);
T('Taste F9', (await dots()) === '1,2,6', await dots());
await reloaded(() => command('Page.reload'));
await click('#play');
await sleep(1200);
await clear();
T('Bleiben nach einem Neustart', (await dots()) === '1,2,6', await dots());
await type('print(1)');
T('Neuer Code, keine alten Punkte', await until(async () => (await dots()) === '', 4000), await dots());

// --- Skripte ordnen
for (const name of ['anna', 'berta', 'carla']) {
  await sleep(400);
  await click('#new-script');
  await opened('#dialog');
  await command('Input.insertText', { text: name });
  await click('#dialog .primary');
  await until(async () => (await text('#files')).includes(`${name}.py`), 5000);
}
const bar = () => ev(`[...document.querySelectorAll('#files [role=tab]')].map((b) => b.textContent.replace('.py', '')).join()`);
T('Neue stehen hinten', (await bar()) === 'main,anna,berta,carla', await bar());
await click('#open-files');
await opened('#scripts');
await click('#scripts [data-name="carla.py"] .up');
await click('#scripts [data-name="carla.py"] .up');
T('Knöpfe daneben bleiben sichtbar', await ev(`['#new-script', '#open-files', '#open-versions'].every((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.width > 30 && r.right <= document.querySelector('.views').getBoundingClientRect().left + 1; })`));
T('Nach vorn', (await bar()) === 'main,carla,anna,berta', await bar());
await click('#scripts [data-name="anna.py"] .put');
T('Weggeräumt', (await bar()) === 'main,carla,berta' && /anna\.py\s+(Zurückholen|Bring back)/.test(await text('#scripts ul')), [await bar(), await text('#scripts ul')]);
T('Nichts zu breit', !(await ev(`(() => { const n = document.querySelector('#scripts ul'); return n.scrollWidth > n.clientWidth + 1; })()`)));
await shot('ordnen');
await click('#scripts [data-name="main.py"] .name');
await type('import anna\nprint("da")');
await click('#run');
T('Weggeräumtes lässt sich importieren', await until(async () => /^da/m.test(await text('#console')), 15000), await text('#console'));
await reloaded(() => command('Page.reload'));
await click('#play');
await sleep(1200);
await clear();
T('Ordnung bleibt', (await bar()) === 'main,carla,berta', await bar());
await click('#open-files');
await click('#scripts [data-name="anna.py"] .put');
await click('#scripts .close');
T('Zurückgeholt', /anna/.test(await bar()), await bar());

// --- Spielstand als Datei
await command('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: data });
await click('#open-menu');
await click('#move-game');
await opened('#runs');
await click('#runs li button:nth-of-type(2)');
const file = await until(() => fs.readdirSync(data).find(n => n.endsWith('.submerged')), 40000);
T('Datei gespeichert', file === 'While Submerged - Test.submerged' && fs.statSync(path.join(data, file)).size > 500, file);
await shot('mitnehmen');
const choose = async name => {
  const { root } = await command('DOM.getDocument'), { nodeId } = await command('DOM.querySelector', { nodeId: root.nodeId, selector: '#runs [type=file]' });
  await command('DOM.setFileInputFiles', { nodeId, files: [path.join(data, name)] });
  await opened('#dialog');
};
await choose(file);
T('Warnt vor fremden Skripten', /vertraust|trust/.test(await text('#dialog p')), await text('#dialog p'));
await shot('warnung');
await click('#dialog [data-cancel]');
await sleep(400);
T('Abbrechen lädt nichts', (await ev(`document.querySelectorAll('#runs li').length`)) === 1);
await choose(file);
await click('#dialog .primary');
T('Neues Spiel in der Liste', await until(async () => (await ev(`document.querySelectorAll('#runs li').length`)) === 2 && /Test \(2\)/.test(await text('#runs')), 25000), await text('#runs'));
fs.writeFileSync(path.join(data, 'kaputt.submerged'), 'Unsinn');
await choose('kaputt.submerged');
await click('#dialog .primary');
T('Kaputte Datei wird abgelehnt', await until(async () => /kein Spielstand|not a saved game/.test(await text('#runs p')), 8000), await text('#runs p'));
const other = await ev(`[...document.querySelectorAll('#runs li')].findIndex((r) => r.textContent.includes('Test (2)')) + 1`);
await reloaded(() => click(`#runs li:nth-child(${other}) button:nth-of-type(1)`));
await sleep(1200);
await clear();
T('Geladen, mit allen Skripten', /carla/.test(await bar()) && (await api('peek')).key === 'limit', [await bar(), (await api('peek')).key]);
await close();
