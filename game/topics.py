"""Missionen zum Python-Handwerk, die zwischen die Missionen aus route1.py bis route4.py gesteckt werden.

AFTER: Schlüssel einer Mission -> Missionen, die direkt danach kommen. Viele davon prüft der Prüfstand (bench):
Nach dem Programm ruft das Spiel den Befehl des Spielers mit mehreren Werten auf. Aufbau siehe mission.py.
"""
from .mission import (DECIDING, DEFINING, FUNCTIONS_2, LISTS, LISTS_2, LOOPING, MISTAKES, MODULES, NESTED, OUTSIDE, PLANNING, SEARCHING,
                      TEXT, VALUES, Mission, P)
from . import repairs
from .solutions import GO

REPAIR_1 = "def middle(a, b)\n    total = a + b\n    total / 2\n"
REPAIR_2 = ("def longest(words):\n    best = \"\"\n    for word in words:\n        if len(word) < len(best):\n            best = word\n"
            "        return best\n")

AFTER = {
    # ----------------------------------------------------------------- Mitdenken
    "name_it": [Mission(
        "sentence",
        ("Sag es in einem Satz", "Say it in a sentence"),
        ("Eine Zahl allein ist noch kein Bericht. Lass dein Programm in einem ganzen Satz sagen, wie viele Knollen du hast. Die Zahl soll mitten "
         "im Satz stehen.",
         "A number alone is not a report. Let your program say in a full sentence how many nodules you have. The number should be in the middle of "
         "the sentence."),
        [("Merk dir zuerst die Zahl in einer Variable, wie in der letzten Mission.", "First remember the number in a variable, as in the last mission."),
         ("Vor das erste Anführungszeichen kommt ein f. Im Satz steht der Name der Variable in geschweiften Klammern.",
          "Put an f in front of the first quotation mark. Inside the sentence the name of the variable goes in curly brackets.")],
        "amount = count(Item.NODULE)\nprint(f\"I have {amount} nodules\")",
        [P("fstring", ("Werte in einen Text einsetzen", "Putting values into a text"),
           ("Normal zeigt print() einen Text genau so an, wie er dasteht. Mit einem f davor darf der Text Lücken haben, die Python selbst ausfüllt.",
            "Normally print() shows a text exactly as it is. With an f in front, the text may have gaps that Python fills in by itself."),
           ("print(f\"‹Satzanfang› {‹variable›} ‹Rest vom Satz›\")", "print(f\"‹start of sentence› {‹variable›} ‹rest of sentence›\")"),
           ("Geschweifte Klammern bekommst du auf einer deutschen Tastatur mit AltGr und 7 oder 0. Vergisst du das f, stehen die Klammern einfach so im Text.",
            "The curly brackets are the gap. If you forget the f, the brackets simply show up in the text."),
           ("Ein Vordruck: „Tag ____, Tiefe ____ Meter.“ Python trägt die Werte ein.", "A form: “Day ____, depth ____ metres.” Python fills "
                                                                                            "in the values."))],
        [("amount = ", "Merkt sich die Zahl.", "Remembers the number."), ("print(f", "Das f macht aus {amount} den Wert der Variable.", "The f turns {amount} into the value of the variable.")],
        TEXT, names=("count", "print"), forms=("fstring",))],
    # ----------------------------------------------------------------- Erz fördern
    "compare": [Mission(
        "both",
        ("Zwei Dinge müssen stimmen", "Two things have to be true"),
        ("Das Lager soll nicht überlaufen. Sammle nur, wenn eine Knolle reif ist und du gleichzeitig weniger als 500 Knollen im Lager hast. Willst "
         "du zusehen, lass dein Programm vorher 5 Sekunden warten, damit etwas wächst.",
         "The store must not overflow. Only collect if a nodule is ripe and you have fewer than 500 nodules in stock at the same time. If you want "
         "to watch, let your program wait 5 seconds first so that something grows."),
        [("Das ist ein einziges if. Dahinter stehen zwei Fragen.", "This is a single if. Two questions follow it."),
         ("Die Fragen kennst du: Kann ich sammeln? Ist die Zahl der Knollen kleiner als 500? Dazwischen steht and.",
          "You know the questions: can I collect? Is the number of nodules less than 500? Put and between them.")],
        "if can_collect() and count(Item.NODULE) < 500:\n    collect()",
        [P("and", ("and: beides muss stimmen", "and: both have to be true"),
           ("Verbindet zwei Fragen zu einer. Die Antwort ist nur dann ja, wenn beide ja sagen.", "Joins two questions into one. The answer is only yes if both say yes."),
           ("if ‹erste Frage› and ‹zweite Frage›:\n    ‹tun›", "if ‹first question› and ‹second question›:\n    ‹do it›"),
           ("Links und rechts von and steht jeweils eine ganze Frage. „Zahl größer 3 und kleiner 9“ braucht also zweimal die Zahl.",
            "There is a complete question on each side of and. So “number above 3 and below 9” needs the number twice."),
           ("Wir tauchen, wenn die Luke zu ist und alle an Bord sind.", "We dive if the hatch is closed and everyone is on board."))],
        [("if can_collect() and", "Beide Fragen müssen mit ja beantwortet werden.", "Both questions have to be answered with yes."), ("collect()", "Nur dann wird gesammelt.", "Only then it collects.")],
        DECIDING, names=("can_collect", "count", "collect"), forms=("if", "and", "compare")),
      Mission(
        "either",
        ("Eins von beiden reicht", "One of the two is enough"),
        ("Bau eine Warnlampe fürs Lager: Dein Programm soll Alarm schlagen, wenn du weniger als 20 Knollen oder weniger als 20 Erz hast. Eins "
         "davon reicht schon für den Alarm.",
         "Build a warning light for the store: your program should raise the alarm if you have fewer than 20 nodules or less than 20 ore. One of "
         "them is enough for the alarm."),
        [("Wie eben: ein if mit zwei Fragen. Nur das Wort in der Mitte ist ein anderes.", "As before: one if with two questions. Only the word in the middle is different."),
         ("Erz heißt Item.ORE. Die beiden Vergleiche stehen links und rechts von or, darunter zeigst du mit print() eine Warnung an.",
          "Ore is Item.ORE. The two comparisons go left and right of or, below it you show a warning with print().")],
        "if count(Item.NODULE) < 20 or count(Item.ORE) < 20:\n    print(\"Supplies are low!\")",
        [P("or", ("or: eins reicht", "or: one is enough"),
           ("Auch or verbindet zwei Fragen. Hier ist die Antwort schon dann ja, wenn mindestens eine ja sagt.", "or joins two questions as well. Here the answer is already yes if at least one says yes."),
           ("if ‹erste Frage› or ‹zweite Frage›:\n    ‹tun›", "if ‹first question› or ‹second question›:\n    ‹do it›"),
           ("Mischst du and und or, dann setz Klammern um das, was zusammengehört. Sonst rechnet Python zuerst das and aus, und das ist leicht zu übersehen.",
            "If you mix and and or, put brackets around what belongs together. Otherwise Python works out the and first, which is easy to miss."),
           ("Wir bleiben im Hafen, wenn es stürmt oder der Motor streikt.", "We stay in port if there is a storm or the engine is on strike."))],
        [("if count(Item.NODULE) < 20 or", "Fehlt eins von beiden, geht es hinein.", "If either is short, it goes in."), ("print(", "Die Warnung.", "The warning.")],
        DECIDING, names=("count", "print"), forms=("if", "or", "compare"))],
    # ----------------------------------------------------------------- Eigene Befehle
    "limit": [Mission(
        "stop_when",
        ("Hör auf, wenn es reicht", "Stop when it is enough"),
        ("Auch die längste Schicht hat ein Ende. Die Drohne soll ohne Ende sammeln, aber aufhören, sobald du mehr als 100 Knollen hast. Danach "
         "soll sie „Fertig“ melden. Ein neues Wort beendet die Schleife.",
         "Even the longest shift comes to an end. The drone should collect forever, but stop as soon as you have more than 100 nodules. Then it "
         "should report “Done”. A new word ends the loop."),
        [("Fang mit deiner Endlosschleife an. Nach dem Sammeln kommt die Frage, ob es schon reicht.", "Start with your endless loop. After collecting, ask whether it is enough."),
         ("Unter dem if steht nur ein einziges Wort: break. Die Meldung steht ganz unten und ist nicht eingerückt.",
          "Below the if there is just a single word: break. The message goes at the very bottom and is not indented.")],
        "while True:\n    collect()\n    if count(Item.NODULE) > 100:\n        break\nprint(\"Done\")",
        [P("break", ("break: raus aus der Schleife", "break: leave the loop"),
           ("Beendet die Schleife sofort, auch eine Endlosschleife. Weiter geht es mit der ersten Zeile hinter der Schleife.",
            "Ends the loop at once, even an endless one. The program carries on with the first line after the loop."),
           ("while True:\n    ‹immer wieder›\n    if ‹reicht es?›:\n        break\n‹danach›", "while True:\n    ‹again and again›\n    if ‹is it enough?›:\n        break\n‹afterwards›"),
           ("break steht fast immer in einem if. Sonst wäre schon nach der ersten Runde Schluss. Es beendet nur die Schleife, in der es selbst steht.",
            "break is almost always inside an if. Otherwise it would be over after the first round. It only ends the loop it is in."),
           ("Pump das Wasser ab, immer wieder. Ist der Boden trocken? Dann hör auf. Danach: Pumpe wegräumen.", "Pump out the water, again and again. Is the floor dry? "
                                                                                          "Then stop. Afterwards: put the pump away."))],
        [("while True:", "Eigentlich für immer.", "Forever, really."), ("if count(", "Nach jedem Sammeln: Reicht es schon?", "After every collecting: is it enough yet?"),
         ("break", "Ja? Dann raus aus der Schleife.", "Yes? Then leave the loop."), ("print(", "Erst hier geht es weiter, wenn die Schleife vorbei ist.", "It only gets here once the loop is over.")],
        LOOPING, names=("count",), looped=("collect",), forms=("endless", "if", "break"))],
    # ----------------------------------------------------------------- Das ganze Gebiet
    "count_from": [Mission(
        "tally_up",
        ("Zähl selbst mit", "Keep count yourself"),
        ("Strichliste führen: Lass die Drohne zehn Runden lang nachsehen, ob etwas reif ist, und es dann einsammeln. Zähl mit, wie oft es geklappt "
         "hat, und zeig am Ende die Zahl. Nimm dafür das neue Zeichen fürs Dazuzählen.",
         "Keep a tally: let the drone check for ten rounds whether something is ripe and collect it if so. Count how often it worked and show the "
         "number at the end. Use the new sign for adding."),
        [("Vor der Schleife legst du eine Variable mit dem Wert 0 an. Das ist deine Strichliste.", "Before the loop, create a variable with the value 0. That is your tally sheet."),
         ("Im if steht erst das Einsammeln und dann eine Zeile, die 1 dazuzählt. Warte in jeder Runde eine Sekunde. Das print() kommt nach der Schleife.",
          "Inside the if, first collect and then add 1 on the next line. Wait one second in every round. The print() goes after the loop.")],
        "found = 0\nfor i in range(10):\n    if can_collect():\n        collect()\n        found += 1\n    wait(1)\nprint(found)",
        [P("add glue", ("+= : dazuzählen", "+= : add to it"),
           ("Erhöht eine Variable um einen Wert. Was vorher drin war, bleibt erhalten und wird mehr.", "Increases a variable by a value. What was in it before is kept and grows."),
           ("‹zähler› = 0\nfor ‹runde› in range(‹wie oft›):\n    ‹zähler› += ‹wie viel dazu›\nprint(‹zähler›)",
            "‹counter› = 0\nfor ‹round› in range(‹how often›):\n    ‹counter› += ‹how much more›\nprint(‹counter›)"),
           ("Die 0 muss vor der Schleife stehen. Steht sie darin, fängst du in jeder Runde von vorn an. Genauso gibt es -= zum Abziehen.",
            "The 0 has to be before the loop. Inside it you would start from scratch in every round. There is also -= for subtracting."),
           ("Eine Strichliste: Für jeden Wal vor dem Bullauge kommt ein Strich dazu.", "A tally sheet: one more stroke for every whale outside the porthole."))],
        [("found = 0", "Die Strichliste ist am Anfang leer.", "The tally sheet starts out empty."), ("found += 1", "Ein Strich mehr.", "One more stroke."),
         ("print(found)", "Nicht eingerückt, also erst ganz am Ende.", "Not indented, so only at the very end.")],
        LOOPING, names=("can_collect", "collect", "print"), looped=("collect",), forms=("for", "if", "add"))],
    "every_second": [Mission(
        "skip",
        ("Überspring eine Runde", "Skip a round"),
        ("Jede dritte Wache ist frei. Zeig die Zahlen von 0 bis 9 an, aber lass alle aus, die sich durch 3 teilen lassen. Ein neues Wort überspringt solche Runden.", "Every third watch is free. Show the numbers from "
                                                                                                "0 to 9, but leave out all that can be divided by "
                                                                                                "3. A new word skips those rounds."),
        [("Die Frage nach dem Rest kennst du aus der letzten Mission. Diesmal ist es der Rest bei 3.", "You know the question about the remainder from the last mission. This time it is the remainder of 3."),
         ("Bleibt kein Rest, schreib continue. Das print() steht darunter in der Schleife, aber nicht im if.", "If there is no remainder, write continue. The print() goes below, inside the loop but not inside the if.")],
        "for n in range(10):\n    if n % 3 == 0:\n        continue\n    print(n)",
        [P("continue", ("continue: gleich zur nächsten Runde", "continue: straight to the next round"),
           ("Überspringt den Rest dieser einen Runde. Die Schleife läuft danach ganz normal mit der nächsten weiter.", "Skips the rest of this one round. After that the loop carries on normally with the next one."),
           ("for ‹runde› in range(‹wie oft›):\n    if ‹uninteressant?›:\n        continue\n    ‹nur für die anderen›", "for ‹round› in range(‹how often›):\n    if ‹not interesting?›:\n        continue\n    ‹only for the others›"),
           ("Der Unterschied: break beendet die ganze Schleife, continue nur die eine Runde.", "The difference: break ends the whole loop, continue only the one round."),
           ("Geh alle Funksprüche durch. Nur Rauschen? Weg damit, nächster. Alle anderen liest du.", "Go through all radio messages. Only static? Away "
                                                                                                 "with it, next one. Read all the others."))],
        [("if n % 3 == 0:", "Teilbar durch 3?", "Divisible by 3?"), ("continue", "Dann gleich zur nächsten Zahl.", "Then straight to the next number."), ("print(n)", "Kommt nur bei den übrigen an die Reihe.", "Only gets its turn for the remaining ones.")],
        LOOPING, names=("print",), forms=("for", "if", "second", "continue"))],
    # ----------------------------------------------------------------- Befehle, die antworten
    "return": [Mission(
        "tested",
        ("Ab auf den Prüfstand", "Onto the test bench"),
        ("Was an Bord kommt, wird vorher geprüft. Erfinde einen Befehl mit dem Namen double. Er bekommt eine Zahl und antwortet mit dem Doppelten. "
         "Starte dein Programm, dann probiert das Spiel ihn aus.",
         "Everything is tested before it comes on board. Invent a command called double. It gets a number and answers with twice as much. Run your "
         "program and the game will try it out."),
        [("Das ist der Aufbau aus der letzten Mission: def, der Name, eine Angabe in Klammern, darunter return.", "This is the structure from the last mission: def, the name, a value in brackets, return below it."),
         ("Hinter return steht die Angabe mal 2. Malnehmen geht mit einem Stern.", "After return comes the value times 2. Multiplying uses a star.")],
        "def double(number):\n    return number * 2",
        [P("", ("Der Prüfstand", "The test bench"),
           ("Ab jetzt prüft das Spiel manche Befehle richtig: Es ruft sie mit mehreren Werten auf und vergleicht die Antworten. Was herauskam, steht unten in der Ausgabe.",
            "From now on the game really tests some commands: it calls them with several values and compares the answers. The results show up in the output below."),
           None,
           ("Der Name muss genau stimmen, und der Befehl muss mit return antworten. print() zählt nicht, denn das zeigt nur etwas an. Selbst aufrufen musst du ihn diesmal nicht. "
            "Solche Aufgaben löst du in einer eigenen Übungsdatei. Deine Drohne arbeitet solange mit deinem anderen Programm weiter.",
            "The name has to match exactly, and the command has to answer with return. print() does not count, because it only shows something. You don't have to call it yourself this time. "
            "You solve such tasks in an exercise file of its own. Meanwhile your drone carries on with your other program."),
           ("Ein neuer Tiefenmesser: Prüf ihn zuerst dort, wo du die Tiefe schon kennst.", "A new depth gauge: test it first in a place where "
                                                                                               "you already know the depth."))],
        [("def double(number):", "Der Name steht so in der Aufgabe.", "The name is given in the task."), ("return number * 2", "Das ist die Antwort, die geprüft wird.", "This is the answer that gets tested.")],
        DEFINING, forms=("return",), bench=("double(4) -> 8", "double(0) -> 0", "double(15) -> 30", "double(-3) -> -6")),
      Mission(
        "larger",
        ("Wer ist größer?", "Which one is bigger?"),
        ("Zwei Funde, welcher wiegt mehr? Erfinde einen Befehl mit dem Namen larger. Er bekommt zwei Zahlen und antwortet mit der größeren. Sind "
         "beide gleich, antwortet er mit dieser Zahl.",
         "Two finds, which one is heavier? Invent a command called larger. It gets two numbers and answers with the bigger one. If they are equal, "
         "it answers with that number."),
        [("Zwei Angaben stehen in der Klammer, mit einem Komma dazwischen.", "The two values go in the brackets with a comma between them."),
         ("Ist die erste größer, antworte mit der ersten. Sonst antworte mit der zweiten. Damit ist auch „gleich“ schon richtig.", "If the first one is bigger, answer with the first. Otherwise answer with the second. That also covers “equal”.")],
        "def larger(a, b):\n    if a > b:\n        return a\n    return b",
        [P("", ("Erst Beispiele, dann Code", "Examples first, then code"),
           ("Schreib dir vor dem Programmieren drei Beispiele auf: ein normales und zwei gemeine. Bei 3 und 8 soll 8 kommen. Was ist bei 8 und 3? Und bei 5 und 5?",
            "Before programming, write down three examples: a normal one and two nasty ones. For 3 and 8 you want 8. What about 8 and 3? And 5 and 5?"),
           None,
           ("Geh deinen Code mit jedem Beispiel im Kopf durch. Die gemeinen Fälle, also gleiche Werte, 0 oder etwas Leeres, sind genau die, an denen Programme scheitern.",
            "Walk through your code with each example in your head. The nasty cases, such as equal values, 0 or something empty, are exactly where programs fail."),
           ("Wer ein U-Boot baut, rechnet mit der tiefsten Stelle, nicht nur mit dem Hafenbecken.", "If you build a submarine, you plan for "
                                                                                                        "the deepest spot, not just for the "
                                                                                                        "harbour."))],
        [("if a > b:", "Ist die erste größer?", "Is the first one bigger?"), ("return a", "Dann ist sie die Antwort, und der Befehl ist fertig.", "Then it is the answer and the command is done."),
         ("return b", "Hierher kommt er nur, wenn a nicht größer war.", "It only gets here if a was not bigger.")],
        DEFINING, bench=("larger(3, 8) -> 8", "larger(8, 3) -> 8", "larger(5, 5) -> 5", "larger(-4, -9) -> -4"))],
    "solve": [Mission(
        "repair_1",
        ("Reparier das Programm", "Repair the program"),
        ("In einem alten Heft steht ein Befehl mit dem Namen middle. Er soll die Mitte von zwei Zahlen ausrechnen, bei 4 und 6 also 5. Er ist "
         "kaputt, und zwar an zwei Stellen. Öffne ihn und bring ihn in Ordnung.",
         "An old notebook holds a command called middle. It should work out the middle of two numbers, so 5 for 4 and 6. It is broken in two "
         "places. Open it and put it right."),
        [("Starte das kaputte Programm. Die Meldung nennt dir die Zeile mit dem ersten Fehler. Am Ende der Zeile fehlt ein Zeichen.", "Run the broken program. The message names the line with the first mistake. A character is missing at the end of it."),
         ("Danach läuft es, aber der Prüfstand bekommt None. Das heißt: Der Befehl rechnet zwar, antwortet aber nicht.", "After that it runs, but the test bench gets None. That means the command calculates but does not answer.")],
        "def middle(a, b):\n    total = a + b\n    return total / 2",
        [P("", ("Fehler suchen wie ein Profi", "Hunting bugs like a professional"),
           ("Fehler sind normal. Auch Profis verbringen viel Zeit damit. Es gibt zwei Sorten: Python versteht die Zeile nicht und bricht ab. Oder alles läuft, aber es kommt das Falsche heraus.",
            "Mistakes are normal. Professionals spend a lot of time on them, too. There are two kinds: Python does not understand the line and stops. Or everything runs, but the result is wrong."),
           None,
           ("Bei der ersten Sorte hilft die Meldung: Lies die Zeilennummer und sieh dir auch die Zeile darüber an. Bei der zweiten setzt du print() dazwischen und vergleichst, was drinsteht, mit dem, was du erwartet hast. "
            "Ändere immer nur eine Sache und starte dann neu.",
            "For the first kind the message helps: read the line number and look at the line above as well. For the second kind, put print() in between and compare what is there with what you expected. "
            "Only change one thing at a time, then run it again."),
           ("Die Pumpe läuft nicht. Erst den Stecker prüfen, dann den Schlauch. Nicht alles auf einmal.", "The pump won’t run. Check the plug first, "
                                                                                                       "then the hose. Not everything at once."))],
        [("def middle(a, b):", "Hier fehlte der Doppelpunkt.", "The colon was missing here."), ("return total / 2", "Hier fehlte das return. Ohne das ist die Antwort None.", "The return was missing here. Without it the answer is None.")],
        MISTAKES, bench=("middle(4, 6) -> 5", "middle(0, 10) -> 5", "middle(3, 4) -> 3.5"), starter=REPAIR_1),
      Mission(
        "default",
        ("Eine Angabe mit Vorgabe", "A value with a default"),
        ("Preisliste für die Vorratskammer: Erfinde einen Befehl mit dem Namen cost. Er bekommt eine Menge und einen Preis je Stück und antwortet "
         "mit dem Gesamtpreis. Lässt man den Preis weg, soll er mit 2 rechnen.",
         "A price list for the storeroom: invent a command called cost. It gets an amount and a price per piece and answers with the total price. "
         "If the price is left out, it should use 2."),
        [("Der Befehl hat zwei Angaben. Nur die zweite bekommt eine Vorgabe.", "The command has two values. Only the second one gets a default."),
         ("Die Vorgabe schreibst du gleich in die Klammer der def-Zeile: hinter den Namen ein = und die 2.", "Write the default right into the brackets of the def line: an = and the 2 after the name.")],
        "def cost(amount, price=2):\n    return amount * price",
        [P("default", ("Vorgaben: was gilt, wenn nichts dasteht", "Defaults: what counts if nothing is given"),
           ("Eine Angabe kann einen Wert haben, der gilt, wenn man sie beim Aufrufen weglässt.", "A value can have a setting that is used when you leave it out in the call."),
           ("def ‹befehl›(‹angabe›, ‹zweite›=‹Vorgabe›):\n    return ‹Antwort›", "def ‹command›(‹value›, ‹second›=‹default›):\n    return ‹answer›"),
           ("Angaben mit Vorgabe stehen immer hinten. Beim Aufrufen darfst du auch den Namen dazuschreiben, dann sieht man gleich, was gemeint ist. wait() macht es genauso: ohne Zahl wartet es 1 Sekunde.",
            "Values with a default always come last. In a call you may write the name as well, then everybody can see what is meant. wait() does the same: without a number it waits 1 second."),
           ("Einen Tee, bitte. Nichts weiter gesagt? Dann kommt er ohne Zucker.", "A cup of tea, please. Nothing else said? Then it comes without "
                                                                                "sugar."))],
        [("def cost(amount, price=2):", "price ist 2, außer man gibt etwas anderes an.", "price is 2 unless something else is given."), ("return", "Menge mal Preis.", "Amount times price.")],
        FUNCTIONS_2, forms=("return", "default"), bench=("cost(10) -> 20", "cost(10, 5) -> 50", "cost(3, price=1) -> 3")),
      Mission(
        "two_answers",
        ("Zwei Antworten auf einmal", "Two answers at once"),
        ("Vom flachsten bis zum tiefsten Tauchgang: Erfinde einen Befehl mit dem Namen span. Er bekommt eine Liste mit Zahlen und antwortet mit "
         "zwei Werten: erst der kleinsten, dann der größten.",
         "From the shallowest dive to the deepest: invent a command called span. It gets a list of numbers and answers with two values: first the "
         "smallest, then the biggest."),
        [("Die größte findet max(). Für die kleinste gibt es genauso min().", "max() finds the biggest. In the same way there is min() for the smallest."),
         ("Hinter return stehen beide, mit einem Komma dazwischen.", "Both go after return, with a comma between them.")],
        "def span(numbers):\n    return min(numbers), max(numbers)",
        [P("two_answers min", ("Mit mehreren Werten antworten", "Answering with several values"),
           ("Stehen hinter return mehrere Werte mit Kommas, kommen sie als Päckchen heraus. So ein Päckchen heißt Tupel. receive() antwortet auch so.",
            "If several values follow return, separated by commas, they come out as a little parcel. Such a parcel is called a tuple. receive() answers like this, too."),
           ("def ‹befehl›(‹angabe›):\n    return ‹erste Antwort›, ‹zweite Antwort›\n\n‹a›, ‹b› = ‹befehl›(‹Wert›)",
            "def ‹command›(‹value›):\n    return ‹first answer›, ‹second answer›\n\n‹a›, ‹b› = ‹command›(‹input›)"),
           ("Ausgepackt wird es mit zwei Namen vor dem =, wie beim Signal. min() ist das Gegenstück zu max() und nennt den kleinsten Wert.",
            "You unpack it with two names before the =, just like the signal. min() is the counterpart of max() and names the smallest value."),
           ("„Wo liegt das Wrack?“ Die Antwort hat zwei Teile: Spalte und Zeile.", "“Where is the wreck?” The answer has two parts: column and row."))],
        [("return min(numbers), max(numbers)", "Zwei Antworten in einem Päckchen.", "Two answers in one parcel.")],
        FUNCTIONS_2, names=("min", "max"), forms=("two_answers",), bench=("span([3, 9, 5]) -> (3, 9)", "span([7]) -> (7, 7)", "span([0, -4, 2]) -> (-4, 2)"))],
    # ----------------------------------------------------------------- Nachschlagen
    "cost": [Mission(
        "table",
        ("Leg eine Tabelle an", "Create a table"),
        ("Inventarliste: Leg eine Nachschlagetabelle an, in der zu drei Dingen deiner Wahl jeweils eine Zahl steht, und schlag eins davon nach.",
         "Inventory: create a look-up table that holds a number for each of three things of your choice, and look one of them up."),
        [("Eine Tabelle steht in geschweiften Klammern. Jeder Eintrag hat einen Namen, einen Doppelpunkt und eine Zahl. Zwischen den Einträgen stehen Kommas.",
          "A table goes in curly brackets. Every entry has a name, a colon and a number. Commas separate the entries."),
         ("Leg sie in eine Variable. Zum Nachschlagen schreibst du hinter die Variable eckige Klammern mit dem Namen darin.", "Put it into a variable. To look something up, write square brackets after the variable with the name inside.")],
        "weight = {\"nodule\": 4, \"ore\": 9, \"pearl\": 1}\nprint(weight[\"ore\"])",
        [P("table spot", ("Dictionary: eine Nachschlagetabelle", "Dictionary: a look-up table"),
           ("Merkt sich zu jedem Schlüssel einen Wert. get_cost() hat dir so eine Tabelle schon gegeben, jetzt baust du selbst eine.",
            "Remembers a value for every key. get_cost() has already given you such a table, now you build one yourself."),
           ("‹tabelle› = {\"‹Schlüssel›\": ‹Wert›, \"‹noch einer›\": ‹Wert dazu›}\nprint(‹tabelle›[\"‹Schlüssel›\"])",
            "‹table› = {\"‹key›\": ‹value›, \"‹another›\": ‹its value›}\nprint(‹table›[\"‹key›\"])"),
           ("Links vom Doppelpunkt steht, wonach du suchst. Rechts steht, was du wissen willst. Jeden Schlüssel gibt es nur einmal. Fragst du nach einem, der nicht drinsteht, bricht das Programm mit einem KeyError ab.",
            "Left of the colon is what you search for. On the right is what you want to know. Every key exists only once. If you ask for one that is not in it, the program stops with a KeyError."),
           ("Das Schlüsselbrett: Du suchst den Namen der Kabine und findest den Schlüssel.", "The key board: you look for the name of the cabin and find the key."))],
        [("weight = {", "Drei Schlüssel mit ihren Werten.", "Three keys with their values."), ("print(weight[", "Schlägt den Wert zu „ore“ nach: 9.", "Looks up the value for “ore”: 9.")],
        LISTS, names=("print",), forms=("table", "spot")),
      Mission(
        "entry",
        ("Zeichne eine Karte", "Draw a map"),
        ("Seekarten zeichnet man selbst. Fang mit einer leeren Tabelle an. Fahr über drei Felder und trag bei jedem unter der Nummer der Runde "
         "ein, was dort steht. Zeig am Ende die ganze Tabelle.",
         "You draw your own charts down here. Start with an empty table. Travel over three tiles and, for each one, enter what stands there under "
         "the number of the round. Show the whole table at the end."),
        [("Eine leere Tabelle sind zwei geschweifte Klammern mit nichts dazwischen. Sie kommt vor die Schleife.", "An empty table is two curly brackets with nothing in between. It goes before the loop."),
         ("In der Schleife: Tabelle, Nummer der Runde in eckigen Klammern, =, dann look(). Danach fährst du ein Feld nach rechts.", "Inside the loop: table, number of the round in square brackets, =, then look(). After that, move one tile to the right."),
         ("Das print() mit der Tabelle steht nach der Schleife, also nicht eingerückt.", "The print() with the table goes after the loop, so it is not indented.")],
        "sea = {}\nfor x in range(3):\n    sea[x] = look()\n    move(East)\nprint(sea)",
        [P("entry", ("Einträge ändern", "Changing entries"),
           ("Eine Tabelle kann wachsen und sich ändern, während das Programm läuft.", "A table can grow and change while the program is running."),
           ("‹tabelle›[\"‹Schlüssel›\"] = ‹neuer Wert›", "‹table›[\"‹key›\"] = ‹new value›"),
           ("Gibt es den Schlüssel schon, wird sein Wert ersetzt. Gibt es ihn noch nicht, kommt er dazu. Auch += geht: So zählst du bei einem Eintrag etwas dazu.",
            "If the key already exists, its value is replaced. If not, it is added. += works as well: that adds something to an entry."),
           ("In der Mannschaftsliste: neue Koje? Alte durchstreichen, neue hinschreiben.", "In the crew list: new bunk? Cross out the old one, write down "
                                                                                   "the new one."))],
        [("sea = {}", "Eine leere Tabelle, deine Karte.", "An empty table, your map."),
         ("sea[x] = look()", "Ein neuer Eintrag je Feld: Nummer und was dort steht.", "One new entry per tile: number and what stands there."),
         ("print(sea)", "Zeigt alle drei Einträge.", "Shows all three entries.")],
        LISTS, names=("look", "move", "print"), forms=("table", "entry")),
      Mission(
        "lookup",
        ("Und wenn es nicht drinsteht?", "What if it is not in there?"),
        ("Nicht alles steht auf der Preisliste. Erfinde einen Befehl mit dem Namen price_of. Er bekommt den Namen einer Ware als Text. Für „ore“ "
         "antwortet er 2, für „pearl“ 9 und für alles andere 0.",
         "Not everything is on the price list. Invent a command called price_of. It gets the name of a product as text. For “ore” it answers 2, "
         "for “pearl” 9 and for anything else 0."),
        [("Leg in deinem Befehl die Tabelle mit den beiden Preisen an.", "Create the table with the two prices inside your command."),
         ("Nimm zum Nachschlagen nicht die eckigen Klammern, sondern .get() mit zwei Angaben: dem Namen und der 0.", "For looking up, don't use the square brackets but .get() with two values: the name and the 0.")],
        "def price_of(name):\n    prices = {\"ore\": 2, \"pearl\": 9}\n    return prices.get(name, 0)",
        [P("get", (".get(): nachschlagen ohne Absturz", ".get(): looking up without crashing"),
           ("Schlägt einen Schlüssel nach. Steht er nicht in der Tabelle, bekommst du deinen Ersatzwert, und das Programm läuft weiter.", "Looks up a key. If it is not in the table, you get your fallback value and the program carries on."),
           ("‹tabelle›.get(‹Schlüssel›, ‹Ersatzwert›)", "‹table›.get(‹key›, ‹fallback›)"),
           ("Der Punkt heißt: Frag diese Tabelle. Willst du nur wissen, ob etwas drinsteht, geht auch die Frage mit in: if ‹schlüssel› in ‹tabelle›:", "The dot means: ask this table. If you only want to know whether something is in it, use in: if ‹key› in ‹table›:"),
           ("„Haben wir noch Zitronen?“ „Nein, keine.“ Und das Kochen geht weiter.", "“Do we have any lemons left?” “No, none.” And the "
                                                                                          "cooking carries on."))],
        [("prices = {", "Die bekannten Preise.", "The known prices."), ("prices.get(name, 0)", "Unbekannt? Dann 0 statt einer Fehlermeldung.", "Unknown? Then 0 instead of an error message.")],
        LISTS, names=("get",), forms=("return", "table"), bench=("price_of(\"ore\") -> 2", "price_of(\"pearl\") -> 9", "price_of(\"shoe\") -> 0")),
      Mission(
        "count_all",
        ("Zähl alles durch", "Count everything"),
        ("Inventur! Erfinde einen Befehl mit dem Namen count_all. Er bekommt eine Liste mit Wörtern und antwortet mit einer Tabelle: Zu jedem Wort "
         "steht dort, wie oft es vorkommt.",
         "Stocktaking! Invent a command called count_all. It gets a list of words and answers with a table: for every word it says how often it "
         "occurs."),
        [("Du brauchst eine leere Tabelle, eine Schleife über die Wörter und am Ende ein return.", "You need an empty table, a loop over the words and a return at the end."),
         ("In jeder Runde: Schlag nach, wie oft das Wort bisher da war. War es noch nie da, sind es 0.", "In every round: look up how often the word has been there so far. If never, that is 0."),
         ("Trag dann diese Zahl plus 1 wieder unter dem Wort ein. Das return steht ganz am Ende und nicht in der Schleife.", "Then write that number plus 1 back under the word. The return goes at the very end, not inside the loop.")],
        "def count_all(words):\n    table = {}\n    for word in words:\n        table[word] = table.get(word, 0) + 1\n    return table",
        [P("", ("Leer anfangen, Runde für Runde füllen", "Start empty, fill it round by round"),
           ("Dieses Muster steckt in sehr vielen Programmen: Vor der Schleife etwas Leeres, in jeder Runde kommt ein bisschen dazu, nach der Schleife ist es fertig.",
            "This pattern is part of very many programs: something empty before the loop, a little more in every round, finished after the loop."),
           None,
           ("Bei Zahlen fängst du mit 0 an, bei Texten mit \"\", bei Listen mit [] und bei Tabellen mit {}. Überleg zuerst auf Papier, was nach jeder Runde drinstehen soll.",
            "For numbers you start with 0, for texts with \"\", for lists with [] and for tables with {}. First work out on paper what should be in it after every round."),
           ("Fische zählen: leere Tafel, und für jeden Fisch ein Strich bei der richtigen Art.", "Counting fish: an empty board, and for every "
                                                                                                  "fish a stroke next to the right kind."))],
        [("table = {}", "Am Anfang ist nichts gezählt.", "Nothing has been counted yet."), ("table.get(word, 0) + 1", "Bisherige Zahl, oder 0, plus 1. Das wird wieder eingetragen.", "Number so far, or 0, plus 1. That gets written back."),
         ("return table", "Erst wenn alle Wörter durch sind.", "Only when all words are done.")],
        LISTS, bench=("count_all([\"ore\", \"data\", \"ore\"]) -> {\"ore\": 2, \"data\": 1}", "count_all([]) -> {}", "count_all([\"a\", \"a\", \"a\"]) -> {\"a\": 3}")),
      Mission(
        "deepest",
        ("Der Tiefenrekord", "The depth record"),
        ("An der Tafel soll immer der tiefste Tauchgang stehen. Erfinde einen Befehl mit dem Namen deepest. Er bekommt eine Liste mit Tiefen und antwortet mit der größten davon. Alle Tiefen sind größer als 0. Dann die Probefahrt: So viele Felder, wie der Rekord aus [2, 4, 3] ist, fährt die Drohne nach Osten.",
         "The board should always show the deepest dive. Invent a command called deepest. It gets a list of depths and answers with the biggest one. All depths are above 0. Then the test drive: the drone moves east as many squares as the record of [2, 4, 3]."),
        [("Merk dir vor der Schleife die größte Tiefe bisher. Am Anfang ist das 0.", "Before the loop, remember the biggest depth so far. At the start that is 0."),
         ("In jeder Runde eine Frage: Ist diese Tiefe größer als die beste bisher? Dann merk dir diese. Das return steht ganz am Ende.", "One question per round: is this depth bigger than the best so far? Then remember this one. The return goes at the very end."),
         ("Für die Probefahrt kommt dein Befehl mit seiner Liste zwischen die Klammern von range().", "For the test drive, your command with its list goes between the brackets of range().")],
        "def deepest(dives):\n    best = 0\n    for depth in dives:\n        if depth > best:\n            best = depth\n    return best\n\nfor i in range(deepest([2, 4, 3])):\n    move(East)",
        [P("", ("Der Beste bisher", "The best so far"),
           ("Ein Computer sieht nie alles auf einmal. Er geht der Reihe nach durch und merkt sich nur den Besten, den er bisher gesehen hat.",
            "A computer never sees everything at once. It goes through one by one and only remembers the best it has seen so far."),
           None,
           ("Kommt ein Besserer, wird der alte ersetzt. Am Ende ist der übrig, den keiner geschlagen hat. max() macht innen genau das. Wer es einmal selbst baut, kann es später auch für Dinge, die max() nicht kennt.",
            "When a better one comes along, the old one is replaced. In the end the unbeaten one remains. max() does exactly that inside. Once you have built it yourself, you can later do it for things max() does not know."),
           ("An der Tafel steht immer nur der bisher tiefste Tauchgang.", "The board only ever shows the deepest dive so far."))],
        [("best = 0", "Noch war niemand unten.", "Nobody has been down yet."), ("if depth > best:", "Tiefer als der Rekord?", "Deeper than the record?"), ("best = depth", "Dann ist das der neue Rekord.", "Then this is the new record."), ("return best", "Erst nach dem letzten Tauchgang.", "Only after the last dive.")],
        LISTS, bench=("deepest([12, 40, 23]) -> 40", "deepest([7]) -> 7", "deepest([5, 5, 2]) -> 5", "deepest([30, 20, 31]) -> 31")),
      Mission(
        "richest",
        ("Wovon hast du am meisten?", "What do you have most of?"),
        ("Welches Regal ist am vollsten? Erfinde einen Befehl mit dem Namen richest. Er bekommt eine Tabelle mit Namen und Mengen und antwortet "
         "mit dem Namen, zu dem die größte Menge gehört. Alle Mengen sind größer als 0.",
         "Which shelf is the fullest? Invent a command called richest. It gets a table of names and amounts and answers with the name that has the "
         "biggest amount. All amounts are above 0."),
        [("Das ist der Tiefenrekord mit einer Tabelle. Diesmal merkst du dir zwei Dinge: den Namen und seine Menge.", "This is the depth record with a table. This time you remember two things: the name and its amount."),
         ("Durch eine Tabelle kommst du mit .items() und zwei Namen hinter for, wie bei den Kosten.", "Go through a table with .items() and two names after for, as with the costs."),
         ("Ist die Menge größer als die beste bisher, ersetz beide Variablen. Fang mit der Menge 0 an.", "If the amount is bigger than the best so far, replace both variables. Start with an amount of 0.")],
        "def richest(stock):\n    best = None\n    most = 0\n    for name, amount in stock.items():\n        if amount > most:\n            best = name\n            most = amount\n    return best",
        [P("", ("Zwei Dinge zusammen merken", "Remembering two things together"),
           ("Verglichen wird die Menge, gefragt ist aber der Name. Also merkst du dir beides, und die Antwort am Ende ist der Name.",
            "You compare the amount, but the name is what is wanted. So you remember both, and the answer at the end is the name."),
           None,
           ("Pass auf, dass du Name und Menge immer zusammen austauschst. Tauschst du nur eines, passen sie nicht mehr zueinander.",
            "Make sure you always replace name and amount together. If you replace only one, they no longer belong together."),
           ("An der Tafel steht neben dem Tiefenrekord auch, wer ihn getaucht ist.", "Next to the depth record the board also says who dived it."))],
        [("best = None", "Noch niemand.", "Nobody yet."), ("for name, amount in stock.items():", "Alle Einträge der Reihe nach.", "All entries one after the other."),
         ("if amount > most:", "Besser als der Beste bisher?", "Better than the best so far?"), ("most = amount", "Dann beides austauschen.", "Then replace both."), ("return best", "Wer übrig bleibt, hat gewonnen.", "Whoever is left has won.")],
        SEARCHING, bench=("richest({\"ore\": 5, \"data\": 12, \"pearl\": 3}) -> \"data\"", "richest({\"ore\": 1}) -> \"ore\"", "richest({\"a\": 9, \"b\": 2, \"c\": 8}) -> \"a\""))],
    "countdown": [Mission(
        "outside",
        ("Eine Variable von außen", "A variable from outside"),
        ("Häng ein Zählwerk an die Wand, das alle benutzen: Leg außerhalb deines Befehls einen Zähler an. Dein Befehl soll sammeln und den Zähler "
         "jedes Mal um 1 erhöhen. Ruf ihn dreimal auf und zeig dann den Zähler.",
         "Put a counter on the wall for everyone to use: create a counter outside your command. Your command should collect and raise the counter "
         "by 1 each time. Call it three times and then show the counter."),
        [("Der Zähler steht ganz oben mit 0. In deinem Befehl stehen drei Zeilen: global, sammeln, dazuzählen.", "The counter goes at the very top with 0. Your command has three lines: global, collect, add."),
         ("Hinter global steht nur der Name des Zählers. Es ist die erste Zeile im Befehl.", "Only the name of the counter follows global. It is the first line in the command.")],
        "harvests = 0\n\ndef harvest():\n    global harvests\n    collect()\n    harvests += 1\n\nfor i in range(3):\n    harvest()\nprint(harvests)",
        [P("global", ("Drinnen und draußen: global", "Inside and outside: global"),
           ("Was du in einem Befehl anlegst, gibt es nur dort und verschwindet danach. Lesen darf der Befehl auch Variablen von außen. Will er sie ändern, muss er das mit global ansagen.",
            "Whatever you create inside a command only exists there and vanishes afterwards. The command may also read variables from outside. To change one, it has to say so with global."),
           ("‹zähler› = ‹Anfang›\n\ndef ‹befehl›():\n    global ‹zähler›\n    ‹zähler› += ‹wie viel›", "‹counter› = ‹start›\n\ndef ‹command›():\n    global ‹counter›\n    ‹counter› += ‹how much›"),
           ("Vergisst du global, kommt ein UnboundLocalError. Benutz es sparsam. Meist ist es sauberer, Werte als Angabe hineinzugeben und mit return herauszugeben. Tabellen und Listen kannst du auch ohne global füllen.",
            "If you forget global, you get an UnboundLocalError. Use it sparingly. It is usually cleaner to pass values in and hand them out with return. Tables and lists can be filled without global."),
           ("In deiner Kajüte darfst du umräumen. Willst du auf der Brücke etwas ändern, musst du Bescheid sagen.", "You may rearrange your cabin. If "
                                                                                                                "you want to change something on "
                                                                                                                "the bridge, you have to say so."))],
        [("harvests = 0", "Gehört dem ganzen Programm.", "Belongs to the whole program."), ("global harvests", "Ansage: Ich meine den Zähler von draußen.", "Announcement: I mean the counter outside."),
         ("harvests += 1", "Jetzt darf er geändert werden.", "Now it may be changed."), ("print(harvests)", "Zeigt 3.", "Shows 3.")],
        FUNCTIONS_2, names=("collect", "print"), forms=("own", "global", "add"))],
    # ----------------------------------------------------------------- Texte zerlegen
    "caesar": [Mission(
        "cut",
        ("Schneid ein Stück heraus", "Cut out a piece"),
        ("Im Logbuch ist wenig Platz, also wird abgekürzt. Leg ein Wort deiner Wahl in eine Variable und zeig davon nur die ersten drei Buchstaben.", "There is little room in the logbook, so "
                                                                                                     "words get shortened. Put a word of your "
                                                                                                     "choice into a variable and show only its "
                                                                                                     "first three letters."),
        [("Das geht mit eckigen Klammern hinter der Variable, wie bei einer einzelnen Stelle. Diesmal stehen zwei Zahlen darin.", "This works with square brackets after the variable, as with a single place. This time there are two numbers inside."),
         ("Gezählt wird ab 0. Von 0 bis vor die 3, mit einem Doppelpunkt dazwischen.", "Counting starts at 0. From 0 up to just before 3, with a colon in between.")],
        "word = \"submarine\"\nprint(word[0:3])",
        [P("slice", ("Ausschnitte", "Slices"),
           ("Holt ein Stück aus einem Text oder einer Liste. Das Original bleibt, wie es ist.", "Takes a piece out of a text or a list. The original stays as it is."),
           ("‹text›[‹ab hier›:‹bis vor diese Stelle›]", "‹text›[‹from here›:‹up to before this place›]"),
           ("Die letzte Stelle gehört nicht mehr dazu, genau wie bei range(). Lässt du die erste Zahl weg, geht es von vorn los. Lässt du die zweite weg, geht es bis zum Ende.",
            "The last place is not included, just like with range(). Leave out the first number to start at the beginning. Leave out the second to go to the end."),
           ("Schneid das Tau vor dem dritten Knoten durch und nimm das vordere Stück.", "Cut the rope before the third knot and take the front "
                                                                                          "piece."))],
        [("word = ", "Das ganze Wort.", "The whole word."), ("print(word[0:3])", "Die Stellen 0, 1 und 2: „sub“.", "Places 0, 1 and 2: “sub”.")],
        TEXT, names=("print",), forms=("text", "slice")),
      Mission(
        "split",
        ("Zerleg eine Route", "Take a route apart"),
        ("Per Funk kommt ein Kurs als eine einzige Zeile: „north,east,north“. Zerleg sie an den Kommas und lass die Drohne sie abfahren, Wort für "
         "Wort.",
         "A course arrives by radio as one single line: “north,east,north”. Take it apart at the commas and let the drone travel it, word by word."),
        [("Leg die Zeile als einen einzigen Text in eine Variable. Die Kommas stehen mit im Text.", "Put the line into a variable as one single text. The commas are part of the text."),
         ("Hinter die Variable kommt .split() mit dem Komma als Text in den Klammern. Das Ergebnis ist eine Liste, die du mit for durchgehst.", "Add .split() after the variable, with the comma as text inside the brackets. The result is a list that you go through with for."),
         ("In der Schleife fragst du, ob das Wort „north“ ist. Dann nach oben, sonst nach rechts.", "Inside the loop, ask whether the word is “north”. If so go up, otherwise right.")],
        "route = \"north,east,north\"\nfor word in route.split(\",\"):\n    if word == \"north\":\n        move(North)\n    else:\n        move(East)",
        [P("split", (".split(): zerschneiden", ".split(): taking apart"),
           ("Schneidet einen Text an jedem Trennzeichen durch und gibt dir die Stücke als Liste.", "Cuts a text at every separator and gives you the pieces as a list."),
           ("‹stücke› = ‹text›.split(\"‹Trennzeichen›\")", "‹pieces› = ‹text›.split(\"‹separator›\")"),
           ("Das Trennzeichen selbst verschwindet. Ohne Angabe wird an den Leerzeichen geschnitten, so bekommst du die Wörter eines Satzes. Viele Dateien, zum Beispiel Tabellen, sind genau so aufgebaut.",
            "The separator itself disappears. With nothing in the brackets it cuts at the spaces, which gets you the words of a sentence. Many files, such as spreadsheets, are built exactly like this."),
           ("Ein langes Tau an jedem Knoten durchschneiden.", "Cutting a long rope at every knot."))],
        [("route = ", "Noch ein einziger Text.", "Still one single text."),
         ("route.split(", "Jetzt eine Liste mit drei Wörtern, eins pro Runde.", "Now a list of three words, one per round."),
         ("if word == \"north\":", "Wie bei der Route aus Buchstaben, nur mit ganzen Wörtern.", "Like the route made of letters, only with whole words.")],
        TEXT, names=("split",), looped=("move",), forms=("text", "if")),
      Mission(
        "join",
        ("Und wieder zusammen", "And back together"),
        ("Jetzt funkst du zurück: Mach aus einer Liste mit drei Wörtern einen einzigen Text, in dem zwischen den Wörtern ein Pluszeichen steht, "
         "und zeig ihn an.", "Now "
                                                                                                                                           "you "
                                                                                                                                           "reply "
                                                                                                                                           "by "
                                                                                                                                           "radio: "
                                                                                                                                           "turn a "
                                                                                                                                           "list "
                                                                                                                                           "of "
                                                                                                                                           "three "
                                                                                                                                           "words "
                                                                                                                                           "into a "
                                                                                                                                           "single "
                                                                                                                                           "text "
                                                                                                                                           "with a "
                                                                                                                                           "plus "
                                                                                                                                           "sign "
                                                                                                                                           "between "
                                                                                                                                           "the "
                                                                                                                                           "words, "
                                                                                                                                           "and "
                                                                                                                                           "show "
                                                                                                                                           "it."),
        [("Das ist das Gegenteil der letzten Mission. Es fängt mit dem Trennzeichen an, nicht mit der Liste.", "This is the opposite of the last mission. It starts with the separator, not with the list."),
         ("Erst das Pluszeichen als Text, dann .join(), und in dessen Klammern die Liste.", "First the plus sign as text, then .join(), with the list inside its brackets.")],
        "parts = [\"ore\", \"data\", \"pearl\"]\nprint(\" + \".join(parts))",
        [P("join", (".join(): zusammenkleben", ".join(): gluing together"),
           ("Klebt alle Texte einer Liste zu einem einzigen zusammen und setzt überall dasselbe dazwischen.", "Glues all texts of a list into a single one and puts the same thing between them everywhere."),
           ("\"‹was dazwischen soll›\".join(‹liste›)", "\"‹what goes in between›\".join(‹list›)"),
           ("Die Reihenfolge wirkt verdreht: Vorn steht der Kleber, in der Klammer die Liste. In der Liste müssen Texte stehen, keine Zahlen.",
            "The order looks twisted: the glue comes first, the list goes in the brackets. The list has to contain texts, not numbers."),
           ("Seilstücke aneinanderknüpfen, und zwischen je zwei kommt ein Knoten.", "Tying pieces of rope together, with a knot between each two."))],
        [("parts = [", "Drei einzelne Texte.", "Three separate texts."), (".join(parts)", "Ergibt: ore + data + pearl", "Gives: ore + data + pearl")],
        TEXT, names=("join", "print"), forms=("text", "list")),
      Mission(
        "add_texts",
        ("Aus Text wird Zahl", "Turning text into a number"),
        ("Über Funk kommen Zahlen nur als Text an. Erfinde einen Befehl mit dem Namen add_texts. Er bekommt zwei Zahlen als Text in "
         "Anführungszeichen und antwortet mit ihrer Summe als richtige Zahl.",
         "Over the radio, numbers only arrive as text. Invent a command called add_texts. It gets two numbers as text in quotation marks and "
         "answers with their sum as a real number."),
        [("Zählst du zwei Texte mit + zusammen, klebt Python sie aneinander: Aus „3“ und „4“ wird „34“.", "If you add two texts with +, Python glues them together: “3” and “4” become “34”."),
         ("Wandle jeden Text einzeln mit int() um und zähl erst dann zusammen.", "Convert each text separately with int() and only then add them.")],
        "def add_texts(a, b):\n    return int(a) + int(b)",
        [P("int", ("int(): aus Text eine Zahl machen", "int(): making a number out of text"),
           ("\"5\" sieht aus wie eine Zahl, ist für Python aber ein Text, weil es in Anführungszeichen steht. int() macht eine echte Zahl daraus, mit der man rechnen kann.",
            "\"5\" looks like a number, but to Python it is a text because of the quotation marks. int() turns it into a real number you can calculate with."),
           ("int(‹Text mit einer Zahl›)", "int(‹text with a number›)"),
           ("Alles, was von außen kommt, etwa aus einer Datei oder von der Tastatur, ist erst einmal Text. Für Zahlen mit Komma gibt es float(), und str() macht aus einer Zahl wieder einen Text.",
            "Everything that comes from outside, say from a file or the keyboard, is text at first. There is float() for decimal numbers, and str() turns a number back into text."),
           ("Mit dem Wort „drei“ kannst du nichts festschrauben. Mit drei Schrauben schon.", "You can’t fix anything with the word “three”. With three screws you can."))],
        [("return int(a) + int(b)", "Erst beide umwandeln, dann rechnen.", "Convert both first, then calculate.")],
        TEXT, names=("int",), forms=("return",), bench=("add_texts(\"3\", \"4\") -> 7", "add_texts(\"10\", \"-2\") -> 8", "add_texts(\"0\", \"0\") -> 0")),
      Mission(
        "coordinates",
        ("Fahr zum Fundort", "Go to the find"),
        ("Ein Funkspruch nennt einen Fundort als Text: „3,2“, also Spalte 3 und Zeile 2. Zerleg den Text, mach aus beiden Stücken Zahlen und fahr mit deinem Befehl von früher dorthin.",
         "A radio message gives a location as text: “3,2”, so column 3 and row 2. Take the text apart, turn both pieces into numbers and go there with your command from earlier."),
        [("Den Befehl, der zu jedem Feld fährt, hast du schon geschrieben. Kopier ihn nach oben in dieses Programm.", "You have already written the command that goes to any tile. Copy it to the top of this program."),
         ("Nach dem Zerlegen am Komma sind es genau zwei Stücke. Pack sie gleich in zwei Namen aus, wie bei einem Signal.", "After taking it apart at the comma there are exactly two pieces. Unpack them into two names right away, as with a signal."),
         ("Beide Stücke sind noch Text. Wandle jedes mit int() um, wenn du es deinem Befehl gibst.", "Both pieces are still text. Convert each with int() when you give it to your command.")],
        GO[1] + "\nx, y = \"3,2\".split(\",\")\ngo(int(x), int(y))",
        [P("", ("Von der Nachricht zur Fahrt", "From the message to the trip"),
           ("Echte Programme arbeiten oft so: Von außen kommt ein Text, das Programm zerlegt ihn, macht Zahlen daraus und tut dann etwas damit.", "Real programs often work like this: a text comes in from outside, the program takes it apart, makes numbers out of it and then does something with them."),
           None,
           ("Geh in drei Schritten vor und schau nach jedem mit print() nach, was du hast: erst die Stücke, dann die Zahlen, dann die Fahrt.", "Take three steps and check with print() after each what you have: first the pieces, then the numbers, then the trip."),
           ("Den Fundort vom Zettel ablesen, auf der Seekarte finden, hinfahren.", "Read the location from the note, find it on the chart, go there."))],
        [("def go(x, y):", "Kennst du schon: Fährt zu Feld (x, y).", "You already know this: Travels to tile (x, y)."),
         ("x, y = ", "Zerlegen und gleich auspacken.", "Take apart and unpack right away."), ("go(int(x), int(y))", "Aus „3“ wird 3, aus „2“ wird 2.", "“3” becomes 3, “2” becomes 2.")],
        TEXT, names=("split", "int"), forms=("text",), smart=True),
      Mission(
        "safe_number",
        ("Wenn etwas schiefgeht", "When something goes wrong"),
        ("Nicht jeder Funkspruch kommt heil an. Erfinde einen Befehl mit dem Namen to_number. Er bekommt einen Text und antwortet mit der Zahl "
         "darin. Ist es gar keine Zahl, antwortet er mit 0, statt abzustürzen.",
         "Not every radio message arrives in one piece. Invent a command called to_number. It gets a text and answers with the number in it. If it "
         "is not a number at all, it answers with 0 instead of crashing."),
        [("Das Umwandeln mit int() ist der Versuch. Geht er schief, nennt Python das einen ValueError.", "Converting with int() is the attempt. If it goes wrong, Python calls that a ValueError."),
         ("Unter try: steht das return mit int(). Unter except ValueError: steht das return mit der 0.", "Below try: goes the return with int(). Below except ValueError: goes the return with the 0.")],
        "def to_number(text):\n    try:\n        return int(text)\n    except ValueError:\n        return 0",
        [P("try", ("try und except: Plan B", "try and except: plan B"),
           ("Normalerweise beendet ein Fehler das Programm. Mit try sagst du: Versuch es. Geht es schief, nimm den Plan unter except.",
            "Normally an error ends the program. With try you say: give it a go. If it fails, use the plan below except."),
           ("try:\n    ‹was schiefgehen kann›\nexcept ‹Fehlerart›:\n    ‹Plan B›", "try:\n    ‹what may go wrong›\nexcept ‹kind of error›:\n    ‹plan B›"),
           ("Schreib immer dazu, welchen Fehler du erwartest. Sein Name steht am Anfang der roten Meldung. Sonst verschluckst du auch Tippfehler und suchst ewig. Ins try gehört nur, was wirklich schiefgehen darf.",
            "Always say which error you expect. Its name is at the start of the red message. Otherwise you swallow typos as well and search forever. Only put into try what may really go wrong."),
           ("Ruf die Leitstelle. Antwortet niemand, schreib es ins Logbuch.", "Call control. If nobody answers, write it in the logbook."))],
        [("try:", "Ab hier darf etwas schiefgehen.", "From here something may go wrong."), ("return int(text)", "Klappt es, ist das die Antwort.", "If it works, this is the answer."),
         ("except ValueError:", "Das war keine Zahl.", "That was not a number."), ("return 0", "Dann eben Plan B.", "Plan B, then.")],
        MODULES, names=("int",), forms=("try", "return"), bench=("to_number(\"42\") -> 42", "to_number(\"fish\") -> 0", "to_number(\"-7\") -> -7", "to_number(\"\") -> 0")),
      Mission(
        "read_list",
        ("Lies eine Lieferliste", "Read a delivery list"),
        ("Die Ladeliste kommt per Funk. Erfinde einen Befehl mit dem Namen read_list. Er bekommt eine Zeile wie „ore:5,data:3“ und antwortet mit "
         "einer Tabelle, in der zu jedem Namen die Menge als Zahl steht.",
         "The cargo list arrives by radio. Invent a command called read_list. It gets a line such as “ore:5,data:3” and answers with a table that "
         "holds the amount as a number for every name."),
        [("Zerleg in zwei Stufen: erst am Komma in Einträge, dann jeden Eintrag am Doppelpunkt.", "Take it apart in two stages: first at the comma into entries, then each entry at the colon."),
         ("Fang mit einer leeren Tabelle an und füll sie in einer Schleife über die Einträge.", "Start with an empty table and fill it in a loop over the entries."),
         ("Ein Eintrag hat zwei Teile, die du mit zwei Namen auspacken kannst. Die Menge ist noch ein Text, wandle sie also um.", "An entry has two parts that you can unpack with two names. The amount is still text, so convert it.")],
        "def read_list(line):\n    table = {}\n    for entry in line.split(\",\"):\n        name, amount = entry.split(\":\")\n        table[name] = int(amount)\n    return table",
        [P("", ("Vom Groben zum Feinen", "From coarse to fine"),
           ("Daten von außen kommen fast immer als langer Text. Zerleg ihn Schicht für Schicht: erst in Zeilen oder Einträge, dann in Teile, dann in Zahlen.",
            "Data from outside almost always arrives as a long text. Take it apart layer by layer: first into lines or entries, then into parts, then into numbers."),
           None,
           ("Schreib nicht alles auf einmal. Lass dir nach der ersten Stufe die Stücke mit print() zeigen. Stimmen sie, kommt die nächste Stufe dazu.",
            "Don't write it all at once. After the first stage, show the pieces with print(). If they are right, add the next stage."),
           ("Eine Lieferung auspacken: erst die Kiste, dann die Schachteln, dann den Inhalt.", "Unpacking a delivery: first the crate, then the boxes, "
                                                                                           "then the contents."))],
        [("table = {}", "Leer anfangen.", "Start empty."), ("for entry in line.split(", "Erste Stufe: „ore:5“, dann „data:3“.", "First stage: “ore:5”, then “data:3”."),
         ("name, amount = entry.split(", "Zweite Stufe: Name und Menge.", "Second stage: name and amount."), ("int(amount)", "Aus dem Text „5“ wird die Zahl 5.", "The text “5” becomes the number 5.")],
        TEXT, bench=("read_list(\"ore:5,data:3\") -> {\"ore\": 5, \"data\": 3}", "read_list(\"pearl:12\") -> {\"pearl\": 12}", "read_list(\"a:1,b:2,c:30\") -> {\"a\": 1, \"b\": 2, \"c\": 30}"))],
    "replace": [Mission(
        "repair_2",
        ("Es läuft, aber falsch", "It runs, but it is wrong"),
        ("Aus dem alten Heft: Der Befehl longest soll aus einer Liste von Wörtern das längste heraussuchen. Er läuft ohne Fehlermeldung, aber es "
         "kommt Unsinn heraus. Finde die zwei Denkfehler.",
         "From the old notebook: the command longest should pick the longest word from a list. It runs without an error message, but the result is "
         "nonsense. Find the two flaws."),
        [("Geh das Programm von Hand durch, mit zwei Wörtern. Wie oft läuft die Schleife, bevor geantwortet wird?", "Walk through the program by hand with two words. How often does the loop run before it answers?"),
         ("Das return ist zu weit eingerückt und beendet alles in der ersten Runde. Und schau dir das Zeichen im Vergleich an: Gesucht ist das längste Wort.",
          "The return is indented too far and ends everything in the first round. And look at the sign in the comparison: you want the longest word.")],
        "def longest(words):\n    best = \"\"\n    for word in words:\n        if len(word) > len(best):\n            best = word\n    return best",
        [P("", ("Denkfehler finden", "Finding flaws in the logic"),
           ("Die gemeinsten Fehler melden sich nicht. Python tut genau, was dasteht, nur war das nicht, was du wolltest.", "The meanest mistakes don't report themselves. Python does exactly what it says, it just isn't what you wanted."),
           None,
           ("Spiel selbst Computer: Nimm ein kleines Beispiel, geh Zeile für Zeile durch und schreib auf, was in jeder Variable steht. Oder drück „Schritt“, dann zeigt dir das Spiel die Variablen. "
            "Zwei Klassiker: < und > verwechselt, und eine Zeile ist zu weit oder zu wenig eingerückt.",
            "Play the computer yourself: take a small example, go line by line and write down what is in every variable. Or press “Step” and the game shows you the variables. "
            "Two classics: mixing up < and >, and a line that is indented too far or not far enough."),
           ("Auf der Dose stand Salz, du wolltest Zucker. Der Kuchen wird trotzdem fertig.", "The tin said salt, you wanted sugar. The cake gets "
                                                                                          "finished all the same."))],
        [("if len(word) > len(best):", "Vorher stand hier <, also wurde nie ein Wort genommen.", "It used to say <, so no word was ever picked."),
         ("return best", "Gehört unter die Schleife. Vorher war nach dem ersten Wort Schluss.", "Belongs below the loop. Before, it was over after the first word.")],
        MISTAKES, bench=("longest([\"ore\", \"crystal\", \"data\"]) -> \"crystal\"", "longest([\"pearl\", \"ore\"]) -> \"pearl\"", "longest([]) -> \"\""), starter=REPAIR_2)],
    # ----------------------------------------------------------------- Listen im Griff
    "brackets": [Mission(
        "places",
        ("Drei Messungen, drei Plätze", "Three readings, three places"),
        ("Messblatt vorbereiten: Leg eine Liste mit drei Nullen an. Fahr dann nach rechts, miss auf drei Feldern mit dem Sonar und ersetz dabei "
         "eine Null nach der anderen durch den Messwert. Zeig zum Schluss den letzten Wert der Liste an.",
         "Prepare a measuring sheet: create a list of three zeros. Then move right, measure with the sonar on three tiles and replace one zero "
         "after the other with the reading. Finally show the last value in the list."),
        [("Die Plätze heißen 0, 1 und 2, genau wie die Runden von range(3). Ersetzen geht wie bei einer Tabelle: Liste, Platz in eckigen Klammern, =, neuer Wert.", "The places are 0, 1 and 2, just like the rounds of range(3). Replacing works like with a table: list, place in square brackets, =, new value."),
         ("Den letzten Platz erreichst du immer mit -1, egal wie lang die Liste ist.", "You always reach the last place with -1, however long the list is.")],
        "depths = [0, 0, 0]\nfor place in range(3):\n    depths[place] = sonar()\n    move(East)\nprint(depths[-1])",
        [P("", ("Listen haben nummerierte Plätze", "Lists have numbered places"),
           ("Jeder Wert in einer Liste hat einen Platz, gezählt ab 0. Darüber kannst du ihn lesen und auch austauschen.", "Every value in a list has a place, counted from 0. You can use it to read the value and to replace it."),
           ("‹liste›[‹Platz›] = ‹neuer Wert›\nprint(‹liste›[-1])", "‹list›[‹place›] = ‹new value›\nprint(‹list›[-1])"),
           ("-1 ist der letzte Platz, -2 der vorletzte. Gibt es den Platz nicht, kommt ein IndexError. Nützlich sind auch .append() zum Anhängen und .pop(), das den letzten Wert herausnimmt.",
            "-1 is the last place, -2 the one before. If the place does not exist, you get an IndexError. .append() for adding and .pop(), which takes out the last value, are useful, too."),
           ("Spinde: Spind 0, Spind 1, Spind 2. Und „den letzten“ findest du auch ohne Nummer.", "Lockers: locker 0, locker 1, locker 2. And you find “the last one” without a number."))],
        [("depths = [", "Plätze 0, 1 und 2, noch ohne Messwert.", "Places 0, 1 and 2, without readings so far."),
         ("depths[place] = sonar()", "Jede Runde wird der nächste Platz ersetzt.", "Every round replaces the next place."),
         ("print(depths[-1])", "Der letzte Messwert.", "The last reading.")],
        LISTS, names=("sonar", "move", "print"), forms=("list", "entry", "spot")),
      Mission(
        "numbered",
        ("Fahrt mit Nummer", "Numbered trips"),
        ("Fahrtenbuch: Fahr einmal im Kreis: hoch, rechts, runter, links. Zeig bei jeder Fahrt ihre Nummer an. Die vier Richtungen stehen dafür in "
         "einer Liste.",
         "Trip log: travel once in a circle: up, right, down, left. For every trip, show its number. The four directions are in a list for that."),
        [("Wie bei einer Tabelle stehen hinter for zwei Namen: einer für die Nummer, einer für die Richtung.", "As with a table, two names follow for: one for the number, one for the direction."),
         ("Die Liste steckst du in enumerate(). In der Schleife fährst du in die Richtung und zeigst die Nummer.", "Put the list inside enumerate(). In the loop, move in the direction and show the number.")],
        "for number, direction in enumerate([North, East, South, West]):\n    move(direction)\n    print(number)",
        [P("enumerate", ("enumerate(): mit Nummer durchgehen", "enumerate(): going through with numbers"),
           ("Geht eine Liste durch und gibt dir in jeder Runde zwei Dinge: die Nummer und den Wert.", "Goes through a list and gives you two things in every round: the number and the value."),
           ("for ‹nummer›, ‹wert› in enumerate(‹liste›):\n    ‹beides benutzen›", "for ‹number›, ‹value› in enumerate(‹list›):\n    ‹use both›"),
           ("Gezählt wird wie immer ab 0. Soll es bei 1 losgehen, kommt hinter die Liste noch start=1.", "As always, counting starts at 0. To begin at 1, add start=1 after the list."),
           ("Beim Verladen bekommt jede Kiste eine Nummer.", "During loading, every crate gets a number."))],
        [("for number, direction in enumerate(", "Nummer und Richtung kommen zusammen.", "Number and direction arrive together."),
         ("move(direction)", "Eine Fahrt pro Runde.", "One trip per round."),
         ("print(number)", "Zeigt 0, 1, 2 und 3.", "Shows 0, 1, 2 and 3.")],
        LISTS_2, names=("enumerate",), looped=("move", "print"), forms=("list", "pairs")),
      Mission(
        "side_by_side",
        ("Zwei Listen nebeneinander", "Two lists side by side"),
        ("Eine Lieferung kommt an! Erfinde einen Befehl mit dem Namen bill. Er bekommt eine Liste mit Mengen und eine gleich lange mit Preisen. Er antwortet mit dem Gesamtpreis: jede Menge mal ihr Preis, alles zusammengezählt.",
         "A delivery arrives! Invent a command called bill. It gets a list of amounts and an equally long one of prices. It answers with the total price: every amount times its price, all added up."),
        [("Leer anfangen, Runde für Runde füllen: Diesmal fängst du mit 0 an.", "Start empty, fill it round by round: this time you start with 0."),
         ("Steck beide Listen in zip(), dann bekommst du in jeder Runde eine Menge und den Preis dazu.", "Put both lists into zip(), and every round gives you an amount and its price.")],
        "def bill(amounts, prices):\n    total = 0\n    for amount, price in zip(amounts, prices):\n        total += amount * price\n    return total",
        [P("zip", ("zip(): zwei Listen zugleich", "zip(): two lists at once"),
           ("Geht zwei Listen gleichzeitig durch und gibt dir immer das Paar, das an derselben Stelle steht.", "Goes through two lists at the same time and always gives you the pair at the same place."),
           ("for ‹eins›, ‹zwei› in zip(‹erste Liste›, ‹zweite Liste›):\n    ‹beides benutzen›", "for ‹one›, ‹two› in zip(‹first list›, ‹second list›):\n    ‹use both›"),
           ("Ist eine Liste kürzer, ist nach ihrem letzten Wert Schluss.", "If one list is shorter, it ends after its last value."),
           ("Der Reißverschluss am Taucheranzug: Links und rechts greift immer ein Zahn in den anderen. Daher kommt auch der Name.", "The zip on a diving suit: a "
                                                                                                                     "tooth on the left always "
                                                                                                                     "meets one on the right. That "
                                                                                                                     "is where the name comes "
                                                                                                                     "from."))],
        [("total = 0", "Noch nichts ausgegeben.", "Nothing spent yet."), ("in zip(amounts, prices):", "Menge und Preis von derselben Stelle.", "Amount and price from the same place."), ("total += amount * price", "Dieser Posten kommt dazu.", "This item gets added.")],
        LISTS_2, names=("zip",), forms=("return",), bench=("bill([2, 3], [10, 1]) -> 23", "bill([], []) -> 0", "bill([1, 1, 1], [5, 6, 7]) -> 18")),
      Mission(
        "one_line",
        ("Eine Liste in einer Zeile", "A list in one line"),
        ("Nach einem Upgrade bringt jede Ernte doppelt so viel. Erfinde einen Befehl mit dem Namen doubled. Er bekommt eine Liste mit Ernten und antwortet mit einer neuen Liste, in der jede Zahl verdoppelt ist. Bau die neue Liste in einer einzigen Zeile.",
         "After an upgrade every harvest brings twice as much. Invent a command called doubled. It gets a list of harvests and answers with a new list in which every number is doubled. Build the new list in a single line."),
        [("Überleg zuerst, wie es mit einer Schleife und append() ginge. Dann fasst du es zusammen.", "First think how it would work with a loop and append(). Then shorten it."),
         ("In eckigen Klammern steht vorn, was in die neue Liste soll: die Zahl mal 2. Dahinter die for-Zeile ohne Doppelpunkt.", "Inside square brackets, what goes into the new list comes first: the number times 2. Then the for line without a colon.")],
        "def doubled(numbers):\n    return [n * 2 for n in numbers]",
        [P("comp", ("Listen in einer Zeile bauen", "Building lists in one line"),
           ("Macht aus einer Liste eine neue und wendet dabei auf jeden Wert dasselbe an. Das heißt List Comprehension und ist eine Kurzform für leere Liste, Schleife und append().",
            "Makes a new list from another and does the same to every value. This is called a list comprehension and is short for empty list, loop and append()."),
           ("[‹was hinein soll› for ‹wert› in ‹liste›]", "[‹what goes in› for ‹value› in ‹list›]"),
           ("Lies es von hinten: Für jeden Wert in der Liste nimm das, was vorn steht. Die lange Form mit append() ist genauso richtig. Nimm die kurze nur, solange man sie auf einen Blick versteht.",
            "Read it from the back: for every value in the list take what is at the front. The long form with append() is just as right. Only use the short one as long as it can be understood at a glance."),
           ("„Von allen an Bord bitte den Vornamen.“ Schon hast du eine neue Liste.", "“First names of everyone on board, please.” And you have a "
                                                                                     "new list."))],
        [("return [n * 2 for n in numbers]", "Für jedes n aus numbers kommt n mal 2 in die neue Liste.", "For every n in numbers, n times 2 goes into the new list.")],
        LISTS_2, forms=("return", "comp"), bench=("doubled([1, 5, 0]) -> [2, 10, 0]", "doubled([]) -> []", "doubled([-3]) -> [-6]")),
      Mission(
        "keep",
        ("Behalte nur die Guten", "Keep only the good ones"),
        ("Nur schwere Funde lohnen den Weg nach oben. Erfinde einen Befehl mit dem Namen heavy. Er bekommt eine Liste mit Gewichten und antwortet mit einer neuen Liste, in der nur noch die stehen, die größer als 10 sind. Bau auch sie in einer Zeile.",
         "Only heavy finds are worth the trip up. Invent a command called heavy. It gets a list of weights and answers with a new list that only contains those above 10. Build this one in a single line, too."),
        [("Wie in der letzten Mission. Nur kommt am Ende, noch in den eckigen Klammern, eine Frage dazu.", "As in the last mission. Only a question is added at the end, still inside the square brackets."),
         ("Vorn steht diesmal nur die Zahl selbst. Hinten steht if und der Vergleich mit 10.", "This time only the number itself goes at the front. At the end comes if and the comparison with 10.")],
        "def heavy(numbers):\n    return [n for n in numbers if n > 10]",
        [P("comp_if", ("Filtern: nur manche Werte nehmen", "Filtering: only take some values"),
           ("Ein if am Ende der Zeile entscheidet bei jedem Wert, ob er in die neue Liste darf.", "An if at the end of the line decides for every value whether it may go into the new list."),
           ("[‹wert› for ‹wert› in ‹liste› if ‹Frage zum Wert›]", "[‹value› for ‹value› in ‹list› if ‹question about the value›]"),
           ("Beides geht auch zusammen: vorn etwas ausrechnen und hinten auswählen. Die alte Liste bleibt unverändert.", "Both work together: calculate something at the front and choose at the back. The old list stays as it was."),
           ("Ein Netz: Die großen Fische bleiben drin, die kleinen schwimmen durch.", "A net: the big fish stay in, the small ones swim through."))],
        [("if n > 10]", "Nur was größer als 10 ist, kommt hinein.", "Only what is above 10 gets in.")],
        LISTS_2, forms=("return", "comp_if"), bench=("heavy([4, 12, 10, 30]) -> [12, 30]", "heavy([1, 2]) -> []", "heavy([11]) -> [11]")),
      Mission(
        "kinds",
        ("Was wächst hier alles?", "What grows here?"),
        ("Bestandsaufnahme am Meeresgrund: Fahr eine ganze Zeile ab und merk dir in einer Liste, was auf jedem Feld steht. Zeig am Ende an, wie "
         "viele verschiedene Dinge es waren.",
         "A survey of the seabed: travel along a whole row and remember in a list what stands on every tile. At the end, show how many different "
         "things there were."),
        [("Die Liste füllst du wie bei den Messwerten: leer anfangen und in der Schleife anhängen, was look() meldet.", "Fill the list as you did with the readings: start empty and add what look() reports inside the loop."),
         ("Eine Menge wirft doppelte Werte von selbst hinaus. Steck die Liste in set() und das Ganze in len().", "A set throws out duplicates by itself. Put the list inside set() and all of that inside len().")],
        "things = []\nfor x in range(get_size()):\n    things.append(look())\n    move(East)\nprint(len(set(things)))",
        [P("set", ("set(): eine Menge ohne Doppelte", "set(): a set without duplicates"),
           ("Eine Menge enthält jeden Wert höchstens einmal. Aus einer Liste gemacht, bleiben nur die verschiedenen Werte übrig.", "A set contains every value at most once. Made from a list, only the different values remain."),
           ("‹menge› = set(‹liste›)", "‹things› = set(‹list›)"),
           ("Eine leere Menge bekommst du mit set(), und .add() legt etwas hinein. Ob etwas drin ist, fragst du mit in. Das geht sehr schnell, auch bei vielen Werten. Eine feste Reihenfolge gibt es nicht.",
            "set() alone gets you an empty set, and .add() puts something into it. Ask with in whether something is there. That is very fast, even with many values. There is no fixed order."),
           ("Die Liste der entdeckten Fische: Jede Art trägst du nur einmal ein.", "The list of fish you have spotted: every kind is entered only once."))],
        [("things = []", "Hier landet alles, auch doppelt.", "Everything ends up here, even twice."),
         ("things.append(look())", "Nachsehen und aufschreiben.", "Look and write it down."),
         ("len(set(things))", "Doppelte raus, Rest zählen.", "Duplicates out, count the rest.")],
        LISTS_2, names=("look", "move", "len", "print"), forms=("set",)),
      Mission(
        "average",
        ("Schön gerundet", "Nicely rounded"),
        ("Das Sonar misst immer ein bisschen anders. Erfinde einen Befehl mit dem Namen average. Er bekommt eine Liste mit Messwerten und antwortet mit dem Durchschnitt, gerundet auf eine Stelle hinter dem Komma.",
         "The sonar reads a little differently every time. Invent a command called average. It gets a list of readings and answers with the average, rounded to one decimal place."),
        [("Der Durchschnitt ist die Summe geteilt durch die Anzahl. Die Anzahl ist die Länge der Liste.", "The average is the sum divided by how many there are. How many is the length of the list."),
         ("Das ganze Ergebnis kommt in round(), dahinter ein Komma und eine 1.", "The whole result goes into round(), followed by a comma and a 1.")],
        "def average(numbers):\n    return round(sum(numbers) / len(numbers), 1)",
        [P("round", ("round(): runden", "round(): rounding"),
           ("Macht aus einer Zahl mit vielen Nachkommastellen eine übersichtliche.", "Turns a number with many decimal places into a tidy one."),
           ("round(‹Zahl›, ‹Stellen hinter dem Komma›)", "round(‹number›, ‹decimal places›)"),
           ("Ohne die zweite Angabe bekommst du eine ganze Zahl. Python schreibt Kommazahlen mit Punkt, also 2.5. Rechne immer mit den genauen Werten und runde erst ganz am Schluss.",
            "Without the second value you get a whole number. Always calculate with the exact values and only round at the very end."),
           ("„Ungefähr anderthalb Stunden Tauchzeit“ statt 1,4833 Stunden.", "“About an hour and a half of diving” instead of 1.4833 hours."))],
        [("sum(numbers) / len(numbers)", "Summe durch Anzahl, dann auf eine Stelle gerundet.", "Sum divided by how many, then rounded to one place.")],
        VALUES, names=("round", "sum", "len"), forms=("return",), bench=("average([2, 4]) -> 3", "average([1, 2, 2]) -> 1.7", "average([10, 11, 11, 13]) -> 11.2")),
      Mission(
        "by_amount",
        ("Sortier nach der Menge", "Sort by amount"),
        ("Was geht im Lager zuerst aus? Erfinde einen Befehl mit dem Namen by_amount. Er bekommt eine Liste mit Paaren aus Name und Menge und antwortet mit derselben Liste, sortiert nach der Menge, die kleinste zuerst.",
         "What runs out first in the store? Invent a command called by_amount. It gets a list of pairs of name and amount and answers with the same list sorted by amount, the smallest first."),
        [("sorted() würde nach dem Namen sortieren, weil der vorn steht. Mit key= sagst du, worauf es ankommt.", "sorted() would sort by name, because that comes first. With key= you say what matters."),
         ("Hinter key= steht lambda, ein Name für ein einzelnes Paar, ein Doppelpunkt und dann Stelle 1 dieses Paars.", "After key= comes lambda, a name for a single pair, a colon and then place 1 of that pair.")],
        "def by_amount(pairs):\n    return sorted(pairs, key=lambda pair: pair[1])",
        [P("by_key lambda", ("Sortieren nach einem Maßstab", "Sorting by a yardstick"),
           ("key= bekommt einen kleinen Befehl, der zu jedem Eintrag sagt, was verglichen werden soll. lambda schreibt so einen Befehl ohne def und ohne Namen direkt in die Zeile.",
            "key= gets a tiny command that says for every entry what should be compared. lambda writes such a command right into the line, without def and without a name."),
           ("sorted(‹liste›, key=lambda ‹eintrag›: ‹was davon zählt›)", "sorted(‹list›, key=lambda ‹entry›: ‹what counts about it›)"),
           ("Hinter dem Doppelpunkt steht die Antwort, ganz ohne return. Auch min() und max() verstehen key=. Soll das Größte zuerst kommen, schreib noch reverse=True dazu.",
            "The answer goes after the colon, without return. min() and max() understand key= as well. To put the biggest first, add reverse=True."),
           ("„Mannschaft, der Größe nach aufstellen!“ Nicht nach dem Namen und nicht nach dem Alter.", "“Crew, line up by height!” Not by name and not "
                                                                                                 "by age."))],
        [("key=lambda pair: pair[1]", "Verglichen wird Stelle 1, also die Menge.", "Place 1 is compared, which is the amount.")],
        LISTS_2, names=("sorted",), forms=("return", "by_key", "lambda"),
        bench=("by_amount([(\"ore\", 5), (\"pearl\", 2)]) -> [(\"pearl\", 2), (\"ore\", 5)]", "by_amount([]) -> []", "by_amount([(\"a\", 3), (\"b\", 1), (\"c\", 2)]) -> [(\"b\", 1), (\"c\", 2), (\"a\", 3)]")),
      Mission(
        "top_three",
        ("Die besten drei", "The top three"),
        ("Fürs Logbuch, die besten drei Funde: Erfinde einen Befehl mit dem Namen top_three. Er bekommt eine Tabelle mit Namen und Mengen und "
         "antwortet mit einer Liste der drei Namen mit den größten Mengen, der größte zuerst. Gibt es weniger als drei, kommen alle.",
         "For the logbook, the three best finds: invent a command called top_three. It gets a table of names and amounts and answers with a list "
         "of the three names with the biggest amounts, the biggest first. If there are fewer than three, all of them are listed."),
        [("Zerleg es: Paare aus der Tabelle holen, nach der Menge sortieren, nur die Namen behalten, umdrehen, die ersten drei nehmen.", "Split it up: get the pairs from the table, sort by amount, keep only the names, turn it around, take the first three."),
         ("Für jeden Schritt gab es eine eigene Mission. Gib jedem Zwischenergebnis einen Namen und lass es dir mit print() zeigen.", "There was a mission for each of the steps. Give every intermediate result a name and show it with print()."),
         ("Die Paare liefert .items(). Umdrehen geht mit [::-1]. Ein Ausschnitt bis 3 klappt auch, wenn die Liste kürzer ist.", ".items() delivers the pairs. [::-1] turns it around. A slice up to 3 also works if the list is shorter.")],
        "def top_three(stock):\n    pairs = sorted(stock.items(), key=lambda pair: pair[1])\n    names = [name for name, amount in pairs]\n    return names[::-1][:3]",
        [P("", ("Eine Kette aus kleinen Schritten", "A chain of small steps"),
           ("Schwere Aufgaben sind meistens nur mehrere leichte hintereinander. Was der eine Schritt liefert, nimmt der nächste.", "Hard tasks are usually just several easy ones in a row. What one step delivers, the next one takes."),
           None,
           ("Frag bei jedem Schritt: Was habe ich, was brauche ich? Schreib die Form auf: Tabelle, Liste aus Paaren, Liste aus Namen. Dann weißt du auch, welches Werkzeug passt.",
            "At every step ask: what do I have, what do I need? Write down the shape: table, list of pairs, list of names. Then you know which tool fits."),
           ("Eine Kette von Hand zu Hand: Jeder reicht die Kiste nur weiter, am Ende steht sie im Lager.", "A chain from hand to hand: everyone just passes the crate "
                                                                                       "along, and at the end it is in the store."))],
        [("pairs = sorted(", "Aus der Tabelle wird eine Liste aus Paaren, die kleinste Menge zuerst.", "The table becomes a list of pairs, the smallest amount first."),
         ("names = [name for", "Nur noch die Namen.", "Only the names are left."), ("return names[::-1][:3]", "Umgedreht, und davon die ersten drei.", "Turned around, and the first three of those.")],
        LISTS_2, bench=("top_three({\"ore\": 5, \"data\": 9, \"pearl\": 1, \"coin\": 7}) -> [\"data\", \"coin\", \"ore\"]", "top_three({\"a\": 1, \"b\": 2}) -> [\"b\", \"a\"]", "top_three({}) -> []"))],
    # ----------------------------------------------------------------- Werkzeugkiste
    "sort": [Mission(
        "own_file",
        ("Eine Datei für deine Werkzeuge", "A file for your tools"),
        ("Eine Schublade für deine Befehle, wie bei Ada: Leg eine zweite Datei mit dem Namen tools an und schreib dort einen eigenen Befehl "
         "hinein. Hol ihn dann in deine Übungsdatei und benutz ihn dort.",
         "A drawer for your commands, just like Ada’s: create a second file called tools and write a command of your own in it. Then fetch it into "
         "your exercise file and use it there."),
        [("Eine neue Datei bekommst du mit dem + oben. In tools stehen nur Erklärungen mit def, kein fertiges Programm.", "The + at the top gets you a new file. Only put explanations with def into tools, not a finished program."),
         ("In der Übungsdatei beginnt die erste Zeile mit from, dann der Name der Datei ohne .py, dann import und der Name deines Befehls.", "In the exercise file the first line starts with from, then the name of the file without .py, then import and the name of your command.")],
        "from tools import triple\n\nprint(triple(5))",
        [P("import_own", ("import: Code aus einer anderen Datei", "import: code from another file"),
           ("Holt Befehle aus einer zweiten Datei. So schreibst du gute Befehle nur einmal und benutzt sie in jedem Programm.", "Fetches commands from a second file. That way you write good commands only once and use them in every program."),
           ("from ‹datei› import ‹befehl›", "from ‹file› import ‹command›"),
           ("Die Endung .py lässt du weg. Beim Importieren läuft die ganze Datei einmal durch. Steht darin eine Endlosschleife, kommt dein Hauptprogramm nie an die Reihe. Deshalb gehören dort nur Befehle mit def hinein.",
            "Leave out the ending .py. Importing runs the whole file once. If there is an endless loop in it, your main program never gets its turn. So only commands with def belong there."),
           ("Die Werkzeugkiste: Du holst nur den Hammer heraus, den du brauchst.", "The toolbox: you only take out the hammer you need."))],
        [("from tools import triple", "Holt den Befehl aus tools.py.", "Fetches the command from tools.py."), ("print(triple(5))", "Benutzen geht wie immer.", "Using it works as usual.")],
        MODULES, forms=("import_own",), bench=(), files=(("tools.py", "def triple(number):\n    return number * 3"),)),
      Mission(
        "dice",
        ("Würfle eine Zahl", "Roll a number"),
        ("Würfelabend an Bord. Python bringt fertige Werkzeugkisten mit. Hol dir die für den Zufall und lass dein Programm mit einer Schleife "
         "fünfmal würfeln.", "Dice "
                                                                                                                                            "night "
                                                                                                                                            "on "
                                                                                                                                            "board. "
                                                                                                                                            "Python "
                                                                                                                                            "comes "
                                                                                                                                            "with "
                                                                                                                                            "ready-made "
                                                                                                                                            "toolboxes. "
                                                                                                                                            "Fetch "
                                                                                                                                            "the "
                                                                                                                                            "one "
                                                                                                                                            "for "
                                                                                                                                            "random "
                                                                                                                                            "numbers "
                                                                                                                                            "and "
                                                                                                                                            "let "
                                                                                                                                            "your "
                                                                                                                                            "program "
                                                                                                                                            "roll "
                                                                                                                                            "a die "
                                                                                                                                            "five "
                                                                                                                                            "times "
                                                                                                                                            "with "
                                                                                                                                            "a "
                                                                                                                                            "loop."),
        [("Die Kiste heißt random. Ganz oben steht import und ihr Name.", "The toolbox is called random. import and its name go at the very top."),
         ("Der Befehl darin heißt randint und braucht die kleinste und die größte Zahl. Davor stehen der Name der Kiste und ein Punkt.", "The command inside is called randint and needs the smallest and the biggest number. The name of the toolbox and a dot go in front of it.")],
        "import random\n\nfor i in range(5):\n    print(random.randint(1, 6))",
        [P("import randint", ("Fertige Werkzeugkisten", "Ready-made toolboxes"),
           ("Python hat hunderte fertige Module dabei: random für den Zufall, math zum Rechnen, datetime für Datum und Uhrzeit und viele mehr. import holt sie in dein Programm.",
            "Python brings along hundreds of ready-made modules: random for chance, math for calculating, datetime for date and time and many more. import fetches them into your program."),
           ("import ‹modul›\n\n‹modul›.‹befehl›(‹Angaben›)", "import ‹module›\n\n‹module›.‹command›(‹values›)"),
           ("random.randint() würfelt eine ganze Zahl zwischen zwei Grenzen, beide gehören dazu. random.choice() zieht einen Wert aus einer Liste. Nenn eine eigene Datei nie wie ein Modul, sonst holt Python die falsche.",
            "random.randint() picks a whole number between two limits, both included. random.choice() draws a value from a list. Never give your own file the name of a module, or Python fetches the wrong one."),
           ("Im Hafen leihen statt selbst bauen.", "Borrowing it in the harbour instead of building it yourself."))],
        [("import random", "Holt die Kiste für den Zufall.", "Fetches the toolbox for chance."), ("random.randint(1, 6)", "Eine Zahl von 1 bis 6, jedes Mal neu.", "A number from 1 to 6, new every time.")],
        MODULES, names=("print",), looped=("randint",), forms=("import",), bench=())],
    # ----------------------------------------------------------------- Das Programm spricht mit dir
    "profit": [Mission(
        "ask_name",
        ("Dein Programm fragt dich etwas", "Your program asks you something"),
        ("Die Drohne weiß noch gar nicht, wie du heißt. Lass dein Programm nach deinem Namen fragen und dich dann damit begrüßen.", "The drone doesn’t even know what you are called. Let your "
                                                                                      "program ask for your name and then greet you with it."),
        [("Die Antwort legst du in eine Variable, wie bei jedem Befehl, der antwortet.", "Put the answer into a variable, as with every command that answers."),
         ("Die Frage steht als Text in den Klammern von input(). Für die Begrüßung nimmst du einen Text mit f davor.", "The question goes as text into the brackets of input(). For the greeting use a text with f in front.")],
        "name = input(\"What is your name? \")\nprint(f\"Hello {name}!\")",
        [P("input", ("input(): frag den Menschen", "input(): ask the human"),
           ("Hält das Programm an und wartet, bis jemand etwas eintippt. Das Getippte ist die Antwort.", "Stops the program and waits until somebody types something. What was typed is the answer."),
           ("‹antwort› = input(\"‹deine Frage›\")", "‹answer› = input(\"‹your question›\")"),
           ("Unter der Ausgabe erscheint dann ein Feld zum Tippen. Solange wartet dieses Programm. Die Antwort ist immer ein Text, auch wenn jemand eine Zahl tippt.",
            "A field for typing then appears below the output. This program waits in the meantime. The answer is always text, even if somebody types a number."),
           ("Die Leitstelle fragt und wartet. Erst wenn du geantwortet hast, geht es weiter.", "Control asks and waits. Only after you have "
                                                                                               "answered does it go on."))],
        [("name = input(", "Fragt, wartet und merkt sich die Antwort.", "Asks, waits and remembers the answer."), ("print(f", "Setzt den Namen ein.", "Puts in the name.")],
        OUTSIDE, names=("input", "print"), forms=("variable", "fstring"), bench=()),
      Mission(
        "ask_number",
        ("Steuere mit deiner Antwort", "Steer with your answer"),
        ("Du gibst den Kurs vor: Dein Programm soll fragen, wie viele Felder die Drohne nach rechts fahren soll. Dann fährt sie genau so weit, wie "
         "du geantwortet hast.",
         "You set the course: your program should ask how many tiles the drone should move to the right. Then it travels exactly as far as you "
         "answered."),
        [("Die Antwort ist ein Text, und mit einem Text kann range() nichts anfangen. Wandle sie zuerst mit int() um.", "The answer is text, and range() cannot use text. Convert it with int() first."),
         ("Danach eine Schleife mit so vielen Runden, und in jeder eine Fahrt nach rechts.", "Then a loop with that many rounds, with one move to the right in each.")],
        "steps = int(input(\"How many tiles? \"))\nfor i in range(steps):\n    move(East)",
        [P("", ("Antworten sind immer Text", "Answers are always text"),
           ("input() und int() gehören oft zusammen: erst fragen, dann umwandeln, dann rechnen.", "input() and int() often belong together: first ask, then convert, then calculate."),
           ("‹zahl› = int(input(\"‹deine Frage›\"))", "‹number› = int(input(\"‹your question›\"))"),
           ("Lies Klammern von innen nach außen: Zuerst läuft input(), dessen Antwort bekommt int(). Tippt jemand „abc“, gibt es einen ValueError. Wie man den auffängt, weißt du schon.",
            "Read brackets from the inside out: input() runs first, int() gets its answer. If somebody types “abc”, there is a ValueError. You already know how to catch it."),
           ("Erst die Flaschenpost öffnen, dann lesen.", "Open the bottle first, then read the message."))],
        [("int(input(", "Fragen und gleich umwandeln.", "Ask and convert right away."),
         ("for i in range(steps):", "So viele Runden, wie du geantwortet hast.", "As many rounds as you answered.")],
        OUTSIDE, names=("input", "int"), looped=("move",)),
      Mission(
        "guess",
        ("Zahlenraten", "Guess the number"),
        ("Etwas für lange Abende an Bord: Dein Programm denkt sich eine Zahl von 1 bis 20 aus, und du rätst so lange, bis du sie hast. Nach jedem "
         "Versuch sagt es, ob deine Zahl zu klein oder zu groß war. Spiel es einmal bis zum Ende.",
         "Something for long evenings on board: your program thinks of a number from 1 to 20 and you guess until you get it. After every try it "
         "tells you whether your number was too small or too big. Play it once to the end."),
        [("Schreib den Ablauf zuerst in Worten auf: Zahl ausdenken. Immer wieder: fragen, vergleichen, etwas sagen. Richtig? Dann aufhören.", "First write down the steps in words: think of a number. Again and again: ask, compare, say something. Right? Then stop."),
         ("Das Ausdenken steht vor der Schleife, das Fragen darin. Sonst ist es in jeder Runde eine neue Zahl.", "Thinking of the number goes before the loop, asking goes inside. Otherwise it is a new number in every round."),
         ("In der Schleife gibt es drei Fälle: zu klein, zu groß und sonst. Im letzten gratulierst du und verlässt die Schleife mit break.", "There are three cases in the loop: too small, too big and else. In the last one you say congratulations and leave the loop with break.")],
        "import random\n\nsecret = random.randint(1, 20)\nwhile True:\n    guess = int(input(\"Your guess: \"))\n    if guess < secret:\n        print(\"Too small\")\n    elif guess > secret:\n        print(\"Too big\")\n    else:\n        print(\"You got it!\")\n        break",
        [P("", ("Dein erstes eigenes Spiel", "Your first game of your own"),
           ("Jetzt kommt alles zusammen: Zufall, Eingaben, Schleifen und Entscheidungen. Dieses Programm würde auf jedem Computer der Welt laufen, ganz ohne Tauchdrohne.",
            "Now everything comes together: chance, input, loops and decisions. This program would run on any computer in the world, without any diving drone."),
           None,
           ("Bau es in Etappen. Zuerst ohne Schleife: ausdenken, einmal fragen, antworten. Lass dir die geheime Zahl beim Testen ruhig anzeigen. Erst wenn das klappt, kommt die Schleife darum.",
            "Build it in stages. First without a loop: think of a number, ask once, answer. Feel free to show the secret number while testing. Only when that works, put the loop around it."),
           ("Ein Floß: erst die Stämme, dann die Seile, dann das Segel.", "A raft: first the logs, then the ropes, then the sail."))],
        [("secret = random.randint(1, 20)", "Nur einmal, vor der Schleife.", "Only once, before the loop."), ("guess = int(input(", "In jeder Runde ein neuer Versuch.", "A new try in every round."),
         ("if guess < secret:", "Drei Fälle, immer trifft genau einer zu.", "Three cases, exactly one always applies."), ("break", "Geschafft, raus aus der Schleife.", "Done, leave the loop.")],
        PLANNING, names=("input", "int", "print"), looped=("input",), forms=("import", "if", "compare"), bench=(), smart=True),
      Mission(
        "write_file",
        ("Schreib ein Logbuch", "Write a logbook"),
        ("Die Drohne führt ihr eigenes Logbuch: Lass dein Programm in eine Datei schreiben, was gerade unter der Drohne steht. So ist es auch nach "
         "dem Beenden noch da. Nenn die Datei log.txt.",
         "The drone keeps a logbook of its own: let your program write into a file what is below the drone right now. That way it is still there "
         "after the program has ended. Call the file log.txt."),
        [("Die Datei öffnest du mit einer Zeile, die mit with beginnt. Hinter den Namen kommt ein Komma und \"w\" für Schreiben.", "Open the file with a line that starts with with. After the name comes a comma and \"w\" for writing."),
         ("Eingerückt darunter: der Name der Datei aus der with-Zeile, ein Punkt und write mit deinem Satz.", "Indented below: the name of the file from the with line, a dot and write with your sentence."),
         ("Der Satz ist ein f-Text. In die Lücke kommt look().", "The sentence is an f text. look() goes into the gap.")],
        "with open(\"log.txt\", \"w\") as file:\n    file.write(f\"Day 1: {look()} below me.\")",
        [P("with_file open write", ("In eine Datei schreiben", "Writing to a file"),
           ("Variablen sind weg, sobald das Programm endet. Was in einer Datei steht, bleibt. open() öffnet sie, und with sorgt dafür, dass sie danach wieder ordentlich geschlossen wird.",
            "Variables are gone as soon as the program ends. What is in a file stays. open() opens it, and with makes sure that it is closed properly afterwards."),
           ("with open(\"‹dateiname›\", \"w\") as ‹datei›:\n    ‹datei›.write(‹Text›)", "with open(\"‹file name›\", \"w\") as ‹file›:\n    ‹file›.write(‹text›)"),
           ("Vorsicht: \"w\" löscht, was vorher drinstand. Mit \"a\" hängst du hinten etwas an. Eine neue Zeile beginnt mit \\n im Text. Geschrieben werden nur Texte, Zahlen setzt du mit einem f-Text ein. "
            "Die Datei liegt bei deinen Skripten. Im Menü kommst du mit „Skript-Ordner öffnen“ hin.",
            "Careful: \"w\" deletes what was in there before. \"a\" adds something at the end. \\n in the text starts a new line. Only text can be written, use an f text for numbers. "
            "The file is stored next to your scripts. “Open script folder” in the menu takes you there."),
           ("Logbuch auf, Satz hineinschreiben, Logbuch zu.", "Open the logbook, write a sentence, close the logbook."))],
        [("with open(", "Öffnet log.txt zum Schreiben und schließt sie am Ende wieder.", "Opens log.txt for writing and closes it again at the end."),
         ("file.write(", "Schreibt den Satz hinein, mit dem, was die Drohne sieht.", "Writes the sentence into it, including what the drone sees.")],
        OUTSIDE, names=("open", "write", "look"), forms=("with_file", "fstring")),
      Mission(
        "read_file",
        ("Lies dein Logbuch", "Read your logbook"),
        ("Was hat die Drohne notiert? Lass ein neues Programm ihr Logbuch aus der letzten Mission lesen und anzeigen.", "What did the drone write down? Let a new program read "
                                                                                            "its logbook from the last mission and show it."),
        [("Fast wie beim Schreiben. Nur fällt das \"w\" weg, denn Lesen ist die Vorgabe.", "Almost like writing. Only the \"w\" is dropped, because reading is the default."),
         ("Eingerückt: den Inhalt mit .read() in eine Variable holen. Danach anzeigen.", "Indented: get the contents into a variable with .read(). Then show it.")],
        "with open(\"log.txt\") as file:\n    text = file.read()\nprint(text)",
        [P("read", ("Aus einer Datei lesen", "Reading from a file"),
           (".read() holt den ganzen Inhalt einer Datei als einen einzigen Text.", ".read() gets the whole contents of a file as one single text."),
           ("with open(\"‹dateiname›\") as ‹datei›:\n    ‹inhalt› = ‹datei›.read()", "with open(\"‹file name›\") as ‹file›:\n    ‹contents› = ‹file›.read()"),
           ("Gibt es die Datei nicht, kommt ein FileNotFoundError. Zeile für Zeile geht es mit einer Schleife: for ‹zeile› in ‹datei›. Und mit .split() zerlegst du den Text, wie du es schon kannst.",
            "If the file does not exist, you get a FileNotFoundError. A loop reads it line by line: for ‹line› in ‹file›. And .split() takes the text apart, as you already know."),
           ("Logbuch auf, lesen, Logbuch zu. Was drinstand, weißt du jetzt.", "Open the logbook, read it, close it. Now you know what it said."))],
        [("with open(\"log.txt\") as file:", "Ohne \"w\" wird gelesen.", "Without \"w\" it reads."), ("text = file.read()", "Der ganze Inhalt als Text.", "The whole contents as text."), ("print(text)", "Die Datei ist hier schon wieder zu. Der Text bleibt.", "The file is already closed here. The text remains.")],
        OUTSIDE, names=("open", "read", "print"), forms=("with_file",), bench=()),
      Mission(
        "start_count",
        ("Ein Programm, das sich erinnert", "A program that remembers"),
        ("Schreib ein Programm, das sich erinnert: Bei jedem Start sagt es, zum wievielten Mal es läuft. Beim ersten Mal gibt es die Datei mit der "
         "Zahl noch nicht, und auch dann darf es nicht abstürzen. Starte es ein paarmal.",
         "Write a program that remembers: at every start it says how many times it has been run. The first time, the file with the number does not "
         "exist yet, and it must not crash then either. Run it a few times."),
        [("Vier Schritte: alte Zahl lesen, 1 dazuzählen, neue Zahl speichern, anzeigen.", "Four steps: read the old number, add 1, save the new number, show it."),
         ("Beim Lesen kann ein FileNotFoundError kommen. Plan B ist dann die Zahl 0.", "Reading may cause a FileNotFoundError. Plan B is the number 0 then."),
         ("Aus der Datei kommt Text, also int(). In die Datei darf nur Text, also ein f-Text mit der Zahl in geschweiften Klammern.", "Text comes out of the file, so use int(). Only text may go into the file, so use an f text with the number in curly brackets.")],
        "try:\n    with open(\"starts.txt\") as file:\n        starts = int(file.read())\nexcept FileNotFoundError:\n    starts = 0\n\nstarts += 1\nwith open(\"starts.txt\", \"w\") as file:\n    file.write(f\"{starts}\")\nprint(f\"Start number {starts}\")",
        [P("", ("Laden, ändern, speichern", "Load, change, save"),
           ("So funktionieren Spielstände, Bestenlisten und Einstellungen: beim Start laden, im Programm ändern, am Ende speichern.", "This is how saved games, high scores and settings work: load at the start, change in the program, save at the end."),
           None,
           ("Denk immer an das allererste Mal, wenn noch nichts da ist. Genau dafür ist try gut. Und teste beides: einmal ohne Datei und danach mehrmals mit.",
            "Always think of the very first time, when nothing is there yet. That is exactly what try is good for. And test both: once without the file and then several times with it."),
           ("Bordkasse öffnen, Münzen dazulegen, neuen Stand aufschreiben.", "Open the cash box, add some coins, write down the new balance."))],
        [("try:", "Beim ersten Mal gibt es die Datei noch nicht.", "The first time, the file does not exist yet."), ("starts = int(file.read())", "Text lesen und in eine Zahl umwandeln.", "Read text and turn it into a number."),
         ("starts = 0", "Plan B: noch nie gelaufen.", "Plan B: never run before."), ("starts += 1", "Dieser Start kommt dazu.", "This start is added."), ("file.write(", "Die neue Zahl als Text speichern.", "Save the new number as text.")],
        OUTSIDE, names=("read", "write", "int"), forms=("with_file", "try"), bench=(), smart=True)],
    # ----------------------------------------------------------------- Baupläne
    "engine": [Mission(
        "blueprint",
        ("Ein eigener Bauplan", "A blueprint of your own"),
        ("Dein erster eigener Plan: ein Wassertank für die Station. Schreib einen Bauplan mit dem Namen Tank. Jeder Tank bekommt beim Anlegen eine "
         "Größe. Er merkt sich zwei Dinge: die Größe unter room und den Füllstand unter level, der am Anfang 0 ist.",
         "Your first plan of your own: a water tank for the station. Write a blueprint called Tank. Every tank gets a size when it is created. It "
         "remembers two things: the size as room and how full it is as level, which is 0 at first."),
        [("Die erste Zeile heißt class, dann der Name und ein Doppelpunkt. Eingerückt darunter steht ein def mit dem besonderen Namen __init__, mit je zwei Unterstrichen.", "The first line is class, then the name and a colon. Indented below is a def with the special name __init__, with two underscores on each side."),
         ("In den Klammern stehen self und die Größe. Darunter zwei Zeilen: self.room bekommt die Größe, self.level bekommt 0.", "The brackets contain self and the size. Two lines below: self.room gets the size, self.level gets 0.")],
        "class Tank:\n    def __init__(self, room):\n        self.room = room\n        self.level = 0",
        [P("class attribute", ("class: ein Bauplan für eigene Dinge", "class: a blueprint for your own things"),
           ("Fasst zusammen, was zusammengehört. Nach einem Bauplan kannst du beliebig viele Dinge anlegen, und jedes merkt sich seine eigenen Werte. So ein Ding heißt Objekt.",
            "Bundles what belongs together. From one blueprint you can create as many things as you like, and each remembers its own values. Such a thing is called an object."),
           ("class ‹Name›:\n    def __init__(self, ‹angabe›):\n        self.‹wert› = ‹angabe›\n\n‹ding› = ‹Name›(‹Wert›)\nprint(‹ding›.‹wert›)",
            "class ‹Name›:\n    def __init__(self, ‹input›):\n        self.‹value› = ‹input›\n\n‹thing› = ‹Name›(‹number›)\nprint(‹thing›.‹value›)"),
           ("__init__ läuft von selbst, sobald du ein neues Ding anlegst. self ist das Ding, um das es gerade geht. Es steht bei jedem def im Bauplan vorn, beim Aufrufen lässt du es weg. Baupläne schreibt man groß.",
            "__init__ runs by itself as soon as you create a new thing. self is the thing in question. It comes first in every def of the blueprint, but you leave it out when calling. Blueprints start with a capital letter."),
           ("Ein Bauplan für ein Boot. Danach liegen drei Boote im Hafen, jedes mit eigenem Namen.", "A blueprint for a boat. Afterwards there are "
                                                                                                     "three boats in the harbour, each with its "
                                                                                                     "own name."))],
        [("class Tank:", "Der Bauplan, immer großgeschrieben.", "The blueprint, always with a capital letter."), ("def __init__(self, room):", "Läuft beim Anlegen, zum Beispiel bei Tank(50).", "Runs when one is created, for example with Tank(50)."),
         ("self.room = room", "Dieser Tank merkt sich seine Größe.", "This tank remembers its size."), ("self.level = 0", "Und dass er noch leer ist.", "And that it is still empty.")],
        MODULES, forms=("class", "attribute"), bench=("Tank(50).room -> 50", "Tank(50).level -> 0", "Tank(8).room -> 8")),
      Mission(
        "method",
        ("Dinge, die etwas können", "Things that can do something"),
        ("Ein Tank, den man nicht füllen kann, nützt niemandem. Gib ihm einen eigenen Befehl mit dem Namen fill. Der bekommt eine Menge, erhöht "
         "den Füllstand darum und antwortet mit dem neuen Füllstand.",
         "A tank that can’t be filled is no use to anyone. Give it a command of its own called fill. It takes an amount, raises the level by it "
         "and answers with the new level."),
        [("Der neue Befehl steht auch eingerückt im Bauplan, genauso weit wie __init__. In den Klammern steht zuerst self, dann die Menge.", "The new command is also indented inside the blueprint, exactly as far as __init__. First self goes in the brackets, then the amount."),
         ("Der Füllstand heißt auch hier self.level. Erhöh ihn mit += und gib ihn mit return zurück.", "Here, too, the level is called self.level. Raise it with += and hand it back with return.")],
        "class Tank:\n    def __init__(self, room):\n        self.room = room\n        self.level = 0\n\n    def fill(self, amount):\n        self.level += amount\n        return self.level",
        [P("method", ("Befehle im Bauplan", "Commands in the blueprint"),
           ("Ein def im Bauplan gehört zu den Dingen, die danach gebaut werden. Man nennt es Methode. .append() und .split() sind auch welche: Sie gehören zu Listen und Texten.",
            "A def inside the blueprint belongs to the things built from it. It is called a method. .append() and .split() are methods, too: they belong to lists and texts."),
           ("class ‹Name›:\n    ‹__init__ wie vorher›\n\n    def ‹befehl›(self, ‹angabe›):\n        self.‹wert› += ‹angabe›\n        return self.‹wert›\n\n‹ding›.‹befehl›(‹Wert›)",
            "class ‹Name›:\n    ‹__init__ as before›\n\n    def ‹command›(self, ‹input›):\n        self.‹value› += ‹input›\n        return self.‹value›\n\n‹thing›.‹command›(‹number›)"),
           ("Aufgerufen wird mit einem Punkt: erst das Ding, dann der Befehl. Alles, was sich das Ding merken soll, braucht self. davor. Ohne self wäre es nur eine Variable, die gleich wieder verschwindet.",
            "You call it with a dot: first the thing, then the command. Everything the thing should remember needs self. in front. Without self it would just be a variable that vanishes right away."),
           ("Nicht „irgendwo wird getaucht“, sondern: „Du da, Boot 2, tauch 20 Meter.“", "Not “somebody dives somewhere”, but: “You there, boat 2, "
                                                                                     "dive 20 metres.”"))],
        [("self.level = 0", "Wie vorher.", "As before."), ("def fill(self, amount):", "Ein Befehl, den jeder Tank kann.", "A command that every tank knows."), ("self.level += amount", "Ändert den Füllstand von genau diesem Tank.", "Changes the level of exactly this tank."), ("return self.level", "Der neue Füllstand ist die Antwort.", "The new level is the answer.")],
        MODULES, forms=("class", "method"), bench=("Tank(50).fill(20) -> 20", "tank = Tank(50); tank.fill(30); tank.fill(10) -> 40", "a = Tank(9); b = Tank(9); a.fill(5); b.level -> 0"), follows="blueprint"),
      Mission(
        "full_tank",
        ("Nichts läuft über", "Nothing overflows"),
        ("Wasser auf dem Boden, der Tank läuft über! Verbessere ihn so, dass der Füllstand nie größer wird als die Größe. Gib ihm außerdem einen "
         "Befehl mit dem Namen free, der ohne weitere Angabe antwortet, wie viel noch hineinpasst.",
         "Water on the floor, the tank is overflowing! Improve it so that the level never gets above the size. Also give it a command called free "
         "that takes no further value and answers how much still fits in."),
        [("Zähl erst dazu und prüf dann: Ist der Füllstand größer als die Größe? Dann setz ihn auf die Größe.", "First add, then check: is the level above the size? Then set it to the size."),
         ("free hat nur self in den Klammern. Die Antwort ist die Größe minus der Füllstand.", "free only has self in its brackets. The answer is the size minus the level.")],
        "class Tank:\n    def __init__(self, room):\n        self.room = room\n        self.level = 0\n\n    def fill(self, amount):\n        self.level += amount\n        if self.level > self.room:\n            self.level = self.room\n        return self.level\n\n    def free(self):\n        return self.room - self.level",
        [P("", ("Dinge passen auf sich selbst auf", "Things look after themselves"),
           ("Das ist der eigentliche Sinn von Bauplänen: Die Regel „nie mehr als hineinpasst“ steht an einer einzigen Stelle. Wer den Tank benutzt, muss nicht mehr daran denken.",
            "This is the real point of blueprints: the rule “never more than fits” is written in a single place. Whoever uses the tank no longer has to think about it."),
           None,
           ("Überleg bei jedem Ding: Was muss es sich merken? Was muss es können? Was darf nie passieren? Die Antworten sind deine Werte, deine Befehle und deine if-Zeilen.",
            "For every thing, ask: what does it have to remember? What does it have to do? What must never happen? The answers are your values, your commands and your if lines."),
           ("Eine gute Schleuse geht innen nicht auf, solange Wasser drin ist.", "A good airlock does not open on the inside while there is water "
                                                                                "in it."))],
        [("self.level += amount", "Erst einfüllen.", "Fill it first."), ("if self.level > self.room:", "Übergelaufen? Dann ist er genau voll.", "Overflowed? Then it is exactly full."), ("def free(self):", "Braucht keine Angabe außer self.", "Needs nothing except self."),
         ("return self.room - self.level", "Größe minus Füllstand.", "Size minus level.")],
        MODULES, bench=("Tank(50).fill(80) -> 50", "tank = Tank(50); tank.fill(30); tank.fill(10) -> 40", "tank = Tank(50); tank.fill(30); tank.free() -> 20", "tank = Tank(10); tank.fill(99); tank.free() -> 0"), follows="method"),
      Mission(
        "cargo",
        ("Der Tank geht auf Fahrt", "The tank goes on a trip"),
        ("Der Tank geht mit auf Fahrt. Leg einen mit Platz für 5 an und lass die Drohne fahren und einsammeln. Jede gelungene Ernte füllt 1 ein. "
         "Ist der Tank voll, hört das Programm auf und zeigt den Füllstand.",
         "The tank comes along on a trip. Create one with room for 5 and let the drone travel and collect. Every successful harvest fills in 1. "
         "When the tank is full, the program stops and shows the level."),
        [("Kopier deinen Bauplan aus der letzten Übung nach oben in dieses Programm. Darunter legst du den Tank an.", "Copy your blueprint from the last exercise to the top of this program. Below it, create the tank."),
         ("Die Schleife läuft, solange der Tank noch freien Platz hat. Das sagt dir sein Befehl free.", "The loop runs as long as the tank has free space. Its command free tells you that."),
         ("collect() antwortet mit Ja oder Nein, ob es geklappt hat. Frag das mit if und füll nur dann etwas ein. Danach ein Feld weiterfahren.", "collect() answers yes or no whether it worked. Ask that with if and only then fill something in. After that, move on one tile.")],
        "class Tank:\n    def __init__(self, room):\n        self.room = room\n        self.level = 0\n\n    def fill(self, amount):\n        self.level += amount\n        if self.level > self.room:\n            self.level = self.room\n        return self.level\n\n    def free(self):\n        return self.room - self.level\n\ntank = Tank(5)\nwhile tank.free() > 0:\n    if collect():\n        tank.fill(1)\n    move(North)\nprint(tank.level)",
        [P("", ("Eigene Dinge im echten Einsatz", "Your own things in real use"),
           ("Ein Bauplan allein tut noch nichts. Erst wenn dein Hauptprogramm ein Ding daraus baut und benutzt, wird er nützlich.", "A blueprint alone does nothing yet. It only becomes useful once your main program builds a thing from it and uses it."),
           None,
           ("Achte darauf, wie kurz das Hauptprogramm bleibt: Es fragt nur, ob noch Platz ist. Wie der Tank das ausrechnet, muss es nicht wissen.", "Notice how short the main program stays: it only asks whether there is room. It does not have to know how the tank works that out."),
           ("Auf Fahrt schaust du auf die Tankanzeige, nicht in den Tank.", "On a voyage you look at the fuel gauge, not into the tank."))],
        [("class Tank:", "Dein Bauplan aus der letzten Übung, unverändert.", "Your blueprint from the last exercise, unchanged."), ("tank = Tank(5)", "Ein Tank mit Platz für 5.", "A tank with room for 5."),
         ("while tank.free() > 0:", "Solange noch etwas hineinpasst.", "As long as something still fits in."), ("if collect():", "Nur eine gelungene Ernte zählt.", "Only a successful harvest counts."), ("print(tank.level)", "Zeigt 5.", "Shows 5.")],
        MODULES, names=("collect", "move", "print"), forms=("class", "method"), smart=True),
      Mission(
        "store",
        ("Bau ein ganzes Lager", "Build a whole store"),
        ("Die Station braucht ein Lager. Schreib einen Bauplan mit dem Namen Store, am Anfang leer. Mit put legt man einen Namen und eine Menge "
         "hinein. Mit amount fragt man nach einem Namen und bekommt die gesamte Menge, oder 0, wenn nichts da ist.",
         "The station needs a store. Write a blueprint called Store that is empty at first. put takes a name and an amount and adds them. amount "
         "takes a name and answers with the total, or 0 if there is none."),
        [("Was muss sich das Lager merken? Zu jedem Namen eine Menge, also eine Tabelle. Lege sie in __init__ leer an.", "What does the store have to remember? An amount for every name, so a table. Create it empty in __init__."),
         ("put macht dasselbe wie dein Befehl zum Durchzählen: nachschlagen, sonst 0, dazuzählen, wieder eintragen.", "put does the same as your counting command: look up, otherwise 0, add, write it back."),
         ("amount braucht nur eine Zeile mit .get() und der 0 als Ersatzwert.", "amount only needs one line with .get() and 0 as the fallback.")],
        "class Store:\n    def __init__(self):\n        self.things = {}\n\n    def put(self, name, amount):\n        self.things[name] = self.things.get(name, 0) + amount\n\n    def amount(self, name):\n        return self.things.get(name, 0)",
        [P("", ("Bekanntes neu zusammensetzen", "Combining what you know"),
           ("Ein Bauplan darf alles enthalten, was du kennst: Tabellen, Listen, sogar andere Dinge aus deinen eigenen Bauplänen.", "A blueprint may contain anything you know: tables, lists, even other things from your own blueprints."),
           None,
           ("Schreib zuerst auf, wie du das Lager benutzen willst, bevor du es baust. Drei Zeilen reichen: anlegen, zweimal etwas hineinlegen, nachfragen. Dann weißt du genau, welche Befehle du brauchst.",
            "Before you build the store, write down how you want to use it. Three lines are enough: create it, put something in twice, ask. Then you know exactly which commands you need."),
           ("Erst den Bauplan zeichnen, dann schrauben.", "Draw the plan first, then get out the tools."))],
        [("self.things = {}", "Jedes Lager hat seine eigene Tabelle.", "Every store has its own table."), ("self.things.get(name, 0) + amount", "Was schon da ist, oder 0, plus das Neue.", "What is already there, or 0, plus the new amount."),
         ("return self.things.get(name, 0)", "Nachschlagen ohne Absturz.", "Looking up without crashing.")],
        MODULES, bench=("store = Store(); store.put(\"ore\", 5); store.put(\"ore\", 2); store.amount(\"ore\") -> 7", "Store().amount(\"pearl\") -> 0",
                        "store = Store(); store.put(\"a\", 1); store.put(\"b\", 4); store.amount(\"a\") -> 1")),
      Mission(
        "report",
        ("Die Abschlussprüfung", "The final exam"),
        ("Adas letzte Prüfung: Erfinde einen Befehl mit dem Namen report. Er bekommt eine Liste mit Zeilen wie „ore:5“. Zähl gleiche Namen "
         "zusammen und überspring Zeilen, in denen hinten keine Zahl steht. Antworte mit einem Text, die größte Menge zuerst: „ore 7, data 3“.",
         "Ada’s final exam: invent a command called report. It gets a list of lines such as “ore:5”. Add up equal names and skip lines that don’t "
         "end in a number. Answer with a text, the biggest amount first: “ore 7, data 3”."),
        [("Zerleg die Aufgabe in drei Teile: Zeilen lesen und in einer Tabelle zählen. Nach der Menge sortieren. Einen Text daraus machen.", "Split the task into three parts: read the lines and count them in a table. Sort by amount. Turn it into a text."),
         ("Teil 1: zerschneiden am Doppelpunkt und umwandeln mit int(). Bei ValueError hilft continue: gleich zur nächsten Zeile.", "Part 1: cut at the colon and convert with int(). For a ValueError, continue helps: straight to the next line."),
         ("Teil 2: sorted() mit key= auf die Menge, danach umdrehen mit [::-1].", "Part 2: sorted() with key= for the amount, then turn it around with [::-1]."),
         ("Teil 3: aus jedem Paar einen f-Text machen, in einer Liste in einer Zeile. Dann mit .join() und Komma plus Leerzeichen zusammenkleben.", "Part 3: turn every pair into an f text, in a list built in one line. Then glue them with .join(), using a comma and a space.")],
        "def report(lines):\n    table = {}\n    for line in lines:\n        name, amount = line.split(\":\")\n        try:\n            table[name] = table.get(name, 0) + int(amount)\n        except ValueError:\n            continue\n    pairs = sorted(table.items(), key=lambda pair: pair[1])\n    return \", \".join([f\"{name} {amount}\" for name, amount in pairs[::-1]])",
        [P("", ("Alles, was du kannst", "Everything you can do"),
           ("Hier steckt fast alles drin, was du gelernt hast. Und jedes Stück davon hast du schon einmal selbst geschrieben.", "Almost everything you have learned is in here. And you have already written every piece of it yourself."),
           None,
           ("Geh vor wie immer: Beispiel auf Papier, in Teile zerlegen, einen Teil schreiben, mit print() ansehen, dann der nächste. Nachschauen ist erlaubt, Profis machen das jeden Tag. "
            "Schaffst du das, kannst du mit Python eigene Programme schreiben.",
            "Proceed as always: an example on paper, split it into parts, write one part, look at it with print(), then the next one. Looking things up is allowed, professionals do it every day. "
            "If you manage this, you can write your own programs with Python."),
           ("Die Prüfungsfahrt: steuern, tauchen und funken kannst du längst. Heute alles zusammen.", "The final test voyage: you have long been "
                                                                                                     "able to steer, dive and use the radio. Today "
                                                                                                     "it is all at once."))],
        [("table = {}", "Teil 1: leer anfangen und zählen.", "Part 1: start empty and count."), ("name, amount = line.split(", "Zerschneiden am Doppelpunkt.", "Cut at the colon."),
         ("int(amount)", "Das geht nur, wenn es wirklich eine Zahl ist.", "This only works if it really is a number."), ("continue", "Keine Zahl? Dann die nächste Zeile.", "Not a number? Then the next line."),
         ("pairs = sorted(", "Teil 2: nach der Menge sortieren, die kleinste zuerst.", "Part 2: sort by amount, the smallest first."), (".join([", "Teil 3: umdrehen, jedes Paar als Text, mit Komma zusammengeklebt.", "Part 3: turn around, every pair as text, glued with a comma.")],
        PLANNING, bench=("report([\"ore:5\", \"data:3\", \"ore:2\"]) -> \"ore 7, data 3\"", "report([\"ore:x\", \"pearl:1\"]) -> \"pearl 1\"", "report([]) -> \"\"", "report([\"a:1\", \"b:9\", \"c:4\"]) -> \"b 9, c 4, a 1\""))],
}

for _key, _mission in repairs.AFTER.items():
    AFTER[_key] = [_mission, *AFTER.get(_key, ())]
