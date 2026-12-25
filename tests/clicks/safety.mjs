// Klicktest: frühere Fassungen zurückholen, Hinweis bei fremdem Code, Upgrade-Fenster vergrößern und verkleinern, Gesamtfortschritt.
// node tests/clicks/safety.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, command, ev, click, type, shot, reloaded, close } = await open({ name: `safety_${lang}_${size}`, lang, mission: 'limit', speed: '4', size, minutes: 6 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const vis = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.checkVisibility() ?? false`);
const L = (de, en) => (lang === 'de' ? de : en);
const clear = () => until(() => ev(`(() => { const d = document.querySelector('dialog[open]'); d?.close(); return !d; })()`), 5000);

await click('#play');
await sleep(1800);
await clear();
T('Gesamtfortschritt auf dem Knopf', /4\d \/ \d{3}/.test(await text('#mission-all')), await text('#mission-all'));

// --- Klick, während die Erklärung aufgehen will: Er darf nicht verloren gehen
// Je nach Tempo des Rechners war sie schon da. Deshalb erst alles auf Anfang: Sie steht noch aus, ist zu, und gerade wurde getippt
const mouse = (kind, [x, y]) => command('Input.dispatchMouseEvent', { type: kind, x, y, button: 'left', buttons: 1, clickCount: 1 });
let spot = null;
for (let i = 0; i < 10 && !spot; i++) {
  await clear();
  await type('print("klick")' + ' '.repeat(i));
  spot = await ev(`(() => { localStorage.removeItem('explained'); if (document.querySelector('#concept').open) return null;
    document.querySelector('#mission-news').classList.add('new');   // ging die Erklärung vorher schon einmal auf, leuchtet er nicht mehr
    const r = document.querySelector('#run').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
}
T('Erklärung steht noch aus', spot);
await mouse('mousePressed', spot);
await sleep(4000);   // nach anderthalb Sekunden Ruhe dürfte sie aufgehen, wenn die Maustaste nicht gedrückt wäre
T('Kein Fenster mitten im Klick', !(await ev(`document.querySelector('#concept').open`)));
await mouse('mouseReleased', spot);
T('Der Klick kommt an', await until(async () => /klick/.test(await text('#console')), 15000), await text('#console'));
T('Wer schon schreibt, wird nicht unterbrochen: Der Knopf leuchtet', await until(() => ev(`document.querySelector('#mission-news').classList.contains('new') && !document.querySelector('#concept').open`), 15000));
await until(() => ev(`document.querySelector('#stop').disabled`), 15000);
await clear();

// --- Frühere Fassungen
const run = async (code, result) => {
  await type(code);
  await clear();
  await click('#run');
  // Erst weiter, wenn es wirklich fertig ist: Python liest die Datei beim Start, auf langsamen Rechnern erst nach einer Sekunde
  await until(async () => result.test(await text('#console')) && ev(`document.querySelector('#stop').disabled`), 20000);
  await sleep(700);
  await clear();
};
await run('print("eins")\nprint("zwei")', /zwei/);
// Merkt sich in jedem Bild, wo „Erklär mir den Fehler“ steht: Verrutscht der Knopf, klickt man daneben
await ev(`(() => { window.spots = new Set(); (function look() { const b = document.querySelector('#console button:not(.back)'); if (b && /Erklär|Explain/.test(b.textContent)) spots.add(Math.round(b.getBoundingClientRect().y)); requestAnimationFrame(look); })(); })()`);
await run('print("eins")\nprint(zwei)', /NameError/);
T('Nach einem Fehler wird die alte Fassung angeboten', await until(() => ev(`document.querySelector('#console button.back')?.checkVisibility({ visibilityProperty: true })`), 8000), await text('#console'));
T('Der Knopf daneben ist dabei nicht verrutscht', (await ev('spots.size')) === 1, await ev('[...spots]'));
// Ebenso, wenn die Ausgabe vorher lange leer und deshalb klein war, und wenn darunter gerade noch das Feld für input() stand
for (const [name, code, field] of [['nach langer Stille', 'import time\ntime.sleep(4)\nprint(zwei)'], ['nach input()', 'n = int(input("?"))', true]]) {
  await type(code);
  await clear();
  await ev(`document.querySelector('#console').replaceChildren()`);
  await ev('spots.clear()');
  await click('#run');
  if (field) {
    await until(() => vis('#ask'), 15000);
    await ev(`document.querySelector('#ask-field').value = 'abc'`);
    await click('#ask button');
  }
  await until(() => ev('spots.size > 0'), 20000);
  await sleep(1200);
  T(`Der Knopf verrutscht nicht: ${name}`, (await ev('spots.size')) === 1, await ev('[...spots]'));
  await clear();
}
await run('print("eins")\nprint(zwei)', /NameError/);
await until(() => ev(`document.querySelector('#console button.back')?.checkVisibility({ visibilityProperty: true })`), 8000);
await click('#console button.back');
await until(() => ev(`document.querySelector('#versions').open`), 5000);
T('Fassung mit Vorschau', /print\("zwei"\)/.test(await text('.versions-code')) && (await ev(`document.querySelectorAll('.versions-code .new').length`)) === 1, await text('.versions-code'));
await shot('fassungen');
await click('#versions .primary');
T('Zurückgeholt', await until(async () => /print\("zwei"\)/.test(await text('.cm-content')), 5000), await text('.cm-content'));
await click('#open-versions');
await until(() => ev(`document.querySelector('#versions').open`), 5000);
T('Der kaputte Stand ist beiseitegelegt', /print\(zwei\)/.test(await text('.versions-code')) && /beiseite|aside/.test(await text('#versions ul')), await text('#versions'));
await click('#versions .close');

// --- Fremder Code
const paste = async code => {
  await ev(`(() => { const data = new DataTransfer(); data.setData('text/plain', ${JSON.stringify(code)});
    document.querySelector('.cm-content').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); })()`);
  await sleep(500);
  return vis('#dialog');
};
T('Eine Zeile: kein Hinweis', !(await paste('collect()')));
T('Eigenes kopiert: kein Hinweis', await ev(`(() => { const data = new DataTransfer(); data.setData('text/plain', 'a = 1\\nb = 2\\nc = 3\\nd = 4\\ne = 5\\nf = 6\\ng = 7');
  document.body.dispatchEvent(new ClipboardEvent('copy', { clipboardData: data, bubbles: true })); return true; })()`) && !(await paste('a = 1\nb = 2\nc = 3\nd = 4\ne = 5\nf = 6\ng = 7')));
T('Gefährliches schon ab einer Zeile', (await paste('import shutil')) && /shutil/.test(await text('#dialog p')), await text('#dialog p'));
await shot('fremd');
await click('#dialog .primary');
T('Langer fremder Code', await paste(Array.from({ length: 9 }, (_, i) => `zahl_${i} = ${i}`).join('\n')));
await click('#dialog .check input');
await click('#dialog .primary');
await until(() => ev(`localStorage.getItem('foreign') === 'known'`), 5000);
T('Nicht mehr zeigen', !(await paste('import subprocess')), [await text('#dialog'), await ev(`localStorage.getItem('foreign')`)]);

// --- Upgrades
const cards = () => ev(`(() => { const v = document.querySelector('.tree-scroll').getBoundingClientRect(); return [...document.querySelectorAll('.node')].filter((n) => n.checkVisibility()).map((n) => { const r = n.getBoundingClientRect();
  return { goal: n.classList.contains('goal'), in: r.left >= v.left - 1 && r.right <= v.right + 1 && r.top >= v.top - 1 && r.bottom <= v.bottom + 1, y: r.top >= v.top - 1 && r.bottom <= v.bottom + 1, w: r.width }; }); })()`);
await click('#open-upgrades');
await sleep(500);
let list = await cards();
T('Kapitel 2 noch versteckt', list.length === 15, list.length);
if (size === '1400x850') T('Keine Reihe abgeschnitten', list.every(c => c.y), list);
const letters = await ev(`(n => n.getBoundingClientRect().height / n.offsetHeight * parseFloat(getComputedStyle(n).fontSize))(document.querySelector('.node p'))`);
T('Karten bleiben lesbar', letters >= 11.8, letters);   // offsetHeight ist gerundet. Passt nicht alles hinein, scrollt man lieber
T('Nichts ragt aus dem Fenster', await ev(`document.querySelector('.tree-scroll').getBoundingClientRect().bottom <= document.querySelector('#upgrades').getBoundingClientRect().bottom`));
await shot('upgrades');
await click('#zoom button:nth-child(2)');
await sleep(300);
list = await cards();
T('Alles zeigen', list.every(c => c.in), list);
await shot('upgrades_alles');
const small = list[0].w;
await click('#zoom button:last-child');
await click('#zoom button:last-child');
await sleep(200);
T('Größer', (await cards())[0].w > small * 1.2, [small, (await cards())[0].w]);
const [x, y] = await ev(`(() => { const r = document.querySelector('.tree-scroll').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
const wide = (await cards())[0].w;
await command('Input.synthesizePinchGesture', { x, y, scaleFactor: 0.8, gestureSourceType: 'touch' });
await sleep(400);
T('Mit zwei Fingern kleiner', (await cards())[0].w < wide * 0.95, [wide, (await cards())[0].w]);
await click('#upgrades .close');
await click('#mission-all');
await sleep(500);
T('Gesamtbalken in „Alle Missionen“', /4\d (von|of) \d{3}/.test(await text('#missions-total')), await text('#missions-total'));
await shot('missionen');
await click('#missions .close');
T('Fassungen auch nach dem Neustart da', await reloaded(() => ev('location.reload()')) && (await ev(`fetch('/api/versions', {method: 'POST', body: '{"name":"main.py"}', headers: {'X-Token': sessionStorage.getItem('token'), 'Content-Type': 'application/json'}}).then(r => r.json()).then(r => r.versions.length)`)) >= 2);
close();
