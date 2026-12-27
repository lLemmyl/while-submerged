// Eine Seite umblättern wie Papier: Das Blatt besteht aus schmalen Streifen, die aneinander hängen und sich nacheinander heben. So biegt es sich, wirft einen Schatten und zeigt seine Rückseite.
// Der neue Inhalt steht sofort darunter und lässt sich bedienen, während das Blatt noch fliegt.
const FRAMES = 24, TIME = 720, MOST = 4;   // Stützstellen der Bewegung, Dauer, so viele Blätter fliegen höchstens zugleich
const FINE = 10, COARSE = 6, SLOW = 110;   // Streifen je Blatt. Braucht ein Rechner zum Aufbauen länger als SLOW ms, nimmt er beim nächsten Mal weniger
let strips = FINE;
const make = (className, style = {}, ...children) => { const node = document.createElement('div'); node.className = className; Object.assign(node.style, style); node.append(...children); return node; };

/** Abbild einer Seite, so wie sie gerade aussieht. Aus langen Texten bleibt nur, was zu sehen ist, denn jeder Streifen trägt eine eigene Kopie. */
function print(page) {
  const copy = page.cloneNode(true), froms = [page, ...page.querySelectorAll('*')], tos = [copy, ...copy.querySelectorAll('*')], rolls = [], cuts = [];
  froms.forEach((from, i) => {
    const to = tos[i];
    if (from.tagName === 'CANVAS') to.getContext('2d').drawImage(from, 0, 0);
    else if (from.tagName === 'IMG') { to.loading = 'eager'; to.decoding = 'sync'; } else if (/^(INPUT|TEXTAREA|SELECT)$/.test(from.tagName)) to.value = from.value;
    if (from.scrollHeight <= from.clientHeight + 1 && from.scrollWidth <= from.clientWidth + 1 || !from.childElementCount) return;
    const style = getComputedStyle(from);
    if (style.overflow === 'visible') return;
    let top = from.scrollTop, left = from.scrollLeft;
    const box = from.getBoundingClientRect(), kids = [...from.children], seen = kids.map((kid) => [...kid.getClientRects()].some((r) => r.right > box.left && r.left < box.right && r.bottom > box.top && r.top < box.bottom)), first = seen.indexOf(true);
    if (first >= 0 && /^(block|flow-root)$/.test(style.display)) {   // was davor steht, ersetzt ein leerer Platzhalter oder ein kleinerer Rollstand
      const rect = kids[first].getClientRects()[0], pad = parseFloat(style.paddingTop), margin = parseFloat(getComputedStyle(kids[first]).marginTop), y = rect.top - box.top - from.clientTop, cut = { to, first, last: seen.lastIndexOf(true) + 1, space: Math.max(0, y - pad - margin), margin: null };
      if (from.classList.contains('spread')) {
        const inset = parseFloat(style.paddingLeft), step = (from.clientWidth - inset - parseFloat(style.paddingRight) + parseFloat(style.columnGap)) / 2;
        left -= Math.round((rect.left - box.left + left - inset) / step) * step;
        if (y < pad + margin) cut.margin = y - pad;
      } else top = Math.max(0, pad + margin - y);
      cuts.push(cut);
    }
    to.dataset.roll = rolls.push([top, left]) - 1;
  });
  for (const { to, first, last, space, margin } of cuts) {
    const kids = [...to.children];
    kids.forEach((kid, k) => { if (k < first || k > last) kid.remove(); });
    if (margin !== null) kids[first].style.marginTop = `${margin}px`;
    if (space > 0.5) kids[first].before(make('', { height: `${space}px`, margin: '0' }));
  }
  for (const node of [copy, ...copy.querySelectorAll('[id], [tabindex], [name]')]) for (const name of ['id', 'tabindex', 'name']) node.removeAttribute(name);
  copy.classList.add('imprint');
  Object.assign(copy.style, { width: `${page.offsetWidth}px`, height: `${page.offsetHeight}px` });
  const canvases = [...copy.querySelectorAll('canvas')];
  return {
    /** Noch ein Abzug davon, um x nach links geschoben */
    take(x) {
      const one = copy.cloneNode(true);
      one.querySelectorAll('canvas').forEach((c, i) => c.getContext('2d').drawImage(canvases[i], 0, 0));
      one.style.left = `${-x}px`;
      return one;
    },
    /** Rollt die Abzüge an ihre Stelle. Erst, wenn alle da sind, sonst rechnet der Browser jedes Mal neu */
    settle(stage) { rolls.forEach(([top, left], k) => { for (const node of stage.querySelectorAll(`[data-roll="${k}"]`)) { node.scrollTop = top; node.scrollLeft = left; } }); },
  };
}

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
/** Winkel jedes Streifens zur Zeit t: Der Rand, an dem man zieht, geht voran. Ist das Blatt drüben, bremst ihn das Wasser, und er legt sich zuletzt. */
const angles = (t, count) => Array.from({ length: count }, (_, k) => {
  const u = (k + 1) / count, lead = Math.sin(t * 2 * Math.PI) * (t < 0.5 ? 62 : 44);
  return Math.max(0, Math.min(179.5, 180 * ease(t) + lead * u ** 1.4));
});
const ways = {}, wayOf = (count) => ways[count] ??= Array.from({ length: FRAMES + 1 }, (_, i) => angles(i / FRAMES, count));
const dim = (deg) => 1 - Math.abs(Math.cos(deg * Math.PI / 180));

const stages = new WeakMap();
/** Blättert um: change() setzt den neuen Inhalt. Vorwärts dreht sich die alte Seite weg, rückwärts legt sich die neue darüber. page: ein Teil der Seite oder die Seite selbst (.folio) */
export function turnPage(page, change, forward = true) {
  turnPage.sound?.(document.documentElement.classList.contains('still'));
  page = page.closest('.folio') ?? page;
  const flying = stages.get(page) ?? [];
  if (!page.offsetParent && getComputedStyle(page).position !== 'fixed' || !page.offsetWidth || document.hidden || document.documentElement.classList.contains('still')) { for (const one of [...flying]) one.end(); return change(); }
  if (flying.length && flying[0].forward !== forward || flying.length >= MOST) for (const one of [...flying]) one.end();   // andersherum oder zu schnell: Die alten liegen schon
  const spread = Boolean(page.querySelector('.spread')), full = page.offsetWidth, high = page.offsetHeight, spine = spread ? full / 2 : 0, count = strips, WAY = wayOf(count), wide = (full - spine) / count;
  const started = performance.now(), old = print(page);
  change();
  const fresh = !forward || spread ? print(page) : null, front = forward ? old : fresh, back = spread ? (forward ? fresh : old) : null;
  const stage = make('leaf', { left: `${page.offsetLeft}px`, top: `${page.offsetTop}px`, width: `${full}px`, height: `${high}px` }), root = make('strips', { left: `${spine}px` });
  stage.ariaHidden = 'true';
  stage.inert = true;
  // Was liegen bleibt, bis das Blatt darüber ist: bei der Doppelseite die andere Hälfte, beim Zurückblättern die alte Seite
  if (spread || !forward) stage.append(make('rest', { left: forward ? 0 : `${spine}px`, width: `${full - spine}px` }, old.take(forward ? 0 : spine)));
  const cast = make('cast', { left: `${spine}px`, width: `${full - spine}px` });
  stage.append(cast, root);
  const moves = [], options = { duration: TIME, direction: forward ? 'normal' : 'reverse', fill: 'both' };
  const play = (node, frames) => moves.push(node.animate(frames, options));
  let place = root;
  for (let k = 0; k < count; k++) {
    const strip = make('strip', { left: k ? `${wide}px` : 0, width: `${wide}px` });
    const sides = [make('side front', {}, front.take(spine + k * wide)), back ? make('side back', {}, back.take(spine - (k + 1) * wide)) : make('side back', { backgroundPosition: `${(k + 1) * wide}px 0` })];
    for (const side of sides) for (const edge of ['near', 'far']) {   // die Schattierung läuft weich von Streifen zu Streifen
      const shade = make(`gloom ${edge}`), at = edge === 'near' ? Math.max(0, k - 0.5) : Math.min(count - 1, k + 0.5);
      side.append(shade);
      play(shade, WAY.map((way) => ({ opacity: dim((way[Math.floor(at)] + way[Math.ceil(at)]) / 2) })));
    }
    // Ein einzelnes Blatt landet auf dem Rand des Buchs und verschwindet dort im Stapel
    if (!spread) for (const side of sides) play(side, WAY.map((way, i) => ({ opacity: Math.max(0, Math.min(1, (FRAMES * 0.93 - i) / (FRAMES * 0.24))) })));
    strip.append(...sides);
    play(strip, WAY.map((way) => ({ transform: `rotateY(${-(way[k] - (k ? way[k - 1] : 0))}deg)` })));
    place.append(strip);
    place = strip;
  }
  play(cast, WAY.map((way, i) => {   // so weit reicht das Blatt gerade, dahinter liegt sein Schatten
    const reach = way.reduce((sum, deg) => sum + Math.cos(deg * Math.PI / 180), 0) / count, side = spread || reach > 0 ? reach : 0;
    return { transform: `scaleX(${Math.abs(side) < 0.02 ? 0.02 * (Math.sign(side) || 1) : side * 1.07})`, opacity: Math.min(1, Math.sin(Math.PI * i / FRAMES) * 1.5) };
  }));
  if (flying.length) flying[0].stage.before(stage); else page.after(stage);   // die frühere Seite liegt oben
  for (const one of new Set([old, fresh])) one?.settle(stage);
  const me = { stage, forward, end() { clearTimeout(me.timer); for (const move of moves) move.cancel(); stage.remove(); const all = stages.get(page); all.splice(all.indexOf(me), 1); } };
  const took = performance.now() - started;
  strips = Math.max(COARSE, Math.min(FINE, strips + (took > SLOW ? -2 : took < SLOW / 3 ? 1 : 0)));
  stage.dataset.took = Math.round(took);
  stages.set(page, flying);
  flying.push(me);
  moves.at(-1).onfinish = me.end;
  me.timer = setTimeout(() => { if (moves[0].playState !== 'paused') me.end(); }, TIME + 700);   // falls die Bewegung nie endet, zum Beispiel im Hintergrund
}

/** Das Handbuch schlägt auf und zu: Der Einband schwingt um den Rücken. Bedienen kann man es sofort, und zugeklappt ist es auch gleich: Was man sieht, ist nur der Nachhall. */
export function swingCover(book, open) {
  book.querySelector(':scope > .cover')?.remove();
  book.classList.remove('closing');
  clearTimeout(swingCover.timer);
  if (document.hidden || document.documentElement.classList.contains('still')) return;
  const title = document.createElement('b'), cover = make('cover', {}, make('outside', {}, title), make('inside'));
  title.textContent = book.querySelector('h2').textContent;
  cover.ariaHidden = 'true';
  if (!open) book.classList.add('closing');
  book.append(cover);
  const at = (deg) => `perspective(2200px) rotateY(${-deg}deg)`, time = open ? 620 : 380;
  const move = cover.animate(open ? [{ transform: at(0) }, { transform: at(0), offset: 0.12 }, { transform: at(100), offset: 0.7, opacity: 1 }, { transform: at(158), opacity: 0 }] : [{ transform: at(120), opacity: 0 }, { transform: at(90), opacity: 1, offset: 0.25 }, { transform: at(0) }],
    { duration: time, easing: open ? 'cubic-bezier(.45, .05, .4, 1)' : 'cubic-bezier(.4, 0, .7, 1)', fill: 'both' });
  if (!open) book.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(26px) scale(.97)' }], { duration: 170, delay: time, fill: 'forwards' });
  // Auf langsamen Rechnern meldet sich das Ende der Bewegung manchmal erst, wenn schon die nächste läuft. Die darf es nicht mehr anhalten
  const done = () => { if (!cover.isConnected) return; clearTimeout(swingCover.timer); cover.remove(); book.classList.remove('closing'); for (const one of book.getAnimations()) if (!(one instanceof CSSAnimation)) one.cancel(); };
  if (open) move.onfinish = done;
  swingCover.timer = setTimeout(done, time + (open ? 500 : 175));
}
