// Gemeinsames Werkzeug der Punkt-für-Punkt-Prüfung. Jeder Punkt der Testliste bekommt eine Zeile in tests/results/self_NAME/punkte.jsonl
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, sleep, until } from '../browser.mjs';
export { sleep, until };
const HERE = path.dirname(fileURLToPath(import.meta.url)), POINTS = JSON.parse(fs.readFileSync(path.join(HERE, 'points.json'), 'utf8'));
const CODES = { F1: 112, F2: 113, F5: 116, F9: 120, F10: 121, Escape: 27, Enter: 13, Tab: 9, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Backspace: 8, End: 35, Home: 36, ' ': 32 };
export async function begin(name, { calm: quiet = true, ...options } = {}) {
  const t = await open({ name: `self_${name}`, lang: 'de', speed: '2', minutes: 14, ...options });
  const { ev, command, click, reloaded, say, bad } = t, file = path.join(HERE, '../../results', `self_${name}`, 'punkte.jsonl');
  /** Ein Punkt der Liste. wo ohne „›“ am Anfang: genau wie in der Liste */
  const P = (wo, ok, proof = '') => {
    if (!POINTS[wo]) return bad('Diesen Punkt gibt es nicht:', wo);
    const text = typeof proof === 'string' ? proof : JSON.stringify(proof);
    fs.appendFileSync(file, JSON.stringify({ k: POINTS[wo], wo, ok: Boolean(ok), nachweis: text }) + '\n');
    return ok ? say('ok', wo) : bad(wo, '>>', text);
  };
  const vis = (s) => ev(`(()=>{const n=document.querySelector(${JSON.stringify(s)});return !!n&&!n.hidden&&n.getClientRects().length>0&&(n.tagName!=='DIALOG'||n.open)})()`);
  const text = (s) => ev(`(n => n && n.getClientRects().length ? n.innerText : '')(document.querySelector(${JSON.stringify(s)}))`);
  const rect = (s) => ev(`(()=>{const r=document.querySelector(${JSON.stringify(s)}).getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()`);
  /** m: 2 Strg, 8 Umschalt, 1 Alt */
  const key = async (k, m = 0, repeat = false) => {
    const one = k.length === 1, code = one ? /[a-z]/i.test(k) ? `Key${k.toUpperCase()}` : /\d/.test(k) ? `Digit${k}` : k === ' ' ? 'Space' : '' : k;
    const words = m & 2 ? {} : one ? { text: k } : k === 'Enter' ? { text: '\r' } : {};
    await command('Input.dispatchKeyEvent', { type: words.text ? 'keyDown' : 'rawKeyDown', key: k, code, windowsVirtualKeyCode: CODES[k] ?? k.toUpperCase().charCodeAt(0), modifiers: m, autoRepeat: repeat, ...words });
    await command('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: CODES[k] ?? k.toUpperCase().charCodeAt(0), modifiers: m });
    await sleep(120);
  };
  /** Tippt wie ein Mensch, Zeichen für Zeichen */
  const write = async (words) => { for (const c of words) { if (c === '\n') await key('Enter'); else await command('Input.dispatchKeyEvent', { type: 'keyDown', key: c, text: c, unmodifiedText: c }), await command('Input.dispatchKeyEvent', { type: 'keyUp', key: c }); await sleep(25); } };
  const tag = (root, words) => ev(`(()=>{document.querySelectorAll('[data-hit]').forEach(n=>n.removeAttribute('data-hit'));const n=[...document.querySelectorAll(${JSON.stringify(root)})].find(n=>n.innerText?.includes(${JSON.stringify(words)})&&n.getClientRects().length);n?.setAttribute('data-hit','');return Boolean(n)})()`);
  const press = async (root, words) => { if (!(await tag(root, words))) { bad('Knopf fehlt:', root, words); return false; } const r = await click('[data-hit]'); await sleep(300); return r; };
  const mouse = (type, x, y, buttons = 0, count = 1, more = {}) => command('Input.dispatchMouseEvent', { type, x, y, button: buttons || type !== 'mouseMoved' ? 'left' : 'none', buttons, clickCount: count, ...more });
  const hover = async (s) => { const [x, y, w, h] = typeof s === 'string' ? await rect(s) : [...s, 0, 0]; await mouse('mouseMoved', x + w / 2 - 3, y + h / 2); await sleep(60); await mouse('mouseMoved', x + w / 2, y + h / 2); await sleep(450); };
  const double = async (s) => { const [x, y, w, h] = await rect(s); for (const n of [1, 2]) { await mouse('mousePressed', x + w / 2, y + h / 2, 1, n); await mouse('mouseReleased', x + w / 2, y + h / 2, 0, n); } await sleep(300); };
  const drag = async (s, dx, dy) => { const [x, y, w, h] = await rect(s), a = x + w / 2, b = y + h / 2; await mouse('mousePressed', a, b, 1); for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', a + dx * i / 6, b + dy * i / 6, 1); await sleep(30); } await mouse('mouseReleased', a + dx, b + dy, 0); await sleep(350); };
  const calm = () => ev(`(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.querySelector('#tour:not([hidden]) .primary')?.click(); for (const id of ['#menu']) document.querySelector(id).hidden = true; for (const id of ['#upgrades', '#handbook', '#coach']) if (!document.querySelector(id).hidden) document.querySelector(id + ' .close').click(); })()`);
  /** Wartet, bis die Erklärung von selbst aufgeht, und schließt sie */
  const explained = async (ms = 9000) => { const came = await until(() => ev(`document.querySelector('#concept').open`), ms); await calm(); await sleep(250); return came; };
  const code = () => ev(`[...document.querySelectorAll('.cm-content .cm-line')].map(n=>n.textContent).join('\\n')`);
  const output = () => text('.console:not([hidden])');
  const status = () => text('#status');
  const stop = async () => { await t.api('stop', {}); await until(async () => (await ev(`document.querySelector('#stop').disabled`)), 8000); };
  /** Neues Programm in den Editor, dann F5 */
  const run = async (source) => { await stop(); await ev(`document.querySelectorAll('.console').forEach(n=>n.replaceChildren())`); await t.type(source); await sleep(500); await ev(`document.querySelector('.cm-content').focus()`); await key('F5'); await sleep(400); };
  const watchToasts = () => ev(`(() => { window.toasts = []; if (window.watching) return; window.watching = 1; new MutationObserver(() => { const t = document.querySelector('#toast'); if (t.childElementCount) window.toasts.push({ at: performance.now(), text: [...t.children].map((n) => n.textContent || n.className?.baseVal || '') }); }).observe(document.querySelector('#toast'), { childList: true }); })()`);
  const toast = (words, ms = 10000) => until(() => ev(`window.toasts.find((t) => t.text.join(' | ').includes(${JSON.stringify(words)}))?.text`), ms);
  const dialog = () => ev(`(d => d.open ? { title: d.querySelector('h2').textContent, text: d.querySelector('p').textContent, ok: d.querySelector('.primary').textContent, no: d.querySelector('[data-cancel]').hidden ? null : d.querySelector('[data-cancel]').textContent, focus: document.activeElement?.textContent } : null)(document.querySelector('#dialog'))`);
  const choose = (s, value) => ev(`(() => { const n = document.querySelector(${JSON.stringify(s)}); if (n.type === 'checkbox') { if (n.checked !== ${JSON.stringify(value)}) n.click(); } else { n.value = ${JSON.stringify(value)}; n.dispatchEvent(new Event('change', { bubbles: true })); } })()`);
  const enter = async () => {
    await ev(`localStorage.setItem('tour','1');localStorage.setItem('pace','4');localStorage.setItem('quality','low');localStorage.setItem('asked-explain','1')`);
    await reloaded(() => command('Page.reload'));
    await sleep(300);
    if (await vis('#start')) await click('#play');
    await sleep(900);
    await watchToasts();
  };
  if (quiet) { await enter(); await explained(options.mission === undefined ? 9000 : 9000); }
  /** In den Entwicklermodus und zu einer Mission */
  const dev = async (action, value = null, k = null) => t.api('dev', { action, value, key: k });
  const developer = async (on = true) => { await t.api('developer', { on }); await reloaded(() => command('Page.reload')); await sleep(400); if (await vis('#play')) await click('#play'); await sleep(900); await calm(); await watchToasts(); };
  const jump = async (k) => { await ev(`(() => { const s = document.querySelector('#dev select'); s.value = ${JSON.stringify(k)}; s.dispatchEvent(new Event('change')); s.blur(); })()`); await sleep(900); };
  /** Zugriff auf Kamera und Felder, nur zum Nachmessen */
  const seeScene = () => ev(`import('/js/scene.js').then(({ Scene }) => { if (window.peeking) return; window.peeking = 1; const { frame } = Scene.prototype; Scene.prototype.frame = function (...a) { window.sc = this; return frame.apply(this, a); }; })`);
  const reload = async () => { await reloaded(() => command('Page.reload')); await sleep(400); if (await vis('#play')) await click('#play'); await sleep(900); await calm(); await watchToasts(); };
  const pace = (value) => t.api('pace', { value });
  const waitFor = (code, ms = 8000) => until(() => ev(code), ms);
  const vanish = (s, ms = 6000) => until(async () => !(await vis(s)), ms);
  /** Nach unten legen, was am Ende auf der Karte steht: Lösung in die richtige Datei */
  const solution = async () => { const p = await t.api('peek'); return p.solution; };
  return { ...t, seeScene, reload, pace, waitFor, vanish, solution, P, vis, text, rect, key, write, tag, press, mouse, hover, double, drag, calm, explained, code, output, status, stop, run, watchToasts, toast, dialog, choose, enter, dev, developer, jump };
}
