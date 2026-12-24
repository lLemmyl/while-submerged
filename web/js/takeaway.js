// Fenster „Programm mitnehmen“: eigene Programme als Datei, siehe game/takeaway.py.
import { tr } from './lang.js';

const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };

/** programs: siehe takeaway.overview, fix(Datei, Zeile), save(Datei) -> Name der gespeicherten Datei */
export function showTakeaway(box, { programs, fix, save }) {
  const list = box.querySelector('.projects-list'), free = (p) => !p.broken && !p.commands.length;
  const row = (p) => {
    const note = el('p', {}), side = el('small', { role: 'status' }), line = el('div', {}, side);
    if (p.broken) {
      note.textContent = tr(`In ${p.broken[0]}, Zeile ${p.broken[1]}, versteht Python etwas nicht. Ist das behoben, kannst du es mitnehmen.`, `Python does not understand something in ${p.broken[0]}, line ${p.broken[1]}. Once that is fixed, you can take it with you.`);
      line.append(el('button', { type: 'button', onclick: () => { box.close(); fix(...p.broken); } }, tr('Zur Zeile', 'Go to the line')));
    } else if (p.commands.length) {
      const some = p.commands.slice(0, 3).map((name) => (/^[a-z]/.test(name) ? `${name}()` : name)).join(', '), more = p.commands.length > 3;
      note.textContent = tr(`Bleibt im Spiel, denn es benutzt ${some}${more ? ' und mehr' : ''}. Das gibt es nur hier.`, `Stays in the game, because it uses ${some}${more ? ' and more' : ''}. That only exists here.`);
    } else {
      const others = p.files.slice(1);
      note.textContent = others.length ? tr(`Läuft ohne das Spiel, zusammen mit ${others.join(', ')}.`, `Runs without the game, together with ${others.join(', ')}.`) : tr('Läuft ohne das Spiel.', 'Runs without the game.');
      const button = el('button', { type: 'button', className: 'primary' }, tr('Als Datei speichern', 'Save as a file'));
      button.ariaLabel = `${button.textContent}: ${p.title}`;
      button.onclick = async () => {
        let name;
        try { name = await save(p.name); } catch (error) { side.textContent = error.message; return; }
        side.textContent = name.endsWith('.zip') ? tr(`„${name}“: erst entpacken, dann ${p.name} öffnen.`, `“${name}”: unpack it first, then open ${p.name}.`) : tr(`Gespeichert als „${name}“`, `Saved as “${name}”`);
      };
      line.append(button);
    }
    return el('article', { className: free(p) ? '' : 'done' }, el('h3', { textContent: p.title }), note, ...(line.children.length > 1 ? [line] : []));
  };
  const hint = programs.some(free) ? [] : [el('p', { className: 'next', textContent: tr('Noch ist nichts dabei, das ohne das Spiel läuft. Leg mit dem + über dem Code ein neues Skript an und schreib etwas ohne Drohne, zum Beispiel ein Quiz mit print() und input().',
    'Nothing here runs without the game yet. Create a new script with the + above your code and write something without the drone, for example a quiz with print() and input().') })];
  list.replaceChildren(...hint, ...[...programs].sort((a, b) => free(b) - free(a)).map(row));
  box.querySelector('.takeaway-how').hidden = !programs.some(free);
  box.showModal();
  list.scrollTop = 0;
  list.focus();
}
