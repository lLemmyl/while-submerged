// Aussehen der Drohne: was man wählen kann, ab wie vielen Erfolgen es offen ist, und das Fenster dazu.
import { tr } from './lang.js';

const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };

/** Schlüssel: [Farbe, ab so vielen Erfolgen, Name]. Schlüssel nie ändern, sie stehen in Spielständen. */
export const PAINTS = {
  yellow: ['#ffb71c', 0, ['Gelb', 'Yellow']], orange: ['#ff6a3d', 0, ['Orange', 'Orange']], blue: ['#3fb4ff', 0, ['Blau', 'Blue']], green: ['#58d66a', 0, ['Grün', 'Green']],
  violet: ['#a06bff', 3, ['Violett', 'Violet']], pink: ['#ff6fb5', 5, ['Pink', 'Pink']], teal: ['#2fd6c3', 7, ['Türkis', 'Turquoise']], white: ['#f2f2f2', 9, ['Weiß', 'White']],
  red: ['#d4413f', 12, ['Rot', 'Red']], lime: ['#c8e04a', 13, ['Limette', 'Lime']], indigo: ['#6f7dff', 16, ['Indigo', 'Indigo']], copper: ['#b98a5e', 17, ['Kupfer', 'Copper']],
  black: ['#2c3943', 19, ['Schwarz', 'Black']],
};
/** glow: Birne, beam: Lichtkegel, light: was auf den Grund fällt. Alle etwa gleich hell, die Farbe schmückt nur. */
export const LAMPS = {
  warm: ['#ffe2a8', 0, ['Warm', 'Warm'], { glow: [5, 4.4, 3], beam: [1, 0.9, 0.66] }],
  ice: ['#cfeaff', 2, ['Eis', 'Ice'], { glow: [3.2, 4.6, 5], beam: [0.68, 0.9, 1] }],
  mint: ['#c4ffcf', 6, ['Minze', 'Mint'], { glow: [2.6, 5, 3.2], beam: [0.62, 1, 0.7] }],
  rose: ['#ffcfe8', 10, ['Rosé', 'Rose'], { glow: [5, 3, 4.2], beam: [1, 0.66, 0.88] }],
  dusk: ['#d9ccff', 15, ['Dämmerung', 'Dusk'], { glow: [3.8, 3, 5.4], beam: [0.78, 0.68, 1] }],
};
/** Vielecke, je Teil eine Liste von Ecken um seine Mitte herum. Breite und Höhe etwa -1 bis 1. */
const star = Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, r = i % 2 ? 0.42 : 1; return [Math.sin(a) * r, Math.cos(a) * r]; });
const heart = Array.from({ length: 28 }, (_, i) => { const a = i * Math.PI / 14; return [Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]; });
export const STICKERS = {
  none: ['', 0, ['Keiner', 'None'], []],
  star: ['#fff3b8', 1, ['Stern', 'Star'], [star]],
  heart: ['#ff5d7e', 4, ['Herz', 'Heart'], [heart]],
  fish: ['#7fe9ff', 8, ['Fisch', 'Fish'], [Array.from({ length: 16 }, (_, i) => [0.25 + Math.cos(i * Math.PI / 8) * 0.72, Math.sin(i * Math.PI / 8) * 0.45]), [[-0.4, 0], [-1, 0.5], [-1, -0.5]]]],
  bolt: ['#ffe14d', 11, ['Blitz', 'Lightning'], [[[0.3, 1], [-0.55, -0.12], [0.02, -0.12]], [[0.02, -0.12], [-0.02, 0.14], [0.55, 0.14]], [[-0.02, 0.14], [0.55, 0.14], [-0.3, -1], [-0.02, -0.12]]]],
  gem: ['#c79bff', 14, ['Kristall', 'Crystal'], [[[-0.55, 0.75], [0.55, 0.75], [1, 0.25], [0, -1], [-1, 0.25]]]],
  crown: ['#ffcf3f', 18, ['Krone', 'Crown'], [[[-0.9, -0.6], [0.9, -0.6], [0.9, -0.1], [-0.9, -0.1]], [[-0.9, -0.12], [-1, 0.7], [-0.3, -0.12]], [[-0.45, -0.12], [0, 0.9], [0.45, -0.12]], [[0.3, -0.12], [1, 0.7], [0.9, -0.12]]]],
  sun: ['#ffb84a', 20, ['Sonne', 'Sun'], [Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8) * 0.52, Math.sin(i * Math.PI / 8) * 0.52]),
    ...Array.from({ length: 8 }, (_, i) => { const at = (a, r) => [Math.cos(i * Math.PI / 4 + a) * r, Math.sin(i * Math.PI / 4 + a) * r]; return [at(-0.24, 0.62), at(0, 1), at(0.24, 0.62)]; })]],
};
export const DEFAULT = { paint: 'yellow', lamp: 'warm', sticker: 'none' };
const GROUPS = [['paint', PAINTS, ['Farbe', 'Colour'], 'sie'], ['lamp', LAMPS, ['Licht', 'Light'], 'es'], ['sticker', STICKERS, ['Aufkleber', 'Sticker'], 'ihn']];

/** Nur, was es gibt und schon offen ist. earned: Anzahl der Erfolge */
export function allowed(look, earned) {
  return Object.fromEntries(GROUPS.map(([kind, all]) => [kind, all[look?.[kind]] && all[look[kind]][1] <= earned ? look[kind] : DEFAULT[kind]]));
}

/** Was mit genau diesem Erfolg dazukommt, als ganzer Satz, sonst ''. */
export function unlockedAt(count) {
  for (const [, all, title, it] of GROUPS) for (const entry of Object.values(all)) if (entry[1] === count && count) {
    return tr(`Neu für deine Drohne: ${title[0]} „${entry[2][0]}“. Du findest ${it} im Spielmenü.`, `New for your drone: ${title[1]} “${entry[2][1]}”. You find it in the game menu.`);
  }
  return '';
}

const NS = 'http://www.w3.org/2000/svg';
function picture(shapes, color) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-1.1 -1.1 2.2 2.2');
  svg.setAttribute('aria-hidden', 'true');
  for (const shape of shapes) {
    const node = document.createElementNS(NS, 'polygon');
    node.setAttribute('points', shape.map(([x, y]) => `${x},${-y}`).join(' '));
    node.style.fill = color;
    svg.append(node);
  }
  return svg;
}

/** look(): jetziges Aussehen, earned(): Anzahl der Erfolge, choose(neues Aussehen), portrait(canvas): zeigt die Drohne darin, bis portrait(null) kommt, siehe studio.js */
export class LookWindow {
  constructor(box, actions) {
    Object.assign(this, { box, ...actions });
    this.canvas = box.querySelector('canvas');
    box.querySelector('.close').onclick = () => box.close();
    box.querySelector('.look-front').onclick = () => { this.studio?.front(); this.canvas.focus(); };
    box.addEventListener('close', () => { this.studio = null; this.portrait(null); });
    new ResizeObserver(() => this.fit()).observe(this.canvas);
  }

  /** So viele Bildpunkte, wie der Bildschirm dort zeigt */
  fit() {
    const { clientWidth: w, clientHeight: h } = this.canvas, k = Math.min(2, devicePixelRatio);
    if (w && h) Object.assign(this.canvas, { width: Math.round(w * k), height: Math.round(h * k) });
  }

  open() {
    this.box.showModal();
    this.draw();
    this.fit();
    this.studio = this.portrait(this.canvas);
    this.box.querySelector('.look-body').scrollTop = 0;
  }

  draw(focus) {
    const now = this.look(), earned = this.earned();
    this.box.querySelector('.look-groups').replaceChildren(...GROUPS.flatMap(([kind, all, title]) => [el('h3', { textContent: tr(...title) }),
      el('div', { className: 'look-row', role: 'group', ariaLabel: tr(...title) }, ...Object.entries(all).map(([key, [color, need, name, shapes]]) => {
        const open = need <= earned, button = el('button', { type: 'button', disabled: !open, onclick: () => { this.choose({ ...now, [kind]: key }); this.draw(`${kind} ${key}`); if (kind === 'sticker' && key !== 'none') this.studio?.sticker(); } },
          kind === 'sticker' && shapes.length ? picture(shapes, color) : el('i'), el('span', {}, tr(...name), ...(open ? [] : [el('small', { textContent: tr(`ab ${need} ${need === 1 ? 'Erfolg' : 'Erfolgen'}`, `from ${need} ${need === 1 ? 'achievement' : 'achievements'}`) })])));
        button.style.setProperty('--c', color || 'transparent');
        button.ariaPressed = String(now[kind] === key);
        button.dataset.pick = `${kind} ${key}`;
        return button;
      }))]));
    this.box.querySelector('.look-count').textContent = tr(`Du hast ${earned} ${earned === 1 ? 'Erfolg' : 'Erfolge'}.`, `You have ${earned} ${earned === 1 ? 'achievement' : 'achievements'}.`);
    if (focus) this.box.querySelector(`[data-pick="${focus}"]`)?.focus();
  }
}
