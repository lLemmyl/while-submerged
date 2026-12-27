// Klicktest: Nach einem Absturz fragt das Spiel, zeigt den Bericht und sendet nichts ohne ein Ja.
// node tests/clicks/crash.mjs de|en [GRÖSSE]
import fs from 'node:fs';
import path from 'node:path';
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const trouble = Array.from({ length: 40 }, (_, i) => `  File "game/server.py", line ${i + 1}, in probe`).join('\n') + '\nRuntimeError: Probe';
const { data, say, bad, ev, api, click, shot, reloaded, close } = await open({ name: `crash_${lang}_${size}`, lang, mission: 'either', speed: '4', size, minutes: 3,
  prepare: (folder) => fs.writeFileSync(path.join(folder, 'crash.json'), JSON.stringify([{ where: 'Python', text: trouble, version: '1.0.0', time: '2026-12-24 10:00' }])) });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const kept = () => fs.existsSync(path.join(data, 'crash.json')) ? fs.readFileSync(path.join(data, 'crash.json'), 'utf8') : '';
const isOpen = () => ev(`document.querySelector('#crashed').open`);

T('Fragt nach', await until(isOpen, 10000));
T('Zeigt genau den Bericht', (await text('#crashed pre')) === (await api('init')).crashed && (await text('#crashed pre')).includes('RuntimeError: Probe'), await text('#crashed pre'));
await until(() => ev(`document.querySelector('#crashed').getAnimations().every((a) => a.playState !== 'running')`), 8000);   // erst wenn das Fenster steht
const over = await ev(`(() => { const d = document.querySelector('#crashed'), r = d.getBoundingClientRect(); return [d.scrollWidth - d.clientWidth, r.bottom - innerHeight, -r.top]; })()`);
T('Passt', over.every((n) => n <= 1), over);
await shot('frage');

// Ohne Internet bleibt der Bericht liegen. Gesendet wird im Test nie wirklich, die Antwort ist nachgestellt.
await ev(`(() => { const real = window.fetch; window.asked = []; window.fetch = (url, options) => {
  if (!String(url).includes('crash_report') || !JSON.parse(options.body).send) return real(url, options);
  window.asked.push(JSON.parse(options.body)); return Promise.resolve(new Response(JSON.stringify({ sent: window.asked.length > 1 }))); }; })()`);
await ev(`document.querySelector('#crashed textarea').value = 'Upgrade'`);
await click('#crashed .primary');
T('Ohne Internet: Hinweis', await until(async () => /Internet|online/.test(await text('#crashed .feedback-note')), 5000), await text('#crashed .feedback-note'));
T('Bleibt offen', await isOpen());
await shot('ohne_internet');
await click('#crashed .primary');
T('Gesendet', await until(async () => !(await isOpen()), 5000));
T('Text geht mit', (await ev(`window.asked[1].text`)) === 'Upgrade', await ev(`window.asked`));

// Der Server hat davon nichts gehört und fragt deshalb wieder. Diesmal: nein danke
await reloaded(() => ev(`location.reload()`));
T('Fragt noch einmal', await until(isOpen, 10000));
await click('#crashed [data-no]');
T('Nicht senden schließt', await until(async () => !(await isOpen()), 5000));
T('Bericht gelöscht', !kept());
await reloaded(() => ev(`location.reload()`));
await sleep(800);
T('Fragt nicht mehr', !(await isOpen()));

// Ein Fehler in der Oberfläche wird aufgeschrieben, stört aber niemanden beim Spielen
await ev(`dispatchEvent(new ErrorEvent('error', { error: new TypeError('Probe in der Seite') }))`);
await ev(`dispatchEvent(new ErrorEvent('error', { error: new TypeError('Failed to fetch') }))`);
T('Fehler der Oberfläche gemerkt', await until(() => kept().includes('Probe in der Seite'), 5000), kept());
T('Abgebrochene Anfragen zählen nicht', !kept().includes('Failed to fetch'), kept());
T('Kein Fenster mitten im Spiel', !(await isOpen()));
await close();
