// Abzeichen der Erfolge: geprägte Metallscheiben, alles gezeichnet. Der Ring außen zeigt, wie weit man ist.
const NS = 'http://www.w3.org/2000/svg';
const draw = (tag, attributes, ...children) => { const node = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v); node.append(...children); return node; };

/** Metall: heller Rand oben, Fläche, Schatten unten. Kupfer für den Anfang, Stahl für Fleiß, Messing für das Große */
const METALS = { copper: ['#ffd2ac', '#c4794a', '#6d3517'], steel: ['#f4f8f8', '#9fabaf', '#4b5659'], brass: ['#fff0b0', '#d9a52d', '#7a5208'], open: ['#d9d3c0', '#a9a18b', '#7d7560'] };
/** Schlüssel wie in game/feats.py: [Metall, Striche in einem Feld von 24 mal 24] */
const SIGNS = {
  starts: ['copper', 'M8.5 5.500l10 6.5-10 6.500z'],
  fixed: ['copper', 'M19.3 7.700l-3.1 3.1-2.9-.1-.1-2.9 3.1-3.100a5 5 0 0 0-6.5 6.300L4.4 16.400a2.2 2.2 0 0 0 3.2 3.200l5.4-5.400a5 5 0 0 0 6.3-6.500z'],
  fixer: ['steel', 'M12 8a4 4 0 0 1 4 4v2.500a4 4 0 0 1-8 0V12a4 4 0 0 1 4-4zM12 11.500v7M8 11.500L4.5 9.500M16 11.500l3.5-2M8 15H4.200M16 15h3.800M9 17.500l-2.5 2.500M15 17.500l2.5 2.500M10 8.200L8 5M14 8.200L16 5'],
  stops: ['copper', 'M10.5 4.500a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM15 15l5 5M10.5 9.300a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.400z'],
  lines: ['copper', 'M5 6h8M5 10h14M8.5 14H17M8.5 18h5'],
  files: ['steel', 'M4.5 4h6l2.5 2.500V13H4.500zM11 11h6l2.5 2.500V20H11zM7 16.500h2.5'],
  steady: ['steel', 'M7 4h10M7 20h10M8.2 4c0 5 2.8 5.5 3.8 8-1 2.5-3.8 3-3.8 8M15.8 4c0 5-2.8 5.5-3.8 8 1 2.5 3.8 3 3.8 8'],
  crew: ['steel', 'M6 6h4a2 2 0 0 1 0 4H6a2 2 0 0 1 0-4zM14 9.500h4a2 2 0 0 1 0 4h-4a2 2 0 0 1 0-4zM6 14.500h4a2 2 0 0 1 0 4H6a2 2 0 0 1 0-4zM2.5 6.500v3M10.5 10v3M2.5 15v3'],
  minute: ['steel', 'M12 7a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM12 13.500V10M9.8 3.500h4.400M12 3.500V7M17.5 6.500L19 8'],
  built: ['steel', 'M6 19l6-5 6 5M6 14l6-5 6 5M6 9l6-5 6 5'],
  own: ['brass', 'M8 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 12h8v3.500M16.5 12v2.5'],
  short: ['brass', 'M6.5 4.500a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.600zM6.5 14.900a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.600zM8.3 8.400L20 17M8.3 15.600L20 7'],
  again: ['steel', 'M18.7 9.500a7.2 7.2 0 1 0 .4 4M19.3 4.500v5h-5'],
  smart: ['steel', 'M12 4a6 6 0 0 0-3.3 11v2h6.600v-2A6 6 0 0 0 12 4zM9.7 20h4.600M10 11l2 2 2-2'],
  riddles: ['steel', 'M3 12s3.4-6 9-6 9 6 9 6-3.4 6-9 6-9-6-9-6zM12 9.300a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.400z'],
  projects: ['brass', 'M12 3.500V6M12 6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM11.3 9L6.5 20M12.7 9l4.8 11M7 15.500c3 1.8 7 1.8 10 0'],
  signals: ['brass', 'M12 12.500V20M8.5 20h7M12 9.500a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM8.3 14.500a5 5 0 0 1 0-7M15.7 7.500a5 5 0 0 1 0 7M5.5 17a8.5 8.5 0 0 1 0-12M18.5 5a8.5 8.5 0 0 1 0 12'],
  surface: ['brass', 'M3.5 17c1.5-1.7 3.2-1.7 4.7 0s3.2 1.7 4.7 0 3.2-1.7 4.7 0 2 1.3 2.9.9M7.5 13.500a4.5 4.5 0 0 1 9 0M12 4v2.500M5.5 7l1.8 1.800M18.5 7l-1.8 1.8'],
  station: ['brass', 'M3.5 19h17M5.5 19v-3a6.5 6.5 0 0 1 13 0v3M12 9.500V5M12 5h4v2h-4M9.8 19v-3.500h4.400V19'],
  duty: ['brass', 'M5 6h14v13.500H5zM5 10h14M9 4v3.500M15 4v3.500M9 14.500l2.2 2.2 4-4'],
};

/** Farbverläufe für alle Abzeichen, einmal für die ganze Seite */
function paint() {
  if (document.querySelector('#badge-metals')) return;
  const stops = (colors, turn) => { const list = turn ? [...colors].reverse() : colors; return list.map((color, i) => draw('stop', { offset: i / 2, 'stop-color': color })); };
  const defs = Object.entries(METALS).flatMap(([name, colors]) => [draw('linearGradient', { id: `badge-${name}`, x1: 0, y1: 0, x2: .5, y2: 1 }, ...stops(colors)), draw('linearGradient', { id: `badge-${name}-in`, x1: 0, y1: 0, x2: .5, y2: 1 }, ...stops([colors[0], colors[1], colors[1]], true))]);
  const box = draw('svg', { id: 'badge-metals', width: 0, height: 0, 'aria-hidden': 'true' }, draw('defs', {}, ...defs));
  box.style.position = 'absolute';
  document.body.append(box);
}

/** done: geschafft, share: 0 bis 1, so weit ist man schon */
export function badge(key, done, share = 0) {
  paint();
  const [metal, path] = SIGNS[key] ?? ['steel', 'M12 5l2 5h5l-4 3.5 1.5 5.5-4.5-3-4.5 3L9 13.5 5 10h5z'], kind = done ? metal : 'open', [, , dark] = METALS[kind], round = 2 * Math.PI * 30;
  const rivets = Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return draw('circle', { cx: 32 + Math.sin(a) * 25.3, cy: 32 - Math.cos(a) * 25.3, r: 1.3, fill: dark, opacity: .7 }); });
  const sign = (color, shift, opacity) => draw('path', { d: path, transform: `translate(${32 - 12 * 1.45} ${32 - 12 * 1.45 + shift}) scale(1.45)`, fill: 'none', stroke: color, 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity });
  const svg = draw('svg', { viewBox: '0 0 64 64', class: `badge-metal ${done ? 'done' : ''}`, 'aria-hidden': 'true' },
    draw('circle', { cx: 32, cy: 33.5, r: 29, fill: '#000', opacity: .28 }), draw('circle', { cx: 32, cy: 32, r: 28.5, fill: `url(#badge-${kind})`, stroke: dark, 'stroke-width': 1 }), ...rivets,
    draw('circle', { cx: 32, cy: 32, r: 21.5, fill: `url(#badge-${kind}-in)`, stroke: dark, 'stroke-width': 1.2 }), sign('#fff', 1.1, done ? .75 : .45), sign(done ? '#1d1408' : '#4e4736', 0, done ? .92 : .8));
  if (!done && share > 0) svg.append(draw('circle', { cx: 32, cy: 32, r: 30, fill: 'none', stroke: 'var(--good)', 'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-dasharray': `${round * share} ${round}`, transform: 'rotate(-90 32 32)' }));
  return svg;
}
