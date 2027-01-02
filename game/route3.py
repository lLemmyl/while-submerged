"""Missionen, Teil 3: Funkrätsel, Wracks, Vorausplanen, Flotte und schwere Rätsel. Aufbau siehe mission.py."""
from .mission import (BEACONS, DECIDING, DEFINING, FLEET, FUNCTIONS_2, LISTS, LISTS_2, NESTED, PLANNING, SHOPPING, SIGNALS, SONAR,
                      TEXT, Mission, P)
from .solutions import ANSWER, GO, NOTES, SEARCH, SOLUTIONS, known, solve

CASES = """if task == "sum":
    send(sum(data))
elif task == "max":
    send(max(data))
else:
    send(data[::-1])"""
NONSTOP = """collect()
build(Thing.BEACON)
while True:
    signal = receive()
    if signal is None:
        wait(0.5)
    else:
        task, data = signal
""" + "\n".join(f"        {line}" for line in CASES.split("\n"))

MISSIONS = [
    # --------------------------------------------------------------------- Funkrätsel
    Mission(
        "first_signal",
        ("Empfang ein Signal", "Receive a signal"),
        ("Kopfhörer auf! Baue eine Funkboje, warte 7 Sekunden und lass dir anzeigen, was sie empfangen hat.", "Headphones on! Build a radio buoy, wait for 7 "
                                                                                               "seconds and show what it has received."),
        [("Wieder drei Schritte: bauen, warten, anzeigen. Eine Boje kostet 60 Erz und 40 Kristalle.", "Three steps again: build, wait, show. A buoy costs 60 ore and 40 crystals."),
         ("Die Boje heißt Thing.BEACON. Was sie empfangen hat, fragst du mit receive, und das kommt in die Klammern von print().",
          "The buoy is called Thing.BEACON. Use receive to ask what it has received, and put that inside the brackets of print().")],
        "build(Thing.BEACON)\nwait(7)\nprint(receive())",
        [P("BEACON receive", ("receive(): eine Nachricht empfangen", "receive(): get a message"),
           ("Die Funkboje baust du einmal, und sie bleibt stehen. Nach 6 Sekunden hat sie eine Aufgabe für dich. receive() holt sie ab.",
            "You build the radio buoy once and it stays. After 6 seconds it has a task for you. receive() fetches it."),
           "receive()",
           ("Bauen geht nur auf einem freien Feld: Steht unter der Drohne schon ein Kristall oder Bohrer, ernte ihn vorher oder fahr woandershin. "
            "Zum Abholen muss die Drohne über der Boje stehen. Wie bei jeder Frage siehst du die Antwort nur, wenn du sie anzeigen lässt.",
            "You can only build on a free tile: if there is already a crystal or drill below the drone, harvest it first or move somewhere else. "
            "To fetch, the drone has to be above the buoy. As with every question, you only see the answer if you have it shown."),
           ("Hol die Flaschenpost aus dem Wasser und lies mir vor, was darin steht.", "Fish the bottle out of the water and read me the message inside."))],
        [("build(Thing.BEACON)", "Kostet 60 Erz und 40 Kristalle, aber nur einmal.", "Costs 60 ore and 40 crystals, but only once."),
         ("wait(7)", "Das Signal braucht 6 Sekunden.", "The signal takes 6 seconds."), ("print(receive())", "Du siehst zwei Dinge in eckigen Klammern: den Namen der Aufgabe und ihre Daten.",
          "You see two things in square brackets: the name of the task and its data.")],
        BEACONS, names=("build", "BEACON", "receive", "print"), proof=lambda w: w.heard,
        unproven=(("Es ist noch kein Signal angekommen", "No signal has arrived yet"),
                  ("Dein Code stimmt, aber None heißt: Unter der Drohne war keine Boje, die schon etwas empfangen hat. Meist steht auf dem Feld noch etwas anderes, "
                   "und dann baut build() nichts. Fahr die Drohne auf ein leeres Feld oder mach dieses mit collect() frei. Dann starte noch einmal.",
                   "Your code is right, but None means: there was no buoy below the drone that had received anything. Usually something else is still on the tile, "
                   "and then build() builds nothing. Move the drone to an empty tile or clear this one with collect(). Then start again."),
                  ("Ein Signal ist angekommen", "A signal has arrived"))),
    Mission(
        "unpack",
        ("Pack das Signal aus", "Unpack the signal"),
        ("Jeder Funkspruch besteht aus zwei Teilen: dem Namen der Aufgabe und den Daten. Hol ein Signal ab und zeig beide Teile einzeln an.",
         "Every radio message has two parts: the name of the task and the data. Fetch a signal and show both parts separately."),
        [("Eine Zeile zum Abholen, zwei zum Anzeigen. Links vom = stehen diesmal zwei Namen mit einem Komma dazwischen.",
          "One line for fetching, two for showing. This time there are two names on the left of the =, with a comma in between."),
         ("Nenn sie zum Beispiel task und data. Die Drohne muss über der Boje aus der letzten Mission stehen.", "Call them task and data, for example. The drone has to be above the buoy from the last mission.")],
        "task, data = receive()\nprint(task)\nprint(data)",
        [P("unpack", ("Zwei Werte auf einmal auspacken", "Unpacking two values at once"),
           ("Manche Antworten bestehen aus zwei Teilen. Mit einem Komma legst du beide gleichzeitig in zwei Variablen.", "Some answers have two parts. With a comma you put both into two variables at once."),
           ("‹erster Name›, ‹zweiter Name› = ‹Antwort mit zwei Teilen›", "‹first name›, ‹second name› = ‹answer with two parts›"),
           ("Der erste Teil landet im ersten Namen, der zweite im zweiten. Das klappt nur, wenn wirklich ein Signal da ist. Kommt eine Meldung mit None, war es noch zu früh.",
            "The first part ends up in the first name, the second in the second. This only works if there really is a signal. If you get a message about None, it was too early."),
           ("In der Kiste sind ein Brief und eine Karte. Leg den Brief nach links und die Karte nach rechts.", "There are a letter and a map in the "
                                                                                                           "crate. Put the letter on the left and "
                                                                                                           "the map on the right."))],
        [("task, data = receive()", "Teil 1 kommt in task, Teil 2 in data.", "Part 1 goes into task, part 2 into data."), ("print(task)", "Zum Beispiel: sum", "For example: sum"),
         ("print(data)", "Zum Beispiel ein paar Zahlen.", "For example a few numbers.")],
        BEACONS, names=("receive", "print"), forms=("unpack",)),
    Mission(
        "numbers",
        ("Mehrere Zahlen auf einmal", "Several numbers at once"),
        ("Trockenübung für den Funkdienst: Leg drei Zahlen deiner Wahl in eine Liste. Lass Python sie zusammenzählen und die größte finden, und "
         "zeig beides an.",
         "A dry run for radio duty: put three numbers of your choice into a list. Let Python add them up and find the biggest one, and show both."),
        [("Erste Zeile: ein Name, ein = und dann die Zahlen in eckigen Klammern, mit Kommas dazwischen.", "First line: a name, a = and then the numbers in square brackets, with commas in between."),
         ("Danach zwei Zeilen zum Anzeigen: eine mit sum, eine mit max. In deren Klammern steht der Name deiner Liste.", "Then two lines for showing: one with sum, one with max. The name of your list goes inside their brackets.")],
        "numbers = [4, 9, 2]\nprint(sum(numbers))\nprint(max(numbers))",
        [P("list", ("Eine Liste: viele Werte in einer Kiste", "A list: many values in one box"),
           ("Eine Liste ist eine Reihe von Werten unter einem einzigen Namen. Du erkennst sie an den eckigen Klammern.", "A list is a row of values under a single name. You recognise it by the square brackets."),
           ("‹Name› = [‹erster Wert›, ‹zweiter Wert›, ‹dritter Wert›]", "‹name› = [‹first value›, ‹second value›, ‹third value›]"),
           ("Zwischen den Werten steht ein Komma. Eckige Klammern machst du mit Alt Gr und der 8 oder 9.", "Put commas between the values."),
           ("Meine Tauchtiefen heute: 4, 9 und 2 Meter.", "Today’s diving depths: 4, 9 and 2 metres.")),
         P("sum max", ("sum() und max(): Summe und größte Zahl", "sum() and max(): total and biggest number"),
           ("sum zählt alle Zahlen einer Liste zusammen. max findet die größte.", "sum adds up all the numbers in a list. max finds the biggest."),
           ("sum(‹Liste›)\nmax(‹Liste›)", "sum(‹list›)\nmax(‹list›)"),
           ("Beides kann Python von sich aus. Genau das wollen nämlich zwei der Funkrätsel von dir wissen.", "Python can do both by itself. This is exactly what two of the radio puzzles want to know from you."),
           ("Wie schwer ist die ganze Ladung? Und welche Kiste ist die schwerste?", "How heavy is the whole cargo? And which crate is the heaviest?"))],
        [("numbers = [4, 9, 2]", "Drei Zahlen unter einem Namen.", "Three numbers under one name."), ("print(sum(numbers))", "4 + 9 + 2, also 15.", "4 + 9 + 2, which is 15."),
         ("print(max(numbers))", "Die größte ist 9.", "The biggest is 9.")],
        LISTS, names=("sum", "max", "print"), forms=("list", "variable")),
    Mission(
        "backwards",
        ("Dreh ein Wort um", "Turn a word around"),
        ("Manche Funksprüche kommen verkehrt herum an. Lass dein Programm ein Wort rückwärts anzeigen.", "Some radio messages arrive back to front. Let your program show a word backwards."),
        [("Eine Zeile: Das Wort steht in Anführungszeichen in den Klammern von print().", "One line: the word goes in quotation marks inside the brackets of print()."),
         ("Direkt hinter dem schließenden Anführungszeichen steht [::-1]. Erst danach kommt die Klammer zu.", "[::-1] goes directly after the closing quotation mark. Only then comes the closing bracket.")],
        'print("submarine"[::-1])',
        [P("backwards", ("[::-1]: rückwärts", "[::-1]: backwards"),
           ("Mit diesem Zeichen-Wirrwarr hinter einem Text oder einer Liste bekommst du alles in umgekehrter Reihenfolge.", "Put this jumble of characters after a text or a list, and you get everything in reverse order."),
           ("‹Text oder Name›[::-1]", "‹text or name›[::-1]"),
           ("Auch Profis lernen das einfach auswendig. Übersetzt heißt es: von vorn bis hinten, aber in Schritten von minus eins. Das dritte Funkrätsel will genau das.",
            "Even professionals simply learn this by heart. It means: from start to end, but in steps of minus one. The third radio puzzle wants exactly this."),
           ("Lies den Bootsnamen im Spiegel: von hinten nach vorn.", "Read the boat’s name in a mirror: from back to front."))],
        [('print("submarine"[::-1])', "Zeigt: enirambus", "Shows: enirambus")],
        TEXT, names=("print",), forms=("text", "backwards")),
    Mission(
        "puzzle",
        ("Löse ein Funkrätsel", "Solve a radio puzzle"),
        ("Die Leitstelle wartet auf Antwort. Pack ein Signal aus und schick die richtige Lösung zurück, je nachdem, welche der drei Aufgaben es "
         "ist.", "Control is waiting for a "
                                                                                                                     "reply. Unpack a signal and "
                                                                                                                     "send back the right answer, "
                                                                                                                     "depending on which of the "
                                                                                                                     "three tasks it is."),
        [("Erst auspacken, dann mit if, elif und else unterscheiden, wie die Aufgabe heißt.", "First unpack, then use if, elif and else to tell apart what the task is called."),
         ('Der Name ist ein Text, also in Anführungszeichen: "sum" will die Summe, "max" die größte Zahl. Sonst ist es "reverse", und das will den Text rückwärts.',
          'The name is a text, so it needs quotation marks: "sum" wants the total, "max" the biggest number. Otherwise it is "reverse", which wants the text backwards.'),
         ("Die Rechnung kommt direkt in die Klammern von send. Bei der Summe also sum(data).", "The calculation goes right inside the brackets of send. So for the total that is sum(data).")],
        f"build(Thing.BEACON)\nwait(7)\ntask, data = receive()\n{CASES}",
        [P("send", ("send(): antworten", "send(): reply"),
           ("Schickt deine Lösung an die Boje zurück. Stimmt sie, bekommst du Daten. Stimmt sie nicht, kommt einfach ein neues Rätsel.",
            "Sends your solution back to the buoy. If it is right, you get data. If it is wrong, you simply get a new puzzle."),
           ("send(‹deine Lösung›)", "send(‹your solution›)"),
           ("In die Klammern darf eine fertige Zahl oder gleich die ganze Rechnung. Rechne nicht im Kopf, denn beim nächsten Mal sind es andere Zahlen.",
            "The brackets can hold a finished number or the whole calculation. Don't work it out in your head, because next time the numbers will be different."),
           ("Schick die Antwort über Funk zurück.", "Send the answer back by radio.")),
         P("", ("Die drei ersten Aufgaben", "The first three tasks"),
           ("sum will die Summe der Zahlen. max will die größte Zahl. reverse will den Text rückwärts. Alle drei Werkzeuge hast du gerade kennengelernt.",
            "sum wants the total of the numbers. max wants the biggest number. reverse wants the text backwards. You have just learned all three tools."),
           ('if ‹Aufgabe› == "‹ein Name›":\n    ‹so lösen›\nelif ‹Aufgabe› == "‹anderer Name›":\n    ‹anders lösen›\nelse:\n    ‹die letzte Möglichkeit›',
            'if ‹task› == "‹a name›":\n    ‹solve it this way›\nelif ‹task› == "‹another name›":\n    ‹solve it that way›\nelse:\n    ‹the last option›'),
           ("Auch Texte kannst du mit == vergleichen. Schreib sie genau so, wie sie in der Aufgabe heißen: klein und in Anführungszeichen.",
            "You can compare texts with ==, too. Write them exactly as the task calls them: in lower case and in quotation marks."),
           ("Ruft jemand „Hilfe“, fahr hin. Ruft jemand „Ahoi“, grüß zurück. Sonst schreib es auf.", "If somebody calls “help”, go there. If somebody "
                                                                                                  "calls “ahoy”, greet them back. Otherwise write "
                                                                                                  "it down."))],
        [("build(Thing.BEACON)", "Falls die Boje schon steht, passiert hier nichts.", "If the buoy is already there, nothing happens here."), ("task, data = receive()", "Auspacken.", "Unpack."),
         ('if task == "sum":', "Welche Aufgabe ist es?", "Which task is it?"), ("send(sum(data))", "Erst zusammenzählen, dann abschicken.", "First add up, then send."),
         ("send(data[::-1])", "Bleibt nur noch reverse: der Text rückwärts.", "Only reverse is left: the text backwards.")],
        BEACONS, names=("receive", "send"), forms=("unpack", "if")),
    Mission(
        "nothing",
        ("Ist schon etwas da?", "Is there anything yet?"),
        ("Manchmal rauscht es nur. Dann hat die Boje noch kein Signal. Lass dein Programm nachsehen und dir sagen, ob schon eins da ist.", "Sometimes there is only "
                                                                                                                      "static. Then the buoy has "
                                                                                                                      "no signal yet. Let your "
                                                                                                                      "program check and tell you "
                                                                                                                      "whether there is one."),
        [("Merk dir zuerst die Antwort der Boje in einer Variable, zum Beispiel signal. Dann fragst du mit if.", "First remember the answer of the buoy in a variable, for example signal. Then ask with if."),
         ("Die Frage lautet wörtlich: Ist signal nichts? Auf Python: signal is None", "Literally, the question is: is the signal nothing? In Python: signal is None")],
        'signal = receive()\nif signal is None:\n    print("Zzz")\nelse:\n    print("Signal!")',
        [P("none", ("None: nichts", "None: nothing"),
           ("Gibt es keine Antwort, bekommst du None. Das heißt „nichts“ und ist etwas anderes als die Zahl 0.", "If there is no answer, you get None. It means “nothing” and is not the same as the number 0."),
           ("‹Name› = ‹Frage›\nif ‹Name› is None:\n    ‹es war nichts da›\nelse:\n    ‹hier kannst du es benutzen›",
            "‹name› = ‹question›\nif ‹name› is None:\n    ‹there was nothing›\nelse:\n    ‹here you can use it›"),
           ("Merk dir die Antwort erst und frag dann. So musst du die Boje nicht zweimal fragen. Versuchst du, None auszupacken, gibt es eine Fehlermeldung. Diese Frage schützt dich davor.",
            "Remember the answer first, then ask. That way you don't have to ask the buoy twice. If you try to unpack None, you get an error. This question protects you from that."),
           ("Hol das Netz ein. Ist nichts drin, versuch es später noch einmal.", "Pull in the net. If there is nothing in it, try again later."))],
        [("signal = receive()", "Holt die Antwort genau einmal.", "Fetches the answer exactly once."), ("if signal is None:", "Noch nichts da.", "Nothing there yet."), ("else:", "Jetzt ist es sicher, das Signal auszupacken.", "Now it is safe to unpack the signal.")],
        BEACONS, names=("receive", "print"), forms=("if", "none")),
    Mission(
        "nonstop",
        ("Löse Rätsel ohne Pause", "Solve puzzles non-stop"),
        ("Der Funkraum ist rund um die Uhr besetzt. Dein Programm soll allein ein Rätsel nach dem anderen lösen, ohne dass du es neu starten musst.", "The radio room is staffed around the "
                                                                                                            "clock. Your program should solve one "
                                                                                                            "puzzle after another on its own, "
                                                                                                            "without you having to restart it."),
        [("Du hast schon beide Teile: nachsehen, ob etwas da ist, und ein Rätsel lösen. Das Lösen gehört in den else-Teil.", "You already have both parts: checking whether something is there, and solving a puzzle. The solving belongs in the else part."),
         ("Ganz außen kommt while True:. Ist nichts da, warte eine halbe Sekunde. Dann fragt die nächste Runde wieder.", "while True: goes on the very outside. If there is nothing, wait for half a second. Then the next round asks again."),
         ("Nach dem else stehen eingerückt: auspacken, dann if, elif und else für die drei Aufgaben. Das Bauen der Boje steht über der Schleife.",
          "After the else, indented: unpack, then if, elif and else for the three tasks. Building the buoy goes above the loop.")],
        NONSTOP,
        [P("", ("An alle Fälle denken", "Thinking of every case"),
           ("Ein Programm, das lange allein laufen soll, muss mit allem klarkommen, was passieren kann.", "A program that is supposed to run on its own for a long time has to cope with everything that can happen."),
           None,
           ("Geh es im Kopf durch: Was, wenn noch kein Signal da ist? Was, wenn eine andere Aufgabe kommt? Was passiert nach dem Abschicken? Hast du auf jede Frage eine Zeile, läuft es von allein.",
            "Go through it in your head: what if there is no signal yet? What if a different task comes? What happens after sending? If you have a line for every question, it runs by itself."),
           ("Das Versorgungsboot kommt mal früher, mal später, mal gar nicht. Der Plan muss jedes Mal passen.", "The supply boat comes early, late or not "
                                                                                                         "at all. The plan has to work every time."))],
        [("build(Thing.BEACON)", "Nur einmal, deshalb über der Schleife.", "Only once, so it goes above the loop."), ("while True:", "Ab hier läuft es allein.", "From here on it runs by itself."),
         ("if signal is None:", "Fall 1: noch nichts da.", "Case 1: nothing there yet."), ("else:", "Fall 2: auspacken und lösen, wie du es schon kennst.", "Case 2: unpack and solve, just as you know it.")],
        PLANNING, rate={"data": 20}),
    Mission(
        "return",
        ("Ein Befehl, der antwortet", "A command that answers"),
        ("Frage und Antwort, wie über Funk: Erfinde einen Befehl, der eine Zahl bekommt und das Doppelte als Antwort zurückgibt. Zeig eine Antwort "
         "an.", "Question and answer, just "
                                                                                                                       "like over the radio: "
                                                                                                                       "invent a command that "
                                                                                                                       "takes a number and answers "
                                                                                                                       "with twice as much. Show "
                                                                                                                       "one answer."),
        [("In dem Befehl steht nur eine einzige Zeile. Sie beginnt mit return, dann kommt die Rechnung.", "There is only a single line inside the command. It begins with return, followed by the calculation."),
         ("Darunter setzt du deinen Befehl in die Klammern von print(), so wie du es mit count() gemacht hast.", "Below that, put your command inside the brackets of print(), just like you did with count().")],
        "def double(number):\n    return number * 2\n\nprint(double(4))",
        [P("return", ("return: eine Antwort geben", "return: giving an answer"),
           ("count() gibt dir eine Zahl zurück. Das können deine eigenen Befehle auch: Was hinter return steht, ist ihre Antwort.", "count() gives you a number. Your own commands can do that, too: whatever comes after return is their answer."),
           ("def ‹befehl›(‹angabe›):\n    return ‹Antwort›\n\nprint(‹befehl›(‹Wert›))", "def ‹command›(‹input›):\n    return ‹answer›\n\nprint(‹command›(‹value›))"),
           ("return beendet den Befehl sofort, was darunter steht, läuft nicht mehr. Der Unterschied zu print(): print() zeigt dir etwas, return gibt es an dein Programm weiter.",
            "return ends the command at once, anything below it no longer runs. The difference to print(): print() shows you something, return passes it on to your program."),
           ("Frag die Leitstelle nach dem Kurs. Sie antwortet dir, statt selbst loszufahren.", "Ask control for the course. They answer you "
                                                                                               "instead of going there themselves."))],
        [("def double(number):", "Bekommt eine Zahl.", "Takes a number."), ("return number * 2", "Und gibt das Doppelte zurück.", "And gives back twice as much."),
         ("print(double(4))", "An dieser Stelle steht danach die Antwort, also 8.", "The answer then stands in this place, which is 8.")],
        DEFINING, names=("print",), forms=("parameter", "return")),
    Mission(
        "two_tasks",
        ("Ein Befehl, zwei Aufgaben", "One command, two tasks"),
        ("Vorübung für den Funkraum: Erfinde einen Befehl mit dem Namen solve. Er bekommt den Namen der Aufgabe und eine Liste mit Zahlen. Bei \"sum\" antwortet er mit der Summe, bei \"max\" mit der größten Zahl. Probier ihn gleich aus: Die Drohne soll so viele Felder nach Norden fahren, wie er auf \"max\" und [1, 3, 2] antwortet.",
         "Practice for the radio room: invent a command called solve. It gets the name of the task and a list of numbers. For \"sum\" it answers with the total, for \"max\" with the biggest number. Try it out right away: let the drone move north as many squares as it answers to \"max\" and [1, 3, 2]."),
        [("Der Befehl hat zwei Angaben, zum Beispiel task und data. In task steht der Name, in data stehen die Zahlen.", "The command has two values, for example task and data. The name is in task, the numbers are in data."),
         ("Für jede Aufgabe ein if und darunter ein return. Zusammenzählen kann sum(), die größte Zahl findet max(), wie an der Boje.", "For every task an if, with a return below it. sum() adds up and max() finds the biggest number, just like at the buoy."),
         ("Die Antwort ist eine Zahl, und eine Zahl darf in range() stehen. Dein Befehl kommt also mitsamt seinen Angaben zwischen die Klammern.", "The answer is a number, and a number may stand in range(). So your command goes between the brackets, together with its values.")],
        'def solve(task, data):\n    if task == "sum":\n        return sum(data)\n    if task == "max":\n        return max(data)\n\nfor i in range(solve("max", [1, 3, 2])):\n    move(North)',
        [P("", ("Ein Befehl, der sich auskennt", "A command that knows its way around"),
           ("Ein Befehl darf erst fragen, was zu tun ist, und dann passend antworten.", "A command may first ask what to do and then give the right answer."),
           ('def ‹lösen›(‹aufgabe›, ‹daten›):\n    if ‹aufgabe› == "‹ein Name›":\n        return ‹Antwort darauf›\n    if ‹aufgabe› == "‹anderer Name›":\n        return ‹andere Antwort›',
            'def ‹solve›(‹task›, ‹data›):\n    if ‹task› == "‹a name›":\n        return ‹answer to it›\n    if ‹task› == "‹another name›":\n        return ‹other answer›'),
           ("Hier brauchst du kein elif: Passt der erste Fall, ist der Befehl mit return schon fertig. Passt gar keiner, kommt None zurück.", "You don't need elif here: if the first case fits, return already ends the command. If none fits, you get None."),
           ("Die Kombüse: Auf dem Zettel steht „Suppe“ oder „Tee“, und du bekommst das Richtige.", "The galley: the note says “soup” or “tea”, and you get the right thing."))],
        [("def solve(task, data):", "Was ist zu tun, und womit?", "What is to be done, and with what?"), ('if task == "sum":', "Gefragt ist die Summe.", "The total is wanted."), ("return max(data)", "Hierher kommt er nur, wenn die größte Zahl gefragt ist.", "It only gets here if the biggest number is wanted.")],
        DEFINING, bench=('solve("sum", [1, 2, 3]) -> 6', 'solve("max", [4, 9, 2]) -> 9', 'solve("sum", [10, -4]) -> 6', 'solve("max", [-3, -8]) -> -3')),
    Mission(
        "solve",
        ("Ein Befehl, der Rätsel löst", "A command that solves puzzles"),
        ("Ordnung im Funkraum! Räum dein Rätselprogramm auf: Ein eigener Befehl bekommt die Aufgabe und die Daten und gibt die Antwort zurück. "
         "Abgeschickt wird sie woanders.",
         "Order in the radio room! Tidy up your puzzle program: a command of its own takes the task and the data and returns the answer. Sending "
         "it happens elsewhere."),
        [("Dein Befehl solve() aus der letzten Mission kann „sum“ und „max“ schon. Es fehlt nur noch „reverse“, also eine dritte Frage mit return.",
          "Your command solve() from the last mission already knows “sum” and “max”. Only “reverse” is missing, so a third question with return."),
         ("In deiner Schleife schrumpft der ganze lange Teil auf eine Zeile: Abschicken, und in den Klammern dein neuer Befehl mit task und data.",
          "In your loop the whole long part shrinks to one line: send, with your new command, task and data inside the brackets.")],
        f"{solve(1)[1]}\n{ANSWER[1]}\nbuild(Thing.BEACON)\nwhile True:\n    answer()",
        [P("", ("Warum aufräumen?", "Why tidy up?"),
           ("Bald gibt es neue Rätsel. Dann musst du nur diesen einen Befehl um zwei Zeilen erweitern, der Rest bleibt, wie er ist.",
            "There will be new puzzles soon. Then you only have to add two lines to this one command, and everything else stays as it is."),
           ("def ‹lösen›(‹aufgabe›, ‹daten›):\n    ‹für jede Aufgabe eine Antwort›\n\ndef ‹antworten›():\n    ‹nachsehen, ob ein Rätsel da ist›\n    ‹abschicken›(‹lösen›(‹aufgabe›, ‹daten›))",
            "def ‹solve›(‹task›, ‹data›):\n    ‹an answer for every task›\n\ndef ‹reply›():\n    ‹check whether there is a puzzle›\n    ‹send›(‹solve›(‹task›, ‹data›))"),
           ("Pack auch das Nachsehen und Abschicken in einen Befehl, dann kannst du ihn bald an jeder Boje benutzen.",
            "Put the checking and sending into a command as well, then you can soon use it at every buoy."),
           ("Der Funkraum: Du reichst den Zettel hinein und bekommst die Lösung heraus.", "The radio room: you hand in the note and get the solution "
                                                                                        "back."))],
        [*solve(1)[3], *ANSWER[3], ("build(Thing.BEACON)", "Falls noch keine Boje dasteht.", "In case there is no buoy yet."), ("answer()", "Immer wieder nachsehen und antworten.", "Keep checking and answering.")],
        FUNCTIONS_2, names=("receive", "send"), forms=("parameter", "return", "unpack")),
    Mission(
        "buoy_row",
        ("Eine Reihe aus Bojen", "A row of buoys"),
        ("Notiert: Eine einzelne Boje braucht 6 Sekunden für jedes neue Signal. Finde einen Weg, viel mehr Rätsel pro Minute zu lösen.", "Noted: a single "
                                                                                                                                "buoy needs 6 "
                                                                                                                                "seconds for every "
                                                                                                                                "new signal. Find "
                                                                                                                                "a way to solve "
                                                                                                                                "many more puzzles "
                                                                                                                                "per minute."),
        [("Das ist dieselbe Idee wie bei den zehn Bohrern: mehrere aufstellen und reihum abfahren.", "This is the same idea as with the ten drills: set up several and do the rounds."),
         ("Stell in jede Zeile der ersten Spalte eine Boje. Dafür brauchst du eine Schleife über alle Zeilen und deinen Befehl zum Fahren.",
          "Put a buoy in every row of the first column. For that you need a loop over all rows and your command for travelling."),
         ("An jedem Feld: Steht hier noch keine Boje (look und !=), mach das Feld frei und bau eine. Ruf dann deinen Befehl auf, der ein Rätsel löst. Jede Boje kostet 60 Erz und 40 Kristalle.",
          "At every tile: if there is no buoy yet (look and !=), clear the tile and build one. Then call your command that solves a puzzle. Every buoy costs 60 ore and 40 crystals.")],
        SOLUTIONS["buoy_row"],
        [P("", ("Gute Ideen wiederverwenden", "Reusing good ideas"),
           ("Beim Programmieren begegnen dir immer wieder dieselben Probleme in neuer Verkleidung. Frag dich: Wo hatte ich so etwas schon einmal?",
            "When programming you keep meeting the same problems in new disguises. Ask yourself: where have I had something like this before?"),
           None,
           ("Etwas braucht Zeit, und du stehst herum? Bei den Bohrern hast du viele davon aufgestellt. Das Programm von damals kannst du fast abschreiben und nur austauschen, was an jedem Feld passiert.",
            "Something takes time and you are standing around? With the drills you set up many of them. You can almost copy that program and only exchange what happens at each tile."),
           ("Wer einen Knoten kann, lernt den nächsten schneller.", "If you can tie one knot, you learn the next one faster."))],
        NOTES["buoy_row"],
        SIGNALS, rate={"data": 70}),
    Mission(
        "sonar",
        ("Kaufe das Sonar", "Buy the sonar"),
        ("Irgendwo da draußen liegt die Ausrüstung der Meridian. Mit dem Sonar findest du die Wracks, in denen wertvolle Relikte liegen.", "The Meridian’s equipment is somewhere out there. The sonar helps you find "
                                                                        "the wrecks that hold valuable relics."),
        [("Nimm dein großes Programm, mit dem du die Funkboje gekauft hast. Es fehlt nur ein Fall: Wenn Knollen, Erz und Kristalle reichen, hol Daten.",
          "Take your big program that you used to buy the radio buoy. Only one case is missing: if there are enough nodules, ore and crystals, get data."),
         ("Kopiere deine Befehle für die Bojen dazu. Die Grenze für Kristalle muss jetzt höher liegen, denn das Sonar kostet 2.000 davon. Die zweite Stufe „Resonanz“ verdoppelt sie.",
          "Copy your commands for the buoys into it. The limit for crystals has to be higher now, because the sonar costs 2,000 of them. Level two of “Resonance” doubles them.")],
        SOLUTIONS["sonar"],
        [P("", ("Zwei große Programme verbinden", "Joining two big programs"),
           ("Ist ein Programm sauber in Befehle zerlegt, lässt es sich leicht erweitern: neue Befehle dazukopieren, im Hauptprogramm einen Fall ergänzen, fertig.",
            "If a program is neatly split into commands, it is easy to extend: copy the new commands into it, add a case to the main program, done."),
           None,
           ("Kommt derselbe Befehl in beiden Programmen vor, zum Beispiel go oder clear, brauchst du ihn nur einmal. Achte darauf, dass alle Anleitungen mit def über dem Hauptprogramm stehen. Die Bojen "
            "stehen in Spalte 0. Lass deine anderen Befehle also erst bei Spalte 1 anfangen.",
            "If the same command is in both programs, for example go or clear, you only need it once. Make sure that all instructions with def are above the main program. The buoys are in column 0. So let "
            "your other commands start at column 1."),
           ("Zwei Werkzeugkisten in eine räumen. Den zweiten Hammer brauchst du nicht.", "Put two toolboxes into one. You don’t need the second "
                                                                                         "hammer."))],
        NOTES["sonar"],
        SIGNALS, upgrade="sonar"),
    # --------------------------------------------------------------------- Wracks
    Mission(
        "ping",
        ("Horch in die Tiefe", "Listen to the deep"),
        ("Maschinen aus, Ohren auf. Lass dir anzeigen, wie weit das nächste Wrack entfernt ist.", "Engines off, ears open. Show how far away the nearest wreck is."),
        [("Eine Zeile reicht: die Frage in den Klammern von print().", "One line is enough: the question inside the brackets of print()."),
         ("Fahr danach ein Feld weiter und starte es noch einmal. Die Zahl ändert sich.", "Then move one tile and run it again. The number changes.")],
        "print(sonar())",
        [P("sonar", ("sonar(): wie weit ist es?", "sonar(): how far is it?"),
           ("Sagt dir, wie viele Schritte das Wrack entfernt ist, aber nicht, in welcher Richtung.", "Tells you how many steps away the wreck is, but not in which direction."),
           "sonar()",
           ("Die Klammern bleiben leer. Bei 0 stehst du genau darüber. Es gibt immer irgendwo ein Wrack.", "The brackets stay empty. At 0 you are right above it. There always is a wreck somewhere."),
           ("Wie Topfschlagen im Dunkeln: Du hörst nur, wie nah du bist.", "Like the children’s game where you only hear how close you are."))],
        [("print(sonar())", "Die Zahl der Schritte bis zum Wrack.", "The number of steps to the wreck.")],
        SONAR, names=("sonar", "print")),
    Mission(
        "warmer",
        ("Wärmer oder kälter?", "Warmer or colder?"),
        ("Kommst du näher oder nicht? Merk dir die Entfernung, fahr ein Feld und lass dir sagen, ob du dem Wrack näher gekommen bist.", "Are you getting closer or not? "
                                                                                                            "Remember the distance, move one tile "
                                                                                                            "and let the program tell you whether "
                                                                                                            "you have come closer to the wreck."),
        [("Das ist wieder „vorher und nachher vergleichen“, diesmal mit der Entfernung.", "This is “comparing before and after” again, this time with the distance."),
         ("Nach dem Fahren misst du neu und vergleichst mit if: Ist die neue Zahl kleiner als die gemerkte?", "After moving, measure again and compare with if: is the new number smaller than the remembered one?")],
        'before = sonar()\nmove(North)\nif sonar() < before:\n    print("Warmer!")\nelse:\n    print("Colder")',
        [P("", ("Eine Richtung testen", "Testing a direction"),
           ("Das Sonar verrät die Richtung nicht direkt. Aber du kannst sie herausfinden: einen Schritt machen und schauen, ob die Zahl kleiner wird.",
            "The sonar does not tell you the direction. But you can find it out: take a step and see if the number gets smaller."),
           ("‹vorher› = ‹messen›\n‹etwas ändern›\nif ‹messen› < ‹vorher›:\n    ‹es ist weniger geworden›\nelse:\n    ‹es ist nicht weniger geworden›",
            "‹before› = ‹measure›\n‹change something›\nif ‹measure› < ‹before›:\n    ‹it became less›\nelse:\n    ‹it did not become less›"),
           ("Du kennst alle Teile schon: merken, fahren, vergleichen. Neu ist nur, wozu du sie benutzt. Steht die Drohne am Rand, bleibt die Zahl gleich. Das zählt hier als „kälter“.",
            "You already know all the parts: remember, travel, compare. The only new thing is what you use them for. If the drone is at the edge, the number stays the same. That counts as “colder” here."),
           ("Dreh am Funkgerät. Rauscht es weniger? Dann war es die richtige Richtung.", "Turn the dial on the radio. Is there less static? Then "
                                                                                          "it was the right direction."))],
        [("before = sonar()", "Die alte Entfernung.", "The old distance."), ("move(North)", "Ein Schritt zur Probe.", "One step to try."), ("if sonar() < before:", "Neue Zahl kleiner als die alte?", "Is the new number smaller than the old one?")],
        SONAR, names=("sonar", "move"), forms=("variable", "compare", "if")),
    Mission(
        "wreck",
        ("Finde ein Wrack", "Find a wreck"),
        ("Bergung: Fahr das ganze Gebiet ab. Steht die Drohne genau über dem Wrack, soll sie das Relikt bergen.", "Salvage work: visit the whole area. When "
                                                                                                         "the drone is right above the wreck, it "
                                                                                                         "should recover the relic."),
        [("Du hast schon ein Programm, das jedes Feld besucht. Statt einzusammeln, fragst du dort jetzt das Sonar.", "You already have a program that visits every tile. Instead of collecting, ask the sonar there."),
         ("Ist die Entfernung gleich 0, bist du da. Dann kommt salvage, mit leeren Klammern.", "If the distance equals 0, you are there. Then comes salvage, with empty brackets.")],
        f"{GO[1]}\nfor x in range(get_size()):\n    for y in range(get_size()):\n        go(x, y)\n        if sonar() == 0:\n            salvage()",
        [P("salvage", ("salvage(): bergen", "salvage(): recover"),
           ("Holt das Relikt aus dem Wrack nach oben. Das klappt nur, wenn die Drohne genau darüber steht.", "Brings the relic up from the wreck. This only works if the drone is right above it."),
           "salvage()",
           ("Danach taucht irgendwo ein neues Wrack auf. Alle Felder abzusuchen ist nicht schlau, aber einfach, und es klappt immer. Oft ist das der beste Anfang. Schneller machst du es in der übernächsten Mission.",
            "After that a new wreck appears somewhere. Searching all tiles is not clever, but it is simple and it always works. That is often the best way to start. You will make it faster two missions from now."),
           ("Schlüssel verloren: Erst in jeder Koje nachsehen, dann nachdenken.", "Lost your keys: first check every bunk, then think."))],
        [known(GO), ("for x in range(get_size()):", "Alle Felder, wie beim Sammeln.", "All tiles, just like collecting."), ("if sonar() == 0:", "Genau darüber?", "Right above it?"), ("salvage()", "Dann heraufholen.", "Then bring it up.")],
        SONAR, names=("sonar", "salvage", "move"), forms=("if",)),
    Mission(
        "stop_early",
        ("Hör rechtzeitig auf", "Stop in time"),
        ("Erfinde einen Suchbefehl, der in eine Richtung fährt, solange es wärmer wird. Wird es kälter, soll er einen Schritt zurückfahren und "
         "sofort aufhören. Er bekommt zwei Angaben: die Richtung hin und die zurück.",
         "Invent a search command that travels in one direction as long as it gets warmer. If it gets colder, it should take one step back and "
         "stop at once. It takes two values: the direction to go and the one back."),
        [("Vor der Schleife merkst du dir die Entfernung. Die Schleife fährt mit while, solange es geht, in die erste Richtung.", "Remember the distance before the loop. The loop travels with while, as long as possible, in the first direction."),
         ("In der Schleife: Ist die neue Entfernung größer als die gemerkte, fahr in die zweite Richtung und hör mit return auf. Sonst merk dir die neue Entfernung.",
          "Inside the loop: if the new distance is greater than the remembered one, travel in the second direction and stop with return. Otherwise remember the new distance.")],
        f"{SEARCH[1]}\nsearch(North, South)",
        [P("early", ("return: sofort aufhören", "return: stop at once"),
           ("return kennst du für Antworten. Es kann auch allein stehen. Dann gibt es keine Antwort, aber der Befehl ist auf der Stelle zu Ende, mitten in jeder Schleife.",
            "You know return for giving answers. It can also stand alone. Then there is no answer, but the command ends on the spot, even in the middle of a loop."),
           ("def ‹befehl›():\n    while ‹geht es weiter?›:\n        if ‹reicht es?›:\n            return\n        ‹weitermachen›", "def ‹command›():\n    while ‹can I go on?›:\n        if ‹is it enough?›:\n            return\n        ‹carry on›"),
           ("Es steht fast immer in einem if, sonst wäre ja jedes Mal sofort Schluss. Auch eine Richtung wie North kannst du als Angabe übergeben. Der Name in der def-Zeile steht dann für diese Richtung.",
            "It almost always goes inside an if, otherwise it would always end right away. You can also pass a direction like North as a value. The name in the def line then stands for that direction."),
           ("Such die Karte in den Schubladen. Hast du sie gefunden, hör auf zu suchen.", "Look for the map in the drawers. Once you have found it, stop "
                                                                                    "looking."))],
        [*SEARCH[3], ("search(North, South)", "Erst einmal nur nach oben testen.", "Only test going up for now.")],
        FUNCTIONS_2, names=("sonar",), forms=("early", "parameter", "compare")),
    Mission(
        "hunt",
        ("Finde Wracks schneller", "Find wrecks faster"),
        ("Jedes Feld einzeln abzusuchen dauert die halbe Nacht. Benutz das Sonar schlau und birg genug Relikte pro Minute.", "Searching every single tile takes "
                                                                                                               "half the night. Use the sonar "
                                                                                                               "cleverly and recover enough relics "
                                                                                                               "per minute."),
        [("Mit deinem Befehl aus der letzten Mission findest du heraus, wie weit es in eine Richtung stimmt. Was passiert, wenn du alle vier Richtungen nacheinander machst?",
          "Your command from the last mission finds out how far one direction is right. What happens if you do all four directions, one after the other?"),
         ("Nach oben und unten stimmt die Zeile, nach rechts und links auch die Spalte. Dann steht die Drohne genau über dem Wrack.", "After up and down the row is right, after right and left the column is, too. Then the drone is right above the wreck."),
         ("Mach daraus einen Befehl: viermal suchen, dann bergen. Den rufst du in einer Endlosschleife auf.", "Turn this into a command: search four times, then recover. Call it in an endless loop.")],
        SOLUTIONS["hunt"],
        [P("", ("Nutze, was du weißt", "Use what you know"),
           ("Wer alle Felder absucht, wirft Wissen weg: Das Sonar sagt bei jedem Schritt, ob es die richtige Richtung war. Schnelle Programme nutzen jede Information, die sie bekommen.",
            "Searching every tile throws away knowledge: with every step the sonar tells you whether it was the right direction. Fast programs use every bit of information they get."),
           None,
           ("Nimm Papier und male ein kleines Gitter mit einem Wrack. Geh den Weg mit dem Finger ab und schreib die Entfernungen dazu. So siehst du, wann du umdrehen musst. Auch Profis denken oft auf Papier.",
            "Take some paper and draw a small grid with a wreck. Follow the path with your finger and write down the distances. That shows you when to turn around. Professionals often think on paper, too."),
           ("Eine Zahl erraten: Auf „größer“ oder „kleiner“ hören ist schneller als alle aufzuzählen.", "Guessing a number: listening to “higher” or “lower” is faster than trying them all."))],
        NOTES["hunt"],
        SONAR, rate={"relic": lambda w: 24.5 * w.speed}),
    # --------------------------------------------------------------------- Vorausplanen
    Mission(
        "directions",
        ("Eine Liste durchgehen", "Go through a list"),
        ("Fahr einmal im Kreis ums Boot: hoch, rechts, runter, links. Schreib die vier Richtungen in eine Liste und lass eine Schleife sie "
         "durchgehen.",
         "Travel once around the boat: up, right, down, left. Write the four directions into a list and let a loop go through it."),
        [("Statt range steht in der for-Zeile diesmal die Liste in eckigen Klammern.", "Instead of range, the for line contains the list in square brackets this time."),
         ("Nenn die Variable direction. In jeder Runde steckt darin die nächste Richtung, also fährst du mit move(direction).", "Call the variable direction. In every round it holds the next direction, so you travel with move(direction).")],
        "for direction in [North, East, South, West]:\n    collect()\n    move(direction)",
        [P("each", ("for mit einer Liste", "for with a list"),
           ("for kann mehr als zählen. Gibst du ihm eine Liste, nimmt es in jeder Runde den nächsten Wert daraus und legt ihn in die Variable.",
            "for can do more than count. Give it a list, and in every round it takes the next value and puts it into the variable."),
           ("for ‹name› in [‹erster Wert›, ‹zweiter Wert›, ‹dritter Wert›]:\n    ‹etwas mit dem Namen tun›", "for ‹name› in [‹first value›, ‹second value›, ‹third value›]:\n    ‹do something with the name›"),
           ("So viele Werte, so viele Runden. Schreib den Namen überall dort hin, wo sonst der Wert stehen würde. In der ersten Runde heißt move(‹name›) dann move(North), in der zweiten move(East).",
            "As many values, as many rounds. Write the name wherever the value would go. In the first round move(‹name›) then means move(North), in the second move(East)."),
           ("Für alle auf der Mannschaftsliste: Kleb ein Namensschild an die Koje.", "For everyone on the crew list: put a name tag on the bunk."))],
        [("for direction in [North, East, South, West]:", "Vier Werte, also vier Runden.", "Four values, so four rounds."), ("move(direction)", "Fährt in die Richtung, die gerade dran ist.", "Travels in the direction whose turn it is.")],
        LISTS, looped=("move",), forms=("list", "each")),
    Mission(
        "pairs",
        ("Immer zwei zusammen", "Always two together"),
        ("Für den Aufstieg brauchst du einen Plan. Schreib einen Einkaufszettel: eine Liste mit zwei Einträgen, jeder aus einem Upgrade und einer "
         "Stufe. Lass eine Schleife ihn vorlesen.",
         "Surfacing calls for a plan. Write a shopping list: a list with two entries, each made of an upgrade and a level. Let a loop read it "
         "out."),
        [("Jeder Eintrag steht in runden Klammern: erst das Upgrade, dann ein Komma, dann die Stufe.", "Every entry goes in round brackets: first the upgrade, then a comma, then the level."),
         ("In der for-Zeile stehen zwei Namen mit Komma, wie beim Auspacken eines Signals. Darunter zeigst du beide mit einem einzigen print() an, auch mit Komma.",
          "The for line has two names with a comma, just like unpacking a signal. Below it, show both with a single print(), also with a comma.")],
        "for upgrade, level in [(Upgrade.SPEED, 5), (Upgrade.DRILLS, 3)]:\n    print(upgrade, level)",
        [P("pairs", ("Paare in einer Liste", "Pairs in a list"),
           ("Manchmal gehören zwei Dinge zusammen. Runde Klammern machen daraus ein Paar, und die Schleife packt in jeder Runde eins aus.",
            "Sometimes two things belong together. Round brackets turn them into a pair, and the loop unpacks one in every round."),
           ("for ‹erstes›, ‹zweites› in [(‹a›, ‹b›), (‹c›, ‹d›)]:\n    print(‹erstes›, ‹zweites›)", "for ‹first›, ‹second› in [(‹a›, ‹b›), (‹c›, ‹d›)]:\n    print(‹first›, ‹second›)"),
           ("In der ersten Runde bekommst du a und b, in der zweiten c und d. print() zeigt mehrere Dinge an, wenn du Kommas dazwischen setzt. Es dürfen auch drei Dinge zusammengehören, dann brauchst du drei Namen.",
            "In the first round you get a and b, in the second c and d. print() shows several things if you put commas between them. Three things can belong together as well, then you need three names."),
           ("Tee, 2 Dosen. Schrauben, 10 Stück. Lies mir vor, was und wie viel.", "Tea, 2 tins. Screws, 10 pieces. Read out what and how much."))],
        [("for upgrade, level in [(Upgrade.SPEED, 5), (Upgrade.DRILLS, 3)]:", "Zwei Paare, also zwei Runden.", "Two pairs, so two rounds."), ("print(upgrade, level)", "Zeigt beide Teile des Paares.", "Shows both parts of the pair.")],
        LISTS, names=("print",), forms=("pairs",)),
    Mission(
        "cost",
        ("Was kostet das?", "What does it cost?"),
        ("In der Meridian stehen noch Drohnen. Lass dein Programm nachschlagen, welche Rohstoffe die Flotte kostet und wie viel davon. Zeig alles "
         "an.", "There are more drones inside "
                                                                                                                   "the Meridian. Let your program "
                                                                                                                   "look up which resources the "
                                                                                                                   "fleet costs and how much of "
                                                                                                                   "each. Show everything."),
        [("Das ist fast dieselbe Schleife wie eben. Statt der Liste steht dort die Frage nach den Kosten.", "It is almost the same loop as before. Instead of the list, it contains the question for the cost."),
         ("Die Flotte heißt Upgrade.FLEET. Hinter die Klammer kommt noch .items() und dann der Doppelpunkt.", "The fleet is called Upgrade.FLEET. After the bracket comes .items() and then the colon.")],
        "for item, amount in get_cost(Upgrade.FLEET).items():\n    print(item, amount)",
        [P("get_cost items", ("get_cost() und .items(): die Preisliste", "get_cost() and .items(): the price list"),
           ("get_cost() schlägt nach, was die nächste Stufe eines Upgrades kostet. Die Antwort ist eine kleine Tabelle: zu jedem Rohstoff eine Zahl.",
            "get_cost() looks up what the next level of an upgrade costs. The answer is a small table: a number for every resource."),
           ("for ‹was›, ‹wie viel› in get_cost(Upgrade.‹NAME›).items():\n    ‹für jede Zeile der Tabelle›", "for ‹what›, ‹how much› in get_cost(Upgrade.‹NAME›).items():\n    ‹for every line of the table›"),
           ("So eine Tabelle heißt in Python Dictionary, also Wörterbuch. Mit .items() gehst du sie Zeile für Zeile durch und bekommst jedes Mal ein Paar.",
            "In Python a table like this is called a dictionary. With .items() you go through it line by line and get a pair each time."),
           ("Der Speiseplan in der Kombüse: Lies mir jedes Gericht mit seinem Preis vor.", "The menu in the galley: read out every dish with its price."))],
        [("for item, amount in get_cost(Upgrade.FLEET).items():", "Jede Runde ein Rohstoff und seine Menge.", "One resource and its amount per round."), ("print(item, amount)", "Zum Beispiel: Daten, 250.", "For example: data, 250.")],
        SHOPPING, names=("get_cost", "items", "print"), forms=("pairs",)),
    Mission(
        "supply",
        ("Sammle, bis es reicht", "Gather until there is enough"),
        ("Bestellung an die Drohne: Erfinde einen Befehl, dem man sagt, welchen Rohstoff man will und wie viel davon. Er sammelt so lange ein, bis "
         "so viel da ist. Probier ihn mit Knollen aus.",
         "An order for the drone: invent a command that is told which resource you want and how much of it. It keeps collecting until there is "
         "that much. Try it with nodules."),
        [("Zwei Angaben in der def-Zeile, zum Beispiel item und amount. Darunter eine while-Schleife: solange davon weniger als amount da ist.",
          "Two values in the def line, for example item and amount. Below it a while loop: as long as there is less than amount of it."),
         ("In der Schleife steht nur das Einsammeln. Zum Ausprobieren verlangst du 5 Knollen mehr, als du gerade hast: erst zählen, dann + 5.",
          "The loop only contains the collecting. To try it out, ask for 5 nodules more than you have right now: count, then + 5.")],
        "def get(item, amount):\n    while count(item) < amount:\n        collect()\n\nget(Item.NODULE, count(Item.NODULE) + 5)",
        [P("", ("Sag, was du willst, nicht wie", "Say what you want, not how"),
           ("Mit so einem Befehl denkst du nicht mehr an Runden und Wege. Du sagst nur noch: Besorg mir 500 davon. Um das Wie kümmert er sich.",
            "With a command like this you no longer think about rounds and paths. You just say: get me 500 of it. It takes care of the how."),
           ("def ‹besorgen›(‹was›, ‹wie viel›):\n    while count(‹was›) < ‹wie viel›:\n        ‹etwas tun, das davon mehr bringt›", "def ‹get›(‹what›, ‹how much›):\n    while count(‹what›) < ‹how much›:\n        ‹do something that gets more of it›"),
           ("Auch Rohstoffe wie Item.NODULE kannst du als Angabe übergeben. Vorsicht: Diese kleine Fassung kann nur Knollen. Verlangst du Erz, hört sie nie auf. Gleich bringst du ihr mehr bei.",
            "You can also pass resources like Item.NODULE as a value. Careful: this small version can only get nodules. If you ask for ore, it never stops. You will teach it more in a moment."),
           ("„Bring mir drei Dosen Bohnen.“ In welchem Regal sie stehen, ist dir egal.", "“Bring me three tins of beans.” You don’t care which shelf they are on."))],
        [("def get(item, amount):", "Was und wie viel.", "What and how much."), ("while count(item) < amount:", "Noch nicht genug? Weiter.", "Not enough yet? Carry on."),
         ("get(Item.NODULE, count(Item.NODULE) + 5)", "Fünf mehr als jetzt, damit es auch etwas zu tun gibt.", "Five more than now, so that there is something to do.")],
        SHOPPING, names=("count", "collect"), looped=("count",), forms=("parameter", "until")),
    Mission(
        "countdown",
        ("Ein Befehl ruft sich selbst", "A command calls itself"),
        ("Drei, zwei, eins, auftauchen! Schreib den Countdown ganz ohne Schleife: Dein Befehl zeigt eine Zahl an und ruft sich dann selbst mit der "
         "nächstkleineren auf, bis er bei 0 ist.",
         "Three, two, one, surface! Write the countdown without any loop: your command shows a number and then calls itself with the next smaller "
         "one, until it reaches 0."),
        [("Der Befehl hat drei Zeilen: Zahl anzeigen, fragen, ob sie noch größer als 0 ist, und wenn ja, sich selbst aufrufen.", "The command has three lines: show the number, ask whether it is still greater than 0, and if so, call itself."),
         ("Beim Aufrufen gibst du die Zahl minus 1 mit. Ohne Einrückung darunter startest du ihn mit 3.", "When calling itself, pass the number minus 1. Below, without indentation, start it with 3.")],
        "def countdown(number):\n    print(number)\n    if number > 0:\n        countdown(number - 1)\n\ncountdown(3)",
        [P("recursion", ("Rekursion", "Recursion"),
           ("Ein Befehl darf andere Befehle aufrufen, also auch sich selbst. Das klingt verrückt, ist aber sehr praktisch: Er gibt einfach eine etwas kleinere Aufgabe an sich selbst weiter.",
            "A command may call other commands, so it may also call itself. That sounds crazy but is very useful: it simply passes a slightly smaller task on to itself."),
           ("def ‹befehl›(‹aufgabe›):\n    ‹ein Stück erledigen›\n    if ‹ist noch etwas übrig?›:\n        ‹befehl›(‹kleinere Aufgabe›)", "def ‹command›(‹task›):\n    ‹do one piece›\n    if ‹is anything left?›:\n        ‹command›(‹smaller task›)"),
           ("Wichtig ist nur, dass es einmal aufhört. Dafür sorgt das if. Wozu du das brauchst: Um Erz zu besorgen, braucht man Knollen. Dein Befehl zum Besorgen kann dann sich selbst bitten, erst Knollen zu holen.",
            "The only important thing is that it ends at some point. The if takes care of that. What you need it for: to get ore, you need nodules. Your command for getting things can then ask itself to get nodules first."),
           ("Um eine Leiter hochzuklettern: Nimm eine Sprosse. Ist noch etwas übrig, kletter den Rest der Leiter hoch.", "To climb a ladder: climb one rung. "
                                                                                                               "If there are any left, climb the "
                                                                                                               "rest of the ladder."))],
        [("def countdown(number):", "Bekommt die Zahl, bei der es losgeht.", "Takes the number to start with."), ("if number > 0:", "Ohne diese Frage würde es nie aufhören.", "Without this question it would never end."),
         ("countdown(number - 1)", "Den Rest erledigt er selbst, eine Nummer kleiner.", "It does the rest itself, one number smaller."), ("countdown(3)", "Zeigt 3, 2, 1, 0.", "Shows 3, 2, 1, 0.")],
        FUNCTIONS_2, names=("print",), forms=("recursion", "parameter", "compare")),
    Mission(
        "fleet",
        ("Kaufe die Flotte", "Buy the fleet"),
        ("Die Drohnen der Meridian lassen sich retten. Dann arbeiten mehrere gleichzeitig für dich. Gib deinem großen Programm dafür einen "
         "Einkaufszettel.", "The Meridian’s drones can be "
                                                                                                                   "saved. Then several of them "
                                                                                                                   "work for you at the same time. "
                                                                                                                   "Give your big program a "
                                                                                                                   "shopping list for it."),
        [("Dein Befehl zum Besorgen ist fertig. Es fehlen nur noch die Liste und das Hauptprogramm, die Zeile zum Ausprobieren kommt weg.",
          "Your command for getting things is done. Only the list and the main program are missing, and the line for trying things out goes away."),
         ("Der Einkaufszettel ist eine Liste aus Paaren: Upgrade.FLEET mit Stufe 1. „Tempo“ und „Resonanz“ davor lohnen sich.",
          "The shopping list is a list of pairs: Upgrade.FLEET with level 1. “Speed” and “Resonance” before it pay off."),
         ("Das Hauptprogramm geht den Einkaufszettel durch. Solange die Stufe noch nicht erreicht ist: Kosten nachschlagen, jeden Rohstoff besorgen, kaufen.",
          "The main program goes through the shopping list. As long as the level has not been reached: look up the cost, get every resource, buy.")],
        SOLUTIONS["fleet"],
        [P("", ("Der Einkaufszettel", "The shopping list"),
           ("Dein altes Hauptprogramm kannte nur ein Ziel. Jetzt schreibst du alle Ziele auf eine Liste, und das Programm arbeitet sie ab. Für jedes neue Ziel kommt nur noch eine Zeile dazu.",
            "Your old main program only knew one goal. Now you write all goals on a list and the program works through them. Every new goal only takes one more line."),
           ("‹LISTE› = [\n    (‹Upgrade›, ‹Stufe›),\n    (‹nächstes Upgrade›, ‹Stufe›),\n]\n\nfor ‹upgrade›, ‹stufe› in ‹LISTE›:\n    while ‹Stufe noch nicht erreicht›:\n        ‹alle Kosten besorgen›\n        ‹kaufen›",
            "‹LIST› = [\n    (‹upgrade›, ‹level›),\n    (‹next upgrade›, ‹level›),\n]\n\nfor ‹upgrade›, ‹level› in ‹LIST›:\n    while ‹level not reached yet›:\n        ‹get all costs›\n        ‹buy›"),
           ("Eine Liste darf über mehrere Zeilen gehen. Alles, was du für die Schleifen brauchst, hast du in den letzten Missionen geübt: Paare, Kosten nachschlagen und besorgen.",
            "A list can stretch over several lines. You have practised everything you need for the loops in the last missions: pairs, looking up the cost, and getting things."),
           ("Für jeden Punkt auf dem Zettel: Solange er nicht an Bord ist, besorg ihn.", "For every item on the list: as long as it is not on "
                                                                                          "board, get it."))],
        NOTES["fleet"],
        SHOPPING, upgrade="fleet"),
    # --------------------------------------------------------------------- Flotte
    Mission(
        "second_drone",
        ("Starte eine zweite Drohne", "Launch a second drone"),
        ("Leinen los für Nummer zwei! Lass eine zweite Drohne mitarbeiten. Beide sollen ohne Ende eine Spalte hoch und runter fahren und sammeln, "
         "jede ihre eigene.",
         "Cast off, number two! Let a second drone help you. Both should travel up and down a column forever and collect, each in its own."),
        [("Schreib einen Befehl, in dem while True: steht und darin hoch und runter fahren. Diesmal darf er nie fertig werden.", "Write a command that contains while True: and inside it travelling up and down. This time it may never finish."),
         ("Darunter drei Zeilen: die zweite Drohne mit diesem Befehl starten, selbst ein Feld nach rechts fahren, den Befehl auch selbst ausführen.",
          "Below it three lines: launch the second drone with this command, move one tile to the right yourself, then carry out the command yourself, too.")],
        "def patrol():\n    while True:\n        while move(North):\n            collect()\n        while move(South):\n            collect()\n\nlaunch(patrol)\nmove(East)\npatrol()",
        [P("launch", ("launch(): noch eine Drohne starten", "launch(): start another drone"),
           ("Eine zweite Drohne startet und arbeitet einen deiner eigenen Befehle ab. Die erste macht gleichzeitig mit ihrer nächsten Zeile weiter.",
            "A second drone starts and carries out one of your own commands. At the same time the first one carries on with its next line."),
           ("launch(‹dein Befehl›)", "launch(‹your command›)"),
           ("Schreib den Namen deines Befehls ausnahmsweise ohne Klammern dahinter. Mit Klammern würde die erste Drohne ihn selbst ausführen. Beide starten am selben Ort, also schick eine davon weg.",
            "For once, write the name of your command without brackets after it. With brackets the first drone would carry it out itself. Both start at the same spot, so send one of them away."),
           ("Zweite Drohne, kümmere dich um das Sammeln! Ich fahre eine Spalte weiter und sammle dort.", "Second drone, you take care of collecting! I will move on one column and collect there."))],
        [("def patrol():", "Der Auftrag: ohne Ende hoch und runter.", "The job: up and down forever."), ("launch(patrol)", "Die zweite Drohne legt los. Keine Klammern hinter patrol!", "The second drone gets going. No brackets after patrol!"),
         ("move(East)", "Die erste macht Platz.", "The first one makes room."), ("patrol()", "Und arbeitet selbst auch. Hier mit Klammern.", "And does the same work itself. With brackets here.")],
        FLEET, names=("launch",), looped=("move",)),
    Mission(
        "briefing",
        ("Gib der Drohne einen Ort mit", "Give the drone a place"),
        ("Einsatzbesprechung: Schreib einen Befehl mit einer Angabe: in welcher Spalte gearbeitet wird. Schick damit die zweite Drohne in Spalte 1 "
         "und arbeite selbst in Spalte 2.",
         "Briefing: write a command with one value: which column to work in. Use it to send the second drone to column 1 and work in column 2 "
         "yourself."),
        [("Nimm den Befehl aus der letzten Mission und gib ihm eine Angabe in der Klammer, zum Beispiel x.", "Take the command from the last mission and give it a value in the brackets, for example x."),
         ("Bevor das Auf und Ab beginnt, fährt die Drohne mit deinem Befehl go zum untersten Feld ihrer Spalte: x, 0.", "Before going up and down, the drone uses your command go to travel to the bottom tile of its column: x, 0."),
         ("Darunter zwei Zeilen: Die zweite Drohne bekommt die 1 mit, du selbst nimmst die 2.", "Below it two lines: the second drone gets the 1, you take the 2 yourself.")],
        f"{GO[1]}\ndef patrol(x):\n    go(x, 0)\n    while True:\n        while move(North):\n            collect()\n        while move(South):\n            collect()\n\nlaunch(patrol, 1)\npatrol(2)",
        [P("launch_with", ("Einer Drohne etwas mitgeben", "Giving a drone some information"),
           ("Braucht dein Befehl Angaben, gibst du sie bei launch() gleich mit. So bekommt jede Drohne ihren eigenen Auftrag.", "If your command needs values, pass them along with launch(). That way every drone gets its own job."),
           ("launch(‹dein Befehl›, ‹Angabe›)", "launch(‹your command›, ‹value›)"),
           ("Die Angabe steht nicht in eigenen Klammern, sondern einfach hinter einem Komma. Braucht dein Befehl mehrere, kommt hinter jede wieder ein Komma.",
            "The value doesn't get brackets of its own, it simply follows after a comma. If your command needs several, put another comma after each."),
           ("Du putzt Kabine 1, ich putze Kabine 2.", "You clean cabin 1, I clean cabin 2."))],
        [known(GO), ("def patrol(x):", "Derselbe Auftrag wie vorhin, nur steht die Spalte jetzt in x.", "The same job as before, but now the column is in x."),
         ("go(x, 0)", "Jede Drohne fährt zuerst in ihre Spalte.", "Every drone first travels to its column."),
         ("launch(patrol, 1)", "Die zweite Drohne: Spalte 1.", "The second drone: column 1."), ("patrol(2)", "Die erste: Spalte 2.", "The first one: column 2.")],
        FLEET, names=("launch",), forms=("launch_with", "parameter")),
    Mission(
        "crew",
        ("Teilt euch die Arbeit", "Share the work"),
        ("Eine Drohne allein schafft das nicht, hier braucht es eine Mannschaft: Teil das Gebiet auf, sodass zwei Drohnen gleichzeitig überall "
         "Knollen sammeln und der Balken voll wird.",
         "One drone alone can’t do this, it takes a crew: split the area so that two drones collect nodules everywhere at the same time and fill "
         "the bar."),
        [("Zwei Drohnen auf denselben Feldern nehmen sich gegenseitig alles weg. Jede braucht also ihre eigenen Spalten.", "Two drones on the same tiles take everything from each other. So each needs its own columns."),
         ("Schreib einen Befehl mit zwei Angaben: erste Spalte und letzte Spalte. Darin fährst du ohne Ende alle Felder dazwischen ab, mit range(Anfang, Ende).",
          "Write a command with two values: first column and last column. Inside, visit all tiles in between forever, with range(start, end)."),
         ("Starte die zweite Drohne mit den Spalten 0 bis 3. Die Angaben stehen hinter dem Befehl, mit Kommas. Die erste Drohne übernimmt 3 bis zum Ende des Gebiets.",
          "Launch the second drone with columns 0 to 3. The values go after the command, with commas. The first drone takes 3 up to the end of the area.")],
        f"{GO[1]}\ndef work(start, end):\n    while True:\n        for x in range(start, end):\n            for y in range(get_size()):\n                go(x, y)\n                collect()\n\nlaunch(work, 0, 3)\nwork(3, get_size())",
        [P("", ("Arbeit gerecht teilen", "Sharing work fairly"),
           ("Doppelt so viele Drohnen heißt nur dann doppelt so viel Ertrag, wenn sie sich nicht in die Quere kommen und keine herumsteht.",
            "Twice as many drones only means twice as much if they don't get in each other's way and none of them stands around."),
           None,
           ("Schreib deinen Befehl deshalb so, dass er überall arbeiten kann, und sag ihm nur noch, wo. Kaufst du später mehr Drohnen, startest du einfach mehr davon.",
            "So write your command in such a way that it can work anywhere, and only tell it where. If you buy more drones later, simply launch more of them."),
           ("Zwei Leute streichen die Bordwand: Jeder fängt an einem Ende an.", "Two people paint the hull: each starts at one end."))],
        [known(GO), ("def work(start, end):", "Ein Auftrag für beide, nur mit verschiedenen Spalten.", "One job for both, just with different columns."), ("while True:", "Immer wieder durch den eigenen Bereich.", "Through its own area again and again."),
         ("for x in range(start, end):", "Nur die eigenen Spalten.", "Only its own columns."), ("launch(work, 0, 3)", "Die zweite Drohne: Spalten 0, 1 und 2.", "The second drone: columns 0, 1 and 2."),
         ("work(3, get_size())", "Die erste: alles ab Spalte 3.", "The first one: everything from column 3 on.")],
        FLEET, rate={"nodule": lambda w: min(200, 66 * w.speed)}),
    # --------------------------------------------------------------------- Schwere Rätsel
    Mission(
        "radio_2",
        ("Kaufe die zweite Funkboje", "Buy the second radio buoy"),
        ("Die Leitstelle traut dir mehr zu. Die nächste Stufe bringt schwerere Rätsel mit, und die geben dreimal so viele Daten.", "Control thinks you are ready for more. The next "
                                                                                                 "level brings harder puzzles, and they pay three "
                                                                                                 "times as much data."),
        [("Dein Programm mit dem Einkaufszettel kann das schon. Du musst nur den Zettel ändern.", "Your program with the shopping list can already do this. You only have to change the list."),
         ("Trag Upgrade.BEACONS mit Stufe 2 ein. Etwas mehr „Tempo“ davor lohnt sich.", "Add Upgrade.BEACONS with level 2. A bit more “Speed” before it pays off.")],
        SOLUTIONS["radio_2"],
        [P("", ("Schwere Rätsel bringen mehr", "Harder puzzles pay more"),
           ("Jede Stufe der Funkboje bringt drei neue Aufgaben mit. Die alten kommen weiterhin auch.", "Every level of the radio buoy brings three new tasks. The old ones still appear, too."),
           None,
           ("Kennt dein Programm eine Aufgabe noch nicht, schickt es einfach eine falsche Antwort, und es kommt ein neues Rätsel. Kaputt geht nichts. Die neuen Aufgaben lernst du in den nächsten Missionen, eine nach der anderen.",
            "If your program does not know a task yet, it simply sends a wrong answer and a new puzzle arrives. Nothing breaks. You will learn the new tasks in the next missions, one at a time."),
           ("Tiefere Wracks sind schwerer zu erreichen, aber es liegt auch mehr darin.", "Deeper wrecks are harder to reach, but there is also more inside."))],
        NOTES["radio_2"],
        SIGNALS, upgrade="beacons", level=2),
    Mission(
        "sorting",
        ("Wo ist das Wrack am nächsten?", "Where is the wreck closest?"),
        ("Peilung in drei Schritten: Miss an drei Feldern nebeneinander, wie weit das Wrack weg ist. Leg die drei Entfernungen in eine Liste und "
         "lass Python sie der Größe nach anzeigen.",
         "Taking a bearing in three steps: on three tiles next to each other, measure how far away the wreck is. Put the three distances into a "
         "list and let Python show them sorted by size."),
        [("Dreimal dasselbe: messen und das Ergebnis unter einem Namen merken. Dazwischen fährst du nach rechts.", "The same thing three times: measure and remember the result under a name. In between, move right."),
         ("Die drei Namen kommen mit Kommas in eine Liste. Das Werkzeug heißt sorted, in seine Klammern kommt die Liste.", "The three names go into a list, separated by commas. The tool is called sorted, and the list goes inside its brackets.")],
        "a = sonar()\nmove(East)\nb = sonar()\nmove(East)\nc = sonar()\nprint(sorted([a, b, c]))",
        [P("sorted", ("sorted(): der Größe nach", "sorted(): by size"),
           ("Gibt dir eine Liste in der richtigen Reihenfolge zurück, die kleinste Zahl zuerst.", "Gives you back a list in the right order, smallest number first."),
           ("sorted(‹Liste›)", "sorted(‹list›)"),
           ("Das neue Rätsel heißt „sort“ und will genau das. Ergänze deinen Befehl zum Rätsellösen gleich um diesen Fall: ein if und ein return.",
            "The new puzzle is called “sort” and wants exactly this. Add this case to your puzzle-solving command right away: an if and a return."),
           ("Mannschaft, stellt euch der Größe nach auf!", "Crew, line up by height!"))],
        [("a = sonar()", "Die erste Entfernung merken.", "Remember the first distance."),
         ("print(sorted([a, b, c]))", "Zeigt alle drei, die kleinste zuerst.", "Shows all three, smallest first.")],
        LISTS, names=("sonar", "move", "sorted", "print"), forms=("list",)),
    Mission(
        "letters",
        ("Zähl die Buchstaben", "Count the letters"),
        ("Wer Geheimschriften knacken will, zählt zuerst. Lass Python zählen, wie oft ein Buchstabe in einem Wort vorkommt.", "If you want to crack secret codes, start by counting. Let Python "
                                                                              "count how often a letter appears in a word."),
        [("Erst das Wort in Anführungszeichen, dann ein Punkt, dann count.", "First the word in quotation marks, then a dot, then count."), ("In die Klammern kommt der gesuchte Buchstabe, auch in Anführungszeichen.", "The letter you are looking for goes inside the brackets, also in quotation marks.")],
        'print("submarine".count("a"))',
        [P("letter_count", (".count(): wie oft kommt es vor?", ".count(): how often does it appear?"),
           ("Steht count hinter einem Text und einem Punkt, zählt es darin. Mit den Rohstoffen im Lager hat das nichts zu tun.", "If count follows a text and a dot, it counts inside that text. It has nothing to do with the resources in your stock."),
           ('"‹Text›".count("‹Buchstabe›")', '"‹text›".count("‹letter›")'),
           ("Statt des Textes darf auch ein Name stehen. Das neue Rätsel „count“ schickt dir zwei Teile auf einmal: erst den Buchstaben, dann den Text. Wie du an einen einzelnen Teil kommst, lernst du bald.",
            "Instead of the text you can also use a name. The new puzzle “count” sends you two parts at once: first the letter, then the text. You will soon learn how to get at a single part."),
           ("Wie viele e hat das Wort Meeresgrund?", "How many s are there in the word submarines?"))],
        [('print("submarine".count("a"))', "Genau ein a, also 1.", "Exactly one a, so 1.")],
        TEXT, names=("print",), forms=("text", "letter_count")),
    Mission(
        "alphabet",
        ("Der wievielte ist es?", "Which place is it?"),
        ("Für das Codebuch: Schreib das Alphabet klein in eine Variable. Lass dir anzeigen, an welcher Stelle das c steht und welcher Buchstabe an "
         "Stelle 5 steht.",
         "For the code book: write the alphabet in lower case into a variable. Show which place the c is at, and which letter is at place 5."),
        [("Erste Zeile: ein Name, zum Beispiel abc, ein = und das ganze Alphabet in Anführungszeichen.", "First line: a name, for example abc, a = and the whole alphabet in quotation marks."),
         ("Die Stelle suchst du mit .index und dem Buchstaben in den Klammern. Den Buchstaben an einer Stelle holst du mit eckigen Klammern hinter dem Namen.",
          "Find the place with .index and the letter inside the brackets. Get the letter at a place with square brackets after the name.")],
        'abc = "abcdefghijklmnopqrstuvwxyz"\nprint(abc.index("c"))\nprint(abc[5])',
        [P("index", (".index(): an welcher Stelle?", ".index(): at which place?"),
           ("Sucht einen Buchstaben in einem Text und sagt dir die Nummer seiner Stelle.", "Looks for a letter in a text and tells you the number of its place."),
           ('‹Name›.index("‹Buchstabe›")', '‹name›.index("‹letter›")'),
           ("Auch hier wird ab 0 gezählt: a steht an Stelle 0, b an Stelle 1.", "This counts from 0, too: a is at place 0, b at place 1."),
           ("Auf welcher Seite im Logbuch steht der Eintrag über die Kristalle?", "On which page of the logbook is the entry about the crystals?")),
         P("spot", ("[ ]: den Wert an einer Stelle holen", "[ ]: get the value at a place"),
           ("Der umgekehrte Weg: Du kennst die Nummer und willst wissen, was dort steht. Das klappt bei Texten und bei Listen.",
            "The other way round: you know the number and want to know what is there. This works with texts and with lists."),
           ("‹Name›[‹Stelle›]", "‹name›[‹place›]"),
           ("[0] ist immer das Erste, [1] das Zweite. Damit holst du auch beim Rätsel „count“ die beiden Teile heraus: data[0] ist der Buchstabe, data[1] der Text.",
            "[0] is always the first, [1] the second. This also gets you the two parts of the “count” puzzle: data[0] is the letter, data[1] the text."),
           ("Was steht im Logbuch auf Seite 12?", "What is on page 12 of the logbook?"))],
        [('abc = "abcdefghijklmnopqrstuvwxyz"', "Das ganze Alphabet als ein Text.", "The whole alphabet as one text."), ('print(abc.index("c"))', "Zeigt 2, denn a ist 0 und b ist 1.", "Shows 2, because a is 0 and b is 1."),
         ("print(abc[5])", "Zeigt f.", "Shows f.")],
        TEXT, names=("index", "print"), forms=("text", "variable", "spot")),
    Mission(
        "each_letter",
        ("Eine Route aus Buchstaben", "A route made of letters"),
        ("Ein alter Kurs, in Kurzschrift notiert: „nnee“ heißt zweimal nach oben, dann zweimal nach rechts. Geh ihn mit einer Schleife Buchstabe "
         "für Buchstabe durch und lass die Drohne ihn abfahren.",
         "An old course, noted in shorthand: “nnee” means up twice, then right twice. Go through it letter by letter with a loop and let the drone "
         "travel it."),
        [("Wo bei den Richtungen die Liste stand, steht jetzt die Route in Anführungszeichen.", "Where the list was for the directions, there is now the route in quotation marks."),
         ("In der Schleife fragst du mit if, ob der Buchstabe ein „n“ ist. Dann geht es nach Norden, sonst nach Osten.", "Inside the loop, use if to ask whether the letter is an “n”. Then go north, otherwise east.")],
        "for letter in \"nnee\":\n    if letter == \"n\":\n        move(North)\n    else:\n        move(East)",
        [P("letters", ("for mit einem Text", "for with a text"),
           ("Für Python ist ein Text eine Reihe von Buchstaben. Deshalb kann for ihn durchgehen wie eine Liste.", "To Python, a text is a row of letters. So for can go through it just like a list."),
           ('for ‹name› in "‹Text›":\n    ‹etwas mit dem Buchstaben tun›', 'for ‹name› in "‹text›":\n    ‹do something with the letter›'),
           ("Statt des Textes darf auch ein Name stehen, hinter dem ein Text steckt. Leerzeichen zählen mit.", "Instead of the text you can also use a name that holds a text. Spaces count as well."),
           ("Buchstabier mir den Namen deines Boots über Funk.", "Spell your boat’s name for me over the radio."))],
        [("for letter in \"nnee\":", "Vier Buchstaben, vier Runden.", "Four letters, four rounds."),
         ("if letter == \"n\":", "n steht für Norden, also nach oben.", "n stands for north, so up."),
         ("else:", "Alles andere ist hier ein e, also nach rechts.", "Everything else here is an e, so right.")],
        TEXT, looped=("move",), forms=("letters", "if")),
    Mission(
        "glue",
        ("Klebe einen Text zusammen", "Glue a text together"),
        ("Der Funkspruch kam in Stücken an. Fang mit einem leeren Text an und häng in einer Schleife dreimal etwas an. Zeig am Ende den fertigen "
         "Text.", "The radio message arrived "
                                                                                                                       "in pieces. Start with an "
                                                                                                                       "empty text and attach "
                                                                                                                       "something three times in a "
                                                                                                                       "loop. Show the finished "
                                                                                                                       "text at the end."),
        [("Vor der Schleife: ein Name und ein leerer Text, also zwei Anführungszeichen direkt hintereinander.", "Before the loop: a name and an empty text, which is two quotation marks right next to each other."),
         ('In der Schleife: Der Name bekommt seinen alten Inhalt + das neue Stück. Das Anzeigen steht unter der Schleife, nicht eingerückt.', "Inside the loop: the name gets its old content + the new piece. Showing it goes below the loop, not indented.")],
        'word = ""\nfor i in range(3):\n    word = word + "ha"\nprint(word)',
        [P("glue", ("Ein Ergebnis wachsen lassen", "Letting a result grow"),
           ("Bei Texten heißt + „aneinanderkleben“. Und eine Variable darf sich selbst benutzen: Nimm, was drin ist, kleb etwas dran, leg es wieder hinein.",
            "For texts, + means “glue together”. And a variable may use itself: take what is inside, attach something, put it back."),
           ('‹Ergebnis› = ""\nfor ‹jede Runde› in ‹etwas›:\n    ‹Ergebnis› = ‹Ergebnis› + ‹neues Stück›\nprint(‹Ergebnis›)', '‹result› = ""\nfor ‹each round› in ‹something›:\n    ‹result› = ‹result› + ‹new piece›\nprint(‹result›)'),
           ("Das = ist keine Behauptung wie in Mathe, sondern ein Auftrag. Python rechnet erst die rechte Seite aus und legt das Ergebnis dann links hinein. Mit Zahlen klappt das genauso, dann fängst du bei 0 an.",
            "The = is not a statement like in maths but an instruction. Python first works out the right side, then puts the result into the left side. It works the same with numbers, then you start at 0."),
           ("Eine Perlenkette: leerer Faden, dann Perle für Perle auffädeln.", "A string of pearls: an empty thread, then add pearl after pearl."))],
        [('word = ""', "Der leere Faden.", "The empty thread."), ('word = word + "ha"', "Erst „ha“, dann „haha“, dann „hahaha“.", "First “ha”, then “haha”, then “hahaha”."), ("print(word)", "Erst wenn alles fertig ist.", "Only when everything is done.")],
        TEXT, names=("range", "print"), forms=("text", "variable", "glue")),
    Mission(
        "contains",
        ("Kommt das darin vor?", "Is it in there?"),
        ("Suche nach einem Zeichen: Lass dein Programm nachsehen, ob ein bestimmter Buchstabe in einem Wort vorkommt, und dir das sagen.", "Looking for a sign: let your "
                                                                                                                 "program check whether a certain "
                                                                                                                 "letter appears in a word, and "
                                                                                                                 "tell you."),
        [("Ein if und darunter ein print(). Die Frage liest sich fast wie ein Satz: Buchstabe in Wort?", "An if and a print() below it. The question almost reads like a sentence: letter in word?"), ("Beides steht in Anführungszeichen, dazwischen das Wort in.", "Both go in quotation marks, with the word in between them.")],
        'if "a" in "submarine":\n    print("Yes")',
        [P("in", ("in: kommt es vor?", "in: is it in there?"),
           ("Fragt, ob etwas in einem Text oder einer Liste steckt. Die Antwort ist True oder False.", "Asks whether something is inside a text or a list. The answer is True or False."),
           ("if ‹was› in ‹worin›:\n    ‹es kommt vor›", "if ‹what› in ‹where›:\n    ‹it is in there›"),
           ("Du kennst in aus der for-Zeile. Hinter if hat es diese andere Bedeutung. Gleich brauchst du es, um Buchstaben von Leerzeichen zu unterscheiden.",
            "You know in from the for line. After if it has this other meaning. You will soon need it to tell letters from spaces."),
           ("Steht mein Name auf der Mannschaftsliste? Dann lass mich an Bord.", "Is my name on the crew list? Then let me on board."))],
        [('if "a" in "submarine":', "Ja, das a steckt drin.", "Yes, the a is in there.")],
        TEXT, names=("print",), forms=("if", "in", "text")),
    Mission(
        "one_letter",
        ("Einen Buchstaben zurückdrehen", "Turn back a letter"),
        ("Gleich kommt Geheimschrift. Übe erst mit einem einzigen Buchstaben: Erfinde einen Befehl mit dem Namen back. Er bekommt einen Buchstaben und eine Verschiebung und antwortet mit dem Buchstaben, der im Alphabet so viele Stellen davor steht.",
         "Secret code is coming up. First practise with a single letter: invent a command called back. It gets a letter and a shift and answers with the letter that stands that many places earlier in the alphabet."),
        [("Leg das Alphabet in eine Variable, so wie in „Das Alphabet“. Mit .index() findest du die Stelle des Buchstabens.", "Put the alphabet into a variable, as you did before. With .index() you find the place of the letter."),
         ("Zieh von dieser Stelle die Verschiebung ab. Was dort im Alphabet steht, gibst du mit return zurück.", "Subtract the shift from that place. Give back with return whatever the alphabet has there.")],
        'def back(letter, shift):\n    abc = "abcdefghijklmnopqrstuvwxyz"\n    return abc[abc.index(letter) - shift]',
        [P("", ("Und wenn man vor dem a landet?", "What if you end up before the a?"),
           ("Beim b drei zurück gibt die Stelle -2. Praktisch: Bei negativen Zahlen zählt Python vom Ende her. Stelle -1 ist das z, -2 das y.",
            "Going back three from b gives you place -2. Conveniently, Python counts negative numbers from the end. Place -1 is the z, -2 the y."),
           ("‹Alphabet›[‹Stelle› - ‹Verschiebung›]", "‹alphabet›[‹place› - ‹shift›]"),
           ("Du musst also nichts Besonderes tun, das Alphabet schließt sich von selbst zum Kreis.", "So you don't have to do anything special, the alphabet closes into a circle by itself."),
           ("Auf der Borduhr: 2 Uhr minus 3 Stunden ist 11 Uhr.", "On the ship’s clock: 2 o’clock minus 3 hours is 11 o’clock."))],
        [("def back(letter, shift):", "Ein Buchstabe und wie weit er zurück soll.", "A letter and how far back it should go."), ("abc.index(letter) - shift", "Erst die Stelle des Buchstabens, dann so viele Stellen davor.", "First the place of the letter, then that many places earlier.")],
        TEXT, bench=('back("k", 3) -> "h"', 'back("z", 1) -> "y"', 'back("b", 3) -> "y"', 'back("m", 0) -> "m"')),
    Mission(
        "decode",
        ("Ein ganzes Wort entschlüsseln", "Decode a whole word"),
        ("Jetzt alle Buchstaben: Erfinde einen Befehl mit dem Namen decode. Er bekommt die Verschiebung und einen Geheimtext und antwortet mit dem Klartext. Leerzeichen bleiben, wie sie sind. Ada hat der Drohne damit einen Zettel geschrieben: Kommt bei der Verschiebung 2 und dem Text \"pqtvj\" das Wort \"north\" heraus, soll sie ein Feld nach Norden fahren.",
         "Now all letters: invent a command called decode. It gets the shift and a secret text and answers with the plain text. Spaces stay as they are. Ada used it to write the drone a note: if the shift 2 and the text \"pqtvj\" give the word \"north\", it should move one square north."),
        [("Fang mit einem leeren Text an und geh den Geheimtext Buchstabe für Buchstabe durch, wie beim Ankleben.", "Start with an empty text and go through the secret text letter by letter, as you did when gluing."),
         ("Steht das Zeichen im Alphabet? Dann klebst du den zurückgedrehten Buchstaben an, genau wie in der letzten Mission. Sonst klebst du das Zeichen unverändert an.",
          "Is the character in the alphabet? Then attach the turned-back letter, exactly as in the last mission. Otherwise attach the character unchanged."),
         ("Ganz am Ende, nicht mehr in der Schleife, gibst du den fertigen Text mit return zurück.", "At the very end, no longer inside the loop, give back the finished text with return."),
         ("Adas Zettel ist eine einfache Frage mit if und ==, ganz unten und nicht eingerückt.", "Ada's note is a simple question with if and ==, at the very bottom and not indented.")],
        'def decode(shift, text):\n    abc = "abcdefghijklmnopqrstuvwxyz"\n    plain = ""\n    for letter in text:\n        if letter in abc:\n            plain = plain + abc[abc.index(letter) - shift]\n        else:\n            plain = plain + letter\n    return plain\n\nif decode(2, "pqtvj") == "north":\n    move(North)',
        [P("", ("Erst von Hand, dann als Programm", "First by hand, then as a program"),
           ("Weißt du nicht, wie du anfangen sollst? Löse die Aufgabe einmal selbst auf Papier und achte darauf, was du dabei tust. Genau das schreibst du dann auf.",
            "Don't know how to start? Solve the task once yourself on paper and pay attention to what you do. That is exactly what you then write down."),
           None,
           ("Versuch es mit der Verschiebung 3 und dem Geheimtext „khoor“. Du suchst das k im Alphabet, gehst 3 zurück und landest beim h. Dann das h … Am Ende steht ein englischer Gruß da. Du hast bei jedem Buchstaben dasselbe getan, also ist es eine Schleife.",
            "Try it with the shift 3 and the secret text “khoor”. You look for the k in the alphabet, go back 3 and land on the h. Then the h … In the end you get a greeting. You did the same for every letter, so it is a loop."),
           ("Jemand sieht dir beim Reparieren zu und schreibt jeden Handgriff mit.", "Somebody watches you do a repair and writes down every step."))],
        [('plain = ""', "Der Klartext, noch ist er leer.", "The plain text, still empty."), ("if letter in abc:", "Ein Leerzeichen steht nicht im Alphabet.", "A space is not in the alphabet."),
         ("plain = plain + letter", "Alles andere kommt unverändert dazu.", "Everything else is added unchanged."), ("return plain", "Erst wenn alle Buchstaben durch sind.", "Only when all letters are done.")],
        TEXT, bench=('decode(3, "khoor") -> "hello"', 'decode(1, "b c") -> "a b"', 'decode(2, "ugc") -> "sea"', 'decode(5, "") -> ""')),
    Mission(
        "caesar",
        ("Knack die Geheimschrift", "Crack the secret code"),
        ("Ein Funkspruch in Geheimschrift! Beim Rätsel „caesar“ ist jeder Buchstabe im Alphabet um ein paar Stellen nach hinten gerutscht. Löse "
         "ein solches Rätsel mit deiner Boje.",
         "A radio message in secret code! In the “caesar” puzzle every letter has been moved a few places further along the alphabet. Solve one of "
         "these puzzles with your buoy."),
        [("Das Rätsel schickt zwei Teile: data[0] sagt, um wie viele Stellen verschoben wurde, data[1] ist der Geheimtext. Genau diese beiden braucht dein Befehl decode() aus der letzten Mission.",
          "The puzzle sends two parts: data[0] says by how many places the letters were moved, data[1] is the secret text. Those are exactly the two things your command decode() from the last mission needs."),
         ("Nimm dein Programm für die Reihe aus Bojen und setz decode() darüber. In solve() kommt ein neuer Fall dazu: Heißt die Aufgabe \"caesar\", gibst du zurück, was decode() antwortet.",
          "Take your program for the row of buoys and put decode() above it. Add a new case to solve(): if the task is called \"caesar\", return whatever decode() answers."),
         ("Vergiss „sort“ und „count“ nicht. Auch die beiden sind je ein if mit einem return.", "Don't forget “sort” and “count”. They are one if with one return each, too.")],
        SOLUTIONS["caesar"],
        [P("", ("Ein neues Rätsel, zwei neue Zeilen", "A new puzzle, two new lines"),
           ("Jetzt zahlt sich das Aufräumen aus. Dein Befehl zum Lösen bekommt einen Fall mehr, und die Arbeit macht decode(). An der Fahrt zu den Bojen ändert sich nichts.",
            "Now the tidying up pays off. Your solving command gets one more case, and decode() does the work. Nothing changes about the trip to the buoys."),
           ('def ‹lösen›(‹aufgabe›, ‹daten›):\n    ‹deine bisherigen Fälle›\n    if ‹aufgabe› == "‹neuer Name›":\n        return ‹dein Befehl›(‹erster Teil›, ‹zweiter Teil›)', 'def ‹solve›(‹task›, ‹data›):\n    ‹your cases so far›\n    if ‹task› == "‹new name›":\n        return ‹your command›(‹first part›, ‹second part›)'),
           ("Stehen in data mehrere Teile, kommst du mit eckigen Klammern an jeden einzelnen heran. Gezählt wird ab 0.", "If data holds several parts, square brackets get you each one of them. Counting starts at 0."),
           ("Im Funkraum hängt ein neuer Zettel: „Geheimschrift? Gib sie der Kollegin nebenan.“", "There is a new note in the radio room: “Secret code? Hand it to the colleague next door.”"))],
        NOTES["caesar"],
        SIGNALS, proof=lambda w: "caesar" in w.kinds),
    Mission(
        "radio_3",
        ("Kaufe die dritte Funkboje", "Buy the third radio buoy"),
        ("Der Empfang war noch nie so klar. Noch eine Stufe, noch mehr Daten pro Rätsel.", "Reception has never been this clear. One more level, even more data per puzzle."),
        [("Alles Neue steckt schon in deinem großen Programm. Statt der Zeile zum Ausprobieren kommt der Einkaufszettel wieder darunter.", "Everything new is already in your big program. Instead of the line for trying things out, the shopping list goes back below it."),
         ("Für 6.000 Kristalle lohnen sich vorher ein größeres Gebiet und die „Resonanz“ auf Stufe 3.", "For 6,000 crystals a bigger area and “Resonance” at level 3 pay off first.")],
        SOLUTIONS["radio_3"],
        [P("", ("In die Zukunft investieren", "Investing in the future"),
           ("Manchmal bist du schneller am Ziel, wenn du zuerst etwas anderes kaufst.", "Sometimes you reach your goal faster if you buy something else first."),
           None,
           ("Doppelt so viele Kristalle pro Ernte? Das hat sich nach wenigen Ernten bezahlt gemacht, und danach gewinnst du nur noch. Die Reihenfolge auf deinem Einkaufszettel macht viel aus. Probier verschiedene aus.",
            "Twice as many crystals per harvest? That has paid for itself after a few harvests, and from then on you only gain. The order on your shopping list makes a big difference. Try different ones."),
           ("Wer eine lange Fahrt vor sich hat, putzt zuerst die Schraube.", "If you have a long voyage ahead, clean the propeller first."))],
        NOTES["radio_3"],
        SIGNALS, upgrade="beacons", level=3),
    Mission(
        "is_prime",
        ("Ist das eine Primzahl?", "Is it a prime?"),
        ("Die Leitstelle kündigt Rätsel mit Primzahlen an. Schreib einen Befehl, der mit Ja oder Nein beantwortet, ob eine Zahl eine Primzahl ist. "
         "Probier ihn mit der 7 aus.", "Control has announced puzzles about prime numbers. Write a command that answers with yes or no whether a "
                                       "number is a prime. Try it with 7."),
        [("Geh mit einer Schleife alle kleineren Zahlen ab 2 durch und schau, ob eine davon ohne Rest hineinpasst.", "Go through all smaller numbers from 2 on with a loop and see if one of them divides it without a remainder."),
         ("Findest du so eine, gib sofort False zurück. Das return True steht unter der Schleife, nur so weit eingerückt wie das for. Dort kommt man nur an, wenn keine gepasst hat.",
          "If you find one, return False at once. The return True goes below the loop, indented only as far as the for. You only get there if none of them fit.")],
        "def is_prime(number):\n    for other in range(2, number):\n        if number % other == 0:\n            return False\n    return True\n\nprint(is_prime(7))",
        [P("yesno", ("Mit True oder False antworten", "Answering with True or False"),
           ("Auch deine eigenen Befehle können Ja-Nein-Fragen beantworten. Dann kannst du sie direkt hinter if benutzen, wie can_collect().",
            "Your own commands can answer yes-or-no questions, too. Then you can use them right after if, just like can_collect()."),
           ("def ‹ist es so?›(‹zahl›):\n    for ‹andere› in range(‹Anfang›, ‹zahl›):\n        if ‹spricht etwas dagegen?›:\n            return False\n    return True",
            "def ‹is it so?›(‹number›):\n    for ‹other› in range(‹start›, ‹number›):\n        if ‹is there anything against it?›:\n            return False\n    return True"),
           ("Das ist ein Muster, das du oft brauchst: Such nach einem Gegenbeispiel. Findest du eins, ist die Antwort sofort Nein. Findest du keins, ist sie Ja.",
            "This is a pattern you will need often: look for a counterexample. If you find one, the answer is no right away. If you don't, it is yes."),
           ("Sind alle Luken zu? Geh durchs Boot. Ist eine offen: Nein! Keine gefunden: Ja.", "Are all hatches closed? Walk through the boat. "
                                                                                                "One is open: no! None found: yes.")),
         P("", ("Was ist eine Primzahl?", "What is a prime?"),
           ("Eine Zahl ab 2, die man durch keine andere teilen kann, außer durch 1 und sich selbst. 7 ist eine, 6 nicht, denn 2 mal 3 ist 6.",
            "A number from 2 on that can't be divided by any other, except for 1 and itself. 7 is one, 6 is not, because 2 times 3 is 6."),
           None,
           ("Ob eine Zahl hineinpasst, sagt dir der Rest mit %. Ist er 0, passt sie genau.", "The remainder with % tells you whether a number fits. If it is 0, it fits exactly."),
           ("7 Kekse lassen sich nicht gerecht aufteilen, außer auf 7 Leute oder auf eine Person.", "You can’t share 7 biscuits fairly, except among 7 "
                                                                                                "people or just one."))],
        [("for other in range(2, number):", "Alle kleineren Zahlen ab 2.", "All smaller numbers from 2 on."), ("if number % other == 0:", "Passt sie ohne Rest hinein?", "Does it fit without a remainder?"), ("return False", "Dann ist die Antwort sofort klar.", "Then the answer is clear at once."),
         ("return True", "Keine hat gepasst.", "None of them fit."), ("print(is_prime(7))", "Zeigt True.", "Shows True.")],
        FUNCTIONS_2, names=("range", "print"), forms=("return", "yesno", "second")),
    Mission(
        "gather",
        ("Schreib Messwerte mit", "Record your readings"),
        ("Messfahrt: Fahr über fünf Felder nebeneinander und miss auf jedem mit dem Sonar. Sammle die Werte in einer Liste, die am Anfang leer "
         "ist, und zeig sie am Ende.",
         "A measuring trip: travel over five tiles next to each other and measure with the sonar on each. Gather the readings in a list that is "
         "empty at first, and show it at the end."),
        [("Das geht wie beim Text, den du zusammengeklebt hast. Nur beginnst du mit leeren eckigen Klammern.", "It works like the text you glued together. Only now you start with empty square brackets."),
         ("Zum Anhängen schreibst du den Namen der Liste, einen Punkt, append und in die Klammern das Messen. Danach fährst du weiter.", "To add something, write the name of the list, a dot, append, and the measuring inside the brackets. Then move on.")],
        "found = []\nfor i in range(5):\n    found.append(sonar())\n    move(East)\nprint(found)",
        [P("append", (".append(): hinten anhängen", ".append(): add to the end"),
           ("Hängt einen Wert hinten an eine Liste an. So sammelst du Ergebnisse, von denen du vorher nicht weißt, wie viele es werden.", "Adds a value to the end of a list. That lets you gather results when you don't know beforehand how many there will be."),
           ("‹liste› = []\nfor ‹etwas› in ‹irgendwo›:\n    ‹liste›.append(‹etwas›)\nprint(‹liste›)", "‹list› = []\nfor ‹thing› in ‹somewhere›:\n    ‹list›.append(‹thing›)\nprint(‹list›)"),
           ("Die leere Liste steht über der Schleife, sonst fängt sie in jeder Runde wieder leer an. Anders als beim Text brauchst du kein =, denn append verändert die Liste selbst.",
            "The empty list goes above the loop, otherwise it starts empty again in every round. Unlike with the text you don't need a =, because append changes the list itself."),
           ("Schreib jeden Fisch, der vorbeischwimmt, auf deine Liste.", "Write down every fish that swims past."))],
        [("found = []", "Eine leere Liste.", "An empty list."),
         ("found.append(sonar())", "Messen und hinten anhängen.", "Measure and add to the end."),
         ("print(found)", "Zeigt alle fünf Werte.", "Shows all five readings.")],
        LISTS_2, names=("append", "sonar", "move", "print"), looped=("append",)),
    Mission(
        "primes",
        ("Alle Primzahlen", "All the primes"),
        ("Neue Aufgabe von der Leitstelle: Das Rätsel „primes“ schickt eine Zahl und will eine Liste aller Primzahlen bis dahin, sie selbst "
         "eingeschlossen. Löse eins mit deiner Boje.",
         "A new task from control: the “primes” puzzle sends a number and wants a list of all primes up to it, including the number itself. Solve "
         "one with your buoy."),
        [("Du hast beide Teile gerade geschrieben: eine wachsende Liste und die Frage, ob eine Zahl eine Primzahl ist.", "You have just written both parts: a growing list and the question whether a number is a prime."),
         ("Schreib einen Befehl, der die letzte Zahl bekommt. Geh alle Zahlen ab 2 durch. Ist es eine Primzahl, häng sie an. Am Ende gibst du die Liste zurück.",
          "Write a command that takes the last number. Go through all numbers from 2 on. If it is a prime, add it. At the end give back the list."),
         ("Denk daran, dass range vor dem Ende aufhört. Damit die letzte Zahl dabei ist, rechnest du + 1. Trag den neuen Fall dann in deinen Befehl zum Rätsellösen ein.",
          "Remember that range stops before the end. To include the last number, add + 1. Then add the new case to your puzzle-solving command.")],
        SOLUTIONS["primes"],
        [P("", ("Eine große Frage in kleine zerlegen", "Splitting a big question into small ones"),
           ("„Finde alle Primzahlen bis 100“ klingt schwer. „Ist diese eine Zahl eine Primzahl?“ kannst du schon beantworten. Stell einfach hundertmal die kleine Frage.",
            "“Find all primes up to 100” sounds hard. “Is this one number a prime?” you can already answer. So simply ask the small question a hundred times."),
           None,
           ("Wirkt eine Aufgabe zu groß, dann such darin eine kleine Frage, die du mit Ja oder Nein beantworten kannst. Schreib dafür einen Befehl. Der Rest ist meist nur noch eine Schleife.",
            "If a task seems too big, look for a small question in it that you can answer with yes or no. Write a command for that. The rest is usually just a loop."),
           ("Welche Muscheln sind reif? Nimm jede einzeln in die Hand: reif oder nicht?", "Which mussels are ripe? Pick up each one: ripe or not?"))],
        NOTES["primes"],
        SIGNALS, proof=lambda w: "primes" in w.kinds),
    Mission(
        "replace",
        ("Ersetze ein Stück Text", "Replace a piece of text"),
        ("Ein Funkspruch voller Rauschen: Streich in einem Text alle Punkte heraus und zeig ihn an. Zeig danach an, wie viele Zeichen das Wort "
         "„Tiefsee“ hat.", "A radio message "
                                                                                                                                "full of static: "
                                                                                                                                "remove all dots "
                                                                                                                                "from a text and "
                                                                                                                                "show it. Then "
                                                                                                                                "show how many "
                                                                                                                                "characters the "
                                                                                                                                "word “sea” has."),
        [("Erste Zeile: der Text in Anführungszeichen, dann .replace mit zwei Angaben. Das Zweite ist ein leerer Text.", "First line: the text in quotation marks, then .replace with two values. The second one is an empty text."),
         ("Zweite Zeile: len, und in die Klammern das Wort in Anführungszeichen.", "Second line: len, with the word in quotation marks inside its brackets.")],
        'print("s.e.a".replace(".", ""))\nprint(len("sea"))',
        [P("replace", (".replace(): austauschen", ".replace(): exchange"),
           ("Sucht ein Stück Text und setzt überall ein anderes dafür ein. Nimmst du als Ersatz einen leeren Text, verschwindet das Stück.", "Looks for a piece of text and puts something else in its place everywhere. If you use an empty text as the replacement, the piece disappears."),
           ('‹Text›.replace("‹alt›", "‹neu›")', '‹text›.replace("‹old›", "‹new›")'),
           ("Der ursprüngliche Text bleibt unverändert, du bekommst einen neuen zurück. Willst du ihn behalten, leg ihn wieder in die Variable: ‹text› = ‹text›.replace(…).",
            "The original text stays the same, you get a new one back. If you want to keep it, put it back into the variable: ‹text› = ‹text›.replace(…)."),
           ("Ersetz im Logbuch jedes „Backbord“ durch „links“.", "Replace every “port side” in the logbook with “left”.")),
         P("len", ("len(): wie lang ist es?", "len(): how long is it?"),
           ("Zählt die Zeichen in einem Text oder die Werte in einer Liste.", "Counts the characters in a text or the values in a list."),
           ("len(‹Text oder Liste›)", "len(‹text or list›)"),
           ("Das kommt von „length“, also Länge.", "It is short for “length”."),
           ("Wie viele Buchstaben hat der Name deines Boots?", "How many letters are there in your boat’s name?"))],
        [('print("s.e.a".replace(".", ""))', "Zeigt sea, die Punkte sind weg.", "Shows sea, the dots are gone."), ('print(len("sea"))', "Zeigt 3.", "Shows 3.")],
        TEXT, names=("replace", "len", "print"), forms=("text",)),
    Mission(
        "brackets",
        ("Passen die Klammern?", "Do the brackets match?"),
        ("Jede offene Luke muss wieder zu. Das Rätsel „brackets“ schickt einen Text aus Klammern und will wissen, ob jede ihr passendes Gegenstück "
         "hat. Löse eins mit deiner Boje.",
         "Every open hatch has to be closed again. The “brackets” puzzle sends a text made of brackets and wants to know whether each one has its "
         "matching partner. Solve one with your buoy."),
        [("Such nach Paaren, die direkt nebeneinander stehen: (), [] und {}. Die sind in Ordnung und dürfen weg. Dadurch rücken vielleicht neue Paare zusammen.",
          "Look for pairs that stand right next to each other: (), [] and {}. They are fine and can go. That may bring new pairs together."),
         ("Wiederhol das Streichen in einer Schleife. So viele Runden, wie der Text Zeichen hat, reichen immer. In jeder Runde ersetzt du alle drei Paare durch nichts.",
          "Repeat the removing in a loop. As many rounds as the text has characters is always enough. In every round replace all three pairs with nothing."),
         ('Am Ende gibst du die Antwort auf eine Frage zurück: Ist der Text jetzt leer? Also return text == "". Trag den Fall in deinen Befehl zum Rätsellösen ein.',
          'At the end return the answer to a question: is the text empty now? That is return text == "". Add the case to your puzzle-solving command.')],
        SOLUTIONS["brackets"],
        [P("", ("Vereinfachen, bis nichts mehr übrig ist", "Simplifying until nothing is left"),
           ("Manche Aufgaben löst man am besten, indem man sie Stück für Stück kleiner macht.", "Some tasks are best solved by making them smaller, piece by piece."),
           None,
           ("Nimm ([]){} auf Papier und streich alles durch, was sicher passt. Erst [] und {}, übrig bleibt (). Das auch. Leer, also war alles richtig. Bei ([)] kannst du nichts streichen, da stimmt etwas nicht. Das dritte neue Rätsel, „path“, ist sehr knifflig. Das darfst du auslassen, im Handbuch steht es für alle, die mehr wollen.",
            "Take ([]){} on paper and cross out everything that surely matches. First [] and {}, which leaves (). That one, too. Empty, so everything was right. With ([)] you can't cross out anything, so something is wrong. The third new puzzle, “path”, is very tricky. You can skip it. It is in the handbook for anyone who wants more."),
           ("Tauchpaare melden sich ab: Immer zwei gehen zusammen von Bord. Bleibt am Ende jemand übrig?", "Divers sign off in pairs: two at a time leave the boat. Is "
                                                                                   "anybody left over in the end?"))],
        NOTES["brackets"],
        SIGNALS, proof=lambda w: "brackets" in w.kinds),
    Mission(
        "surface",
        ("Tauche auf", "Surface"),
        ("Das Schiff wartet genau über dir. Sammle alles, was die Meridian noch braucht, und kaufe „Auftauchen“.",
         "The ship is waiting right above you. Gather everything the Meridian still needs and buy “Surface”."),
        [("Dein großes Programm kann jetzt alles besorgen, auch Relikte. Es fehlt nur noch der Einkaufszettel.",
          "Your big program can now get everything, even relics. Only the shopping list is missing."),
         ("Schreib vor das Ziel ein paar Upgrades auf den Zettel, die sich lohnen: „Tempo“, „Scheinwerfer“, „Bohrer“, „Resonanz“ und das „Sonar“ auf Stufe 2.",
          "Before the goal, put a few upgrades on the list that pay off: “Speed”, “Floodlights”, “Drill”, “Resonance” and the “Sonar” at level 2.")],
        SOLUTIONS["surface"],
        [P("", ("Alles zusammen", "Everything together"),
           ("Das ist die große Prüfung von Kapitel 1. Es kommt nichts Neues mehr, du setzt nur alle Teile zusammen, die du schon hast.", "This is the big test of chapter 1. There is nothing new, you just put together all the parts you already have."),
           None,
           ("Läuft dein Programm, schau nach, worauf es am längsten wartet. Genau dort lohnt sich die nächste Verbesserung. Du kannst auch einen Befehl nach dem anderen durch einen besseren ersetzen, ohne den Rest anzufassen.",
            "Once your program is running, check what it waits for the longest. That is exactly where the next improvement pays off. You can also replace one command after another with a better one without touching the rest."),
           ("Alle an Bord können ihre Handgriffe. Jetzt läuft das ganze Boot aus.", "Everyone on board knows their job. Now the whole boat sets sail."))],
        NOTES["surface"],
        PLANNING, upgrade="surface"),
]
