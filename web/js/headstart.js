// Fenster „Weiter vorn einsteigen“, „Deine Befehle“ und „Früher einsteigen“. Fragen und Auswertung kennt nur der Server, siehe game/headstart.py.
import { tr } from './lang.js';
import { turnPage } from './leaf.js';

/** Antworten, die nur aus Zeichen bestehen, bekommen für Vorlese-Programme ein Wort */
const spoken = (text) => ({ '+': 'plus', '-': tr('minus', 'minus'), '*': tr('mal', 'times'), '/': tr('geteilt durch', 'divided by'), '//': tr('ganzzahlig geteilt durch', 'floor divided by'), '%': tr('Rest von', 'modulo'), '=': tr('gleich', 'equals'), '==': tr('ist gleich', 'is equal to'), '!=': tr('ist nicht gleich', 'is not equal to'), '<': tr('kleiner als', 'less than'), '>': tr('größer als', 'greater than'), '<=': tr('kleiner oder gleich', 'less than or equal to'), '>=': tr('größer oder gleich', 'greater than or equal to') })[text.trim()] ?? text;

const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
const parts = (box) => ({ body: box.querySelector('.head-body'), count: box.querySelector('small'), main: box.querySelector('.primary'), no: box.querySelector('[data-cancel]'), title: box.querySelector('h2') });

/** Auswahl eines Einstiegs mit dem, was dort kommt. extra(station) -> weitere Zeile */
function choice(places, chosen, label, extra) {
  const select = el('select', {}, ...places.map((s, i) => el('option', { value: i, textContent: s.title }))), ahead = el('p', { className: 'ahead' }), gives = el('p', { className: 'gives' });
  const draw = () => { const s = places[select.value]; ahead.textContent = s.ahead; gives.textContent = extra?.(s) ?? ''; gives.hidden = !gives.textContent; };
  select.value = Math.max(0, chosen);
  select.onchange = draw;
  draw();
  return { nodes: [el('label', {}, el('span', { textContent: label }), select), ahead, gives], select, place: () => places[select.value] };
}

/** Der Knopf bleibt gesperrt, bis die Seite neu lädt oder es nicht geklappt hat. */
const once = (button, job) => async () => { button.disabled = true; try { await job(); } finally { button.disabled = false; } };

/** stations: die Einstiege, die noch vor einem liegen. begun: Das Spiel ist schon über den Anfang hinaus. ask(answers) -> nächste Frage oder Ergebnis, stock(items) -> Text, begin(key) */
export function openHeadStart(box, { stations, begun, ask, paint, stock, begin, guard }) {
  const { body, count, main, no, title } = parts(box), answers = [];
  box.querySelector('.close').onclick = () => box.close();
  title.textContent = tr('Weiter vorn einsteigen', 'Skip ahead');

  const result = ({ station, topics, why, answers: looked }) => {
    count.textContent = '';
    const at = stations.findIndex((s) => s.key === station), fits = at >= 0;
    const pick = choice(stations, at, tr('Einstieg', 'Starting point'), (s) => `${tr('Du bekommst dafür', 'You get for this')}: ${[...s.gives, ...stock(s.items)].join(', ')}.`);
    const names = { known: tr('Das kannst du', 'You know this'), shaky: tr('Wackelt noch', 'Still a bit shaky'), new: tr('Neu für dich', 'New to you') };
    body.replaceChildren(
      el('p', { className: 'why', textContent: why }), ...pick.nodes,
      el('p', { className: 'legend', ariaHidden: 'true' }, ...Object.entries(names).filter(([state]) => topics.some((t) => t.state === state)).map(([state, name]) => el('span', { className: state, textContent: name }))),
      el('ul', { className: 'topics' }, ...topics.map((t) => el('li', { className: t.state }, el('b', { textContent: t.name }), el('small', { textContent: t.what }), el('span', { textContent: names[t.state] })))),
      el('p', { className: 'quiet', textContent: tr('Danach zeige ich dir kurz die Befehle, die du bis dahin benutzt hättest. Was du überspringst, kannst du unter „Alle Missionen“ jederzeit nachholen.',
        'After that I will briefly show you the commands you would have used by then. You can catch up on whatever you skip at any time under “All missions”.') }),
      ...(looked.length ? [el('details', { ontoggle: (e) => { if (e.target.open) e.target.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, el('summary', { textContent: tr('Deine Antworten ansehen', 'Look at your answers') }), ...looked.map((q) => el('section', {},
        el('pre', {}, ...paint(q.code)),
        el('p', {}, el('b', { className: q.right ? 'right' : '', textContent: q.right ? tr('Stimmt.', 'Right.') : q.kind === 'print' ? tr('Es kommt heraus:', 'It prints:') : tr('So geht es:', 'This is how it works:') }), ' ',
          ...(!q.right && q.kind === 'print' ? [el('code', { textContent: q.solution[0].replaceAll('\n', ' ⏎ ') }), ' '] : []), q.why))))] : []));
    no.textContent = fits ? tr('Abbrechen', 'Cancel') : begun ? tr('Hier bleiben', 'Stay here') : tr('Ganz vorn anfangen', 'Start at the beginning');
    no.className = '';
    no.onclick = () => box.close();
    main.hidden = main.disabled = no.disabled = false;
    main.textContent = tr('Hier einsteigen', 'Start here');
    main.classList.toggle('calm', !fits);
    main.onclick = once(main, () => begin(pick.place().key));
    body.scrollTop = 0;
    (fits ? main : no).focus();
  };

  const next = async () => {
    const step = await ask(answers);
    if (!box.open) return;
    const fill = () => (step.result ? result(step.result) : question(step));
    if (body.childElementCount) turnPage(body, fill); else fill();
  };

  const question = ({ next: q, number, most }) => {
    const answer = guard(async (given) => {
      for (const node of box.querySelectorAll('.head-body :is(button, input), .dialog-buttons button')) node.disabled = true;
      answers.push([q.key, given]);
      try { await next(); } catch (e) { answers.pop(); question({ next: q, number, most }); throw e; }   // dieselbe Frage noch einmal
    });
    count.textContent = tr(`Frage ${number} von höchstens ${most}`, `Question ${number} of up to ${most}`);
    const ways = { print: tr('Was gibt dieses Programm aus?', 'What does this program print?'), gap: tr('Was gehört in die Lücken?', 'What belongs in the gaps?'), line: tr('Schreib die fehlende Zeile.', 'Write the missing line.') };
    const source = el('pre'), cards = el('div', { className: `cards ${q.kind}` }), holes = (q.code.match(/‹\d›/g) ?? []).length, fills = Array(holes).fill(null);
    let gap = 0, field;
    main.hidden = q.kind === 'print';
    no.disabled = false;
    main.disabled = true;
    main.textContent = tr('Weiter', 'Next');
    main.classList.remove('calm');
    main.onclick = () => answer(field ? [field.value] : [...fills]);
    const draw = () => {
      source.replaceChildren(...q.code.split(/(‹\d›)/).flatMap((piece) => {
        const n = Number(/^‹(\d)›$/.exec(piece)?.[1]) - 1;
        if (!(n >= 0)) return paint(piece);
        if (q.kind === 'line') return [field];
        const hole = el('button', { type: 'button', className: `hole${n === gap && fills.includes(null) ? ' now' : ''}`, textContent: fills[n] ?? ' ? ', ariaLabel: fills[n] === null ? tr('Lücke', 'Gap') : spoken(fills[n]), onclick: () => { gap = n; fills[n] = null; draw(); source.querySelectorAll('.hole')[n].focus(); } });
        hole.ariaLabel = tr(`Lücke ${n + 1}: ${fills[n] ?? 'leer'}`, `Gap ${n + 1}: ${fills[n] ?? 'empty'}`);
        return [hole];
      }));
      main.disabled = field ? !field.value.trim() : fills.includes(null);
    };
    if (q.kind === 'line') {
      field = el('input', { type: 'text', className: 'write', maxLength: 200, spellcheck: false, autocomplete: 'off', autocapitalize: 'off', placeholder: tr('deine Zeile', 'your line'), ariaLabel: tr('Fehlende Zeile', 'Missing line') });
      field.oninput = () => { main.disabled = !field.value.trim(); };
      field.onkeydown = (e) => { if (e.key === 'Enter' && field.value.trim()) { e.preventDefault(); main.onclick(); } };
    }
    cards.replaceChildren(...q.cards.map((text) => el('button', { type: 'button', textContent: text, ariaLabel: spoken(text), onclick: q.kind === 'print' ? () => answer([text]) : () => {
      fills[gap] = text;
      const empty = fills.indexOf(null);
      if (empty >= 0) gap = empty;
      draw();
      if (empty < 0) main.focus();
    } })));
    draw();
    body.replaceChildren(
      ...(number === 1 ? [el('p', { className: 'quiet', textContent: tr('Ein paar kleine Programme, dann schlage ich dir eine Stelle vor, die zu dir passt. Raten bringt nichts, „Weiß ich nicht“ hilft genauso.',
        'A few small programs, then I will suggest a place that suits you. Guessing gains nothing, “I don’t know” helps just as much.') })] : []),
      el('p', { className: 'question', textContent: ways[q.kind] }),
      ...(q.task ? [el('p', { textContent: q.task })] : []),
      source, ...(q.shows ? [el('p', { className: 'quiet', textContent: tr('Das soll herauskommen:', 'This is what should come out:') }), el('pre', { className: 'shows', textContent: q.shows })] : []),
      ...(q.cards.length ? [cards] : []));
    no.className = 'unsure';   // immer zu sehen, auch wenn die Frage rollt
    no.textContent = tr('Weiß ich nicht', 'I don’t know');
    no.onclick = () => answer(null);
    body.scrollTop = 0;
    (field ?? body).focus();
  };

  main.hidden = no.disabled = true;
  no.textContent = tr('Weiß ich nicht', 'I don’t know');
  body.replaceChildren();
  if (!box.open) box.showModal();
  return next();
}

/** Nach einem Sprung doch lieber weiter vorn anfangen. places: vom nächsten bis zu der Stelle vor dem Sprung. practice: Übungen sind gerade aus */
export function openEarlier(box, { places, practice, back }) {
  const { body, count, main, no, title } = parts(box);
  no.onclick = box.querySelector('.close').onclick = () => box.close();
  no.className = '';
  no.disabled = false;
  title.textContent = tr('Früher einsteigen', 'Start a bit earlier');
  count.textContent = '';
  const pick = choice(places, 0, tr('Einstieg', 'Starting point'));
  body.replaceChildren(
    el('p', { textContent: tr('Zu weit vorn? Das merkt man erst, wenn man dort ist. Such dir aus, wo es weitergehen soll.', 'Too far ahead? You only find out once you are there. Choose where you want to carry on.') }),
    ...pick.nodes,
    el('p', { className: 'quiet', textContent: tr('Du verlierst nichts: Lager, Upgrades und alles Geschaffte bleiben. Nur die Missionen dazwischen kommen wieder dran.', 'You lose nothing: your store, upgrades and everything you have completed stay. Only the missions in between come up again.')
      + (practice ? tr(' Die Übungen sind dann wieder dabei.', ' The exercises are included again then.') : '') }));
  no.textContent = tr('Hier bleiben', 'Stay here');
  main.hidden = main.disabled = false;
  main.classList.remove('calm');
  main.textContent = tr('Dort weitermachen', 'Carry on there');
  main.onclick = once(main, () => back(pick.place().key));
  box.showModal();
  main.focus();
}

/** Die Befehle bis hierher. groups: siehe game/toolbox.py, attempt(name, code) öffnet das Beispiel, catchUp(nummer) holt eine Mission nach, title(nummer) */
export function openToolbox(box, { groups, paint, attempt, catchUp, title }) {
  const body = box.querySelector('.tools-body');
  box.querySelector('.close').onclick = box.querySelector('.primary').onclick = () => box.close();
  box.querySelector('nav').replaceChildren(...groups.map((g) => el('button', { type: 'button', textContent: g.title, onclick: () => body.querySelector(`[data-group="${g.key}"]`).scrollIntoView({ block: 'start', behavior: 'smooth' }) })));
  body.replaceChildren(...groups.map((g) => {
    const section = el('section', {}, el('h3', { textContent: g.title }), el('p', { textContent: g.about }),
      el('dl', {}, ...g.commands.flatMap(([, form, what]) => [el('dt', {}, el('code', {}, ...paint(form))), el('dd', { textContent: what })])),
      el('pre', {}, ...paint(g.code)));
    section.dataset.group = g.key;
    const buttons = [];
    if (g.file) buttons.push(el('button', { type: 'button', className: 'try', textContent: tr('Ausprobieren', 'Try it'), onclick: () => attempt(g.file, g.code) }));
    if (g.teaches.length) buttons.push(el('button', { type: 'button', textContent: tr(`Mission „${title(g.teaches[0])}“ nachholen`, `Catch up on “${title(g.teaches[0])}”`), onclick: () => catchUp(g.teaches[0]) }));
    if (buttons.length) section.append(el('div', { className: 'tools-try' }, ...buttons));
    return section;
  }));
  if (!box.open) box.showModal();
  body.scrollTop = 0;
  body.focus();
}
