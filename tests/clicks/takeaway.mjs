// Klicktest: ein eigenes Programm mitnehmen. Die gespeicherte Datei wird danach ohne das Spiel gestartet.
// node tests/clicks/takeaway.mjs de|en [GRÖSSE]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, api, click, command, shot, reloaded, close } = await open({ name: `takeaway_${lang}_${size}`, lang, mission: 'either', speed: '4', size, minutes: 4 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const isOpen = () => ev(`document.querySelector('#takeaway').open`);
const L = (de, en) => (lang === 'de' ? de : en);
const show = async () => { await click('#open-menu'); await click('#open-takeaway'); T('Fenster offen', await until(isOpen, 8000)); };
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'mitnehmen-'));
await command('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: folder });

await api('save_script', { name: 'main.py', content: '# noch leer\n' });
await reloaded(() => ev(`location.reload()`));
await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 4000);
await ev(`document.querySelector('#concept').close()`);
await show();
T('Noch nichts dabei: Hinweis', /input\(\)/.test(await text('#takeaway .next')), await text('#takeaway'));
T('Anleitung noch versteckt', !(await ev(`document.querySelector('.takeaway-how').checkVisibility()`)));
await shot('leer');
await click('#takeaway .close');

const write = async (name, content) => { await api('create_script', { name }); await api('save_script', { name, content }); };
await write('quiz.py', 'name = input("? ")\nprint("Ahoy", name)\n');
await write('typo.py', 'print("a")\nprint("b"\n');
await write('drone.py', 'collect()\nmove(North)\n');
await reloaded(() => ev(`location.reload()`));
await until(() => ev(`Boolean(document.querySelector('#play') && !document.querySelector('#play').disabled)`), 10000);
await click('#play');
await sleep(1500);
await ev(`document.querySelector('dialog[open]')?.close()`);
await show();
const cards = await ev(`[...document.querySelectorAll('#takeaway article')].map((a) => a.innerText)`);
T('Läuft ohne Spiel zuerst', cards[0].includes('quiz') && cards[0].includes(L('Läuft ohne das Spiel', 'Runs without the game')), cards);
T('Drohne bleibt hier', cards.some((c) => c.includes('drone') && c.includes('collect(), move()')), cards);
T('Tippfehler mit Zeile', cards.some((c) => c.includes('typo.py') && /\b2\b/.test(c)), cards);
await until(() => ev(`document.querySelector('#takeaway').getAnimations().every((a) => a.playState !== 'running')`), 8000);   // erst wenn das Fenster steht
const over = await ev(`(() => { const d = document.querySelector('#takeaway').getBoundingClientRect(), b = document.querySelector('#takeaway .projects-list');
  return [b.scrollWidth - b.clientWidth, d.bottom - innerHeight, -d.top, 30 - Math.min(...[...document.querySelectorAll('#takeaway button')].map((n) => n.getBoundingClientRect().height))]; })()`);
T('Passt', over.every((n) => n <= 1), over);
await shot('liste');

await click('#takeaway article .primary');
T('Bestätigung', await until(async () => (await text('#takeaway article small')).includes('quiz.py'), 5000), await text('#takeaway article'));
const file = path.join(folder, 'quiz.py');
T('Datei ist da', await until(() => fs.existsSync(file) && fs.statSync(file).size > 0, 10000), fs.readdirSync(folder));
if (fs.existsSync(file)) {
  const run = spawnSync(process.env.PYTHON ?? 'python', [file], { input: 'Ada\n\n', encoding: 'utf8', cwd: folder, timeout: 30000 });
  T('Läuft ohne das Spiel', run.status === 0 && run.stdout.includes('Ahoy Ada') && run.stdout.includes('Enter'), [run.stdout, run.stderr]);
}
await shot('gespeichert');
await ev(`[...document.querySelectorAll('#takeaway article')].find((a) => a.innerText.includes('typo.py')).querySelector('button').id = 'to-line'`);
await click('#to-line');
T('Springt zur Datei', await until(async () => /typo\.py/.test(await text('#files [aria-selected=true]')) && !(await isOpen()), 5000), await text('#files'));
fs.rmSync(folder, { recursive: true, force: true });
await close();
