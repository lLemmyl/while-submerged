// Fenster „Statistik und Erfolge“: Kennzahlen, Kurve der letzten Stunde, Rekorde und Erfolge.
import { badge } from './badges.js';
import { tr, locale } from './lang.js';
import { sinceText } from './played.js';

const NS = 'http://www.w3.org/2000/svg', W = 600, H = 150, TOP = 12;
const number = (n) => Math.round(n).toLocaleString(locale());
const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
const draw = (tag, attributes) => { const node = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v); return node; };

export function duration(seconds) {
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** Runde Obergrenze für die Achse: 1, 2 oder 5 mal eine Zehnerpotenz. */
function ceiling(value) {
  const ten = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  return [1, 2, 5, 10].map((n) => n * ten).find((n) => n >= value);
}

export class Progress {
  /** items: [{ key, name, color }], known(): Rohstoffe, die der Spieler schon kennt */
  constructor(box, items, known) {
    Object.assign(this, { box, items, known });
    this.part = (selector) => box.querySelector(selector);
    this.part('.close').onclick = () => box.close();
  }

  open(data) {
    this.data = data;
    const { counts, stars } = data, tile = (value, text) => el('div', {}, el('b', { textContent: value }), el('small', { textContent: text }));
    this.part('.tiles').replaceChildren(tile(duration(data.played.seconds), [tr('Gespielt', 'Time played'), sinceText(data.played, tr)].filter(Boolean).join(', ')), tile(duration(data.time), tr('So lange liefen deine Programme', 'Your programs ran for')), tile(number(counts.starts), tr('Programme gestartet', 'Programs started')),
      tile(number(counts.fixed), tr('Fehler behoben', 'Errors fixed')), tile(number(counts.lines), tr('Meiste Zeilen Code auf einmal', 'Most lines of code at once')), tile(`${stars[0]} / ${stars[1]}`, tr('Sterne ★ aus Missionen', 'Stars ★ from missions')));
    const known = this.items.filter((i) => this.known().includes(i.key)), found = known.find((i) => i.key === this.item) ?? known.find((i) => data.best[i.key]) ?? known[0];
    this.part('.pick').replaceChildren(...known.map((item) => {
      const button = el('button', { type: 'button', onclick: () => this.curve(item) }, el('i'), item.name);
      button.style.setProperty('--c', item.color);
      button.dataset.item = item.key;
      return button;
    }));
    this.curve(found);
    const done = data.feats.filter((f) => f.done).length;
    this.part('.feats-title').textContent = tr(`Erfolge: ${done} von ${data.feats.length}`, `Achievements: ${done} of ${data.feats.length}`);
    this.part('.feats').replaceChildren(...[...data.feats].sort((a, b) => b.done - a.done).map((f) => {
      const share = f.need > 1 && !f.done ? [el('small', { textContent: `${number(f.have)} ${tr('von', 'of')} ${number(f.need)}` })] : [];
      return el('li', { className: f.done ? 'done' : '' }, badge(f.key, f.done, f.have / f.need), el('div', {}, el('b', { textContent: `${f.done ? '✓ ' : ''}${f.title}` }), el('span', { textContent: f.text }), ...share));
    }));
    this.box.showModal();
    this.part('.progress-body').scrollTop = 0;
    this.part('.progress-body').focus();
  }

  /** Ernte je Spielminute. Die laufende Minute fehlt, sie sähe immer nach einem Einbruch aus. */
  curve(item) {
    this.item = item.key;
    for (const button of this.part('.pick').children) button.ariaPressed = String(button.dataset.item === item.key);
    const { minute, minutes, best } = this.data, got = new Map(minutes.map(([at, amounts]) => [at, amounts[item.key] ?? 0]));
    const first = Math.max(minutes.length ? minutes[0][0] : minute, minute - 60), values = [];
    for (let at = first; at < minute; at++) values.push(got.get(at) ?? 0);
    const svg = this.part('svg'), note = this.part('.reading');
    svg.replaceChildren();
    const named = (n) => `${number(n)} ${Math.round(n) === 1 ? item.one : item.name}`;   // 1 Knolle, 2 Knollen
    const normal = best[item.key] ? tr(`Beste Minute: ${named(best[item.key])}`, `Best minute: ${named(best[item.key])}`) : tr(`Noch nichts geerntet: ${item.name}`, `Nothing harvested yet: ${item.name}`);
    note.textContent = normal;
    svg.style.display = values.length > 1 ? '' : 'none';
    this.part('.wait').hidden = values.length > 1;
    if (values.length < 2) return;
    const most = ceiling(Math.max(...values)), x = (i) => i / (values.length - 1) * W, y = (v) => H - v / most * (H - TOP);
    svg.ariaLabel = tr(`${item.name} je Spielminute in den letzten ${values.length} Minuten. ${normal}`, `${item.name} per minute of game time over the last ${values.length} minutes. ${normal}`);
    for (const share of [0, 0.5, 1]) svg.append(draw('line', { x1: 0, x2: W, y1: y(most * share), y2: y(most * share), class: 'grid' }));
    const line = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    svg.append(draw('polygon', { points: `0,${H} ${line} ${W},${H}`, class: 'area' }), draw('polyline', { points: line, class: 'line' }));
    this.part('.top-label').textContent = number(most);
    this.part('.from').textContent = tr(`vor ${values.length} min`, `${values.length} min ago`);
    const cross = draw('line', { y1: 0, y2: H, class: 'cross' }), dot = this.part('.dot');
    svg.append(cross);
    let at = null;
    const show = (index) => {
      at = index === null ? null : Math.max(0, Math.min(values.length - 1, index));
      cross.style.display = at === null ? 'none' : '';
      dot.hidden = at === null;
      note.textContent = at === null ? normal : `${tr(`Vor ${values.length - at} min`, `${values.length - at} min ago`)}: ${named(values[at])}`;
      if (at === null) return;
      cross.setAttribute('x1', x(at)); cross.setAttribute('x2', x(at));
      dot.style.left = `${x(at) / W * 100}%`; dot.style.top = `${y(values[at]) / H * 100}%`;
    };
    show(null);
    svg.onpointermove = svg.onpointerdown = (e) => { const r = svg.getBoundingClientRect(); show(Math.round((e.clientX - r.left) / r.width * (values.length - 1))); };
    svg.onpointerleave = svg.onblur = () => show(null);
    svg.onkeydown = (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); show(at === null ? values.length - 1 : at + by); } };
  }
}
