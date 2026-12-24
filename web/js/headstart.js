// Fenster „Weiter vorn einsteigen“: ein paar Fragen, dann ein Vorschlag, den man selbst ändern kann. Siehe game/headstart.py.
import { tr } from './lang.js';

const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };

/** stations: die Einstiege, die noch vor einem liegen. check(question, answer) -> richtig?, stock(items) -> Text, begin(key) */
export function openHeadStart(box, { stations, check, paint, stock, begin }) {
  const body = box.querySelector('.head-body'), count = box.querySelector('small'), main = box.querySelector('.primary'), no = box.querySelector('[data-cancel]');
  no.onclick = box.querySelector('.close').onclick = () => box.close();

  const result = (passed) => {
    count.textContent = '';
    const select = el('select', {}, ...stations.map((s, i) => el('option', { value: i, textContent: s.title }))), gives = el('p', { className: 'gives' });
    const draw = () => { const s = stations[select.value]; gives.textContent = `${tr('Du bekommst dafür', 'You get for this')}: ${[...s.gives, ...stock(s.items)].join(', ')}.`; };
    select.value = Math.max(0, passed - 1);
    select.onchange = draw;
    draw();
    body.replaceChildren(
      el('p', { textContent: passed ? tr('Das passt zu deinen Antworten. Du kannst auch einen anderen Einstieg wählen.', 'This fits your answers. You can also choose a different starting point.')
        : tr('Unser Tipp: Fang ganz vorn an, die ersten Missionen sind kurz. Du kannst trotzdem weiter vorn einsteigen.', 'Our tip: start at the very beginning, the first missions are short. You can still skip ahead if you like.') }),
      el('label', {}, el('span', { textContent: tr('Einstieg', 'Starting point') }), select), gives,
      el('p', { className: 'quiet', textContent: tr('Was du überspringst, kannst du unter „Alle Missionen“ jederzeit nachholen. Die Befehle für die Drohne stehen im Handbuch unter „Nachschlagen“.',
        'You can catch up on whatever you skip at any time under “All missions”. The commands for the drone are in the handbook under “Reference”.') }));
    no.textContent = passed ? tr('Abbrechen', 'Cancel') : tr('Ganz vorn anfangen', 'Start at the beginning');
    main.hidden = false;
    main.textContent = tr('Hier einsteigen', 'Start here');
    main.classList.toggle('calm', !passed);
    main.onclick = async () => { main.disabled = true; try { await begin(stations[select.value].key); } finally { main.disabled = false; } };
    select.focus();
  };

  const ask = (i) => {
    if (i === stations.length) { result(i); return; }
    const s = stations[i], answer = async (text) => {
      for (const b of body.querySelectorAll('button')) b.disabled = true;
      if (text !== null && await check(s.question, text)) ask(i + 1); else result(i);
    };
    count.textContent = stations.length < 2 ? '' : tr(`Frage ${i + 1} von höchstens ${stations.length}`, `Question ${i + 1} of up to ${stations.length}`);
    body.replaceChildren(el('p', { textContent: tr('Was gibt dieses Programm aus?', 'What does this program print?') }), el('pre', {}, ...paint(s.code)),
      el('div', { className: 'cards print' }, ...s.cards.map((text) => el('button', { type: 'button', textContent: text, onclick: () => answer(text) }))),
      el('button', { type: 'button', className: 'unsure', textContent: tr('Weiß ich nicht', 'I don’t know'), onclick: () => answer(null) }));
    body.scrollTop = 0;
    body.focus();
  };

  no.textContent = tr('Abbrechen', 'Cancel');
  main.hidden = true;
  box.showModal();
  ask(0);
}
