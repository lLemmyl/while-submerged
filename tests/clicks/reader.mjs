// Klicktest: Alles hat einen Namen für Vorlese-Programme, man kommt ohne Maus durch das Spiel, und fehlt beim Start eine Datei, versucht es das Spiel noch einmal.
// node tests/clicks/reader.mjs de|en [GRÖSSE]
import fs from 'node:fs';
import path from 'node:path';
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, api, click, type, command, shot, reloaded, close } = await open({ name: `reader_${lang}_${size}`, lang, mission: 'every_row', speed: '1', size, minutes: 4,
  prepare: (d) => { const f = path.join(d, 'save.json'), s = JSON.parse(fs.readFileSync(f, 'utf8')); s.developer = true; fs.writeFileSync(f, JSON.stringify(s)); } });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const shut = () => ev(`for (const d of document.querySelectorAll('dialog[open]')) d.close(); for (const s of ['#handbook', '#coach', '#upgrades']) if (!document.querySelector(s).hidden) document.querySelector(s + ' .close').click(); document.querySelector('#menu').hidden = true; document.querySelector('#tour:not([hidden]) .primary')?.click()`);

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 30000);   // ohne Grafikkarte steht die Seite beim ersten Bild lange
await shut();
await ev(`document.head.append(Object.assign(document.createElement('style'), { textContent: '#dev { display: none !important }' }))`);
await api('dev', { action: 'levels', value: 99, key: null });
await until(async () => { await shut(); await type('for y in range(3):\n    print(y)\n'); await sleep(700); return ev(`document.querySelector('.cm-content').textContent.includes('range')`); }, 15000);

// --- Ohne Maus: hinein in den Code, wieder heraus, und die Trenner lassen sich verschieben
for (let quiet = 0; quiet < 10; quiet++) { await sleep(250); if (await ev(`Boolean(document.querySelector('dialog[open]'))`)) { quiet = -1; await shut(); } }
const at = () => ev(`document.activeElement.id || document.activeElement.className`);
const press = async (key, code, modifiers = 0) => { for (const kind of ['keyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type: kind, key, code: key, windowsVirtualKeyCode: code, modifiers }); await sleep(80); };
// Auf langsamen Rechnern dauert ein Bild fast eine Sekunde: warten, bis die Taste wirkt, und nicht eine feste Zeit
const code = () => until(async () => { await ev(`document.querySelector('.cm-content').focus()`); return /cm-content/.test(await at()); }, 5000);
for (let i = 0; i < 3; i++) { await code(); await press('Tab', 9); if (/cm-content/.test(await at())) break; await sleep(600); }
T('Tab rückt im Code ein', /cm-content/.test(await at()), await ev(`[document.activeElement.outerHTML.slice(0, 160), document.querySelector('dialog[open]')?.id, document.querySelector('.cm-content').textContent]`));
await press('Escape', 27); await press('Tab', 9);
T('Esc, dann Tab verlässt den Code', await until(async () => (await at()) === 'split', 3000), await at());
T('Trenner zeigt, dass er gewählt ist', await ev(`getComputedStyle(document.querySelector('#split'), '::after').outlineStyle === 'solid'`));
// Die Ausgabe selbst messen: Im kleinsten Fenster gibt die Missionskarte Platz ab, der Code bleibt gleich hoch oder wächst sogar
const tall = () => ev(`[...document.querySelectorAll('.console')].find((n) => n.offsetHeight).offsetHeight`), usual = await tall();
await press('ArrowUp', 38); await sleep(300);
T('Nach oben wird die Ausgabe nie kleiner', (await tall()) >= usual, [usual, await tall()]);
await press('ArrowDown', 40); await press('ArrowDown', 40); await sleep(300);   // im kleinsten Fenster ist der Code schon so niedrig, wie er sein darf
const low = await tall();
await press('ArrowUp', 38); await press('ArrowUp', 38);
T('Trenner geht mit den Pfeiltasten', await until(async () => (await tall()) > low, 4000), [usual, low, await tall()]);
await ev(`document.querySelector('#grip').focus()`);
const wide = () => ev(`document.querySelector('#panel').offsetWidth`), before = await wide();
await press('ArrowLeft', 37);
T('Breite geht mit den Pfeiltasten', await until(async () => (await wide()) > before, 4000), [before, await wide()]);
await shot('trenner');
// Esc gilt zwei Sekunden lang. Steht die Seite ohne Grafikkarte so lange, muss man es wie ein Mensch noch einmal drücken
const back = async () => { await code(); await press('Escape', 27); await press('Tab', 9, 8); return until(async () => !/cm-content/.test(await at()), 1500); };
T('Und zurück mit Umschalt+Tab', (await back()) || (await back()) || (await back()), await at());

// --- Der Baum, aus dem Vorlese-Programme lesen: Jeder Knopf, jedes Feld und jedes Fenster hat einen Namen
await command('Accessibility.enable');
const SPOKEN = /^(button|textbox|searchbox|spinbutton|checkbox|switch|radio|combobox|slider|tab|link|dialog|alertdialog|menuitem|separator|splitter|image|region)$/i;
const tree = async () => (await command('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored);
const nameless = new Set();
async function names(where) {
  for (const n of await tree()) if (SPOKEN.test(n.role?.value ?? '') && !/\p{L}{2}|\d/u.test(n.name?.value ?? '')) {
    const { object } = await command('DOM.resolveNode', { backendNodeId: n.backendDOMNodeId });
    nameless.add(`${where}: ${n.role.value} „${n.name?.value ?? ''}“ ${(await command('Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: 'function () { return (this.outerHTML ?? this.textContent).slice(0, 90); }' })).result.value}`);
  }
}
const spoken = (await tree()).filter((n) => n.role?.value === 'StaticText').map((n) => n.name.value);
T('Zähler werden als ganze Zahl vorgelesen', spoken.some((text) => /^300 (Knollen|Nodules)/.test(text)), spoken.slice(0, 30));
await names('Spiel');
for (const at of ['#open-menu', '#open-upgrades', '#mission-all', '#open-topics', '#open-riddles', '#open-projects', '#open-free', '#open-look', '#open-progress', '#open-takeaway', '#open-keys', '#open-feedback', '#open-head', '#open-handbook', '#open-coach', '#mission-news', '#new-script', '#open-versions', '#new-game', '#start-load']) {
  if (!(await ev(`(b => { if (!b) return false; b.hidden = false; b.click(); return true; })(document.querySelector('${at}'))`))) { nameless.add(`${at} fehlt`); continue; }
  await sleep(400);
  await names(at);
  await shut();
}
T('Alles hat einen Namen', !nameless.size, [...nameless]);

// --- Eine Datei lädt nicht: erst von selbst noch einmal, dann eine Meldung mit Knopf
const broken = () => ev(`document.querySelector('#lost.broken button')?.textContent ?? ''`).catch(() => '');
await command('Network.enable');
await command('Network.setCacheDisabled', { cacheDisabled: true });
await command('Network.setBlockedURLs', { urls: ['*/js/scene.js'] });
await ev(`location.reload()`);
T('Meldung, wenn es nicht hilft', await until(async () => /\w/.test(await broken()), 20000), await broken());
await shot('ladefehler');
await command('Network.setBlockedURLs', { urls: [] });
await reloaded(() => ev(`document.querySelector('#lost.broken button').click()`));
T('Der Knopf startet das Spiel', await until(() => ev(`!document.querySelector('#play').disabled`), 20000));
await command('Network.setBlockedURLs', { urls: ['*/js/tour.js'] });
await ev(`location.reload()`);
await sleep(900);
await command('Network.setBlockedURLs', { urls: [] });
T('Geht von selbst weiter', await until(() => ev(`document.querySelector('#play')?.disabled === false && !document.querySelector('#lost')`).catch(() => false), 25000));
await close();
