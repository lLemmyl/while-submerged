"""Der Hilfe-Knopf: findet heraus, wo der Spieler gerade hängt, und erklärt es in einfachen Worten.

diagnose() prüft der Reihe nach: Schreibfehler, sichere Denkfehler im Code, die letzte Fehlermeldung,
was der Mission fehlt, und ob das laufende Programm überhaupt vorankommt. Gemeldet wird immer nur
das Erste, was im Weg steht. Wer noch nie programmiert hat, soll nicht fünf Dinge zugleich lesen.
"""
import ast
import builtins
import difflib
import inspect
import keyword
import math
import re
import warnings
from collections import Counter
from dataclasses import dataclass, field, replace

from . import balance as B
from . import closer, docs, docs_en, missions, names, orders, slips
from .lang import pick, tr
from .runner import API

FUNCTIONS = {name for name, value in API.items() if callable(value) and not isinstance(value, type)}
ENUMS = {name: API[name] for name in ("Item", "Thing", "Upgrade", "Direction")}
# Befehle, die etwas in den Klammern brauchen, mit einem Beispiel
NEEDED = {"move": "North", "build": "Thing.DRILL", "unlock": "Upgrade.SPEED", "count": "Item.NODULE",
          "send": "42", "launch": "tour", "swap": "West", "get_level": "Upgrade.SPEED",
          "get_cost": "Upgrade.SPEED", "get_price": "Item.ORE", "sell": "Item.ORE, 100",
          "get_recipe": "Item.ENGINE", "craft": "Item.ALLOY, 1", "wait_for": "drone"}
EMPTY = {"collect", "can_collect", "remove", "measure", "tune", "sonar", "salvage", "look", "receive",
         "get_x", "get_y", "get_size", "get_time", "get_event"}
GERMAN_WORDS = {"wenn": "if", "falls": "if", "solange": "while", "sonst": "else", "für": "for",
                "wiederhole": "for", "funktion": "def", "wahr": "True", "falsch": "False",
                "sammle": "collect", "sammeln": "collect", "warte": "wait", "warten": "wait",
                "fahre": "move", "fahren": "move", "baue": "build", "bauen": "build",
                "norden": "North", "osten": "East", "süden": "South", "westen": "West",
                "bewege": "move", "bewegen": "move", "bewegung": "move", "gehe": "move", "geh": "move", "gehen": "move", "fahr": "move", "laufe": "move", "lauf": "move",
                "schwimme": "move", "walk": "move", "drive": "move", "zeige": "print", "zeig": "print", "zeigen": "print", "drucke": "print", "drucken": "print",
                "schreibe": "print", "schreib": "print", "ausgabe": "print", "ausgeben": "print", "echo": "print", "printf": "print", "println": "print", "puts": "print",
                "sammel": "collect", "ernte": "collect", "ernten": "collect", "harvest": "collect", "gather": "collect", "sleep": "wait", "schlafe": "wait", "warteauf": "wait",
                "zähle": "count", "zählen": "count", "anzahl": "count", "verkaufe": "sell", "verkaufen": "sell", "messe": "measure", "miss": "measure", "messen": "measure",
                "entferne": "remove", "entfernen": "remove", "stelleher": "craft", "herstellen": "craft", "bereich": "range", "länge": "len", "eingabe": "input"}
# Wie viele Werte ein Befehl höchstens annimmt. None: beliebig viele
MOST = {name: None if any(p.kind == p.VAR_POSITIONAL for p in inspect.signature(API[name]).parameters.values())
        else len(inspect.signature(API[name]).parameters) for name in FUNCTIONS}
# Woher ein Rohstoff kommt: (Befehle dafür, Kapitel im Handbuch)
SOURCES = {"nodule": ("collect()", missions.MOVING), "ore": ("build(Thing.DRILL)", missions.DRILLS),
           "crystal": ("build(Thing.CRYSTAL)", missions.CRYSTALS),
           "data": ("receive(), send()", missions.BEACONS), "relic": ("sonar(), salvage()", missions.SONAR),
           "pearl": ("build(Thing.MUSSEL)", missions.MUSSELS), "coin": ("sell()", missions.MARKET)}


# Werkzeugkästen von Python, die man erst mit import holen muss
TOOLS = {"random", "math", "string", "statistics", "collections", "itertools", "json", "time", "datetime", "os", "re"}
INSIDE = {"Counter": "collections", "defaultdict": "collections", "deque": "collections", "ascii_lowercase": "string", "ascii_uppercase": "string", "ascii_letters": "string", "digits": "string",
          "randint": "random", "choice": "random", "shuffle": "random", "sqrt": "math", "pi": "math", "floor": "math", "ceil": "math", "mean": "statistics", "median": "statistics"}
DIRECTIONS = {"North", "East", "South", "West"}
EMPTY_VALUES = {list: "[]", dict: "{}", set: "set()", str: '""'}   # womit etwas anfängt, das man danach füllt
# Sprachmittel, die es nur mit einem eigenen Befehl gibt
OWN_COMMANDS = {"own", "parameter", "go", "return", "early", "yesno", "recursion", "tours", "default", "two_answers"}


@dataclass
class Situation:
    """Alles, was die Hilfe wissen muss."""
    world: object
    mission: object                                 # None, wenn alle geschafft sind
    scripts: dict                                   # Name -> Inhalt
    current: str = "main.py"                        # Datei, die der Spieler gerade sieht
    code: missions.Code = field(default_factory=missions.Code)
    ran: dict = None                                # Skripte beim letzten Start
    error: dict = None                              # Fehler dieses Starts
    running: bool = False
    paused: bool = False
    seconds: float = 0.0                            # Spielzeit seit dem Start
    silent: float = 0.0                             # echte Sekunden ohne Befehl an die Drohne
    asking: bool = False                            # wartet auf eine Antwort bei input()
    tested: list = None                             # letzter Prüfstand: [[Aufruf, soll, ist, richtig], ...]
    practising: bool = True                         # offen ist die Übungsdatei der Mission
    almost: str = None                              # was beim Probelauf noch nicht gestimmt hat
    proven: bool = False                            # Probelauf bestanden
    watched: bool = None                            # gestartet und zugesehen. None: nachsehen, was die Welt weiß
    told: str = ""                                  # was es im Probelauf getan hat
    closer: object = None                           # was die genaue Suche bewiesen hat (repair.Found)


def finding(title, text, kind="problem", file=None, line=None, wrong=None, right=None, book=None, buy=False, form=None, go=False):
    """buy: mit Knopf zu den Upgrades. go: mit Knopf zu der Datei, in der es weitergeht"""
    return {"title": title, "text": text, "kind": kind, "file": file, "line": line,
            "wrong": wrong, "right": right, "form": form, "book": book, "buy": buy, "go": go}


# ------------------------------------------------------------- Schreibfehler
def syntax_error(name, source):
    """Der Fehler, an dem Python beim Lesen scheitert, sonst None."""
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            compile(source, name, "exec", dont_inherit=True)
    except SyntaxError as e:
        return e
    except (ValueError, RecursionError, MemoryError) as e:
        return SyntaxError(str(e))
    return None


def reads(name, source, line):
    """Kommt Python über diese Zeile hinweg? Was weiter unten noch falsch ist, zählt nicht."""
    left = syntax_error(name, source)
    return left is None or (left.lineno or 0) > line


def _closings(text, closing):
    """Alle Stellen, an denen das fehlende Zeichen stehen könnte. Am Ende der Zeile ist es am wahrscheinlichsten."""
    for i in range(len(text), 0, -1):
        yield text[:i] + closing + text[i:]


def explain_syntax(name, source, error):
    lines = source.split("\n")
    number = error.lineno or 1
    line = lines[number - 1] if number <= len(lines) else ""
    text, message = line.strip(), error.msg or ""
    indent = line[:len(line) - len(line.lstrip())]
    first = re.match(r"\w*", text).group()

    bare = re.split(r"\s+#", text)[0].rstrip()

    def works(fixed, more=0):
        """Ist die Zeile damit in Ordnung? Was weiter unten noch falsch ist, zählt nicht. more: so viele Zeilen danach fallen weg"""
        new = "\n".join([*lines[:number - 1], *(indent + part for part in fixed.split("\n")), *lines[number + more:]])
        left = syntax_error(name, new)
        return left is None or (left.lineno or 0) > number

    def moved(partner=""):
        """Dieselbe Zeile auf der nächsten Höhe, auf der sie passt: so weit eingerückt wie eine Zeile darüber, die mit partner beginnt"""
        spaces = sorted({re.match(r"\s*", above)[0] for above in lines[:number - 1] if re.match(rf"\s*({partner})\b" if partner else r"\s*[^\s#]", above)}, key=lambda s: (abs(len(s) - len(indent)), -len(s)))
        return next((space + text for space in spaces if space != indent and reads(name, "\n".join([*lines[:number - 1], space + text, *lines[number:]]), number)), None)

    def first_working(options):
        return next((option for option in options if option != text and works(option)), None)

    def result(title, explanation, right=None, line_number=number, book=missions.MISTAKES, spaces=False):
        """spaces: Es geht um die Leerzeichen am Anfang, also gehören sie ins Bild."""
        shown = lines[line_number - 1] if line_number <= len(lines) else ""
        shown = shown.rstrip() if spaces else shown.strip()
        return finding(title, explanation, file=name, line=line_number, wrong=shown or None, right=right, book=book)

    if re.search("[“”„‟«»‘’‚]", line):
        return result(tr("Die falschen Anführungszeichen", "The wrong quotation marks"),
                      tr("Python kennt nur die geraden Anführungszeichen. Die geschwungenen kommen oft beim Kopieren aus "
                         "anderen Programmen mit.",
                         "Python only knows straight quotation marks. Curly ones often sneak in when you copy from other "
                         "programs."), re.sub("[“”„‟«»‘’‚]", '"', text), book=missions.VALUES)
    lower = first.lower()
    slip = "indent" not in message and slips.broken(text, message, lines, number, works)
    if slip:
        return result(slip[0], slip[1], slip[2], book=slip[3])
    if "expected 'except' or 'finally' block" in message:
        start = next((i for i in range(number - 1, 0, -1) if lines[i - 1].strip().startswith("try") and len(lines[i - 1]) - len(lines[i - 1].lstrip()) <= len(indent)), number)
        found = result(tr("Zu try gehört ein except", "try needs an except"),
                       tr("Unter try steht, was schiefgehen darf. Was dann passieren soll, steht eingerückt unter except. Beide sind gleich weit eingerückt.",
                          "Below try goes what is allowed to fail. What should happen then is indented below except. Both are indented equally far."), None, start, missions.MODULES)
        return {**found, "form": "try:\n    …\nexcept GameError:\n    …"}
    if first != lower and lower in ("if", "while", "for", "def", "else", "elif", "import", "from", "return", "break"):
        return result(tr(f"„{first}“ muss klein geschrieben sein", f"“{first}” has to be lower case"),
                      tr("Python unterscheidet Groß und Klein. Die Schlüsselwörter der Sprache schreibt man klein.",
                         "Python tells upper and lower case apart. The keywords of the language are lower case."),
                      lower + text[len(first):], book=missions.FIRST)
    if lower in GERMAN_WORDS and keyword.iskeyword(GERMAN_WORDS[lower]):
        word = GERMAN_WORDS[lower]
        return result(tr(f"Python versteht nur Englisch: {word}", f"Python wants: {word}"),
                      tr(f"Du hast „{first}“ geschrieben. In Python heißt das „{word}“.",
                         f"You wrote “{first}”. In Python this is “{word}”."), word + text[len(first):])
    if re.match(r"else\s+if\b", text):
        return result(tr("„else if“ heißt in Python elif", "“else if” is elif in Python"),
                      tr("Python zieht die beiden Wörter zu einem zusammen.", "Python merges the two words into one."),
                      re.sub(r"^else\s+if", "elif", text), book=missions.DECIDING)
    if "expected ':'" in message or (first in ("while", "for", "if", "elif", "else", "def", "try")
                                     and "invalid syntax" in message and ":" not in text):
        return result(tr("Am Ende der Zeile fehlt ein Doppelpunkt", "There is a colon missing at the end of the line"),
                      tr("Nach while, for, if, else und def kommt immer ein Doppelpunkt. Er kündigt an: Jetzt folgen die "
                         "eingerückten Zeilen, die dazugehören.",
                         "while, for, if, else and def are always followed by a colon. It announces: now come the indented "
                         "lines that belong to it."), bare + ":" if not bare.endswith(":") else None, book=missions.LOOPING)
    if "expected an indented block" in message:
        owner = re.search(r"on line (\d+)", message)
        above = lines[int(owner.group(1)) - 1].strip() if owner else ""
        # else direkt unter einer Zeile, in der noch nichts steht: Nicht else ist falsch, sondern darüber fehlt etwas
        if not text or text.startswith("#") or first in ("else", "elif", "except", "finally") or (owner and number <= int(owner.group(1))):
            return result(tr("Hier fehlt noch etwas", "Something is still missing here"),
                          tr(f"Unter „{above}“ muss mindestens eine eingerückte Zeile stehen. Schreib dort hin, was passieren "
                             "soll.", f"There has to be at least one indented line below “{above}”. Write down what should "
                             "happen there."), (lines[int(owner.group(1)) - 1].rstrip() + "\n" + re.match(r"\s*", lines[int(owner.group(1)) - 1])[0] if owner else "") + "    collect()", int(owner.group(1)) if owner else number, missions.LOOPING, spaces=True)
        return result(tr("Diese Zeile muss eingerückt sein", "This line has to be indented"),
                      tr(f"Sie gehört zu „{above}“ darüber. Das erkennt Python nur an den 4 Leerzeichen am Zeilenanfang. "
                         "Setz den Cursor vor das erste Zeichen und drück einmal die Tabulatortaste (links neben dem Q).",
                         f"It belongs to “{above}” above. Python only knows that from the 4 spaces at the start of the line. "
                         "Put the cursor in front of the first character and press the Tab key once."),
                      (re.match(r"\s*", lines[int(owner.group(1)) - 1])[0] if owner else indent) + "    " + text, book=missions.LOOPING, spaces=True)
    if "unexpected indent" in message:
        before = next((above for above in reversed(lines[:number - 1]) if above.strip() and not above.strip().startswith("#")), "")
        return result(tr("Diese Zeile ist zu weit eingerückt", "This line is indented too far"),
                      tr("Leerzeichen am Zeilenanfang haben in Python eine Bedeutung. Einrücken darfst du nur unter einer "
                         "Zeile, die mit einem Doppelpunkt endet. Lösche die überzähligen Leerzeichen.",
                         "Spaces at the start of a line mean something in Python. You may only indent below a line that ends "
                         "with a colon. Delete the extra spaces."), before[:len(before) - len(before.lstrip())] + text, book=missions.LOOPING,
                      spaces=True)
    if "unindent does not match" in message or "inconsistent use of tabs" in message:
        return result(tr("Die Einrückung passt nicht", "The indentation does not fit"),
                      tr("Zeilen, die zusammengehören, müssen genau gleich weit eingerückt sein: 4, 8 oder 12 Leerzeichen. "
                         "Lösche die Leerzeichen vor dieser Zeile und rücke sie mit der Tabulatortaste neu ein.",
                         "Lines that belong together have to be indented exactly the same: 4, 8 or 12 spaces. Delete the spaces "
                         "in front of this line and indent it again with the Tab key."), moved(), book=missions.LOOPING, spaces=True)
    opened = re.search(r"'([(\[{])' was never closed", message)
    if opened:
        closing = {"(": ")", "[": "]", "{": "}"}[opened.group(1)]
        stray = bare.endswith(opened.group(1)) and not re.search(r"\w.$", bare)   # if a > b:( gehört weg, collect( nicht
        right = None if stray else first_working(_closings(bare, closing))
        less = None if right else first_working(bare[:i] + bare[i + 1:] for i, c in enumerate(bare) if c == opened.group(1))
        if less:
            return result(tr(f"Diese Klammer ist zu viel: {opened.group(1)}", f"There is one bracket too many: {opened.group(1)}"),
                          tr("Sie geht auf, aber nirgends wieder zu. Hier wird sie gar nicht gebraucht.",
                             "It opens but never closes. It is not needed here at all."), less, book=missions.FIRST)
        return result(tr(f"Eine Klammer ist noch offen: es fehlt {closing}", f"A bracket is still open: {closing} is missing"),
                      tr("Zu jeder Klammer, die aufgeht, gehört eine, die zugeht. Zähl in dieser Zeile nach.",
                         "Every opening bracket needs a closing one. Count them in this line."), right, book=missions.FIRST)
    if "unmatched" in message or "does not match opening" in message:
        place, pair = (error.offset or 0) - 1 - len(indent), re.search(r"does not match opening parenthesis '([(\[{])'$", message)
        closing = text[place:place + 1]
        if closing not in (")", "]", "}"):   # z. B. nach einem Tabulator
            right = None
        elif pair:
            right = first_working([text[:place] + {"(": ")", "[": "]", "{": "}"}[pair.group(1)] + text[place + 1:]])
        else:
            opening = {")": "(", "]": "[", "}": "{"}[closing]
            names = [m.end() for m in re.finditer(r"[A-Za-z_]\w*", text[:place]) if not keyword.iskeyword(m.group())]
            right = first_working([*([] if opening in text else (text[:i] + opening + text[i:].lstrip(" ") for i in names)),
                                   text[:place] + text[place + 1:]])
        return result(tr("Eine Klammer ist zu viel oder die falsche", "There is one bracket too many, or the wrong one"),
                      tr("Zu jeder Klammer, die zugeht, gehört eine passende, die aufgeht: ( und ), [ und ].",
                         "Every closing bracket needs a matching opening one: ( and ), [ and ]."), right, book=missions.FIRST)
    # print(Guten Morgen): zwei Wörter, die es im Programm nicht gibt, sollen fast immer ein Text sein
    words = re.fullmatch(r"(.*\b(?:print|input)\()\s*([^\W\d][^()\[\]{}\"'=+*/<>#]*?)\s*(\).*)", bare)
    if words and " " in words[2] and not {w for w in re.findall(r"[^\W\d]\w*", words[2])} & {*API, *keyword.kwlist, *re.findall(r"\b(\w+)\s*=(?!=)", source)}:
        right = first_working([f'{words[1]}"{words[2]}"{words[3]}'])
        if right:
            return result(tr("Um den Text fehlen die Anführungszeichen", "The text needs quotation marks"),
                          tr("Python hält jedes Wort für einen Befehl oder eine Variable. Erst die Anführungszeichen vorn und hinten sagen: "
                             "Das ist Text, zeig ihn genau so an.",
                             "Python takes every word for a command or a variable. Only quotation marks at the start and the end say: this is "
                             "text, show it exactly like this."), right, book=missions.VALUES)
    if "unterminated" in message and "string" in message:
        marks = [(i, c) for i, c in enumerate(bare) if c in "\"'"]
        if len(marks) == 2 and marks[0][1] != marks[1][1]:
            right = first_working([bare[:marks[1][0]] + marks[0][1] + bare[marks[1][0] + 1:]])
            if right:
                return result(tr("Die beiden Anführungszeichen sind verschieden", "The two quotation marks are different"),
                              tr(f"Der Text beginnt mit {marks[0][1]} und muss auch mit {marks[0][1]} aufhören. Welches der beiden Zeichen du nimmst, ist egal.",
                                 f"The text starts with {marks[0][1]} and has to end with {marks[0][1]} as well. It does not matter which of the two you use."),
                              right, book=missions.VALUES)
        quote = next((c for c in text if c in "\"'" and text.count(c) % 2), '"')
        tail = len(text) - len(text.rstrip(")]}:,"))
        ends = (text[:len(text) - i] + quote + text[len(text) - i:] for i in range(tail, -1, -1))
        starts = (text[:m.end()] + quote + text[m.end():] for m in re.finditer(r"[(\[,=] ?", text))
        right = first_working([*ends, *starts])
        less = None if right else first_working(text[:i] + text[i + 1:] for i, c in enumerate(text) if c == quote)
        if less:
            return result(tr("Ein Anführungszeichen ist zu viel", "There is one quotation mark too many"),
                          tr("Anführungszeichen gibt es immer paarweise: eins vor dem Text und eins dahinter. Dieses steht allein.",
                             "Quotation marks always come in pairs: one before the text and one after it. This one is on its own."),
                          less, book=missions.VALUES)
        return result(tr("Ein Anführungszeichen fehlt", "A quotation mark is missing"),
                      tr("Text beginnt und endet mit einem Anführungszeichen. Hier fehlt das zweite, deshalb weiß Python "
                         "nicht, wo der Text aufhört.",
                         "Text starts and ends with a quotation mark. The second one is missing here, so Python does not know "
                         "where the text ends."), right, book=missions.VALUES)
    turned = "cannot assign to" in message and re.fullmatch(r"([^=]+?)\s*(?<![=!<>+*/-])=(?!=)\s*([^\W\d]\w*)", bare)
    if turned and first not in ("if", "while", "elif") and works(f"{turned[2]} = {turned[1]}"):
        return result(tr("Die Variable gehört nach links", "The variable goes on the left"),
                      tr("Links vom = steht der Name, rechts das, was hineinkommt. Python liest es so: Rechne rechts und leg das Ergebnis links ab.",
                         "The name goes on the left of the =, and what goes into it on the right. Python reads it like this: work out the right side and put "
                         "the result on the left."), f"{turned[2]} = {turned[1]}", book=missions.VALUES)
    doubled = re.sub(r"(?<![=!<>])=(?!=)", "==", text)
    if "Maybe you meant '=='" in message or (first in ("if", "while", "elif") and doubled != text and works(doubled)):
        return result(tr("Zum Vergleichen brauchst du zwei Gleichheitszeichen", "Comparing takes two equals signs"),
                      tr("Ein einzelnes = legt einen Wert in eine Variable. Mit == fragst du: Sind die beiden gleich?",
                         "A single = puts a value into a variable. With == you ask: are the two equal?"),
                      doubled if works(doubled) else None, book=missions.DECIDING)
    if "Missing parentheses in call to 'print'" in message:
        return result(tr("print braucht Klammern", "print needs brackets"),
                      tr("Was angezeigt werden soll, steht in Klammern hinter print.",
                         "What you want to show goes in brackets after print."),
                      f"print({text[5:].strip()})", book=missions.VALUES)
    if "'return' outside function" in message:
        return result(tr("return gehört in eine Funktion", "return belongs in a function"),
                      tr("return beendet eine Funktion, die mit def beginnt. Steht es dort, aber nicht eingerückt, dann rück "
                         "es ein. Eine Schleife beendest du mit break.",
                         "return ends a function that starts with def. If it is meant to be in one but is not indented, indent "
                         "it. Use break to end a loop."), book=missions.DEFINING)
    if "'break' outside loop" in message or "'continue' not properly in loop" in message:
        return result(tr(f"{first} gehört in eine Schleife", f"{first} belongs in a loop"),
                      tr("Es wirkt nur innerhalb von while oder for. Prüfe, ob die Zeile weit genug eingerückt ist.",
                         "It only works inside while or for. Check whether the line is indented far enough."), book=missions.LOOPING)
    if first in ("except", "finally") and moved("try"):
        return result(tr(f"{first} steht auf der falschen Höhe", f"{first} is at the wrong level"),
                      tr(f"{first} muss genauso weit eingerückt sein wie das try, zu dem es gehört.", f"{first} has to be indented exactly as far as the try it belongs to."),
                      moved("try"), book=missions.MODULES, spaces=True)
    if first in ("elif", "else"):
        fitting = moved(r"if|elif")
        return result(tr(f"Zu diesem {first} gehört kein if", f"This {first} has no if"),
                      tr(f"{first} muss genauso weit eingerückt sein wie das if, zu dem es gehört. Dazwischen dürfen nur "
                         "Zeilen stehen, die weiter eingerückt sind.",
                         f"{first} has to be indented exactly as far as the if it belongs to. Only lines that are indented "
                         "further may stand in between."), fitting, book=missions.DECIDING, spaces=bool(fitting))
    if re.search(r"\+\+|--\s*$", text):
        variable = re.match(r"\w+", text)
        return result(tr("++ gibt es in Python nicht", "There is no ++ in Python"),
                      tr("Um 1 dazuzuzählen, schreibst du += 1.", "To add 1, write += 1."),
                      f"{variable.group()} += 1" if variable else None, book=missions.VALUES)
    unit = re.fullmatch(r"(wait\()\s*(\d+(?:\.\d+)?)\s*[^\W\d]\w*\s*(\))", bare)
    if unit:
        return result(tr("Hier gehört nur die Zahl hin", "Only the number goes here"),
                      tr("wait() rechnet immer in Sekunden. Das Wort dahinter versteht Python nicht.", "wait() always counts in seconds. Python does not understand the word after it."),
                      "".join(unit.groups()), book=missions.FIRST)
    if re.match(r"repeat\b", text):
        times = re.search(r"\d+", text)
        right = f"for i in range({times.group() if times else 3}):"
        return result(tr("Wiederholen heißt in Python for", "Repeating is called for in Python"),
                      tr("Ein repeat gibt es hier nicht. Mit for und range() sagst du, wie oft die eingerückten Zeilen drankommen.",
                         "There is no repeat here. With for and range() you say how often the indented lines are run."), right if works(right) else None, book=missions.LOOPING)
    # wait 4, move North, for i in range 3: oder collect[]
    for word in dict.fromkeys(re.findall(r"\b[a-z_]+\b", bare)):
        if word not in FUNCTIONS and word not in ("range", "len", "input", "int", "str", "sum", "max", "min", "sorted"):
            continue
        right = first_working([re.sub(rf"\b{word}\s*\[([^\[\]]*)\]", rf"{word}(\1)", bare, count=1), re.sub(rf"\b{word}\s*\{{([^{{}}]*)\}}", rf"{word}(\1)", bare, count=1),
                               re.sub(rf"\b{word}\s+([^\s:()\[\]=][^:()\[\]]*?)(\s*:|$)", rf"{word}(\1)\2", bare, count=1)])
        if right:
            return result(tr(f"Hinter {word} gehören runde Klammern", f"{word} needs round brackets"),
                          tr("Womit ein Befehl arbeiten soll, steht immer in runden Klammern direkt dahinter. Braucht er nichts, bleiben sie leer. "
                             "Auf einer deutschen Tastatur machst du sie mit Umschalt und der 8 oder 9.",
                             "What a command should work with always goes in round brackets right behind it. If it needs nothing, they stay empty."),
                          right, book=missions.FIRST)
    if re.match(r"for\s+in\b", text):
        right = first_working([re.sub(r"^for\s+in\b", "for i in", text)])
        return result(tr("Zwischen for und in fehlt ein Name", "A name is missing between for and in"),
                      tr("In dieser Variable zählt die Schleife mit. Wie sie heißt, ist egal. Oft nimmt man einfach i.",
                         "The loop counts in this variable. Its name does not matter. Many people simply use i."), right, book=missions.LOOPING)
    missing = text.count("(") > text.count(")") and first_working(_closings(bare, ")"))
    if "forgot a comma" in message and not missing:
        return result(tr("Hier fehlt wohl ein Komma", "There is probably a comma missing"),
                      tr("Mehrere Werte in einer Klammer trennst du mit Kommas. Stehen zwei Befehle in einer Zeile? Dann "
                         "gib jedem seine eigene Zeile.",
                         "Several values inside brackets are separated by commas. Are there two commands on one line? Then "
                         "give each its own line."), book=missions.LISTS)
    joined = re.fullmatch(r"(\w+\([^()]*\))\s+(\w+\([^()]*\))", text)
    if joined:
        return result(tr("Zwei Befehle in einer Zeile", "Two commands on one line"),
                      tr("Jeder Befehl braucht seine eigene Zeile. Setz den Cursor dazwischen und drück Enter.",
                         "Every command needs a line of its own. Put the cursor in between and press Enter."),
                      "\n".join(joined.groups()), book=missions.FIRST)
    if missing:
        return result(tr("Eine Klammer ist noch offen: es fehlt )", "A bracket is still open: ) is missing"),
                      tr("Zu jeder Klammer, die aufgeht, gehört eine, die zugeht. Zähl in dieser Zeile nach.",
                         "Every opening bracket needs a closing one. Count them in this line."), missing, book=missions.FIRST)
    # Vertippte Schlüsselwörter: whle, fro, retrun. Auch zusammengeklebt: defgo, returnx
    for word in re.findall(r"[A-Za-z_]\w*", text):
        if keyword.iskeyword(word) or word in API or hasattr(builtins, word):
            continue
        glued = next((f"{k} {word[len(k):]}" for k in ("return", "while", "import", "class", "from", "with", "elif", "def", "for", "not", "if", "in")
                      if word.startswith(k)), None)
        wanted = next((w for w in (glued, *difflib.get_close_matches(word, keyword.kwlist, 1, 0.6))
                       if w and works(re.sub(rf"\b{word}\b", w, text, count=1))), None)
        if wanted:
            right = re.sub(rf"\b{word}\b", wanted, text, count=1)
            return result(tr(f"„{word}“ versteht Python nicht. Meinst du {wanted}?", f"Python does not understand “{word}”. Do you mean {wanted}?"),
                          tr("Da hat sich wohl ein Tippfehler eingeschlichen. Die Wörter der Sprache müssen Buchstabe für Buchstabe stimmen, "
                             "und zwischen zwei Wörtern steht ein Leerzeichen.",
                             "This looks like a typo. The words of the language have to be right letter by letter, with a space between two "
                             "words."), right, book=missions.FIRST)
    if first == "for" and not re.search(r"\bin\b", text):
        right = first_working([re.sub(r"^for\s+(\w+)\s+", r"for \1 in ", text)])
        if right:
            return result(tr("In der for-Zeile fehlt das in", "The for line lacks the in"),
                          tr("Eine for-Zeile ist immer gleich gebaut: for, ein Name, in, und dann, was durchgegangen wird.",
                             "A for line is always built the same way: for, a name, in, and then what to go through."), right, book=missions.LOOPING)
    # Ein einzelnes Zeichen, das da nicht hingehört oder fehlt
    place = max(0, (error.offset or 1) - 1 - len(indent))
    spare = first_working(text[:i] + text[i + 1:] for i in (place, place - 1) if 0 <= i < len(text) - text.endswith(":") and text[i] in "()[]{}:;,.=+-*/!$%&?\\")
    return result(tr("Diese Zeile versteht Python nicht", "Python does not understand this line"),
                  tr("Schau sie dir Zeichen für Zeichen an: Fehlt eine Klammer, ein Komma oder ein Doppelpunkt? Sieh auch in "
                     "die Zeile darüber, denn oft steckt der Fehler dort. Findest du nichts, setz ein # davor. Läuft der "
                     "Rest, liegt es an ihr.",
                     "Look at it character by character: is a bracket, a comma or a colon missing? Check the line above as "
                     "well, the mistake is often there. If you can't find anything, put a # in front. If the rest works, it "
                     "is this line."), spare)


# ---------------------------------------------------------- Denkfehler im Code
def _defined(tree):
    """Alle Namen, die das Skript selbst einführt. None bei „from x import *“."""
    names = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Name) and not isinstance(node.ctx, ast.Load):
            names.add(node.id)
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            names.add(node.name)
        elif isinstance(node, ast.arg):
            names.add(node.arg)
        elif isinstance(node, ast.alias):
            if node.name == "*":
                return None
            names.add((node.asname or node.name).split(".")[0])
        elif isinstance(node, ast.ExceptHandler) and node.name:
            names.add(node.name)
        elif isinstance(node, (ast.MatchAs, ast.MatchStar)) and node.name:
            names.add(node.name)
        elif isinstance(node, ast.MatchMapping) and node.rest:
            names.add(node.rest)
        elif type(node).__name__ in ("TypeVar", "ParamSpec", "TypeVarTuple"):   # def f[T](x: T), ab Python 3.12
            names.add(node.name)
    return names


def _wanted_kinds(node, parent):
    """In welcher Liste der Name an dieser Stelle steht: count() will ein Item, build() ein Thing."""
    command = getattr(parent.func, "id", None) if isinstance(parent, ast.Call) and node in parent.args else None
    sides = [parent.left, *parent.comparators] if isinstance(parent, ast.Compare) else []
    if command == "build" or any(isinstance(side, ast.Call) and getattr(side.func, "id", None) == "look" for side in sides):
        return ["Thing"]
    if command in ("unlock", "get_level"):
        return ["Upgrade"]
    if command == "get_cost":
        return ["Upgrade", "Thing"]
    return ["Item"] if command in ("count", "sell", "craft", "get_price", "get_recipe") else ["Item", "Thing"]


def _function(node, parents):
    """Die Funktion, in deren Körper der Name steht, sonst None."""
    inner = node
    while (node := parents.get(node)) is not None:
        if isinstance(node, ast.FunctionDef):
            return node if inner in node.body else None
        if isinstance(node, (ast.Lambda, ast.ClassDef)):
            return None
        inner = node
    return None


def _shown(node, parents):
    """Steht der Name direkt in print() oder input()? Dann soll er wohl ein Text sein."""
    parent = parents.get(node)
    return isinstance(parent, ast.Call) and getattr(parent.func, "id", None) in ("print", "input", "send")


def _member(kind, word):
    """Item und nodule -> NODULE, sonst None"""
    if kind == "Direction":
        return names.direction(word)
    options = [m.name for m in ENUMS[kind]]
    return next((o for o in options if o.lower() == word.lower()), None) or (names.meant(word, [kind]) or [None, None])[1] or _similar(word, options)


def _made(source):
    """Die Befehle und Baupläne, die in einer Datei stehen."""
    try:
        return {n.name for n in ast.parse(source).body if isinstance(n, (ast.FunctionDef, ast.ClassDef))}
    except (SyntaxError, ValueError):
        return set()


def _similar(name, options):
    options = list(options)
    for option in options:
        if option.lower() == name.lower():
            return option
    plain = {option.lower().replace("_", ""): option for option in options}
    close = difflib.get_close_matches(name.lower().replace("_", ""), plain, 1, 0.72)
    return plain[close[0]] if close else None


def _endless(loop):
    """while True ohne eigenes break"""
    if not (isinstance(loop, ast.While) and isinstance(loop.test, ast.Constant) and loop.test.value):
        return False
    todo = list(loop.body)
    while todo:
        node = todo.pop()
        if isinstance(node, (ast.Break, ast.Return)):
            return False
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            continue
        if isinstance(node, (ast.While, ast.For)):   # dessen break gilt nicht für uns, ein return schon
            if any(isinstance(inner, ast.Return) for inner in ast.walk(node)):
                return False
            todo.extend(node.orelse)
            continue
        todo.extend(ast.iter_child_nodes(node))
    return True


def mistakes(name, source, others=None):
    """Sichere Fehler, die Python erst beim Ausführen oder gar nicht meldet. Nach Zeilen geordnet. others: die übrigen Dateien"""
    tree = ast.parse(source)
    lines, found = source.split("\n"), []
    defined = _defined(tree)
    parents = {child: node for node in ast.walk(tree) for child in ast.iter_child_nodes(node)}
    own = {n.name for n in ast.walk(tree) if isinstance(n, ast.FunctionDef) and not isinstance(parents[n], ast.ClassDef)}
    # Heißt eine Variable genauso, ist ohne Klammern vielleicht sie gemeint
    own -= {getattr(n, "id", None) or getattr(n, "arg", None) for n in ast.walk(tree)
            if isinstance(n, ast.arg) or isinstance(n, ast.Name) and not isinstance(n.ctx, ast.Load)}
    calls = {n.func.id for n in ast.walk(tree) if isinstance(n, ast.Call) and isinstance(n.func, ast.Name)}
    read = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Load)}

    def add(node, title, text, right=None, book=missions.MISTAKES):
        line = lines[node.lineno - 1].strip()
        found.append(finding(title, text, file=name, line=node.lineno, wrong=line, right=right, book=book))

    def swap(node, old, new):
        return re.sub(rf"(?<![\w.]){re.escape(old)}(?!\w)", new.replace("\\", r"\\"), lines[node.lineno - 1].strip(), count=1)

    slip = slips.Slips(tree, source, defined, own, parents, MOST, NEEDED, _wanted_kinds)
    known = None if defined is None else defined | set(dir(builtins)) | set(API) | {
        "__name__", "__file__", "__doc__", "__builtins__", "__spec__", "__package__", "__loader__"}
    for node in ast.walk(tree):
        slipped = defined is not None and slip.check(node)
        if slipped:
            add(node, *slipped)
            continue
        # „count = 0“ als eigener Zähler stört niemanden, solange count() nicht auch gebraucht wird
        if (isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store) and node.id in FUNCTIONS
                and (node.id in calls or node.id not in read)):
            add(node, tr(f"{node.id} ist schon vergeben", f"{node.id} is already taken"),
                tr(f"So heißt ein Befehl des Spiels. Nach dieser Zeile funktioniert {node.id}() nicht mehr. Gib deiner "
                   "Variable einen anderen Namen.",
                   f"That is the name of a game command. After this line {node.id}() no longer works. Give your variable "
                   "another name."), swap(node, node.id, "my_" + node.id), missions.VALUES)
        elif isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load):
            parent = parents.get(node)
            function = _function(node, parents)
            if node.id == "self" and function and isinstance(parents[function], ast.ClassDef) and "self" not in {
                    getattr(n, "arg", getattr(n, "id", None)) for n in ast.walk(function) if isinstance(n, ast.arg) or isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store)}:
                line = lines[function.lineno - 1].strip()
                add(function, tr(f"In die Klammern von {function.name} gehört zuerst self", f"The brackets of {function.name} have to start with self"),
                    tr("self ist das Ding selbst, zu dem der Befehl gehört. Python reicht es beim Aufruf mit hinein, deshalb braucht es in den Klammern einen Platz.",
                       "self is the thing the command belongs to. Python passes it in with every call, so it needs a place in the brackets."),
                    re.sub(r"\(\s*", "(self, " if function.args.args else "(self", line, count=1), missions.MODULES)
                continue
            if known is not None and node.id not in known:
                called = isinstance(parent, ast.Call) and parent.func is node
                kinds = _wanted_kinds(node, parent)
                steering = isinstance(parent, ast.Call) and node in parent.args and getattr(parent.func, "id", None) in ("move", "swap")
                way = names.direction(node.id) if steering or len(node.id) > 1 else None
                if way and not (len(kinds) > 1 and not steering and _similar(node.id, defined)):
                    empty = called and not parent.args and not parent.keywords
                    add(node, tr(f"Meinst du {f'move({way})' if called else way}?", f"Do you mean {f'move({way})' if called else way}?"),
                        tr("Die Richtungen heißen im Code immer North (oben), East (rechts), South (unten) und West (links).",
                           "In code, the directions are always called North (up), East (right), South (down) and West (left)."),
                        slip.swap(parent, f"move({way})") if empty else None if called else slip.swap(node, way), missions.MOVING)
                    continue                # „nodule“ ist eher die vertippte eigene Variable „nodules“ als das Ding im Spiel
                item = None if called or node.id in GERMAN_WORDS or len(kinds) > 1 and _similar(node.id, defined) else names.meant(node.id, kinds, rough=False)
                if item:
                    full = ".".join(item)
                    add(node, tr(f"{names.title(*item)} heißt im Code {full}", f"{names.title(*item)} is called {full} in code"),
                        tr("Alles aus dem Spiel hat im Code einen festen englischen Namen. Klick auf einen Rohstoff oben im Bild, dann steht er da. "
                           "Alle zusammen findest du im Wörterbuch im Handbuch.",
                           "Everything in the game has a fixed name in code. Click a resource at the top of the screen to see it. "
                           "The glossary in the handbook lists all of them."), swap(node, node.id, full), missions.GLOSSARY)
                    continue
                word = GERMAN_WORDS.get(node.id.lower())
                # Bei things.append(...) fehlt die Liste things, gemeint ist nicht Thing. Und „wert“ ist nicht West, außer beim Fahren
                used = isinstance(parent, ast.Attribute) and next((k for k in EMPTY_VALUES if hasattr(k, parent.attr)), None)
                fits = {*defined, *(n for n in API if (n not in ENUMS or isinstance(parent, ast.Attribute) and not used) and (steering or n not in DIRECTIONS or n.lower() == node.id.lower())),
                        "True", "False", "None", "print", "range", "len", "sum", "max", "min", "sorted", "abs"}
                guess = (word if word in API or word in ("True", "False") or hasattr(builtins, word or "") else None) or _similar(node.id, fits)
                if guess in ENUMS and isinstance(parent, ast.Attribute):   # count(item.nodule): gleich beide Teile richtig schreiben
                    member = _member(guess, parent.attr)
                    full = f"{guess}.{member or parent.attr}"
                    add(node, tr(f"Meinst du {full}?", f"Do you mean {full}?"),
                        tr(f"{guess} beginnt groß, und dahinter ist alles in Großbuchstaben. Beim Tippen schlägt dir der Editor die richtigen Namen vor.",
                           f"{guess} starts with a capital letter, and everything after it is in capitals. While you type, the editor suggests the right names.") if guess != "Direction" else
                        tr("Die Richtungen kannst du auch kurz schreiben: North, East, South und West.", "You can also write the directions in short: North, East, South and West."),
                        slip.swap(parent, full) if member else None, missions.CHEATSHEET)
                    continue
                if node.id in INSIDE and (not guess or guess in FUNCTIONS):
                    add(node, tr(f"{node.id} musst du dir erst holen", f"You have to fetch {node.id} first"),
                        tr(f"{node.id} gehört zu Python, liegt aber in dem Werkzeugkasten {INSIDE[node.id]}. Bevor du es benutzt, gehört diese Zeile ganz nach oben:",
                           f"{node.id} belongs to Python but lies in the toolbox {INSIDE[node.id]}. Before you use it, this line belongs at the very top:"), f"from {INSIDE[node.id]} import {node.id}", missions.MODULES)
                elif guess:
                    case = guess.lower() == node.id.lower()
                    add(node, tr(f"„{node.id}“ gibt es nicht. Meinst du {guess}?", f"“{node.id}” does not exist. Do you mean {guess}?"),
                        tr("Python unterscheidet Groß und Klein, jeder Buchstabe muss stimmen.",
                           "Python tells upper and lower case apart, every letter has to match.") if case else
                        tr("Da hat sich wohl ein Tippfehler eingeschlichen. Beim Tippen schlägt dir der Editor die "
                           "richtigen Namen vor, Enter übernimmt sie.",
                           "This looks like a typo. While you type, the editor suggests the right names, Enter accepts them."),
                        swap(node, node.id, guess), missions.FIRST)
                elif node.id in TOOLS and isinstance(parent, ast.Attribute):
                    add(node, tr(f"{node.id} musst du dir erst holen", f"You have to fetch {node.id} first"),
                        tr(f"{node.id} ist ein Werkzeugkasten, der bei Python dabei ist. Bevor du ihn benutzt, gehört diese Zeile ganz nach oben:",
                           f"{node.id} is a toolbox that comes with Python. Before you use it, this line belongs at the very top:"), f"import {node.id}", missions.MODULES)
                elif not called and function and not function.args.args and not _shown(node, parents):
                    line = lines[function.lineno - 1].strip()
                    add(function, tr(f"{function.name}() kennt „{node.id}“ nicht", f"{function.name}() does not know “{node.id}”"),
                        tr(f"Soll man {function.name}() beim Aufruf einen Wert mitgeben? Dann gehört {node.id} in die Klammern hinter dem Namen. Dort kommt der Wert an.",
                           f"Should {function.name}() be given a value when it is called? Then {node.id} belongs in the brackets behind the name. That is where the value arrives."),
                        re.sub(r"\(\s*\)", f"({node.id})", line, count=1), missions.DEFINING)
                elif called and (file := next((f for f, text in (others or {}).items() if f != name and node.id in _made(text)), None)):
                    add(node, tr(f"{node.id}() steht in einer anderen Datei", f"{node.id}() is in another file"),
                        tr(f"Es gibt den Befehl schon, aber in {file}. Hol ihn dir in diese Datei, und zwar ganz oben:", f"The command already exists, but in {file}. Fetch it into this file, at the very top:"),
                        f"from {file[:-3]} import {node.id}", missions.MODULES)
                elif called:
                    add(node, tr(f"Den Befehl {node.id}() gibt es nicht", f"There is no command {node.id}()"),
                        tr("Das Spiel kennt ihn nicht, und du hast ihn auch nicht selbst mit def erfunden. Alle Befehle stehen "
                           "im Handbuch. Eigene Befehle sind in einer anderen Datei? Dann brauchst du import.",
                           "The game does not know it, and you have not invented it with def either. The handbook lists all "
                           "commands. Is it in another file of yours? Then you need import."), book=missions.DEFINING)
                elif used:
                    empty, around = EMPTY_VALUES[used], node
                    while around and not isinstance(around, (ast.For, ast.While)):
                        around = parents.get(around)
                    add(node, tr(f"„{node.id}“ gibt es noch nicht", f"“{node.id}” does not exist yet"),
                        tr(f"Hier soll {node.id} schon etwas sein, womit man arbeiten kann. Leg es vorher an, {'über der Schleife' if around else 'weiter oben'}:",
                           f"Here {node.id} should already be something to work with. Create it first, {'above the loop' if around else 'further up'}:"), f"{node.id} = {empty}", missions.LISTS)
                else:
                    add(node, tr(f"Python kennt „{node.id}“ nicht", f"Python does not know “{node.id}”"),
                        tr(f"Soll das ein Text sein? Dann gehört er in Anführungszeichen: \"{node.id}\". Soll es eine Variable "
                           f"sein? Dann leg vorher etwas hinein, zum Beispiel {node.id} = 0.",
                           f"Is this meant to be text? Then it needs quotation marks: \"{node.id}\". Is it a variable? Then put "
                           f"something into it first, for example {node.id} = 0."), book=missions.VALUES)
            elif node.id in (FUNCTIONS | own) - (defined or set()) | own and not (
                    isinstance(parent, ast.Call) or isinstance(parent, (ast.keyword, ast.Assign, ast.Return, ast.Tuple,
                                                                       ast.List, ast.Dict, ast.Set, ast.NamedExpr))):
                if (isinstance(parent, (ast.Attribute, ast.FunctionDef, ast.ClassDef, ast.Lambda, ast.IfExp, ast.arguments))
                        or isinstance(parent, ast.Compare) and isinstance(parent.ops[0], (ast.Is, ast.IsNot))):
                    continue
                example = NEEDED.get(node.id, "")
                add(node, tr(f"Hinter {node.id} fehlen die Klammern", f"{node.id} needs brackets"),
                    tr("Ohne Klammern nennst du den Befehl nur beim Namen. Erst die Klammern sagen: Tu es jetzt.",
                       "Without brackets you only mention the command. The brackets say: do it now."),
                    swap(node, node.id, f"{node.id}({example})"), missions.FIRST)
        elif (isinstance(node, ast.Attribute) and isinstance(node.value, ast.Name) and node.value.id in ENUMS
              and node.value.id not in (defined or ()) and not hasattr(ENUMS[node.value.id], node.attr)):
            kind = ENUMS[node.value.id]
            full, options = f"{node.value.id}.{node.attr}", [m.name for m in kind]
            guess = next((o for o in options if o.lower() == node.attr.lower()), None)
            others = [k for k in ("Item", "Thing", "Upgrade") if k != node.value.id]
            guess = guess or node.value.id == "Direction" and names.direction(node.attr) or None
            word = None if guess or node.value.id == "Direction" else (
                names.meant(node.attr, [node.value.id], rough=False) or not _similar(node.attr, options) and (
                    names.meant(node.attr, [node.value.id]) or names.meant(node.attr, others)))
            if word:
                right = ".".join(word)
                add(node, tr(f"{names.title(*word)} heißt im Code {right}", f"{names.title(*word)} is called {right} in code"),
                    tr(f"{full} gibt es nicht. Alles aus dem Spiel hat im Code einen festen englischen Namen. Alle zusammen findest du im "
                       "Wörterbuch im Handbuch.",
                       f"{full} does not exist. Everything in the game has a fixed name in code. The glossary in the handbook lists all of them."),
                    lines[node.lineno - 1].strip().replace(full, right, 1), missions.GLOSSARY)
                continue
            guess = guess or _similar(node.attr, options)
            add(node, tr(f"{full} gibt es nicht", f"{full} does not exist"),
                (tr(f"Meinst du {guess}? Die Richtungen kannst du auch kurz schreiben, ohne Direction davor.",
                    f"Do you mean {guess}? You can also write the directions in short, without Direction in front.") if guess and node.value.id == "Direction" else
                 tr(f"Meinst du {node.value.id}.{guess}? Diese Namen schreibt man ganz in Großbuchstaben.",
                    f"Do you mean {node.value.id}.{guess}? These names are all capital letters.") if guess else
                 tr("Es gibt zum Beispiel: ", "There are, for example: ") + ", ".join(str(m) for m in list(kind)[:4])),
                lines[node.lineno - 1].strip().replace(full, f"{node.value.id}.{guess}", 1) if guess else None, missions.CHEATSHEET)
        elif (isinstance(node, ast.Call) and isinstance(node.func, ast.Name)
              and node.func.id in FUNCTIONS - (defined or set())):
            command, args = node.func.id, node.args
            if command in NEEDED and not args and not node.keywords:
                example = NEEDED[command]
                add(node, tr(f"{command}() braucht noch eine Angabe", f"{command}() needs more information"),
                    tr(f"In die Klammern gehört, womit der Befehl arbeiten soll, zum Beispiel {command}({example}).",
                       f"The brackets have to say what the command should work with, for example {command}({example})."),
                    re.sub(rf"\b{command}\(\s*\)", f"{command}({example})", lines[node.lineno - 1].strip(), count=1), missions.CHEATSHEET)
            elif command == "wait" and args and isinstance(args[0], ast.Constant) and isinstance(args[0].value, str) and re.fullmatch(r"\s*\d+([.,]\d+)?\s*", args[0].value):
                number = args[0].value.strip().replace(",", ".")
                add(node, tr("Zahlen ohne Anführungszeichen", "No quotation marks for numbers"),
                    tr("Was in Anführungszeichen steht, ist für Python Text. Mit Text kann wait() nicht zählen.",
                       "Anything in quotation marks is text to Python. wait() can't count with text."),
                    re.sub(r"\bwait\(\s*(['\"]).*?\1", f"wait({number}", lines[node.lineno - 1].strip(), count=1), missions.VALUES)
            elif command in EMPTY and args:
                add(node, tr(f"Bei {command}() bleiben die Klammern leer", f"The brackets of {command}() stay empty"),
                    tr("Dieser Befehl arbeitet immer dort, wo die Drohne gerade ist. Er braucht keine Angaben.",
                       "This command always works where the drone is. It needs no information."),
                    re.sub(rf"\b{command}\([^()]*\)", f"{command}()", lines[node.lineno - 1].strip(), count=1), missions.CHEATSHEET)
            elif command in ("move", "swap") and args and isinstance(args[0], ast.Constant) and isinstance(args[0].value, str):
                guess = names.direction(args[0].value) or _similar(args[0].value, ["North", "East", "South", "West"]) or "North"
                add(node, tr("Richtungen ohne Anführungszeichen", "No quotation marks for directions"),
                    tr("North, East, South und West sind feste Namen im Spiel, kein Text.",
                       "North, East, South and West are fixed names in the game, not text."),
                    re.sub(rf"\b{command}\(\s*(['\"]).*?\1", f"{command}({guess}", lines[node.lineno - 1].strip(), count=1), missions.MOVING)
            elif command == "launch" and args and isinstance(args[0], ast.Call) and isinstance(args[0].func, ast.Name) \
                    and args[0].func.id in own:
                target = args[0].func.id
                add(node, tr("launch() will die Funktion ohne Klammern", "launch() wants the function without brackets"),
                    tr(f"Mit Klammern führt die erste Drohne {target}() selbst aus, bevor die zweite überhaupt startet. Angaben "
                       f"kommen hinter ein Komma: launch({target}, 3).",
                       f"With brackets the first drone runs {target}() itself before the second one even starts. Put extra "
                       f"information after a comma: launch({target}, 3)."), f"launch({target})", missions.FLEET)
        elif (isinstance(node, ast.Subscript) and isinstance(node.value, ast.Name) and node.value.id in FUNCTIONS - (defined or set())):
            command, inside = node.value.id, ast.get_source_segment(source, node.slice) or ""
            add(node, tr(f"Hinter {command} gehören runde Klammern", f"{command} needs round brackets"),
                tr("Eckige Klammern sind für Listen da. Ein Befehl bekommt runde.", "Square brackets are for lists. A command gets round ones."),
                lines[node.lineno - 1].strip().replace(ast.get_source_segment(source, node) or "", f"{command}({inside})", 1), missions.FIRST)
        elif (isinstance(node, ast.Expr) and isinstance(node.value, ast.Compare) and isinstance(node.value.left, ast.Name)
              and len(node.value.ops) == 1 and isinstance(node.value.ops[0], ast.Eq)):
            add(node, tr("== vergleicht nur, es merkt sich nichts", "== only compares, it does not remember anything"),
                tr("Um einen Wert in eine Variable zu legen, brauchst du ein einzelnes Gleichheitszeichen.",
                   "To put a value into a variable you need a single equals sign."),
                lines[node.lineno - 1].strip().replace("==", "=", 1), missions.VALUES)
        elif isinstance(node, ast.For) and (
                (isinstance(node.iter, ast.Constant) and isinstance(node.iter.value, (int, float)))
                or (isinstance(node.iter, ast.Call) and isinstance(node.iter.func, ast.Name)
                    and node.iter.func.id in {"len", "count", "get_size", "get_x", "get_y"} - (defined or set())
                    and defined is not None)):
            number = ast.get_source_segment(source, node.iter)
            add(node, tr("for braucht hier range()", "for needs range() here"),
                tr(f"for geht etwas der Reihe nach durch, zum Beispiel eine Liste. {number} ist nur eine einzelne Zahl. range() "
                   "macht daraus eine Zahlenreihe.",
                   f"for walks through something one by one, a list for example. {number} is just a single number. range() turns "
                   "it into a row of numbers."),
                lines[node.lineno - 1].strip().replace(number, f"range({number})", 1), missions.LOOPING)
        if isinstance(node, ast.While) and _endless(node) and not any(
                isinstance(inner, (ast.Call, ast.Raise, ast.Yield, ast.Await)) or isinstance(inner, ast.Expr) and getattr(inner.value, "id", None) in FUNCTIONS | own   # nur die Klammern fehlen
                for inner in ast.walk(node)):
            add(node, tr("In dieser Schleife passiert nichts", "Nothing happens in this loop"),
                tr("Sie läuft für immer, ohne dass die Drohne etwas tut. Rück die Befehle ein, die sie wiederholen soll.",
                   "It runs forever without the drone doing anything. Indent the commands it should repeat."),
                "while True:\n    collect()", missions.LOOPING)
        for block in ("body", "orelse", "finalbody"):
            statements = getattr(node, block, None)
            for now, after in zip(statements, statements[1:]) if isinstance(statements, list) else ():
                if _endless(now):
                    add(after, tr("Diese Zeile kommt nie an die Reihe", "This line never gets its turn"),
                        tr(f"Darüber, in Zeile {now.lineno}, beginnt eine Endlosschleife. Die hört nie auf, also erreicht die "
                           "Drohne die Zeilen danach nicht. Gehört die Zeile in die Schleife? Dann rück sie ein. Soll sie "
                           "vorher passieren? Dann schreib sie über die Schleife.",
                           f"An endless loop starts above in line {now.lineno}. It never stops, so the drone never reaches the "
                           "lines after it. Should this line be part of the loop? Then indent it. Should it happen before? "
                           "Then write it above the loop."), book=missions.LOOPING)
    return sorted(found, key=lambda f: f["line"])


# ----------------------------------------------------- Fehler beim Ausführen
def _special(kind, text):
    """Häufige Meldungen, die sich genauer erklären lassen: (Titel, Text, richtige Zeile, Kapitel)"""
    def found(pattern):
        return re.search(pattern, text)

    if kind == "UnboundLocalError":
        name = found(r"'(\w+)'")
        return (tr("Diese Variable gehört nicht der Funktion", "This variable does not belong to the function"),
                tr("Eine Funktion darf Variablen von außen nur lesen. Will sie eine verändern, muss sie das vorher ansagen. Schreib "
                   "diese Zeile ganz oben in die Funktion:",
                   "A function may only read variables from outside. If it wants to change one, it has to say so first. Write this "
                   "line at the very top of the function:"), f"global {name.group(1)}" if name else None, missions.FUNCTIONS_2)
    if kind == "TypeError":
        missing = found(r"(\w+)\(\) missing \d+ required .*?: (.+)")
        if missing:
            return (tr(f"{missing.group(1)}() braucht noch Angaben", f"{missing.group(1)}() needs more information"),
                    tr(f"Beim Aufruf fehlt in der Klammer: {missing.group(2)}. Gib für jede Angabe, die hinter def steht, einen Wert "
                       "mit.", f"The call lacks this in its brackets: {missing.group(2)}. Pass a value for everything that is listed "
                       "after def."), None, missions.DEFINING)
        extra = found(r"(\w+)\(\) takes (.+) positional arguments? but (\d+)")
        if extra:
            return (tr(f"Zu viele Angaben für {extra.group(1)}()", f"Too much information for {extra.group(1)}()"),
                    tr("In der Klammer stehen mehr Werte, als der Befehl annimmt. Vergleich den Aufruf mit der Zeile, in der def "
                       "steht.", "There are more values in the brackets than the command accepts. Compare the call with the line "
                       "that has the def."), None, missions.DEFINING)
        if found(r"can only concatenate|must be str|unsupported operand.*'str'"):
            return (tr("Text und Zahl lassen sich nicht zusammenrechnen", "Text and numbers can't be added"),
                    tr("Eins von beiden ist Text. Beim Anzeigen trennst du sie mit einem Komma. Zum Rechnen machst du mit int(...) "
                       "eine Zahl aus dem Text.",
                       "One of them is text. When printing, separate them with a comma. To calculate, turn the text into a number "
                       "with int(...)."), tr('print("Erz:", 5)', 'print("Ore:", 5)'), missions.TEXT)
        if found(r"not supported between instances"):
            return (tr("Diese beiden lassen sich nicht vergleichen", "These two can't be compared"),
                    tr("Größer und kleiner gibt es nur zwischen gleichen Arten, also Zahl mit Zahl. Lass dir beide Werte vorher mit "
                       "print() anzeigen.", "Bigger and smaller only work between the same kinds, so number with number. Show both "
                       "values with print() first."), None, missions.DECIDING)
        if found(r"object is not callable"):
            return (tr("Hier steht ein Wert, kein Befehl", "This is a value, not a command"),
                    tr("Klammern dahinter heißen: Führ das aus. Das geht nur mit Befehlen. Hast du einer Variable denselben Namen "
                       "gegeben wie einem Befehl? Dann benenn sie um. Oder fehlt vor der Klammer ein Komma oder ein Mal-Zeichen?",
                       "Brackets after it mean: carry this out. That only works with commands. Did you give a variable the same name "
                       "as a command? Then rename it. Or is there a comma or a times sign missing in front of the bracket?"),
                    None, missions.VALUES)
        if found(r"object is not iterable"):
            return (tr("Das lässt sich nicht der Reihe nach durchgehen", "You can't walk through this one by one"),
                    tr("for braucht eine Liste, einen Text oder range(). Eine einzelne Zahl geht nicht.",
                       "for needs a list, a text or range(). A single number does not work."), "for i in range(5):", missions.LOOPING)
        if found(r"object is not subscriptable|does not support item assignment"):
            return (tr("Eckige Klammern gehen hier nicht", "Square brackets don't work here"),
                    tr("Mit [ ] holst du etwas aus einer Liste, einem Text oder einem Dictionary. Das hier ist keins davon. Einen "
                       "Befehl rufst du mit runden Klammern auf. Einzelne Zeichen in einem Text lassen sich nicht ersetzen.",
                       "[ ] gets something out of a list, a text or a dictionary. This is none of them. Commands take round "
                       "brackets. Single characters of a text can't be replaced."), None, missions.LISTS)
        if found(r"unhashable type|indices must be integers"):
            return (tr("Damit kann man hier nicht nachschlagen", "You can't look things up with this"),
                    tr("Bei einer Liste steht in den eckigen Klammern eine ganze Zahl. Bei einem Dictionary darf es keine Liste sein, "
                       "nimm dafür runde Klammern: karte[(x, y)].",
                       "For a list, the square brackets hold a whole number. For a dictionary it can't be a list, use round brackets "
                       "instead: table[(x, y)]."), None, missions.LISTS)
    if kind == "ValueError":
        if found(r"values to unpack"):
            return (tr("Die Anzahl passt nicht", "The number of values does not match"),
                    tr("Links vom = stehen mehr oder weniger Namen, als rechts Werte ankommen. Lass dir mit print() zeigen, was "
                       "rechts wirklich herauskommt.",
                       "There are more or fewer names left of the = than values arrive from the right. Use print() to see what "
                       "really comes out on the right."), None, missions.FUNCTIONS_2)
        if found(r"invalid literal for int"):
            return (tr("Dieser Text ist keine Zahl", "This text is not a number"),
                    tr("int() kann nur Text umwandeln, der aus Ziffern besteht, also \"42\", aber nicht \"42 Erz\".",
                       "int() can only convert text made of digits, so \"42\", but not \"42 ore\"."), None, missions.TEXT)
        if found(r"not in list|substring not found|not in tuple"):
            return (tr("Das kommt darin nicht vor", "That does not occur in there"),
                    tr("index() und remove() brechen ab, wenn es den Wert nicht gibt. Frag vorher mit in nach: if wert in liste:",
                       "index() and remove() stop if the value does not exist. Ask with in first: if value in list:"),
                    None, missions.TEXT)
        if found(r"empty"):
            return (tr("Die Liste ist leer", "The list is empty"),
                    tr("Aus einer leeren Liste lässt sich kein größter oder kleinster Wert heraussuchen. Prüfe vorher: if liste:",
                       "You can't pick the biggest or smallest value from an empty list. Check first: if list:"),
                    None, missions.LISTS)
    if kind == "AttributeError":
        wrong = found(r"'(\w+)' object has no attribute '(\w+)'")
        owner = wrong and getattr(builtins, wrong.group(1), None)
        guess = owner and _similar(wrong.group(2), [n for n in dir(owner) if not n.startswith("_")])
        if guess:
            return (tr(f"Meinst du .{guess}?", f"Do you mean .{guess}?"),
                    tr(f"Das, was vor dem Punkt steht, kennt „{wrong.group(2)}“ nicht. Es gibt aber „{guess}“.",
                       f"What stands before the dot does not know “{wrong.group(2)}”. But there is “{guess}”."), None, missions.LISTS_2)
    if kind == "ImportError" and "cannot import name" in text:
        return (tr("Das gibt es in der Datei nicht", "That is not in the file"),
                tr("Die Datei wurde gefunden, aber darin steht nichts mit diesem Namen. Prüfe die Schreibweise. Holen sich zwei "
                   "Dateien gegenseitig mit import? Das geht nicht, dann leg die Funktion in eine dritte.",
                   "The file was found, but nothing in it has this name. Check the spelling. Do two files import each other? That "
                   "does not work, so put the function into a third one."), None, missions.MODULES)
    return None


def explain_error(s):
    """Erklärt die letzte Fehlermeldung, solange der Spieler die Datei nicht geändert hat."""
    e, text = s.error, s.error["msg"]
    file, line, kind = e["file"], e["line"], e["type"]
    if file and (s.ran or {}).get(file) != s.scripts.get(file):
        return None
    source = s.scripts.get(file, "").split("\n")
    wrong = source[line - 1].strip() if line and line <= len(source) else None

    def result(title, explanation, right=None, book=missions.MISTAKES):
        return finding(title, explanation, file=file, line=line, wrong=wrong, right=right, book=book)

    if kind == "GameError":
        for name, (_, title, *_rest) in B.UPGRADES.items():
            if "'" + pick(title) + "'" in text:
                return result(tr("Das kannst du noch nicht", "You can't do that yet"),
                              text + tr(" Bis dahin setz ein # vor die Zeile, dann überspringt Python sie.",
                                        " Until then put a # in front of the line, so that Python skips it."))
        return result(tr("Das geht im Spiel gerade nicht", "The game can't do that right now"), text)
    if "NoneType" in text and wrong and "get_recipe(" in wrong:
        return result(tr("Dir fehlt ein Rohstoff", "You are missing a raw material"),
                      tr("Dein Programm wollte etwas herstellen, das man nur sammeln kann, etwa Erz oder Perlen. Dafür gibt es keinen Bauplan, deshalb kommt None. "
                          "Schau oben nach, wovon zu wenig da ist, sammle mehr davon und starte dann noch einmal.",
                          "Your program tried to make something that can only be gathered, such as ore or pearls. There is no recipe for that, so you get None. "
                          "Look at the top to see what you have too little of, gather more of it and then start again."), book=missions.WORKSHOP)
    if "NoneType" in text and wrong and "receive(" in wrong and 0 in s.world.drones:
        # Genauer sagen, woran es liegt: keine Boje unter der Drohne, oder sie hat noch kein Signal
        drone = s.world.drones[0]
        cell = s.world.cells[drone.y][drone.x]
        if cell.kind != "beacon":
            return result(tr("Unter der Drohne steht keine Funkboje", "There is no radio buoy below the drone"),
                          tr(f"receive() hat mit None geantwortet, weil auf dem Feld der Drohne ({drone.x}, {drone.y}) keine Boje steht. "
                             "Fahr die Drohne zu deiner Boje oder bau hier eine mit build(Thing.BEACON). Steht dort schon etwas anderes, "
                             "mach das Feld vorher mit collect() oder remove() frei. Danach braucht die Boje 6 Sekunden für ihr erstes Signal.",
                             f"receive() answered None because there is no buoy on the drone's tile ({drone.x}, {drone.y}). "
                             "Move the drone to your buoy or build one here with build(Thing.BEACON). If something else is already there, "
                             "clear the tile first with collect() or remove(). After that the buoy needs 6 seconds for its first signal."),
                          right="build(Thing.BEACON)\nwait(6)", book=missions.LISTS)
        return result(tr("Die Boje hat noch kein Signal", "The buoy has no signal yet"),
                      tr("receive() hat mit None geantwortet: Die Boje unter der Drohne ist noch nicht so weit. Warte ein paar Sekunden "
                         "und starte dann noch einmal. In einem Programm hilft wait(6) vor dem Abholen.",
                         "receive() answered None: the buoy below the drone is not ready yet. Wait a few seconds and then start again. "
                         "In a program, wait(6) before fetching helps."), book=missions.LISTS)
    if "NoneType" in text:
        return result(tr("Hier ist gerade nichts: None", "There is nothing here right now: None"),
                      tr("Ein Befehl hat mit None geantwortet, das heißt „nichts da“. Damit kann Python nicht weiterarbeiten. "
                         "measure() tut das auf einem Feld ohne Gerät, receive() solange noch kein Signal da ist. Frag vorher "
                         "nach: if wert is not None:",
                         "A command answered None, which means “nothing there”. Python can't carry on with that. measure() "
                         "does this on a tile without a device, receive() as long as there is no signal. Check first: "
                         "if value is not None:"), book=missions.LISTS)
    special = _special(kind, text)
    if special:
        title, explanation, right, book = special
        return result(title, f"{explanation} {tr('Python sagt dazu', 'Python says')}: {text}", right, book)
    general = {
        "NameError": (("Diesen Namen kennt Python nicht", "Python does not know this name"),
                      ("Prüfe die Schreibweise. Eine Variable muss oben im Programm schon einen Wert bekommen haben, bevor du "
                       "sie benutzt, und eine Funktion muss über der Stelle stehen, an der du sie aufrufst.",
                       "Check the spelling. A variable needs a value further up before you use it, and a function has to be "
                       "defined above the place where you call it."), missions.VALUES),
        "UnboundLocalError": (("Die Variable ist hier noch leer", "The variable is still empty here"),
                              ("In einer Funktion gelten eigene Variablen. Gib ihr innerhalb der Funktion zuerst einen Wert, "
                               "oder übergib ihn in den Klammern.",
                               "A function has its own variables. Give it a value inside the function first, or pass it in the "
                               "brackets."), missions.FUNCTIONS_2),
        "TypeError": (("Damit kann der Befehl nichts anfangen", "The command can't work with this"),
                      ("Er hat etwas bekommen, das nicht passt, zum Beispiel Text statt einer Zahl, oder zu viele oder zu "
                       "wenige Angaben.",
                       "It was given something that does not fit, for example text instead of a number, or too much or too "
                       "little information."), missions.VALUES),
        "ValueError": (("Der Wert passt nicht", "The value does not fit"),
                       ("Die Art stimmt, aber der Wert selbst ist hier nicht erlaubt.",
                        "The kind is right, but the value itself is not allowed here."), missions.VALUES),
        "IndexError": (("So lang ist die Liste nicht", "The list is not that long"),
                       ("Gezählt wird ab 0. Eine Liste mit 3 Werten hat die Nummern 0, 1 und 2. Mit len(liste) erfährst du, "
                        "wie lang sie ist.",
                        "Counting starts at 0. A list with 3 values has the numbers 0, 1 and 2. len(list) tells you how long "
                        "it is."), missions.LISTS),
        "KeyError": (("Das steht nicht im Dictionary", "That is not in the dictionary"),
                     ("Diesen Schlüssel hast du nie eingetragen. Prüfe vorher mit „if schluessel in karte:“ oder hol den Wert "
                      "mit karte.get(schluessel), dann bekommst du None statt eines Fehlers.",
                      "You never added this key. Check first with “if key in table:”, or use table.get(key) to get None "
                      "instead of an error."), missions.LISTS),
        "AttributeError": (("Das gibt es hier nicht", "That does not exist here"),
                           ("Hinter dem Punkt steht etwas, das dieser Wert nicht kennt. Meist ist es ein Tippfehler.",
                            "What comes after the dot is unknown to this value. Usually it is a typo."), missions.LISTS),
        "ZeroDivisionError": (("Durch 0 kann man nicht teilen", "You can't divide by 0"),
                              ("Die Zahl, durch die du teilst, war 0. Prüfe vorher mit if, ob sie größer als 0 ist.",
                               "The number you divide by was 0. Check with if first whether it is bigger than 0."), missions.DECIDING),
        "RecursionError": (("Die Funktion ruft sich endlos selbst auf", "The function calls itself endlessly"),
                           ("Sie braucht ein Ende: einen Fall, in dem sie sich nicht noch einmal aufruft, zum Beispiel mit if "
                            "und return. Wolltest du nur etwas wiederholen? Dann nimm eine Schleife.",
                            "It needs an end: a case in which it does not call itself again, for example with if and return. "
                            "Did you just want to repeat something? Then use a loop."), missions.FUNCTIONS_2),
        "FileNotFoundError": (("Diese Datei gibt es noch nicht", "This file does not exist yet"),
                              ("Zum Lesen muss sie schon da sein. Schreib sie zuerst mit \"w\", prüfe den Namen, oder fang den Fehler "
                               "mit try und except FileNotFoundError: ab.",
                               "To be read it has to exist already. Write it first with \"w\", check the name, or catch the error with try "
                               "and except FileNotFoundError:."), missions.OUTSIDE),
        "ModuleNotFoundError": (("Diese Datei gibt es nicht", "This file does not exist"),
                                ("import sucht ein Skript mit genau diesem Namen. Prüfe die Schreibweise in den Reitern über "
                                 "dem Code. Die Endung .py lässt du weg.",
                                 "import looks for a script with exactly this name. Check the spelling in the tabs above the "
                                 "code. Leave out the ending .py."), missions.MODULES)}
    if kind in general:
        title, explanation, book = general[kind]
        return result(tr(*title), f"{tr(*explanation)} {tr('Python sagt dazu', 'Python says')}: {text}", book=book)
    return result(tr("Das Programm ist abgebrochen", "The program stopped"), f"{kind}: {text}"
                  + (f" {e['hint']}" if e.get("hint") else ""), book=missions.TROUBLE)


def _known(error, scripts):
    """Der sichere Denkfehler in genau der Zeile, in der das Programm abgebrochen ist, sonst None."""
    source = scripts.get(error["file"]) if error["line"] else None
    if source is None or syntax_error("", source):
        return None
    found = next((f for f in mistakes(error["file"], source) if f["line"] == error["line"]), None)
    return found and _finished(found, source)


def reason(error, scripts, world):
    """In einem Satz, warum das Programm abbricht."""
    text = error["msg"]
    found = _known(error, scripts)
    if not found and not re.match(r"\w+\(\) (erwartet|expects)", text) and error["type"] != "GameError":
        found = explain_error(Situation(world, None, scripts, error["file"] or "main.py", ran=scripts, error=error))
    text = found["title"] if found else text
    return text if text[-1:] in ".?!" else text + "."


def hint(error, scripts):
    """Der Tipp unter einer Fehlermeldung in der Ausgabe: derselbe wie in der Hilfe, wenn die Ursache sicher ist."""
    found = _known(error, scripts)
    if not found:
        return error["hint"]
    title, right = found["title"], found["right"]
    title = title if title[-1:] in ".?!" else title + "."
    return title + (tr(f" So stimmt die Zeile: {right}", f" This is the correct line: {right}") if right and "\n" not in right else "")


# ------------------------------------------------------ Was der Mission fehlt
def _first_line(scripts, current, name):
    """Wo name zum ersten Mal benutzt wird: (Datei, Zeile, steht in einer Funktion ...)"""
    for file in sorted(scripts, key=lambda f: f != current):
        try:
            tree = ast.parse(scripts[file])
        except (SyntaxError, ValueError, RecursionError, MemoryError):
            continue
        owners = {}
        for function in ast.walk(tree):
            if isinstance(function, ast.FunctionDef):
                owners.update((inner, function.name) for inner in ast.walk(function))
        places = [n for n in ast.walk(tree) if getattr(n, "id", getattr(n, "attr", None)) == name]
        if places:
            node = min(places, key=lambda n: n.lineno)
            return file, node.lineno, owners.get(node)
    return None


def written_out(mission, sources):
    """Schreibt der Spieler einen Befehl mehrmals hin, statt ihn in eine Schleife zu setzen? (Befehl, wie oft) oder None.
    Nur wenn sonst alles da ist, was die Mission verlangt."""
    code = mission.called(missions.analyse(sources))
    loose = [n for n in mission.looped if n not in code.looped]
    if code.broken or not loose or set(mission.names) - code.names - {"range"} or set(mission.insist or ()) - code.forms - {"for", "endless"}:
        return None
    return next(((n, times) for n in loose for times in [missions.spelled_out(sources, n)] if times > 1), None)


def endless(mission):
    return "endless" in mission.forms or "while True:" in mission.solution


def only_lacks(mission, code):
    """Der Satz für die Missionskarte, wenn sonst alles da ist, nur ein Pflicht-Baustein noch nicht. Sonst None."""
    lacking = mission.lacking(code)
    if code.broken or not lacking or len(mission.missing(code)) > len(lacking):
        return None
    what = tr(*missions.FORMS[lacking[0]])
    return tr(f"In dieser Mission geht es um etwas Bestimmtes, und das fehlt noch: {what}.",
              f"This mission is about one particular thing, and that is still missing: {what}.")


def praise(mission, name, times):
    """Der Satz für die Missionskarte dazu."""
    name = missions.show(name)
    if endless(mission):
        return tr(f"An sich richtig, aber nach {times}-mal {name} ist Schluss. Nimm eine Schleife, dann geht es ohne Ende weiter, und du schreibst alles nur einmal.",
                  f"Right as far as it goes, but it stops after {times}× {name}. Use a loop, then it goes on forever and you write everything only once.")
    return tr(f"An sich richtig! Es geht nur kürzer: Statt {times}-mal {name} hinzuschreiben, nimm eine Schleife. Hier sollst du genau das üben.",
              f"Right as far as it goes! There is just a shorter way: instead of writing {name} {times}×, use a loop. That is what this mission is about.")


def explain_missing(s):
    """Das Erste, was im Code noch fehlt. Nur Muster mit Lücken (form): Die Lösung kommt erst nach den Tipps."""
    m, code = s.mission, s.mission.called(s.code)
    if m.command:
        nothing = explain_command(s)
        if nothing:
            return nothing
    texts = tr(docs, docs_en).API

    show = missions.show

    def explained(name):
        """Der erste Satz dazu aus dem Fenster „Erklärung“."""
        page = missions.page(name)
        return pick(page[2]) if page else ""

    def place(name):
        return _first_line(s.scripts, s.current, name)

    def not_called(where):
        file, line, owner = where
        return finding(tr(f"{owner}() wird nie benutzt", f"{owner}() is never used"),
                       tr(f"Mit def hast du {owner}() nur erklärt. Ausgeführt wird es erst, wenn darunter, ohne Einrückung, "
                          f"{owner}() steht.",
                          f"With def you have only explained {owner}(). It only runs once {owner}() stands below it, without "
                          "indentation."), file=file, line=line, right=f"{owner}()", book=missions.DEFINING)

    for name in (*m.names, *(n for n in m.looped if n not in m.names)):
        if name in code.names:
            continue
        where = place(name)
        if where and where[2]:
            return not_called(where)
        if name in missions.NEEDS_VALUE and where:
            return finding(tr(f"{name}() braucht noch eine Angabe", f"{name}() needs more information"),
                           tr("In die Klammern gehört, womit der Befehl arbeiten soll.",
                              "The brackets have to say what the command should work with."), file=where[0], line=where[1],
                           right=f"{name}({NEEDED[name]})", book=m.book)
        usage, meaning = texts.get(name, (show(name), {
            "print": tr("Zeigt etwas im Ausgabefeld an.", "Shows something in the output box."),
            "range": tr("Sagt der for-Schleife, wie oft sie laufen soll.", "Tells the for loop how often to run."),
            "DRILL": tr("Der Bohrer. Du baust ihn mit build(Thing.DRILL).", "The drill. Build it with build(Thing.DRILL)."),
            "CRYSTAL": tr("Der Kristall. Du baust ihn mit build(Thing.CRYSTAL).", "The crystal. Build it with build(Thing.CRYSTAL)."),
            "NODULE": tr("So heißen die Manganknollen im Code. Man braucht sie zum Beispiel für count().",
                         "This is what manganese nodules are called in code. You need it for count(), for example."),
            "BEACON": tr("Die Funkboje. Du baust sie mit build(Thing.BEACON).", "The radio buoy. Build it with build(Thing.BEACON)."),
            "MUSSEL": tr("Die Muschel. Du baust sie mit build(Thing.MUSSEL).", "The mussel. Build it with build(Thing.MUSSEL).")
        }.get(name) or explained(name)))
        form = missions.pattern("count" if name == "NODULE" else "build" if name.isupper() else name) or usage
        return finding(tr(f"In deinem Code fehlt noch {show(name)}", f"Your code still lacks {show(name)}"),
                       meaning, "todo",
                       form=form, book=m.book)
    for name in m.looped:
        if name in code.looped:
            continue
        where = place(name)
        loops = any(re.search(r"^\s*(while|for)\b", text, re.M) for text in s.scripts.values())
        often = written_out(m, s.scripts)
        if often:
            return finding(tr("Das geht auch kürzer", "There is a shorter way"),
                           praise(m, *often) + ("" if endless(m) else tr(
                               " Alles, was sich wiederholt, steht dann nur einmal da, eingerückt unter der Schleife. Und willst du es 50-mal, änderst du nur eine Zahl.",
                               " Everything that repeats is then written only once, indented below the loop. And if you want it 50 times, you just change one number.")),
                           "todo", file=where and where[0], line=where and where[1],
                           form=missions.pattern("endless" if endless(m) else "range"), book=missions.LOOPING)
        if not loops:
            return finding(tr("Es fehlt noch eine Schleife", "There is no loop yet"),
                           tr(f"{show(name)} steht schon da, aber noch nicht in einer Schleife. Schreib eine darüber und rück den "
                              "Befehl darunter ein.",
                              f"{show(name)} is already there, but not inside a loop yet. Write one above it and indent the command "
                              "below."), "todo", file=where and where[0], line=where and where[1],
                           form=missions.pattern("endless"), book=missions.LOOPING)
        return finding(tr(f"{show(name)} steht nicht in der Schleife", f"{show(name)} is not inside the loop"),
                       tr("Wiederholt wird nur, was eingerückt unter der Schleife steht. Setz den Cursor an den Anfang dieser "
                          "Zeile und drück die Tabulatortaste.",
                          "Only what is indented below the loop gets repeated. Put the cursor at the start of this line and press "
                          "the Tab key."), file=where and where[0], line=where and where[1],
                       right=f"    {show(name)}" if name.islower() else None, book=missions.LOOPING)
    needed = m.lacking(code)
    if "twice" in needed:
        return finding(tr("Es fehlt noch ein zweites collect()", "A second collect() is missing"),
                       tr("Nach dem Warten ist wieder eine Knolle da. Schreib collect() in eine neue Zeile darunter.",
                          "After waiting there is a nodule again. Write collect() on a new line below."), "todo",
                       book=missions.FIRST)
    if "endless" in needed:
        return finding(tr("Deine Schleife hört nach ein paar Runden auf", "Your loop stops after a few rounds"),
                       tr("for zählt mit und ist irgendwann fertig. Diesmal soll die Drohne nie aufhören. Dafür gibt es "
                          "while True: an Stelle der for-Zeile.",
                          "for counts and is done at some point. This time the drone should never stop. For that, use "
                          "while True: instead of the for line."), "todo", form=missions.pattern("endless"), book=missions.LOOPING)
    if "if" in needed:
        return finding(tr("Es fehlt noch eine Entscheidung", "There is no decision yet"),
                       tr("Mit if läuft etwas nur dann, wenn eine Bedingung stimmt.",
                          "With if something only runs when a condition is true."), "todo", form=missions.pattern("if"), book=missions.DECIDING)
    if "variable" in needed:
        return finding(tr("Es fehlt noch eine Variable", "There is no variable yet"),
                       tr("Leg einen Wert unter einem Namen ab und benutz den Namen danach noch einmal.",
                          "Store a value under a name and then use the name again."), "todo", form=missions.pattern("variable"), book=missions.VALUES)
    left = needed + (["tours"] if m.tours and not code.tours else [])
    if left and left[0] in OWN_COMMANDS:   # vielleicht ist er nur erklärt, aber nie benutzt
        for file, text in s.scripts.items():
            for function in ast.walk(missions.parse(text) or ast.Module([], [])):
                if isinstance(function, ast.FunctionDef) and function.name not in code.names:
                    return not_called((file, function.lineno, function.name))
    if left:
        what = (tr("ein eigener Befehl, der in einer Schleife fährt", "a command of your own that travels in a loop") if left[0] == "tours"
                else tr(*missions.FORMS[left[0]]))
        return finding(tr(f"Es fehlt noch: {what}", f"Still missing: {what}"), explained(left[0]), "todo",
                       form=missions.pattern(left[0]), book=m.book)
    return None


# ------------------------------------------------------------ Was gerade läuft
def explain_habits(s):
    """Das Programm läuft fehlerfrei, aber im Spiel geht immer wieder dasselbe schief."""
    world = s.world
    since = world.time - min(60.0, s.seconds)
    seen = Counter(what for at, what in world.habits if at >= since)
    # Arbeitet das Programm zwischendurch woanders, brennen die alten Bohrer durch. Das ist kein Fehler, wenn es sonst
    # rechtzeitig kommt. Deshalb zählen die geleerten seit dem Start, nicht nur die der letzten Minute
    drilled = sum(what == ("drilled",) for at, what in world.habits if at >= world.time - s.seconds)
    for (what, *rest), times in seen.most_common():
        name = rest[0] if rest else None
        # None heißt „kann ich noch nicht“. Das ist in Ordnung, solange andere Rätsel klappen
        skipped = what == "skipped" and not any(key[0] == "right" for key in seen)
        if (what == "wrong" or skipped) and times >= 2 and times > seen["right", name]:
            return finding(tr(f"Deine Antwort auf „{name}“ stimmt nicht", f"Your answer to “{name}” is wrong"),
                           tr(f"Die Boje hat sie zuletzt {times}-mal abgelehnt. Lass dir Rätsel und Antwort mit print() anzeigen und "
                              "rechne einmal von Hand nach. Im Handbuch wird jedes Rätsel Schritt für Schritt erklärt.",
                              f"The buoy has rejected it {times} times lately. Use print() to show the puzzle and your answer and work "
                              "it out by hand once. The handbook explains every puzzle step by step."), book=missions.SIGNALS)
        if what == "early" and orders.later(world, name):
            return finding(tr("Dieses Upgrade ist noch nicht dran", "This upgrade is not available yet"),
                           orders.later(world, name) + tr(" Bis dahin antwortet unlock() mit False. Was jetzt zu kaufen ist, steht auf der Missionskarte.",
                                                          " Until then unlock() answers False. The mission card tells you what to buy now."), "todo", book=missions.SHOPPING)
        # Ohne neue Bohrer sind es nur Reste von früher, die gerade weggeräumt werden
        if what == "burnt" and times >= 2 and times > drilled and seen["built", "drill"] >= 2:
            return finding(tr("Deine Bohrer brennen durch", "Your drills are burning out"),
                           tr("Bei 100 Grad ist alles Erz weg. Deine Drohne kommt zu spät zurück. Warte nur bis etwa 70 Grad, kauf mehr Tempo, stell "
                              "weniger Bohrer auf und nie zwei direkt nebeneinander.",
                              "At 100 degrees all the ore is lost. Your drone comes back too late. Only wait until about 70 degrees, buy more speed, "
                              "set up fewer drills and never two right next to each other."), right="while measure() < 70:\n    wait(0.5)\ncollect()",
                           book=missions.DRILLS)
        # Ist das Programm schon fertig, reicht ein einziger Fehlschlag. Eine Boje baut man auch in einer Schleife nur einmal
        if what in ("poor", "full") and times >= (1 if name == "beacon" or not s.running else 4) and not seen["built", name]:
            thing = f"Thing.{name.upper()}"
            if what == "full":
                return finding(tr(f"build({thing}) klappt nicht: Das Feld ist besetzt", f"build({thing}) fails: the tile is taken"),
                               tr("Dort steht schon ein Gerät. collect() erntet es, wenn es fertig ist, und remove() baut es ab.",
                                  "There is already a device there. collect() harvests it when it is ready, and remove() takes it "
                                  "away."), right=f"collect()\nbuild({thing})", book=missions.TROUBLE)
            short = [k for k, need in B.BUILD_COST[name].items() if world.items[k] < need]
            if short:
                item = pick(B.ITEMS[short[0]][1])
                return finding(tr(f"Zum Bauen fehlt dir: {item}", f"You lack this for building: {item}"),
                               tr(f"build({thing}) kostet {B.BUILD_COST[name][short[0]]} {item}, du hast {world.items[short[0]]}. "
                                  f"Sammle erst einen Vorrat, zum Beispiel mit {SOURCES[short[0]][0]}.",
                                  f"build({thing}) costs {B.BUILD_COST[name][short[0]]} {item.lower()}, you have "
                                  f"{world.items[short[0]]}. Stock up first, for example with {SOURCES[short[0]][0]}."),
                               book=SOURCES[short[0]][1])
        if what == "single" and times >= 4 and not seen["group",]:
            return finding(tr("Du erntest die Kristalle einzeln", "You are harvesting crystals one by one"),
                           tr("Erst große Gruppen lohnen sich: 5 zusammen bringen 25, einer allein nur 1. Stell Nachbarn auf dieselbe "
                              "Frequenz und ernte erst, wenn alle reif sind.",
                              "Only large groups pay off: 5 together yield 25, a single one just 1. Set neighbours to the same "
                              "frequency and only harvest when all of them are ripe."), "todo",
                           right="while measure() != 1:\n    tune()", book=missions.CRYSTALS)
        if what == "wall" and times >= 12 and not seen["moved",]:
            return finding(tr("Die Drohne fährt gegen den Rand", "The drone keeps running into the edge"),
                           tr("Dort ist Fels, move() antwortet mit False und es geht nicht weiter. Lass sie dann umdrehen.",
                              "There is rock, move() answers False and there is no way on. Make it turn around then."),
                           right="if not move(North):\n    while move(South):\n        pass", book=missions.NESTED)
    return None


def _grow(kind, seconds):
    """Warum hier noch nichts zu holen war. Ohne laufendes Programm wächst nichts, also hilft es nicht, gleich noch einmal zu starten."""
    pause = max(5, math.ceil(seconds) + 1)
    if kind == "drill":
        reason = tr("Der Bohrer hat noch kein Erz gefördert.", "The drill has not produced any ore yet.")
    else:
        reason = tr("Unter der Drohne war noch nichts reif.", "Nothing was ripe below the drone yet.")
    return reason + " " + tr(
        "Es wächst nur etwas, solange ein Programm läuft. Gleich noch einmal starten hilft also nicht. "
        f"Lass dein Programm zuerst warten: Schreib wait({pause}) in die Zeile davor.",
        "Things only grow while a program is running, so starting again right away will not help. "
        f"Let your program wait first: write wait({pause}) in the line before.")


def why_nothing(world, session):
    """Das Programm ist fertig, aber es ist nichts passiert, oder ein Gerät wurde nicht gebaut. Warum? None, wenn alles geklappt hat."""
    bare = next((question for question in session.asked if question[2] is None), None)
    if bare and not session.visible:   # geht vor: „Es war noch nichts reif“ passt nicht zu einer Frage, die nie gestellt wurde
        command = bare[3].split(': ')[1]
        return tr(f"Es ist nichts passiert. Schau in Zeile {bare[1]}, dort fehlen die Klammern: {command}. Ohne Klammern führt dein Programm den Befehl nicht aus, die Frage bekommt also keine echte Antwort.",
                  f"Nothing happened. Look at line {bare[1]}, the brackets are missing there: {command}. Without brackets your program does not carry out the command, so the question gets no real answer.")
    failed = session.unbuilt or (None if session.visible else session.futile)
    if failed:
        op, args, kind, seconds = failed
        if op == "build":
            thing = f"build(Thing.{args[0].upper()})"
            if kind != "nodule":
                there = pick(B.THINGS[kind])
                away = tr(" oder bau es mit remove() ab", " or take it away with remove()") if world.levels[B.LOCKS["remove"]] else ""
                same = kind == args[0]
                return tr(f"{thing} hat nichts gebaut: Auf diesem Feld steht schon etwas ({there}{', noch von vorhin' if same else ''}). "
                          f"Mach das Feld zuerst mit collect() leer{away}.",
                          f"{thing} built nothing: there is already something on this tile ({there.lower()}{', still from before' if same else ''}). "
                          f"Empty the tile first with collect(){away}.")
            cost = tr(" und ", " and ").join(B.amount(k, n) for k, n in B.BUILD_COST[args[0]].items())
            return tr(f"{thing} hat nichts gebaut: Dafür brauchst du {cost}. So viel hattest du noch nicht. Sammle erst einen Vorrat.",
                      f"{thing} built nothing: it costs {cost.lower()}, and you did not have that much yet. Stock up first.")
        start = tr("Es ist nichts passiert. ", "Nothing happened. ")
        if op == "collect":
            if kind == "beacon":
                return start + tr("Hier steht eine Funkboje, die kann man nicht einsammeln.", "There is a radio buoy here, and you can't collect that.")
            return start + _grow(kind, seconds)
        if op == "move":
            return start + tr("Dort ist der Rand des Gebiets, deshalb ist die Drohne stehen geblieben.", "That is the edge of the area, so the drone stayed where it was.")
        return start + tr(f"{op}() hat mit False geantwortet, das heißt: Hier und jetzt ging es nicht. Im Handbuch steht, was {op}() braucht.",
                          f"{op}() answered False, which means: it did not work here and now. The handbook says what {op}() needs.")
    if session.visible:
        return None
    no = next((question for question in session.asked if not question[2]), None)
    if no:
        file, line, _, reason, _ = no
        text = tr(f"Es ist nichts passiert, und das ist kein Fehler: Die Frage in Zeile {line} wurde mit Nein beantwortet",
                  f"Nothing happened, and that is not a mistake: the question in line {line} was answered with no") + (f" ({reason})." if reason else ".")
        drone = world.drones[0]
        cell = world.cells[drone.y][drone.x]
        if re.search(rf"can_collect\(\) (war|was) {tr('Nein', 'No')}", reason) or not reason and world.time_left(cell) > 0:
            text += " " + _grow(cell.kind, world.time_left(cell))
        return text
    return tr("Dein Programm ist fertig, hat aber nichts getan, was man sehen kann. Einen Wert zeigst du mit print() an, und ein eigener Befehl "
              "läuft erst, wenn du ihn auch benutzt.",
              "Your program has finished but did nothing you could see. Use print() to show a value, and a command of your own only runs when you use it.")


def explain_rate(s):
    """Köpfchen-Aufgabe: Wie nah ist das laufende Programm am Ziel pro Minute?"""
    goals = s.mission.goals(s.world)
    item, have, need = min(goals, key=lambda goal: goal[1] / goal[2])
    name = pick(B.ITEMS[item][1])
    if s.mission.record:
        return finding(tr(f"{name}: {have} von {need} auf einmal", f"{name}: {have} of {need} at once"),
                       tr("Hier zählt nur die größte einzelne Ernte der letzten Minute. Kleine Ernten werden nicht zusammengezählt. "
                          "Sorge also dafür, dass ein einziges collect() möglichst viele Felder auf einmal leert.",
                          "Only the biggest single harvest of the last minute counts here. Small harvests are not added up. So make sure "
                          "that a single collect() empties as many tiles as possible at once."), "todo", book=s.mission.book)
    if s.seconds < 60:
        return finding(tr("Dein Programm läuft. Gib ihm eine Minute", "Your program is running. Give it a minute"),
                       tr("Gezählt wird, was in der letzten Minute dazugekommen ist. Die Zahl steigt also erst nach und nach. Schau so "
                          "lange der Drohne zu: Wo steht sie herum, wo kommt sie umsonst vorbei?",
                          "It counts what came in during the last minute, so the number only rises bit by bit. Watch the drone in the "
                          "meantime: where does it stand around, where does it go for nothing?"), "good")
    if not have:
        return finding(tr(f"Dein Programm bringt gerade nichts davon: {name}", f"Your program is not getting any of this: {name}"),
                       tr("Drück F10 und schau Zeile für Zeile zu: Kommt die Drohne an der Stelle vorbei, die das einbringen soll?",
                          "Press F10 and watch line by line: does the drone reach the line that is supposed to get it?"), "todo", book=s.mission.book)
    return finding(tr(f"{name}: {have} von {need} pro Minute", f"{name}: {have} of {need} per minute"),
                   tr("Es klappt, ist aber noch nicht schnell genug. Überleg, welcher Schritt am meisten Zeit kostet und nichts bringt. "
                      "Die Tipps unten helfen dir Stück für Stück weiter.",
                      "It works but is not fast enough yet. Think about which step takes the most time and gets you nothing. The hints "
                      "below help you along, one piece at a time."), "todo", book=s.mission.book)


def explain_wrong_file(exercise):
    """Der Spieler hat eine Datei offen, die nicht zur Aufgabe gehört. exercise: Die Aufgabe hat eine Übungsdatei."""
    if exercise:
        return finding(tr("Diese Aufgabe löst du in der Übungsdatei", "You solve this task in the exercise file"),
                       tr("Klick auf „Übung öffnen“, hier oder bei der Aufgabe. Was dort steht, stört dein anderes Programm nicht.",
                          "Click “Open exercise”, here or next to the task. What you write there does not disturb your other program."), "todo", go=True)
    return finding(tr("Du bist noch in der alten Übung", "You are still in the old exercise"),
                   tr("Für diese Mission arbeitest du wieder auf der Farm, in deinem eigenen Programm.",
                      "For this mission you are back on the farm, in your own program."), "todo", go=True)


def _has_command(s):
    """Steht der Befehl schon da, den der Prüfstand ausprobieren will?"""
    return any(re.search(rf"^(def|class|from \w+ import .*|import)?\s*{s.mission.command}\b", text, re.M) for text in s.scripts.values())


def explain_exercise(s):
    """Die Mission hat eine Übungsdatei, offen ist aber das Programm der Farm. Wer die Aufgabe dort löst, hat auch recht, sonst geht es erst einmal hinüber."""
    m = s.mission
    if s.practising or not m or m.bench is None or not m.missing(s.code) and (not m.command or _has_command(s)):
        return None
    return finding(tr("Öffne zuerst die Übung", "Open the exercise first"),
                   tr("Diese Aufgabe hat eine eigene Datei. Klick auf „Übung öffnen“, hier oder bei der Aufgabe. Dein anderer Code bleibt, wie er ist, und läuft weiter.",
                      "This task has a file of its own. Click “Open exercise”, here or next to the task. Your other code stays as it is and keeps running."), "todo", go=True)


def explain_command(s):
    """Was zu tun ist, wenn es den Befehl noch nicht gibt, den der Prüfstand ausprobieren will."""
    m = s.mission
    if _has_command(s):
        return None
    kind = "class" if m.command[0].isupper() else "parameter"
    return finding(tr(f"Es gibt noch kein {m.command}", f"There is no {m.command} yet"),
                   tr(f"Der Name muss genau so heißen wie in der Aufgabe: {m.command}. Achte auf Groß und Klein. So ist er aufgebaut:",
                      f"The name has to be exactly the one in the task: {m.command}. Mind upper and lower case. This is how it is built:"),
                   "todo", form=missions.pattern(kind), book=m.book)


def explain_bench(s):
    """Der Code ist vollständig. Was sagt der Prüfstand dazu?"""
    m = s.mission
    if m.command and not s.running:
        nothing = explain_command(s)
        if nothing:
            return nothing
    same = s.ran is not None and s.ran == s.scripts
    if same and not s.running and s.tested:
        wrong = next((result for result in s.tested if not result[3]), None)
        if wrong and wrong[2] is None:
            return finding(tr(f"{m.command} steht in einer anderen Datei", f"{m.command} is in another file"),
                           tr("Geprüft wird die Datei, die du startest. Öffne die Datei mit deinem Befehl und klick dort auf „Start“.",
                              "The file you run is the one that gets tested. Open the file with your command and click “Start” there."), "todo")
        if wrong:
            counts = re.search(r"takes (?:(\d+) positional|no) arguments?", wrong[2])
            extra = (tr(" Die Zahl der Angaben passt nicht. Steht in jeder def-Zeile im Bauplan zuerst self, und danach jede Angabe?",
                        " The number of values does not match. Does every def line in the blueprint start with self, followed by each value?")
                     if counts and m.command[0].isupper() else
                     tr(" Die Zahl der Angaben passt nicht. Vergleich die Klammern in deiner def-Zeile mit diesem Aufruf.",
                        " The number of values does not match. Compare the brackets in your def line with this call.")
                     if counts or "required positional" in wrong[2] else
                     tr(" None heißt: Dein Befehl hat nichts geantwortet. Fehlt ein return, oder steht es an der falschen Stelle?",
                        " None means: your command did not answer. Is a return missing, or is it in the wrong place?")
                     if wrong[2] == "None" else
                     tr(" Geh deinen Code mit genau diesen Werten Zeile für Zeile durch. Mit print() siehst du Zwischenschritte.",
                        " Walk through your code line by line with exactly these values. print() shows you the steps in between."))
            return finding(tr("Der Prüfstand ist noch nicht zufrieden", "The test bench is not happy yet"),
                           tr(f"Bei {wrong[0]} soll {wrong[1]} herauskommen. Bei dir kommt {wrong[2]}.",
                              f"{wrong[0]} should give {wrong[1]}. Yours gives {wrong[2]}.") + extra, book=m.book)
    if s.running and not (s.ran is not None and s.current in missions.changed(s.ran, s.scripts)):
        return finding(tr("Dein Programm muss erst fertig werden", "Your program has to finish first"),
                       tr("Geprüft wird, wenn es bis zur letzten Zeile gekommen ist. Läuft es ohne Ende? Dann löse "
                          "diese Aufgabe lieber in der Übungsdatei: Klick bei der Aufgabe auf „Übung öffnen“.",
                          "The check happens once it has reached its last line. Does it run forever? Then better solve "
                          "this task in the exercise file: click “Open exercise” next to the task."), "todo")
    if s.running:
        return None
    return finding(tr("Starte dein Programm", "Run your program"),
                   tr("Alles Nötige ist da. Klick auf „Start“, dann probiert das Spiel deinen Befehl mit mehreren Werten aus. Das Ergebnis "
                      "steht unten in der Ausgabe.",
                      "Everything needed is there. Click “Start” and the game tries your command with several values. The result shows up "
                      "in the output below.") if m.bench else
                   tr("Alles Nötige ist da. Klick auf „Start“ und lass es bis zum Ende laufen.",
                      "Everything needed is there. Click “Start” and let it run to the end."), "todo", book=m.book)


def explain_progress(s):
    """Der Code stimmt. Kommt das Programm damit auch voran?"""
    world, m = s.world, s.mission
    key = m.upgrade if m else None
    cost = world.upgrade_cost(key) if key else None
    blocked = [n for n in B.UPGRADES[key][4] if not world.levels[n]] if cost else []
    if cost and not blocked and world.can_pay(cost):
        return finding(tr("Du hast alles zusammen!", "You have everything you need!"),
                       tr(f"Kauf jetzt „{pick(B.UPGRADES[key][1])}“. Klick dafür auf den Knopf hier oder oben auf „Jetzt kaufen“.",
                          f"Buy “{pick(B.UPGRADES[key][1])}” now. Click the button here or “Buy now” at the top."), "good", buy=True)
    if s.paused:
        return finding(tr("Dein Programm ist angehalten", "Your program is paused"),
                       tr("Es läuft nur Zeile für Zeile, solange du „Schritt“ drückst. Mit „Weiter“ (F5) läuft es wieder von allein.",
                          "It only runs line by line while you press “Step”. “Continue” (F5) lets it run by itself again."), "todo")
    if s.running and s.ran is not None and s.current in missions.changed(s.ran, s.scripts):
        return finding(tr("Es läuft noch dein altes Programm", "Your old program is still running"),
                       tr("Du hast den Code geändert, aber die Drohne arbeitet noch mit der Fassung von vorhin. Drück „Stopp“ und "
                          "dann „Start“, oder F5.",
                          "You have changed the code, but the drone is still working with the earlier version. Press “Stop” and "
                          "then “Start”, or F5."), "todo", book=missions.FIRST)
    if s.asking:
        return finding(tr("Dein Programm wartet auf dich", "Your program is waiting for you"),
                       tr("Es hat mit input() etwas gefragt. Tipp deine Antwort unten in das Feld und drück Enter.",
                          "It has asked something with input(). Type your answer into the field below and press Enter."), "todo")
    if s.silent > 5:
        return finding(tr("Dein Programm dreht sich im Kreis", "Your program is going round in circles"),
                       tr("Es rechnet, aber die Drohne bekommt keinen Befehl mehr. Meist ist es eine while-Schleife, deren Bedingung "
                          "immer stimmt, weil sich darin nichts ändert. Drück „Stopp“ und prüfe: Was muss in der Schleife passieren, "
                          "damit sie einmal aufhört? Oft fehlt nur ein move(), collect() oder wait().",
                          "It is calculating, but the drone no longer gets any commands. Usually it is a while loop whose condition is "
                          "always true because nothing changes inside. Press “Stop” and check: what has to happen in the loop so that "
                          "it ends at some point? Often it just lacks a move(), collect() or wait()."), book=missions.TROUBLE)
    if s.ran is not None and s.ran.get(s.current) == s.scripts.get(s.current):
        habit = explain_habits(s)
        if habit:
            return habit
    if m and m.bench is not None:
        bench = explain_bench(s)
        if bench:
            return bench
    if blocked:
        names = ", ".join(pick(B.UPGRADES[n][1]) for n in blocked)
        return finding(tr(f"Zuerst brauchst du: {names}", f"First you need: {names}"),
                       tr("Dieses Upgrade baut auf einem anderen auf. Öffne „Upgrades“ und folge der Linie nach links.",
                          "This upgrade builds on another one. Open “Upgrades” and follow the line to the left."), "todo", buy=True)
    if not s.running:
        text = s.scripts.get(s.current, "")
        finished = s.ran is not None and s.ran.get(s.current) == text
        if not any(line.strip() and not line.strip().startswith("#") for line in text.split("\n")):
            return finding(tr("Hier steht noch kein Befehl", "There is no command here yet"),
                           tr("Diese Datei ist leer oder besteht nur aus Notizen. Schreib den ersten Befehl hinein:",
                              "This file is empty or only contains notes. Write the first command into it:"), "todo",
                           right="collect()", book=missions.FIRST)
        if finished and cost and not re.search(r"^\s*(while|for)\b", text, re.M):
            return finding(tr("Dein Programm ist schon fertig", "Your program has already finished"),
                           tr("Jede Zeile lief einmal, dann war Schluss. Damit die Drohne weiterarbeitet, brauchst du eine Schleife.",
                              "Every line ran once, then it was over. To keep the drone working you need a loop."), "todo",
                           form=missions.pattern("endless"), book=missions.LOOPING)
        if m and (m.rate or m.record):
            return finding(tr("Starte dein Programm", "Run your program"),
                           tr("Hier zählt, was dein Programm in der Tiefe leistet. Klick auf „Start“, sieh der Drohne zu und schau, wie weit der Balken kommt. "
                              "Danach verbesserst du etwas und vergleichst.",
                              "What counts here is what your program achieves in the deep. Click “Start”, watch the drone and see how far the bar gets. "
                              "Then improve something and compare."), "todo", book=m.book)
        return finding(tr("Dein Code sieht gut aus. Starte ihn!", "Your code looks good. Run it!"),
                       tr("Gerade läuft kein Programm. Klick unten auf „Start“ oder drück F5.",
                          "No program is running right now. Click “Start” at the bottom or press F5."), "todo")
    if m and (m.rate or m.record) and s.seconds > 5:
        return explain_rate(s)
    rates = world.rates()
    short = [k for k, need in (cost or {}).items() if world.items[k] < need]
    if s.seconds > 15:
        idle = [k for k in short if not rates[k]]
        if idle:
            item = idle[0]
            if item in B.RECIPES:
                how, book = f"craft(Item.{B.ITEMS[item][0]})", missions.WORKSHOP
            else:
                how, book = SOURCES[item]
            name = pick(B.ITEMS[item][1])
            return finding(tr(f"Dein Programm sammelt gerade nichts davon: {name}", f"Your program is not gathering any of this: {name}"),
                           tr(f"Für das Upgrade brauchst du auch {name}. Das bekommst du mit {how}. Wie das genau geht, steht im "
                              "Handbuch.",
                              f"The upgrade also needs {name.lower()}. You get it with {how}. The handbook explains how exactly."),
                           "todo", book=book)
        if not any(rates.values()):
            return finding(tr("Dein Programm läuft, bringt aber nichts ein", "Your program runs but gets you nothing"),
                           tr("Drück F10 und schau Zeile für Zeile zu: Erreicht die Drohne collect() überhaupt? Und liegt dann "
                              "auch etwas unter ihr?",
                              "Press F10 and watch line by line: does the drone reach collect() at all? And is there something "
                              "below it at that moment?"), "todo", book=missions.MISTAKES)
        if short:
            minutes = max((cost[k] - world.items[k]) / rates[k] for k in short)
            more = math.ceil(minutes)
            time = (tr("weniger als einer Minute", "less than a minute") if minutes < 1 else
                    tr(f"etwa {more} Minuten", f"about {more} minutes"))
            return finding(tr("Alles in Ordnung, dein Programm arbeitet", "All good, your program is working"),
                           tr(f"Bei diesem Tempo hast du in {time} alles zusammen.", f"At this pace you will have everything in {time}.")
                           + (tr(" Das dauert dir zu lange? Lass die Drohne mehr Felder abfahren oder kauf das Upgrade „Tempo“.",
                                 " Too slow for you? Let the drone visit more tiles or buy the “Speed” upgrade.") if minutes > 5 else ""),
                           "good")
    return finding(tr("Dein Programm läuft", "Your program is running"),
                   tr("Sieh der Drohne eine Weile zu. Tut sie, was du erwartest?",
                      "Watch the drone for a while. Does it do what you expect?"), "good")


# ------------------------------------------------------------------ Ergebnis
def _finished(found, source):
    """Steckt in der vorgeschlagenen Zeile noch ein zweiter Fehler, wird er gleich mit behoben: bewege(rechts) -> move(East)."""
    lines, number = source.split("\n"), found["line"]
    for _ in range(3):
        right = found["right"]
        if found["kind"] != "problem" or not right or not number or "\n" in right or number > len(lines):
            break
        old = lines[number - 1]
        new = "\n".join([*lines[:number - 1], old[:len(old) - len(old.lstrip())] + right.lstrip(), *lines[number:]])
        broken = syntax_error("", new)
        more = explain_syntax("", new, broken) if broken else next(iter(mistakes("", new)), None)
        if not more or more["line"] != number or not more["right"] or more["right"] == right:
            break
        found = {**found, "right": more["right"]}
    return found


def _usual_way(s):
    """Das Muster eines Bausteins, den die Lösung benutzt und der Spieler nicht. Pflicht ist er nicht mehr, aber vielleicht hilft er weiter."""
    used = s.mission.called(s.code).forms
    return next((form for form in map(missions.pattern, (f for f in s.mission.forms if f not in used)) if form), None)


def _with_cause(s, error, explained):
    """Steht der Fehler in der Zeile, die abbricht, sagt die Fehlermeldung selbst am besten, was los ist. Außer es fehlen nur die Klammern."""
    found = _cause(s, error)
    if not found:
        return explained
    if found["line"] == error["line"] and s.closer.edits[0].kind == "change" and not closer.lacks_brackets(s.closer.edits[0]):
        return {**explained, "more": found["more"]} if not explained["right"] else explained
    return found


def wants_closer(s):
    """Lohnt sich die genaue Suche? Nicht bei Schreibfehlern, die findet die Hilfe so, und nicht, solange noch offen ist, ob das Programm stimmt."""
    m, text = s.mission, s.scripts.get(s.current, "")
    if not closer.searchable(m) or s.proven or m.key in s.world.passed or explain_exercise(s) or syntax_error(s.current, text) or mistakes(s.current, text):
        return False
    return bool(s.almost and type(s.almost).__name__ != "Unsure" or m.missing(s.code) or m.bench is not None)


def _cause(s, error):
    """Das Programm bricht ab, schuld ist aber eine andere Zeile. Bewiesen hat das die genaue Suche."""
    if not s.closer or not s.mission or error["file"] not in (None, s.current):
        return None
    found, line = closer.explain(s.mission, s.closer, s.current), error["line"]
    if not line or found["line"] == line:
        return found
    return {**found, "text": tr(f"Abgebrochen wird in Zeile {line}, aber die Ursache liegt hier. ", f"It stops in line {line}, but this is the cause. ") + found["text"]}


def diagnose(s):
    files = [s.current, *(f for f in s.scripts if f != s.current)]
    files = [f for f in files if f in s.scripts]
    for file in files[:1]:
        broken = syntax_error(file, s.scripts[file])
        if broken:
            return _finished(explain_syntax(file, s.scripts[file], broken), s.scripts[file])
        found = mistakes(file, s.scripts[file], {**(dict(s.mission.files) if s.mission else {}), **s.scripts})
        if found:
            # Eine frische Fehlermeldung aus einer früheren Zeile geht vor
            line = s.error and s.error["file"] == file and s.error["line"]
            if not (line and line < found[0]["line"] and explain_error(s)):
                return _finished(found[0], s.scripts[file])
    if s.error:
        explained = explain_error(s)
        if explained:
            return _with_cause(s, s.error, explained)
    for file in files[1:]:   # andere Dateien nur, wenn sie wirklich gebraucht werden
        used = re.search(rf"\b(import|from)\s+{re.escape(file[:-3])}\b", s.scripts.get(s.current, ""))
        broken = used and syntax_error(file, s.scripts[file])
        if broken:
            return explain_syntax(file, s.scripts[file], broken)
    elsewhere = explain_exercise(s)
    if elsewhere:
        return elsewhere
    # Fehlt ein verlangter Baustein und ist dazu noch vieles anders, geht der Spieler einen eigenen Weg. Dann ist der Baustein der bessere Rat
    own_way = s.closer and len(s.closer.edits) > 2 and s.mission and s.mission.lacking(s.code)
    if s.closer and s.mission and not own_way and not getattr(s.almost, "error", None):   # Hier ist bewiesen, woran es liegt. Genauer geht es nicht
        return closer.explain(s.mission, s.closer, s.current)
    if s.mission and s.mission.wants_code and s.mission.missing(s.code):
        missing = explain_missing(s)
        if missing:
            return missing
    broken = getattr(s.almost, "error", None)   # Der Probelauf ist abgebrochen: gleich sagen, warum
    if broken and (explained := explain_error(replace(s, error=broken, ran=s.scripts))):
        return _with_cause(s, broken, _known(broken, s.scripts) or explained)
    if s.almost and s.mission and s.mission.trial:
        return finding(tr("Fast fertig: Dein Programm tut noch nicht ganz, was verlangt ist", "Almost done: your program does not quite do what is asked yet"),
                       s.almost + (f" {s.told}" if s.told else ""), "todo", form=_usual_way(s), book=s.mission.book)
    if s.mission and s.mission.unproven and s.ran == s.scripts and not s.running and not s.mission.proof(s.world):
        title, text, _ = s.mission.unproven
        return explain_habits(s) or finding(tr(*title), tr(*text), book=s.mission.book)
    if s.mission and s.mission.key == "first_run" and "collect" not in s.code.names:
        return finding(tr("Es fehlt der Befehl collect()", "The command collect() is missing"),
                       tr("Schreib ihn in eine eigene Zeile, mit beiden Klammern am Ende.",
                          "Write it on a line of its own, with both brackets at the end."), "todo", right="collect()",
                       book=missions.FIRST)
    return explain_progress(s)


def _capital(text):
    """Am Zeilenanfang groß, außer dort steht Code wie collect() oder else:"""
    word = text.split()[0]
    return text if not word.isalpha() or word in FUNCTIONS or keyword.iskeyword(word) else text[0].upper() + text[1:]


def checklist(s):
    """Schritte der Mission mit Haken, als [[Text, erledigt], ...]"""
    m = s.mission
    if m is None:
        return []
    source = s.scripts.get(s.current, "")
    clean = not syntax_error(s.current, source)
    steps = [[tr("Keine Schreibfehler im Code", "No typing errors in the code"), clean and not mistakes(s.current, source)]]
    if m.wants_code:
        everything = m.missing(missions.Code())
        left = m.missing(s.code)
        steps += [[_capital(text), text not in left] for text in everything]
    if m.trial:
        steps.append([tr("Das Programm tut, was die Aufgabe verlangt", "The program does what the task asks for"), s.proven])
        steps.append([tr("Gestartet und zugesehen, was es macht", "Started it and watched what it does"), m.key in s.world.shown if s.watched is None else s.watched])
    if m.unproven:
        steps.append([tr(*m.unproven[2]), m.proof(s.world)])
    if m.bench is not None:
        steps.append([tr("Der Prüfstand ist zufrieden", "The test bench is happy") if m.bench
                      else tr("Das Programm ist bis zum Ende gelaufen", "The program has run to the end"), m.key in s.world.passed])
    if m.key == "first_run":
        steps.append([tr("collect() steht im Code", "collect() is in the code"), "collect" in s.code.names])
        steps.append([tr("Programm gestartet", "Program started"), s.world.total["nodule"] > 0])
    if m.upgrade:
        goals = m.goals(s.world)
        steps.append([tr("Das Programm läuft", "The program is running"), s.running or all(h >= n for _, h, n in goals)])
        steps += [[B.amount(item, need), have >= need] for item, have, need in goals]
        steps.append([tr("Upgrade kaufen", "Buy the upgrade"), False])
    return steps
