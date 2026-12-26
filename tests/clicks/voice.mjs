// Klicktest: Schrift für Legasthenie und Vorlesen. Die Stimme ist nachgestellt, denn Testrechner haben oft keine.
// node tests/clicks/voice.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, click, command, shot, reloaded, close } = await open({ name: `voice_${lang}_${size}`, lang, mission: 'either', speed: '4', size, minutes: 4 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const seen = selector => ev(`Boolean(document.querySelector(${JSON.stringify(selector)})?.checkVisibility())`);
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const choose = (selector, value) => ev(`(() => { const n = document.querySelector(${JSON.stringify(selector)}); n.value = ${JSON.stringify(value)}; n.onchange({ target: n }); })()`);
const shut = async () => { for (const type of ['keyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await until(() => ev(`document.querySelector('#menu').hidden`), 3000); };   // auf kleinen Fenstern liegt das Menü über seinem Knopf
const wanted = lang === 'de' ? 'de-DE' : 'en-US';
say('Echte Stimmen hier:', await ev(`new Promise((done) => setTimeout(() => done(speechSynthesis.getVoices().filter((v) => v.localService).map((v) => v.name).join(', ') || 'keine'), 500))`));

await command('Page.enable');
await command('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.spoken = []; window.cancelled = 0; window.voices = [{ name: 'Netz', lang: '${wanted}', localService: false, default: true }, { name: 'Fremd', lang: 'fr-FR', localService: true }];
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  Object.defineProperty(window, 'speechSynthesis', { value: Object.assign(new EventTarget(), { getVoices: () => window.voices, speak: (u) => { window.spoken.push(u); window.talk(u); }, cancel: () => { window.cancelled++; } }) });
  // Spricht jedes Stück in einem Augenblick zu Ende, mit window.hold bleibt es beim ersten Wort stehen
  window.hold = false;
  window.talk = (u) => setTimeout(() => { u.onstart?.({}); if (window.hold) return; u.onboundary?.({ charIndex: u.text.length - 1 }); u.onend?.({ type: 'end' }); }, 5);` });
await reloaded(() => ev(`location.reload()`));
await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 4000);
T('Ohne Einstellung kein Knopf', !(await ev(`[...document.querySelectorAll('[data-read]')].some((n) => n.checkVisibility())`)));
await ev(`document.querySelector('#concept').close()`);

// --- Ohne passende Stimme auf dem Gerät: ein Hinweis statt eines toten Knopfs, und nie eine Stimme aus dem Internet
await click('#open-menu');
await ev(`document.querySelector('#read').scrollIntoView({ block: 'center' })`);
await click('#read');
T('Hinweis ohne Stimme', /Windows/.test(await text('#read-note')), await text('#read-note'));
T('Kein toter Knopf', !(await seen('#mission [data-read]')));
await shot('ohne_stimme');
await ev(`window.voices.push({ name: 'Hier', lang: '${wanted}', localService: true }); speechSynthesis.dispatchEvent(new Event('voiceschanged'))`);
T('Hinweis weg, sobald es eine gibt', !(await seen('#read-note')));

await shut();

// --- Mission vorlesen
T('Knopf auf der Karte', await until(() => seen('#mission [data-read]'), 3000));
await click('#mission [data-read]');
const quiet = () => until(() => ev(`!document.querySelector('[data-read][aria-pressed=true], #sample[aria-pressed=true]')`), 20000);
T('Liest von selbst zu Ende', await quiet());
const first = await ev(`window.spoken.map((u) => u.text)`);
T('Liest Titel und Aufgabe', first[0] === (await text('#mission h2')) && first.length >= 2, first);
T('Stimme vom Gerät', await ev(`window.spoken.every((u) => u.voice.name === 'Hier')`));
await ev(`window.hold = true; window.spoken.length = window.cancelled = 0`);
await click('#mission [data-read]');
const marked = () => ev(`[...(CSS.highlights.get('spoken') ?? [])].map(String).join('')`);
T('Der gelesene Satz ist markiert', await until(async () => (await marked()) === (await text('#mission h2')), 3000), await marked());
T('Knopf heißt Stopp', (await text('#mission [data-read]')) === (lang === 'de' ? 'Stopp' : 'Stop'));
await shot('karte');
await click('#mission [data-read]');
T('Stopp hält an', (await ev(`window.cancelled`)) === 1 && !(await marked()) && /Vorlesen|Read aloud/.test(await text('#mission [data-read]')));
await ev(`window.hold = false`);
await click('#mission [data-read]');
await quiet();
T('Nach dem Ende wieder bereit', /Vorlesen|Read aloud/.test(await text('#mission [data-read]')));

// --- Stimme und Tempo
await click('#open-menu');
T('Eine einzige Stimme braucht keine Wahl', (await seen('#sample')) && !(await seen('#voice')));
await ev(`window.voices.push({ name: 'Microsoft ${lang === 'de' ? 'Katja' : 'Zira'} - X (Y)', lang: '${wanted}', localService: true }); speechSynthesis.dispatchEvent(new Event('voiceschanged'))`);
T('Die natürlichere steht vorn', await ev(`/^(Katja|Zira), /.test(document.querySelector('#voice').selectedOptions[0].text) && document.querySelector('#voice').options.length === 2`), await ev(`document.querySelector('#voice').innerText`));
await ev(`document.querySelector('#voice').scrollIntoView({ block: 'center' }); window.spoken.length = 0`);
await choose('#voice', 'Hier');
await choose('#read-pace', '1.5');
await quiet();
T('Hörprobe mit gewählter Stimme und Tempo', await ev(`window.spoken.length >= 2 && window.spoken.at(-1).voice.name === 'Hier' && window.spoken.at(-1).rate > 1.3`));
T('Befehle ausgesprochen', await ev(`/can collect/.test(window.spoken.at(-1).text) && /Item ore/.test(window.spoken.at(-1).text)`), await ev(`window.spoken.at(-1).text`));
await shot('stimme');
await click('#more-voices');
T('Erklärt, wie man eine bessere bekommt', /Windows/.test(await text('#dialog p')), await text('#dialog p'));
await shot('bessere_stimme');
await ev(`document.querySelector('#dialog').close()`);
await shut();

// --- Erklärung: ohne Code, und Weiterblättern beendet das Vorlesen
await click('#mission-news');
await until(() => ev(`document.querySelector('#concept').open`), 4000);
await ev(`window.spoken.length = 0`);
await click('#concept [data-read]');
await quiet();
const page = await ev(`window.spoken.map((u) => u.text)`), code = (await text('#concept pre')).split('\n')[0].trim();
T('Liest die Erklärung', page.length >= 3 && page[0].length > 0, page);
T('Kein Code dabei', !code || !page.includes(code), [code, page]);
await shot('erklaerung');
await ev(`window.hold = true`);
await click('#concept [data-read]');
await shot('erklaerung_markiert');
await click('#concept .primary');
T('Weiter beendet das Vorlesen', await until(async () => !(await ev(`document.querySelector('#concept [data-read]').ariaPressed === 'true'`)), 3000));
await ev(`document.querySelector('#concept').open && document.querySelector('#concept').close(); window.hold = false`);

// --- Hilfe
await click('#open-coach');
await until(() => seen('.coach-body p, .coach-body li'), 15000);
await ev(`window.spoken.length = 0`);
await click('#coach [data-read]');
const said = () => ev(`window.spoken.map((u) => u.text).filter((t) => t.length > 20)`);
await until(async () => (await said()).length > 0, 8000);
await quiet();
const help = await said();
T('Liest die Hilfe, nichts doppelt', help.length > 0 && new Set(help).size === help.length, help);
await shot('hilfe');
await click('#open-coach');

// --- Schrift
await click('#open-menu');
await choose('#font', 'dyslexic');
await sleep(300);
T('Schrift geladen', await until(() => ev(`document.fonts.check('16px "Submerged Readable"') && getComputedStyle(document.querySelector('#mission p')).fontFamily.includes('Submerged Readable')`), 5000));
await shot('schrift_menue');
T('Menü passt', await ev(`(() => { const m = document.querySelector('#menu'); return m.scrollWidth - m.clientWidth <= 1; })()`));

await shut();
T('Karte und Leiste passen', await ev(`[...document.querySelectorAll('#panel, #mission, .top, .controls')].every((n) => n.scrollWidth - n.clientWidth <= 1)`),
  await ev(`[...document.querySelectorAll('#panel, #mission, .top, .controls')].map((n) => [n.id || n.className, n.scrollWidth - n.clientWidth])`));
await shot('schrift');
await click('#mission-news');
await sleep(500);
await shot('schrift_erklaerung');
await ev(`document.querySelector('#concept').close()`);
await reloaded(() => ev(`location.reload()`));
T('Bleibt nach dem Neustart', await until(() => ev(`document.documentElement.dataset.font === 'dyslexic' && document.querySelector('#read').checked && document.querySelector('#read-pace').value === '1.5'`), 5000));
await close();
