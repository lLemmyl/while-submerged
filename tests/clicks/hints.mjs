// Hinweise und Namen: Code-Namen, gesperrte Befehle, Hilfe nur zur offenen Datei, Cursor bleibt im Bild.
// node tests/clicks/hints.mjs SPRACHE TEIL      TEIL 1: „Eins von beiden reicht“, TEIL 2: „Schau auf das Thermometer“,
// TEIL 3: „Zwei Dinge müssen stimmen“, direkt nach der Ernte, TEIL 4: Zeitraffer kaufen und benutzen
// TEIL 5: Die Hilfe nennt die genaue Zeile und zeigt sie erst auf Wunsch
import fs from 'node:fs';
import { open, sleep, until } from './browser.mjs';
const [, , lang = 'de', part = '1', size = '1366x768'] = process.argv;
const { data, say, bad, command, ev, api, click, type, shot, close } = await open({
  name: `hints_${lang}_${part}`,
  lang,
  mission: { 1: 'either', 2: 'thermometer', 3: 'both', 4: 'buoy_row', 5: 'tune_to' }[part],
  speed: '4',
  size,
  minutes: 5,
  prepare: folder => {
    if (part !== '4') return;
    const file = `${folder}/save.json`, save = JSON.parse(fs.readFileSync(file));
    Object.assign(save.items, { ore: 3000, crystal: 1500 });
    fs.writeFileSync(file, JSON.stringify(save));
    const desk = JSON.parse(fs.readFileSync(`${folder}/desk.json`));   // hier soll der Hinweis zum Zeitraffer kommen
    fs.writeFileSync(`${folder}/desk.json`, JSON.stringify({ ...desk, seen: desk.seen.filter((name) => !/fast|pace/.test(name)) }));
  },
});
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const L = (de, en) => (lang === 'en' ? en : de);
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText`);
const shows = (selector, wanted, ms = 8000) => until(async () => wanted.test((await text(selector)) ?? ''), ms);
const list = '.cm-tooltip-autocomplete li';
/** Tippt code und liefert die Vorschläge als [Text, gesperrt?]. */
const suggestions = async code => {
  await type('');
  await command('Input.insertText', { text: code.slice(0, -1) });
  await command('Input.dispatchKeyEvent', { type: 'keyDown', key: code.at(-1), text: code.at(-1) });
  await command('Input.dispatchKeyEvent', { type: 'keyUp', key: code.at(-1) });
  const read = () => ev(`[...document.querySelectorAll('${list}')].map(n => [n.innerText.replace(/\\s+/g, ' '), n.classList.contains('locked')])`);
  // Auf einem langsamen Rechner steht nach „Item“ noch kurz die alte Liste da, bis der Punkt ankommt. Fertig ist sie erst, wenn sie sich nicht mehr ändert
  let items = [], last = '';
  await until(async () => {
    await sleep(200); items = await read(); const now = JSON.stringify(items), old = code.endsWith('.') && items.length === 1 && items[0][0].trim() === code.slice(0, -1), done = items.length && !old && now === last;
    last = now; return done;
  }, 8000);
  return items;
};

await click('#play');
if (part !== '4') await until(() => ev(`document.querySelector('#concept').open`), 15000);
if (part === '1') {
  while ((await ev(`document.querySelector('#concept .names').hidden`)) && (await click('#concept .primary'))) await sleep(200);
  T('Erklärung nennt den Code-Namen', /(Erz|Ore) = Item\.ORE/.test(await text('#concept .names')), await text('#concept .names'));
  await shot('names');
  await ev(`document.querySelector('#concept').close()`);

  await click('.resource:nth-child(2)');
  T('Rohstoff nennt den Code-Namen', await shows('.resource:nth-child(2) .in-code', /Item\.ORE/));
  await sleep(300);
  await shot('resource');
  await click('#open-upgrades');
  await sleep(500);
  T('Upgrades nennen den Code-Namen', /Upgrade\.SIZE/.test(await text('#tree')));
  await shot('upgrades');
  await click('#upgrades .close');

  const items = await suggestions('Item.');
  T('Vorschläge mit Übersetzung', items.some(([line]) => L(/ORE Erz/, /ORE Ore/).test(line)), items);
  const things = await suggestions('Thing.');
  T('Gesperrtes steht grau am Ende', things.at(-1)?.[1] && !things[0]?.[1] && things.some(([line, locked]) => !locked && /DRILL/.test(line)), things);
  await shot('locked_things');
  const usual = (await suggestions('co')).map(([line]) => line);
  T('Nur übliche Wörter', usual.some((line) => /^collect/.test(line)) && !usual.some((line) => /^(compile|complex|copyright)/.test(line)), usual);
  const commands = await suggestions('me');
  T('measure ist frei', commands.some(([line, locked]) => /^measure/.test(line) && !locked), commands);
  const tune = await suggestions('tun');
  T('tune ist gesperrt', tune.some(([line, locked]) => locked && L(/gesperrt: Resonanz/, /locked: Resonance/).test(line)), tune);
  await shot('locked');

  // Die Aufgabe ist in einer anderen Datei gelöst: Dann ist sie in dieser hier nicht abgehakt
  await type('print(1)');
  await sleep(800);
  await api('save_script', { name: 'other.py', content: 'if count(Item.NODULE) < 20 or count(Item.ORE) < 20:\n    print("x")\n' });
  await sleep(800);
  const { steps, finding } = await api('help', { name: 'main.py' });
  T('Hilfe hakt nichts aus anderen Dateien ab', steps.filter(([name]) => /count|\bor\b/.test(name)).every(([, done]) => !done) && finding, steps);
  const other = await api('help', { name: 'other.py' });
  T('Hilfe zur richtigen Datei', other.steps.filter(([name]) => /count|\bor\b/.test(name)).every(([, done]) => done), other.steps);
} else if (part === '5') {
  await ev(`document.querySelector('#concept').close()`);
  const now = () => text('.coach-now'), exact = () => ev(`(() => { const n = document.querySelector('.coach-exact'); return n && !n.hidden ? n.innerText : ''; })()`);
  const fits = () => ev(`(() => { const s = document.querySelector('#coach .coach-body'); return s.scrollWidth <= s.clientWidth + 1; })()`);
  await type('build(Thing.CRYSTAL)\nwhile measure() == 1:\n    tune()\n');
  await click('#open-coach');
  T('Die Hilfe nennt die Zeile', await until(async () => L(/Vergleich in Zeile 2/, /comparison in line 2/).test(await now()), 90000), await now());
  T('Sie sagt, was die Zeile gerade fragt', L(/Ist measure\(\) genau gleich 1\?/, /is measure\(\) exactly equal to 1\?/).test(await now()), await now());
  T('Und dass der Rest stimmt', L(/Alles andere stimmt schon/, /Everything else is right already/).test(await now()), await now());
  T('Die fertige Zeile steht noch nicht da', !(await now()).includes('!=') && (await exact()) === '', await now());
  await sleep(300);
  await shot('closer');
  await ev(`[...document.querySelectorAll('.coach-now button')].find((b) => /${L('Genauer', 'exactly')}/.test(b.textContent)).id = 'exactly'`);
  await click('#exactly');
  T('Genauer zeigen', await until(async () => /while measure\(\) != 1:/.test(await exact()), 3000), await exact());
  await sleep(2500);   // die Hilfe fragt inzwischen mehrmals nach
  T('Es bleibt offen', /!= 1:/.test(await exact()), await exact());
  T('Nichts ragt heraus', await fits());
  await ev(`document.querySelector('.coach-exact').scrollIntoView({ block: 'center' })`);
  await sleep(300);
  await shot('closer_exact');
  // Zwei Zeilen vertauscht: Beide stehen untereinander da
  await type('while measure() != 1:\n    tune()\nbuild(Thing.CRYSTAL)\n');
  T('Falsche Reihenfolge', await until(async () => L(/zu (früh|spät)|fehlt noch|kommt nie/, /too (early|late)|missing|never gets/).test(await now()), 25000), await now());
  await shot('closer_order');
  // Nichts Genaues zu beweisen: Dann steht da, was das Programm getan hat
  await type('wait(1)\nbuild(Thing.CRYSTAL)\nx = measure()\nif x > 40:\n    while measure() != 77:\n        tune()\nprint(x)\nwait(3)\nprint(measure())\nwait(2)\nmove(North)\ncollect()\nmove(South)\n');
  T('Erzählt, was im Probelauf passiert ist', await until(async () => L(/Im Probelauf hat dein Programm/, /In the trial run your program/).test(await now()), 40000), await now());
  T('Hinweis, dass noch gesucht wird, ist weg', await until(async () => ev(`document.querySelector('.coach-looking').hidden`), 30000));
  await shot('closer_story');
  // Ein richtiges Programm wird nicht bemängelt
  await type('build(Thing.CRYSTAL)\nwhile measure() != 1:\n    tune()\n    wait(0.1)\n');
  T('Richtig ist richtig', await until(async () => L(/sieht gut aus/i, /looks good/i).test(await now()), 25000), await now());
} else if (part === '3') {
  await ev(`document.querySelector('#concept').close()`);
  const idle = () => until(() => ev(`document.querySelector('#stop').disabled`), 30000);
  const notes = () => ev(`[...document.querySelectorAll('.cm-line.answer')].map(n => [n.textContent, n.dataset.answer, n.classList.contains('below')])`);
  const start = async (code, done = idle) => {
    await type(code);
    await sleep(700);
    const last = (await api('peek')).start;
    await click('#run');
    await until(async () => (await api('peek')).start !== last, 15000);   // langsame Rechner brauchen, bis es wirklich läuft
    await sleep(600);
    await done();
    await until(async () => !(await api('peek')).running, 15000);
    await sleep(1300);   // warum nichts passiert ist, steht erst da, wenn klar ist, dass die Mission damit nicht geschafft ist
  };
  const both = 'if can_collect() and count(Item.NODULE) < 500:\n    collect()';
  await start('wait(5)\ncollect()');
  T('Nach einer Ernte keine Erklärung', !(await ev(`document.querySelector('.console .why, .console .mute') !== null`)));
  // Ein Programm mit zehn Sekunden: Die nächste Erklärung wartet, bis es fertig ist
  await type(`wait(10)\nwait(10)\nwait(10)\nwait(10)\n${both}`);
  T('Sieht richtig aus', await shows('#mission-almost', L(/Sieht richtig aus/, /Looks right/), 20000));   // der Probelauf ist fertig
  await click('#run');
  await until(() => ev(`!document.querySelector('#stop').disabled`), 5000);
  let early = false,
    calm = false;
  while (!(await ev(`document.querySelector('#stop').disabled`))) {
    const at = await api('peek');
    early ||= at.key !== 'both' && at.running;   // das Spiel selbst fragen, die Anzeige hinkt auf langsamen Rechnern hinterher
    calm ||= L(/Läuft!/, /Running!/).test((await text('#mission-almost')) ?? '');
    await sleep(120);
  }
  T('Nicht abgehakt, solange es läuft', !early);
  T('Mission sagt: in Ruhe zusehen', calm);
  T('Danach abgehakt', await until(async () => (await api('peek')).key === 'either', 5000));
  await sleep(500);
  const found = await notes();
  T('Notiz neben dem if', found.length === 1 && /← (Ja: das war vor dem Einsammeln|Yes: that was before collecting)$/.test(found[0][1]), found);
  await until(() => ev(`document.querySelector('#concept').open`), 8000);
  await ev(`document.querySelector('#concept').close()`);

  await start(both);
  const [first] = await notes();
  T('Notiz nennt den Grund', L(/← Nein: can_collect\(\) war Nein/, /← No: can_collect\(\) was No/).test(first?.[1]), first);
  await until(() => ev(`document.querySelector('.console .why') !== null`), 10000);
  T('Erklärung in der Ausgabe', L(/kein Fehler.*Zeile 1.*wait\(5\)/s, /not a mistake.*line 1.*wait\(5\)/s).test(await text('.console .why')), await text('.console'));
  T('Nichts ragt aus dem Codefenster', await ev(`(() => { const s = document.querySelector('.cm-scroller'); return s.scrollWidth <= s.clientWidth + 1; })()`));
  await shot('nothing');
  // Passt die Notiz nicht daneben, steht sie genau unter dem Anfang der Zeile, egal wie weit die eingerückt ist
  const long = depth => `${'    '.repeat(depth)}if count(Item.NODULE) < 0 and count(Item.ORE) < 0 and count(Item.CRYSTAL) < 0 and can_collect():`;
  await start(`${long(0)}\n    print(1)\nfor i in range(1):\n    for k in range(1):\n        for n in range(1):\n${long(3)}\n                print(2)`);
  const [margin, code] = await ev(`(() => { const n = [...document.querySelectorAll('.cm-line.answer.below')][1], r = document.createRange(), w = document.createTreeWalker(n, 4); let left = 12, t;
    while ((t = w.nextNode()) && t.length <= left) left -= t.length;
    r.setStart(t, left); r.setEnd(t, left + 1); const line = n.getBoundingClientRect(), style = getComputedStyle(n);
    return [line.left + parseFloat(style.paddingLeft) + parseFloat(getComputedStyle(n, '::after').marginLeft), r.getBoundingClientRect().left]; })()`);
  T('auf den Punkt', Math.abs(margin - code) < 2, [margin, code]);
  await shot('eingerueckt');
  // Eine geänderte Zeile verliert ihre Notiz, die anderen behalten sie
  const two = 'if count(Item.ORE) < 0:\n    print(1)\nif not can_collect():\n    print(2)';
  await start(two);
  T('Zwei Notizen', (await notes()).length === 2, await notes());
  await ev(`document.querySelector('.cm-content').focus()`);
  await command('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35, modifiers: 2 });
  await command('Input.insertText', { text: '\nx = 1' });
  await sleep(900);
  T('Notizen bleiben beim Weiterschreiben', (await notes()).length === 2, await notes());
  await type('x = 1');
  await sleep(300);
  T('Neuer Text, keine Notizen', (await notes()).length === 0, await notes());
  // Endlosschleife: Notizen erst nach dem Anhalten
  await type('while True:\n    if can_collect():\n        collect()\n    wait(1)');
  await sleep(700);
  await click('#run');
  await until(() => ev(`!document.querySelector('#stop').disabled`), 10000);
  await sleep(2500);
  T('Beim Laufen keine Notizen', (await notes()).length === 0, await notes());
  await click('#stop');
  T('Nach dem Stopp schon', await until(async () => L(/\(zuletzt\)/, /\(last time\)/).test((await notes())[0]?.[1]), 5000), await notes());
  // Angeboten wird das Abschalten der grauen Notizen nur dreimal, beim letzten Mal steht dabei, wo es später geht
  const offers = [];
  await ev(`localStorage.removeItem('mute')`);
  for (let i = 0; i < 4; i++) {
    await start('if can_collect():\n    wait(' + (i + 1) + ')\nelse:\n    wait(' + (i + 1) + ')\ncollect()\nmove(' + (i % 2 ? 'West' : 'East') + ')');
    await until(async () => (await notes()).length > 0, 15000);
    await sleep(400);
    offers.push(await ev(`document.querySelector('.console .mute')?.textContent ?? ''`));
  }
  T('Abschalten wird dreimal angeboten', offers.slice(0, 3).every((text) => L(/Graue Notizen/, /grey notes/).test(text)) && offers[3] === '', offers);
  T('Beim letzten Mal steht, wo es später geht', L(/Einstellungen/, /settings/).test(offers[2]) && !L(/Einstellungen/, /settings/).test(offers[1]), offers);
  await ev(`localStorage.removeItem('mute')`);
  // Abschalten direkt an der Erklärung, wieder einschalten in den Einstellungen
  await start(both);
  await until(() => ev(`document.querySelector('.console .mute') !== null`), 15000);
  T('Knopf zum Abschalten', await click('.console .mute'));
  await until(() => ev(`!document.querySelector('.console .mute')`), 8000);   // ein langsamer Rechner braucht einen Moment
  T('Abgeschaltet', await until(async () => (await notes()).length === 0 && !(await ev(`document.querySelector('.console .why') !== null`)), 8000), await notes());
  T('Sagt, wo man es wieder einschaltet', await until(async () => L(/Einstellungen/, /Settings/).test(await text('.console')), 5000), await text('.console'));
  T('Gespeichert', JSON.parse(fs.readFileSync(data + '/save.json')).explain === false);
  await start(both);
  T('Bleibt abgeschaltet', (await notes()).length === 0 && !(await ev(`document.querySelector('.console .why, .console .mute') !== null`)), await text('.console'));
  await click('#open-menu');
  await sleep(300);
  T('Schalter ist aus', !(await ev(`document.querySelector('#explain').checked`)));
  await shot('setting');
  await click('#explain');
  await sleep(300);
  await ev(`document.querySelector('#menu').hidden = true`);
  await start(both);
  T('Wieder eingeschaltet', (await notes()).length === 1 && (await ev(`document.querySelector('.console .why') !== null`)), await text('.console'));
} else if (part === '4') {
  await until(() => ev(`document.querySelector('#concept').open`), 15000);
  await ev(`document.querySelector('#concept').close()`);
  T('Noch kein Knopf', !(await ev(`document.querySelector('#pace').checkVisibility()`)));
  await click('#open-upgrades');
  await sleep(500);
  const card = `[...document.querySelectorAll('.node')].find(n => /FAST_FORWARD/.test(n.textContent))`;
  await ev(`${card}.querySelector('.buy').id = 'buy'`);
  T('Vier Stufen', (await ev(`${card}.querySelectorAll('.pips i').length`)) === 4);
  T('Karte nicht höher als die anderen', await ev(`${card}.offsetHeight <= Math.max(...[...document.querySelectorAll('.node')].filter(n => n !== ${card}).map(n => n.offsetHeight))`), await ev(`[...document.querySelectorAll('.node')].map(n => n.offsetHeight)`));
  await shot('karte');
  await click('#buy');
  T('Gekauft', await until(() => ev(`${card}.classList.contains('owned')`), 8000));
  await click('#upgrades .close');
  T('Zeitraffer wird erklärt', await shows('#tour h2', L(/Zeitraffer/, /Fast-forward/)));
  await sleep(600);
  const away = () => ev(`(([a, b]) => Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2))(['#pace', '#tour-light'].map(s => document.querySelector(s).getBoundingClientRect()))`);
  T('Rahmen sitzt auf dem Knopf', await until(async () => (await away()) < 12, 4000), await away());
  await shot('tip');
  await click('#tour .primary');
  await sleep(300);
  T('Knopf steht auf 1×', /^1×$/.test((await text('#pace'))?.trim()), await text('#pace'));
  await type('while True:\n    wait(0.5)');
  await sleep(700);
  await click('#run');
  await until(() => ev(`!document.querySelector('#stop').disabled`), 10000);
  await until(async () => (await text('#status')) && (await api('peek')).time > 3, 20000);   // das Programm braucht einen Moment zum Starten
  // Spielzeit je echter Sekunde, der Testserver läuft selbst schon viermal so schnell
  const tempo = async () => {
    let best = 0;   // das beste von vier Fenstern: Ist der Rechner kurz ausgelastet, hinkt die Farm hinterher, schneller als erlaubt wird sie nie
    for (let i = 0; i < 4; i++) {
      await sleep(400);
      const [begin, from] = [Date.now(), (await api('peek')).time];
      await sleep(2500);
      best = Math.max(best, ((await api('peek')).time - from) / ((Date.now() - begin) / 1000) / 4);
    }
    return best;
  };
  const normal = await tempo();
  await click('#pace');
  T('Knopf zeigt 2×', await shows('#pace', /2×/));
  T('und leuchtet', await ev(`document.querySelector('#pace').classList.contains('on')`));
  const fast = await tempo();
  T('Farm läuft doppelt so schnell', normal > 0.85 && normal < 1.15 && fast / normal > 1.6 && fast / normal < 2.4, [normal, fast]);
  await shot('fast');
  // Auch im kleinsten Fenster mit der größten Schrift
  for (const [width, height, type] of [[1366, 768, 1], [960, 600, 1], [960, 600, 1.3]]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await ev(`document.documentElement.style.setProperty('--type', ${type})`);
    await sleep(400);
    // Gemessen werden die Knöpfe und ihre Schrift selbst: Der Lichtschein der Lampe darf über den Rand hinaus
    const over = await ev(`(() => { const bar = document.querySelector('.controls').getBoundingClientRect(), all = [...document.querySelectorAll('.controls button, .controls #status')].filter((b) => b.checkVisibility()), box = all.map((b) => b.getBoundingClientRect());
      const cross = box.some((p, i) => box.some((q, k) => k > i && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1));
      return Math.round(Math.max(...box.map((r) => r.right - bar.right), ...box.map((r) => bar.left - r.left), ...all.map((b) => (b.matches('button') ? b.scrollWidth - b.clientWidth : 0)), cross ? 99 : 0)); })()`);
    T(`Alle Knöpfe passen in die Leiste (${width}, ${type})`, over <= 0, over);
    await shot(`bar_${width}_${type}`);
  }
  await click('#pace');
  T('Wieder normal', await shows('#pace', /1×/));
  await click('#stop');
  await until(() => ev(`document.querySelector('#stop').disabled`), 5000);
  await sleep(1500);
  T('Erklärung kommt nur einmal', !(await ev(`!document.querySelector('#tour').hidden`)));
} else {
  await ev(`document.querySelector('#concept').close()`);
  const lines = ['build(Thing.DRILL)', ...Array.from({ length: 24 }, (_, i) => `# ${i}`)];
  for (let i = 0; i < 5; i++) lines.push('print(measure())', 'wait(2)');
  lines.push('collect()');
  await type(lines.join('\n'));
  await sleep(900);
  const seen = () =>
    ev(`(() => { const box = document.querySelector('.cm-scroller').getBoundingClientRect(), line = document.querySelector('.cm-activeLine')?.getBoundingClientRect();
      return Boolean(line) && line.bottom <= box.bottom + 1 && line.top >= box.top - 1; })()`);
  const height = () => ev(`Math.round(document.querySelector('.cm-activeLine')?.getBoundingClientRect().top ?? -99)`);   // wo die Zeile steht
  let before = await height();
  for (let calm = 0; calm < 4; ) { await sleep(250); const now = await height(); calm = now === before ? calm + 1 : 0; before = now; }   // erst wenn nach dem Einfügen alles steht
  T('Cursor am Ende sichtbar', await seen());
  T('Beim Tippen noch kein Hinweis', await ev(`document.querySelector('#mission-almost').hidden`));
  await click('#run');
  T('Hinweis: ausgeschrieben statt Schleife', await shows('#mission-almost', L(/An sich richtig.*Schleife/s, /Right as far.*loop/s)), await text('#mission-almost'));
  await sleep(600);
  // Klappt das leere Ausgabefeld beim Start auf, rückt die Zeile hoch, aber nur bis knapp über den neuen Rand
  const spare = () => ev(`Math.round(document.querySelector('.cm-scroller').getBoundingClientRect().bottom - document.querySelector('.cm-activeLine').getBoundingClientRect().bottom)`);
  T('Die Zeile bleibt stehen oder rückt nur so weit wie nötig', Math.abs((await height()) - before) <= 1 || ((await spare()) >= 0 && (await spare()) <= 12), [before, await height(), await spare()]);
  T('Cursor bleibt sichtbar', await until(seen, 5000));
  await shot('cursor');
  const { finding } = await api('help', { name: 'main.py' });
  T('Hilfe erklärt den kürzeren Weg', L(/kürzer/, /shorter/).test(finding.title), finding);
  // Absichtlich nach oben gescrollt: dort bleiben
  await ev(`document.querySelector('.cm-scroller').scrollTop = 0`);
  await sleep(300);
  await type('build(Thing.DRILL)\nfor i in range(5):\n    wait(2)\n    print(measure())\ncollect()');
  await until(() => ev(`!document.querySelector('#stop').disabled`), 1000);
  if (!(await ev(`document.querySelector('#stop').disabled`))) await click('#stop');
  await sleep(2500);
  await click('#run');
  T('Mit Schleife geschafft', await until(async () => (await api('peek')).key !== 'thermometer', 30000), await text('#mission'));
}
close();
