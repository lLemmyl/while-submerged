// Das Fenster „Erklärung“: alles Neue einzeln erklärt, bevor die Mission es verlangt.
import { drawing } from './book.js';
import { tr } from './lang.js';
import { turnPage } from './leaf.js';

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
  /** story: { title, text, picture }, kommt als eigene erste Seite. picture: Tuschezeichnung zum Thema */
  open(pages, book, challenge, names = [], story = null, picture = '') {
    this.picture = picture;
    this.sketch = story?.picture;
    this.pages = story ? [{ story: true, title: story.title, what: story.text, form: '', how: '', words: '' }, ...pages] : pages;
    this.told = Number(Boolean(story));
    this.box.querySelector('.names p').replaceChildren(...names.flatMap(([title, code], i) => [
      i ? ', ' : '', `${title} = `, Object.assign(document.createElement('code'), { textContent: code })]));
    this.names = names.length > 0;
    this.kind = challenge ? tr('Köpfchen-Aufgabe', 'Think-smart task') : tr('Erklärung', 'Explanation');
    const button = this.box.querySelector('[data-book]');
    this.book = button;
    this.chapter = Boolean(book);
    button.onclick = () => { this.box.close(''); book(); };
    this.box.returnValue = '';
    this.turned = false;
    if (!this.box.open) this.box.showModal();
    this.go(0);
  }

  go(index) {
    const before = this.index;
    this.index = index;
    if (index === 0 && !this.turned) this.fill(index);   // gerade erst aufgeschlagen
    else turnPage(this.box.querySelector('.concept-body'), () => this.fill(index), index > before);
    this.turned = true;
    this.next.focus();
  }

  fill(index) {
    this.onpage?.();
    const page = this.pages[index], { box } = this, last = index + 1 === this.pages.length;
    const part = (selector) => box.querySelector(selector), place = index + 1 - this.told, count = this.pages.length - this.told;
    part('.folio').classList.toggle('story', Boolean(page.story));
    part('.concept-head small').textContent = page.story ? tr('Logbuch', 'Logbook') : this.kind + (count > 1 ? ` · ${tr(`${place} von ${count}`, `${place} of ${count}`)}` : '');
    part('h2').textContent = page.title;
    const picture = page.story ? this.sketch : this.picture;
    part('.picture').replaceChildren(...(picture ? [drawing(picture)] : []));
    part('.what').replaceChildren(...withSlots(page.what));
    part('section').hidden = !page.form;
    part('pre').replaceChildren(...withSlots(page.form, this.paint));
    part('section small').hidden = !page.form.includes('‹');
    part('.how').replaceChildren(...withSlots(page.how));
    part('.words').hidden = part('.how').hidden = Boolean(page.story);
    part('.words p').textContent = page.words;
    part('.names').hidden = !last || !this.names;
    part('.concept-end').hidden = !last;
    this.book.hidden = !this.chapter || Boolean(page.story);
    this.back.hidden = index === 0;
    this.next.textContent = last ? tr('Selbst ausprobieren', 'Try it yourself') : tr('Weiter', 'Next');
    part('.concept-body').scrollTop = 0;
  }
}
