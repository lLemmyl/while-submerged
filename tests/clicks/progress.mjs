// Klicktest: Statistik, Erfolge und Sterne.
// node tests/clicks/progress.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, api, click, type, shot, close } = await open({ name: `progress_${lang}_${size}`, lang, mission: 'repeat', speed: '30', size, minutes: 6 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const text = selector => ev(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
const clear = () => until(() => ev(`(() => { const d = document.querySelector('dialog[open]'); d?.close(); return !d; })()`), 5000);
const opened = selector => until(() => ev(`document.querySelector(${JSON.stringify(selector)}).open`), 5000);
const wide = selector => ev(`(() => { const n = document.querySelector(${JSON.stringify(selector)}); return n.scrollWidth > n.clientWidth + 1; })()`);
// Alle Meldungen oben mitschreiben, sie verschwinden nach fünf Sekunden
await ev(`(() => { window.toasts = []; new MutationObserver(() => window.toasts.push(document.querySelector('#toast').textContent)).observe(document.querySelector('#toast'), { childList: true }); })()`);
const toast = pattern => until(() => ev(`window.toasts.some((t) => ${pattern}.test(t))`), 20000);

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 6000);
await clear();
const first = (await api('peek')).mission, solution = (await api('peek')).solution;

// --- Mission ohne Hilfe: beide Sterne
await type(solution);
await click('#run');
T('Mission geschafft', await until(async () => (await api('peek')).mission > first, 30000));
T('Meldung nennt beide Sterne', await toast(lang === 'de' ? '/★ Selbst gelöst\\s+★ Kurz gefasst/' : '/★ Solved on your own\\s+★ Kept short/'), await ev('window.toasts'));
await api('stop');
await until(() => ev(`document.querySelector('#concept').open`), 6000);
await clear();

// --- Lösung angesehen und zu lang: kein Stern
const second = (await api('peek')).mission, longer = (await api('peek')).solution;
await click('#open-coach');
await until(() => ev(`!!document.querySelector('.coach-more .primary')`), 15000);
for (let i = 0; i < 8 && (await ev(`!!document.querySelector('.coach-more .primary')`)); i++) { await click('.coach-more .primary'); await sleep(150); }
await click('#coach .close');
await type(`${longer}\nzusatz = 1\nzusatz = 2`);
await click('#run');
T('Zweite Mission geschafft', await until(async () => (await api('peek')).mission > second, 90000), [await text('#console'), await text('#mission-almost'), await ev('window.toasts')]);
await api('stop');
await until(() => ev(`document.querySelector('#concept').open`), 6000);
await clear();

// --- Fehler beheben: Erfolg
await type('print(1');
await click('#run');
T('Fehler erscheint', await until(async () => /SyntaxError/.test(await text('#console')), 15000), await text('#console'));
await type('print(1)');
await click('#run');
T('Erfolg wird gemeldet', await toast(lang === 'de' ? '/Selbst repariert/' : '/Fixed it myself/'), await ev('window.toasts'));

// --- Sterne in der Liste
await click('#mission-all');
await opened('#missions');
const stars = i => ev(`[...document.querySelectorAll('.missions-list li')].find((r) => r.index === ${i}).querySelector('.stars')?.textContent ?? ''`);
T('Zwei Sterne', /★.*★/.test(await stars(first)), await stars(first));
T('Mit Lösung keiner', /☆.*☆/.test(await stars(second)), await stars(second));
await shot('sterne');
await click('#missions .close');

// --- Statistik
await click('#open-menu');
await shot('menue');
await click('#open-progress');
await opened('#progress');
T('Noch keine Kurve', (await ev(`!document.querySelector('.wait').hidden && !document.querySelector('.chart').checkVisibility()`)) && (await ev(`document.querySelectorAll('.feats li').length`)) >= 15);
await click('#progress .close');
await type('while True:\n    wait(3)\n    collect()');
await click('#run');
await sleep(6000);
await until(async () => (await api('progress')).minutes.length >= 4, 60000);   // auf langsamen Rechnern dauert das
let still = 0;   // die Mission ist damit auch geschafft, die nächste Erklärung kommt manchmal erst ein paar Sekunden später
await until(async () => { still = await ev(`Boolean(document.querySelector('dialog[open]'))`) ? 0 : still + 1; await clear(); return still > (process.env.NO_GPU ? 12 : 5); }, 25000, 300);
await click('#open-menu');
await click('#open-progress');
await opened('#progress');
T('Kurve ist da', (await ev(`document.querySelector('.chart').checkVisibility() && document.querySelector('.chart .line').getAttribute('points').split(' ').length >= 3`)), await text('#progress'));
T('Rekord', /\d/.test(await text('.reading')) && /Knollen|Nodules/.test(await text('.reading')), await text('.reading'));
await ev(`(() => { const s = document.querySelector('.chart svg'), r = s.getBoundingClientRect(); s.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + 3, clientY: r.top + 30, bubbles: true })); })()`);
T('Ablesen', /^(Vor \d+ min|\d+ min ago): [\d.,]+ /.test(await text('.reading')) && !(await ev(`document.querySelector('.dot').hidden`)), await text('.reading'));
T('Nichts zu breit', !(await wide('.progress-body')));
await shot('statistik');
await ev(`document.querySelector('.feats').scrollIntoView()`);
await shot('erfolge');
await click('#progress .close');
await close();
