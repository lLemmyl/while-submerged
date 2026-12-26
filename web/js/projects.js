// Fenster „Projekte“: freie Aufgaben am Ende eines Abschnitts, siehe game/projects.py.
import { tr } from './lang.js';

const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };

/** open: die freigeschalteten Projekte, done(p), begun(p): Datei schon da, busy: Schlüssel des offenen, prize(p) -> Text, start(p), coming: Satz, wann das nächste kommt, aside: nicht mehr auf der Missionskarte anbieten, null = steht dort gerade nicht */
export function showProjects(box, { open, done, begun, busy, prize, start, coming, aside }) {
  const list = box.querySelector('.projects-list');
  box.querySelector('small').textContent = open.length ? tr(`${open.filter(done).length} von ${open.length} geschafft`, `${open.filter(done).length} of ${open.length} done`) : '';
  // Das neueste zuerst, geschaffte ans Ende
  const sorted = [...open].reverse().sort((a, b) => done(a) - done(b));
  list.replaceChildren(...sorted.map((p) => {
    const ready = done(p), button = el('button', { type: 'button', className: ready ? '' : 'primary', onclick: () => { box.close(); start(p); } },
      busy === p.key ? tr('Zurück zum Projekt', 'Back to the project') : ready ? tr('Noch einmal öffnen', 'Open again') : begun(p) ? tr('Weiterbauen', 'Keep building') : tr('Anfangen', 'Start building'));
    button.ariaLabel = `${button.textContent}: ${p.title}`;
    return el('article', { className: ready ? 'done' : '' }, el('h3', { textContent: p.title }, ...(ready ? [el('small', { textContent: tr('✓ geschafft', '✓ done') })] : [])), el('p', { textContent: p.text }),
      el('div', {}, el('small', { textContent: ready ? '' : `${tr('Belohnung', 'Reward')}: ${prize(p)}` }), button));
  }), ...(coming ? [el('p', { className: 'next', textContent: coming })] : []));
  const away = box.querySelector('.aside');
  away.hidden = !aside;
  away.onclick = () => { aside(); away.hidden = true; };
  box.showModal();
  list.scrollTop = 0;
  list.focus();
}
