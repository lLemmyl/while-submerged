// Starten, anhalten, Schritt für Schritt, Haltepunkte, Zeitraffer, Ausgabe und input()
import { begin, sleep, until } from './kit.mjs';
const t = await begin('run', { mission: 'edge', speed: '1' });
const { P, vis, text, key, press, click, ev, api, shot, close, code, write, type, output, status, command } = t, S = 'Code › Starten und anhalten › ', A = 'Code › Ausgabe › ', I = 'Code › Eingaben mit input() › ';
const lamp = (word, ms = 12000) => t.waitFor(`document.querySelector('#status').innerText.includes(${JSON.stringify(word)})`, ms), idle = () => t.waitFor(`document.querySelector('#stop').disabled`, 40000);
const line = () => ev(`[...document.querySelectorAll('.cm-line')].findIndex(n => n.classList.contains('running')) + 1`), says = (word, ms = 15000) => t.waitFor(`document.querySelector('.console:not([hidden])').innerText.includes(${JSON.stringify(word)})`, ms);
const values = () => text('#variables'), dots = () => ev(`[...document.querySelectorAll('.cm-line')].map((e, i) => e.classList.contains('stop') ? i + 1 : 0).filter(Boolean).join()`);
const number = async (n) => { const [x, y] = await ev(`(g => { const r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })([...document.querySelectorAll('.cm-lineNumbers .cm-gutterElement')].find(e => e.style.visibility !== 'hidden' && e.textContent === '${n}'))`); await t.mouse('mousePressed', x, y, 1); await t.mouse('mouseReleased', x, y); await sleep(250); };
const loop = 'zahl = 0\nwhile True:\n    zahl = zahl + 1\n    wait(0.2)';

// Töne mitzählen: jeder Ton geht durch einen Oszillator oder Puffer
await ev(`(() => { window.tones = 0; for (const n of ['OscillatorNode', 'AudioBufferSourceNode']) { const k = window[n].prototype, s = k.start; k.start = function (...a) { window.tones++; return s.apply(this, a); }; } })()`);
await type(loop); await sleep(600); await click('#run'); const viaButton = await lamp('läuft'); const beep = await ev(`window.tones`);
await click('#stop'); const stopped = await lamp('bereit'), said = await says('Gestoppt.');
await ev(`document.querySelector('.cm-content').focus()`); await key('F5'); const viaKey = await lamp('läuft');
P(S + 'Start', viaButton && viaKey && beep > 0, { knopf: viaButton, f5: viaKey, toene: beep });
await key('F5', 8); const stop2 = await lamp('bereit');
P(S + 'Stopp', stopped && said && stop2, { knopf: stopped, tasten: stop2, ausgabe: await output() });

// --- Pause, Schritt, Weiter
await click('#run'); await lamp('läuft'); await sleep(1500); await click('#step');
const halted = await lamp('pausiert'); await sleep(300); const where = await line(), shown = await values(); await sleep(900); const steady = await values();
P(S + 'Pause', halted && where > 0 && /zahl = \d+/.test(shown) && steady === shown, { zeile: where, shown });
const steps = []; for (let i = 0; i < 6; i++) { i % 2 ? await key('F10') : await click('#step'); await sleep(700); steps.push([await line(), (await values()).trim()]); }
const inside = steps.map(([l]) => l), ups = new Set(steps.map(([, v]) => v)).size;
P(S + 'Schritt', inside.every((l, i) => !i || l !== inside[i - 1]) && ups >= 2, steps);
await click('#run'); const on1 = await lamp('läuft'); await key('F10'); await lamp('pausiert'); await key('F5'); const on2 = await lamp('läuft');
P(S + 'Weiter', on1 && on2 && !(await vis('#variables')), { on1, on2 });
await t.stop(); await key('F10'); await lamp('pausiert'); await sleep(300);
P(S + 'Schritt von Anfang an', (await line()) === 1 && (await status()).includes('pausiert'), { zeile: await line(), variablen: await values() });
await t.stop();

// --- Haltepunkte
await type('a = 1\n\n# Notiz\nb = a + 1\nprint(b)\n# Ende'); await sleep(500); await ev(`document.querySelectorAll('.console').forEach(n=>n.replaceChildren())`);
await number(4); const dot = await dots(), told = await output();
await click('#run'); await lamp('pausiert'); await sleep(300); const before = [await line(), await values()]; await click('#run'); await idle();
await number(5); const again = (await output()).match(/Haltepunkt in Zeile/g)?.length ?? 0;
const colour = await ev(`(n => getComputedStyle(n, '::before').backgroundColor + getComputedStyle(n, '::after').backgroundColor + getComputedStyle(n).boxShadow + getComputedStyle(n).backgroundImage)(document.querySelector('.cm-line.stop'))`);
P(S + 'Haltepunkt', dot === '4' && /Haltepunkt in Zeile 4: Dein Programm hält an, bevor es diese Zeile ausführt/.test(told) && before[0] === 4 && !/b =/.test(before[1]) && again <= 1, { dot, before, erklaerungen: again, colour });
await shot('haltepunkt');
await number(5); const removed = await dots(); await number(4);
P(S + 'Haltepunkt entfernen', removed === '4' && (await dots()) === '', [removed, await dots()]);
await number(5); await ev(`document.querySelector('.cm-content').focus()`); await key('Home', 2); await write('neu = 0'); await key('Escape'); await key('Enter'); await sleep(300);
P(S + 'Haltepunkt wandert', (await dots()) === '6' && (await ev(`document.querySelector('.cm-line.stop').textContent`)).startsWith('print(b)'), [await dots(), await code()]);
await number(6); await number(3); const jumped = await dots(); await number(5); await number(4); const fromNote = await dots(); await ev(`document.querySelectorAll('.console').forEach(n=>n.replaceChildren())`); await number(7);
P(S + 'Haltepunkt auf leerer Zeile', jumped === '5' && fromNote === '5' && (await output()).includes('Ein Haltepunkt braucht eine Zeile mit Code.'), { jumped, fromNote, ausgabe: await output() });
await number(5);

// --- Geändert, während es läuft
await t.run(loop); await lamp('läuft'); await sleep(400); await key('End', 2); await key('Enter'); await write('zahl = 5'); await key('Escape');
const old = await t.waitFor(`!document.querySelector('#outdated').hidden`, 9000), oldText = (await text('#outdated')).replace(/\s+/g, ' ');
await click('#outdated .close'); await sleep(500); await ev(`document.querySelector('.cm-content').focus()`); const hidden = !(await vis('#outdated'));
const n1 = (await api('peek')).start; await key('F5'); await sleep(900); const n2 = (await api('peek')).start;
await write('0'); await t.waitFor(`!document.querySelector('#outdated').hidden`, 9000); await click('#outdated button'); await sleep(900); const n3 = (await api('peek')).start;
P(S + 'Geändert, während es läuft', old && /^Es läuft noch dein altes Programm\. Deine Änderung wirkt erst nach einem Neustart\. Neu starten/.test(oldText) && hidden && n2 > n1 && n3 > n2, { oldText, hidden, starts: [n1, n2, n3] });
await click('#new-script'); await sleep(300); await write('zweites'); await key('Enter'); await sleep(500); await write('print(9)'); await key('Escape');
const other = await t.waitFor(`!document.querySelector('#outdated').hidden`, 9000), otherText = (await text('#outdated')).replace(/\s+/g, ' ');
await click('#outdated button'); const nine = await says('9');
P(S + 'Anderes Skript', other && /^Gerade läuft main\.py, nicht zweites\.py\. zweites\.py starten/.test(otherText) && nine, { otherText, nine });
await idle(); await press('#files [role=tab]', 'main.py');

// --- Ausgabe
await t.run('print("Hallo")'); P(A + 'print', await says('Hallo'), await output()); await idle();
await t.run('print("Start")\n1 / 0'); await says('Erklär mir den Fehler');
const wrong = await output(), red = await ev(`(n => n ? [n.textContent, getComputedStyle(n).backgroundImage, getComputedStyle(document.querySelector('.console .error')).color] : null)(document.querySelector('.cm-line.failed'))`);
P(A + 'Fehler', /main\.py, Zeile 2: ZeroDivisionError/.test(wrong) && /Tipp: /.test(wrong) && red?.[0] === '1 / 0' && /gradient/.test(red[1]), { wrong, red });
const spot = () => t.rect('.console .back'), place = await spot(), knob = await text('.console .back'), at = await t.rect('.console button');
await sleep(2500); const place2 = await spot(), at2 = await t.rect('.console button'); await click('.console .back'); await sleep(500);
P(A + 'Zurück zu einer Fassung, die lief', knob === 'Zurück zu einer Fassung, die lief' && JSON.stringify([place, at]) === JSON.stringify([place2, at2]) && (await vis('#versions')) && (await ev(`document.querySelectorAll('#versions li').length`)) > 0, { place, place2, knob });
await t.calm();
await t.run('def teilen(x):\n    return 10 / x\n\nteilen(2)\nteilen(0)'); await says('Erklär mir den Fehler');
P(A + 'Fehler in einem eigenen Befehl', /main\.py, Zeile 5, in /.test(await output()) && /Zeile 2: ZeroDivisionError/.test(await output()), await output());
const notes = () => ev(`[...document.querySelectorAll('.cm-line[data-answer]')].map(n => [n.textContent.trim(), n.dataset.answer])`), offers = [];
await t.run('if can_collect():\n    print("reif")\nfor i in range(3):\n    if i == 1:\n        print(i)'); await idle(); await sleep(700);
const grey = await notes(), greyLook = await ev(`(s => [s.content, s.color])(getComputedStyle(document.querySelector('.cm-line[data-answer]'), '::after'))`);
offers.push(await text('.console .mute'));
await ev(`document.querySelector('.cm-content').focus()`); await key('Home', 2); await key('End'); await write(' '); await sleep(300);
const less = await notes();
P(A + 'Ja und Nein', grey.length === 2 && /^← (Ja|Nein)/.test(grey[0][1]) && !/zuletzt/.test(grey[0][1]) && /^← Nein \(zuletzt\)/.test(grey[1][1]) && less.length === 1 && less[0][0].startsWith('if i'), { grey, greyLook, less });
for (let i = 0; i < 4; i++) { await t.run(`if can_collect():\n    print(${i})\nelse:\n    print("nein")`); await idle(); await sleep(700); offers.push(await text('.console .mute')); }
const count = offers.filter(Boolean).length;
P('Bedienung › Neu › 172: „Keine grauen Notizen mehr“ nervt nicht', count === 3, offers);
await ev(`localStorage.setItem('mute', 0)`); await t.run('if can_collect():\n    print(1)'); await idle(); await sleep(700); await click('.console .mute'); await sleep(500);
const off = await output(), none = (await notes()).length === 0;
await t.run('if can_collect():\n    print(1)'); await idle(); await sleep(700);
P(A + 'Notizen abschalten', count === 3 && none && /Wieder einschalten: Einstellungen, „Erklären, warum nichts passiert ist“/.test(off) && (await notes()).length === 0, { angebote: count, off, danach: await notes() });

// --- input()
await t.run('name = input("Wie heißt du? ")\nprint("Hallo", name)\nzahl = input()\nprint("Du sagst", zahl)');
await t.waitFor(`!document.querySelector('#ask').hidden`, 12000); await sleep(200);
const q = await text('#ask label'), here = await ev(`document.activeElement.id`), below = (await t.rect('#ask'))[1] >= (await t.rect('#console'))[1];
P(I + 'Fragen', q.trim() === 'Wie heißt du?' && here === 'ask-field' && below, { q, here });
await write('Mia'); await key('Enter'); const hi = await says('Hallo Mia'); await t.waitFor(`document.querySelector('#ask label').innerText.includes('wartet')`, 8000); const plain = await text('#ask label');
P(I + 'Ohne Text', plain === 'Dein Programm wartet auf eine Antwort:', plain);
await write('8'); await click('#ask button'); const eight = await says('Du sagst 8'); await idle();
P(I + 'Antworten', hi && eight && !(await vis('#ask')), await output());
await t.run('x = input("Und?")\nprint("nie")'); await t.waitFor(`!document.querySelector('#ask').hidden`, 12000); await click('#stop'); const end = await lamp('bereit'); await sleep(400);
P(I + 'Stoppen beim Warten', end && !(await vis('#ask')) && !/Error|nie/.test(await output()), await output());

// --- Zeitraffer und die Reihe der Knöpfe
await t.developer(); await t.jump('sort'); await t.explained(); await t.dev('levels', true); await sleep(900); await t.calm();
const rounds = [await text('#pace')]; for (let i = 0; i < 5; i++) { await click('#pace'); await sleep(450); rounds.push(await text('#pace')); }
await t.run('wait(4)'); await lamp('läuft'); let from = Date.now(); await idle(); const slow = Date.now() - from;
await click('#pace'); await click('#pace'); await sleep(500); const three = await text('#pace'); await t.run('wait(4)'); await lamp('läuft'); from = Date.now(); await idle(); const fast = Date.now() - from;
await t.jump('own_file'); await t.explained(); await click('#mission-file'); await sleep(700);
P(S + 'Zeitraffer', rounds.map((r) => r.trim()).join() === '1×,2×,3×,4×,5×,1×' && slow > 3000 && fast < slow * 0.6 && !(await vis('#pace')), { rounds, slow, three, fast, uebung: await vis('#pace') });
await t.jump('sort'); await t.explained(); await t.dev('levels', true); await sleep(600); await t.calm();
const rows = [];
for (const size of [1400, 1280, 1150, 1050, 960, 900]) {
  await command('Emulation.setDeviceMetricsOverride', { width: size, height: 700, deviceScaleFactor: 1, mobile: false }); await sleep(700);
  for (const width of [900, 520, 400]) {
    await ev(`(g => { const r = g.getBoundingClientRect(); })(document.querySelector('#grip'))`);
    await ev(`localStorage.setItem('panel', '${width}'); document.documentElement.style.setProperty('--panel', '${Math.max(400, Math.min(width, size - 420))}px'); dispatchEvent(new Event('resize'))`); await sleep(500);
    rows.push(await ev(`(() => { const row = document.querySelector('.controls'), all = [...row.children].filter(n => n.offsetWidth), b = row.getBoundingClientRect(), r = all.map(n => n.getBoundingClientRect()); return { fenster: ${size}, breite: Math.round(b.width), knoepfe: all.length, reihe: r.every(x => Math.abs((x.top + x.bottom) / 2 - (r[0].top + r[0].bottom) / 2) < 4), drin: r.every(x => x.left >= b.left - 1 && x.right <= b.right + 1), wort: document.querySelector('#status').innerText }; })()`));
  }
}
P(S + 'Eine Reihe', rows.every((r) => r.reihe && r.drin && r.knoepfe === 6), rows);
P('Bedienung › Neu › 164: Knopfleiste in einer Zeile', rows.every((r) => r.reihe && r.drin && r.knoepfe === 6), rows);
await shot('schmal');
await close();
