"""Zwischenschritte zu den großen Programmen: In jeder Mission entsteht ein Baustein, wird allein ausprobiert und abgehakt.

BEFORE: Schlüssel einer Kauf-Mission -> Missionen direkt davor. Danach fehlt für den Kauf nur noch das Hauptprogramm
oder der Einkaufszettel. Aufbau siehe mission.py, die Lösungen stehen in solutions.py.
"""
from .mission import CRYSTALS, DRILLS, FUNCTIONS_2, MARKET, MUSSELS, NESTED, SHOPPING, SIGNALS, SONAR, WORKSHOP, Mission, P
from .solutions import NOTES, SOLUTIONS

ONE_MORE = P(
    "", ("Ein neuer Fall beim Besorgen", "One more case for getting things"),
    ("Dein Befehl zum Besorgen fragt mit if und elif, was gebraucht wird. Lernt dein Programm etwas Neues, kommt dort nur ein elif dazu.",
     "Your command for getting things asks with if and elif what is needed. When your program learns something new, you only add one more elif there."),
    ("if ‹was› == Item.‹SCHON_DA›:\n    ‹alter_befehl›()\nelif ‹was› == Item.‹NEU›:\n    ‹neuer_befehl›()", "if ‹what› == Item.‹ALREADY_THERE›:\n    ‹old_command›()\nelif ‹what› == Item.‹NEW›:\n    ‹new_command›()"),
    ("Kopier zuerst alles, was schon klappt, in eine Datei. Dann kommt der neue Befehl dazu, dann das elif, und am Ende eine Zeile zum Ausprobieren. "
     "Den Einkaufszettel lässt du beim Ausprobieren weg, er kommt erst beim Kaufen wieder dazu.",
     "First copy everything that already works into one file. Then add the new command, then the elif, and at the end one line to try it out. "
     "Leave out the shopping list while you try things out. It comes back when you buy."),
    ("Ein neues Gericht auf dem Speiseplan: Die Kombüse bleibt, es kommt nur ein Rezept dazu.", "A new dish on the menu: the galley stays, there is just "
                                                                                         "one more recipe."))


def step(key, title, text, hints, pages, book, **needs):
    return Mission(key, title, text, hints, SOLUTIONS[key], pages, NOTES[key], book, **needs)


BEFORE = {
    "buoy": [
        step("part_nodules",
             ("Baustein 1: Knollen", "Part 1: nodules"),
             ("Ab jetzt baust du Stück für Stück dein erstes großes Programm. Der erste Baustein ist ein Befehl, der einmal alle Felder abfährt und jedes frei macht. "
              "So sammelt er die Knollen ein. Spalte 0 lässt er aus, dort stehen später Funkbojen. Benutz ihn einmal.",
              "From now on you build your first big program, piece by piece. The first part is a command that visits all tiles once and clears each one. "
              "That way it collects the nodules. It leaves out column 0, that is where radio buoys will stand later. Use it once."),
             [("Du brauchst drei Befehle: den zum Fahren, den zum Freimachen und den neuen. Die ersten beiden hast du schon.",
               "You need three commands: the one for travelling, the one for clearing and the new one. You already have the first two."),
              ("Im neuen stehen die zwei Schleifen aus „Besuche jedes Feld“. Die äußere beginnt bei 1 statt bei 0: range mit Anfang und Ende.",
               "The new one contains the two loops from “Visit every tile”. The outer one starts at 1 instead of 0: range with a start and an end."),
              ("In der inneren Schleife: zum Feld fahren, dann frei machen. Ganz unten, ohne Einrückung, rufst du den neuen Befehl auf.",
               "In the inner loop: travel to the tile, then clear it. At the very bottom, without indentation, you call the new command.")],
             [P("", ("Schritt für Schritt zusammenbauen", "Putting it together step by step"),
                ("Große Programme schreibt niemand in einem Rutsch. Man baut einen Baustein, probiert ihn aus, und erst wenn er klappt, kommt der nächste.",
                 "Nobody writes big programs in one go. You build one part, try it out, and only when it works do you add the next."),
                ("def ‹schon fertig›():\n    ‹aus einer früheren Mission›\n\ndef ‹neuer_baustein›():\n    ‹eine Runde arbeiten›\n\n‹neuer_baustein›()",
                 "def ‹already done›():\n    ‹from an earlier mission›\n\ndef ‹new_part›():\n    ‹work for one round›\n\n‹new_part›()"),
                ("Drei Missionen lang entstehen die Teile, dann setzt du sie zusammen. Bleib dabei in derselben Datei. Wichtig: In den Bausteinen steht kein while True:, "
                 "denn jeder soll nach einer Runde fertig sein.",
                 "For three missions you make the parts, then you put them together. Stay in the same file. Important: there is no while True: inside the parts, "
                 "because each one should be done after one round."),
                ("Ein Regal für die Kajüte: erst ein Brett gerade anschrauben, dann das nächste.", "A shelf for the cabin: screw on one board straight, then the "
                                                                                    "next."))],
             NESTED, names=("get_size",), looped=("collect", "move"), forms=("go", "own", "nested")),
        step("part_ore",
             ("Baustein 2: Erz", "Part 2: ore"),
             ("Baustein zwei ist ein Befehl für den Bohrdienst: Er fährt eine einzige Runde um deine zehn Bohrer. Lass ihn zweimal hintereinander "
              "laufen: In der ersten Runde baut er sie auf, in der zweiten bringt er Erz.",
              "Part two is a command for drill duty: it does a single round past your ten drills. Let it run twice in a row: in the first round it "
              "sets them up, in the second it brings ore."),
             [("Das hast du bei „Viele Bohrer auf einmal“ schon geschrieben. Kopier die beiden Befehle dafür unter deinen ersten Baustein.",
               "You already wrote this in “Many drills at once”. Copy the two commands for it below your first part."),
              ("Nur das Ende ändert sich: Statt der Endlosschleife rufst du den Befehl zweimal auf. Die Zeile für die Knollen brauchst du beim Ausprobieren nicht.",
               "Only the end changes: instead of the endless loop you call the command twice. You don't need the line for the nodules while trying it out.")],
             [P("", ("Eine Runde statt für immer", "One round instead of forever"),
                ("Bisher liefen deine Bohrer in einer Endlosschleife. Da kommt danach nichts anderes mehr dran. Ein Baustein macht nur eine Runde und gibt dann ab.",
                 "So far your drills ran in an endless loop. Nothing else gets a turn after that. A part only does one round and then hands over."),
                ("‹baustein›()\n‹baustein›()", "‹part›()\n‹part›()"),
                ("Bohrer kosten Knollen, etwa 40 für alle zehn. Hast du zu wenig, lass vorher deinen ersten Baustein laufen.",
                 "Drills cost nodules, about 40 for all ten. If you have too few, let your first part run beforehand."),
                ("Eine Wache gehen, dann übernimmt die nächste Person.", "Stand one watch, then the next person takes over."))],
             DRILLS, names=("DRILL",), looped=("build",), forms=("go", "own", "nested")),
        step("part_crystals",
             ("Baustein 3: Kristalle", "Part 3: crystals"),
             ("Baustein drei ist dein Kristallgarten: ein Befehl, der alle Felder außer Spalte 0 mit Kristallen bepflanzt, alle auf Frequenz 1. "
              "Dann wartet er und erntet alle auf einmal. Benutz ihn einmal.",
              "Part three is your crystal garden: a command that plants crystals on all tiles except column 0, all on frequency 1. Then it waits "
              "and harvests all of them at once. Use it once."),
             [("Teil es wieder auf: ein kleiner Befehl für ein einziges Feld, ein großer für alle Felder.", "Split it again: a small command for a single tile, a big one for all tiles."),
              ("Der kleine macht das Feld frei und baut. Hat das geklappt, schaltet er weiter, bis die Frequenz 1 ist.",
               "The small one clears the tile and builds. If that worked, it keeps tuning until the frequency is 1."),
              ("Der große hat dieselben zwei Schleifen wie dein Baustein für Knollen. Danach, nicht mehr in den Schleifen: 5 Sekunden warten und einmal einsammeln.",
               "The big one has the same two loops as your part for nodules. After that, no longer inside the loops: wait for 5 seconds and collect once.")],
             [P("", ("Kleiner Befehl, großer Befehl", "Small command, big command"),
                ("Aus einer Spalte Kristalle wird ein ganzes Feld. Je mehr zusammenhängen, desto mehr bringt jeder einzelne.",
                 "One column of crystals becomes a whole area. The more of them are connected, the more each single one brings."),
                ("def ‹ein_feld›():\n    ‹was auf einem Feld passiert›\n\ndef ‹alle_felder›():\n    for ‹feld› in ‹alle Felder›:\n        ‹hinfahren›\n        ‹ein_feld›()\n    ‹warten und ernten›",
                 "def ‹one_tile›():\n    ‹what happens on one tile›\n\ndef ‹all_tiles›():\n    for ‹tile› in ‹all tiles›:\n        ‹travel there›\n        ‹one_tile›()\n    ‹wait and harvest›"),
                ("Ein Kristall kostet 2 Knollen und 4 Erz. Für ein ganzes Feld brauchst du also einen Vorrat. Fehlt etwas, lass vorher deine anderen Bausteine laufen.",
                 "A crystal costs 2 nodules and 4 ore. So you need a stock for a whole area. If something is missing, let your other parts run beforehand."),
                ("Du weißt, wie man eine Schraube festzieht. Jetzt machst du das für jede Schraube an der Luke.", "You know how to tighten one screw. Now "
                                                                                                         "you do that for every screw on the "
                                                                                                         "hatch."))],
             CRYSTALS, names=("CRYSTAL",), looped=("build", "tune"), forms=("go", "own", "nested")),
    ],
    "fleet": [
        step("get_ore",
             ("Ein Befehl, der sich selbst schickt", "A command that sends itself"),
             ("Wer Erz will, braucht Knollen für die Bohrer. Bring deinem Befehl zum Besorgen beides bei: Er bekommt einen Rohstoff und eine Menge. Ist Erz gefragt, holt er zuerst sich selbst 100 Knollen. "
              "Lass ihn 50 Erz mehr besorgen, als du gerade hast.",
              "If you want ore, you need nodules for the drills. Teach your command for getting things both: it takes a resource and an amount. If ore is wanted, it first gets itself 100 nodules. "
              "Let it get 50 more ore than you have right now."),
             [("Nimm aus deinem großen Programm die Bausteine für Knollen und Erz mit. Neu ist nur der Befehl get() darunter.", "Take the parts for nodules and ore from your big program. Only the command get() below them is new."),
              ("Die Schleife kennst du aus „Sammle, bis es reicht“. Darin fragst du mit if, ob Knollen gefragt sind, und mit elif, ob es Erz ist.",
               "You know the loop from “Gather until there is enough”. Inside it, use if to ask whether nodules are wanted, and elif whether it is ore."),
              ("Beim Erz stehen zwei Zeilen: get(Item.NODULE, 100) und danach mine().", "For ore there are two lines: get(Item.NODULE, 100) and then mine().")],
             [P("", ("Erst das eine, dann das andere", "First one thing, then the other"),
                ("Beim Countdown hat sich dein Befehl mit einer kleineren Zahl aufgerufen. Hier ruft er sich mit einem anderen Rohstoff auf. Danach macht er dort weiter, wo er war.",
                 "In the countdown your command called itself with a smaller number. Here it calls itself with a different resource. After that it carries on where it was."),
                ("def ‹besorgen›(‹was›, ‹wie viel›):\n    while ‹noch nicht genug›:\n        if ‹was› == Item.‹EINS›:\n            ‹so bekommt man es›\n        elif ‹was› == Item.‹ZWEI›:\n            ‹besorgen›(Item.‹EINS›, ‹Vorrat dafür›)\n            ‹so bekommt man es›",
                 "def ‹get›(‹what›, ‹how much›):\n    while ‹not enough yet›:\n        if ‹what› == Item.‹ONE›:\n            ‹how to get it›\n        elif ‹what› == Item.‹TWO›:\n            ‹get›(Item.‹ONE›, ‹stock needed for it›)\n            ‹how to get it›"),
                ("Es hört sicher auf: Für Knollen braucht er nichts weiter, da fragt er sich nicht noch einmal selbst.", "It is sure to end: nodules need nothing else, so there it does not ask itself again."),
                ("Brot? Dafür brauche ich Mehl. Also erst Mehl besorgen, dann backen.", "Bread? I need flour for that. So get flour first, then bake."))],
             FUNCTIONS_2, names=("count",), looped=("build", "collect"), forms=("parameter", "elif", "recursion")),
        step("part_get",
             ("Ein Befehl, der alles besorgt", "One command that gets everything"),
             ("Dein Befehl zum Besorgen wird das Herz des großen Programms. Knollen und Erz kann er schon. Jetzt lernt er auch Kristalle und Daten. "
              "Lass ihn 300 Kristalle mehr besorgen, als du gerade hast.",
              "Your command for getting things becomes the heart of the big program. It already knows nodules and ore. Now it learns crystals and data, "
              "too. Let it get 300 more crystals than you have right now."),
             [("Nimm get() aus der letzten Mission. Es kommen nur zwei Fälle mit elif dazu, einer für Kristalle und einer für Daten.",
               "Take get() from the last mission. Only two cases with elif are added, one for crystals and one for data."),
              ("Vor den Kristallen besorgt er sich 250 Knollen und 500 Erz, vor den Daten 600 Kristalle und 800 Erz. Danach kommt jeweils dein Baustein dafür.",
               "Before crystals it gets itself 250 nodules and 500 ore, before data 600 crystals and 800 ore. After that comes your part for it."),
              ("Zum Ausprobieren reicht eine Zeile: Als Menge nimmst du die Zahl deiner Kristalle plus 300.", "One line is enough to try it out: as the amount, take the number of your crystals plus 300.")],
             [P("", ("Noch zwei Rohstoffe", "Two more resources"),
                ("Wer Daten will, braucht Kristalle. Wer Kristalle will, braucht Erz. Wer Erz will, braucht Knollen. Dein Befehl geht diese Kette von selbst zurück, bis er anfangen kann.",
                 "Data needs crystals. Crystals need ore. Ore needs nodules. Your command follows this chain back by itself until it can start."),
                ("if ‹was› == Item.‹EINS›:\n    ‹so bekommt man es›\nelif ‹was› == Item.‹DREI›:\n    ‹besorgen›(Item.‹EINS›, ‹Vorrat dafür›)\n    ‹besorgen›(Item.‹ZWEI›, ‹Vorrat dafür›)\n    ‹so bekommt man es›",
                 "if ‹what› == Item.‹ONE›:\n    ‹how to get it›\nelif ‹what› == Item.‹THREE›:\n    ‹get›(Item.‹ONE›, ‹stock needed for it›)\n    ‹get›(Item.‹TWO›, ‹stock needed for it›)\n    ‹how to get it›"),
                ("Die Befehle für Knollen, Erz, Kristalle und Daten hast du schon. Neu ist nur, dass einer davon jetzt den Überblick behält.",
                 "You already have the commands for nodules, ore, crystals and data. The only new thing is that one of them now keeps track."),
                ("Kuchen braucht Brotkrumen, Brot braucht Mehl, Mehl braucht Korn. Also zuerst in die Mühle.", "Cake needs breadcrumbs, bread needs flour, flour needs grain. So first to the mill."))],
             FUNCTIONS_2, names=("count",), looped=("build", "tune", "collect"), forms=("parameter", "elif", "recursion")),
        step("part_costs",
             ("Alles, was auf dem Preisschild steht", "Everything on the price tag"),
             ("Was kostet die Flotte? Dein Programm soll selbst nachschlagen und jeden Rohstoff von diesem Preisschild besorgen. Gekauft wird erst in der nächsten Mission.",
              "What does the fleet cost? Your program should look it up itself and get every resource on that price tag. Buying comes in the next mission."),
             [("Das große Programm bleibt, wie es ist. Nur die letzte Zeile zum Ausprobieren wird durch zwei neue ersetzt.", "The big program stays as it is. Only the last line for trying it out is replaced by two new ones."),
              ("get_cost(Upgrade.FLEET) gibt dir eine Tabelle. Mit for, zwei Namen und .items() gehst du Rohstoff und Menge durch.", "get_cost(Upgrade.FLEET) gives you a table. With for, two names and .items() you go through resource and amount."),
              ("In der Schleife steht eine einzige Zeile: dein get() mit genau diesen beiden Namen.", "Inside the loop there is a single line: your get() with exactly those two names.")],
             [P("", ("Das Programm liest das Preisschild", "The program reads the price tag"),
                ("Bisher hast du selbst hingeschrieben, was fehlt. Die Kosten kann dein Programm aber auch nachschlagen. Dann passt es für jedes Upgrade.",
                 "So far you wrote down yourself what is missing. But your program can also look up the cost. Then it fits every upgrade."),
                ("for ‹rohstoff›, ‹menge› in get_cost(‹Upgrade›).items():\n    ‹besorgen›(‹rohstoff›, ‹menge›)", "for ‹resource›, ‹amount› in get_cost(‹upgrade›).items():\n    ‹get›(‹resource›, ‹amount›)"),
                ("Das dauert eine Weile, es ist viel. Stell die Zeit ruhig schneller oder sieh der Drohne zu.", "This takes a while, it is a lot. Feel free to speed up time or watch the drone."),
                ("Ein Einkaufszettel, und du gehst ihn Zeile für Zeile ab.", "A shopping list, and you go through it line by line."))],
             SHOPPING, names=("get_cost",), forms=("pairs",)),
    ],
    "radio_3": [
        step("part_cipher",
             ("Dein großes Programm lernt dazu", "Your big program learns more"),
             ("Alles Gelernte kommt ins große Programm. Bau die drei neuen Rätsel ein: „sort“, „count“ und „caesar“. Lass es dann 100 Daten mehr "
              "besorgen, als du gerade hast.",
              "Everything you have learned goes into the big program. Build in the three new puzzles: “sort”, “count” and “caesar”. Then let it "
              "get 100 more data than you have right now."),
             [("Du änderst nur eine einzige Stelle: den Befehl, der die Rätsel löst. Dort kommen drei Fälle dazu. Alles andere bleibt.",
               "You only change a single place: the command that solves the puzzles. Add three cases there. Everything else stays."),
              ("Aus „Knack die Geheimschrift“ hast du alle drei schon. Vergiss nicht, auch den Befehl zum Entschlüsseln mitzunehmen.",
               "You already have all three from “Crack the secret code”. Don't forget to bring along the command for decoding, too."),
              ("Lass den Einkaufszettel weg und ruf stattdessen deinen Befehl zum Besorgen auf: mit Item.DATA und der Zahl deiner Daten plus 100.",
               "Leave out the shopping list and call your command for getting things instead: with Item.DATA and the number of your data plus 100.")],
             [P("", ("Austauschen, ohne den Rest anzufassen", "Swapping a part without touching the rest"),
                ("Hier zahlt sich aus, dass dein Programm aus Befehlen besteht: Der Teil für die Rätsel wird besser, und alle anderen merken davon gar nichts.",
                 "Here it pays off that your program consists of commands: the part for the puzzles gets better, and all the others don't even notice."),
                None,
                ("Solange der Befehl gleich heißt und dieselben Angaben bekommt, kannst du sein Inneres ändern, wie du willst. Genau so arbeiten große Teams an einem Programm.",
                 "As long as the command keeps its name and takes the same values, you can change its inside however you like. That is exactly how big teams work on one program."),
                ("Eine neue Birne für den Scheinwerfer: Die Halterung bleibt dran.", "A new bulb for the floodlight: the mount stays on."))],
             SIGNALS, names=("receive", "send", "count"), looped=("send",), forms=("recursion", "elif", "letters", "return")),
    ],
    "surface": [
        step("part_answers",
             ("Alle Rätsel in einem Programm", "All puzzles in one program"),
             ("Der Funkraum wird fertig: Bau auch „primes“ und „brackets“ in dein großes Programm ein und lass es damit 100 Daten mehr besorgen, "
              "als du gerade hast.",
              "The radio room is nearly complete: build “primes” and “brackets” into your big program as well and let it get 100 more data than "
              "you have right now."),
             [("Wie beim letzten Mal: Nur der Befehl, der die Rätsel löst, bekommt zwei neue Fälle.", "Just like last time: only the command that solves the puzzles gets two new cases."),
              ("Kopier aus „Alle Primzahlen“ und „Passen die Klammern?“ auch die Befehle mit, die dabei helfen. Danach kennt dein Programm acht Rätsel.",
               "From “All the primes” and “Do the brackets match?”, also copy the commands that help with them. After that your program knows eight puzzles."),
              ("Zum Ausprobieren wieder eine Zeile: Daten besorgen, deine jetzigen plus 100.", "Again one line to try it out: get data, your current amount plus 100.")],
             [P("", ("Ordnung in einem langen Programm", "Keeping a long program tidy"),
                ("Dein Programm hat jetzt über hundert Zeilen. Das macht nichts, solange jeder Befehl eine einzige Sache kann und sein Name sagt, welche.",
                 "Your program now has more than a hundred lines. That is fine as long as every command does one single thing and its name says which."),
                None,
                ("Halte dich an eine Reihenfolge: oben die kleinen Helfer, darunter die Bausteine, die sie benutzen, ganz unten das Hauptprogramm. Eine Zeile mit # davor hilft dir beim Wiederfinden.",
                 "Stick to an order: small helpers at the top, below them the parts that use them, the main program at the very bottom. A line starting with # helps you find things again."),
                ("Die Werkzeugwand im Maschinenraum: Jedes Werkzeug hat seinen Platz.", "The tool wall in the engine room: every tool has its place."))],
             SIGNALS, names=("receive", "send", "count", "replace"), looped=("send", "append"), forms=("recursion", "elif", "yesno", "return")),
        step("part_relics",
             ("Relikte auf Bestellung", "Relics on demand"),
             ("Der Meridian fehlen vor allem Relikte. Bring deinem großen Programm bei, auch sie zu besorgen. Lass es 20 mehr holen, als du gerade "
              "hast.",
              "What the Meridian lacks most is relics. Teach your big program to get them as well. Let it get 20 more than you have right now."),
             [("Deine beiden Befehle für die Wracks aus „Finde Wracks schneller“ passen unverändert hinein.", "Your two commands for the wrecks from “Find wrecks faster” fit in without changes."),
              ("Beim Besorgen kommt ein elif dazu: Ist Item.RELIC gefragt, sucht die Drohne ein Wrack. Vorher muss sie dafür nichts holen.",
               "Getting things needs one more elif: if Item.RELIC is wanted, the drone looks for a wreck. It doesn't have to get anything beforehand.")],
             [ONE_MORE], SONAR, names=("sonar", "salvage"), looped=("salvage",), forms=("recursion", "elif", "early")),
    ],
    "workshop": [
        step("part_pearls",
             ("Perlen auf Bestellung", "Pearls on demand"),
             ("Gartenarbeit für dein großes Programm. Bring ihm die Muscheln bei: eine Reihe bauen, sortieren, ernten. Lass es 100 Perlen mehr "
              "besorgen, als du gerade hast.",
              "Gardening for your big program. Teach it about mussels: build a row, sort it, harvest it. Let it get 100 more pearls than you have "
              "right now."),
             [("Mach aus deiner sortierten Muschelreihe einen eigenen Befehl, ohne Endlosschleife. Er beginnt in Spalte 1, denn in Spalte 0 stehen die Bojen.",
               "Turn your sorted row of mussels into a command of its own, without an endless loop. It starts in column 1, because the buoys stand in column 0."),
              ("Vor dem Bauen braucht er Vorrat. Lass das Besorgen vorher 12.000 Kristalle und 600 Knollen holen, das reicht für jede Reihe.",
               "It needs a stock before building. Let the getting command fetch 12,000 crystals and 600 nodules first, that is enough for any row."),
              ("Zum Ausprobieren: Item.PEARL besorgen, deine jetzigen plus 100.", "To try it out: get Item.PEARL, your current amount plus 100.")],
             [ONE_MORE], MUSSELS, names=("swap", "MUSSEL"), looped=("build", "swap"), forms=("recursion", "elif")),
        step("part_coins",
             ("Münzen auf Bestellung", "Coins on demand"),
             ("Jetzt fehlt noch die Bordkasse. Dein großes Programm soll Waren besorgen und verkaufen, wenn sie teuer sind. Lass es 200 Münzen "
              "mehr verdienen, als du gerade hast.",
              "Now only the ship’s cash box is missing. Your big program should get goods and sell them when they are expensive. Let it earn 200 "
              "more coins than you have right now."),
             [("Aus dem Handeln mit mehreren Waren wird ein Befehl, der alle Waren einmal durchgeht und dann eine Sekunde wartet. Die Endlosschleife fällt weg.",
               "Trading with several goods becomes a command that goes through all goods once and then waits for a second. The endless loop goes away."),
              ("Bevor er nach dem Preis fragt, besorgt er sich die Ware. So steht er nie mit leeren Händen da.", "Before asking for the price, it gets the goods. That way it never stands there empty-handed."),
              ("Beim Besorgen kommt ein elif für Item.COIN dazu.", "Getting things needs one more elif for Item.COIN.")],
             [ONE_MORE], MARKET, names=("get_price", "sell"), looped=("sell",), forms=("recursion", "elif", "list")),
    ],
    "station": [
        step("part_make",
             ("Teile auf Bestellung", "Parts on demand"),
             ("Der letzte Baustein: Dein großes Programm soll auch Teile besorgen können, indem es sie in der Werkstatt baut. Lass es einen Motor mehr besorgen, als du gerade hast.",
              "The last part: your big program should also be able to get parts by building them in the workshop. Let it get one more engine than you have right now."),
             [("Beim Besorgen reicht ein else: Alles, was kein Rohstoff ist, wird in der Werkstatt gebaut.", "An else is enough for getting things: everything that is not a raw material is built in the workshop."),
              ("Den Befehl zum Herstellen hast du aus „Baue einen Motor“. Statt sich selbst aufzurufen, bittet er jetzt das Besorgen um jedes Teil.",
               "You have the command for making things from “Build an engine”. Instead of calling itself, it now asks the getting command for every part.")],
             [P("", ("Zwei Befehle, die sich gegenseitig helfen", "Two commands that help each other"),
                ("Das Herstellen fragt das Besorgen nach den Teilen. Muss ein Teil selbst erst gebaut werden, ruft das Besorgen wieder das Herstellen auf.",
                 "Making asks getting for the parts. If a part has to be built first, getting calls making again."),
                ("def ‹herstellen›(‹was›):\n    for ‹teil›, ‹menge› in ‹Bauplan›:\n        ‹besorgen›(‹teil›, ‹menge›)\n    ‹zusammenbauen›\n\ndef ‹besorgen›(‹was›, ‹wie viel›):\n    while ‹noch nicht genug›:\n        if ‹Rohstoff?›:\n            ‹holen›\n        else:\n            ‹herstellen›(‹was›)",
                 "def ‹make›(‹what›):\n    for ‹part›, ‹amount› in ‹recipe›:\n        ‹get›(‹part›, ‹amount›)\n    ‹put it together›\n\ndef ‹get›(‹what›, ‹how much›):\n    while ‹not enough yet›:\n        if ‹raw material?›:\n            ‹fetch it›\n        else:\n            ‹make›(‹what›)"),
                ("Dreh dich im Kopf nicht im Kreis. Prüf nur zwei Dinge: Bittet das Herstellen um das richtige Teil? Und landet das Besorgen am Ende immer bei einem Rohstoff?",
                 "Don't go round in circles in your head. Just check two things: does making ask for the right part? And does getting always end up at a raw material?"),
                ("Die Kombüse fragt das Lager nach Brot. Gibt es keins, bittet das Lager sie, erst eins zu backen.", "The galley asks the store for "
                                                                                                                 "bread. If there is none, the "
                                                                                                                 "store asks the galley to bake "
                                                                                                                 "some first."))],
             WORKSHOP, names=("craft", "get_recipe"), looped=("craft",), forms=("elif", "else", "recursion", "pairs")),
    ],
}
