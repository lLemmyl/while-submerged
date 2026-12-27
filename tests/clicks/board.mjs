// Klicktest: Die Schalttafel mit den Upgrades. Mausrad holt heran, worauf man zeigt, Ziehen verschiebt, ein Klick bleibt ein Klick, auch mit Fingern und Tasten.
// node tests/clicks/board.mjs de|en [GRÖSSE]
import { open, sleep, until } from './browser.mjs';

const lang = process.argv[2] ?? 'de', size = process.argv[3] ?? '1400x850';
const { say, bad, command, ev, api, click, shot, close } = await open({ name: `board_${lang}_${size}`, lang, mission: 'mussel_bed', speed: '1', size, minutes: process.env.NO_GPU ? 14 : 5 });
const T = (name, okay, info = '') => (okay ? say('ok', name) : bad(name, '>>', JSON.stringify(info)));
const mouse = (type, x, y, more = {}) => command('Input.dispatchMouseEvent', { type, x, y, ...more });
const CODES = { Tab: 9, ArrowRight: 39, '+': 187, '0': 48 }, key = async (name) => { for (const type of ['keyDown', 'keyUp']) await command('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: CODES[name] }); };
const levels = async () => JSON.stringify((await api('poke', { code: 'out = dict(world.levels)' })) ?? null);
const touch = (type, ...points) => command('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
const wheel = async (x, y, deltaY, times = 1) => { for (let i = 0; i < times; i++) { await mouse('mouseWheel', x, y, { deltaX: 0, deltaY }); await sleep(30); } };
/** Wo die Tafel liegt: linke obere Ecke, Maßstab, dazu das Fenster und das Raster der Kacheln */
const where = () => ev(`(() => { const t = document.querySelector('#tree'), v = document.querySelector('.tree-scroll'), a = t.getBoundingClientRect(), b = v.getBoundingClientRect(), s = getComputedStyle(v);
  return { x: a.left, y: a.top, w: a.width, h: a.height, z: a.width / t.offsetWidth, L: b.left + v.clientLeft, T: b.top + v.clientTop, W: v.clientWidth, H: v.clientHeight, tile: parseFloat(s.backgroundSize), bx: parseFloat(s.backgroundPosition), scroll: v.scrollLeft + v.scrollTop }; })()`);
const rest = async () => { let last = '', now, same = 0; await until(async () => { now = JSON.stringify(await where()); same = now === last && !(await ev(`document.querySelector('.tree-scroll').classList.contains('moving')`)) ? same + 1 : 0; last = now; return same > 2; }, 9000, 120); return JSON.parse(now); };
const drag = async (x, y, dx, dy, hold = true) => { await mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 }); for (let i = 1; i <= 8; i++) { await mouse('mouseMoved', x + dx * i / 8, y + dy * i / 8, { button: 'left', buttons: 1 }); await sleep(16); } if (hold) await sleep(150); await mouse('mouseReleased', x + dx, y + dy, { button: 'left', buttons: 0, clickCount: 1 }); };
/** Ein Punkt im Fenster, an dem kein Teil liegt */
const gap = () => ev(`(() => { const v = document.querySelector('.tree-scroll').getBoundingClientRect(); for (let y = v.top + 40; y < v.bottom - 40; y += 9) for (let x = v.left + 40; x < v.right - 40; x += 9) if (document.elementFromPoint(x, y)?.matches('.tree-scroll, #tree')) return [x, y]; })()`);
const near = (a, b, d = 1.5) => Math.abs(a - b) <= d;

await click('#play'); await until(() => ev(`!document.body.classList.contains('menu')`), 15000);
await ev(`setInterval(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }, 200), true`);
await sleep(3000);   // das Pult fährt erst herein
await api('poke', { code: "from game import developer as D\nfor k, v in (('size', 2), ('speed', 1)): D.level(world, k, v)\nout = 1" });
await click('#open-upgrades'); await sleep(300); await until(() => ev(`document.querySelector('#upgrades').getAnimations().length === 0`), 9000); await sleep(200);
const start = await rest(), mx = start.L + start.W * 0.7, my = start.T + start.H * 0.4;
T('Raster sitzt', near(start.bx, start.x - start.L) && near(start.tile, 160 * start.z), start);

// Mausrad: Was unter der Maus liegt, bleibt dort
await wheel(mx, my, -120, 4);
let now = await rest();
T('Mausrad holt heran', now.z > start.z * 1.5, [start.z, now.z]);
T('Der Punkt unter der Maus bleibt', near((mx - start.x) / start.z, (mx - now.x) / now.z, 2) && near((my - start.y) / start.z, (my - now.y) / now.z, 2), [start, now]);
T('Kacheln wachsen mit', near(now.tile, 160 * now.z) && near(now.bx, now.x - now.L), now);
await shot('nah');
await wheel(mx, my, -120, 20);
T('Irgendwann ist Schluss', near((await rest()).z, 2, 0.01), await where());
await wheel(mx, my, 120, 40);
now = await rest();
T('Ganz weit weg ist alles zu sehen', now.x >= now.L && now.x + now.w <= now.L + now.W + 1 && now.y >= now.T && now.y + now.h <= now.T + now.H + 1, now);
await shot('weit');

// Doppelklick auf eine freie Stelle: der gewohnte Blick
const twice = async () => { const [x, y] = await gap(); for (const clickCount of [1, 2]) { await mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount }); await mouse('mouseReleased', x, y, { button: 'left', clickCount }); } return rest(); };
now = await twice();
T('Doppelklick stellt zurück', near(now.z, start.z, 0.01) && near(now.x, start.x, 3) && near(now.y, start.y, 3), [start, now]);

// Ziehen, auch mitten auf einem Teil und sogar auf einem Knopf
await wheel(mx, my, -120, start.W > 600 ? 3 : 1); await rest();
const picked = () => ev(`document.querySelector('.node.picked h3').textContent`), had = await levels(), was = await picked();
const spot = await ev(`(() => { const v = document.querySelector('.tree-scroll').getBoundingClientRect(); for (const n of document.querySelectorAll('.node:not(.picked)')) { const r = n.querySelector('.bay').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (n.contains(document.elementFromPoint(x, y))) return [x, y, n.querySelector('h3').textContent]; } })()`);
let old = await where();
const dx = spot[0] > start.L + start.W / 2 ? -130 : 130, dy = spot[1] > start.T + start.H / 2 ? -70 : 70;   // zur Mitte hin, damit die Maus über der Tafel bleibt
await drag(spot[0], spot[1], dx, dy); now = await rest();
T('Ziehen verschiebt genau mit der Maus', near(now.x - old.x, dx, 2) && near(now.y - old.y, dy, 2), [now.x - old.x, now.y - old.y]);
T('Ziehen wählt nichts aus', await picked() === was, [was, await picked()]);
await drag(spot[0] + dx, spot[1] + dy, -dx, -dy); await rest();
await mouse('mousePressed', spot[0], spot[1], { button: 'left', buttons: 1, clickCount: 1 }); await mouse('mouseReleased', spot[0], spot[1], { button: 'left', clickCount: 1 }); await until(async () => await picked() === spot[2], 3000);
T('Ein Klick wählt weiter aus', await picked() === spot[2], [spot[2], await picked()]);
old = await where();
await drag(mx, my, -160, 0, false); now = await rest();
if (!process.env.NO_GPU) T('Mit Schwung rollt sie aus', now.x - old.x < -168, now.x - old.x);   // ohne Grafikkarte kommen die Bewegungen zu selten an
for (let i = 0; i < 6; i++) await drag(mx - 200, my, 380, 160, false);
now = await rest();
T('Sie geht nie verloren', now.x <= now.L + now.W / 2 + 2 && now.y <= now.T + now.H / 2 + 2, now);
await shot('rand');

// Tasten und Tabulator
await twice();
await ev(`document.activeElement?.blur()`);
old = await where(); await key('+'); now = await rest(); T('Plus holt heran', now.z > old.z * 1.1, [old.z, now.z]);
await key('+'); await key('+'); old = await rest(); await key('ArrowRight'); now = await rest(); T('Pfeil verschiebt', near(now.x - old.x, -130, 2), now.x - old.x);
await key('0'); now = await rest(); T('0 stellt zurück', near(now.z, start.z, 0.01), now.z);
for (let i = 0; i < 4; i++) await key('+');
await rest();
let lost = [];
await ev(`document.querySelector('#lamp-test').focus()`);
for (let i = 0; i < 14; i++) { await key('Tab'); await rest(); const r = await ev(`(() => { const n = document.activeElement.closest('.node'); if (!n) return null; const r = document.activeElement.getBoundingClientRect(), v = document.querySelector('.tree-scroll').getBoundingClientRect(); return r.left >= v.left && r.right <= v.right && r.top >= v.top && r.bottom <= v.bottom ? null : n.querySelector('h3').textContent; })()`); if (r) lost.push(r); }
T('Mit Tab sieht man immer, wo man ist', !lost.length, lost);
T('Der Browser verschiebt nichts von selbst', (await where()).scroll === 0);

// Finger
await key('0'); await rest();
await command('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
old = await where();
await touch('touchStart', [mx - 60, my], [mx + 60, my]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [mx - 60 - i * 8, my], [mx + 60 + i * 8, my]); await sleep(16); } await touch('touchEnd');
now = await rest(); T('Zwei Finger holen heran', now.z > old.z * 1.6 && near((mx - old.x) / old.z, (mx - now.x) / now.z, 6), [old, now]);
await touch('touchStart', [mx, my]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [mx + i * 12, my + i * 5]); await sleep(16); } await sleep(150); await touch('touchEnd');
old = now; now = await rest(); T('Ein Finger verschiebt', now.x - old.x > 80 && now.y - old.y > 25, [now.x - old.x, now.y - old.y]);
await command('Emulation.setTouchEmulationEnabled', { enabled: false });

// Lampentest, und wie flüssig es läuft
await key('0'); await rest();
const green = ev(`(async () => { document.querySelector('#lamp-test').click(); await new Promise(requestAnimationFrame); return [...document.querySelectorAll('.node .pips i')].filter((n) => n.checkVisibility()).every((n) => getComputedStyle(n).backgroundImage.includes('bulb-green')); })()`);
await shot('lampen'); T('Lampentest zündet alle', await green);
T('und geht wieder aus', await until(() => ev(`!document.querySelector('#tree').classList.contains('testing')`), 5000));
await ev(`window.F = [], (function f(t) { F.push(t); if (F.length < 400) requestAnimationFrame(f); })(performance.now()), true`);
for (let i = 0; i < 6; i++) { await wheel(mx, my, -120, 4); await wheel(mx, my, 120, 4); await drag(mx, my, i % 2 ? 200 : -200, 60, false); }
const steps = await ev(`F.slice(1).map((t, i) => t - F[i]).sort((a, b) => a - b)`);
say('Bilder beim Bewegen: Mitte', steps[steps.length >> 1]?.toFixed(1), 'ms, langsamste 5 %', steps[Math.floor(steps.length * 0.95)]?.toFixed(1), 'ms');
T('Der Kauf blieb aus', await levels() === had);
// Beim nächsten Öffnen ist wieder der gewohnte Blick da
await click('#upgrades .close'); await sleep(200); await click('#open-upgrades'); await sleep(300); await until(() => ev(`document.querySelector('#upgrades').getAnimations().length === 0`), 9000); now = await rest();
T('Neu geöffnet: gewohnter Blick', near(now.z, start.z, 0.01), now.z);
close();
