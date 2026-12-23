"""Missionen „Reparier das Programm“: je ein typischer Anfängerfehler. topics.py steckt sie hinter die Mission in AFTER.

Die Übungsdatei beginnt mit dem kaputten Programm (starter) und läuft neben der Farm. bench=() heißt: Es gibt keinen Befehl
zum Ausprobieren, der Probelauf in trials.py prüft die Ausgabe. Zwei weitere mit eigenen Befehlen stehen in topics.py.
"""
from .mission import DEFINING, LOOPING, MISTAKES, VALUES, Mission, P

AFTER = {
    "repeat": Mission(
        "fix_loop",
        ("Reparier die Schleife", "Repair the loop"),
        ("Dieses Programm soll dreimal „Ahoy!“ rufen. Python startet es aber nicht einmal. Zwei Fehler haben sich eingeschlichen. Öffne es und "
         "bring es in Ordnung.",
         "This program should call “Ahoy!” three times. But Python does not even start it. Two mistakes have crept in. Open it and fix it."),
        [("Klick auf „Start“ und lies die rote Meldung. Sie nennt die Zeile. Vergleich diese Zeile Zeichen für Zeichen mit deiner Schleife von vorhin.",
          "Click “Start” and read the red message. It names the line. Compare that line with your earlier loop, character by character."),
         ("Der erste Fehler ist ein Zeichen, das am Ende der Zeile mit for fehlt. Danach zeigt Python den zweiten: Was wiederholt werden soll, muss eingerückt sein.",
          "The first mistake is a character missing at the end of the line with for. After that Python shows the second one: what should be repeated has to be indented.")],
        "for i in range(3):\n    print(\"Ahoy!\")",
        [P("", ("Fehlermeldungen sind Hinweise", "Error messages are clues"),
           ("Jeder macht beim Programmieren Fehler, auch Profis. Python hört dann auf und sagt dir, in welcher Zeile es hängt.",
            "Everybody makes mistakes when programming, even professionals. Python then stops and tells you which line it is stuck on."),
           None,
           ("Python meldet immer nur den ersten Fehler, den es findet. Behebe ihn und starte neu. Kommt danach eine andere Meldung, ist das ein gutes Zeichen: Du bist einen Schritt weiter.",
            "Python always reports only the first mistake it finds. Fix it and start again. If a different message comes up, that is a good sign: you are one step further."),
           ("Der Kompass sagt nicht „Du steuerst schlecht“. Er zeigt, wo es langgeht.", "The compass does not say “You are steering badly”. It shows "
                                                                                      "the way."))],
        [("for i in range(3):", "Hier fehlte der Doppelpunkt.", "The colon was missing here."),
         ("print(\"Ahoy!\")", "Hier fehlten die 4 Leerzeichen davor.", "The 4 spaces in front were missing here.")],
        LOOPING, names=("range",), looped=("print",), bench=(), starter="for i in range(3)\nprint(\"Ahoy!\")\n"),
    "shop": Mission(
        "fix_name",
        ("Reparier den Namen", "Repair the name"),
        ("Dieses Programm soll zeigen, wie viele Knollen du nach der nächsten Ernte hättest, wenn sie 5 bringt. Mitten in der Arbeit bricht es ab. "
         "Es hat zwei Fehler. Öffne es und bring es in Ordnung.",
         "This program should show how many nodules you would have after the next harvest if it brings 5. It stops in the middle of its work. It "
         "has two mistakes. Open it and fix it."),
        [("Beide Male findet Python einen Namen nicht. Such in der Meldung das Wort in Anführungszeichen: Genau so steht es im Programm.",
          "Both times Python can't find a name. Look for the word in quotation marks in the message: that is exactly how it is written in the program."),
         ("Eine Variable muss überall gleich geschrieben sein. Und Befehle wie print schreibt man klein.",
          "A variable has to be spelled the same everywhere. And commands such as print are written in lower case.")],
        "nodules = count(Item.NODULE)\nafter = nodules + 5\nprint(after)",
        [P("", ("NameError: Den Namen kennt Python nicht", "NameError: Python does not know this name"),
           ("Python rät nie, was du gemeint haben könntest. Ein Buchstabe zu wenig oder ein großer statt ein kleiner, und es ist für Python ein anderer Name.",
            "Python never guesses what you might have meant. One letter missing, or a capital instead of a small one, and to Python it is a different name."),
           None,
           ("Bei NameError vergleichst du zwei Stellen: die Zeile aus der Meldung und die Zeile, in der du den Namen zum ersten Mal benutzt hast.",
            "With a NameError you compare two places: the line in the message and the line where you first used the name."),
           ("Du funkst „Meridan“, aber das Boot heißt „Meridian“. Niemand antwortet.", "You call “Meridan” on the radio, but the boat is called “Meridian”. "
                                                                             "Nobody answers."))],
        [("after = nodules + 5", "Hier stand nodule, ohne s am Ende.", "It said nodule here, without the s at the end."),
         ("print(after)", "Hier stand Print mit großem P.", "It said Print here, with a capital P.")],
        VALUES, names=("count", "print"), forms=("variable", "calc"), bench=(),
        starter="nodules = count(Item.NODULE)\nafter = nodule + 5\nPrint(after)\n"),
    "own_command": Mission(
        "fix_call",
        ("Es passiert einfach nichts", "Nothing happens at all"),
        ("Dieses Programm soll zweimal grüßen. Es läuft ohne Fehlermeldung durch, aber an Bord bleibt es still. Öffne es und finde heraus, warum "
         "nichts erscheint.",
         "This program should greet twice. It runs without an error message, but the boat stays silent. Open it and find out why nothing appears."),
        [("Der eigene Befehl selbst ist in Ordnung. Schau dir die beiden Zeilen ganz unten an: Was ist dort anders als bei jedem anderen Befehl?",
          "The command itself is fine. Look at the two lines at the bottom: what is different there from every other command?"),
         ("Ein Befehl wird erst ausgeführt, wenn hinter seinem Namen Klammern stehen, auch wenn sie leer sind.",
          "A command is only carried out if there are brackets after its name, even if they are empty.")],
        "def greet():\n    print(\"Ahoy!\")\n\ngreet()\ngreet()",
        [P("", ("Wenn nichts passiert und nichts rot ist", "When nothing happens and nothing is red"),
           ("Manche Fehler sind für Python keine. Ohne Klammern ist ein Befehl nur ein Name. Python liest ihn, nickt und geht zur nächsten Zeile.",
            "Some mistakes are not mistakes to Python. Without brackets a command is just a name. Python reads it, nods and goes on to the next line."),
           None,
           ("Frag dich dann bei jeder Zeile: Kommt das Programm hier vorbei? Mit „Schritt“ siehst du, welche Zeilen wirklich laufen. Die unter def laufen nur, wenn der Befehl aufgerufen wird.",
            "Then ask yourself for every line: does the program get here? With “Step” you can see which lines really run. Those below def only run when the command is called."),
           ("Das Wort „Licht“ auf einem Zettel macht noch keine Lampe an. Jemand muss den Schalter drücken.", "The word “light” on a note does not "
                                                                                                           "turn on a lamp. Somebody has to press "
                                                                                                           "the switch."))],
        [("greet()", "Hier fehlten die Klammern, also wurde der Befehl nie ausgeführt.", "The brackets were missing here, so the command was never carried out."),
         ("greet()", "Hier auch.", "Here, too.")],
        DEFINING, names=("print",), forms=("own",), bench=(), starter="def greet():\n    print(\"Ahoy!\")\n\ngreet\ngreet\n"),
    "count_from": Mission(
        "fix_range",
        ("Es zählt, aber falsch", "It counts, but wrongly"),
        ("Dieses Programm soll die Zahlen von 1 bis 10 verdoppeln und jedes Ergebnis anzeigen, also 2, 4, 6 und so weiter bis 20. Es meldet aber "
         "nur eine einzige Zahl. Es hat zwei Fehler. Öffne es und bring es in Ordnung.",
         "This program should double the numbers from 1 to 10 and show every result, so 2, 4, 6 and so on up to 20. But it only reports a single "
         "number. It has two mistakes. Open it and fix it."),
        [("Zuerst die Frage: Welche Zeilen gehören zur Schleife und laufen jedes Mal? Schau auf die Einrückung.",
          "First the question: which lines belong to the loop and run every time? Look at the indentation."),
         ("Kommen dann neun Zahlen statt zehn, fehlt die letzte. Denk daran, dass range vor der zweiten Zahl aufhört.",
          "If you then get nine numbers instead of ten, the last one is missing. Remember that range stops before the second number.")],
        "for number in range(1, 11):\n    double = number * 2\n    print(double)",
        [P("", ("Es läuft, aber das Ergebnis stimmt nicht", "It runs, but the result is wrong"),
           ("Python tut genau, was dasteht, auch wenn du etwas anderes gemeint hast. Dann gibt es keine Fehlermeldung, nur ein falsches Ergebnis.",
            "Python does exactly what it says, even if you meant something else. Then there is no error message, just a wrong result."),
           None,
           ("Vergleiche, was du erwartest, mit dem, was du siehst. Zwei Klassiker bei Schleifen: Eine Zeile steht neben der Schleife statt darin, und die Schleife hört eins zu früh auf.",
            "Compare what you expect with what you see. Two classics with loops: a line stands next to the loop instead of inside it, and the loop stops one too early."),
           ("Du zählst die Bullaugen und vergisst das letzte.", "You count the portholes and forget the last one."))],
        [("for number in range(1, 11):", "Hier stand 10. Dann ist nach der 9 Schluss.", "It said 10 here. Then it is over after 9."),
         ("print(double)", "Stand neben der Schleife, deshalb kam nur das letzte Ergebnis.", "Stood next to the loop, so only the last result appeared.")],
        MISTAKES, names=("range", "print"), looped=("print",), forms=("counter", "calc"), bench=(),
        starter="for number in range(1, 10):\n    double = number * 2\nprint(double)\n"),
}
