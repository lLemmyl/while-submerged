// Fenster „Rätsel“: Code lesen statt schreiben. Die richtige Antwort kennt nur der Server, siehe game/riddles.py.
import { tr } from './lang.js';
import { turnPage } from './leaf.js';

const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };

export class Riddles {
  /** riddles: siehe riddles.overview(), open(): die freigeschalteten, solved(): Schlüssel der gelösten, check(key, answer), gain(reward) -> Text, coming(): wann das nächste kommt, offered(): steht gerade eins auf der Missionskarte?, aside(): dort keins mehr anbieten */
  constructor(box, { open, solved, check, gain, paint, coming, offered, aside }) {
    Object.assign(this, { box, unlocked: open, solved, check, gain, paint, coming, offered });
    this.part = (selector) => box.querySelector(selector);
    this.part('.close').onclick = () => box.close();
    this.part('.aside').onclick = () => { aside(); this.part('.aside').hidden = true; this.part('.next').textContent = tr('Alles klar. Hier im Spielmenü bleiben sie immer offen.', 'All right. They always stay open here in the game menu.'); };
    this.part('[data-back]').onclick = () => this.step(-1);
    this.part('[data-next]').onclick = () => this.step(1);
  }

  /** Ohne riddle das erste ungelöste. */
  open(riddle) {
    const all = this.unlocked(), solved = this.solved();
    this.show(riddle ?? all.find((r) => !solved.includes(r.key)) ?? all[0]);
    if (!this.box.open) this.box.showModal();
    this.part('.riddle-body').focus();
  }

  step(by) {
    const all = this.unlocked(), at = all.findIndex((r) => r.key === this.riddle.key);
    if (all[at + by]) this.turn(all[at + by]);
  }

  turn(riddle) {
    const at = (r) => this.unlocked().findIndex((one) => one.key === r.key);
    turnPage(this.part('.folio'), () => this.show(riddle), at(riddle) > at(this.riddle));
  }

  show(riddle) {
    const all = this.unlocked(), at = all.findIndex((r) => r.key === riddle.key);
    this.riddle = riddle;
    this.done = false;
    this.lines = [...riddle.cards];
    this.fills = Array(riddle.gaps).fill(null);
    this.gap = 0;
    this.part('small').textContent = tr(`${at + 1} von ${all.length}`, `${at + 1} of ${all.length}`) + (this.solved().includes(riddle.key) ? tr(' · ✓ gelöst', ' · ✓ solved') : '');
    this.part('.question').textContent = riddle.question;
    this.part('.shows').hidden = !riddle.shows;
    this.part('.shows').textContent = riddle.shows;
    this.part('[data-back]').disabled = at === 0;
    this.part('[data-next]').disabled = at === all.length - 1;
    this.part('.next').textContent = at === all.length - 1 ? this.coming() : '';
    this.part('.aside').hidden = !this.offered();
    this.part('.riddle-body').scrollTop = 0;
    this.say('');
    this.draw();
  }

  say(text, kind = '') {
    const box = this.part('.verdict');
    box.className = `verdict ${kind}`;
    box.textContent = text;
    if (text) box.scrollIntoView({ block: 'nearest' });
  }

  draw() {
    const { kind, code } = this.riddle, source = this.part('.source'), cards = this.part('.cards');
    source.hidden = kind === 'order';
    cards.className = `cards ${kind}`;
    if (kind === 'print') {
      source.replaceChildren(...this.paint(code));
      cards.replaceChildren(...this.riddle.cards.map((text) => el('button', { type: 'button', textContent: text, onclick: (e) => this.answer([text], e.currentTarget) })));
    } else if (kind === 'gap') {
      source.replaceChildren(...code.split(/(‹\d›)/).flatMap((piece) => {
        const n = Number(/^‹(\d)›$/.exec(piece)?.[1]) - 1;
        if (!(n >= 0)) return this.paint(piece);
        const button = el('button', { type: 'button', className: 'hole', textContent: this.fills[n] ?? ' ? ', onclick: () => { this.gap = n; this.fills[n] = null; this.draw(); source.querySelectorAll('.hole')[n].focus(); } });
        button.ariaLabel = tr(`Lücke ${n + 1}: ${this.fills[n] ?? 'leer'}`, `Gap ${n + 1}: ${this.fills[n] ?? 'empty'}`);
        button.classList.toggle('now', n === this.gap && !this.done);
        button.disabled = this.done;
        return [button];
      }));
      cards.replaceChildren(...this.riddle.cards.map((text) => el('button', { type: 'button', textContent: text, disabled: this.done, onclick: () => this.fill(text) })));
    } else {
      cards.replaceChildren(...this.lines.map((line, i) => {
        const move = (by, sign, label) => {
          const button = el('button', { type: 'button', textContent: sign, title: label, disabled: this.done || !(i + by in this.lines), onclick: () => this.move(i, by) });
          button.ariaLabel = `${label}: ${line.trim()}`;
          button.dataset.by = by;
          return button;
        };
        return el('div', { className: 'line' }, el('code', {}, ...this.paint(line)), move(-1, '↑', tr('Nach oben', 'Move up')), move(1, '↓', tr('Nach unten', 'Move down')));
      }));
    }
    this.buttons();
  }

  buttons() {
    const main = this.part('.primary'), left = this.unlocked().filter((r) => r.key !== this.riddle.key && !this.solved().includes(r.key));
    main.hidden = this.riddle.kind === 'print' && !this.done;
    main.disabled = !this.done && this.fills.includes(null);
    main.textContent = !this.done ? tr('Prüfen', 'Check') : left.length ? tr('Nächstes Rätsel', 'Next puzzle') : tr('Fertig', 'Done');
    main.onclick = () => {
      if (!this.done) this.answer(this.riddle.kind === 'order' ? this.lines : this.fills);
      else if (left.length) this.turn(left[0]);
      else this.box.close();
    };
  }

  move(i, by) {
    [this.lines[i], this.lines[i + by]] = [this.lines[i + by], this.lines[i]];
    this.say('');
    this.draw();
    const row = this.part('.cards').children[i + by], same = row.querySelector(`[data-by="${by}"]`);
    (same.disabled ? row.querySelector('button:enabled') : same)?.focus();
  }

  fill(text) {
    this.fills[this.gap] = text;
    const next = this.fills.indexOf(null);
    if (next >= 0) this.gap = next;
    this.say('');
    this.draw();
    if (next < 0) this.part('.primary').focus(); else [...this.part('.cards').children].find((n) => n.textContent === text)?.focus();
  }

  async answer(given, button) {
    const riddle = this.riddle, { right, text, reward } = await this.check(riddle.key, given);
    if (riddle !== this.riddle || this.done) return;   // inzwischen weitergeblättert
    if (button) {
      button.classList.add(right ? 'right' : 'wrong');
      button.disabled = true;
    }
    if (!right) { this.say(`${tr('Noch nicht.', 'Not yet.')} ${text}`, 'bad'); return; }
    this.done = true;
    if (button) { for (const other of this.part('.cards').children) other.disabled = true; this.buttons(); } else this.draw();
    this.say([`${tr('Richtig!', 'Correct!')} ${text}`, this.gain(reward)].filter(Boolean).join('  '), 'good');
    this.part('.primary').focus();
  }
}
