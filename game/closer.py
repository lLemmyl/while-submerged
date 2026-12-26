"""Die genaue Hilfe: macht aus dem, was repair.py bewiesen hat, Sätze für Anfänger.

Gesagt wird, was die Zeile gerade tut und was dort passieren soll. Wie sie richtig heißt, steht erst hinter „Genauer zeigen“ (Feld more).
"""
import ast
import os
import re
import shutil
import tempfile
import threading

from . import better, docs, docs_en, lang, missions, practice, repair, trials
from .lang import tr
from .solutions import KNOWN, spoken

NUMBER = re.compile(r"\d+(\.\d+)?$")
WAYS = {"North": ("nach oben", "up"), "East": ("nach rechts", "right"), "South": ("nach unten", "down"), "West": ("nach links", "left")}
SIGNS = {"<": ("kleiner als", "less than"), ">": ("größer als", "greater than"), "<=": ("höchstens so groß wie", "at most as big as"),
         ">=": ("mindestens so groß wie", "at least as big as"), "==": ("genau gleich", "exactly equal to"), "!=": ("anders als", "different from")}


# ------------------------------------------------------------- Suchen
def passes(mission, sources, name, cancelled=lambda: False, own_way=False):
    """Erfüllt dieses Programm die Mission? Probiert es wirklich aus. own_way: auch ohne den Baustein, den die Mission üben will"""
    if not own_way and mission.missing(missions.analyse(sources)):
        return False
    if mission.bench is None:
        return trials.attempt(mission, sources, name, cancelled) is None and not cancelled()
    folder = tempfile.mkdtemp(prefix="submerged-")
    try:
        for file, text in sources.items():
            with open(os.path.join(folder, file), "w", encoding="utf-8") as f:
                f.write(text)
        world = practice.field(mission, seed=1, bare=True)
        session = trials.Session(world, folder, name, realtime=False, max_time=world.time + 60, trace=[], bench=(mission.key, mission.bench))
        alive = trials.follow(session, cancelled)
        session.stop()
        done = any(e["op"] in ("finish", "bench") for e in session.trace)
        return bool(alive and not cancelled() and not session.error and done and all(t[3] for t in session.tested or ())
                    and (session.tested or not mission.bench))
    finally:
        shutil.rmtree(folder, ignore_errors=True)


def searchable(mission):
    """Lässt sich für diese Mission überhaupt beweisen, was falsch ist? Bei den Zielen pro Minute zählt die Leistung, da gibt es kein Richtig."""
    return bool(mission and mission.solution and (mission.trial or mission.bench is not None) and not mission.upgrade)


def sharpen(mission, sources, name, cancelled=lambda: False, answers=None):
    """Sucht die Stelle, an der es noch scheitert. Das dauert ein paar Sekunden, denn jede Vermutung wird ausprobiert. None: nichts Sicheres gefunden"""
    if not searchable(mission) or not sources.get(name, "").strip():
        return None
    if passes(mission, sources, name, cancelled, own_way=True):
        return None   # Ein richtiges Programm wird nie bemängelt. Fehlt nur der Baustein der Mission, sagt das die Hilfe auch so
    if answers is None:
        other = better.BETTER.get(mission.key)
        answers = [mission.solution, *([other[0]] if other else [])]
    answers = [spoken(mission.key, a) for a in answers]
    # Namen, die in der Aufgabe stehen, sind vorgegeben. Ein Name steht in beiden Sprachen gleich da, „a“ im englischen Satz ist keiner
    given = set.intersection(*(set(re.findall(r"\w+", text)) for text in mission.text)) | set(re.findall(r"\w+", " ".join([*(mission.bench or ()), mission.command or ""])))
    return repair.search(sources[name], answers, lambda text: passes(mission, {**sources, name: text}, name, cancelled), given, cancelled)


class Seeker:
    """Lässt die Suche im Hintergrund laufen und merkt sich, was dabei herauskam. Gesucht wird nur, solange jemand die Hilfe offen hat."""

    def __init__(self):
        self.lock = threading.Lock()
        self.task = self.thread = None
        self.known = {}

    def look(self, mission, sources, name, patience=1.5):
        """(Ergebnis oder None, ob noch gesucht wird). Beim ersten Mal wartet es kurz, dann steht die genaue Antwort meist gleich da."""
        if not searchable(mission):
            return None, False
        task = (mission.key, name, lang.current, tuple(sorted(sources.items())))
        with self.lock:
            if task in self.known:
                return self.known[task], False
            fresh = task != self.task or self.thread is None
            if fresh:
                self.task = task   # Wer noch an einer älteren Fassung sucht, hört damit auf
                self.thread = threading.Thread(target=self._seek, args=(task, mission, dict(sources), name), daemon=True)
                self.thread.start()
            thread = self.thread
        if fresh:
            thread.join(patience)
        with self.lock:
            return self.known.get(task), task not in self.known

    def _seek(self, task, mission, sources, name):
        try:
            found = sharpen(mission, sources, name, lambda: self.task != task)
        except Exception:   # Lieber keine genaue Hilfe als gar keine: Die allgemeine bleibt stehen
            found = None
        with self.lock:
            if self.task == task:
                self.known[task] = found
                while len(self.known) > 30:
                    del self.known[next(iter(self.known))]

    def forget(self):
        with self.lock:
            self.task = self.thread = None


# ------------------------------------------------------------- Erklären
def shown(text):
    """So, wie man es im Spiel schreibt: Texte in doppelten Anführungszeichen."""
    return re.sub(r"(?<![\w'])(f?)'([^'\"\\]*)'", r'\1"\2"', text)


def _notes(mission):
    """Zeile der Lösung -> was sie tut. Die Erklärungen stehen in der Reihenfolge der Zeilen."""
    left, result = list(mission.notes), {}
    for number, line in enumerate(mission.solution.split("\n"), 1):
        if left and left[0][0] in line:
            _, *note = left.pop(0)
            if not note[0].startswith(KNOWN[0]):
                result[number] = tr(*note)
    return result


def _sentence(text):
    return re.split(r"(?<=[.!?])\s", text)[0]


def _purpose(unit, own):
    """Was eine Zeile tut, ohne sie zu verraten: (Satz, Muster mit Lücken)"""
    text, node = unit.text, unit.node
    word = unit.tokens[0] if unit.tokens else ""
    if text.startswith("while True"):
        return tr("Etwas soll immer weitergehen, ohne Ende.", "Something should go on forever."), missions.pattern("endless")
    if word == "while":
        return tr("Etwas soll sich wiederholen, solange eine Bedingung stimmt.", "Something should repeat as long as a condition is true."), missions.pattern("until")
    if word == "for":
        ranged = "range(" in text
        return (tr("Etwas soll sich eine bestimmte Zahl von Malen wiederholen.", "Something should repeat a certain number of times.") if ranged else
                tr("Etwas soll der Reihe nach durchgegangen werden, eins nach dem anderen.", "Something should be walked through, one after the other.")), missions.pattern("range" if ranged else "each")
    if word in ("if", "elif"):
        return tr("Hier fehlt eine Frage: Etwas soll nur dann passieren, wenn eine Bedingung stimmt.", "A question is missing here: something should only happen when a condition is true."), missions.pattern("if")
    if word == "else":
        return tr("Es fehlt, was sonst passieren soll, also wenn die Antwort Nein ist.", "What should happen otherwise is missing, so when the answer is no."), missions.pattern("else")
    if word == "def":
        return tr("Hier soll ein eigener Befehl entstehen.", "A command of your own should be created here."), missions.pattern("parameter" if "()" not in text else "own")
    if word == "return":
        return tr("Der Befehl hat noch keine Antwort. Die gibt er mit return zurück.", "The command has no answer yet. It hands it back with return."), missions.pattern("return")
    if word in ("break", "continue"):
        return (tr("Hier soll die Schleife sofort aufhören.", "The loop should stop right here.") if word == "break" else
                tr("Hier soll die Schleife gleich mit der nächsten Runde weitermachen.", "The loop should go straight on to the next round here.")), missions.pattern(word)
    if word == "print":
        return tr("Hier soll etwas angezeigt werden.", "Something should be shown here."), missions.pattern("print")
    if isinstance(node, ast.Expr) and isinstance(node.value, ast.Call) and isinstance(node.value.func, ast.Name) and node.value.func.id in own:
        return (tr(f"Dein Befehl {word}() ist erklärt, wird hier aber nicht benutzt. Erst wenn sein Name mit Klammern dasteht, passiert etwas.",
                   f"Your command {word}() is explained but not used here. Something only happens once its name stands there with brackets."), None)
    if ".append(" in text:
        return tr("Hier soll etwas zur Liste dazukommen.", "Something should be added to the list here."), missions.pattern("append")
    if isinstance(node, ast.AugAssign) or isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name) and re.search(rf"\b{re.escape(ast.unparse(node.targets[0]))}\b", ast.unparse(node.value)):
        return tr("Hier soll sich der Wert einer Variable ändern, sie rechnet also mit ihrem alten Wert weiter.",
                  "The value of a variable should change here, so it goes on calculating with its old value."), None
    if isinstance(node, ast.Assign):
        return tr("Hier soll ein Wert unter einem Namen gemerkt werden.", "A value should be remembered under a name here."), missions.pattern("variable")
    known = tr(docs, docs_en).API.get(word)
    if known:
        return f"{word}(): {_sentence(known[1])}", missions.pattern(word)
    return None, None


def _place(line, number=1):
    return tr(f"Zeile {line}", f"Line {line}") if number == 1 else tr(f"Die Zeilen {line} bis {line + number - 1}", f"Lines {line} to {line + number - 1}")


def _unused(units, step):
    """Die def-Zeile, wenn der fehlende Schritt einen eigenen Befehl benutzt, der sonst nirgends vorkommt, außer in sich selbst."""
    for i, u in enumerate(units):
        if u.tokens[:1] == ("def",) and isinstance(step.node, ast.Expr) and step.tokens[:1] == u.tokens[1:2]:
            inside = next((n for n in range(i + 1, len(units)) if units[n].depth <= u.depth), len(units))
            if not any(u.tokens[1] in other.tokens for other in units[:i] + units[inside:]):
                return u
    return None


def _around(units, unit, depth):
    """Der Block, in dem eine Anweisung mit dieser Einrückung stünde: seine Kopfzeile."""
    at = next((i for i, u in enumerate(units) if u is unit), 0)
    return next((u for u in reversed(units[:at]) if u.head and u.depth == depth), None)


def _indent(edit, found):
    old, new = edit.old[0], edit.new[0]
    one = len(edit.old) == 1
    line = _place(old.line, len(edit.old))
    inward = new.depth > old.depth
    head = _around(found.mine, old, min(old.depth, new.depth))
    word = head.tokens[0] if head else ""
    at = head.line if head else 0
    if word in ("while", "for"):
        if inward:
            title = tr(f"{line} {'gehört' if one else 'gehören'} in die Schleife", f"{line} {'belongs' if one else 'belong'} inside the loop")
            text = tr(f"{'Sie steht' if one else 'Sie stehen'} neben der Schleife aus Zeile {at}. Deshalb passiert das nur ein einziges Mal, wenn alle Runden vorbei sind. Es soll aber in jeder Runde passieren.",
                      f"{'It stands' if one else 'They stand'} next to the loop from line {at}. So this happens only once, when all rounds are over. But it should happen in every round.")
        else:
            title = tr(f"{line} {'gehört' if one else 'gehören'} nicht in die Schleife", f"{line} {'does' if one else 'do'} not belong inside the loop")
            text = tr(f"{'Sie ist' if one else 'Sie sind'} eingerückt, deshalb passiert das in jeder Runde der Schleife aus Zeile {at}. Es soll aber erst passieren, wenn alle Runden vorbei sind.",
                      f"{'It is' if one else 'They are'} indented, so this happens in every round of the loop from line {at}. But it should only happen once all rounds are over.")
    elif word in ("if", "elif", "else"):
        if inward:
            title = tr(f"{line} {'gehört' if one else 'gehören'} unter Zeile {at}", f"{line} {'belongs' if one else 'belong'} below line {at}")
            text = tr(f"{'Sie steht' if one else 'Sie stehen'} daneben und passiert deshalb immer, egal wie die Antwort bei {word} ausfällt. Es soll aber von der Antwort abhängen.",
                      f"{'It stands' if one else 'They stand'} next to it, so this always happens, whatever the answer at {word} is. But it should depend on the answer.")
        else:
            title = tr(f"{line} soll nicht von {word} abhängen", f"{line} should not depend on {word}")
            text = tr(f"Eingerückt unter Zeile {at} passiert das nur manchmal. Es soll aber immer passieren.",
                      f"Indented below line {at}, this only happens sometimes. But it should always happen.")
    elif word == "def":
        name = head.tokens[1]
        if inward:
            title = tr(f"{line} {'gehört' if one else 'gehören'} in deinen Befehl {name}()", f"{line} {'belongs' if one else 'belong'} inside your command {name}()")
            text = tr(f"{'Sie steht' if one else 'Sie stehen'} neben dem Befehl. Zu {name}() gehört nur, was darunter eingerückt ist.",
                      f"{'It stands' if one else 'They stand'} next to the command. Only what is indented below belongs to {name}().")
        else:
            title = tr(f"{line} {'gehört' if one else 'gehören'} nicht in den Befehl {name}()", f"{line} {'does' if one else 'do'} not belong inside the command {name}()")
            text = tr(f"Eingerückt ist {'sie' if one else 'das'} ein Teil von {name}() und passiert erst, wenn jemand {name}() benutzt. Hier soll {'sie' if one else 'das'} aber daneben stehen.",
                      f"Indented, {'it is' if one else 'they are'} a part of {name}() and only happens when someone uses {name}(). But here {'it' if one else 'they'} should stand next to it.")
    else:
        title = tr(f"{line}: Die Einrückung stimmt noch nicht", f"{line}: the indentation is not right yet")
        text = tr("Der Abstand am Zeilenanfang entscheidet, wozu eine Zeile gehört.", "The space at the start of a line decides what the line belongs to.")
    key = tr(" Mit der Tabulatortaste rückst du ein.", " The Tab key indents a line.") if inward else tr(" Mit Umschalt und Tabulator rückst du aus.", " Shift and Tab move a line back out.")
    return title, text + key


def lacks_brackets(edit):
    """Der Befehl, hinter dem nur die Klammern fehlen, sonst None."""
    a, b = edit.old[0].tokens, edit.new[0].tokens
    return next((b[i - 1].lstrip(".") for i in range(1, len(b)) if b[i:i + 2] == ("(", ")") and a == b[:i] + b[i + 2:] and b[i - 1][-1:].isalnum()), None)


def _change(edit, found):
    """Eine Zeile soll anders heißen: (Titel, was sie jetzt tut, Muster)"""
    old, new = edit.old[0], edit.new[0]
    a, b, line = old.tokens, new.tokens, old.line
    first, second = a[:1], b[:1]
    if first != second and old.head and new.head:
        if first == ("if",) and second == ("while",):
            return (tr(f"Zeile {line} fragt nur ein einziges Mal", f"Line {line} only asks once"),
                    tr("Nach if geht es einfach weiter, egal ob sich inzwischen etwas geändert hat. Hier muss aber immer wieder gefragt werden, bis es so weit ist. Das macht while.",
                       "After if, the program simply goes on, whether anything has changed or not. But here it has to ask again and again until the time has come. That is what while does."), missions.pattern("until"))
        if first == ("while",) and second == ("if",):
            return (tr(f"Zeile {line} fragt immer wieder", f"Line {line} asks again and again"),
                    tr("while wiederholt, was darunter eingerückt ist, solange die Antwort Ja heißt. Hier reicht eine einzige Frage. Das macht if.",
                       "while repeats what is indented below as long as the answer is yes. Here a single question is enough. That is what if does."), missions.pattern("if"))
        if first == ("for",) and new.text == "while True:":
            return (tr("Deine Schleife hört nach ein paar Runden auf", "Your loop stops after a few rounds"),
                    tr(f"for in Zeile {line} zählt mit und ist irgendwann fertig. Diesmal soll es nie aufhören. Dafür gibt es while True:",
                       f"for in line {line} counts and is done at some point. This time it should never stop. For that there is while True:"), missions.pattern("endless"))
        if old.text == "while True:":
            return (tr("Deine Schleife hört nie auf", "Your loop never stops"),
                    tr(f"while True: in Zeile {line} heißt: immer weiter, ohne Ende. Hier soll irgendwann Schluss sein.", f"while True: in line {line} means: on and on, without end. Here it should be over at some point."), _purpose(new, ())[1])
        return (tr(f"In Zeile {line} passt {a[0]} nicht", f"{a[0]} does not fit in line {line}"), _purpose(new, ())[0] or "", _purpose(new, ())[1])
    if first == ("print",) and second == ("return",):
        return (tr(f"Zeile {line} zeigt die Antwort nur an", f"Line {line} only shows the answer"),
                tr("print() schreibt etwas in die Ausgabe, mehr nicht. Wer den Befehl benutzt, bekommt so keine Antwort und kann nicht damit weiterrechnen. Zurückgeben kann ein Befehl etwas nur mit return.",
                   "print() writes something into the output and nothing more. Whoever uses the command gets no answer and can't go on calculating with it. A command can only hand something back with return."), missions.pattern("return"))
    if first == ("return",) and second == ("print",):
        return (tr(f"Zeile {line} zeigt nichts an", f"Line {line} does not show anything"),
                tr("return gibt einen Wert nur zurück. Zu sehen ist davon nichts. Anzeigen lässt sich etwas mit print().", "return only hands a value back. You don't see any of it. To show something, use print()."), missions.pattern("print"))
    bare = lacks_brackets(edit)
    if bare:
        return (tr(f"Hinter {bare} fehlen die Klammern", f"{bare} needs brackets"),
                tr(f"In Zeile {line} nennst du den Befehl nur beim Namen. Erst die Klammern sagen: Tu es jetzt.", f"In line {line} you only mention the command. The brackets say: do it now."), None)
    regions = [r for r in repair.difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes() if r[0] != "equal"]
    if len(regions) == 1:
        _, i1, i2, j1, j2 = regions[0]
        was, now = a[i1:i2], b[j1:j2]
        if len(was) == len(now) == 1:
            x, y = was[0], now[0]
            if NUMBER.match(x) and NUMBER.match(y) and (i1 == 0 or a[i1 - 1] != "-"):
                low = float(x) < float(y)
                return (tr(f"Die Zahl {x} in Zeile {line} ist zu {'klein' if low else 'groß'}", f"The number {x} in line {line} is too {'small' if low else 'big'}"),
                        tr(f"Dort steht „{shown(old.text)}“.", f"It says “{shown(old.text)}”."), None)
            if x in SIGNS and y in SIGNS:
                left, right = _sides(old)
                asks = (tr(f"Dort steht {x}. Gefragt wird also gerade: Ist {left} {SIGNS[x][0]} {right}?", f"It says {x}. So the question is: is {left} {SIGNS[x][1]} {right}?") if left else
                        tr(f"{x} heißt „{SIGNS[x][0]}“.", f"{x} means “{SIGNS[x][1]}”."))
                loop = first == ("while",)
                turned = {x, y} in ({"<", ">"}, {"==", "!="}, {"<", ">="}, {">", "<="})
                same = {x, y} in ({"<", "<="}, {">", ">="})
                more = (tr(" Es muss genau andersherum sein: Die Schleife läuft, solange die Antwort Ja ist.", " It has to be the other way round: the loop runs as long as the answer is yes.") if turned and loop else
                        tr(" Es muss genau andersherum sein.", " It has to be the other way round.") if turned else
                        tr(" Fast. Überleg, was passieren soll, wenn beide genau gleich sind.", " Almost. Think about what should happen when both are exactly equal.") if same else
                        tr(" Hier ist ein anderer Vergleich gefragt.", " Another comparison is needed here."))
                return tr(f"Der Vergleich in Zeile {line} passt noch nicht", f"The comparison in line {line} does not fit yet"), asks + more, None
            if x[0] == "." and x[1:].isupper() and y[0] == "." and i1:
                return (tr(f"{a[i1 - 1]}{x} ist in Zeile {line} nicht das Richtige", f"{a[i1 - 1]}{x} is not the right one in line {line}"),
                        tr("Lies in der Aufgabe noch einmal nach, worum es an dieser Stelle geht.", "Read the task again: what is this place about?"), None)
            if x in WAYS and y in WAYS:
                return (tr(f"Die Richtung in Zeile {line} stimmt noch nicht", f"The direction in line {line} is not right yet"),
                        tr(f"{x} heißt: {WAYS[x][0]}. Dort soll es aber in eine andere Richtung gehen.", f"{x} means: {WAYS[x][1]}. But it should go in another direction there."), None)
            if {x, y} <= set("+-*/%") | {"//", "**"}:
                return tr(f"Das Rechenzeichen in Zeile {line} stimmt noch nicht", f"The sign in line {line} is not right yet"), tr(f"Dort steht {x}. Hier wird anders gerechnet.", f"It says {x}. The calculation is a different one here."), None
            if {x, y} == {"and", "or"}:
                return (tr(f"{x} passt in Zeile {line} nicht", f"{x} does not fit in line {line}"),
                        tr("and heißt: Beides muss stimmen. or heißt: Eins von beiden reicht. Überleg, was hier gebraucht wird.", "and means: both have to be true. or means: one of the two is enough. Think about which one is needed here."), None)
            if x[:1] in "'\"" and y[:1] in "'\"" or x[:1] == "f" and x[1:2] in ("'", '"'):
                return (tr(f"Der Text in Zeile {line} stimmt noch nicht ganz", f"The text in line {line} is not quite right yet"),
                        tr("Vergleich ihn Zeichen für Zeichen mit der Aufgabe, auch Leerzeichen und Groß und Klein.", "Compare it with the task character by character, including spaces and upper and lower case."), None)
            if x in set(found.names.values()) | set(repair.own_names(repair.written([(u.depth, u.text) for u in found.mine]))) and i1:
                return (tr(f"In Zeile {line} ist „{x}“ nicht das Richtige", f"“{x}” is not the right one in line {line}"),
                        tr("Überleg, welcher Wert an dieser Stelle gebraucht wird. Lass dir im Zweifel beide mit print() anzeigen.", "Think about which value is needed in this place. If in doubt, show both with print()."), None)
    return (tr(f"Zeile {line} stimmt noch nicht ganz", f"Line {line} is not quite right yet"),
            tr(f"Dort steht „{shown(old.text)}“.", f"It says “{shown(old.text)}”."), None)


def _sides(unit):
    """Linke und rechte Seite des einzigen Vergleichs in einer Zeile."""
    head = getattr(unit.node, "test", None) or getattr(unit.node, "value", None)
    if head is None:
        return None, None
    compares = [n for n in ast.walk(head) if isinstance(n, ast.Compare) and len(n.ops) == 1]
    return (shown(ast.unparse(compares[0].left)), shown(ast.unparse(compares[0].comparators[0]))) if len(compares) == 1 else (None, None)


def explain(mission, found, name):
    """Der Fund für die Hilfe, mit dem Feld more für „Genauer zeigen“."""
    from .coach import finding   # coach.py benutzt seinerseits diese Datei
    edit, others = found.edits[0], len(found.edits) - 1
    notes, own = _notes(mission), set(repair.own_names(repair.written([(u.depth, u.text) for u in found.mine])))
    unit = edit.new[0] if edit.new else None
    goal = notes.get(unit.line) if unit and found.known else None
    if goal and (any(re.search(rf"\b{re.escape(old)}\b", goal) for old in found.names) or shown(unit.text) in goal):
        goal = None   # Da steht ein Name aus der Lösung drin, den der Spieler nicht kennt
    right = form = None
    kind, line, wrong = "problem", edit.line, None
    pad = lambda u: "    " * u.depth + shown(u.text)   # noqa: E731
    if edit.kind == "indent":
        title, text = _indent(edit, found)
        wrong, right = "\n".join(map(pad, edit.old)), "\n".join(map(pad, edit.new))
        goal = None
    elif edit.kind == "change":
        title, text, form = _change(edit, found)
        form = form if edit.new[0].head else None
        wrong, right = pad(edit.old[0]), pad(edit.new[0])
    elif edit.kind == "missing":
        kind, step = "todo", next((u for u in edit.new if u.text not in ("else:", "try:")), unit)
        said, form = _purpose(step, own)
        unused = _unused(found.mine, step) if not step.depth else None
        if unused:
            command, line, goal = unused.tokens[1], unused.line, None
            title = tr(f"{command}() wird nie benutzt", f"{command}() is never used")
            bare = unused.tokens[2:4] == ("(", ")")
            text = (tr(f"Mit def hast du {command}() nur erklärt. Ausgeführt wird es erst, wenn darunter, ohne Einrückung, {command}() steht.",
                       f"With def you have only explained {command}(). It only runs once {command}() stands below it, without indentation.") if bare else
                    tr(f"Mit def hast du {command}() nur erklärt. Ausgeführt wird es erst, wenn darunter, ohne Einrückung, {command} steht und in den Klammern die Werte, mit denen es arbeiten soll.",
                       f"With def you have only explained {command}(). It only runs once {command} stands below it, without indentation, with the values it should work with in its brackets."))
            said = None
        elif edit.end and line:
            title = tr(f"Bis Zeile {line} stimmt alles", f"Everything is right up to line {line}")
            text = tr("Jetzt fehlt noch der nächste Schritt.", "Now the next step is still missing.")
            if step.depth and step.depth == found.mine[-1].depth + found.mine[-1].head:
                text = tr("Jetzt fehlt noch der nächste Schritt, genauso eingerückt.", "Now the next step is still missing, with the same indentation.") if not found.mine[-1].head else text
        elif line:
            title = tr(f"Nach Zeile {line} fehlt noch etwas", f"Something is still missing after line {line}")
            text = tr("Schreib dort eine neue Zeile dazwischen.", "Write a new line in between there.")
        else:
            title, text = tr("Ganz oben fehlt noch etwas", "Something is still missing at the very top"), tr("Schreib eine neue Zeile über die erste.", "Write a new line above the first one.")
        right = pad(unit) if not unit.head else None
        if goal is None and found.known:
            goal = notes.get(step.line) if step is not unit else None
        if goal is None or shown(step.text) in goal:
            goal = None
        text += f" {said}" if said else ""
    elif edit.kind == "extra":
        title = tr(f"Zeile {line} ist zu viel", f"Line {line} is one too many")
        text = tr("Ohne sie tut dein Programm, was verlangt ist. Lies den Code einmal laut vor, als würdest du ihn jemandem erklären: Wozu soll sie da sein?",
                  "Without it your program does what is asked. Read the code out loud as if you were explaining it to someone: what is it there for?")
        wrong = pad(edit.old[0])
    elif edit.kind == "moved":
        title = tr(f"Zeile {line} kommt zu {'früh' if edit.after else 'spät'}", f"Line {line} comes too {'early' if edit.after else 'late'}")
        text = (tr(f"Der Computer geht von oben nach unten vor. Erst muss Zeile {edit.after} passieren, dann diese hier.", f"The computer goes from top to bottom. Line {edit.after} has to happen first, then this one.") if edit.after else
                tr(f"Der Computer geht von oben nach unten vor. Diese Zeile muss schon vor Zeile {edit.before} passieren.", f"The computer goes from top to bottom. This line has to happen before line {edit.before}."))
        low, high = min(line, edit.after or edit.before), max(line, edit.after or edit.before)
        part = [u for u in found.mine if low <= u.line <= high]
        if len(part) <= 6:
            wrong = "\n".join(map(pad, part))
            rest = [u for u in part if u is not edit.old[0]]
            right = "\n".join(map(pad, [*rest, edit.new[0]] if edit.after else [edit.new[0], *rest]))
    elif edit.kind == "wrap":
        lines = _place(line, edit.old[-1].line - line + 1)
        said, form = _purpose(unit, own)
        one = len(edit.old) == 1
        kind = "todo"
        if unit.tokens[0] in ("while", "for"):
            title = tr(f"{lines} {'soll' if one else 'sollen'} sich wiederholen", f"{lines} should repeat")
            text = tr("Im Moment passiert das nur ein einziges Mal. Schreib eine Schleife darüber und rück ein, was sich wiederholen soll.", "At the moment this happens only once. Write a loop above and indent what should repeat.")
        elif unit.tokens[0] == "def":
            title = tr(f"{lines} {'gehört' if one else 'gehören'} in einen eigenen Befehl", f"{lines} {'belongs' if one else 'belong'} inside a command of your own")
            text = tr("Schreib eine Zeile mit def darüber und rück ein, was dazugehört.", "Write a line with def above and indent what belongs to it.")
        elif unit.tokens[0] == "if":
            title = tr(f"{lines} {'soll' if one else 'sollen'} nur manchmal passieren", f"{lines} should only happen sometimes")
            text = tr("Im Moment passiert das immer. Schreib eine Frage mit if darüber und rück ein, was davon abhängt.", "At the moment this always happens. Write a question with if above and indent what depends on it.")
        else:
            title, text = tr(f"Über Zeile {line} fehlt noch etwas", f"Something is missing above line {line}"), said or ""
        right = "\n".join([pad(unit), *("    " + pad(u) for u in edit.old)])
    else:   # unwrap
        title = tr(f"Zeile {line} ist zu viel", f"Line {line} is one too many")
        text = tr(f"Was darunter eingerückt ist, hängt jetzt von {edit.old[0].tokens[0]} ab. Hier soll es aber einfach so passieren.", f"What is indented below now depends on {edit.old[0].tokens[0]}. But here it should simply happen.")
        wrong = pad(edit.old[0])
    if goal:
        text += tr(" Zu dieser Stelle: ", " About this spot: ") + goal + ("" if goal.rstrip()[-1:] in ".!?" else ".")
    if others:
        text += (tr(" Danach gibt es noch eine zweite Stelle.", " After that there is a second spot.") if others == 1 else
                 tr(f" Danach gibt es noch {others} weitere Stellen, die ist am wichtigsten.", f" After that there are {others} more spots, this one matters most."))
    elif not (edit.kind == "missing" and edit.end):
        text += tr(" Alles andere stimmt schon.", " Everything else is right already.")
    return {**finding(title, text, kind, file=name, line=line or 1, form=form, book=mission.book),
            # Bei fehlenden Zeilen hilft das Muster weiter. Die fertige Zeile gäbe es sonst Schritt für Schritt bis zur Lösung
            "more": {"wrong": wrong, "right": right} if right and not (form and kind == "todo") else None}
