// Klickt alle Funktionen außer den Missionen durch: Menü, Einführung, Tasten, Fehler, Dateien, Handbuch, Spielstände.
// node tests/clicks/features.mjs SPRACHE TEIL [BREITExHÖHE]      TEIL 1 bis 4
import fs from 'node:fs';
import os from 'node:os';
import { open, sleep, until } from './browser.mjs';
const [, , lang = 'de', part = '1', size] = process.argv,
  PART = Number(part);
if (!(PART >= 1 && PART <= 4)) throw Error(`Welcher Teil? 1 bis 4 statt ${part}`);
const {
  data: d,
  width: W,
  height: H,
  say,
  bad,
  command: c,
  ev,
  api,
  click,
  type,
  shot,
  reloaded,
  close,
} = await open({ name: `features_${lang}_${part}`, lang, speed: process.env.SPEED ?? '4', size, minutes: 15 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const en = lang === 'en',
  L = (a, b) => (en ? b : a),
  $t = s => ev(`document.querySelector(${JSON.stringify(s)})?.innerText`),
  vis = s =>
    ev(
      `(()=>{const n=document.querySelector(${JSON.stringify(s)});return !!n&&!n.hidden&&n.getClientRects().length>0&&(n.tagName!=='DIALOG'||n.open)})()`,
    );
const KEYS = { F1: 112, F2: 113, F5: 116, F10: 121, F11: 122, Escape: 27, Enter: 13, s: 83, f: 70, ArrowUp: 38 };
const key = async (k, m = 0) => {
  for (const t of ['rawKeyDown', 'keyUp'])
    await c('Input.dispatchKeyEvent', {
      type: t,
      key: k,
      code: k.length > 1 ? k : 'Key' + k.toUpperCase(),
      windowsVirtualKeyCode: KEYS[k],
      modifiers: m,
      ...(k === 'Enter' && t === 'rawKeyDown' ? { type: 'keyDown', text: '\r' } : {}),
    });
  await sleep(250);
};
const byText = async (root, txt) => {
  await ev(
    `document.querySelectorAll('[data-hit]').forEach(n=>n.removeAttribute('data-hit'));[...document.querySelectorAll(${JSON.stringify(root)})].find(n=>n.innerText.includes(${JSON.stringify(txt)})&&n.getClientRects().length)?.setAttribute('data-hit','')`,
  );
  const r = await click('[data-hit]');
  await sleep(350);
  return r;
};
const drag = async (x, y, X, Y) => {
  const m = (type, x, y, b = 1) => c('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: b, clickCount: 1 });
  await m('mousePressed', x, y);
  for (let i = 1; i <= 5; i++) await m('mouseMoved', x + ((X - x) * i) / 5, y + ((Y - y) * i) / 5);
  await m('mouseReleased', X, Y, 0);
  await sleep(200);
};
const rect = s => ev(`(()=>{const r=document.querySelector(${JSON.stringify(s)}).getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()`);
const con = () => $t('.console:not([hidden])');
const st = () => $t('#status');
if (PART > 1) {
  await ev(`localStorage.setItem('quality','low')`);
  await api('desk', { seen: ['tour', 'tip:help', 'tip:book', 'tip:step', 'tip:look'] });
  await reloaded(() => c('Page.reload'));
  await click('#play');
  await until(() => ev(`document.querySelector('#concept').open`), 15000);
  await ev(`document.querySelector('#concept').close()`);
  await sleep(300);
}
if (PART === 1) {
  // --- Hauptmenü
  T('Start: Abtauchen', /Abtauchen|Dive in/.test(await $t('#play')), await $t('#play'));
  T('Leeres Spiel: nur Laden, für ein Spiel als Datei', await vis('#start-load') && !(await vis('#start-new')));
  await shot('menu');
  await click('#start-settings');
  await sleep(500);
  T('Einstellungen im Hauptmenü', await vis('#menu'));
  await shot('settings');
  for (const o of ['ultra', 'high', 'medium', 'low', 'auto']) {
    await ev(`(()=>{const q=document.querySelector('#quality');q.value='${o}';q.dispatchEvent(new Event('change'))})()`);
    await sleep(500);
  }
  // Wie das Fenster auf einem feineren Bildschirm und zurück (#219). „Niedrig“ zeichnet einen Bildpunkt je Punkt, „Hoch“ bis zu 1,75
  const dots = async (scale) => {
    const [width, height] = JSON.parse(await ev('JSON.stringify([innerWidth, innerHeight])'));
    await c('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
    const now = () => ev(`(()=>{const c=document.querySelector('#world');return c.width/c.clientWidth})()`);
    await until(async () => Math.abs(await now() - Math.min(1.75, scale)) < 0.02, 15000);   // ohne Grafikkarte dauert ein Bild auch mal länger
    return now();
  };
  await ev(`(()=>{const q=document.querySelector('#quality');q.value='high';q.dispatchEvent(new Event('change'))})()`);
  T('Die gewählte Stufe kommt, auch wenn sie noch vorbereitet wird', await until(() => ev(`document.querySelector('#quality').ariaBusy === 'false'`), 60000));
  const fine = [await dots(2), await dots(1), await dots(1.5), await dots(1)];
  T('Anderer Bildschirm: so viele Bildpunkte, wie er zeigen kann', fine.every((x, i) => Math.abs(x - [1.75, 1, 1.5, 1][i]) < 0.02), fine);
  await ev(`(()=>{const q=document.querySelector('#quality');q.value='auto';q.dispatchEvent(new Event('change'))})()`);
  await sleep(500);
  T('Grafik Automatisch zeigt Stufe', /\(/.test(await ev(`document.querySelector('#quality option').textContent`)));
  await ev(`(()=>{const q=document.querySelector('#quality');q.value='low';q.dispatchEvent(new Event('change'))})()`);
  await reloaded(() => ev(`(()=>{const q=document.querySelector('#language');q.value='${L('en', 'de')}';q.dispatchEvent(new Event('change'))})()`));
  T('Sprache gewechselt', L('Dive in', 'Abtauchen') === (await $t('#play b')), await $t('#play b'));
  await reloaded(() => ev(`(()=>{const q=document.querySelector('#language');q.value='${L('de', 'en')}';q.dispatchEvent(new Event('change'))})()`));
  T('Sprache zurück', L('Abtauchen', 'Dive in') === (await $t('#play b')));
  await click('#start-photo');
  await sleep(400);
  T('Fotomodus', await vis('#photo-bar'));
  await key('Escape');
  await sleep(300);
  T('Esc zurück ins Hauptmenü', await ev(`document.body.classList.contains('menu')`));
}
if (PART === 1) {
  // --- Einführung
  await click('#play');
  await sleep(2200);
  T('Einführung startet', await vis('#tour'));
  let seen = [];
  for (let i = 0; i < 14 && (await vis('#tour')); i++) {
    seen.push(await $t('#tour small'));
    const r = await rect('#tour');
    if (r[0] < 0 || r[1] < 0 || r[0] + r[2] > W || r[1] + r[3] > H) bad('Einführung ausserhalb', r);
    await shot('tour' + i);
    if (i === 2) {
      await key('F1');
      T('F1 in Einführung gesperrt', !(await vis('#coach')));
      await sleep(1500);
      T('Ohne „Start“ geht es nicht weiter', !(await ev(`[...document.querySelectorAll('#tour button')].some((b) => b.checkVisibility() && /Weiter|Next/.test(b.textContent))`)) && (await $t('#tour small')).startsWith('3'), await $t('#tour'));
      await click('#run');
      await until(async () => (await $t('#tour small')).startsWith('4'), 15000);
      await sleep(300);
    } else if (i === 1) {
      await byText('#tour button', L('Zurück', 'Back'));
      T('Einführung zurück', (await $t('#tour small')).startsWith('1'));
      await byText('#tour button', L('Zeig es mir', 'Show me'));
      await byText('#tour button', L('Weiter', 'Next'));
    } else {
      await click('#tour button:last-child');
      await sleep(250);
    }
  }
  T('Nur 4 Schritte beim ersten Start', /^4 .* 4$/.test(seen.at(-1)), seen);
  await until(() => ev(`document.querySelector('#concept').open`), 20000);
  await ev(`document.querySelector('#concept').close()`);
  // Der Hinweis auf die Hilfe kommt erst beim ersten Fehler, und nur einmal
  await type('colect()\n');
  await sleep(700);
  await click('#run');
  T('Hinweis beim ersten Fehler', await until(() => vis('#tour'), 15000));
  T('Hinweis zeigt auf die Hilfe', L(/Fehler/, /mistake/).test(await $t('#tour h2')) && !(await vis('#tour small')), await $t('#tour'));
  await shot('tip');
  await byText('#tour button', L('Verstanden', 'Got it'));
  await click('#run');
  await sleep(3500);
  T('Hinweis kommt nur einmal', !(await vis('#tour')));
  await click('#open-menu');
  await sleep(300);
  T('Menü im Spiel', await vis('#menu'));
  await shot('ingame_menu');
  await click('#show-tour');
  await sleep(600);
  T('Ganze Einführung im Menü', /11/.test(await $t('#tour small')), await $t('#tour small'));
  await byText('#tour button', L('Überspringen', 'Skip'));
  T('Einführung überspringen', !(await vis('#tour')));
}
if (PART === 1) {
  // --- Tasten, Schritt, Stopp, Variablen
  await type('x = 1\nwhile True:\n    x = x + 1\n    wait(1)\n');
  await sleep(800);
  await key('F5');
  await sleep(700);
  await until(async () => /läuft|running/.test(await st()), 10000); // der Zustand wechselt auf langsamen Rechnern verzögert
  T('F5 startet', /läuft|running/.test(await st()), await st());
  await until(() => ev(`/wait/.test(document.querySelector('.cm-line.running')?.textContent)`), 10000);   // vorher gibt es noch keine Variablen
  await click('#step');
  await until(async () => /x = \d/.test((await $t('#variables')) || ''), 6000);
  await until(async () => /pausiert|paused/.test(await st()), 10000); // der Zustand wechselt auf langsamen Rechnern verzögert
  T('Pause', /pausiert|paused/.test(await st()), await st());
  T('Variablen sichtbar', /x = \d/.test((await $t('#variables')) || ''), await $t('#variables'));
  const v1 = await $t('#variables');
  for (let i = 0; i < 4; i++) await key('F10');
  await sleep(800);
  T('Schritt rückt weiter', v1 !== (await $t('#variables')), v1);
  await shot('step');
  await key('F5');
  await sleep(400);
  await until(async () => /läuft|running/.test(await st()), 10000); // der Zustand wechselt auf langsamen Rechnern verzögert
  T('F5 = Weiter', /läuft|running/.test(await st()), await st());
  await c('Input.insertText', { text: ' ' });
  await ev(`document.querySelector('.cm-content').focus()`);
  await c('Input.insertText', { text: '\nx = 5' });
  T('Hinweis altes Programm', await until(() => vis('#outdated'), 10000));
  await shot('outdated');
  await click('#outdated button');
  // Beim Neustart ist der Zustand kurz leer, auf einem langsamen Rechner auch länger
  await until(async () => !(await vis('#outdated')) && /läuft|running/.test(await st()), 10000);
  T('Neustart', !(await vis('#outdated')) && /läuft|running/.test(await st()), await st());
  await key('F5', 8);
  await until(async () => /bereit|ready/.test(await st()), 10000);
  T('Shift+F5 stoppt', /bereit|ready/.test(await st()), await st());
  await key('F1');
  T('F1 Hilfe', await vis('#coach'));
  await key('F1');
  T('F1 schließt', !(await vis('#coach')));
  await key('F2');
  T('F2 Foto', await ev(`document.body.classList.contains('photo')`));
  await key('F2');
  T('F2 zurück', !(await ev(`document.body.classList.contains('photo')`)));
}
if (PART === 2) {
  // --- Fehler
  for (const [code, want, line] of [
    ['collect(', '', 1],
    ['collct()', 'collct', 1],
    ['print(1/0)', '', 1],
    ['while True\n    collect()', ':', 1],
    ['for i in range(3):\nprint(i)', '', 2],
    ['x = [1,2]\nprint(x[5])', '', 2],
    ['print("a" + 1)', '', 1],
    ['d = {}\nprint(d["k"])', '', 2],
    ['Collect()', 'Collect', 1],
    ['print("hi)', 'string', 1],
    ['while True:\n    x = 1', '', 0],
  ]) {
    await type(code);
    await sleep(700);
    await click('#run');
    const got = await until(() => ev(`document.querySelector('.console:not([hidden]) .error')?.textContent`), 9000);
    if (!line) {
      T('Endlosschleife ohne Aktion lässt sich stoppen', (await click('#stop')) !== false);
      await sleep(900);
      await until(async () => /bereit|ready/.test(await st()), 10000); // der Zustand wechselt auf langsamen Rechnern verzögert
      T('  danach bereit', /bereit|ready/.test(await st()), await st());
      continue;
    }
    T('Fehler: ' + code.slice(0, 22).replace('\n', ' '), got && got.includes(want), got);
    await byText('.console:not([hidden]) button', L('Erklär mir', 'Explain this'));
    await sleep(900);
    await until(async () => (await $t('.coach-now'))?.includes(L('Zeile ', 'line ') + line), 15000);   // langsame Rechner brauchen länger
    const now = await $t('.coach-now');
    T('  Hilfe erklärt, Zeile ' + line, now?.includes(L('Zeile ', 'line ') + line), now);
    if (line === 2 || code[0] === 'w') await shot('err' + line + code[0]);
    const pre = await ev(`(()=>{const n=document.querySelector('.coach-now .wrong');return n&&getComputedStyle(n).whiteSpace})()`);
    if (pre && !/pre/.test(pre)) bad('Leerzeichen gehen verloren', pre);
    await byText('.coach-now button', L('zeigen', 'Show line'));
    await key('F1');
  }
}
if (PART === 2) {
  // --- Dateien
  await click('#new-script');
  await sleep(300);
  await c('Input.insertText', { text: 'helfer' });
  await key('Enter');
  await sleep(500);
  T('Neue Datei', /helfer\.py/.test(await $t('#files')));
  await type('def hallo():\n    print("Hallo Datei")\n');
  await sleep(700);
  await click('#new-script');
  await sleep(300);
  await c('Input.insertText', { text: 'helfer' });
  await key('Enter');
  await sleep(500);
  T('Doppelter Name abgelehnt', /gibt es schon|already/.test(await $t('#dialog-oops')) && await vis('#dialog'), await $t('#dialog'));
  await ev(`document.querySelector('#dialog input').select()`);
  await c('Input.insertText', { text: '../böse name' });
  await key('Enter');
  await sleep(500);
  T('Sonderzeichen im Namen abgelehnt', /Ziffern|digits/.test(await $t('#dialog-oops')) && !/böse/.test(await $t('#files')), await $t('#dialog'));
  await click('#dialog [data-cancel]');
  await byText('#files button', 'main.py');
  await type('import helfer\nhelfer.hallo()\n');
  await sleep(700);
  await click('#run');
  await sleep(1800);
  T('import eigener Datei', /Hallo Datei/.test(await con()), await con());
  fs.writeFileSync(d + '/scripts/main.py', 'print("von außen")\n');
  await ev(`dispatchEvent(new Event('focus'))`);
  await sleep(900);
  T('Änderung von außen', /von außen/.test(await $t('.cm-content')), await $t('.cm-content'));
  await byText('#files button', 'helfer.py');
  await click('#files .delete');
  await sleep(300);
  await shot('delete');
  // Ein versehentliches Enter löscht nichts, und nach dem Löschen gibt es einen Weg zurück
  T('Löschen: „Abbrechen“ ist ausgewählt', await ev(`document.activeElement.matches('#dialog [data-cancel]')`));
  await key('Enter');
  await sleep(500);
  T('Enter löscht nicht', !await vis('#dialog') && /helfer/.test(await $t('#files')) && fs.existsSync(d + '/scripts/helfer.py'));
  await click('#files .delete');
  await sleep(300);
  await click('#dialog .primary');
  T('Datei gelöscht (1)', await until(async () => !/helfer/.test(await $t('#files')) && !fs.existsSync(d + '/scripts/helfer.py'), 10000));
  await click('#console .restore');
  T('Skript zurückgeholt', await until(async () => /helfer/.test(await $t('#files')) && fs.existsSync(d + '/scripts/helfer.py'), 10000), await con());
  T('Inhalt ist wieder da', /Hallo Datei/.test(await $t('.cm-content')), await $t('.cm-content'));
  await shot('restored');
  await click('#files .delete');
  await sleep(300);
  await click('#dialog .primary');
  T('Datei gelöscht', await until(async () => !/helfer/.test(await $t('#files')) && !fs.existsSync(d + '/scripts/helfer.py'), 10000));
}
if (PART === 3) {
  // --- input()
  await type('n = input("Wie heisst du?")\nprint("Moin " + n)');
  await sleep(700);
  await click('#run');
  await until(() => vis('#ask'), 8000);
  await shot('ask');
  await c('Input.insertText', { text: 'Änne <b>' });
  await key('Enter');
  T('input()', await until(async () => /Moin Änne <b>/.test((await con()) || ''), 15000), await con());
  await type('for i in range(400):\n    print(i)');
  await sleep(700);
  await click('#run');
  await until(async () => /399/.test((await con()) || ''), 9000);
  T('viel Ausgabe', /399/.test(await con()), (await con()).slice(-50));
}
if (PART === 3) {
  // --- Handbuch
  await click('#open-handbook');
  await sleep(400);
  const n = await ev(`document.querySelectorAll('#handbook nav button').length`);
  T('31 Kapitel', n === 31, n);
  let wide = [];
  for (let i = 0; i < n; i++)
    wide.push(
      ...(await ev(
        `(async()=>{document.querySelectorAll('#handbook nav button')[${i}].click();await new Promise(r=>setTimeout(r,60));const a=document.querySelector('#handbook article');a.querySelectorAll('details').forEach(x=>x.open=true);const b=[];if(a.scrollWidth>a.clientWidth+1)b.push(${i}+' Artikel');for(const p of a.querySelectorAll('pre'))if(p.scrollWidth>p.clientWidth+1&&!/auto|scroll/.test(getComputedStyle(p).overflowX))b.push(${i}+' '+p.textContent.slice(0,60));if(a.innerText.length<200)b.push(${i}+' leer');return b})()`,
      )),
    );
  T('Handbuch ohne Überlauf', !wide.length, wide);
  await sleep(1000);
  await ev(`document.querySelectorAll('#handbook nav button')[5].click()`);
  await sleep(1000);
  // Auf GitHub sind die Animationen von Windows aus, dann blättert das Spiel absichtlich nicht
  const calm = on => ev(`(s => { const old = s.checked; s.checked = ${on}; s.onchange(); return old; })(document.querySelector('#still'))`);
  const before = await calm(false);
  T('Die ganze Seite dreht sich um den Rücken', await ev(`(() => {
    document.querySelectorAll('#handbook nav button')[${n - 1}].click();   // im selben Zug, sonst ist die Seite auf langsamen Rechnern schon umgeblättert
    const flying = document.getAnimations().filter((a) => a.effect.target.closest?.('.leaf'));
    for (const a of flying) { a.pause(); a.currentTime = 330; }
    const strips = [...document.querySelectorAll('.leaf .strip')], page = document.querySelector('#handbook .folio').getBoundingClientRect(), edge = strips.at(-1).getBoundingClientRect();
    const whole = strips.length >= 6 && document.querySelector('.leaf').offsetHeight === Math.round(page.height), lifted = edge.right < page.right - page.width * 0.15;
    for (const a of flying) a.play();
    return whole && lifted;
  })()`));
  T('Unter dem Blatt liest und klickt man sofort weiter', await ev(`(() => { const b = document.querySelector('#handbook .leafing button'); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })()`));
  await sleep(1500);
  T('Umgeblättertes bleibt nicht liegen', (await ev(`document.querySelectorAll('.leaf').length`)) === 0);
  await calm(before);
  await click('#handbook .leafing .before');
  await sleep(1000);
  T('Zurückblättern', (await ev(`[...document.querySelectorAll('#handbook nav button')].findIndex((b) => b.ariaCurrent === 'true')`)) === n - 2);
  await ev(`document.querySelectorAll('#handbook .register button')[1].click()`);
  await sleep(1000);
  T('Register springt ins Kapitel', (await ev(`document.querySelector('#handbook .chapter h2').textContent === document.querySelectorAll('#handbook nav button')[3].textContent`)));
  T('Zeichnung geladen', await until(() => ev(`document.querySelector('#handbook .drawing').naturalWidth > 100`), 5000));
  await shot('book');
  for (const [q, w] of en
    ? [
        ['drill overheating', 'heat|hot|burn'],
        ['endless loop', 'loop|stop|run'],
        ['what is a variable', 'ariable'],
        ['syntaxerror', 'rror|yntax'],
        ['how do i wait until something is ripe', '^(How do I make the drone wait|can_collect)'],
        ['xyzzy', 'says nothing about.*What if'],
      ]
    : [
        ['Bohrer zu heiß', 'eiß|itze|ohrer'],
        ['Endlosschleife', 'chleife|hört|stopp'],
        ['Was ist eine Variable?', 'ariable'],
        ['Einrückung', 'ück|rücken'],
        ['wie warte ich bis etwas reif ist', '^(Wie lasse ich die Drohne warten|can_collect)'],
        ['xyzzy', 'steht nichts.*Was tun'],
      ]) {
    await key('f', 2);
    await c('Input.insertText', { text: q });
    await sleep(250);
    const f = await ev(
      `[...document.querySelectorAll('#handbook-found button, #handbook-found p')].slice(0,3).map(n=>n.innerText.replace('\\n',' / ')).join(' ; ')`,
    );
    T('Suche ' + q, new RegExp(w).test(f), f);
    say('       ', f);
  }
  await key('Escape');
  await key('Escape');
  T('Esc schließt Handbuch', !(await vis('#handbook')));
}
if (PART === 3) {
  // --- Baum ziehen
  await click('#open-upgrades');
  await sleep(500);
  const s0 = await ev(`document.querySelector('.tree-scroll').scrollLeft`);
  await drag(W / 2, H * 0.82, W / 2 - 200, H * 0.82);
  await sleep(500);
  const s1 = await ev(`document.querySelector('.tree-scroll').scrollLeft`);
  T('Baum ziehen', s1 !== s0 || (await ev(`(()=>{const t=document.querySelector('.tree-scroll');return t.scrollWidth<=t.clientWidth})()`)), [s0, s1]);
  await key('Escape');
}
if (PART === 3) {
  // --- Fenster ziehen
  let r = await rect('#split');
  const h0 = (await rect('#console'))[3];
  await drag(r[0] + r[2] / 2, r[1] + r[3] / 2, r[0] + r[2] / 2, r[1] - 80);
  T('Ausgabe größer', (await rect('#console'))[3] > h0 + 50, [h0, (await rect('#console'))[3]]);
  await ev(`document.querySelector('#split').dispatchEvent(new MouseEvent('dblclick'))`);
  T('Doppelklick normal', await until(async () => Math.abs((await rect('#console'))[3] - h0) < 3, 9000), [h0, (await rect('#console'))[3]]);
  // --- Mehr Platz für den Code: leere Ausgabe klein, Karte zum Einklappen
  const room = async () => (await rect('#editor'))[3];
  await type("print('hallo')\n");
  await ev(`document.querySelector('#console').replaceChildren()`);
  await sleep(700);
  await until(() => ev(`document.querySelector('#panel').classList.contains('quiet')`), 9000);
  const small = (await rect('#console'))[3], open = await room();
  await click('#run');
  T('Ausgabe wächst beim ersten print', await until(async () => (await rect('#console'))[3] > small + 40, 9000), [small, (await rect('#console'))[3]]);
  await click('#mission-fold');
  T('Karte eingeklappt', !(await vis('#mission p')) && (await vis('#mission h2')) && (await rect('#mission'))[3] < 60, await rect('#mission'));
  await shot('folded');
  await reloaded(() => c('Page.reload'));
  await click('#play');
  await sleep(1500);
  T('Bleibt eingeklappt', !(await vis('#mission p')));
  T('Mehr Platz für den Code', (await room()) > open + 40, [open, await room()]);
  // Mit dem print ist die erste Mission geschafft. Je nach Tempo kommt schon die nächste Erklärung
  await ev(`window.closing = setInterval(() => document.querySelector('#concept[open]')?.close(), 100)`); await sleep(400);
  await click('#mission h2');
  T('Klick auf den Titel klappt aus', await vis('#mission p'));
  // --- Textgrößen
  const pick = (id, value) => ev(`(q=>{q.value='${value}';q.dispatchEvent(new Event('change'))})(document.querySelector('#${id}'))`);
  const size = s => ev(`parseFloat(getComputedStyle(document.querySelector('${s}')).fontSize)`);
  const [code0, text0] = [await size('.cm-editor'), await size('#mission p')];
  await pick('code', '1.45');
  T('Code größer, Rest gleich', (await size('.cm-editor')) > code0 * 1.4 && (await size('#mission p')) === text0, [code0, text0]);
  await pick('type', '1.3');
  T('Text größer', (await size('#mission p')) > text0 * 1.25, await size('#mission p'));
  await click('#open-menu');
  await sleep(300);
  T('Menü passt ins Fenster', await ev(`(m=>{const r=m.getBoundingClientRect();return m.scrollWidth<=m.clientWidth+1&&r.bottom<=innerHeight&&r.left>=0})(document.querySelector('#menu'))`));
  await shot('large');
  await click('#open-menu');
  T('Text bleibt in seinen Kästen', !(await ev(`[...document.querySelectorAll('.controls button,.views button,#mission button,#mission p')].some(n=>n.getClientRects().length&&n.scrollWidth>n.clientWidth+1)`)));
  await reloaded(() => c('Page.reload'));
  T('Größe gemerkt', (await size('.cm-editor')) > code0 * 1.4, await size('.cm-editor'));
  await pick('type', '1');
  await pick('code', '1');
  await click('#play');
  await sleep(1500);
  r = await rect('#grip');
  const w0 = (await rect('#panel'))[2];
  await drag(r[0] + r[2] / 2, 300, r[0] - 60, 300);
  T('Panel breiter', (await rect('#panel'))[2] !== w0, [w0, (await rect('#panel'))[2]]);
}
if (PART === 3) {
  // --- Feedback
  await click('#open-menu');
  await sleep(250);
  await click('#open-feedback');
  await until(() => $t('#feedback pre'), 6000);
  const det = await $t('#feedback pre');
  T('Feedback-Angaben ohne Privates', det && !/Users|@/.test(det) && !det.includes(os.userInfo().username), det);
  say('     ', det.replace(/\n/g, ' | '));
  T('leer nicht abschickbar', await ev(`document.querySelector('#feedback .primary').disabled`));
  await c('Input.insertText', { text: 'Testtext äöü' });
  await shot('feedback');
  await click('#feedback [data-cancel]');
}
if (PART === 3) {
  // --- Könner
  await click('#open-menu');
  await sleep(250);
  await click('#experienced');
  T('Könner-Schalter', await until(() => JSON.parse(fs.readFileSync(d + '/save.json')).experienced === true, 10000));
  T('Könner werden einmal nach den Erklärungen gefragt', await until(() => vis('#dialog'), 10000));
  await shot('explain');
  await click('#dialog [data-cancel]');
  const explains = on => until(async () => JSON.parse(fs.readFileSync(d + '/save.json')).explain === on && (await ev(`document.querySelector('#explain').checked`)) === on, 10000);
  T('Erklärungen aus', await explains(false));
  await click('#explain');
  T('Erklärungen wieder an', await explains(true));
  await click('#experienced');
  await sleep(300);
  await click('#experienced');
  await sleep(500);
  T('Nur einmal gefragt', !(await vis('#dialog')) && JSON.parse(fs.readFileSync(d + '/save.json')).explain === true);
  await click('#experienced');
  await sleep(300);
  await key('Escape');
  await ev(`document.querySelector('#menu').hidden=true`);
}
if (PART === 4) {
  // --- Alle Missionen
  for (let i = 0; i < 12; i++) await ev('1');
  await type('collect()');
  await sleep(800);
  await click('#run');
  await until(() => ev(`document.querySelector('#concept').open`), 20000);
  await ev(`document.querySelector('#concept').close()`);
  await sleep(400);
  await click('#mission-all');
  await sleep(400);
  await shot('missions');
  T('Liste Missionen', /22|Erste|First/.test(await $t('#missions')));
  const again = await byText('#missions li button', L('Noch einmal', 'Do it again'));
  await until(async () => /Übung|Exercise/.test(await $t('#files')), 15000);
  T('Mission wiederholen', /Übung|Exercise/.test(await $t('#files')), await $t('#files'));
  await shot('again');
  const sol = await ev(
    `fetch('/api/init',{method:'POST',body:'{}',headers:{'X-Token':sessionStorage.getItem('token')}}).then(r=>r.json()).then(x=>x.missions[0].solution)`,
  );
  await type(sol);
  await sleep(700);
  await click('#run');
  T('Wiederholung geschafft', await until(async () => /Geschafft|Done/.test(await $t('#mission-note')), 15000), await $t('#mission'));
  await click('#mission-end');
  await sleep(600);
  T('zurück zur Farm', /main\.py/.test(await ev(`document.querySelector('#files [aria-selected=true]').textContent`)));
}
if (PART === 4) {
  // --- Spielstände
  await type('# altes Spiel');
  await sleep(700);
  await click('#open-menu');
  await sleep(250);
  await click('#to-start');
  await sleep(900);
  T('Weiterspielen im Menü', /Weiterspielen|Continue/.test(await $t('#play')), await $t('#play'));
  await reloaded(async () => {
    await click('#start-new');
    await sleep(300);
    await c('Input.insertText', { text: 'Zweites <Spiel>' });
    await key('Enter');
  }, true);
  await sleep(900);
  T('Neues Spiel leer', /Mission|Erste|First/.test(await $t('#mission')) && !/altes Spiel/.test(await $t('.cm-content')), await $t('.cm-content'));
  // Nach dem Film kommen Logbuch und Einführung, auf langsamen Rechnern mit Verzögerung. Weiter geht es, wenn eine Weile nichts mehr aufgeht
  await until(() => ev(`document.querySelector('#concept').open || !document.querySelector('#tour').hidden`), 10000);
  for (let quiet = 0, n = 0; quiet < 6 && n < 60; n++) {
    quiet = (await ev(`(() => { const d = document.querySelector('#concept'), t = document.querySelector('#tour:not([hidden]) button'); if (d.open) d.close(); t?.click(); return !d.open && !t; })()`)) ? quiet + 1 : 0;
    await sleep(250);
  }
  await click('#open-menu');
  await sleep(250);
  await click('#to-start');
  await sleep(900);
  await click('#start-load');
  await until(() => ev(`document.querySelectorAll('#runs li').length >= 2`), 15000);
  await sleep(700);
  const runs = await $t('#runs');
  T('beide in der Liste', /Zweites <Spiel>/.test(runs) && (runs.match(/min/g) || []).length >= 2, runs);
  await shot('runs');
  await ev(`document.querySelectorAll('#runs li:not(.active) button')[0].setAttribute('data-go','')`);
  await reloaded(() => click('[data-go]'));
  await sleep(1200);
  T('altes geladen', /altes Spiel/.test(await $t('.cm-content')), await $t('.cm-content'));
  await ev(`document.querySelector('#concept').close()`);
  await click('#open-menu');
  await sleep(250);
  await click('#to-start');
  await sleep(900);
  await click('#start-load');
  await until(() => ev(`document.querySelectorAll('#runs li').length >= 2`), 15000);
  await sleep(600);
  await ev(`document.querySelector('#runs li:not(.active) .danger').setAttribute('data-del','')`);
  await click('[data-del]');
  await sleep(400);
  await key('Enter');
  await sleep(300);
  T('Enter löscht nicht versehentlich', (await ev(`document.querySelectorAll('#runs li').length`)) === 2);
  await click('[data-del]');
  await sleep(400);
  await click('#dialog .primary');
  await sleep(700);
  T('gelöscht', await until(async () => (await ev(`document.querySelectorAll('#runs li').length`)) === 1, 10000));
  await click('#runs [data-cancel]');
  await click('#start-settings');
  await sleep(300);
  await click('#new-game');
  await sleep(600);
  await byText('#runs li button', L('Zurücksetzen', 'Reset'));
  T('Zurücksetzen: „Abbrechen“ ist ausgewählt', await ev(`document.activeElement.matches('#dialog [data-cancel]')`));
  await ev(`document.querySelector('#dialog .check input').click()`);
  await ev(`document.querySelector('#dialog .check input').focus()`);
  await key('Enter');
  T('Enter auf dem Kästchen setzt nicht zurück', await vis('#dialog'));
  await shot('reset');
  await reloaded(() => click('#dialog .primary'));
  await sleep(500);
  T('zurückgesetzt', /Abtauchen|Dive in/.test(await $t('#play')), await $t('#play'));
  T('Skripte gesichert', fs.readdirSync(d + '/scripts_backup').length === 1);
}
await close();
