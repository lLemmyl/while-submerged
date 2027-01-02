// Klicktest: Was Neues zeigt, fällt auf. Die Erklärung kündigt sich an (#320), Ausgaben leuchten die ersten Male (#321), ein neues Rätsel pulsiert (#322).
// node tests/clicks/signals.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, command, ev, click, shot, close } = await open({ name: `signals_${lang}_${size}`, lang, mission: 'either', speed: '4', size, minutes: 4 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const has = (selector, name) => ev(`document.querySelector(${JSON.stringify(selector)}).classList.contains('${name}')`);
const calm = (on) => ev(`document.documentElement.classList.toggle('still', ${on})`);   // der Schalter „Weniger Bewegung“
const beats = (selector) => ev(`document.querySelector(${JSON.stringify(selector)}).getAnimations().filter((a) => a.playState === 'running').length`);

// --- Die Erklärung kommt von selbst, und vorher zeigt der Knopf, dass sie unterwegs ist
// Die Seite schreibt selbst mit: Auf langsamen Rechnern ist die Ankündigung sonst schon wieder vorbei, bevor der Test nachsieht
await ev(`(() => { const b = document.querySelector('#mission-news'), look = () => { if (b.classList.contains('soon')) { window.soon = true; window.soonTitle ||= b.title; } }; new MutationObserver(look).observe(b, { attributes: true }); look(); return 1; })()`);
await click('#play');
const start = Date.now();
T('Der Knopf kündigt die Erklärung an', await until(() => ev('Boolean(window.soon)'), 8000));
T('und sagt, dass man nicht warten muss', /Klick|Click/.test(await ev(`window.soonTitle ?? ''`)), await ev(`window.soonTitle ?? ''`));
await shot('erklaerung_kommt');
T('Die Erklärung geht von selbst auf', await until(() => ev(`document.querySelector('#concept').open`), 8000));
say('nach', ((Date.now() - start) / 1000).toFixed(1), 's');
await ev(`document.querySelector('#concept').close()`);
T('Danach kündigt sich nichts mehr an', await until(async () => !(await has('#mission-news', 'soon')), 3000));

// --- Ein neues Rätsel leuchtet und pulsiert, aber nur, solange sonst nichts pulsiert
const state = () => ev(`(() => { const r = document.querySelector('#mission-riddle'); return { lit: r.classList.contains('lit'), beat: r.classList.contains('beat'), other: [...document.querySelectorAll('.call')].filter((n) => !n.hidden).map((n) => n.id) }; })()`);
T('Das neue Rätsel leuchtet', await until(async () => (await state()).lit, 4000), await state());
T('Nur eines pulsiert', await until(async () => { const s = await state(); return s.beat === !s.other.length; }, 4000), await state());
await ev(`document.querySelectorAll('.call').forEach((n) => n.classList.remove('call'))`);
await shot('raetsel');
await calm(true); await sleep(300);
T('Bei weniger Bewegung bleibt es hell, ohne zu pulsieren', (await state()).lit && !(await beats('#mission-riddle')), await beats('#mission-riddle'));
await calm(false);
await click('#mission-riddle');
T('Das Rätsel geht auf', await until(() => ev(`document.querySelector('#riddles').open`), 5000));
await ev(`document.querySelector('#riddles').close()`);
T('Einmal geöffnet, leuchtet es nicht mehr', await until(async () => !(await state()).lit, 4000), await state());

// --- Ausgaben leuchten die ersten Male auf und tragen ein Schild, später ist es still
const print = async (word) => {
  await ev(`(() => { const t = document.querySelector('#editor .cm-content'); t.focus(); getSelection().selectAllChildren(t); })()`);
  await command('Input.insertText', { text: `print("${word}")` });
  await until(() => ev(`!document.querySelector('#run').disabled && document.querySelector('#editor .cm-content').textContent.includes('${word}')`), 3000);
  await click('#run');
  return until(() => ev(`[...document.querySelectorAll('.console div')].some((n) => n.textContent === '${word}')`), 8000);
};
const line = (word) => ev(`(() => { const n = [...document.querySelectorAll('.console div')].find((n) => n.textContent === '${word}'); return n && { lit: n.classList.contains('printed'), note: n.dataset.note ?? '', over: n.scrollWidth - n.clientWidth }; })()`);
T('Das Programm gibt etwas aus', await print('ping1'));
const first = await line('ping1');
T('Die neue Zeile leuchtet und trägt ein Schild', first?.lit && /Programm|program/.test(first.note), first);
T('Das Schild passt hinein', first?.over <= 1, first);
await sleep(200); await shot('ausgabe');
for (let i = 2; i <= 7; i++) { await until(() => ev(`document.querySelector('#stop')?.disabled !== false`), 5000); await print(`ping${i}`); }
const last = await line('ping7');
T('Nach ein paar Mal bleibt es still', last && !last.lit && !last.note, last);
await close();
