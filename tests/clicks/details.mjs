// Kleinigkeiten, die beim Spielen stören, wenn sie falsch sind.
// node tests/clicks/details.mjs SPRACHE TEIL [GRÖSSE]
// TEIL 1: Mauszeiger, neues Spiel, Hilfe je Spielstand, neues Skript. TEIL 2: Vorschläge beim Tippen, Ende der Ausgabe.
// TEIL 3: der Weg zur Übung und zurück, die Leiste der Rohstoffe
import fs from 'node:fs';
import { open, sleep, until } from './browser.mjs';
const [, , lang = 'de', part = '1', size = '1400x850'] = process.argv;
const { data, say, bad, command, ev, api, click, type, shot, reloaded, close } = await open({
  name: `details_${lang}_${part}_${size}`, lang, speed: part === '3' ? '4' : '1', size, minutes: 5, mission: { 1: 'drive', 2: 'loop', 3: 'repair_1' }[part],
});
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const L = (de, en) => (lang === 'en' ? en : de);
const text = selector => ev(`(n => n && n.getClientRects().length ? n.innerText : '')(document.querySelector(${JSON.stringify(selector)}))`);
const shown = selector => ev(`Boolean(document.querySelector(${JSON.stringify(selector)})?.getClientRects().length)`);
const key = async (name, code, extra = {}) => { for (const type of ['keyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: code, ...(name === 'Enter' && type === 'keyDown' ? { text: '\r' } : {}), ...extra }); };
const write = text => command('Input.insertText', { text });
const calm = () => ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.querySelector('#menu').hidden = true; })()`);
/** Wartet, bis die Erklärung der Mission da war, und schließt sie: Ginge sie erst später auf, läge sie über allem */
const ready = async () => { await until(() => shown('#concept'), 6000); await sleep(300); await calm(); await sleep(300); };
const inside = selector => ev(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; })()`);

if (part === '1') {
  const hand = () => ev(`getComputedStyle(document.querySelector('#world')).cursor`);
  T('Im Hauptmenü keine Hand', (await hand()) === 'default', await hand());
  await click('#play');
  await ready();
  T('Im Spiel eine Hand', (await hand()) === 'grab', await hand());
  await click('#open-menu');
  await click('#photo');
  await until(() => ev(`document.body.classList.contains('photo')`), 3000);
  T('Im Fotomodus eine Hand', (await hand()) === 'grab', await hand());
  await key('Escape', 27);
  await until(() => ev(`!document.body.classList.contains('photo')`), 3000);

  // --- „Ich kann schon programmieren“ gilt nur für diesen Spielstand
  await click('#open-menu');
  T('Der Schalter sagt, wofür er gilt', L(/nur für dieses Spiel/, /this game only/).test(await ev(`document.querySelector('#experienced').closest('label').innerText`)));
  await click('#experienced');
  await until(() => shown('#dialog'), 5000);
  await click('#dialog [value=ok]');
  await until(async () => !(await shown('#dialog')), 3000);
  await ev(`document.querySelector('#menu').scrollTop = 1e6`);
  await sleep(300);
  await shot('einstellungen');
  T('Im Spielstand gemerkt', await until(() => JSON.parse(fs.readFileSync(data + '/save.json')).experienced === true, 5000));
  await click('#to-start');

  // --- Neues Spiel: grauer Vorschlag, ein vergebener Name bleibt im Fenster stehen
  await click('#start-new');
  await until(() => shown('#dialog'), 5000);
  T('Der Name steht grau im Feld', L(/^Spiel \d+$/, /^Game \d+$/).test(await ev(`document.querySelector('#dialog input').placeholder`)), await ev(`document.querySelector('#dialog input').placeholder`));
  await shot('neues_spiel');
  await write('test');
  await key('Enter', 13);
  T('Ein vergebener Name wird im Fenster erklärt', await until(async () => L(/So heißt schon/, /already has this name/).test(await text('#dialog-oops')), 5000), await text('#dialog-oops'));
  T('Das Fenster bleibt offen', await shown('#dialog'));
  T('… und passt ins Bild', await inside('#dialog'));
  await shot('name_vergeben');
  await write('Zweites');
  T('Beim Tippen verschwindet die Meldung', !(await shown('#dialog-oops')));
  T('Das neue Spiel beginnt', await reloaded(() => key('Enter', 13), true));
  T('Es heißt richtig', (await api('init')).run === 'Zweites', (await api('init')).run);
  T('Im neuen Spiel ist die Hilfe wieder an', !(await ev(`document.querySelector('#experienced').checked`)));
  await ev(`document.querySelector('#prologue').hidden || document.querySelector('#skip').click()`);
  await until(() => ev(`!document.body.classList.contains('ending')`), 8000);

  // --- Neues Skript
  await until(() => ev(`document.body.classList.contains('menu') || !document.querySelector('#panel').inert`), 5000);
  if (await ev(`document.body.classList.contains('menu')`)) await click('#play');
  await sleep(1200);
  // Im neuen Spiel kommt die Einführung wieder
  await until(() => ev(`!document.querySelector('#tour').hidden`), 8000);
  await ev(`document.querySelector('#tour button').click()`);
  await until(() => ev(`document.querySelector('#concept').open`), 12000);   // danach die Erklärung der ersten Mission
  await calm();
  const files = () => ev(`[...document.querySelectorAll('[role=tab]')].map((b) => b.textContent.trim())`);
  await click('#new-script');
  await until(() => shown('#dialog'), 5000);
  const first = L('werkzeug.py', 'tools.py'), second = L('werkzeug_2.py', 'tools_2.py');
  T('Auch hier ein grauer Name', (await ev(`document.querySelector('#dialog input').placeholder`)) === first);
  await write('main');
  await key('Enter', 13);
  T('Den Namen gibt es schon: bleibt offen', (await until(() => text('#dialog-oops'), 5000)) && (await shown('#dialog')), await text('#dialog-oops'));
  await shot('neues_skript');
  await key('Backspace', 8);
  await key('Enter', 13);
  T('Leer gelassen gilt der graue Name', await until(async () => String(await files()).includes(first), 5000), await files());
  await click('#new-script');
  await until(() => shown('#dialog'), 5000);
  T('Der nächste Vorschlag ist frei', (await ev(`document.querySelector('#dialog input').placeholder`)) === second, await ev(`document.querySelector('#dialog input').placeholder`));
  await key('Escape', 27);
  await sleep(300);
  T('Abbrechen legt nichts an', !String(await files()).includes(second), await files());
}

if (part === '2') {
  await click('#play');
  await ready();
  // --- Vorschläge: Gesperrtes steht immer zuletzt und ist nie vorausgewählt
  const { api: names } = await api('init');
  const words = [...names.filter(a => a.needs).map(a => a.name), ...names.flatMap(a => (a.members ?? []).filter(m => m.needs).map(m => `${a.name}.${m.name}`))].filter(Boolean);
  T('Es gibt genug Gesperrtes', words.length > 15, words);
  const list = () => ev(`[...document.querySelectorAll('.cm-tooltip-autocomplete li')].map((l) => [l.querySelector('.cm-completionLabel').textContent, l.classList.contains('locked'), l.ariaSelected === 'true', l.innerText])`);
  const content = () => ev(`[...document.querySelectorAll('.cm-content .cm-line')].map((l) => l.textContent).join('\\n')`);
  const wrong = [];
  let only = 0;
  for (const word of words) {
    const [owner, member] = word.includes('.') ? word.split('.') : ['', word];
    for (const start of new Set([member.slice(0, 2), member])) {
      await key('Escape', 27);
      await type('');
      await write(owner ? `${owner}.${start.slice(0, -1)}` : start.slice(0, -1));
      await write(start.at(-1));
      const last = async () => { const l = await list(); return l.length && l.some(([label]) => label === member) ? l : null; };
      const found = await until(last, 2500, 25);
      if (!found) { wrong.push([word, start, 'fehlt']); continue; }
      await sleep(30);
      const now = await list(), locked = now.findIndex(o => o[1]);
      if (locked >= 0 && now.slice(locked).some(o => !o[1])) wrong.push([word, start, 'nicht zuletzt']);
      if (now.some(o => o[1] && o[2])) wrong.push([word, start, 'vorausgewählt']);
      if (now.some(o => !o[1]) && !now[0][2]) wrong.push([word, start, 'das Freie ist nicht vorausgewählt']);
      if (!now.find(o => o[0] === member)[1]) wrong.push([word, start, 'nicht als gesperrt gezeigt']);
      else if (!L(/gesperrt: \S/, /locked: \S/).test(now.find(o => o[0] === member)[3])) wrong.push([word, start, 'ohne Upgrade']);
      if (locked === 0) only++;
    }
  }
  T(`Alle ${words.length} gesperrten Namen stehen zuletzt und sind nie vorausgewählt`, !wrong.length, wrong.slice(0, 12));
  T('Darunter waren Listen nur mit Gesperrtem', only > 20, only);
  await key('Escape', 27);
  await type('');
  await write('mo'); await write('v');
  await until(async () => (await list()).length, 2500, 25);
  await sleep(150);
  await shot('gesperrt');
  await key('Enter', 13);
  T('Enter macht eine neue Zeile', (await content()) === 'mov\n', await content());
  await type('');
  await write('mo'); await write('v');
  await until(async () => (await list()).length, 2500, 25);
  await sleep(150);
  await key('ArrowDown', 40);
  await key('Enter', 13);
  T('Mit den Pfeiltasten geht es trotzdem', (await content()).startsWith('move'), await content());
  await type('');
  await write('w'); await write('a');
  await until(async () => (await list()).length, 2500, 25);
  await sleep(150);
  await shot('gemischt');
  await key('Escape', 27);

  // --- Ende der Ausgabe
  const place = () => ev(`(o => [Math.round(o.scrollHeight - o.scrollTop - o.clientHeight), Math.round(o.scrollTop)])([...document.querySelectorAll('.console')].find((n) => n.getClientRects().length))`);
  await type('for i in range(60):\n    print("Zeile", i)\nwhile True:\n    print("Knolle")\n    wait(1)');
  await sleep(300);
  await click('#run');
  await until(async () => (await text('.console')).includes('59'), 8000);
  await sleep(600);
  T('Die Ausgabe folgt von selbst', (await place())[0] < 5 && !(await shown('#tail button')), await place());
  const box = await ev(`(r => [r.x + r.width / 2, r.y + r.height / 2])([...document.querySelectorAll('.console')].find((n) => n.getClientRects().length).getBoundingClientRect())`);
  await command('Input.dispatchMouseEvent', { type: 'mouseWheel', x: box[0], y: box[1], deltaX: 0, deltaY: -400 });
  await sleep(500);
  const up = (await place())[1];
  T('Neue Zeilen melden sich am Knopf', await until(async () => Number((await text('#tail b')) || 0) >= 2, 6000), await text('#tail'));
  T('Beim Lesen springt nichts weg', Math.abs((await place())[1] - up) < 3, [up, await place()]);
  T('Der Knopf ist groß genug für den Finger', await ev(`(r => r.height >= 32 && r.width >= 44)(document.querySelector('#tail button').getBoundingClientRect())`));
  await shot('zum_ende');
  await click('#tail button');
  await sleep(300);
  T('Ein Klick führt ans Ende', (await place())[0] < 5 && !(await shown('#tail button')), await place());
  await sleep(2500);
  T('Danach folgt sie wieder', (await place())[0] < 5, await place());
  await click('#stop');
}

if (part === '3') {
  await click('#play');
  await ready();
  const files = () => ev(`document.querySelector('[role=tab][aria-selected=true]')?.textContent.trim()`);
  const before = await files();
  // --- Der Weg zur Übung
  await type('while True:\n    collect()\n    wait(4)');
  await sleep(700);
  await click('#open-coach');
  const title = L(/Öffne zuerst die Übung/, /Open the exercise first/);
  T('Die Hilfe schickt zuerst zur Übung', await until(async () => title.test(await text('#coach')), 6000), await text('#coach'));
  await shot('erst_zur_uebung');
  await ev(`[...document.querySelectorAll('#coach button.primary')].find((b) => b.getClientRects().length && b.textContent === document.querySelector('#mission-file').textContent)?.setAttribute('id', 'go-there')`);
  await click('#go-there');
  T('Der Knopf öffnet sie', await until(async () => (await files()) !== before, 5000), [before, await files()]);
  T('Danach hilft sie bei der Übung', await until(async () => (await text('#coach')) && !title.test(await text('#coach')), 6000), await text('#coach'));
  await shot('in_der_uebung');
  await ev(`document.querySelector('#coach .close')?.click()`);
  await click('[role=tab][title="main.py"]');
  T('Zurück auf der Farm steht das eigene Programm', await until(async () => (await files()) === before, 5000), await files());

  // --- Rohstoffe: „pro Minute“ wird blass, wenn nichts läuft
  const bar = () => ev(`(b => [b.classList.contains('halted'), b.innerText, [...b.querySelectorAll('.resource')].filter((r) => r.getClientRects().length).length])(document.querySelector('#resources'))`);
  await calm();
  await click('#run');
  T('Beim Laufen kommt etwas dazu', await until(async () => /[1-9]\/min/.test((await bar())[1]) && !(await bar())[0], 40000), await bar());
  await sleep(2500);
  await shot('laeuft');
  const count = (await bar())[2];
  await click('#stop');
  T('Steht das Programm, wird die Zahl blass', await until(async () => (await bar())[0], 5000), await bar());
  await sleep(400);
  await shot('steht');
  T('Sie sagt, woher sie kommt', L(/Stand vom letzten Lauf/, /value from the last run/).test(await ev(`document.querySelector('#resources').textContent`)));
  T('Kein Rohstoff verschwindet', (await bar())[2] >= count, await bar());
  T('Die Leiste passt ins Bild', await inside('#resources'));
}
close();
