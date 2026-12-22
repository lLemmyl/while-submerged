// Das Fenster „Erklärung“: alles Neue einzeln erklärt, bevor die Mission es verlangt.
import { tr } from './lang.js';

/** Macht aus ‹so› eine farbige Lücke. paint färbt den Code dazwischen ein. */
export function withSlots(text, paint = (part) => [part]) {
  return text.split(/‹([^›]*)›/).flatMap((part, i) => {
    if (i % 2 === 0) return part ? paint(part) : [];
    return [Object.assign(document.createElement('span'), { className: 'slot', textContent: part })];
  });
}

export class ConceptWindow {
  constructor(box, paint, onclose) {
    Object.assign(this, { box, paint });
    this.next = box.querySelector('.primary');
    this.back = box.querySelector('[data-back]');
    this.next.onclick = () => { if (this.index + 1 < this.pages.length) this.go(this.index + 1); else box.close('try'); };
    this.back.onclick = () => this.go(this.index - 1);
    box.querySelector('.close').onclick = () => box.close('');
    box.addEventListener('close', () => onclose(box.returnValue === 'try'));
  }

  /** book öffnet das passende Kapitel im Handbuch, falls es eins gibt. challenge: Es geht ums Vorgehen, nicht um neue Befehle. */
  /** names: [[Erz, Item.ORE], ...], was die Mission zum ersten Mal braucht. */
  open(pages, book, challenge, names = []) {
    this.pages = pages;
    this.box.querySelector('.names p').replaceChildren(...names.flatMap(([title, code], i) => [
      i ? ', ' : '', `${title} = `, Object.assign(document.createElement('code'), { textContent: code })]));
    this.names = names.length > 0;
    this.kind = challenge ? tr('Köpfchen-Aufgabe', 'Think-smart task') : tr('Erklärung', 'Explanation');
    const button = this.box.querySelector('[data-book]');
    button.hidden = !book;
    button.onclick = () => { this.box.close(''); book(); };
    this.box.returnValue = '';
    if (!this.box.open) this.box.showModal();
    this.go(0);
  }

  go(index) {
    this.index = index;
    const page = this.pages[index], { box } = this, last = index + 1 === this.pages.length;
    const part = (selector) => box.querySelector(selector);
    part('.concept-head small').textContent = this.kind + (this.pages.length > 1 ? ` · ${tr(`${index + 1} von ${this.pages.length}`, `${index + 1} of ${this.pages.length}`)}` : '');
    part('h2').textContent = page.title;
    part('.what').replaceChildren(...withSlots(page.what));
    part('section').hidden = !page.form;
    part('pre').replaceChildren(...withSlots(page.form, this.paint));
    part('section small').hidden = !page.form.includes('‹');
    part('.how').replaceChildren(...withSlots(page.how));
    part('.words p').textContent = page.words;
    part('.names').hidden = !last || !this.names;
    part('.concept-end').hidden = !last;
    this.back.hidden = index === 0;
    this.next.textContent = last ? tr('Selbst ausprobieren', 'Try it yourself') : tr('Weiter', 'Next');
    part('.concept-body').scrollTop = 0;
    this.next.focus();
  }
}
