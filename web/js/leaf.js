// Eine Seite umblättern wie Papier: Man zieht an der unteren Ecke, das Blatt legt sich entlang einer schrägen Falte um, zeigt seine Rückseite und wirft einen Schatten.
// Es ist immer ein einziges Stück, nur beschnitten und gedreht. So kann nirgends eine Naht zu sehen sein, bei keiner Bildschirmgröße.
// Der neue Inhalt steht sofort darunter und lässt sich bedienen, während das Blatt noch fliegt.
const FRAMES = 44, TIME = 760, MOST = 4;   // Stützstellen der Bewegung, Dauer, so viele Blätter fliegen höchstens zugleich
const make = (className, style = {}, ...children) => { const node = document.createElement('div'); node.className = className; Object.assign(node.style, style); node.append(...children); return node; };

/** Abbild einer Seite, so wie sie gerade aussieht. Aus langen Texten bleibt nur, was zu sehen ist, denn davon braucht es mehrere Abzüge. */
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

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
/** Lage der Falte für ein Blatt von wide × high, gemessen vom Buchrücken: Die untere Ecke wandert in flachem Bogen hinüber, die Falte liegt genau in der Mitte zwischen ihr und ihrem alten Platz. */
function folds(wide, high) {
  const lift = Math.min(0.26 * high, 0.42 * wide), big = 4 * (wide + high), list = [];
  for (let i = 0; i <= FRAMES; i++) {
    const turn = Math.PI * Math.max(0.006, ease(i / FRAMES)), dx = wide * (1 - Math.cos(turn)), dy = lift * Math.sin(turn) ** 2, far = Math.hypot(dx, dy), nx = dx / far, ny = dy / far, mx = wide - dx / 2, my = high - dy / 2, angle = Math.atan2(ny, nx);
    const side = [[-1, 0], [1, 0], [1, -1], [-1, -1]].map(([along, off]) => [mx - ny * along * big + nx * off * big, my + nx * along * big + ny * off * big]);   // alles vor der Falte
    const push = 2 * ((wide - mx) * nx - my * ny), ox = wide - push * nx, oy = -push * ny, cos = Math.cos(2 * angle), sin = Math.sin(2 * angle);   // wo die linke obere Ecke der Rückseite liegt
    const local = ([x, y]) => [(x - ox) * cos + (y - oy) * sin, -(x - ox) * sin + (y - oy) * cos], poly = (points) => `polygon(${points.map(([x, y]) => `${x.toFixed(2)}px ${y.toFixed(2)}px`).join(', ')})`;
    list.push({ rest: poly(side), flap: poly(side.map(local)), at: [mx, my], within: local([mx, my]), angle, lie: `translate(${ox.toFixed(2)}px, ${oy.toFixed(2)}px) rotate(${(2 * angle).toFixed(5)}rad)`, round: Math.min(1, 0.12 + far / wide * 0.75) * (1 - 0.55 * ease(i / FRAMES) ** 4), up: Math.sin(Math.PI * i / FRAMES) });
  }
  return list;
}

const stages = new WeakMap();
/** Blättert um: change() setzt den neuen Inhalt. Vorwärts dreht sich die alte Seite weg, rückwärts legt sich die neue darüber. page: ein Teil der Seite oder die Seite selbst (.folio) */
export function turnPage(page, change, forward = true) {
  turnPage.sound?.(document.documentElement.classList.contains('still'));
  page = page.closest('.folio') ?? page;
  const flying = stages.get(page) ?? [];
  if (!page.offsetParent && getComputedStyle(page).position !== 'fixed' || !page.offsetWidth || document.hidden || document.documentElement.classList.contains('still')) { for (const one of [...flying]) one.end(); return change(); }
  if (flying.length && flying[0].forward !== forward || flying.length >= MOST) for (const one of [...flying]) one.end();   // andersherum oder zu schnell: Die alten liegen schon
  const spread = Boolean(page.querySelector('.spread')), full = page.offsetWidth, high = page.offsetHeight, spine = spread ? full / 2 : 0, wide = full - spine, way = folds(wide, high);
  const started = performance.now(), old = print(page);
  change();
  const fresh = !forward || spread ? print(page) : null, front = forward ? old : fresh, back = spread ? (forward ? fresh : old) : null;
  const stage = make('leaf', { left: `${page.offsetLeft}px`, top: `${page.offsetTop}px`, width: `${full}px`, height: `${high}px` }), half = { left: `${spine}px`, width: `${wide}px` };
  stage.ariaHidden = 'true';
  stage.inert = true;
  const moves = [], options = { duration: TIME, direction: forward ? 'normal' : 'reverse', fill: 'both' };
  const play = (node, frame) => { moves.push(node.animate(way.map(frame), options)); return node; }, band = (name) => make(name, { top: `${-2 * high}px`, height: `${4 * high}px`, transformOrigin: `0 ${2 * high}px` });
  const along = ([x, y], turn, size) => ({ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${turn.toFixed(5)}rad) scaleX(${size.toFixed(3)})` });
  // Was liegen bleibt, bis das Blatt darüber ist: bei der Doppelseite die andere Hälfte, beim Zurückblättern die alte Seite
  if (spread || !forward) stage.append(make('rest', { left: forward ? 0 : `${spine}px`, width: `${wide}px` }, old.take(forward ? 0 : spine)));
  // Darüber: der Schatten hinter der Falte, der Teil der Seite, der noch liegt, der Schatten des umgelegten Teils und er selbst mit seiner Wölbung
  const behind = play(band('behind'), (f) => ({ ...along(f.at, f.angle, f.round), opacity: Math.min(1, f.up * 2.2) }));
  const bend = play(band('bend'), (f) => along(f.within, Math.PI - f.angle, f.round)), sheet = back ? make('verso', {}, back.take(0)) : make('verso blank'), flap = make('turned', { left: `${spine}px`, width: `${wide}px` }, sheet);
  sheet.append(bend);
  play(sheet, (f) => ({ clipPath: f.flap }));
  play(flap, (f) => ({ transform: f.lie }));
  if (!spread) stage.style.overflow = 'hidden';   // ein einzelnes Blatt verschwindet links in der Bindung
  const shadow = play(make('umbra', { width: `${wide}px` }), (f) => ({ transform: f.lie, opacity: Math.min(1, f.up * 1.8) }));
  stage.append(make('rest', half, behind), play(make('rest', half, front.take(spine)), (f) => ({ clipPath: f.rest })), play(make('cast', half, shadow), (f) => ({ clipPath: f.rest })), flap);
  if (flying.length) flying[0].stage.before(stage); else page.after(stage);   // die frühere Seite liegt oben
  for (const one of new Set([old, fresh])) one?.settle(stage);
  const me = { stage, forward, end() { clearTimeout(me.timer); for (const move of moves) move.cancel(); stage.remove(); const all = stages.get(page); all.splice(all.indexOf(me), 1); } };
  stage.dataset.took = Math.round(performance.now() - started);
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
