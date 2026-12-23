// Fenster „Freies Spiel“ nach der Station: Aufgabe des Tages, eigenes Ziel und Ideen. Regeln: game/freeplay.py.
import { tr } from './lang.js';

const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };

/** Balken wie auf der Missionskarte. goals: [[Rohstoff, erreicht, nötig, Beschriftung]] */
export function bars(goals, resources, number) {
  return goals.map(([item, have, need, label]) => {
    const row = el('div', { className: have >= need ? 'full' : '' }, label, el('b', { textContent: `${number(Math.min(have, need))} ${tr('von', 'of')} ${number(need)}` }), el('i'));
    row.style.setProperty('--c', resources[item].color);
    row.style.setProperty('--p', `${Math.min(1, have / need) * 100}%`);
    return row;
  });
}

export class FreePlay {
  /** state() -> Zustand, resources, number(n), swap(), aim(kind, item, amount), upgrades() öffnet die Upgrades */
  constructor(box, tools) {
    Object.assign(this, { box, ...tools });
    this.part = (selector) => box.querySelector(selector);
    this.part('.close').onclick = () => box.close();
    this.part('[data-swap]').onclick = () => tools.swap();
    this.part('[data-upgrades]').onclick = () => { box.close(); tools.upgrades(); };
    const item = this.part('[name=item]'), amount = this.part('[name=amount]');
    for (const [key, r] of Object.entries(this.resources)) item.append(el('option', { value: key, textContent: r.name }));
    this.part('form').onsubmit = (e) => { e.preventDefault(); if (amount.reportValidity()) tools.aim(this.part('[name=kind]').value, item.value, Number(amount.value)); };
  }

  open() {
    this.drawn = null;
    this.draw();
    this.box.showModal();
    this.part('.free-body').scrollTop = 0;
    this.part('.free-body').focus();
  }

  /** Läuft bei jedem neuen Zustand, solange das Fenster offen ist. Das Formular bleibt dabei, wie es ist. */
  draw() {
    const state = this.state(), free = state.free, key = JSON.stringify([free, state.levels.outer_field]);
    if (!free || this.drawn === key) return;
    this.drawn = key;
    const { counts, own } = free, days = counts[0];
    this.part('.missions-head small').textContent = days ? tr(`${days} ${days === 1 ? 'Aufgabe' : 'Aufgaben'} geschafft`, `${days} ${days === 1 ? 'task' : 'tasks'} done`) : '';
    this.part('.free-day h4').textContent = `${free.done ? '✓ ' : ''}${free.title}`;
    this.part('.free-day p').textContent = free.done ? tr('Geschafft! Morgen wartet die nächste auf dich.', 'Done! The next one is waiting for you tomorrow.') : free.text;
    this.part('.free-day .goals').replaceChildren(...bars(free.goals, this.resources, this.number));
    this.part('.free-day small').textContent = free.done ? '' : `${tr('Belohnung', 'Reward')}: ${free.reward}. ${tr('Die Aufgabe bleibt, bis du sie geschafft hast.', 'The task stays until you have finished it.')}`;
    this.part('[data-swap]').hidden = !free.old || free.done;
    const mine = this.part('.free-own');
    mine.querySelector('.goals').replaceChildren(...(own ? bars(own.goals, this.resources, this.number) : []));
    mine.querySelector('p').textContent = own?.done ? tr('✓ Erreicht! Setz dir gleich das nächste.', '✓ Reached! Why not set the next one?')
      : own ? tr('Es zählt alles ab dem Moment, in dem du es gesetzt hast.', 'Everything counts from the moment you set it.')
        : tr('Was soll deine Farm schaffen? Such dir etwas aus, das Spiel zählt mit.', 'What should your farm achieve? Pick something and the game keeps count.');
    this.part('form button').textContent = own && !own.done ? tr('Ziel ändern', 'Change goal') : tr('Ziel setzen', 'Set goal');
    this.part('.free-room').hidden = state.levels.outer_field >= 2;
  }
}
