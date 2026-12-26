// Entwicklermodus: eine Leiste mit Knöpfen, um überall hinzuspringen und alles einmal auszulösen, siehe game/developer.py
import { tr } from './lang.js';

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

export class DeveloperBar {
  /** do: Funktionen des Spiels, siehe main.js. Jeder Knopf ruft genau eine davon auf. */
  constructor(box, game, actions) {
    this.box = box;
    this.game = game;
    this.actions = actions;
    const act = (action, value, key) => () => actions.dev(action, value, key);
    const button = (text, onclick) => el('button', { type: 'button', textContent: text, onclick });
    const row = (...items) => el('div', { className: 'dev-row' }, ...items);
    const part = (title, ...rows) => el('details', { open: innerHeight > 700 }, el('summary', { textContent: title }), ...rows);

    // Alle Missionen nach Abschnitten
    this.missions = el('select', { ariaLabel: tr('Mission', 'Mission') });
    let group;
    game.missions.forEach((m, i) => {
      if (group?.label !== m.section[0]) this.missions.append(group = el('optgroup', { label: m.section[0] }));
      group.append(el('option', { value: m.key, textContent: `${i + 1}. ${m.title}` }));
    });
    this.missions.append(el('option', { value: 'end', textContent: tr('Alles geschafft: freies Spiel', 'Everything done: free play') }));
    this.missions.onchange = () => actions.jump(this.missions.value);
    const hop = (by) => () => {
      const last = this.missions.options.length - 1, at = Math.max(0, Math.min(last, this.missions.selectedIndex + by));
      if (at !== this.missions.selectedIndex) actions.jump(this.missions.options[at].value);
    };

    this.upgrades = el('select', { ariaLabel: 'Upgrade' }, ...game.upgrades.map((u) => el('option', { value: u.key, textContent: u.title })));
    this.upgrades.onchange = () => this.draw();
    this.level = el('output');
    const step = (by) => () => {
      const { key, costs } = this.upgrade, value = (actions.state()?.levels[key] ?? 0) + by;
      if (value >= 0 && value <= costs.length) actions.dev('level', value, key);
    };
    const mood = el('select', { ariaLabel: tr('Stimmung des Meers', 'Mood of the sea') }, el('option', { value: '', textContent: tr('Meer: passend zur Mission', 'Sea: to match the mission') }),
      ...[tr('Ankommen', 'Arriving'), tr('Riff', 'Reef'), tr('Werkstatt', 'Workshop'), tr('Tiefe', 'Depth'), tr('Licht', 'Light')].map((name, i) => el('option', { value: (i + 0.5) / 5, textContent: `${tr('Meer', 'Sea')}: ${name}` })),
      ...[...new Set(game.missions.map((m) => m.section[0]))].map((name, i, all) => el('option', { value: i / all.length, textContent: `${tr('Kapitel', 'Chapter')}: ${name}` })));
    mood.onchange = () => actions.mood(mood.value === '' ? null : Number(mood.value));
    const time = el('select', { ariaLabel: tr('Tageszeit', 'Time of day') }, ...[['', tr('Tageszeit: läuft von allein', 'Time of day: runs by itself')], ['morning', tr('Morgen', 'Morning')], ['noon', tr('Mittag', 'Noon')], ['evening', tr('Abend', 'Evening')], ['night', tr('Nacht', 'Night')]].map(([value, title]) => el('option', { value, textContent: title })));
    time.onchange = () => actions.daytime(time.value);
    const sounds = el('select', { ariaLabel: tr('Ton', 'Sound') }, ...Object.keys(actions.sounds).map((name) => el('option', { value: name, textContent: name })));
    this.rush = el('input', { type: 'checkbox', onchange: (e) => actions.dev('rush', e.target.checked) });

    this.body = el('div', { className: 'dev-body' },
      part(tr('Springen', 'Jump'), this.missions, row(button(tr('◀ Vorige', '◀ Previous'), hop(-1)), button(tr('Nächste ▶', 'Next ▶'), hop(1))),
        row(button(tr('Lösung eintragen', 'Fill in solution'), () => actions.solve(false)), button(tr('… und starten', '… and start'), () => actions.solve(true)))),
      part(tr('Vorräte und Upgrades', 'Supplies and upgrades'), row(button(tr('Lager voll', 'Fill storage'), act('stock', 5000000)), button(tr('Lager leer', 'Empty storage'), act('stock', 0))),
        row(button(tr('Alle Upgrades', 'All upgrades'), act('levels', true)), button(tr('Keine Upgrades', 'No upgrades'), act('levels', false))),
        row(this.upgrades, button('−', step(-1)), this.level, button('+', step(1)))),
      part(tr('Meer und Zeit', 'Sea and time'), mood, time, row(...[['whale', tr('Wal', 'Whale')], ['swarm', tr('Schwarm', 'Swarm')], ['eruption', tr('Ausbruch', 'Eruption')], ['plankton', tr('Plankton', 'Plankton')]].map(([name, title]) => button(title, () => actions.wonder(name)))), row(button(tr('Kiste', 'Chest'), act('event', null, 'chest')), button(tr('Schildkröte', 'Turtle'), act('event', null, 'turtle')), button(tr('Strömung', 'Current'), act('event', null, 'current'))),
        row(button(tr('+1 Minute', '+1 minute'), act('forward', 60)), button(tr('+10 Minuten', '+10 minutes'), act('forward', 600))),
        el('label', {}, this.rush, tr('Programme laufen 20× so schnell', 'Programs run 20× as fast'))),
      part(tr('Fortschritt', 'Progress'), row(button(tr('Alles geschafft', 'Everything done'), act('done', true)), button(tr('Alles offen', 'Everything open'), act('done', false))),
        row(button(tr('Andere Tagesaufgabe', 'Different daily task'), act('daily')), button(tr('Auffrischung anbieten', 'Offer refresher'), act('refresher')), button(tr('Rätsel und Projekte wieder offen', 'Puzzles and projects open again'), actions.puzzles))),
      part(tr('Zeigen', 'Show'), row(...Object.entries(actions.scenes).map(([name, open]) => button(name, open)))),
      part(tr('Töne', 'Sounds'), row(sounds, button(tr('Abspielen', 'Play'), () => actions.sounds[sounds.value]()))),
      button(tr('Zurück zu meinem Spiel', 'Back to my game'), actions.leave));
    const fold = button('', () => { this.body.hidden = !this.body.hidden; actions.remember(this.body.hidden); this.title(); });
    this.fold = fold;
    this.body.hidden = actions.folded;
    box.replaceChildren(fold, this.body);
    box.hidden = false;
    this.title();
  }

  get upgrade() { return this.game.upgrades.find((u) => u.key === this.upgrades.value); }

  title() {
    this.fold.textContent = `${this.body.hidden ? '▸' : '▾'} ${tr('Entwicklermodus', 'Developer mode')}`;
    this.fold.ariaExpanded = String(!this.body.hidden);
  }

  /** Zeigt, wo das Spiel gerade steht. */
  draw() {
    const state = this.actions.state();
    if (!state) return;
    const key = state.mission == null ? 'end' : this.game.missions[state.mission].key, level = `${state.levels[this.upgrade.key]} / ${this.upgrade.costs.length}`;
    if (document.activeElement !== this.missions && this.missions.value !== key) this.missions.value = key;
    if (this.level.textContent !== level) this.level.textContent = level;
    this.rush.checked = state.fast[0] > 5;
  }
}
