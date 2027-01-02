// Code-Editor auf Basis von CodeMirror, erweitert um die Spielfunktionen.
import * as CM from '../vendor/cm.js';
import { tr } from './lang.js';
import { placeFor } from './indent.js';

const { tags: t } = CM;
const colors = CM.HighlightStyle.define([
  { tag: t.comment, color: 'var(--c-comment)', fontStyle: 'italic' },
  { tag: [t.string, t.special(t.string)], color: 'var(--c-string)' },
  { tag: [t.keyword, t.operatorKeyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.self], color: 'var(--c-keyword)' },
  { tag: [t.number, t.bool, t.null], color: 'var(--c-number)' },
  { tag: [t.function(t.definition(t.variableName)), t.definition(t.className)], color: 'var(--c-name)' },
  { tag: t.operator, color: 'var(--c-operator)' },
  { tag: t.meta, color: 'var(--c-meta)' },
]);

const mark = CM.StateEffect.define();   // { running, failed } als Zeilennummern
const markField = CM.StateField.define({
  create: () => ({ running: null, failed: null, set: CM.Decoration.none }),
  update(value, tr) {
    let next = value;
    if (tr.docChanged && value.failed) next = { ...next, failed: null };
    for (const e of tr.effects) if (e.is(mark)) next = { ...next, ...e.value };
    if (next === value && !tr.docChanged) return value;
    const lines = ['running', 'failed'].filter((k) => next[k] && next[k] <= tr.state.doc.lines)
      .map((k) => CM.Decoration.line({ class: k }).range(tr.state.doc.line(next[k]).from));
    return { ...next, set: CM.Decoration.set(lines, true) };
  },
  provide: (f) => CM.EditorView.decorations.from(f, (v) => v.set),
});

// Graue Notizen: wie die Frage hinter if oder while ausging. Sie hängen am Text ihrer Zeile und verschwinden, sobald man sie ändert
const answers = CM.StateEffect.define();   // [{ line, text }]
const answerField = CM.StateField.define({
  create: () => CM.Decoration.none,
  update(value, tr) {
    let next = value;
    if (tr.docChanged) {
      const touched = [];
      tr.changes.iterChangedRanges((_a, _b, from, to) => touched.push([tr.state.doc.lineAt(from).from, to]));
      next = next.map(tr.changes).update({ filter: (at) => at === tr.state.doc.lineAt(at).from && !touched.some(([from, to]) => at >= from && at <= to) });
    }
    for (const e of tr.effects) {
      if (e.is(answers)) next = CM.Decoration.set(e.value.map(({ line, text, below, indent }) => CM.Decoration.line({ class: below ? 'answer below' : 'answer', attributes: { 'data-answer': text, style: `--indent: ${indent}ch` } }).range(tr.state.doc.line(line).from)));
    }
    return next;
  },
  provide: (f) => CM.EditorView.decorations.from(f),
});

// Haltepunkte: ein roter Punkt neben der Zeilennummer (style.css). Sie wandern mit, wenn darüber etwas dazukommt oder verschwindet
const stops = CM.StateEffect.define();   // Zeilennummern
const stopField = CM.StateField.define({
  create: () => ({ at: [], set: CM.Decoration.none }),
  update(value, tr) {
    let { at } = value;
    if (tr.docChanged && at.length) {
      at = at.flatMap((from) => {
        const start = tr.changes.mapPos(from, 1), end = tr.changes.mapPos(tr.startState.doc.lineAt(from).to, -1);
        return start < end ? [tr.state.doc.lineAt(start).from] : [];   // sonst ist die Zeile gelöscht
      });
    }
    for (const e of tr.effects) if (e.is(stops)) at = e.value.filter((n) => n <= tr.state.doc.lines).map((n) => tr.state.doc.line(n).from);
    if (at === value.at) return value;
    at = [...new Set(at)].sort((a, b) => a - b);
    return { at, set: CM.Decoration.set(at.map((from) => CM.Decoration.line({ class: 'stop' }).range(from))) };
  },
  provide: (f) => CM.EditorView.decorations.from(f, (v) => v.set),
});
const stopLines = (state) => state.field(stopField).at.map((from) => state.doc.lineAt(from).number);

const USUAL = new Set(('and as assert break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case '
  + 'True False None self abs all any bool chr dict divmod enumerate filter float format input int isinstance iter len list map max min next open ord pow print property range repr reversed round '
  + 'set sorted staticmethod str sum super tuple type zip Exception IndexError KeyError NameError StopIteration TypeError ValueError ZeroDivisionError').split(' '));

export class Editor {
  /** locked(upgrade): Name des Upgrades, das dafür noch fehlt, sonst null. */
  constructor(parent, api, onChange, locked, onPaste = () => {}) {
    this.states = new Map();
    this.stopsOf = () => [];     // Haltepunkte einer Datei, die gerade geöffnet wird
    this.onStops = () => {};     // (Zeilen) nach jeder Änderung
    this.onNumber = () => {};    // (Zeile) nach einem Klick auf die Nummer
    this.current = null;
    const byName = new Map(api.map((a) => [a.name, a]));
    const functions = api.filter((a) => a.kind === 'function').map((a) => a.name);
    const constants = api.filter((a) => a.kind !== 'function').map((a) => a.name);

    const matcher = new CM.MatchDecorator({
      regexp: new RegExp(`(?<![\\w.])(?:(${functions.join('|')})|(?:${constants.join('|')})(?:\\.\\w+)?)(?!\\w)`, 'g'),
      decoration: (m) => CM.Decoration.mark({ class: m[1] ? 'api' : 'api-const' }),
    });
    const painter = CM.ViewPlugin.fromClass(class {
      constructor(view) { this.decorations = matcher.createDeco(view); }
      update(u) { this.decorations = matcher.updateDeco(u, this.decorations); }
    }, { decorations: (v) => v.decorations });

    // Gesperrtes bleibt sichtbar, aber grau, unter einer eigenen Überschrift am Ende und mit dem Upgrade, das es freischaltet
    const note = (upgrade) => tr(`gesperrt: ${upgrade}`, `locked: ${upgrade}`);
    const later = { name: tr('Noch gesperrt', 'Still locked') };
    const option = ({ name, needs }, rest) => {
      const upgrade = needs && locked(needs);
      return { label: name, ...rest, ...(upgrade ? { section: later, locked: true, detail: `  ${note(upgrade)}` } : {}) };
    };
    const complete = (context) => {
      const member = context.matchBefore(/\b(Item|Thing|Upgrade|Direction)\.\w*/);
      if (member) {
        const [name] = member.text.split('.');
        return { from: member.from + name.length + 1, validFor: /^\w*$/,
          options: byName.get(name).members.map((m) => option(m, { type: 'constant', detail: `  ${m.title}` })) };
      }
      const word = context.matchBefore(/\w+/);
      if ((!word && !context.explicit) || context.matchBefore(/\.\w*/)) return null;
      const options = api.map((a) => option(a, { type: a.kind, boost: 3, detail: a.doc ? a.doc[0].slice(a.name.length) : '', info: a.doc?.[1] }));
      return { from: word ? word.from : context.pos, options, validFor: /^\w*$/ };
    };
    // Von allem, was Python kennt, nur das Übliche: compile, complex oder UnicodeTranslateError verwirren beim Tippen bloß
    const plain = (context) => {
      const found = CM.globalCompletion(context);
      return found && { ...found, options: found.options.filter((o) => USUAL.has(o.label)) };
    };
    const hover = CM.hoverTooltip((view, pos) => {
      const word = view.state.wordAt(pos);
      const entry = word && byName.get(view.state.sliceDoc(word.from, word.to));
      // Auch Item.ORE und so weiter: das Wort hinter dem Punkt gehört zu dem davor
      const owner = word && byName.get(/(\w+)\.$/.exec(view.state.sliceDoc(Math.max(0, word.from - 12), word.from))?.[1]);
      const member = owner?.members?.find((m) => m.name === view.state.sliceDoc(word.from, word.to));
      if (!member && !entry?.doc) return null;
      const [head, text] = member ? [`${owner.name}.${member.name}`, member.title] : entry.doc, upgrade = (member ?? entry).needs && locked((member ?? entry).needs);
      return { pos: word.from, end: word.to, above: true, create() {
        const dom = document.createElement('div');
        dom.className = 'api-tip';
        dom.append(Object.assign(document.createElement('code'), { textContent: head }), text,
          ...(upgrade ? [Object.assign(document.createElement('small'), { textContent: note(upgrade) })] : []));
        return { dom };
      } };
    });

    // Passt nur Gesperrtes, ist nichts vorausgewählt: Die Eingabetaste macht dann eine neue Zeile. Mit den Pfeiltasten kommt man trotzdem hin.
    // completionField und pickCompletion gibt CodeMirror sonst nicht heraus, sie sind in vendor/cm.js von Hand zur export-Liste ergänzt
    let seen = null;
    const lockedLast = CM.EditorView.updateListener.of(({ state, view }) => {
      const open = state.field(CM.completionField, false)?.open;
      if (!open || open.options === seen) return;
      seen = open.options;
      if (open.selected === 0 && open.options[0].completion.locked) queueMicrotask(() => view.dispatch({ effects: CM.pickCompletion.of(-1) }));
    });

    this.extensions = [
      lockedLast, stopField, CM.lineNumbers({ domEventHandlers: { click: (view, block) => { this.onNumber(view.state.doc.lineAt(block.from).number); return true; } } }), CM.highlightActiveLineGutter(), CM.highlightActiveLine(), CM.history(), CM.drawSelection(),
      CM.dropCursor(), backInLine, room, CM.bracketMatching(), CM.closeBrackets(), CM.highlightSelectionMatches(),
      CM.autocompletion({ override: [complete, CM.localCompletionSource, plain], icons: false, optionClass: (c) => (c.locked ? 'locked' : '') }),
      CM.python(), CM.indentUnit.of('    '), CM.EditorState.tabSize.of(4), CM.syntaxHighlighting(colors),
      painter, hover, markField, answerField,
      CM.EditorView.theme({}, { dark: true }),
      CM.EditorView.contentAttributes.of({ 'aria-label': tr('Python-Code', 'Python code') }),
      CM.EditorView.domEventHandlers({ paste: (e) => { const text = e.clipboardData?.getData('text/plain'); if (text) onPaste(text); return false; },
        drop: (e) => { const text = e.dataTransfer?.getData('text/plain'); if (text) onPaste(text); return false; } }),
      CM.EditorView.updateListener.of((u) => {
        if (u.docChanged) onChange();
        if (u.startState.field(stopField) === u.state.field(stopField)) return;
        const lines = stopLines(u.state);
        if (String(lines) !== String(stopLines(u.startState))) this.onStops(lines);
      }),
      CM.keymap.of([
        { key: 'Mod-#', run: CM.toggleComment }, { key: 'Tab', run: acceptOrIndent },
        ...CM.closeBracketsKeymap, ...CM.defaultKeymap, ...CM.searchKeymap, ...CM.historyKeymap,
        ...CM.completionKeymap, CM.indentWithTab]),
      CM.EditorState.phrases.of(tr({ Find: 'Suchen', Replace: 'Ersetzen durch', next: 'Weiter', previous: 'Zurück',
        'match case': 'Groß/klein', replace: 'Ersetzen', 'replace all': 'Alle ersetzen', close: 'Schließen' },
      { Replace: 'Replace with', next: 'Next', previous: 'Back', 'match case': 'Match case', replace: 'Replace', 'replace all': 'Replace all', close: 'Close' })),
    ];
    this.view = new CM.EditorView({ parent });
    this.keepCursor();
  }

  /** Setzt oder entfernt einen Haltepunkt. In leeren Zeilen und Notizen gilt die nächste mit Code. Gibt [Zeile, gesetzt?] zurück oder null. */
  toggleStop(line = this.view.state.doc.lineAt(this.view.state.selection.main.head).number) {
    const { doc } = this.view.state;
    while (line <= doc.lines && /^\s*(#|$)/.test(doc.line(line).text)) line++;
    if (line > doc.lines) return null;
    const now = stopLines(this.view.state), on = !now.includes(line);
    this.setStops(on ? [...now, line] : now.filter((n) => n !== line));
    return [line, on];
  }

  setStops(lines) { this.view.dispatch({ effects: stops.of(lines) }); }

  /** Ändert sich die Höhe (ein Hinweis in der Missionskarte, der Schieber), bleibt die Zeile mit dem Cursor im Bild.
      Wer absichtlich woandershin gescrollt hat, bleibt dort. */
  keepCursor() {
    const box = this.view.scrollDOM;
    let height = box.clientHeight, top = box.scrollTop, kept = false;   // kept: nachgeholt, und seitdem hat niemand woandershin gescrollt
    const cursor = () => this.view.lineBlockAt(this.view.state.selection.main.head), inside = (line, from, room) => line.bottom > from && line.top < from + room;
    box.addEventListener('scroll', () => {
      if (box.clientHeight !== height) return;
      top = box.scrollTop;
      kept &&= inside(cursor(), top, height);
    });
    new ResizeObserver(() => {
      const before = height;
      height = box.clientHeight;
      if (height === before || !height) return;
      const { main } = this.view.state.selection, line = cursor();
      // Wird das Feld in mehreren Schritten kleiner, hat der Editor den vorigen vielleicht noch gar nicht nachgeholt, auf langsamen Rechnern dauert das
      const shown = kept || inside(line, top, before);
      if (before && shown && (line.bottom > box.scrollTop + height || line.top < box.scrollTop)) {
        this.view.dispatch({ effects: CM.EditorView.scrollIntoView(main.head, { y: 'nearest', yMargin: 6 }) });
        kept = true;
      }
      top = box.scrollTop;
    }).observe(box);
  }

  /** Wechselt die Datei. Rückgängig-Verlauf und Cursor bleiben je Datei erhalten. */
  open(name, content) {
    if (this.current) this.states.set(this.current, this.view.state);
    const known = this.states.get(name);
    this.current = name;
    const same = known && known.doc.toString() === content;
    this.view.setState(same ? known : CM.EditorState.create({ doc: content, extensions: this.extensions }));
    if (!same && this.stopsOf(name).length) this.setStops(this.stopsOf(name));
    this.shown = null;
    this.mark({ running: null, failed: null });
  }

  forget(name) {
    this.states.delete(name);
    if (this.current === name) this.current = null;
  }

  get text() { return this.view.state.doc.toString(); }

  set text(content) {
    const kept = stopLines(this.view.state);
    this.view.dispatch({ changes: { from: 0, to: this.view.state.doc.length, insert: content }, effects: stops.of(kept.filter((n) => n <= content.split('\n').length)) });
  }

  mark(lines, scroll = false) {
    this.view.dispatch({ effects: mark.of(lines) });
    const line = lines.failed ?? lines.running;
    if (scroll && line && line <= this.view.state.doc.lines) {
      this.view.dispatch({ effects: CM.EditorView.scrollIntoView(this.view.state.doc.line(line).from, { y: 'nearest', yMargin: 60 }) });
    }
  }

  /** Schreibt neben die Zeilen, wie ihre Frage ausging: [[Zeile, Text], ...]. Passt es nicht daneben, steht es darunter. */
  answer(list) {
    const { doc } = this.view.state, room = this.view.scrollDOM.clientWidth - 70, letter = this.view.defaultCharacterWidth, seen = new Set();
    this.view.dispatch({ effects: answers.of(list.filter(([line]) => line <= doc.lines && !seen.has(line) && seen.add(line)).sort((a, b) => a[0] - b[0])
      .map(([line, text]) => ({ line, text, indent: doc.line(line).text.match(/^\s*/)[0].replaceAll('\t', '    ').length, below: (doc.line(line).length + text.length + 4) * letter > room }))) });
  }

  /** Springt in eine Zeile und hebt sie hervor, bis sie geändert wird. */
  show(line) {
    const place = this.view.state.doc.line(Math.min(line, this.view.state.doc.lines));
    this.view.dispatch({ selection: { anchor: place.to } });
    this.mark({ failed: place.number }, true);
    this.focus();
  }

  /** Zeile, die gerade ausgeführt wird. */
  running(line, scroll) {
    if (line === this.shown) return;
    this.shown = line;
    this.mark({ running: line }, scroll);
  }

  /** Cursor ans Ende, damit man gleich weiterschreiben kann. */
  toEnd() {
    this.view.dispatch({ selection: { anchor: this.view.state.doc.length }, scrollIntoView: true });
    this.focus();
  }

  focus() { this.view.focus(); }

  selectAll() { this.view.focus(); this.view.dispatch({ selection: { anchor: 0, head: this.view.state.doc.length } }); }
}

/** Unter dem Cursor bleibt beim Tippen so viel frei, wie der Hinweis unter dem Code braucht. Taucht er auf, verdeckt er nichts und die Zeile bleibt, wo sie ist (#316) */
const room = CM.EditorView.scrollMargins.of((view) => {
  const note = document.querySelector('#mission-almost'); if (!note || !note.hidden) return { bottom: 4 };
  return { bottom: Math.min(64, view.scrollDOM.clientHeight * 0.4) };
});
/** Rückt die Zeile, sobald das Wort fertig getippt ist. Der Cursor wandert mit */
const backInLine = CM.EditorState.transactionFilter.of((t) => {
  if (!t.docChanged || !t.isUserEvent('input.type') && !t.isUserEvent('input.complete')) return t;
  const doc = t.newDoc, { head } = t.newSelection.main, line = doc.lineAt(head);
  if (head > line.from + 200 || !/^\s*(else\s*:|finally\s*:|elif |except[ :])$/.test(doc.sliceString(line.from, head))) return t;
  const above = doc.sliceString(0, line.from).split('\n').slice(0, -1), to = placeFor(above, line.text);
  return to === null ? t : [t, { changes: { from: line.from, to: line.from + /^\s*/.exec(line.text)[0].length, insert: ' '.repeat(to) }, sequential: true }];
});

function acceptOrIndent(view) {
  return CM.completionKeymap.find((k) => k.key === 'Enter').run(view);
}
