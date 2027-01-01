// Klicktest: Beim Tippen bleibt die Zeile, wo sie ist, auch wenn Hinweise auftauchen (#316), und else rückt auf die richtige Höhe (#314).
// node tests/clicks/typing.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, command, ev, click, type, shot, close } = await open({ name: `typing_${lang}_${size}`, lang, mission: 'loop', speed: '4', size, minutes: 4 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const note = () => ev(`document.querySelector('#mission-almost').hidden ? '' : document.querySelector('#mission-almost').innerText`);
const key = async (name, code) => { for (const t of ['keyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type: t, key: name, code: name, windowsVirtualKeyCode: code, text: t === 'keyDown' && name === 'Enter' ? '\r' : undefined }); };
const write = async (text) => { for (const c of text) { if (c === '\n') { await key('Escape', 27); await key('Enter', 13); } else await command('Input.insertText', { text: c }); await sleep(25); } };
const code = () => ev(`[...document.querySelectorAll('.cm-line')].map((n) => n.textContent).join('\\n')`);

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 6000);
await ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); })()`);

// --- else, Buchstabe für Buchstabe
await type(''); await write('if can_collect():\ncollect()\nelse:\nwait(2)');
T('else rückt zum if', (await code()) === 'if can_collect():\n    collect()\nelse:\n    wait(2)', await code());
await type('if not move(East):\n    while move(West):'); await key('Enter', 13); await key('Backspace', 8); await key('Backspace', 8); await write('else:');
T('else bleibt am Zeilenanfang', (await code()).endsWith('while move(West):\nelse:'), await code());
await type('if can_collect():\n    if can_collect():\n        collect()'); await key('Enter', 13); await key('Backspace', 8); await key('Backspace', 8); await write('else:');
T('Passen mehrere, gilt die Höhe des Spielers', (await code()).endsWith('\nelse:'), await code());

// --- Die Zeile, in der man tippt, steht still, während der Hinweis kommt und geht
for (const [name, before] of [['kurz', ''], ['lang', Array.from({ length: 40 }, (_, i) => `# ${i}\n`).join('')]]) {
  await type(`${before}while True:\n    collect(`); await sleep(1200);
  await ev(`(() => { window.tops = []; window.eye = setInterval(() => { const n = document.querySelector('.cm-activeLine'); if (n) tops.push([Math.round(n.getBoundingClientRect().top * 10) / 10, document.querySelector('#mission-almost').hidden]); }, 30); })()`);
  await write(')');
  T(`Hinweis kommt (${name})`, await until(note, 25000), await code());
  await sleep(400); await shot(`hinweis_${name}`);
  await key('Backspace', 8); await until(async () => !(await note()), 8000); await sleep(400);
  const tops = await ev('clearInterval(eye), tops'), all = tops.map(([y]) => y);
  T(`Zeile steht still (${name})`, tops.some(([, hidden]) => !hidden) && Math.max(...all) - Math.min(...all) <= 1, [Math.min(...all), Math.max(...all)]);
}
await close();
