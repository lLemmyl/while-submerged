"""Typische Ausrutscher von Anfängern, für die Hilfe (coach.py).

broken():   Zeilen, die Python gar nicht lesen kann.
Slips:      Zeilen, die Python liest, die aber sicher schiefgehen.
Beide liefern (Titel, Text, richtige Zeile oder None, Kapitel). Ein Vorschlag wird nur gezeigt, wenn er selbst stimmt.
"""
import ast
import keyword
import re

from . import missions, names
from .lang import tr

# Wörter aus anderen Sprachen am Zeilenanfang
FOREIGN = {"function": "def", "func": "def", "fn": "def", "fun": "def", "sub": "def", "define": "def", "funktion": "def",
           "elseif": "elif", "elsif": "elif", "elsewhen": "elif", "foreach": "for"}
DECLARE = ("var", "let", "const", "int", "float", "double", "long", "char", "string", "bool", "boolean", "auto", "dim", "variable")
TYPES = "void|int|float|double|long|char|String|string|bool|boolean|auto"
BLOCKS = ("while", "for", "if", "elif", "else", "def", "try", "class", "except", "finally")
SIGNS = (("===", "=="), ("!==", "!="), ("=>", ">="), ("=<", "<="), ("=!", "!="), ("<>", "!="), ("≥", ">="), ("≤", "<="), ("≠", "!="), ("&&", " and "), ("||", " or "))
THOUSANDS = r"(?<![\w.,])([1-9]\d{0,2}(?:([., '])\d{3})(?:\2\d{3})*)(?![\w.,])"


def hidden(text):
    """Derselbe Text, in dem alles zwischen Anführungszeichen und hinter # unkenntlich ist. Gleich lang, damit Stellen passen."""
    return re.sub(r"'[^'\n]*'|\"[^\"\n]*\"|#.*", lambda m: m.group()[0] + "_" * (len(m.group()) - 2) + m.group()[-1] if m.group()[0] != "#"
                  else "#" * len(m.group()), text)


def replaced(text, pattern, new, count=0):
    """Wie re.sub, aber ohne Texte und Kommentare anzufassen."""
    result, end = [], 0
    for number, m in enumerate(re.finditer(pattern, hidden(text))):
        if count and number >= count:
            break
        result += [text[end:m.start()], m.expand(new) if isinstance(new, str) else new(m)]
        end = m.end()
    return "".join(result) + text[end:]


def _by_one(name, sign):
    return (tr(f"{sign * 2} gibt es in Python nicht", f"There is no {sign * 2} in Python"),
            tr("Um 1 dazuzuzählen, schreibst du += 1.", "To add 1, write += 1.") if sign == "+" else tr("Um 1 abzuziehen, schreibst du -= 1.", "To subtract 1, write -= 1."),
            f"{name} {sign}= 1", missions.VALUES)


def _whole(text):
    """Ist das eine einzige Klammer, also (…) und nicht (…) + (…)?"""
    depth = 0
    for place, sign in enumerate(hidden(text)):
        depth += (sign == "(") - (sign == ")")
        if depth == 0:
            return sign == ")" and place == len(text) - 1
    return False


def _pythonic(text):
    """Eine Frage oder ein Wert aus JavaScript, Java oder C, so wie Python es schreibt."""
    text = text.strip()
    while _whole(text):
        text = text[1:-1].strip()
    for old, new in (("===", "=="), ("!==", "!="), ("&&", " and "), ("||", " or ")):
        text = replaced(text, r"\s*" + re.escape(old) + r"\s*", f" {new.strip()} ")
    text = replaced(text, r"!(?!=)\s*", "not ")
    for old, new in (("true", "True"), ("TRUE", "True"), ("false", "False"), ("FALSE", "False"), ("null", "None"), ("NULL", "None"), ("nullptr", "None"), ("undefined", "None")):
        text = replaced(text, rf"(?<![\w.]){old}(?!\w)", new)
    return text


def _more(value, by):
    """3 -> 4, laenge -> laenge + 1"""
    return str(int(value) + by) if re.fullmatch(r"-?\d+", value) else f"{value} {'+' if by > 0 else '-'} {abs(by)}"


def _counting(text):
    """for (int i = 0; i < 3; i++) { -> for i in range(3): oder None"""
    m = re.fullmatch(rf"for\s*\(?\s*(?:(?:{TYPES}|let|var|const)\s+)?([^\W\d]\w*)\s*=\s*([^;]+?)\s*;\s*\1\s*(<=|>=|<|>|!=)\s*([^;]+?)\s*;\s*(.+?)\s*\)?\s*[{{:;]?", text)
    if not m:
        return None
    name, start, sign, stop, change = m[1], _pythonic(m[2]), m[3], _pythonic(m[4]), re.sub(r"\s+", "", m[5])
    step = 1 if change in (f"{name}++", f"++{name}") else -1 if change in (f"{name}--", f"--{name}") else None
    if step is None:
        by = re.fullmatch(rf"{name}([+-])=(\d+)|{name}={name}([+-])(\d+)", change)
        if not by:
            return None
        step = int((by[1] or by[3]) + (by[2] or by[4]))
    if not step or (sign in ("<", "<=")) != (step > 0) and sign != "!=":   # zählt in die falsche Richtung, da wäre jeder Vorschlag geraten
        return None
    if sign in ("<=", ">="):
        stop = _more(stop, 1 if step > 0 else -1)
    inside = [start, stop, str(step)] if step != 1 else [start, stop] if start != "0" else [stop]
    return f"for {name} in range({', '.join(inside)}):"


def _foreign(text, bare, working):
    """Ganze Zeilen aus JavaScript, Java oder C. Der Vorschlag ist gleich fertiges Python, nicht nur ein Stück näher dran."""
    line = re.sub(r"^\}\s*", "", bare)
    colon = (tr("Runde Klammern um die Frage und geschweifte dahinter gibt es nur in anderen Sprachen. In Python endet die Zeile mit einem Doppelpunkt, und was dazugehört, steht eingerückt darunter.",
                "Round brackets around the question and curly ones after it only exist in other languages. In Python the line ends with a colon, and whatever belongs to it is indented below."))
    counting = _counting(line)
    if counting and (right := working(counting)):
        return (tr("So zählt eine Schleife in Python", "This is how a loop counts in Python"),
                tr("Anfang, Ende und Schritt mit Strichpunkten dazwischen gibt es nur in anderen Sprachen. In Python zählt range(). Es fängt bei 0 an und hört vor der letzten Zahl auf.",
                   "Start, end and step with semicolons in between only exist in other languages. In Python range() does the counting. It starts at 0 and stops before the last number."),
                right, missions.LOOPING)
    each = re.fullmatch(rf"(?:for|foreach)\s*\(\s*(?:(?:{TYPES}|let|var|const)\s+)?([^\W\d]\w*)\s*(?:\bof\b|\bin\b|:)\s*(.+?)\s*\)\s*[{{:;]?", line)
    if each and (right := working(f"for {each[1]} in {_pythonic(each[2])}:")):
        return (tr("So geht eine Schleife in Python durch eine Liste", "This is how a loop goes through a list in Python"), colon, right, missions.LISTS)
    asked = re.match(r"(if|while|elif|else\s*if|elseif|elsif)\s*(?=\()", line)
    if asked:
        rest, depth = line[asked.end():], 0
        for place, sign in enumerate(hidden(rest)):
            depth += (sign == "(") - (sign == ")")
            if depth == 0:
                break
        word, after = asked[1] if asked[1] in ("if", "while") else "elif", rest[place + 1:].strip()
        head = f"{word} {_pythonic(rest[:place + 1])}:"
        if after in ("", "{", ";", ":", "{}") and depth == 0 and (after or head != f"{asked[1]} {rest}:"):
            if after != "" and (right := working(head)):
                return (tr("So schreibt man das in Python", "This is how to write it in Python"), colon, right, missions.DECIDING if word != "while" else missions.LOOPING)
        elif depth == 0 and re.fullmatch(r"\{?\s*[^{}:]+?;?\s*\}?", after) and not re.match(r"[=<>!+*/%&|.,\[-]|and\b|or\b|in\b|is\b|not\b", after):   # if (a) collect();
            if right := working(f"{head}\n    {_pythonic(after.strip('{}; '))}"):
                return (tr("So schreibt man das in Python", "This is how to write it in Python"), colon, right, missions.DECIDING if word != "while" else missions.LOOPING)
    if line != bare and re.fullmatch(r"else\s*\{?", line):
        if right := working("else:"):
            return (tr("So schreibt man das in Python", "This is how to write it in Python"),
                    tr("Geschweifte Klammern gibt es dafür nur in anderen Sprachen. In Python steht else: genau unter dem if, ohne etwas davor.",
                       "Curly brackets are only used for this in other languages. In Python else: goes right below the if, with nothing in front of it."), right, missions.DECIDING)
    if re.fullmatch(r"do\s*[{:]?", line) and (right := working("while True:")):
        return (tr("do gibt es in Python nicht", "There is no do in Python"),
                tr("Nimm while True: und beende die Schleife ganz unten mit if und break, sobald es genug ist.", "Use while True: and end the loop at the very bottom with if and break as soon as it is enough."), right, missions.LOOPING)
    if re.match(r"(switch|case|default)\b.*[{:]$", line):
        return (tr("So viele Fälle schreibt man in Python mit elif", "In Python you write that many cases with elif"),
                tr("switch und case gibt es nur in anderen Sprachen. Frag mit if nach dem ersten Fall, mit elif nach jedem weiteren, und else: ist für den Rest.",
                   "switch and case only exist in other languages. Ask for the first case with if, for every other one with elif, and else: is for the rest."), None, missions.DECIDING)
    made = (re.fullmatch(rf"(?:(?:public|private|protected|static|export|async)\s+)*(?:{TYPES}|function)\s+([^\W\d]\w*)\s*\(([^()]*)\)\s*\{{?", line)
            or re.fullmatch(r"(?:(?:const|let|var)\s+)?([^\W\d]\w*)\s*=\s*(?:function\s*)?\(([^()]*)\)\s*(?:=>)?\s*\{", line))
    if made and not keyword.iskeyword(made[1]):
        inputs = ", ".join(re.sub(rf"^(?:{TYPES})(?:\[\])?\s+", "", part.strip()) for part in made[2].split(",") if part.strip())
        if right := working(f"def {made[1]}({inputs}):"):
            return (tr("Eigene Befehle beginnen in Python mit def", "In Python, your own commands start with def"),
                    tr("Nach def kommen der Name, die Klammern und ein Doppelpunkt. Was der Befehl tut, steht eingerückt darunter.",
                       "def is followed by the name, the brackets and a colon. What the command does is indented below."), right, missions.DEFINING)
    counted = re.fullmatch(r"(?:([^\W\d]\w*)\s*(\+\+|--)|(\+\+|--)\s*([^\W\d]\w*))\s*;?", line)
    if counted:
        return _by_one(counted[1] or counted[4], (counted[2] or counted[3])[0])
    chosen = re.fullmatch(r"([^\W\d]\w*\s*=(?!=)|return\b)\s*([^?]+?)\s*\?\s*([^?:]+?)\s*:\s*([^?:]+?)\s*;?", line)
    if chosen and (right := working(f"{chosen[1].rstrip()} {chosen[3]} if {_pythonic(chosen[2])} else {_pythonic(chosen[4])}")):
        return (tr("In Python steht die Frage in der Mitte", "In Python the question goes in the middle"),
                tr("Mit ? und : geht das nur in anderen Sprachen. In Python liest es sich wie ein Satz: dies, wenn die Frage stimmt, sonst das.",
                   "? and : only do this in other languages. In Python it reads like a sentence: this if the question is true, else that."), right, missions.DECIDING)
    out = re.fullmatch(r"(?:std::)?cout\s*<<\s*(.+?)(?:\s*<<\s*(?:std::)?endl)?\s*;?|echo\s+(.+?)\s*;?", line)
    if out and (right := working(f"print({re.sub(r' *<< *', ', ', out[1] or out[2])})")):
        return (tr("Anzeigen heißt in Python print", "Showing something is called print in Python"),
                tr("Was zu sehen sein soll, steht in runden Klammern dahinter.", "What you want to see goes in round brackets after it."), right, missions.VALUES)
    return None


def plain_numbers(text):
    """1.000 -> 1000 und 0,01 -> 0.01"""
    text = replaced(text, THOUSANDS, lambda m: re.sub(r"\D", "", m.group(1)))
    return replaced(text, r"(?<![\w.,])(\d+),(\d+)(?![\w.,])", r"\1.\2")


def _numbers():
    return (tr("So schreibt man Zahlen im Code nicht", "That is not how numbers are written in code"),
            tr("Im Code hat eine Zahl keine Zeichen für die Tausender, also 1000 statt 1.000. Und das Komma ist ein Punkt, also 0.5 statt 0,5. "
               "Ein Komma trennt für Python immer zwei verschiedene Werte.",
               "In code, a number has nothing to mark the thousands, so 1000 instead of 1,000. The decimal sign is always a point: 0.5. To Python, a comma always "
               "separates two different values."))


def broken(text, message, lines, number, works):
    """Der erste passende Ausrutscher in einer Zeile, die Python nicht lesen kann, sonst None.

    text: die Zeile ohne Einrückung. works(neu, mehr=0): Stimmt die Zeile damit? mehr: so viele Zeilen danach fallen dabei weg."""
    seen = hidden(text)
    bare = text[:len(re.split(r"\s*#", seen)[0])].rstrip()
    first = re.match(r"\w*", text).group()

    def working(*options):
        return next((o for o in options if o != text and works(o)), None)

    # ---- Schreibweisen aus anderen Sprachen
    if re.match(r"//|/\*", text):
        return (tr("Notizen beginnen in Python mit #", "Notes start with # in Python"),
                tr("Alles hinter einem # überspringt Python. Mit // oder /* geht das nur in anderen Sprachen.", "Python skips everything after a #. // and /* only do that in other languages."),
                "# " + text.strip("/* "), missions.FIRST)
    if re.search(r"[^/]//[^/\d]", seen) and "://" not in text:
        place = seen.index("//")
        right = working(f"{text[:place].rstrip()}  # {text[place + 2:].strip()}")
        if right:
            return (tr("Notizen beginnen in Python mit #", "Notes start with # in Python"),
                    tr("Alles hinter einem # überspringt Python. Mit // geht das nur in anderen Sprachen.", "Python skips everything after a #. // only does that in other languages."), right, missions.FIRST)
    if bare in ("}", "};", "{", "end", "End", "ende", "endif", "end if", "END"):
        return (tr("Diese Zeile brauchst du nicht", "You don't need this line"),
                tr("In Python zeigt allein die Einrückung, wo etwas aufhört. Lösche die Zeile.", "In Python only the indentation shows where something ends. Delete this line."), None, missions.LOOPING)
    if whole := _foreign(text, bare, working):
        return whole
    word = FOREIGN.get(first.lower())
    if word == "def" and re.match(r"\w+\s+[^\W\d]\w*", text):
        head = re.match(r"\w+\s+([^\W\d]\w*)\s*(\([^()]*\))?", text)
        return (tr("Eigene Befehle beginnen in Python mit def", "In Python, your own commands start with def"),
                tr(f"Du hast „{first}“ geschrieben. In Python heißt das def, dann kommen der Name, die Klammern und ein Doppelpunkt.",
                   f"You wrote “{first}”. In Python this is def, followed by the name, the brackets and a colon."),
                f"def {head[1]}{head[2] or '()'}:", missions.DEFINING)
    if word and word != "def":
        rest = text[len(first):]
        return (tr(f"In Python heißt das {word}", f"In Python this is {word}"),
                tr(f"„{first}“ gibt es nur in anderen Sprachen.", f"“{first}” only exists in other languages."),
                working(word + rest, word + rest.rstrip(" {;") + ":"), missions.DECIDING if word == "elif" else missions.LOOPING)
    declared = re.fullmatch(r"(\w+)\s+([^\W\d]\w*\s*=(?!=).+)", bare)
    if declared and declared[1].lower() in DECLARE and (right := working(declared[2].rstrip(";"))):
        return (tr("Eine Variable braucht kein Wort davor", "A variable needs no word in front"),
                tr(f"„{declared[1]}“ gibt es nur in anderen Sprachen. In Python reicht der Name und dahinter ein =.", f"“{declared[1]}” only exists in other languages. In Python the name and an = are enough."),
                right, missions.VALUES)
    if first in BLOCKS and re.search(r"[{;]$", bare):
        head = bare.rstrip("{; ").removesuffix(":").rstrip()
        curly = "{" in bare[-2:]
        right = working(head + ":")
        if right:
            return (tr("Hier gehört ein Doppelpunkt hin", "There has to be a colon here"),
                    (tr("Geschweifte Klammern gibt es dafür nur in anderen Sprachen.", "Curly brackets are only used for this in other languages.") if curly else
                     tr("Ein Strichpunkt beendet in anderen Sprachen eine Zeile.", "A semicolon ends a line in other languages.")) + " " +
                    tr("In Python endet diese Zeile mit einem Doppelpunkt, und was dazugehört, steht eingerückt darunter.",
                       "In Python this line ends with a colon, and whatever belongs to it is indented below."), right, missions.LOOPING)

    # ---- Texte
    if "'" in text or '"' in text:
        found = _quotes(text, lines, number, works, working)
        if found:
            return found

    # ---- Zahlen, Zeichen und Klammern
    numbers = plain_numbers(text)
    if numbers != text:
        right = working(numbers, numbers + ":" if first in BLOCKS else numbers)
        if right:
            return (*_numbers(), right, missions.VALUES)
    for old, new in SIGNS:
        if old not in seen:
            continue
        fixed = replaced(text, r" *" + re.escape(old) + " *" if new.strip().isalpha() else re.escape(old), new)
        right = working(fixed, fixed + ":")
        if right:
            new = new.strip()
            return (tr(f"In Python schreibt man {new} statt {old}", f"In Python it is {new}, not {old}"),
                    tr("Und und oder schreibt man in Python als Wörter: and und or.", "Python spells these out as words: and and or.") if new.isalpha() else
                    tr("Beim Vergleichen kommt es auf die Reihenfolge der Zeichen an: >= heißt größer oder gleich, <= kleiner oder gleich, != ungleich, == gleich.",
                       "When comparing, the order of the signs matters: >= means greater or equal, <= less or equal, != not equal, == equal."), right, missions.DECIDING)
    denied = replaced(text, r"!\s*(?=[^\W\d])", "not ")
    if first in ("if", "while", "elif") and denied != text and (right := working(denied, denied + ":")):
        return (tr("In Python schreibt man not statt !", "In Python it is not, instead of !"),
                tr("not dreht die Antwort um: Aus Ja wird Nein.", "not turns the answer around: yes becomes no."), right, missions.DECIDING)
    named = re.fullmatch(r"def\s+([^\W\d]\w*(?:[ -]+[^\W\d]\w*)*)\s*(\([^()]*\))?\s*:?", bare)
    if named:
        name, inside = re.sub(r"[ -]+", "_", named[1]), named[2]
        if not inside:
            right = working(f"def {name}():")
            if right:
                return (tr("Hinter den Namen gehören Klammern", "The name has to be followed by brackets"),
                        tr("Braucht dein Befehl keine Angaben, bleiben sie leer. Danach kommt der Doppelpunkt.", "If your command needs no information, they stay empty. After that comes the colon."), right, missions.DEFINING)
        else:
            listed = re.sub(r"(?<=[\w])\s+(?=[^\W\d])", ", ", inside)   # nicht im f-String: Das kann Python erst ab 3.12
            right = working(f"def {name}{listed}:")
            if right and name == named[1] and re.search(r"\w\s+\w", inside):
                return (tr("Zwischen den Angaben fehlt ein Komma", "There is a comma missing between the inputs"),
                        tr("Nimmt dein Befehl mehrere Angaben an, trennst du ihre Namen mit Kommas.", "If your command takes several inputs, separate their names with commas."), right, missions.DEFINING)
            if right and name != named[1]:
                return _one_name(named[1], name, right)
    dashed = re.fullmatch(r"([^\W\d]\w*(?:(?:\s+|-)[^\W\d]\w*)+)(\s*[+-]?=(?!=).+)", bare)
    if dashed and not any(keyword.iskeyword(w) for w in re.findall(r"\w+", dashed[1])):
        name = re.sub(r"[\s-]+", "_", dashed[1])
        if right := working(name + dashed[2]):
            return _one_name(dashed[1], name, right)
    digit = re.fullmatch(r"(\d+)_?([^\W\d]\w*)(\s*[+-]?=(?!=).+)", bare)
    if digit and (right := working(f"{digit[2]}{digit[1]}{digit[3]}")):
        return (tr("Ein Name darf nicht mit einer Ziffer beginnen", "A name can't start with a digit"),
                tr("Sonst könnte Python ihn nicht von einer Zahl unterscheiden. Weiter hinten im Namen sind Ziffern erlaubt.", "Otherwise Python could not tell it from a number. Digits are allowed further back in the name."), right, missions.VALUES)
    if re.search(r"\[[^\[\]]*:[^\[\]]*\]", seen) and (right := working(replaced(text, r"\[([^\[\]]*)\]", lambda m: "{" + text[m.start(1):m.end(1)] + "}", 1))):
        return (tr("Paare stehen in geschweiften Klammern", "Pairs go in curly brackets"),
                tr("Eckige Klammern sind für Listen, da steht einfach ein Wert nach dem anderen. Gehört zu jedem Namen ein Wert, nimmst du { und }.",
                   "Square brackets are for lists, which simply hold one value after another. If every name has a value, use { and }."), right, missions.LISTS)
    part = r"((?:[^\[\]:]|\[[^\[\]]*\])+?)"   # auch mit einer Liste darin
    turned = re.sub(rf"\[\s*for\s+(.+?)\s+in\s+{part}\s*:\s*{part}\s*\]", r"[\3 for \1 in \2]", text)
    late = re.sub(rf"\[\s*{part}\s+if\s+{part}\s+for\s+(\w+)\s+in\s+{part}\s*\]", r"[\1 for \3 in \4 if \2]", text)
    if right := working(turned, late):
        return (tr("Die Reihenfolge in der Liste stimmt nicht", "The order inside the list is not right"),
                tr("Zuerst steht, was in die Liste soll, dann for und ganz am Ende das if: [wert * 2 for wert in liste if wert > 10].",
                   "First comes what goes into the list, then for, and the if at the very end: [value * 2 for value in values if value > 10]."), right, missions.LISTS_2)
    calls = re.findall(r"[\w.]+\([^()]*\)", bare)
    if len(calls) > 1 and re.sub(r"[\s,]+", "", "".join(calls)) == re.sub(r"[\s,]+", "", bare) and "," not in re.sub(r"\([^()]*\)", "", bare):
        right = "\n".join(calls)
        if works(right):
            return (tr("Zwei Befehle in einer Zeile", "Two commands on one line") if len(calls) == 2 else tr("Mehrere Befehle in einer Zeile", "Several commands on one line"),
                    tr("Jeder Befehl braucht seine eigene Zeile. Setz den Cursor dazwischen und drück Enter.", "Every command needs a line of its own. Put the cursor in between and press Enter."), right, missions.FIRST)
    return None


def _one_name(old, new, right):
    return (tr("Ein Name darf keine Lücke und keinen Strich haben", "A name can't have gaps or dashes"),
            tr(f"Bei „{old}“ sieht Python zwei Namen. Verbinde die Wörter mit einem Unterstrich: {new}.", f"In “{old}” Python sees two names. Join the words with an underscore: {new}."), right, missions.VALUES)


def _quotes(text, lines, number, works, working):
    """Anführungszeichen mitten im Text und Texte über mehrere Zeilen"""
    for quote, other in ("'\"", "\"'"):
        begin, end = text.find(quote), text.rfind(quote)
        inside = text[begin + 1:end]
        if begin < 0 or quote not in inside or other in text:
            continue
        # Ich hab's, oder: Sag "Hallo" laut. Ein neuer Text dagegen beginnt hinter einem Komma, einem + oder einer Klammer
        if re.search(rf"\w{quote}\w", inside) and inside.count(quote) == 1 or re.search(rf"(^|[^,+(\[=\s]\s*){quote}[^\W\d][^{quote}]*{quote}(?=$|[\s\w.!?])", inside) and not re.search(rf"{quote}\s*[,+]", inside):
            if right := working(text[:begin] + other + inside + other + text[end + 1:]):
                return (tr("Das Zeichen im Text beendet ihn zu früh", "The mark inside the text ends it too early"),
                        tr(f"Für Python hört der Text beim nächsten {quote} auf. Kommt so ein Zeichen im Text selbst vor, nimm außen herum das andere: {other}.",
                           f"To Python, the text stops at the next {quote}. If the text itself contains one, use the other kind around it: {other}."), right, missions.VALUES)
    for quote in "\"'":
        if text.count(quote) % 2 == 0:
            continue
        whole = text
        for more in range(1, 4):
            if number - 1 + more >= len(lines):
                break
            after = lines[number - 1 + more].strip()
            whole = f"{whole.rstrip()} {after}" if after[:1] != quote else whole.rstrip() + after
            if after.count(quote) % 2:
                if works(whole, more):
                    return (tr("Ein Text muss in einer Zeile stehen", "A text has to be on one line"),
                            tr("Er beginnt hier und hört erst in einer anderen Zeile auf. Hol ihn in eine Zeile. Soll er in der Ausgabe zwei Zeilen haben, nimm zweimal print().",
                               "It starts here and only ends on another line. Bring it onto one line. If it should have two lines in the output, use print() twice."), whole, missions.VALUES)
                break
    return None


# ------------------------------------------------ Zeilen, die Python liest, die aber schiefgehen
NUMBERS = {"count", "get_x", "get_y", "get_size", "get_time", "get_price", "get_level", "len", "int", "float", "round", "abs", "sum", "launch"}
AMOUNT = {"sell", "craft"}
BUILTINS = {"print", "range", "len", "input", "int", "str", "float", "abs", "max", "min", "sum", "sorted", "round", "list"}
# Aufrufe, die in jeder anderen Sprache „zeig das an“ heißen
SHOW = {"console.log", "console.info", "System.out.println", "System.out.print", "Console.WriteLine", "Console.Write", "document.write"}


class Slips:
    """commands: Name -> höchste Zahl an Werten in den Klammern (None: beliebig viele). kinds(node, parent): welche Namen dort stehen dürfen"""

    def __init__(self, tree, source, defined, own, parents, commands, needed, kinds):
        self.source, self.lines = source, source.split("\n")
        self.defined, self.parents, self.commands, self.needed, self.kinds = defined or set(), parents, commands, needed, kinds
        self.taken = self.defined | own
        self.called = {n.func.id for n in ast.walk(tree) if isinstance(n, ast.Call) and isinstance(n.func, ast.Name)}

    def text(self, node):
        return ast.get_source_segment(self.source, node) or ""

    def swap(self, node, new):
        """Die Zeile mit new an der Stelle von node, oder None, wenn das nicht geht oder nicht stimmt."""
        if node.lineno != node.end_lineno:
            return None
        line = self.lines[node.lineno - 1].encode()
        right = (line[:node.col_offset] + new.encode() + line[node.end_col_offset:]).decode().strip()
        try:   # Kopfzeilen brauchen etwas darunter, else und except etwas darüber
            ast.parse(right + "\n    pass" if right.endswith(":") and not re.match(r"(elif|else|except|finally)\b", right) else "pass" if right.endswith(":") else right)
        except SyntaxError:
            return None
        return right

    def check(self, node):
        """Der Ausrutscher an dieser Stelle, sonst None."""
        if isinstance(node, ast.Call):
            return self._call(node)
        if isinstance(node, ast.Subscript):
            return self._square(node)
        if isinstance(node, ast.Attribute):
            return self._dot(node)
        if isinstance(node, ast.BinOp):
            return self._plus(node)
        if isinstance(node, ast.Name):
            return self._name(node)
        if isinstance(node, ast.Tuple):
            return self._pair(node)
        if isinstance(node, ast.Constant):
            return self._number(node)
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)) and isinstance(self.parents.get(node), ast.Expr):   # ++i: Das liest Python als +(+i)
            inner = node.operand
            if isinstance(inner, ast.UnaryOp) and type(inner.op) is type(node.op) and isinstance(inner.operand, ast.Name):
                return _by_one(inner.operand.id, "+" if isinstance(node.op, ast.UAdd) else "-")
        return None

    def game(self, name):
        return name in self.commands and name not in self.taken

    # -------------------------------------------------------- Aufrufe
    def _call(self, node):
        if isinstance(node.func, ast.Attribute):
            shown = self.text(node.func)
            if shown in SHOW:
                return (tr("Anzeigen heißt in Python print()", "Showing something is print() in Python"),
                        tr(f"{shown} gibt es nur in anderen Sprachen.", f"{shown} only exists in other languages."), self.swap(node.func, "print"), missions.VALUES)
            return None
        if not isinstance(node.func, ast.Name):
            return None
        name, args = node.func.id, node.args
        if any(isinstance(a, ast.Starred) for a in args) or node.keywords:
            return None
        comma = self._comma(node)
        if comma or not self.game(name):
            return comma
        most = self.commands[name]
        directions = name in ("move", "swap")
        if directions and args and isinstance(args[0], ast.Constant) and type(args[0].value) in (int, float):
            return self._steps(name, args[0], None, node)
        if directions and len(args) == 2:
            return self._steps(name, args[1], self.text(args[0]), node)
        if most and len(args) > most:
            return (tr(f"Zu viele Angaben für {name}()", f"Too much information for {name}()"),
                    tr(f"In die Klammern {'gehört nur ein Wert' if most == 1 else f'gehören höchstens {most} Werte'}. Bei dir sind es {len(args)}.",
                       f"The brackets take {'only one value' if most == 1 else f'at most {most} values'}. You have {len(args)}."),
                    self.swap(node, f"{name}({', '.join(self.text(a) for a in args[:most])})"), missions.CHEATSHEET)
        for number, arg in enumerate(args):
            if not isinstance(arg, ast.Constant):
                found = self._kind(name, number, arg)
                if found:
                    return found
                continue
            value = arg.value
            wants_name = number == 0 and name in self.needed and name not in ("send", "launch", "wait_for", "move", "swap")
            if wants_name and isinstance(value, str):
                kinds = self.kinds(arg, node)
                word = names.meant(value.split(".")[-1], kinds) or names.meant(value.split(".")[-1])
                right = ".".join(word) if word else self.needed[name].split(",")[0]
                return (tr("Namen aus dem Spiel ohne Anführungszeichen", "No quotation marks for names from the game"),
                        tr(f"Was in Anführungszeichen steht, ist für Python nur ein Text. {name}() braucht den festen Namen aus dem Spiel, zum Beispiel {right}.",
                           f"Anything in quotation marks is just text to Python. {name}() needs the fixed name from the game, for example {right}."), self.swap(arg, right), missions.CHEATSHEET)
            if wants_name and type(value) in (int, float):
                example = self.needed[name].split(",")[0]
                right = f"{example}, {self.text(arg)}" if name in AMOUNT and len(args) == 1 else example
                return (tr(f"{name}() braucht zuerst einen Namen", f"{name}() needs a name first"),
                        tr(f"Eine Zahl sagt nicht, was gemeint ist. In die Klammern gehört ein Name aus dem Spiel, zum Beispiel {example}.",
                           f"A number does not say what you mean. The brackets need a name from the game, for example {example}."), self.swap(arg, right), missions.CHEATSHEET)
            if number == 1 and name in AMOUNT:
                if isinstance(value, str):
                    digits = re.sub(r"\D", "", value)
                    return (tr("Zahlen ohne Anführungszeichen", "No quotation marks for numbers"),
                            tr(f"Was in Anführungszeichen steht, ist für Python Text. Als Menge braucht {name}() eine Zahl.", f"Anything in quotation marks is text to Python. As an amount, {name}() needs a number."),
                            self.swap(arg, digits) if digits else None, missions.VALUES)
                if isinstance(value, float):
                    whole = re.sub(r"\D", "", self.text(arg)) if re.fullmatch(THOUSANDS, self.text(arg)) else str(max(1, round(value)))
                    return (tr("Die Menge muss eine ganze Zahl sein", "The amount has to be a whole number"),
                            tr("Der Punkt ist für Python ein Komma: 1.000 ist also nur 1. Zeichen für die Tausender gibt es im Code nicht, du schreibst 1000.",
                               "To Python, the point is a decimal sign, so 1.000 is only 1. There is nothing to mark the thousands in code, you write 1000."), self.swap(arg, whole), missions.VALUES)
        return None

    def _steps(self, name, number, direction, node):
        """move(2) und move(North, 2)"""
        text, simple = self.text(number), isinstance(self.parents.get(node), ast.Expr)
        times = f"for i in range({text}):\n    {name}({direction or 'North'})"
        if name == "swap":
            return (tr("swap() braucht nur eine Richtung", "swap() only needs a direction"), tr("Getauscht wird immer mit dem Feld direkt daneben.", "It always swaps with the tile right next to it."),
                    self.swap(node, f"swap({direction or 'West'})"), missions.CHEATSHEET)
        return (tr("move() fährt immer genau ein Feld", "move() always goes exactly one tile"),
                tr("In die Klammern gehört nur die Richtung: North, East, South oder West. Wie oft die Drohne fahren soll, sagst du mit einer Schleife.",
                   "Only the direction goes in the brackets: North, East, South or West. Use a loop to say how often the drone should move."), times if simple else None, missions.MOVING)

    def _comma(self, node):
        """1,000 und 0,5 in den Klammern: Python sieht zwei Werte."""
        args = node.args
        for a, b in zip(args, args[1:]):
            if not (isinstance(a, ast.Constant) and isinstance(b, ast.Constant) and type(a.value) in (int, float) and type(b.value) in (int, float)) or a.lineno != b.lineno:
                continue
            line = self.lines[a.lineno - 1].encode()[a.col_offset:b.end_col_offset].decode()
            if re.fullmatch(r"\d+,\d+", line) and (self.game(node.func.id) and len(args) > (self.commands[node.func.id] or 99) or re.fullmatch(r"[1-9]\d{0,2},000", line)):
                fixed = plain_numbers(line) if node.func.id != "wait" else line.replace(",", ".")
                raw = self.lines[a.lineno - 1].encode()
                right = (raw[:a.col_offset] + fixed.encode() + raw[b.end_col_offset:]).decode().strip()
                return (*_numbers(), right, missions.VALUES)
        return None

    def _pair(self, node):
        """preis = 0,5 und if count(Item.ORE) > ... mit 1,000 außerhalb von Klammern"""
        text = self.text(node)
        if len(node.elts) == 2 and re.fullmatch(r"\d+,(\d+)", text) and re.fullmatch(r"\d{1,3},000|0,\d+", text):
            return (*_numbers(), self.swap(node, plain_numbers(text)), missions.VALUES)
        return None

    def _number(self, node):
        """if count(Item.ORE) > 1.000: Python liest eine 1."""
        parent = self.parents.get(node)
        if type(node.value) is float and re.fullmatch(r"[1-9]\d{0,2}\.\d{3}", self.text(node)) and isinstance(parent, ast.Compare) and any(
                isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id == "count" for n in ast.walk(parent)):
            return (*_numbers(), self.swap(node, re.sub(r"\D", "", self.text(node))), missions.VALUES)
        return None

    def _kind(self, command, number, arg):
        """count(Thing.CRYSTAL): Den Namen gibt es, aber nicht hier."""
        if number or not isinstance(arg, ast.Attribute) or not isinstance(arg.value, ast.Name) or arg.value.id in self.taken or arg.value.id not in names.NAMES:
            return None
        kinds = ["Direction"] if command in ("move", "swap") else self.kinds(arg, self.parents[arg])
        if command in ("send", "launch", "wait_for", "wait") or arg.value.id in kinds or arg.attr not in names.NAMES[arg.value.id]:
            return None
        same = next((k for k in kinds if arg.attr in names.NAMES[k]), None) or (names.meant(arg.attr, kinds) or [None])[0]
        right = same and ".".join(names.meant(arg.attr, [same]) or (same, arg.attr))
        return (tr(f"{command}() braucht hier {' oder '.join(kinds)}", f"{command}() needs {' or '.join(kinds)} here") if command not in ("move", "swap") else
                tr(f"{command}() braucht eine Richtung", f"{command}() needs a direction"),
                tr("Item steht für Rohstoffe, Thing für alles, was auf einem Feld steht, und Upgrade für Verbesserungen.", "Item is for resources, Thing for everything that stands on a tile, and Upgrade for improvements.")
                + ("" if right else tr(f" Zum Beispiel: {command}({self.needed.get(command, 'North')}).", f" For example: {command}({self.needed.get(command, 'North')}).")),
                self.swap(arg, right) if right else None, missions.CHEATSHEET)

    # -------------------------------------------------------- alles andere
    def _square(self, node):
        if isinstance(node.value, ast.Name) and node.value.id in BUILTINS - self.taken - {"list"} and isinstance(node.ctx, ast.Load):
            name = node.value.id
            return (tr(f"Hinter {name} gehören runde Klammern", f"{name} needs round brackets"),
                    tr("Eckige Klammern sind für Listen da. Ein Befehl bekommt runde.", "Square brackets are for lists. A command gets round ones."),
                    self.swap(node, f"{name}({self.text(node.slice)})"), missions.FIRST)
        return None

    def _dot(self, node):
        """move.North()"""
        if not isinstance(node.value, ast.Name) or not self.game(node.value.id):
            return None
        command, parent = node.value.id, self.parents.get(node)
        whole = parent if isinstance(parent, ast.Call) and parent.func is node else node
        many = whole is parent and len(parent.args) == 1 and isinstance(parent.args[0], ast.Constant) and type(parent.args[0].value) is int and parent.args[0]
        if isinstance(parent, ast.Attribute):   # build.Thing.DRILL()
            outer = self.parents.get(parent)
            whole = outer if isinstance(outer, ast.Call) and outer.func is parent else parent
        inside = self.text(whole).split(".", 1)[-1].split("(")[0]
        if command in ("move", "swap"):
            inside = names.direction(inside) or "North"
            if many and command == "move":   # move.rechts(2)
                return self._steps(command, many, inside, whole)
        elif command in self.needed and "." not in inside:
            word = names.meant(inside)
            inside = ".".join(word) if word else self.needed[command]
        elif command not in self.needed:
            inside = ""
        return (tr(f"Hinter {command} gehören Klammern, kein Punkt", f"{command} needs brackets, not a dot"),
                tr("Womit ein Befehl arbeiten soll, steht immer in runden Klammern direkt dahinter.", "What a command should work with always goes in round brackets right behind it."),
                self.swap(whole, f"{command}({inside})"), missions.FIRST)

    def _plus(self, node):
        """"Ich habe " + 5"""
        if isinstance(node.op, ast.FloorDiv) and isinstance(self.parents.get(node), ast.Expr) and isinstance(node.left, ast.Call):   # wait(4) // warten
            line = self.lines[node.lineno - 1]
            place = line.find("//")
            return (tr("Notizen beginnen in Python mit #", "Notes start with # in Python"),
                    tr("Alles hinter einem # überspringt Python. Mit // geht das nur in anderen Sprachen.", "Python skips everything after a #. // only does that in other languages."),
                    f"{line[:place].strip()}  # {line[place + 2:].strip()}", missions.FIRST)
        if not isinstance(node.op, ast.Add) or isinstance(self.parents.get(node), ast.BinOp):
            return None
        parts, left = [], node
        while isinstance(left, ast.BinOp) and isinstance(left.op, ast.Add):
            parts.insert(0, left.right)
            left = left.left
        parts.insert(0, left)

        def is_text(n):
            return isinstance(n, ast.JoinedStr) or isinstance(n, ast.Constant) and isinstance(n.value, str)

        def is_number(n):
            return (isinstance(n, ast.Constant) and type(n.value) in (int, float)
                    or isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id in NUMBERS - self.taken)

        if not (any(map(is_text, parts)) and any(map(is_number, parts))):
            return None
        parent = self.parents.get(node)
        shown = isinstance(parent, ast.Call) and isinstance(parent.func, ast.Name) and parent.func.id == "print"
        def spaced(number, part):   # Das Komma setzt selbst ein Leerzeichen
            text = self.text(part)
            if not is_text(part):
                return text
            text = re.sub(r"(?<=[^\s'\"]) (['\"])$", r"\1", text) if number < len(parts) - 1 else text
            return re.sub(r"^(\w?['\"]) (?=[^\s'\"])", r"\1", text) if number else text

        new = ", ".join(spaced(*p) for p in enumerate(parts)) if shown else " + ".join(f"str({self.text(p)})" if is_number(p) else self.text(p) for p in parts)
        return (tr("Text und Zahl lassen sich nicht zusammenrechnen", "Text and numbers can't be added"),
                tr("Eins ist Text, das andere eine Zahl. In print() trennst du sie einfach mit einem Komma.", "One is text, the other a number. In print() you simply separate them with a comma.") if shown else
                tr("Eins ist Text, das andere eine Zahl. Mit str() machst du aus der Zahl einen Text.", "One is text, the other a number. str() turns the number into text."), self.swap(node, new), missions.TEXT)

    def _name(self, node):
        """print = "Hallo" """
        parent = self.parents.get(node)
        if node.id in ("null", "NULL", "nil", "nullptr", "undefined") and node.id not in self.taken:
            return (tr("„Nichts“ heißt in Python None", "“Nothing” is None in Python"),
                    tr(f"{node.id} gibt es nur in anderen Sprachen.", f"{node.id} only exists in other languages."), self.swap(node, "None"), missions.VALUES)
        if node.id in ("cout", "cin", "endl") and node.id not in self.taken:
            line = self.lines[node.lineno - 1]
            out = re.fullmatch(r"\s*cout\s*<<\s*(.+?)(?:\s*<<\s*endl)?\s*;?", line)
            return (tr("Anzeigen heißt in Python print()", "Showing something is print() in Python") if node.id != "cin" else tr("Fragen heißt in Python input()", "Asking is input() in Python"),
                    tr(f"{node.id} gibt es nur in anderen Sprachen.", f"{node.id} only exists in other languages."),
                    f"print({re.sub(r' *<< *', ', ', out[1])})" if out else None, missions.VALUES)
        if isinstance(parent, ast.Expr) and node.id.lower() in ("end", "ende", "endif", "endwhile", "fi", "done", "begin") and node.id not in self.taken:
            return (tr("Diese Zeile brauchst du nicht", "You don't need this line"),
                    tr("In Python zeigt allein die Einrückung, wo etwas aufhört. Lösche die Zeile.", "In Python only the indentation shows where something ends. Delete this line."), None, missions.LOOPING)
        if node.id not in BUILTINS or not isinstance(node.ctx, ast.Store) or not isinstance(parent, ast.Assign) or parent.targets != [node]:
            return None
        if node.id != "print" and node.id not in self.called:
            return None
        if node.id == "print":
            return (tr("Hinter print gehören Klammern, kein =", "print needs brackets, not ="),
                    tr("Was angezeigt werden soll, steht in den Klammern. Mit = würdest du den Befehl print überschreiben.", "What you want to show goes in the brackets. With = you would overwrite the command print."),
                    self.swap(parent, f"print({self.text(parent.value)})"), missions.VALUES)
        return (tr(f"{node.id} ist schon vergeben", f"{node.id} is already taken"),
                tr(f"So heißt ein Befehl von Python. Nach dieser Zeile funktioniert {node.id}() nicht mehr. Gib deiner Variable einen anderen Namen.",
                   f"That is the name of a Python command. After this line {node.id}() no longer works. Give your variable another name."), self.swap(node, f"my_{node.id}"), missions.VALUES)
