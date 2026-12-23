// Das Logbuch als Buch: Seiten, die sich umblättern, und Tuschezeichnungen (aus packaging/drawings.mjs).

export const drawing = (name) => Object.assign(new Image(), { className: 'drawing', loading: 'lazy', decoding: 'async', alt: '', src: `drawings/${name}.webp` });

const copy = (page) => {
  const leaf = page.cloneNode(true);
  leaf.removeAttribute('id');
  leaf.removeAttribute('tabindex');
  for (const node of leaf.querySelectorAll('[id]')) node.removeAttribute('id');
  leaf.classList.add('leaf');
  leaf.ariaHidden = 'true';
  leaf.inert = true;
  Object.assign(leaf.style, { left: `${page.offsetLeft}px`, top: `${page.offsetTop}px`, width: `${page.offsetWidth}px`, height: `${page.offsetHeight}px` });
  page.parentNode.append(leaf);
  leaf.scrollTop = page.scrollTop;
  return leaf;
};

/** Blättert um: change() setzt den neuen Inhalt. Vorwärts dreht sich die alte Seite weg, rückwärts legt sich die neue darüber. */
export function turnPage(page, change, forward = true) {
  for (const leaf of page.parentNode.querySelectorAll(':scope > .leaf')) leaf.remove();
  if (!page.offsetParent || document.documentElement.classList.contains('still')) return change();
  const old = copy(page);
  change();
  const turning = forward ? old : copy(page);
  turning.classList.add(forward ? 'away' : 'back');
  const done = () => { old.remove(); turning.remove(); };
  turning.onanimationend = (e) => { if (e.target === turning) done(); };
  setTimeout(done, 900);   // falls die Bewegung nie endet, zum Beispiel im Hintergrund
}
