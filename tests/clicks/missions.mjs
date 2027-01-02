// Spielt Missionen in der echten Oberfläche durch, mit Erklärung, Hilfe, Tippen und Kaufen.
// node tests/clicks/missions.mjs SPRACHE ERSTE ANZAHL [BREITExHÖHE]      ERSTE zählt ab 0
import { open, sleep, until } from './browser.mjs';
const [, , lang = 'de', first = '0', count = '27', size] = process.argv;
const {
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
} = await open({ name: `missions_${lang}_${first}`, lang, mission: first, speed: process.env.SPEED ?? '10', size, minutes: 50 });
await ev(`localStorage.setItem('quality','low');localStorage.setItem('script','main.py')`);
await reloaded(() => c('Page.reload'));
await sleep(500);
await click('#play');
await sleep(1500);
const over = `(()=>{const bad=[];for(const s of ['#mission','#concept','#coach .coach-body','#console']){const n=document.querySelector(s);if(n&&n.offsetParent!==null&&n.scrollWidth>n.clientWidth+1)bad.push(s+' '+n.scrollWidth+'>'+n.clientWidth)}for(const n of document.querySelectorAll('#mission p,#mission h2,#mission button,.controls button,#files button')){if(n.offsetParent&&n.scrollWidth>n.clientWidth+1)bad.push((n.id||n.tagName)+' '+n.textContent.slice(0,40))}return bad.join('; ')})()`;
const total = (await api('peek')).count;
let i = Number(first);
for (const end = Math.min(total, i + Number(count)); i < end; i++) {
  const start = Date.now();
  let p = await api('peek');
  // Bis zum Stopp kann das Programm noch ein Kauf- oder Sammelziel ehrlich miterledigt haben, siehe unten
  if (p.mission > i) {
    const all = (await api('init')).missions;
    if (all.slice(i, p.mission).every(m => m.upgrade || m.goal)) {
      for (; i < p.mission; i++) say(i + 1, all[i].key, 'vom laufenden Programm mit erledigt');
      if (i >= end) break;
    }
  }
  if (p.mission !== i) {
    bad('falsche Mission', i + 1, p.mission + 1, p.key);
    break;
  }
  const key = p.key;
  await ev(`document.querySelector('#missions').close?.()`);
  // Erklärung geht von selbst auf. Davor läuft beim Umzug ein Film, den überspringen wir
  const auto = await until(() => ev(`(() => { const b = document.querySelector('#skip'); if (document.body.classList.contains('ending') && b.checkVisibility()) b.click(); return document.querySelector('#concept').open; })()`), key === 'counting' ? 200000 : 40000);
  if (!auto) {
    bad(i + 1, key, 'Erklärung ging nicht auf');
    await click('#mission-news');
  }
  let pages = 0;
  for (; pages < 9; pages++) {
    const wide = await ev(over);
    if (wide) bad(i + 1, key, 'Erklärung zu breit', wide);
    const head = await ev(
      `[...document.querySelectorAll('#concept h2,#concept .what,#concept .how,#concept .words p')].filter(n=>n.getClientRects().length).map(n=>n.textContent.length).join()`,
    );
    if (/(^|,)0(,|$)/.test(head)) bad(i + 1, key, 'leere Seite', head);
    if (pages === 0 && i % 9 === 0) await shot(i + 1 + '_a');
    await click('#concept .primary');
    await sleep(250);
    if (!(await ev(`document.querySelector('#concept').open`))) break;
  }
  await sleep(700);
  let tab;
  await until(async () => p.practice === /Übung|Exercise/.test((tab = await ev(`document.querySelector('#files [aria-selected=true]')?.textContent`))), 15000);
  if (p.practice !== /Übung|Exercise/.test(tab)) bad(i + 1, key, 'falscher Reiter', tab, p.practice);
  // Hilfe: Befund, alle Tipps, am Ende die Lösung
  // Wie ein Mensch: öffnen, wenn sie zu ist, und warten, bis sie zur aktuellen Mission passt (langsame Rechner brauchen dafür)
  if (await ev(`document.querySelector('#coach').hidden`)) await click('#open-coach');
  const fits = await until(
    () => ev(`document.querySelector('.coach-body').dataset.mission === '${i}' && !!document.querySelector('.coach-more .primary')`),
    90000,   // ein Bild kann ohne Grafikkarte eine halbe Minute dauern, so lange steht die Seite
  );
  if (!fits) bad(i + 1, key, 'Hilfe zeigt nicht die aktuelle Mission', await ev(`document.querySelector('.coach-body').dataset.mission`));
  await sleep(300);
  let tips = 0;
  while (tips < 8 && (await ev(`!!document.querySelector('.coach-more .primary')&&document.querySelector('.coach-more .primary').textContent`))) {
    await click('.coach-more .primary');
    tips++;
    await sleep(120);
  }
  const sol = await ev(`[...document.querySelectorAll('.coach-code pre')].map(n=>n.textContent).join('\\n')`);
  if (!sol || !sol.includes(p.solution.split('\n')[0])) bad(i + 1, key, 'Lösung fehlt in der Hilfe', String(sol).slice(0, 60));
  const broad = await ev(over);
  if (broad) bad(i + 1, key, 'Hilfe zu breit', broad);
  const find = await ev(`document.querySelector('.coach-now h2').textContent+' | '+document.querySelector('.coach-now').className`);
  if (i % 9 === 4) await shot(i + 1 + '_h');
  if (!(await ev(`document.querySelector('#coach').hidden`))) await click('#open-coach');
  await sleep(150);
  for (const [name, text] of p.files || []) await api('save_script', { name, content: text });
  if (key === 'swap_if') {
    await api('save_script', { name: 'main.py', content: '' });
  }
  if (key === 'pause') {
    // Die richtigen Wörter allein reichen nicht, und das Spiel sagt, was noch fehlt
    await type('collect()\nwait()');
    const hint = await until(
      () => ev(`document.querySelector('#mission-almost').hidden ? '' : document.querySelector('#mission-almost').innerText`),
      15000,
    );
    if (!/4/.test(hint ?? '') || (await api('peek')).mission !== i) bad(i + 1, key, 'unfertiges Programm', hint);
    await shot(i + 1 + '_fast');
  }
  // Wie in der Erklärung von first_signal: Steht unter der Drohne schon etwas, erst frei machen (nach den Kristall-Missionen oft der Fall)
  // Wie im Tipp von swap: Am rechten Rand ist kein Platz für eine zweite Muschel, also erst nach links und beide Felder frei machen
  const before = { first_signal: 'remove()\n', swap: 'for i in range(3):\n    move(West)\nmove(East)\nremove()\nmove(West)\nremove()\n' }[key] ?? '';
  if (key === 'caesar') await api('grant', { keys: ['ore', 'crystal'] });   // für neue Bojen, der Test kann hier mit leerem Lager ankommen
  if (key === 'swap') await api('grant', { keys: ['nodule', 'crystal'] });   // für die Muscheln, wer hier anfängt, hat fast keine Knollen
  if (key === 'engine') await api('grant', { keys: ['ore', 'nodule', 'data', 'pearl'] });   // steht so in der Aufgabe, je nach Verlauf fehlen hier Perlen
  await type(before + p.solution);
  await sleep(900);
  if (key === 'pause' || key === 'say') {
    // Richtig getippt hakt noch nicht ab: Erst muss man es starten und zusehen
    const ready = await until(
      () => ev(`(n => !n.hidden && n.classList.contains('ready') && n.innerText)(document.querySelector('#mission-almost'))`),
      15000,
    );
    const glow = await ev(`document.querySelector('#run').classList.contains('call')`);
    if (!ready || !glow || (await api('peek')).mission !== i)
      bad(i + 1, key, 'vor dem Start schon abgehakt oder kein Hinweis zum Starten', ready, glow);
    await shot(i + 1 + '_bereit');
  }
  let did = 'getippt';
  if ((await api('peek')).mission === i) {
    did = 'gestartet';
    if (!(await click('#run'))) {
      await click('#stop');
      await sleep(500);
      await click('#run');
    }
    const limit = Date.now() + (p.upgrade ? 9000 : 300000);   // überlastete Testrechner stehen zwischendurch minutenlang
    let guess = 0,
      again = 0;
    while (Date.now() < limit && (await api('peek')).mission === i) {
      // Mit Fehler beendet: Ein Spieler liest die Meldung und startet noch einmal (unpack: das Signal kam noch nicht)
      if (again < 3 && (await ev(`document.querySelector('#stop').disabled && !!document.querySelector('.console:not([hidden]) .error')`))) {
        again++;
        say(
          i + 1,
          key,
          'mit Fehler beendet, noch einmal gestartet:',
          (await ev(`document.querySelector('.console:not([hidden]) .error').textContent`)).slice(0, 120),
        );
        await sleep(1500);
        await click('#run');
      }
      if (await ev(`!document.querySelector('#ask').hidden`)) {
        guess++;
        await ev(`document.querySelector('#ask-field').focus()`);
        await c('Input.insertText', { text: key === 'ask_name' ? 'Ada' : key === 'guess' ? String(guess) : '21' });
        await c('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
        await c('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      }
      await sleep(250);
    }
    const err = await ev(`[...document.querySelectorAll('.console .error')].map(n=>n.textContent).join(' / ')`);
    if (err && (await api('peek')).mission === i) bad(i + 1, key, 'Fehler in der Ausgabe', err.slice(0, 300));
    // Nur bei unpack darf der erste Start scheitern: Die Erklärung sagt, dass das Signal vielleicht noch nicht da ist
    if (again && key !== 'unpack') bad(i + 1, key, 'brauchte', again + 1, 'Starts');
    if (p.upgrade && (await api('peek')).mission === i) {
      did = 'gekauft';
      await sleep(500);
      for (let k = 0; k < 5 && (await api('peek')).mission === i; k++) {
        const q = await api('peek');
        await api('grant', { keys: q.goals.map(g => g[0]) });
        // Der Knopf wechselt erst, wenn das Spiel die Rohstoffe gemeldet hat
        const label =
          (await until(
            async () =>
              (await api('peek')).mission !== i ||
              ev(`(b => /Jetzt kaufen|Buy now/.test(b.textContent) && b.textContent + ' ' + b.className)(document.querySelector('#mission-buy'))`),
            15000,
          )) ?? (await ev(`document.querySelector('#mission-buy').textContent+' '+document.querySelector('#mission-buy').className`));
        if ((await api('peek')).mission !== i) break; // das laufende Programm hat schon gekauft
        if (!/(Jetzt kaufen|Buy now).*call/.test(label)) bad(i + 1, key, 'Kaufknopf', label);
        // Kauft das laufende Programm genau jetzt selbst, verschwindet der Knopf zu Recht
        const bought = async () => (await api('peek')).mission !== i;
        await click('#mission-buy', bought);
        await sleep(900);
        if (i % 3 === 0) await shot(i + 1 + '_u');
        if ((await api('peek')).mission === i) await click('.node.goal .buy', bought);
        await sleep(700);
        // Das Glückwunsch-Fenster kann schon davor liegen, dann wird unten erst dieses geschlossen
        if (await ev(`!document.querySelector('#upgrades').hidden && !document.querySelector('#dialog').open`))
          await click('#upgrades .close', () => ev(`document.querySelector('#upgrades').hidden || document.querySelector('#dialog').open`));
        await sleep(300);
      }
    }
  }
  const ok = (await api('peek')).mission;
  (ok > i ? say : bad)(
    i + 1,
    key,
    ok > i ? 'ok' : 'nicht geschafft',
    did,
    'Seiten',
    pages + 1,
    'Tipps',
    tips,
    ((Date.now() - start) / 1000).toFixed(0) + 's |',
    find,
  );
  if (ok <= i) {
    await shot(i + 1 + '_x');
    say(
      '   ',
      await ev(`document.querySelector('.console:not([hidden])').innerText.slice(-500)`),
      JSON.stringify((await api('peek')).goals),
      await ev(`document.querySelector('#mission-almost').innerText`),
    );
    break;
  }
  // Ein Programm, das weiterläuft, darf Kauf- und Sammelziele der nächsten Mission ehrlich miterledigen (shop -> drill, briefing -> crew).
  // Anderes Überspringen ist ein Fehler.
  for (let k = i + 1; k < ok; k++) {
    const skipped = (await api('init')).missions[k];
    if (skipped?.upgrade || skipped?.goal) say(k + 1, skipped.key, 'vom laufenden Programm mit erledigt');
    else bad(i + 1, key, 'springt auf Mission', ok + 1);
  }
  if (i % 9 === 7) await shot(i + 1 + '_z');
  // Was endlos laeuft, erst nach zwei Sekunden beenden, wie ein Mensch
  await sleep(400);
  // Stopp über die Schnittstelle: Der Knopf kann schon hinter der nächsten Erklärung liegen. Geklickt wird er in features.mjs.
  await api('stop');
  if (key === 'surface' || key === 'station') {   // erst die Szene, dann das Fenster am Ende des Kapitels, siehe story.mjs
    if (await until(() => ev(`document.querySelector('#ending').open`), 60000)) {
      await shot(i + 1 + '_ending');
      say(i + 1, key, 'Fenster:', await ev(`document.querySelector('#ending').innerText.replace(/\\n+/g,' ')`));
      await click('#ending .close');
      if (!(await until(() => ev(`!document.body.classList.contains('ending')`), 15000))) bad(i + 1, key, 'kommt nicht zurück ins Spiel');
    } else bad(i + 1, key, 'kein Fenster am Ende des Kapitels');
  } else if (await ev(`document.querySelector('#dialog').open`)) {
    await shot(i + 1 + '_dialog');
    say(i + 1, key, 'Fenster:', await ev(`document.querySelector('#dialog').innerText.replace(/\\n+/g,' ')`));
    await click('#dialog .primary');
  }
  await sleep(300);
  if (await ev(`!document.querySelector('#upgrades').hidden`)) await click('#upgrades .close');
  if (ok > i + 1) i = ok - 1;
}
await close();
