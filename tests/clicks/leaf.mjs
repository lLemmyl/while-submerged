// Klicktest: Umblättern wie im Buch. Die ganze Seite dreht sich, darunter geht es sofort weiter, und nichts bleibt liegen.
// node tests/clicks/leaf.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, ev, click, shot, close } = await open({ name: `leaf_${lang}_${size}`, lang, mission: 'every_row', speed: '1', size, minutes: 5 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const still = (on) => ev(`(() => { const s = document.querySelector('#still'); s.checked = ${on}; s.onchange(); })()`), flying = () => ev(`document.querySelectorAll('.leaf').length`), landed = () => until(async () => (await flying()) === 0, 8000);
/** Klickt und hält das Blatt mitten im Flug an: Wie weit ist es umgelegt, wie hoch, was steht darauf */
const midway = (press, box, at = 300) => ev(`(() => { ${press}; const stage = document.querySelector('.leaf'); if (!stage) return null;
  const moves = document.getAnimations().filter((a) => a.effect.target.closest?.('.leaf')); for (const a of moves) { a.pause(); a.currentTime = ${at}; }
  const page = document.querySelector('${box} .folio'), r = page.getBoundingClientRect(), turned = stage.querySelectorAll('.turned');
  return { sheets: turned.length, high: stage.offsetHeight - page.offsetHeight, wide: stage.offsetWidth - page.offsetWidth, pulled: (r.right - turned[0].getBoundingClientRect().left) / r.width, took: Number(stage.dataset.took), ids: stage.querySelectorAll('[id], [tabindex="0"]').length, inert: stage.inert && stage.ariaHidden === 'true' }; })()`);
const go = () => ev(`document.getAnimations().filter((a) => a.playState === 'paused').forEach((a) => a.play())`);
const good = (m) => m && m.sheets === 1 && m.pulled > 0.1 && m.took < 400 && m.high === 0 && m.wide === 0 && m.ids === 0 && m.inert;
/** Alles Bedienbare im Fenster liegt frei, auch während das Blatt fliegt */
const free = (selector) => ev(`[...document.querySelectorAll('${selector}')].filter((n) => !n.closest('.leaf') && n.checkVisibility() && !n.disabled).filter((n) => { const r = n.getBoundingClientRect(); return !n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }).map((n) => n.textContent)`);
/** Erst messen, wenn das Fenster ganz aufgegangen ist, das dauert ohne Grafikkarte länger */
const box = async (id) => { await until(() => ev(`!document.querySelector('${id}').getAnimations().some((a) => a.playState === 'running')`), 8000); return ev(`(() => { const r = document.querySelector('${id}').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); })()`); };

await click('#play');
await until(() => ev(`document.querySelector('#concept').open`), 15000);
await sleep(800);
await still(false);   // auf GitHub sind die Animationen von Windows aus
// --- Erklärung
const first = await box('#concept'), next = `document.querySelector('#concept .primary').click()`, words = () => ev(`document.querySelector('#concept .concept-body').textContent`), one = await words();
let m = await midway(next, '#concept');
T('Erklärung: Die ganze Seite dreht sich', good(m), m);
T('Der neue Text steht schon da', (await words()) !== one);
T('Knöpfe sind sofort frei', !(await free('#concept button')).length, await free('#concept button'));
await shot('erklaerung');
await go(); T('Nichts bleibt liegen', await landed());
T('Das Fenster bleibt gleich groß', (await box('#concept')) === first, [first, await box('#concept')]);
m = await midway(`document.querySelector('#concept [data-back]').click()`, '#concept', 200);
T('Zurück legt sich die Seite wieder darüber', good(m), m);
await go(); await landed();
T('Wieder am Anfang', (await words()) === one);
// --- Handbuch
await ev(`document.querySelector('#concept').close()`);
await sleep(300);
await click('#open-handbook');
T('Der Einband schwingt auf', await ev(`Boolean(document.querySelector('#handbook > .cover'))`));
T('Unter dem Einband lässt sich schon klicken', !(await free('#handbook .close')).length);
T('Einband weg', await until(() => ev(`!document.querySelector('.cover')`), 5000));
const part = (n) => `document.querySelectorAll('#handbook nav button')[${n}].click()`, title = () => ev(`document.querySelector('#handbook article h2').textContent`), names = await ev(`[...document.querySelectorAll('#handbook nav button')].map((b) => b.textContent)`);
await ev(part(4)); await landed();
m = await midway(part(5), '#handbook');
T('Handbuch: Die ganze Seite dreht sich', good(m), m);
await shot('handbuch');
await go(); await landed();
const many = await ev(`(async () => { let most = 0, slow = 0; for (let i = 6; i < 14; i++) { const t = performance.now(); document.querySelectorAll('#handbook nav button')[i].click(); slow = Math.max(slow, performance.now() - t); most = Math.max(most, document.querySelectorAll('.leaf').length); await new Promise((r) => setTimeout(r, 60)); } return [most, Math.round(slow)]; })()`);
T('Schnell hintereinander fliegen ein paar Blätter zugleich', many[0] >= 1 && many[0] <= 4, many);
T('Man landet auf der zuletzt gewählten Seite', (await title()).includes(names[13].replace(/^\d+\. /, '')), [await title(), names[13]]);
T('Danach liegt nichts mehr', await landed());
await ev(`${part(8)}; ${part(3)}`); await landed();
T('Vor und gleich wieder zurück', (await title()).includes(names[3].replace(/^\d+\. /, '')), [await title(), names[3]]);
await ev(part(12)); await landed();
T('Jede Seite beginnt oben', (await ev(`document.querySelector('#handbook article').scrollTop + document.querySelector('#handbook article').scrollLeft`)) === 0);
await click('#handbook .close');
T('Zu ist sofort zu', await ev(`document.querySelector('#handbook').hidden && document.querySelector('#handbook').classList.contains('closing')`));
await click('#open-handbook');   // noch bevor der Einband ganz zu ist
T('Gleich wieder auf', await until(() => ev(`(() => { const b = document.querySelector('#handbook'), s = getComputedStyle(b); return !b.hidden && !b.classList.contains('closing') && s.opacity === '1' && s.transform === 'none' && !document.querySelector('.cover'); })()`), 6000));
await click('#handbook .close');
T('Zugeklappt ist es weg', await until(() => ev(`getComputedStyle(document.querySelector('#handbook')).display === 'none' && !document.querySelector('.cover')`), 4000));
// Meldet sich das Ende des Aufschlagens verspätet, klappt das Buch trotzdem ordentlich zu
T('Verspätetes Ende stört nicht', await ev(`(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), animate = Element.prototype.animate; let late = null;
  Element.prototype.animate = function (...a) { const m = animate.apply(this, a); if (this.matches('.cover')) Object.defineProperty(m, 'onfinish', { set: (f) => { late = f; } }); return m; };
  document.querySelector('#open-handbook').click(); await wait(1400); Element.prototype.animate = animate; if (!late) return 'nichts';
  document.querySelector('#handbook .close').click(); late(); const during = document.querySelector('#handbook').classList.contains('closing');
  await wait(1500); return during && !document.querySelector('.cover') && getComputedStyle(document.querySelector('#handbook')).display === 'none' || 'hängt';
})()`) === true);
// --- Rätsel
await ev(`document.querySelector('#open-riddles').click()`);
if (await until(() => ev(`document.querySelector('#riddles').open`), 5000)) {
  await sleep(800);
  const at = await box('#riddles'), step = (name) => `document.querySelector('#riddles [data-${name}]').click()`, forward = await ev(`!document.querySelector('#riddles [data-next]').disabled`);
  m = await midway(step(forward ? 'next' : 'back'), '#riddles');
  T('Rätsel: Die ganze Seite dreht sich', good(m), m);
  T('Karten liegen sofort frei', !(await free('#riddles .cards button')).length, await free('#riddles .cards button'));
  await shot('raetsel');
  await go(); await landed();
  T('Das Rätselfenster bleibt gleich groß', (await box('#riddles')) === at, [at, await box('#riddles')]);
} else bad('Rätsel gehen nicht auf');
await ev(`document.querySelector('#riddles').close()`);
// --- Weniger Bewegung
await still(true);
await ev(`document.querySelector('#open-handbook').click()`);
T('Weniger Bewegung: kein Einband', !(await ev(`Boolean(document.querySelector('.cover'))`)));
await ev(part(6));
T('Weniger Bewegung: kein Blatt, aber die neue Seite', (await flying()) === 0 && (await title()).includes(names[6].replace(/^\d+\. /, '')));
await still(false);
close();
