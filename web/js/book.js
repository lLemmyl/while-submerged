// Das Logbuch als Buch: Seiten, die sich umblättern, und Tuschezeichnungen (aus packaging/drawings.mjs).

import { tr } from './lang.js';
import { turnPage } from './leaf.js';

export const drawing = (name) => Object.assign(new Image(), { className: 'drawing', loading: 'lazy', decoding: 'async', alt: '', src: `drawings/${name}.webp` });

/** Auf breiten Bildschirmen liegt das Buch aufgeschlagen da: zwei Seiten nebeneinander, und man blättert, statt zu rollen. */
export class Pages {
  constructor(page) {
    Object.assign(this, { page, on: false, at: 0, last: 0 });
    const button = (className, step) => { const b = Object.assign(document.createElement('button'), { type: 'button', className }); b.onclick = () => this.turn(step); return b; };
    this.bar = Object.assign(document.createElement('div'), { className: 'pages', hidden: true });
    this.label = document.createElement('span');
    this.bar.append(this.back = button('before', -1), this.label, this.next = button('after', 1));
    page.after(this.bar);
    new ResizeObserver(() => this.fit()).observe(page);
    page.addEventListener('toggle', () => this.draw(), true);   // eine Frage klappt auf: Der Text wird länger
    this.sizes = new ResizeObserver(() => this.draw());         // eine Zeichnung ist da und braucht ihren Platz: Jetzt können es mehr Seiten sein. Das Ereignis „load“ käme zu spät
    document.fonts?.addEventListener('loadingdone', () => this.draw());
    let sum = 0;
    page.addEventListener('wheel', (e) => {
      if (!this.on || e.ctrlKey || e.target.closest('pre')?.scrollWidth > e.target.closest('pre')?.clientWidth && Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      sum += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(sum) < 60 || performance.now() - this.last < 380) return;
      this.turn(Math.sign(sum));
      sum = 0;
    }, { passive: false });
    page.addEventListener('keydown', (e) => {
      const step = { PageDown: 1, ArrowRight: 1, ArrowDown: 1, ' ': e.shiftKey ? -1 : 1, PageUp: -1, ArrowLeft: -1, ArrowUp: -1, Home: -99, End: 99 }[e.key];
      if (!this.on || !step || e.ctrlKey || e.altKey || e.key === ' ' && e.target !== page) return;
      e.preventDefault();
      this.turn(step);
    });
    let from = null;   // Wischen mit dem Finger
    page.addEventListener('touchstart', (e) => { from = this.on && e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    page.addEventListener('touchend', (e) => { const way = from === null ? 0 : from - e.changedTouches[0].clientX; from = null; if (Math.abs(way) > 50) this.turn(Math.sign(way)); });
    page.addEventListener('focusin', (e) => { if (this.on && e.target !== page) this.show(e.target); });   // Der Browser rollt sonst mitten in eine Seite
  }

  get step() { const s = getComputedStyle(this.page); return this.page.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + parseFloat(s.columnGap); }
  get count() { const s = getComputedStyle(this.page), last = this.page.lastElementChild; return last ? Math.max(1, Math.floor((Math.max(...[...last.getClientRects()].map((r) => r.left)) - this.page.getBoundingClientRect().left + this.page.scrollLeft - parseFloat(s.paddingLeft) + 4) / this.step) + 1) : 1; }

  /** Zwei Seiten nur, wenn jede breit genug für eine ganze Zeile Code ist. */
  fit() {
    const type = Number(document.documentElement.style.getPropertyValue('--type')) || 1, on = this.page.clientWidth >= 1120 * type;
    this.page.style.setProperty('--edge', `${Math.max(52, Math.round((this.page.clientWidth - 1640 * type) / 4))}px`);   // auf sehr breiten Bildschirmen mehr Rand statt längerer Zeilen
    if (on !== this.on) {   // etwa an derselben Stelle bleiben
      const read = this.on ? this.at / this.count : this.page.scrollTop / Math.max(1, this.page.scrollHeight);
      this.on = on;
      this.page.classList.toggle('spread', on);
      if (on) this.at = Math.floor(read * this.count); else { this.page.scrollLeft = 0; this.page.scrollTop = read * this.page.scrollHeight; }
    }
    this.draw();
  }

  turn(step) {
    const goal = Math.max(0, Math.min(this.count - 1, this.at + step));
    if (goal === this.at) return;
    this.last = performance.now();
    turnPage(this.page, () => { this.at = goal; this.draw(); }, step > 0);
  }

  /** Blättert zu der Seite, auf der dieses Stück Text steht. */
  show(node) {
    this.at = Math.max(0, Math.floor((node.getBoundingClientRect().left - this.page.getBoundingClientRect().left + this.page.scrollLeft) / this.step));
    this.draw();
  }

  draw() {
    this.bar.hidden = !this.on;
    if (!this.on) return;
    for (const image of this.page.querySelectorAll('img')) this.sizes.observe(image);
    const count = this.count;
    this.at = Math.min(this.at, count - 1);
    this.page.scrollLeft = Math.round(this.at * this.step);
    this.page.scrollTop = 0;
    Object.assign(this.bar.style, { left: `${this.page.offsetLeft}px`, width: `${this.page.offsetWidth}px` });
    this.label.textContent = count === 1 ? '' : tr(`Seite ${this.at * 2 + 1} und ${this.at * 2 + 2} von ${count * 2}`, `Page ${this.at * 2 + 1} and ${this.at * 2 + 2} of ${count * 2}`);
    this.back.textContent = tr('Zurückblättern', 'Turn back');
    this.next.textContent = tr('Umblättern', 'Turn over');
    this.back.disabled = this.at === 0;
    this.next.disabled = this.at === count - 1;
    this.back.hidden = this.next.hidden = count === 1;
  }
}
