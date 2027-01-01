"""Missionen, Teil 2: Erz, eigene Befehle, Kristalle und das ganze Gebiet. Aufbau siehe mission.py."""
from .mission import CRYSTALS, DECIDING, DEFINING, DRILLS, LOOPING, MOVING, NESTED, PLANNING, SHOPPING, Mission, P
from .route1 import LAP
from .solutions import CLEAR, DRILL, GO, NOTES, SOLUTIONS, known

BUSY = """while True:
    collect()
    build(Thing.DRILL)
    for i in range(3):
        move(North)
        collect()
        move(North)
        collect()
        move(East)
        collect()
        move(South)
        collect()
        move(South)
        collect()
        move(West)
    collect()"""
BUILD = "    build(Thing.DRILL)\n"
SAVING = "    if count(Item.ORE) < 200:\n        build(Thing.DRILL)\n"
FARM = """def harvest():
    if look() == Thing.DRILL:
        while measure() < 75:
            wait(0.2)
    collect()

def column():
    build(Thing.DRILL)
    while move(North):
        collect()
    while move(South):
        harvest()

while True:
    column()
    if not move(East):
        while move(West):
            collect()"""
PLANT = """def plant():
    collect()
    if build(Thing.CRYSTAL):
        while measure() != 1:
            tune()
"""

MISSIONS = [
    # --------------------------------------------------------------------- Erz
    Mission(
        "first_drill",
        ("Baue deinen ersten Bohrer", "Build your first drill"),
        ("Der Plan aus der Kiste, zum ersten Mal ausprobiert: Baue einen Bohrer, warte 10 Sekunden und leere ihn dann.", "The plan from the crate, tried out for the first time: build a drill, wait "
                                                                     "for 10 seconds and then empty it."),
        [("Drei Schritte, drei Zeilen: bauen, warten, einsammeln. Vorher brauchst du mindestens 4 Knollen.",
          "Three steps, three lines: build, wait, collect. You need at least 4 nodules beforehand."),
         ("Der Bohrer heißt Thing.DRILL. Das kommt in die Klammern von build.", "The drill is called Thing.DRILL. That goes inside the brackets of build.")],
        "build(Thing.DRILL)\nwait(10)\ncollect()",
        [P("build DRILL", ("build(): etwas bauen", "build(): build something"),
           ("Baut ein Gerät auf das Feld unter der Drohne. Ein Bohrer kostet 4 Knollen und holt Erz aus dem Boden.",
            "Builds a device on the tile below the drone. A drill costs 4 nodules and gets ore out of the ground."),
           ("build(Thing.‹GERÄT›)", "build(Thing.‹DEVICE›)"),
           ("Der Bohrer heißt Thing.DRILL, der Teil hinter dem Punkt ganz in Großbuchstaben. Auf dem Feld darf noch kein anderes Gerät stehen.",
            "The drill is called Thing.DRILL, with everything after the dot in capitals. There must not be another device on the tile."),
           ("Stell hier einen Bohrer auf.", "Set up a drill here.")),
         P("", ("Bohrer werden heiß", "Drills get hot"),
           ("Je länger ein Bohrer bohrt, desto mehr Erz bringt er. Aber er wird dabei immer heißer. Nach ungefähr 15 bis 25 Sekunden brennt er "
            "durch, und alles Erz ist weg.",
            "The longer a drill runs, the more ore you get. But it keeps getting hotter. After about 15 to 25 seconds it burns out and all the ore "
            "is lost."),
           None,
           ("Du leerst ihn mit collect(), genau wie beim Einsammeln von Knollen. Danach ist das Feld wieder frei.",
            "You empty it with collect(), just like picking up nodules. After that the tile is free again."),
           ("Wie ein Kuchen in der Kombüse: zu früh ist er nicht fertig, zu spät ist er verbrannt.", "Like a cake in the galley: too early and it isn’t "
                                                                                              "done, too late and it is burnt."))],
        [("build(Thing.DRILL)", "Stellt den Bohrer auf. Das kostet 4 Knollen.", "Sets up the drill. This costs 4 nodules."),
         ("wait(10)", "Zeit zum Bohren. Nach 10 Sekunden ist er noch nicht zu heiß.", "Time to drill. After 10 seconds it is not too hot yet."),
         ("collect()", "Holt das Erz heraus.", "Gets the ore out.")],
        DRILLS, names=("build", "DRILL", "wait", "collect")),
    Mission(
        "check_build",
        ("Hat das Bauen geklappt?", "Did building work?"),
        ("Verlass dich nicht aufs Glück. Baue einen Bohrer und lass dein Programm anzeigen, ob es geklappt hat: einen Satz für Ja, einen anderen "
         "für Nein.",
         "Don’t trust to luck. Build a drill and let your program show whether it worked: one sentence for yes, another one for no."),
        [("Du kennst das schon vom Einsammeln mit if und else. Statt der alten Frage steht hinter if diesmal das Bauen selbst.",
          "You already know this from collecting with if and else. Instead of the old question, the building itself goes after if this time."),
         ("Starte es zweimal direkt hintereinander: Beim zweiten Mal steht dort schon ein Bohrer, also klappt es nicht.",
          "Run it twice in a row: the second time there already is a drill, so it doesn't work.")],
        'if build(Thing.DRILL):\n    print("OK")\nelse:\n    print("Nope")',
        [P("", ("Befehle geben Antworten", "Commands give answers"),
           ("Manche Befehle tun etwas und sagen dir danach noch, ob es geklappt hat: True für Ja, False für Nein. Bauen gehört dazu.",
            "Some commands do something and then tell you whether it worked: True for yes, False for no. Building is one of them."),
           ("if ‹Befehl›:\n    ‹wenn es geklappt hat›\nelse:\n    ‹wenn nicht›", "if ‹command›:\n    ‹if it worked›\nelse:\n    ‹if not›"),
           ("Die Drohne baut schon in der if-Zeile. Schreib den Befehl also nicht noch einmal darunter. Nein heißt es, wenn Knollen fehlen oder "
            "schon ein Gerät auf dem Feld steht.",
            "The drone already builds in the if line. So don't write the command again below it. The answer is no if you lack nodules or if there "
            "already is a device on the tile."),
           ("Dreh am Rad der Luke. Geht sie auf, geh hindurch. Sonst ruf mich über Funk.", "Turn the wheel on the hatch. If it opens, go through. Otherwise "
                                                                               "call me on the radio."))],
        [("if build(Thing.DRILL):", "Baut und schaut gleich, ob es geklappt hat.", "Builds and checks right away whether it worked."),
         ("else:", "Zu wenig Knollen oder das Feld ist besetzt.", "Too few nodules, or the tile is taken.")],
        DRILLS, names=("build", "DRILL", "print"), forms=("if", "else")),
    Mission(
        "thermometer",
        ("Schau auf das Thermometer", "Look at the thermometer"),
        ("Messreihe: Baue einen Bohrer und lass dir mit einer Schleife fünfmal seine Temperatur anzeigen, immer mit 2 Sekunden Pause. Leere ihn am "
         "Ende. Steht dort noch ein alter Bohrer, leere ihn zuerst.",
         "A series of readings: build a drill and use a loop to show its temperature five times, with a 2-second break each time. Empty it at the "
         "end. If there is still an old drill there, empty it first."),
        [("Der Ablauf: bauen. Dann fünfmal: warten und messen. Dann einsammeln.", "The steps: build. Then five times: wait and measure. Then collect."),
         ("Warten und Anzeigen stehen eingerückt in der for-Schleife. Das Einsammeln steht darunter ohne Einrückung, weil es nur einmal passieren soll.",
          "Waiting and showing are indented inside the for loop. Collecting goes below without indentation, because it should happen only once.")],
        "build(Thing.DRILL)\nfor i in range(5):\n    wait(2)\n    print(measure())\ncollect()",
        [P("measure", ("measure(): messen", "measure(): take a reading"),
           ("Beim Bohrer misst du damit die Temperatur. Bei 100 Grad brennt er durch.", "At a drill this tells you the temperature. At 100 degrees it burns out."),
           "measure()",
           ("Die Antwort ist eine Zahl. Anzeigen musst du sie selbst, wie bei den anderen Fragen. Steht unter der Drohne kein Gerät, kommt None, "
            "das heißt „nichts“.",
            "The answer is a number. You have to show it yourself, like with the other questions. If there is no device below the drone, you get "
            "None, which means “nothing”."),
           ("Wie heiß ist der Bohrer gerade?", "How hot is the drill right now?")),
         P("", ("print() ist deine Taschenlampe", "print() is your torch"),
           ("Was im Programm vor sich geht, siehst du normalerweise nicht. Mit print() leuchtest du hinein.",
            "Normally you can't see what is going on inside a program. print() lets you shine a light on it."),
           None,
           ("Tut ein Programm nicht, was du erwartest? Lass dir Zahlen anzeigen, auf die es ankommt. Meistens siehst du dann sofort, wo es hakt.",
            "Is a program not doing what you expect? Have the important numbers shown. Most of the time you will see at once where the problem is."),
           ("Alle 2 Sekunden: Schau aufs Thermometer und sag mir die Zahl.", "Every 2 seconds: look at the thermometer and tell me the number."))],
        [("build(Thing.DRILL)", "Nur einmal bauen, deshalb steht es über der Schleife.", "Build only once, that is why it is above the loop."),
         ("for i in range(5):", "Fünf Messungen.", "Five readings."), ("print(measure())", "Die Zahl steigt jedes Mal.", "The number rises every time."),
         ("collect()", "Nicht eingerückt: Das passiert erst nach allen fünf Runden.", "Not indented: this happens only after all five rounds.")],
        DRILLS, names=("build", "measure", "print", "collect"), looped=("measure",)),
    Mission(
        "compare",
        ("Vergleiche zwei Zahlen", "Compare two numbers"),
        ("Reicht der Vorrat? Lass dein Programm nachsehen, ob du mehr als 20 Knollen hast, und dir je nachdem den einen oder den anderen Satz "
         "anzeigen.",
         "Are the supplies sufficient? Let your program check whether you have more than 20 nodules and show you one sentence or the other."),
        [("Es ist wieder ein if mit else. Neu ist nur die Frage hinter if.", "It is an if with else again. Only the question after if is new."),
         ("Die Frage besteht aus drei Teilen: die Zahl der Knollen, das Zeichen für „größer“ und die 20.",
          "The question has three parts: the number of nodules, the sign for “greater” and the 20.")],
        'if count(Item.NODULE) > 20:\n    print("OK")\nelse:\n    print("Nope")',
        [P("compare", ("< und >: kleiner und größer", "< and >: less and greater"),
           ("Du kannst auch eigene Fragen stellen, indem du zwei Zahlen vergleichst. Die Antwort ist wieder True oder False.",
            "You can also ask questions of your own by comparing two numbers. The answer is True or False again."),
           ("if ‹Zahl› > ‹andere Zahl›:\n    ‹wenn die linke größer ist›", "if ‹number› > ‹other number›:\n    ‹if the left one is greater›"),
           ("Die offene Seite zeigt immer zur größeren Zahl: 5 > 3 und 3 < 5 stimmen beide. Links darf auch eine Frage stehen, die eine Zahl "
            "zurückgibt.",
            "The open side always points at the bigger number: 5 > 3 and 3 < 5 are both true. The left side can also be a question that gives you a "
            "number."),
           ("Wenn mehr als 50 Meter Wasser über uns sind, bleibt die Luke zu. Sonst darf sie auf.", "If there are more than 50 metres of water above us, the hatch "
                                                                                 "stays shut. Otherwise it may open."))],
        [("if count(Item.NODULE) > 20:", "Erst zählen, dann vergleichen.", "First count, then compare."), ("else:", "Es sind 20 oder weniger.", "There are 20 or fewer.")],
        DECIDING, names=("count", "NODULE"), forms=("if", "else", "compare")),
    Mission(
        "wait_until",
        ("Warte, bis er heiß ist", "Wait until it is hot"),
        ("„Erst messen, dann graben“, steht auf dem Plan. Baue einen Bohrer und warte genau so lange, bis er 80 Grad heiß ist. Leere ihn dann. "
         "Steht dort noch ein alter Bohrer, leere ihn zuerst.",
         "“Measure first, then dig,” says the plan. Build a drill and wait exactly until it is 80 degrees hot. Then empty it. If there is still an "
         "old drill there, empty it first."),
        [("Sag es andersherum: Solange er noch kühler als 80 ist, warte ein bisschen.", "Say it the other way round: as long as it is still cooler than 80, wait a little."),
         ("Hinter while kommt der Vergleich: messen, dann < und die 80. Eingerückt darunter wartest du eine halbe Sekunde, also 0.5.",
          "After while comes the comparison: measure, then < and the 80. Indented below, wait for half a second, which is 0.5.")],
        "build(Thing.DRILL)\nwhile measure() < 80:\n    wait(0.5)\ncollect()",
        [P("until", ("while mit einer Frage: solange …", "while with a question: as long as …"),
           ("while kann auch aufhören. Steht statt True eine Frage da, läuft die Schleife nur, solange die Antwort Ja ist. Danach geht es darunter weiter.",
            "while can also end. If there is a question instead of True, the loop only runs as long as the answer is yes. Then the program continues below it."),
           ("while ‹Zahl› < ‹Grenze›:\n    ‹solange das stimmt›\n‹danach›", "while ‹number› < ‹limit›:\n    ‹as long as this is true›\n‹afterwards›"),
           ("Nach jeder Runde fragt Python neu. if fragt nur ein einziges Mal, while immer wieder.",
            "Python asks again after every round. if asks only once, while asks again and again."),
           ("Solange die Kartoffeln noch hart sind, koch sie weiter. Gieß sie dann ab.", "As long as the potatoes are still hard, keep cooking. Then "
                                                                                     "drain them.")),
         P("", ("Kurze Pausen mit Komma", "Short breaks"),
           ("Warte in so einer Schleife immer nur kurz, sonst verpasst du den richtigen Moment.", "Only ever wait briefly in a loop like this, otherwise you miss the right moment."),
           None,
           ("Zahlen mit Komma schreibst du in Python mit einem Punkt. Eine halbe Sekunde ist 0.5. Kommt eine Meldung mit None, steht unter der Drohne "
            "gar kein Bohrer: Dann fehlten dir vermutlich 4 Knollen zum Bauen.",
            "Half a second is 0.5 in Python. If you get a message about None, there is no drill below the drone at all: you were probably short of the "
            "4 nodules for building."),
           ("Alle paar Sekunden mit der Gabel hineinstechen.", "Poke them with a fork every few seconds."))],
        [("while measure() < 80:", "Fragt immer wieder: noch unter 80 Grad?", "Asks again and again: still below 80 degrees?"),
         ("wait(0.5)", "Ja? Dann eine halbe Sekunde warten und noch einmal messen.", "Yes? Then wait for half a second and measure again."),
         ("collect()", "Nein? Dann ist die Schleife vorbei und es wird geerntet.", "No? Then the loop is over and it is time to harvest.")],
        LOOPING, names=("build", "measure", "collect"), forms=("until", "compare")),
    Mission(
        "ore",
        ("Fördere Erz", "Mine some ore"),
        ("Schichtbetrieb. Lass dein Programm ohne Ende bohren: Knolle einsammeln, Bohrer bauen, warten bis er heiß ist, leeren. Klappt das Bauen "
         "nicht, geht es einfach von vorn los.",
         "Shift work. Let your program drill forever: collect a nodule, build a drill, wait until it is hot, empty it. If building doesn’t work, "
         "it simply starts over."),
        [("Du hast alle Teile schon geschrieben. Ganz außen steht while True:, darin erst einsammeln und dann das if mit dem Bauen.",
          "You have already written all the parts. On the very outside goes while True:, inside it first collect and then the if with the building."),
         ("Warten und Leeren gehören in das if, denn ohne Bohrer gibt es nichts zu messen. Das sind die drei Zeilen aus der letzten Mission, nur weiter eingerückt.",
          "Waiting and emptying belong inside the if, because without a drill there is nothing to measure. Those are the three lines from the last mission, just indented further.")],
        "while True:\n    collect()\n    if build(Thing.DRILL):\n        while measure() < 80:\n            wait(0.5)\n        collect()",
        [P("", ("Schachteln in Schachteln", "Boxes inside boxes"),
           ("Längere Programme entstehen, indem du kleine Stücke ineinander steckst. Hier sind es drei: immer wieder, wenn gebaut, solange kühl.",
            "Longer programs are made by putting small pieces inside each other. Here there are three: again and again, if built, as long as it is cool."),
           ("while True:\n    ‹jede Runde›\n    if ‹hat es geklappt?›:\n        while ‹noch nicht so weit?›:\n            ‹kurz warten›\n        ‹fertig, ernten›",
            "while True:\n    ‹every round›\n    if ‹did it work?›:\n        while ‹not there yet?›:\n            ‹wait a moment›\n        ‹done, harvest›"),
           ("Bau es von außen nach innen und starte nach jedem Stück kurz, ob es noch läuft. So findest du Fehler sofort, statt sie später zu suchen.",
            "Build it from the outside in, and after every piece run it to see if it still works. That way you find mistakes right away instead of searching later."),
           ("Jeden Morgen: Wenn noch Tee da ist, koch welchen. Solange er zu heiß ist, warte. Trink ihn dann.", "Every morning: if there is tea left, make "
                                                                                                       "some. As long as it is too hot, wait. Then "
                                                                                                       "drink it."))],
        [("while True:", "Immer wieder.", "Again and again."), ("collect()", "Holt nebenbei Knollen für den nächsten Bohrer.", "Gets nodules for the next drill along the way."),
         ("if build(Thing.DRILL):", "Nur wenn wirklich ein Bohrer steht, geht es hier hinein.", "It only goes in here if there really is a drill."),
         ("while measure() < 80:", "Warten, bis er heiß ist.", "Wait until it is hot."), ("collect()", "Ernten. Dann beginnt die nächste Runde.", "Harvest. Then the next round begins.")],
        DRILLS, names=("DRILL",), looped=("build", "measure", "collect")),
    Mission(
        "meanwhile",
        ("Nutze die Wartezeit", "Make use of the waiting time"),
        ("Notiert: Während der Bohrer bohrt, steht die Drohne nur herum. Schreib ein Programm, das Erz und Knollen gleichzeitig bringt, sodass "
         "beide Balken voll werden.",
         "Noted: while the drill is running, the drone just stands around. Write a program that gets ore and nodules at the same time, so that "
         "both bars fill up."),
        [("Statt zu warten kann die Drohne eine Runde fahren und Knollen sammeln. Kommt sie zurück, ist der Bohrer heiß.",
          "Instead of waiting, the drone can do a lap and collect nodules. When it comes back, the drill is hot."),
         ("Auf dem Feld mit dem Bohrer darfst du unterwegs nicht einsammeln, sonst leerst du ihn zu früh. Lass das collect() dort also weg.",
          "You must not collect on the tile with the drill on the way, or you will empty it too early. So leave out collect() there."),
         ("Eine Runde ist zu kurz. Pack sie in eine for-Schleife mit 3 Runden. Nimm einen kleinen Kreis: hoch, hoch, rechts, runter, runter, links.",
          "One lap is too short. Put it in a for loop with 3 rounds. Take a small circle: up, up, right, down, down, left.")],
        BUSY,
        [P("", ("Nicht warten, sondern arbeiten", "Don't wait, work"),
           ("Warten ist der größte Zeitfresser überhaupt. Frag dich bei jeder Pause: Was könnte die Drohne in dieser Zeit tun?",
            "Waiting wastes the most time of all. At every break, ask yourself: what could the drone do in the meantime?"),
           None,
           ("Schreib dir auf, wie lange die Dinge dauern. Der Bohrer braucht 10 bis 15 Sekunden. Einmal fahren und einsammeln dauert nicht einmal eine. "
            "Wie viele Felder schaffst du also, bis er heiß ist?",
            "Write down how long things take. The drill needs 10 to 15 seconds. Travelling and collecting once takes less than one. So how many tiles can "
            "you visit before it is hot?"),
           ("Kartoffeln aufsetzen. Kojen machen, während sie kochen. Kartoffeln abgießen.", "Put the potatoes on. Make the bunks while they cook. Drain "
                                                                                    "the potatoes."))],
        [("collect()", "Holt die Knolle auf dem Bohrerfeld.", "Gets the nodule on the drill tile."), ("build(Thing.DRILL)", "Der Bohrer fängt an zu arbeiten.", "The drill starts working."),
         ("for i in range(3):", "Drei kleine Runden, so lange braucht er ungefähr.", "Three small laps, that is roughly how long it takes."),
         ("move(West)", "Zurück am Bohrer. Hier wird mit Absicht nicht gesammelt.", "Back at the drill. No collecting here, on purpose."),
         ("collect()", "Erst nach allen Runden wird der Bohrer geleert.", "The drill is only emptied after all laps.")],
        PLANNING, rate={"nodule": 35, "ore": 28}),
    Mission(
        "light",
        ("Kaufe den Scheinwerfer", "Buy the floodlights"),
        ("Hinter dem Lichtkegel ist alles schwarz. Kaufe den Scheinwerfer. Dann siehst du mehr Meeresgrund und hast mehr Felder.", "Beyond the beam of light everything is black. Buy the "
                                                                                          "floodlights. You will see more seabed and have more "
                                                                                          "tiles."),
        [("Er kostet 50 Knollen. Dein Rundweg bringt die schnell zusammen.", "They cost 50 nodules. Your lap gets them quickly."),
         ("Im Code heißt er Upgrade.SIZE. Du kannst ihn aber auch anklicken.", "In code they are called Upgrade.SIZE. But you can also click.")],
        f"while True:\n{LAP}    unlock(Upgrade.SIZE)",
        [P("", ("Ein größeres Gebiet", "A bigger area"),
           ("Mit jeder Stufe wird dein Gebiet breiter und höher. Was im Dunkeln liegt, ist für die Drohne wie Fels: Dort kommt sie nicht hin.",
            "With every level your area gets wider and higher. To the drone, whatever lies in the dark is like rock: it can't go there."),
           None,
           ("Alte Programme laufen weiter. Aber ein fester Weg führt danach nicht mehr über alle Felder. Wie du das löst, kommt gleich.",
            "Old programs keep running. But a fixed path no longer covers all tiles afterwards. You will soon learn how to solve that."),
           ("Ein größeres Boot hat mehr Platz, aber auch mehr Deck zum Schrubben.", "A bigger boat has more room, but also more deck to scrub."))],
        [("while True:", "Dein Rundweg.", "Your lap."), ("unlock(Upgrade.SIZE)", "Kauft, sobald es reicht.", "Buys as soon as it can.")],
        MOVING, upgrade="size"),
    Mission(
        "size",
        ("Leuchte mehr Meeresgrund aus", "Light up more seabed"),
        ("Da draußen ist noch mehr. Kaufe den Scheinwerfer ein zweites Mal. Diesmal kostet er auch Erz.", "There is more out there. Buy the floodlights a second time. This "
                                                                                "time they cost ore, too."),
        [("Du hast schon ein Programm, das Knollen und Erz gleichzeitig bringt.", "You already have a program that gets nodules and ore at the same time."),
         ("Häng an das Ende der Runde eine Zeile zum Einkaufen an. Sie muss zu while True: gehören, nicht zur for-Schleife.",
          "Add a shopping line at the end of the round. It has to belong to while True:, not to the for loop.")],
        f"{BUSY}\n    unlock(Upgrade.SIZE)",
        [P("", ("Wohin gehört die neue Zeile?", "Where does the new line go?"),
           ("Baust du etwas in ein Programm ein, entscheidet die Einrückung, wie oft es passiert.",
            "When you add something to a program, the indentation decides how often it happens."),
           ("while True:\n    for i in range(‹wie oft›):\n        ‹in jeder kleinen Runde›\n    ‹nur einmal je großer Runde›",
            "while True:\n    for i in range(‹how often›):\n        ‹in every small round›\n    ‹only once per big round›"),
           ("4 Leerzeichen: gehört zu while True:. 8 Leerzeichen: gehört zur for-Schleife darin. Lies dein Programm nach dem Einbauen einmal laut vor.",
            "4 spaces: belongs to while True:. 8 spaces: belongs to the for loop inside. Read your program out loud once after adding something."),
           ("Jeden Tag dreimal auf den Kompass sehen und einmal die Pumpe prüfen.", "Every day, look at the compass three times and check the pump once."))],
        [("while True:", "Dein Programm mit Bohrer und Rundweg.", "Your program with drill and lap."),
         ("unlock(Upgrade.SIZE)", "Einmal je großer Runde: versuchen zu kaufen.", "Once per big round: try to buy.")],
        MOVING, upgrade="size", level=2),
    # --------------------------------------------------------------------- Eigene Befehle
    Mission(
        "edge",
        ("Fahr bis zum Rand", "Travel to the edge"),
        ("Wie groß das Gebiet ist, weiß noch niemand genau. Lass die Drohne nach oben fahren und auf jedem Feld sammeln, bis es nicht mehr "
         "weitergeht. Du sollst nicht wissen müssen, wie viele Felder es sind.",
         "Nobody knows exactly how big the area is yet. Let the drone travel up and collect on every tile until it can’t go any further. You "
         "should not have to know how many tiles there are."),
        [("Es sind zwei Zeilen: eine while-Schleife und darin das Einsammeln.", "It is two lines: a while loop and the collecting inside it."),
         ("Hinter while kommt diesmal kein Vergleich, sondern das Fahren selbst. Es antwortet ja schon mit Ja oder Nein.",
          "This time there is no comparison after while, but the travelling itself. It already answers with yes or no.")],
        "while move(North):\n    collect()",
        [P("edge", ("Auch move() antwortet", "move() answers, too"),
           ("True heißt: Ich bin gefahren. False heißt: Da ist Fels, ich stehe noch am selben Fleck. Eine while-Schleife kann also fahren, solange es geht.",
            "True means: I have moved. False means: there is rock, I am still in the same spot. So a while loop can keep travelling for as long as possible."),
           ("while move(‹Richtung›):\n    ‹auf jedem neuen Feld›", "while move(‹direction›):\n    ‹on every new tile›"),
           ("Die Drohne fährt schon in der while-Zeile. Schreib move() also nicht noch einmal in die Schleife, sonst fährt sie zwei Felder auf einmal. Auf dem "
            "Startfeld wird nicht gesammelt, denn die Schleife beginnt mit Fahren.",
            "The drone already moves in the while line. So don't write move() again inside the loop, or it will skip every second tile. It does not collect on "
            "the starting tile, because the loop begins with moving."),
           ("Klettere die Leiter hinauf, solange noch eine Sprosse kommt.", "Climb the ladder for as long as there is another rung."))],
        [("while move(North):", "Fahren und gleich fragen, ob es geklappt hat.", "Move and immediately ask whether it worked."),
         ("collect()", "Läuft auf jedem neuen Feld. Am Rand ist Schluss.", "Runs on every new tile. It ends at the edge.")],
        MOVING, names=("move", "collect"), forms=("edge",)),
    Mission(
        "own_command",
        ("Erfinde einen eigenen Befehl", "Invent a command of your own"),
        ("An Bord hat jeder Handgriff einen kurzen Namen. Erfinde einen Befehl, der einsammelt und dann 4 Sekunden wartet. Benutz ihn danach "
         "zweimal.",
         "On board, every routine has a short name. Invent a command that collects and then waits for 4 seconds. Then use it twice."),
        [("Der erste Teil ist die Anleitung: def, ein Name, Klammern, Doppelpunkt. Eingerückt darunter die beiden Zeilen.",
          "The first part is the instructions: def, a name, brackets, colon. The two lines go below it, indented."),
         ("Der zweite Teil steht darunter und ist nicht eingerückt: zweimal dein Name, jedes Mal mit Klammern.",
          "The second part goes below and is not indented: your name twice, with brackets each time.")],
        "def harvest():\n    collect()\n    wait(4)\n\nharvest()\nharvest()",
        [P("own", ("def: einen eigenen Befehl erfinden", "def: invent a command of your own"),
           ("Du gibst mehreren Zeilen einen Namen. Danach reicht dieser Name, und alle Zeilen laufen. So ein eigener Befehl heißt Funktion.",
            "You give several lines a name. After that the name is enough to run all of them. A command of your own is called a function."),
           ("def ‹name›():\n    ‹was der Befehl tun soll›\n    ‹noch etwas›\n\n‹name›()", "def ‹name›():\n    ‹what the command should do›\n    ‹something else›\n\n‹name›()"),
           ("Unter def steht nur die Anleitung, dabei passiert noch nichts. Erst wenn der Name mit Klammern weiter unten steht, ohne Einrückung, führt die Drohne "
            "ihn aus.",
            "Below def there are only the instructions, nothing happens yet. The drone carries them out once the name with brackets stands further down, without "
            "indentation."),
           ("„Klar zum Tauchen“ heißt: Luke zu, Lichter an, Tanks füllen. Und jetzt: Klar zum Tauchen!",
            "“Prepare to dive” means: hatch shut, lights on, fill the tanks. And now: prepare to dive!")),
         P("", ("Warum das so praktisch ist", "Why this is so useful"),
           ("Du denkst dir eine Sache einmal aus, probierst sie aus und musst danach nie wieder über die Einzelheiten nachdenken.",
            "You think something through once, try it out and never have to think about the details again."),
           None,
           ("Gib deinen Befehlen Namen, die sagen, was sie tun. Dann liest sich ein langes Programm wie eine kurze Aufgabenliste.",
            "Give your commands names that say what they do. Then a long program reads like a short to-do list."),
           ("Im Dienstplan steht „Motor warten“, nicht jede einzelne Schraube.", "The duty roster says “service the engine”, not every single screw."))],
        [("def harvest():", "Ab hier kennt die Drohne einen neuen Befehl. Ausgeführt wird er noch nicht.", "From here on the drone knows a new command. It is not carried out yet."),
         ("harvest()", "Jetzt schon: einsammeln und warten.", "Now it is: collect and wait."), ("harvest()", "Und noch einmal, mit nur einer Zeile.", "And once more, with just one line.")],
        DEFINING, names=("collect", "wait"), forms=("own",)),
    Mission(
        "column",
        ("Ein Befehl für eine ganze Spalte", "One command for a whole column"),
        ("Neuer Eintrag im Befehlsbuch: Erfinde einen Befehl, der eine Spalte bis ganz nach oben und wieder bis ganz nach unten fährt und überall "
         "sammelt. Benutz ihn dann.",
         "A new entry in the book of commands: invent a command that travels a column all the way up and all the way back down and collects "
         "everywhere. Then use it."),
        [("In deinem Befehl stehen zwei Schleifen untereinander: eine bis zum oberen Rand, eine bis zum unteren.",
          "Your command contains two loops, one below the other: one to the upper edge, one to the lower edge."),
         ("Beide while-Zeilen sind 4 Leerzeichen eingerückt, die collect() darunter 8. Ganz unten steht dann ohne Einrückung der Name.",
          "Both while lines are indented by 4 spaces, the collect() below them by 8. At the very bottom goes the name, without indentation.")],
        "def column():\n    while move(North):\n        collect()\n    while move(South):\n        collect()\n\ncolumn()",
        [P("tours", ("Schleifen in eigenen Befehlen", "Loops inside your own commands"),
           ("In einen eigenen Befehl darf alles hinein, was du kennst, auch Schleifen. Sind sie fertig, ist der ganze Befehl fertig.",
            "You can put everything you know into your own command, including loops. When they are done, the whole command is done."),
           ("def ‹name›():\n    while ‹geht es weiter?›:\n        ‹unterwegs›\n    while ‹geht es zurück?›:\n        ‹unterwegs›\n\n‹name›()",
            "def ‹name›():\n    while ‹can I go on?›:\n        ‹on the way›\n    while ‹can I go back?›:\n        ‹on the way›\n\n‹name›()"),
           ("Die zweite Schleife beginnt erst, wenn die erste zu Ende ist. Nimm hier kein while True:, denn das würde nie fertig.",
            "The second loop only starts once the first one has ended. Don't use while True: here, because that would never finish."),
           ("„Leiter putzen“: Wisch jede Sprosse bis ganz oben. Kletter dann wieder runter.", "“Clean the ladder”: wipe every rung to the top. Then "
                                                                                        "climb back down."))],
        [("def column():", "Der neue Befehl für eine Spalte.", "The new command for a column."), ("while move(North):", "Bis ganz nach oben.", "All the way up."),
         ("while move(South):", "Danach bis ganz nach unten.", "Then all the way down."), ("column()", "Los geht’s.", "Off it goes.")],
        DEFINING, tours=True, forms=("edge",)),
    Mission(
        "next_column",
        ("Und jetzt die Spalte daneben", "And now the column next to it"),
        ("Der Befehl für eine Spalte sitzt. Lass die Drohne die erste Spalte abfahren, dann ein Feld nach rechts und dort gleich die zweite.",
         "Your command for a column works. Let the drone do the first column, then go one tile to the right and do the second one there."),
        [("Den Befehl column() aus der letzten Mission übernimmst du, wie er ist. Neu sind nur die Zeilen darunter.",
          "Take the command column() from the last mission just as it is. Only the lines below it are new."),
         ("Darunter stehen drei Zeilen ohne Einrückung: Spalte, ein Feld nach rechts, Spalte.", "Below it go three lines without indentation: column, one tile to the right, column.")],
        "def column():\n    while move(North):\n        collect()\n    while move(South):\n        collect()\n\ncolumn()\nmove(East)\ncolumn()",
        [P("", ("Einmal erklärt, überall benutzt", "Explained once, used everywhere"),
           ("Ein eigener Befehl arbeitet immer dort, wo die Drohne gerade steht. Steht sie in der nächsten Spalte, fährt er eben diese ab.",
            "A command of your own always works wherever the drone is right now. If it is in the next column, that is the one it does."),
           ("def ‹name›():\n    ‹Anleitung, nur ein einziges Mal›\n\n‹name›()\n‹woanders hinfahren›\n‹name›()",
            "def ‹name›():\n    ‹instructions, just a single time›\n\n‹name›()\n‹travel somewhere else›\n‹name›()"),
           ("Die Anleitung mit def schreibst du nur einmal. Zum Benutzen reicht der Name mit Klammern, so oft du willst.",
            "You write the instructions with def only once. To use them, the name with brackets is enough, as often as you like."),
           ("„Putz das Bullauge.“ Geh eine Kajüte weiter. „Putz das Bullauge.“", "“Clean the porthole.” Go one cabin further. “Clean the porthole.”"))],
        [("def column():", "Dein Befehl für eine Spalte, unverändert.", "Your command for a column, unchanged."), ("column()", "Die erste Spalte.", "The first column."),
         ("move(East)", "Eine Spalte weiter.", "One column further."), ("column()", "Derselbe Befehl, nur an einem anderen Ort.", "The same command, just in another place.")],
        DEFINING, names=("move", "collect"), forms=("own", "edge")),
    Mission(
        "one_round",
        ("Eine Runde durchs ganze Gebiet", "One round through the whole area"),
        ("Jede Spalte einzeln hinschreiben ist mühsam. Lass eine Schleife das machen: Die Drohne soll alle Spalten einmal abfahren. Wie viele es sind, zählst du auf dem Meeresgrund.",
         "Writing down every column one by one is tedious. Let a loop do it: the drone should do all columns once. Count on the seabed how many there are."),
        [("In der letzten Mission hast du dieselben zwei Zeilen wiederholt: Spalte und ein Feld nach rechts.", "In the last mission you repeated the same two lines: column, and one tile to the right."),
         ("Wiederholen kann for. In die Klammern von range kommt die Zahl der Spalten, darunter eingerückt die beiden Zeilen.",
          "for can repeat them. The number of columns goes into the brackets of range, and the two lines go below it, indented.")],
        "def column():\n    while move(North):\n        collect()\n    while move(South):\n        collect()\n\nfor i in range(5):\n    column()\n    move(East)",
        [P("", ("Eine Schleife für deinen Befehl", "A loop for your command"),
           ("In eine Schleife passt auch ein eigener Befehl. Aus zwei kurzen Zeilen wird so eine lange Fahrt.", "A command of your own fits inside a loop, too. That turns two short lines into a long trip."),
           ("for i in range(‹wie oft›):\n    ‹dein Befehl›()\n    ‹weiter zum nächsten Platz›", "for i in range(‹how often›):\n    ‹your command›()\n    ‹on to the next place›"),
           ("Beim letzten Mal geht es rechts nicht weiter. Das macht nichts: Die Drohne bleibt dann einfach stehen, und die Schleife ist sowieso fertig.",
            "The last time, there is no way further right. That does no harm: the drone just stays where it is, and the loop is done anyway."),
           ("Fünf Kajüten: putzen, weiter, putzen, weiter …", "Five cabins: clean, move on, clean, move on …"))],
        [("def column():", "Dein Befehl für eine Spalte.", "Your command for a column."), ("for i in range(5):", "So oft, wie es Spalten gibt.", "As often as there are columns."),
         ("column()", "Diese Spalte abfahren.", "Do this column."), ("move(East)", "Und eine weiter.", "And one further.")],
        DEFINING, names=("move", "collect"), forms=("edge",)),
    Mission(
        "at_edge",
        ("Eine Spalte weiter", "One column further"),
        ("Fahr ein Feld nach rechts. Geht das nicht, weil dort der Rand ist, soll die Drohne kehrtmachen und bis ganz nach links zurückfahren.",
         "Travel one tile to the right. If that doesn’t work because of the edge, the drone should turn around and go all the way back to the left."),
        [("Beginne mit if und frag, ob das Fahren nach rechts nicht geklappt hat.", "Begin with if and ask whether moving right has not worked."),
         ("Hinter if steht not und dann das Fahren nach East. Darunter, eingerückt, die Schleife bis zum linken Rand.",
          "After if goes not and then the move to East. Below it, indented, the loop to the left edge.")],
        "if not move(East):\n    while move(West):\n        collect()",
        [P("not", ("not: nicht", "not: the opposite"),
           ("not dreht eine Antwort um. Aus Ja wird Nein und aus Nein wird Ja. So kannst du fragen, ob etwas nicht geklappt hat.",
            "not turns an answer around. Yes becomes no, and no becomes yes. That lets you ask whether something did not work."),
           ("if not ‹Befehl oder Frage›:\n    ‹wenn es nicht geklappt hat›", "if not ‹command or question›:\n    ‹if it did not work›"),
           ("not steht vor der Frage, mit einem Leerzeichen dazwischen. Der Befehl wird trotzdem ausgeführt: Die Drohne versucht also erst zu fahren.",
            "not goes in front of the question, with a space in between. The command is still carried out: the drone does try to move first."),
           ("Wenn die vordere Luke nicht aufgeht, nimm die hintere.", "If the front hatch does not open, use the rear one."))],
        [("if not move(East):", "Fährt nach rechts. Nur wenn das nicht ging, kommt das Eingerückte dran.", "Moves right. Only if that did not work, the indented part runs."),
         ("while move(West):", "Zurück bis zum linken Rand.", "Back to the left edge.")],
        MOVING, names=("move",), forms=("if", "not", "edge")),
    Mission(
        "tour",
        ("Fahr das ganze Gebiet ab", "Cover the whole area"),
        ("Aus einer Runde wird eine ohne Ende: Die Drohne soll das ganze Gebiet immer wieder abfahren, egal wie groß es ist. Ist sie rechts am Rand, geht es "
         "links von vorn los. Jeder Weg ist recht, solange sie überall hinkommt.",
         "One round becomes an endless one: the drone should keep covering the whole area again and again, no matter how big it is. At the right edge it starts "
         "over on the left. Any path will do, as long as it gets everywhere."),
        [("Oben steht dein Befehl für eine Spalte. Darunter kommt while True:, und darin nur zwei Dinge: Spalte abfahren und eine Spalte weiter.",
          "Your command for a column goes at the top. Below it goes while True:, containing just two things: do the column, and go one column further."),
         ("„Eine Spalte weiter“ sind genau die drei Zeilen aus der letzten Mission, nur 4 Leerzeichen weiter eingerückt.",
          "“One column further” is exactly the three lines from the last mission, just indented by another 4 spaces.")],
        "def column():\n    collect()\n    while move(North):\n        collect()\n    while move(South):\n        collect()\n\n"
        "while True:\n    column()\n    if not move(East):\n        while move(West):\n            collect()",
        [P("", ("Aus Teilen ein Ganzes machen", "Making a whole out of parts"),
           ("So entstehen große Programme: Du hast zwei kleine Teile, die jeder für sich funktionieren. Jetzt brauchst du nur noch etwas, das sie abwechselnd "
            "benutzt.",
            "This is how big programs are made: you have two small parts that each work on their own. Now you only need something that takes turns using them."),
           ("def ‹teil›():\n    ‹schon ausprobiert›\n\nwhile True:\n    ‹teil›()\n    ‹der andere Teil›", "def ‹part›():\n    ‹already tested›\n\nwhile True:\n    ‹part›()\n    ‹the other part›"),
           ("Die Anleitungen mit def stehen immer oben, das Programm, das sie benutzt, darunter. Damit auch das allererste Feld drankommt, sammle in deinem "
            "Befehl einmal ein, bevor die Drohne losfährt.",
            "The instructions with def always go at the top, the program that uses them goes below. To include the very first tile, collect once in your command "
            "before the drone sets off."),
           ("Für immer: eine Planke schrubben, dann zur nächsten Planke.", "Forever: scrub one plank, then go to the next plank."))],
        [("def column():", "Dein Befehl für eine Spalte.", "Your command for a column."), ("while True:", "Das eigentliche Programm. Es ist kurz, weil der Befehl die Arbeit macht.",
          "The actual program. It is short because the command does the work."),
         ("if not move(East):", "Nächste Spalte. Am rechten Rand geht es zurück nach links.", "Next column. At the right edge it goes back to the left.")],
        DEFINING, names=("move", "collect"), forms=("endless",)),
    Mission(
        "limit",
        ("Kauf nur bis zu einer Stufe", "Buy only up to a level"),
        ("Mit den Vorräten haushalten: Dein Programm soll „Tempo“ kaufen, aber nur, solange es noch unter Stufe 3 ist.", "Be careful with your supplies: your program should "
                                                                                            "buy “Speed”, but only while it is still below level "
                                                                                            "3."),
        [("Das ist ein if mit einem Vergleich. Links steht die Frage nach der Stufe, rechts die 3.", "This is an if with a comparison. The question for the level goes on the left, the 3 on the right."),
         ("Tempo heißt im Code Upgrade.SPEED. Du brauchst es zweimal: in der Frage und beim Kaufen.", "Speed is called Upgrade.SPEED in code. You need it twice: in the question and for buying.")],
        "if get_level(Upgrade.SPEED) < 3:\n    unlock(Upgrade.SPEED)",
        [P("get_level", ("get_level(): wie weit ist ein Upgrade?", "get_level(): how far is an upgrade?"),
           ("Sagt dir die Stufe eines Upgrades als Zahl. 0 heißt: noch nicht gekauft.", "Tells you the level of an upgrade as a number. 0 means: not bought yet."),
           ("get_level(Upgrade.‹NAME›)", "get_level(Upgrade.‹NAME›)"),
           ("Ohne so eine Grenze kauft dein Programm immer weiter und gibt Rohstoffe aus, die du eigentlich für etwas anderes sparen willst.",
            "Without a limit like this your program keeps buying and spends resources that you actually want to save for something else."),
           ("Wenn weniger als drei Dosen im Vorratsschrank stehen, kauf eine nach.", "If there are fewer than three tins in the storeroom, buy "
                                                                                  "another one."))],
        [("if get_level(Upgrade.SPEED) < 3:", "Nur wenn die Stufe noch zu niedrig ist …", "Only if the level is still too low …"),
         ("unlock(Upgrade.SPEED)", "… wird versucht zu kaufen.", "… it tries to buy.")],
        SHOPPING, names=("get_level", "unlock"), forms=("if", "compare")),
    Mission(
        "look",
        ("Was steht hier?", "What is here?"),
        ("Das Wasser ist trüb. Lass dein Programm nachsehen, ob unter der Drohne ein Bohrer steht. Wenn ja, soll es dir das sagen, sonst etwas "
         "anderes.",
         "The water is murky. Let your program check whether there is a drill below the drone. If so, it should tell you, otherwise say something "
         "else."),
        [("Die Frage hinter if besteht aus drei Teilen: hinsehen, das doppelte Gleichheitszeichen und der Bohrer.",
          "The question after if has three parts: look, the double equals sign and the drill."),
         ("Der Bohrer heißt wie beim Bauen Thing.DRILL. Danach kommen ein print() für Ja und mit else eins für Nein.",
          "The drill is called Thing.DRILL, just like for building. Then comes a print() for yes and, with else, one for no.")],
        'if look() == Thing.DRILL:\n    print("Drill!")\nelse:\n    print("Nope")',
        [P("look", ("look(): hinsehen", "look(): see what is there"),
           ("Sagt dir, was unter der Drohne ist: eine Knolle oder eins deiner Geräte.", "Tells you what is below the drone: a nodule or one of your devices."),
           "look()",
           ("Die Antwort heißt genauso wie beim Bauen, also zum Beispiel Thing.DRILL. Ein Feld ohne Gerät ist immer Thing.NODULE.",
            "The answer has the same name as for building, for example Thing.DRILL. A tile without a device is always Thing.NODULE."),
           ("Was steht hier gerade?", "What is here right now?")),
         P("equal", ("==: sind sie gleich?", "==: are they equal?"),
           ("Mit zwei Gleichheitszeichen fragst du, ob links und rechts dasselbe steht. Die Antwort ist True oder False.",
            "With two equals signs you ask whether the left and right side are the same. The answer is True or False."),
           ("if ‹eine Sache› == ‹andere Sache›:\n    ‹wenn sie gleich sind›", "if ‹one thing› == ‹other thing›:\n    ‹if they are equal›"),
           ("Achtung, leicht zu verwechseln: Ein = legt etwas in eine Variable. Zwei == stellen eine Frage.",
            "Careful, easy to mix up: one = puts something into a variable. Two == ask a question."),
           ("Ist das deine Koje? Dann leg dich hin.", "Is this your bunk? Then lie down."))],
        [("if look() == Thing.DRILL:", "Hinsehen und vergleichen.", "Look and compare."), ("else:", "Alles andere, zum Beispiel eine Knolle.", "Anything else, for example a nodule.")],
        MOVING, names=("look", "DRILL"), forms=("if", "equal")),
    Mission(
        "harvest",
        ("Ein Befehl, der richtig erntet", "A command that harvests properly"),
        ("Ein Bohrer braucht Zeit, eine Knolle nicht. Erfinde einen Befehl zum Ernten: Steht unter der Drohne ein Bohrer, wartet er, bis der 75 Grad heiß ist. Dann sammelt er ein. Bau "
         "danach einen Bohrer und probier deinen Befehl aus.",
         "A drill needs time, a nodule does not. Invent a command for harvesting: if there is a drill below the drone, it waits until that is 75 degrees hot. Then it collects. After that, "
         "build a drill and try out your command."),
        [("Die Teile kennst du alle: nachsehen, ob hier ein Bohrer steht, und warten, solange er zu kalt ist.", "You know all the parts: check whether there is a drill here, and wait as long as it is too cold."),
         ("In deinem Befehl steht zuerst das if, darunter eingerückt das while, darunter wieder eingerückt das Warten. collect() steht auf einer Höhe mit dem if, denn gesammelt wird immer.",
          "Your command starts with the if, below it, indented, the while, and below that, indented again, the waiting. collect() lines up with the if, because collecting always happens."),
         ("Ganz unten, ohne Einrückung: build(Thing.DRILL) und dann der Name deines Befehls mit Klammern.", "At the very bottom, without indentation: build(Thing.DRILL) and then the name of your command with brackets.")],
        "def harvest():\n    if look() == Thing.DRILL:\n        while measure() < 75:\n            wait(0.2)\n    collect()\n\nbuild(Thing.DRILL)\nharvest()",
        [P("", ("Ein Befehl, der selbst nachsieht", "A command that checks for itself"),
           ("Ein eigener Befehl darf auch entscheiden. Dann passt er überall: Du rufst ihn einfach auf, und er tut das Richtige für dieses Feld.",
            "A command of your own may decide things, too. Then it fits everywhere: you just call it, and it does the right thing for this tile."),
           ("def ‹name›():\n    if ‹steht hier etwas Besonderes?›:\n        ‹nur dann›\n    ‹auf jeden Fall›", "def ‹name›():\n    if ‹is there something special here?›:\n        ‹only then›\n    ‹in any case›"),
           ("Auf die Einrückung kommt es an. Was unter dem if eingerückt ist, läuft nur beim Bohrer. Was wieder auf der Höhe vom if steht, läuft immer.",
            "The indentation matters. Whatever is indented below the if only runs for a drill. Whatever lines up with the if again always runs."),
           ("Suppe auf dem Herd? Dann warte, bis sie heiß ist. Danach: essen.", "Soup on the stove? Then wait until it is hot. After that: eat."))],
        [("def harvest():", "Ein Befehl für jedes Feld, mit Bohrer oder ohne.", "One command for every tile, with a drill or without."), ("if look() == Thing.DRILL:", "Nur beim Bohrer wird gewartet.", "It only waits at a drill."),
         ("collect()", "Gesammelt wird immer.", "Collecting always happens."), ("harvest()", "Ausprobieren!", "Try it out!")],
        DRILLS, names=("look", "DRILL", "measure", "collect"), forms=("own",)),
    Mission(
        "drill_column",
        ("Ein Bohrer wartet unten", "A drill waits at the bottom"),
        ("Eine Spalte, zwei Rohstoffe: Bau unten einen Bohrer. Fahr nach oben und sammle dabei Knollen. Auf dem Rückweg erntest du mit deinem neuen Befehl, auch unten beim Bohrer.",
         "One column, two resources: build a drill at the bottom. Travel up and collect nodules on the way. On the way back, harvest with your new command, including the drill at the bottom."),
        [("Kopier deinen Befehl harvest() nach oben. Darunter: bauen, die Schleife nach oben, die Schleife nach unten.", "Copy your command harvest() to the top. Below it: build, the loop up, the loop down."),
         ("Die Schleife nach unten sieht aus wie die nach oben. Nur steht darin harvest() statt collect(), sonst wird der Bohrer geleert, bevor er heiß ist.",
          "The loop down looks like the one up. It just contains harvest() instead of collect(), otherwise the drill is emptied before it is hot.")],
        "def harvest():\n    if look() == Thing.DRILL:\n        while measure() < 75:\n            wait(0.2)\n    collect()\n\nbuild(Thing.DRILL)\nwhile move(North):\n    collect()\nwhile move(South):\n    harvest()",
        [P("", ("Arbeiten, während der Bohrer bohrt", "Work while the drill drills"),
           ("Ein Bohrer braucht dich nicht. Solange er heiß wird, fährt die Drohne nach oben und wieder zurück. Ist sie unten, muss sie kaum noch warten.",
            "A drill doesn't need you. While it heats up, the drone travels up and back again. Once it is at the bottom, it hardly has to wait."),
           ("‹etwas anfangen, das dauert›\n‹wegfahren und arbeiten›\n‹zurückkommen und ernten›", "‹start something that takes time›\n‹travel away and work›\n‹come back and harvest›"),
           ("Überleg bei jeder Zeile: Wo steht die Drohne gerade, und was steht dort? Auf dem Rückweg sind es erst Knollen und ganz zuletzt der Bohrer.",
            "Ask yourself at every line: where is the drone now, and what is there? On the way back it is nodules first and the drill at the very end."),
           ("Kaffee aufsetzen, Post holen, Kaffee trinken.", "Put the coffee on, fetch the post, drink the coffee."))],
        [("def harvest():", "Dein Befehl aus der letzten Mission.", "Your command from the last mission."), ("build(Thing.DRILL)", "Ab jetzt arbeitet der Bohrer.", "From now on the drill is working."),
         ("while move(North):", "Hinauf, und unterwegs Knollen.", "Up, with nodules on the way."), ("while move(South):", "Zurück. Jedes Feld wird richtig geerntet.", "Back. Every tile is harvested properly."),
         ("harvest()", "Ganz unten wartet er, bis der Bohrer heiß ist.", "At the very bottom it waits until the drill is hot.")],
        DRILLS, names=("DRILL", "move", "collect"), forms=("edge",)),
    Mission(
        "longer",
        ("Dein erstes langes Programm", "Your first long program"),
        ("Tagesplan für die Drohne: Baue in jeder Spalte unten einen Bohrer, sammle auf dem Weg nach oben und unten Knollen und leere den Bohrer, "
         "wenn du zurück bist. So werden beide Balken voll.",
         "The drone’s plan for the day: build a drill at the bottom of every column, collect nodules on the way up and down and empty the drill "
         "when you are back. That fills both bars."),
        [("Du hast schon beide Teile: das Programm, das ohne Ende das ganze Gebiet abfährt, und die Spalte mit dem Bohrer.",
          "You already have both parts: the program that covers the whole area forever, and the column with the drill."),
         ("Fang mit dem Programm für das ganze Gebiet an. Was muss anders werden? Nur der Befehl für die Spalte.",
          "Start with the program for the whole area. What has to change? Only the command for the column."),
         ("Ganz oben steht harvest(). Darunter kommt column(): Da hinein gehören die Zeilen aus der letzten Mission, also bauen, hinauf und zurück. Die Endlosschleife ganz unten bleibt, wie sie ist.",
          "harvest() goes at the very top. Below it comes column(): it gets the lines from the last mission, so build, up and back. The endless loop at the very bottom stays as it is.")],
        FARM,
        [P("", ("So planst du ein langes Programm", "How to plan a long program"),
           ("Ein langes Programm ist nur eine Reihe kleiner Aufgaben. Schreib sie erst in Worten auf. Jede Aufgabe, die einen Namen verdient, wird ein eigener Befehl.",
            "A long program is just a row of small tasks. First write them down in words. Every task that deserves a name becomes a command of its own."),
           ("def ‹kleine Aufgabe›():\n    ‹ein paar Zeilen›\n\ndef ‹größere Aufgabe›():\n    ‹kleine Aufgabe›()\n    ‹noch etwas›\n\nwhile True:\n    ‹größere Aufgabe›()",
            "def ‹small task›():\n    ‹a few lines›\n\ndef ‹bigger task›():\n    ‹small task›()\n    ‹something else›\n\nwhile True:\n    ‹bigger task›()"),
           ("Ein eigener Befehl darf andere eigene Befehle benutzen. Frag dich bei jedem: Was tut er? Wo steht die Drohne danach? Wenn du beides sagen kannst, ist er "
            "gut geplant.",
            "A command of your own may use other commands of your own. Ask yourself about each one: what does it do? Where is the drone afterwards? If you can answer both, "
            "it is well planned."),
           ("Auslaufen: Vorräte laden, Luken prüfen, Leinen los, Kurs setzen. Jeder Punkt ist eine kleine Aufgabe für sich.", "Setting sail: load supplies, "
                                                                                                                    "check the hatches, cast off, "
                                                                                                                    "set a course. Every item is a "
                                                                                                                    "small task of its own.")),
         P("", ("Wenn es nicht klappt", "When it doesn't work"),
           ("Das passiert allen, auch Profis, und zwar ständig. Wichtig ist, dass du nicht rätst, sondern nachsiehst.",
            "This happens to everyone, even professionals, all the time. The important thing is to check instead of guessing."),
           None,
           ("Erstens: Probier jeden Befehl einzeln aus, indem du nur ihn aufrufst. Zweitens: Drück „Schritt“ (F10), dann läuft immer nur eine Zeile. Drittens: Lass dir mit "
            "print() anzeigen, was du nicht glaubst. Und viertens: Die Hilfe liest deinen Code und sagt dir, wo es hakt.",
            "First: try every command on its own by calling only that one. Second: press “Step” (F10), then only one line runs at a time. Third: use print() to show "
            "whatever you can't believe. And fourth: the help reads your code and tells you where the problem is."),
           ("Eine Lampe bleibt dunkel? Erst die Birne prüfen, dann den Schalter, dann die Sicherung.", "A lamp stays dark? Check the bulb first, then "
                                                                                                   "the switch, then the fuse."))],
        [("def harvest():", "Die kleine Aufgabe: ein Feld ernten.", "The small task: harvest one tile."),
         ("if look() == Thing.DRILL:", "Nur beim Bohrer wird gewartet. Bei Knollen geht es sofort weiter.", "It only waits at a drill. For nodules it carries on at once."),
         ("def column():", "Die größere Aufgabe: eine Spalte. Sie benutzt harvest().", "The bigger task: a column. It uses harvest()."),
         ("build(Thing.DRILL)", "Der Bohrer arbeitet, während die Drohne unterwegs ist.", "The drill works while the drone is on its way."),
         ("harvest()", "Unten angekommen, wird der heiße Bohrer geleert.", "Back at the bottom, the hot drill is emptied."),
         ("while True:", "Der Rest ist dein Programm für das ganze Gebiet.", "The rest is your program for the whole area.")],
        PLANNING, rate={"nodule": 15, "ore": 80}),
    Mission(
        "resonance",
        ("Kaufe die Resonanz", "Buy resonance"),
        ("In der Felsspalte leuchtet etwas. Mit der Resonanz züchtest du Kristalle. Große Gruppen bringen besonders viel.", "Something is glowing in the crevice. Resonance lets you grow "
                                                                               "crystals. Large groups are worth a lot more."),
        [("Dein langes Programm bringt schon Erz und Knollen. Lass es laufen und schau in dein Lager: Was davon kommt zu langsam?",
          "Your long program already gets ore and nodules. Let it run and look at your stock: which of them comes in too slowly?"),
         ("Es sind die Knollen, weil jeder Bohrer 4 davon kostet. Bau deshalb nur noch Bohrer, solange dir Erz fehlt: ein if vor dem Bauen, mit weniger als 200 Erz als Frage.",
          "It is the nodules, because every drill costs 4 of them. So only build drills as long as you are short of ore: an if before building, asking for less than 200 ore."),
         ("Häng ans Ende der Runde Zeilen zum Einkaufen. Tempo bis Stufe 3 macht alles schneller, aber mit einer Grenze, sonst reicht es nie für die Resonanz (Upgrade.CRYSTALS).",
          "Add shopping lines at the end of the round. Speed up to level 3 makes everything faster, but use a limit, or you will never be able to afford resonance (Upgrade.CRYSTALS).")],
        f"{FARM.replace(BUILD, SAVING)}\n    if get_level(Upgrade.SPEED) < 3:\n        unlock(Upgrade.SPEED)\n    unlock(Upgrade.CRYSTALS)",
        [P("", ("Erweitern statt neu schreiben", "Extend instead of starting over"),
           ("Ein gutes Programm wirfst du nicht weg. Du baust es Stück für Stück aus.", "You don't throw away a good program. You extend it piece by piece."),
           None,
           ("Fehlt dir beim Warten etwas, frag dich: Was bremst gerade? Sind es Knollen, hilft der „Greifarm“. Ist es die Zeit, hilft „Tempo“. Kauf das, was bremst.",
            "If it takes too long, ask yourself: what is holding me back? If it is nodules, the “Grabber arm” helps. If it is time, “Speed” helps. Buy whatever is "
            "holding you back."),
           ("Ein Boot bekommt erst ein Bullauge und später eine zweite Kabine.", "A boat first gets a porthole and later a second cabin."))],
        [("def harvest():", "Dein langes Programm, mit einer Änderung.", "Your long program, with one change."),
         ("if count(Item.ORE) < 200:", "Genug Erz? Dann keine Knollen mehr für Bohrer ausgeben.", "Enough ore? Then stop spending nodules on drills."), ("if get_level(Upgrade.SPEED) < 3:", "Nebenbei Tempo, aber nur bis Stufe 3.", "Speed along the way, but only up to level 3."),
         ("unlock(Upgrade.CRYSTALS)", "Danach wird für die Resonanz gespart.", "After that it saves up for resonance.")],
        DRILLS, upgrade="crystals"),
    # --------------------------------------------------------------------- Kristalle
    Mission(
        "first_crystal",
        ("Züchte einen Kristall", "Grow a crystal"),
        ("Erster Versuch im Kristallgarten: Baue einen Kristall, warte, bis er reif ist, und ernte ihn.", "First attempt in the crystal garden: build a crystal, wait until it is "
                                                                        "ripe and harvest it."),
        [("Das sind dieselben drei Schritte wie bei deinem ersten Bohrer.", "These are the same three steps as with your first drill."),
         ("Gebaut wird Thing.CRYSTAL. Er braucht 5 Sekunden.", "Build Thing.CRYSTAL. It needs 5 seconds.")],
        "build(Thing.CRYSTAL)\nwait(5)\ncollect()",
        [P("CRYSTAL", ("Kristalle", "Crystals"),
           ("Ein Kristall kostet 2 Knollen und 4 Erz. Er wächst 5 Sekunden, dann kannst du ihn ernten. Durchbrennen kann er nicht.",
            "A crystal costs 2 nodules and 4 ore. It grows for 5 seconds, then you can harvest it. It can't burn out."),
           ("build(Thing.‹GERÄT›)", "build(Thing.‹DEVICE›)"),
           ("Kristalle heißen Thing.CRYSTAL. Das Feld muss frei sein, ein alter Bohrer darf dort also nicht mehr stehen.",
            "Crystals are called Thing.CRYSTAL. The tile has to be free, so there must not be an old drill on it."),
           ("Pflanz einen Samen. Warte. Ernte.", "Plant a seed. Wait. Harvest."))],
        [("build(Thing.CRYSTAL)", "Kostet 2 Knollen und 4 Erz.", "Costs 2 nodules and 4 ore."), ("wait(5)", "So lange wächst er.", "That is how long it grows."),
         ("collect()", "Ein einzelner Kristall bringt nur 1 Stück. Gleich wird es viel mehr.", "A single crystal only gets you 1. It will soon be much more.")],
        CRYSTALS, names=("build", "CRYSTAL", "wait", "collect")),
    Mission(
        "frequency",
        ("Ändere die Frequenz", "Change the frequency"),
        ("Jeder Kristall klingt anders. Baue einen, lass dir seine Frequenz anzeigen, schalte ihn einmal weiter und zeig sie noch einmal an.",
         "Every crystal sounds different. Build one, show its frequency, switch it once and show the frequency again."),
        [("Vier Zeilen: bauen, messen und anzeigen, umschalten, messen und anzeigen.", "Four lines: build, measure and show, switch, measure and show."),
         ("Zum Messen nimmst du denselben Befehl wie beim Bohrer.", "Use the same command for measuring as with the drill.")],
        "build(Thing.CRYSTAL)\nprint(measure())\ntune()\nprint(measure())",
        [P("tune", ("tune(): umschalten", "tune(): switch"),
           ("Jeder Kristall schwingt auf einer Frequenz, das ist eine Zahl von 1 bis 4. Beim Bauen ist sie zufällig. tune() schaltet sie um eins weiter.",
            "Every crystal vibrates on a frequency, which is a number from 1 to 4. It is random when you build it. tune() switches it up by one."),
           "tune()",
           ("Nach der 4 kommt wieder die 1. measure() zeigt dir bei einem Kristall keine Temperatur, sondern seine Frequenz.",
            "After 4 it starts again at 1. At a crystal, measure() does not tell you a temperature but its frequency."),
           ("Dreh das Funkgerät einen Kanal weiter.", "Turn the radio to the next channel."))],
        [("print(measure())", "Die Frequenz vorher.", "The frequency before."), ("tune()", "Eine Stelle weiter.", "One step further."),
         ("print(measure())", "Und nachher.", "And after.")],
        CRYSTALS, names=("CRYSTAL", "measure", "tune", "print")),
    Mission(
        "tune_to",
        ("Stell ihn auf 1", "Set it to 1"),
        ("Ada schreibt vom „richtigen Ton“. Baue einen Kristall und schalte so lange weiter, bis seine Frequenz 1 ist.", "Ada writes about “the right note”. Build a crystal and "
                                                                                       "keep switching until its frequency is 1."),
        [("Sag es andersherum: Solange die Frequenz nicht 1 ist, schalte weiter.", "Say it the other way round: as long as the frequency is not 1, keep switching."),
         ("Hinter while stehen drei Dinge: messen, das Zeichen für „ungleich“, die 1.", "After while go three things: measure, the sign for “not equal”, the 1.")],
        "build(Thing.CRYSTAL)\nwhile measure() != 1:\n    tune()",
        [P("unequal", ("!=: sind sie verschieden?", "!=: are they different?"),
           ("Das Gegenteil von ==. Die Antwort ist Ja, wenn links und rechts etwas anderes steht.", "The opposite of ==. The answer is yes if the left and right side are different."),
           ("while ‹eine Sache› != ‹andere Sache›:\n    ‹etwas daran ändern›", "while ‹one thing› != ‹other thing›:\n    ‹change something about it›"),
           ("Du schreibst ein Ausrufezeichen und direkt dahinter ein Gleichheitszeichen. Das Besondere: Du musst vorher nicht wissen, wie oft umgeschaltet werden muss. Ist es "
            "schon die 1, passiert gar nichts.",
            "Write an exclamation mark directly followed by an equals sign. The nice thing: you don't have to know beforehand how often to switch. If it is already 1, "
            "nothing happens at all."),
           ("Solange nicht die Leitstelle zu hören ist, dreh weiter.", "As long as you can’t hear control, keep turning."))],
        [("while measure() != 1:", "Noch nicht die 1?", "Not 1 yet?"), ("tune()", "Dann eins weiter, und noch einmal nachmessen.", "Then one further, and measure again.")],
        CRYSTALS, names=("CRYSTAL", "measure", "tune"), looped=("tune",), forms=("unequal",)),
    Mission(
        "plant",
        ("Ein Befehl zum Pflanzen", "A command for planting"),
        ("Für viele Kristalle braucht die Drohne einen kurzen Befehl. Erfinde einen, der aus einem Feld einen Kristall auf Frequenz 1 macht: einsammeln, was dort liegt, bauen, einstellen. Benutz ihn einmal.",
         "For many crystals the drone needs a short command. Invent one that turns a tile into a crystal on frequency 1: collect what is there, build, set the frequency. Use it once."),
        [("Zwei Teile kennst du schon: das Bauen und die Schleife aus der letzten Mission, die den Kristall auf 1 stellt.", "You already know two parts: building, and the loop from the last mission that sets the crystal to 1."),
         ("Alles kommt eingerückt unter def. Darunter, ohne Einrückung, der Name mit Klammern.", "Everything goes below def, indented. Below that, without indentation, the name with brackets."),
         ("Frag mit if, ob das Bauen geklappt hat: if build(Thing.CRYSTAL): Steht kein Kristall da, gibt es nichts einzustellen.", "Use if to ask whether building has worked: if build(Thing.CRYSTAL): If there is no crystal, there is nothing to set.")],
        f"{PLANT}\nplant()",
        [P("", ("Aus einer Aufgabe wird ein Befehl", "Turning a task into a command"),
           ("Was du gleich auf vielen Feldern brauchst, baust du erst für ein einziges. Klappt es dort, klappt es überall.", "If you need something on many tiles, first build it for a single one. If it works there, it works everywhere."),
           ("def ‹name›():\n    ‹Platz machen›\n    if ‹Bauen klappt›:\n        ‹einstellen›\n\n‹name›()", "def ‹name›():\n    ‹make room›\n    if ‹building works›:\n        ‹set it›\n\n‹name›()"),
           ("Hinter if darf ein Befehl stehen, der mit Ja oder Nein antwortet. build() tut beides: Es baut und sagt dir, ob es geklappt hat.",
            "After if you can put a command that answers yes or no. build() does both: it builds and tells you whether it worked."),
           ("Erst ein Blech Brötchen zur Probe. Dann für die ganze Mannschaft.", "First one tray of rolls as a test. Then for the whole crew."))],
        [("def plant():", "Alles, was ein Feld braucht, unter einem Namen.", "Everything a tile needs, under one name."), ("if build(Thing.CRYSTAL):", "Nur wenn gebaut wurde, gibt es etwas zum Einstellen.", "Only if it was built is there something to set."),
         ("while measure() != 1:", "Weiterschalten, bis es die 1 ist.", "Keep switching until it is the 1."), ("plant()", "Einmal ausprobieren.", "Try it once.")],
        CRYSTALS, names=("CRYSTAL", "measure", "tune"), forms=("own",)),
    Mission(
        "crystal_column",
        ("Züchte eine ganze Spalte", "Grow a whole column"),
        ("Im Chor klingen sie am besten. Bepflanze eine ganze Spalte mit Kristallen auf Frequenz 1 und ernte sie dann alle auf einmal. Fang ganz "
         "unten an.",
         "They sound best as a choir. Plant a whole column with crystals on frequency 1 and then harvest all of them at once. Start at the very "
         "bottom."),
        [("Den Befehl zum Pflanzen hast du schon. Kopier ihn nach oben.",
          "You already have the command for planting. Copy it to the top."),
         ("Darunter: einmal pflanzen. Dann nach oben bis zum Rand und auf jedem Feld pflanzen. Am Ende 5 Sekunden warten und ein einziges Mal einsammeln.",
          "Below that: plant once. Then go up to the edge and plant on every tile. At the end wait for 5 seconds and collect a single time.")],
        f"{PLANT}\nplant()\nwhile move(North):\n    plant()\nwait(5)\ncollect()",
        [P("", ("Gruppen ernten sich gemeinsam", "Groups are harvested together"),
           ("Kristalle mit derselben Frequenz, die nebeneinander stehen, bilden eine Gruppe. Erntest du einen davon, erntest du alle. Und es lohnt sich: Eine Gruppe "
            "aus 5 bringt nicht 5, sondern 5 mal 5, also 25.",
            "Crystals on the same frequency that stand next to each other form a group. If you harvest one, you harvest all. And it pays off: a group of 5 does not get you "
            "5, but 5 times 5, which is 25."),
           ("def ‹ein Feld bepflanzen›():\n    ‹Platz machen›\n    if ‹Bauen klappt›:\n        ‹auf 1 stellen›\n\n‹erstes Feld›\nwhile ‹geht es weiter?›:\n    ‹nächstes Feld›\n‹warten und ernten›",
            "def ‹plant one tile›():\n    ‹make room›\n    if ‹building works›:\n        ‹set it to 1›\n\n‹first tile›\nwhile ‹can I go on?›:\n    ‹next tile›\n‹wait and harvest›"),
           ("Gewartet wird nur einmal ganz am Ende, nicht bei jedem Kristall. Der letzte braucht noch seine 5 Sekunden, die anderen sind dann längst reif.",
            "Wait only once at the very end, not at every crystal. The last one still needs its 5 seconds, the others are long ripe by then."),
           ("Alle Brötchen aufs Blech, dann einmal backen. Nicht jedes einzeln.", "All the rolls on the tray, then bake once. Not one at a time."))],
        [("def plant():", "Macht aus einem Feld einen Kristall mit Frequenz 1.", "Turns a tile into a crystal on frequency 1."),
         ("if build(Thing.CRYSTAL):", "Nur wenn gebaut wurde, gibt es etwas zum Einstellen.", "Only if it was built is there something to set."),
         ("plant()", "Das unterste Feld.", "The bottom tile."), ("while move(North):", "Alle Felder darüber.", "All tiles above."),
         ("wait(5)", "Der letzte muss noch wachsen.", "The last one still has to grow."), ("collect()", "Einmal ernten reicht für die ganze Gruppe.", "Harvesting once is enough for the whole group.")],
        CRYSTALS, names=("CRYSTAL", "tune", "collect"), forms=("own", "edge")),
    Mission(
        "way_back",
        ("Fahr zurück, ohne etwas zu tun", "Go back without doing anything"),
        ("Stille Rückfahrt, damit die Kristalle in Ruhe wachsen: Fahr ganz nach unten, ohne unterwegs irgendetwas einzusammeln.", "A silent trip back, so that the crystals can grow in peace: travel all "
                                                                           "the way down without collecting anything on the way."),
        [("Die while-Zeile kennst du schon. Nur: Was schreibst du darunter, wenn nichts passieren soll?", "You already know the while line. But what do you write below it if nothing should happen?"),
         ("Dafür gibt es ein einziges Wort aus vier Buchstaben, ohne Klammern: pass", "There is a single four-letter word for that, without brackets: pass")],
        "while move(South):\n    pass",
        [P("pass", ("pass: tu nichts", "pass: do nothing"),
           ("Unter einer Zeile mit Doppelpunkt muss immer etwas stehen. Soll dort nichts passieren, schreibst du pass.",
            "There always has to be something below a line that ends with a colon. If nothing should happen there, write pass."),
           ("while ‹etwas, das schon alles tut›:\n    pass", "while ‹something that already does everything›:\n    pass"),
           ("pass steht ohne Klammern. Hier passt es genau, denn das Fahren passiert ja schon in der while-Zeile. Wozu das gut ist: Halb fertige Kristallgruppen sollen auf dem "
            "Rückweg nicht geerntet werden.",
            "pass is written without brackets. It fits here because the travelling already happens in the while line. What it is good for: half-finished groups of crystals should "
            "not be harvested on the way back."),
           ("Kletter die Leiter runter. Auf den Sprossen musst du nichts tun.", "Climb down the ladder. You don’t have to do anything on the rungs."))],
        [("while move(South):", "Fährt, solange es geht.", "Travels for as long as it can."), ("pass", "Unterwegs passiert absichtlich nichts.", "Nothing happens on the way, on purpose.")],
        MOVING, names=("move",), forms=("edge", "pass")),
    Mission(
        "crystals",
        ("Züchte eine Kristallgruppe", "Grow a crystal group"),
        ("Bepflanze das ganze Gebiet mit Kristallen auf derselben Frequenz und ernte alles auf einmal. Das gibt ein Leuchten! Der Balken zeigt, "
         "wie viel deine größte Ernte gebracht hat.",
         "Plant the whole area with crystals on the same frequency and harvest everything at once. What a glow that will be! The bar shows how "
         "much your biggest harvest got you."),
        [("Nimm dein Programm, das alle Spalten abfährt. Statt zu sammeln, wird jetzt gepflanzt. Auf allen Wegen, auf denen nichts passieren soll, steht pass.",
          "Take your program that covers all columns. Instead of collecting, it now plants. Wherever nothing should happen on the way, write pass."),
         ("Eine Spalte geht so: ohne etwas zu tun ganz nach unten fahren, pflanzen, dann bis oben auf jedem Feld pflanzen.",
          "One column works like this: travel all the way down doing nothing, plant, then go up and plant on every tile."),
         ("Geerntet wird nur, wenn es nicht weiter nach rechts geht: 5 Sekunden warten, einmal einsammeln, dann mit pass zurück nach links. Du brauchst 100 Erz und 50 Knollen Vorrat.",
          "Only harvest when you can't go any further right: wait for 5 seconds, collect once, then go back left with pass. You need a stock of 100 ore and 50 nodules.")],
        f"{PLANT}\ndef column():\n    while move(South):\n        pass\n    plant()\n    while move(North):\n        plant()\n\n"
        "while True:\n    column()\n    if not move(East):\n        wait(5)\n        collect()\n        while move(West):\n            pass",
        [P("", ("Erst rechnen, dann bauen", "Do the maths before you build"),
           ("Bevor du ein Programm schreibst, rechne kurz aus, ob es sich lohnt. 25 einzelne Kristalle bringen 25. Fünf Spalten zu je 5 bringen fünfmal 25, also 125. Eine "
            "einzige Gruppe aus 25 bringt 25 mal 25, das sind 625!",
            "Before you write a program, quickly work out whether it is worth it. 25 single crystals get you 25. Five columns of 5 get you five times 25, which is 125. One "
            "single group of 25 gets you 25 times 25, which is 625!"),
           None,
           ("Die Mühe ist in allen drei Fällen fast gleich. Nur die Idee ist besser. Damit die Gruppe heil bleibt, darf die Drohne unterwegs nichts ernten.",
            "The effort is almost the same in all three cases. Only the idea is better. To keep the group intact, the drone must not harvest anything on the way."),
           ("Fünf volle Kisten in einer Fahrt statt fünf Fahrten mit je einer.", "Five full crates in one trip instead of five trips with one each."))],
        [("def plant():", "Ein Feld bepflanzen, wie in der Mission davor.", "Plant one tile, as in the mission before."), ("def column():", "Eine Spalte, von unten nach oben.", "One column, from bottom to top."),
         ("while True:", "Spalte für Spalte.", "Column after column."), ("if not move(East):", "Rechts angekommen: Alles ist bepflanzt.", "Reached the right side: everything is planted."),
         ("collect()", "Erntet die ganze Gruppe auf einmal.", "Harvests the whole group at once."), ("while move(West):", "Zurück an den Anfang, für die nächste Ernte.", "Back to the start for the next harvest.")],
        CRYSTALS, record={"crystal": 400}),
    # --------------------------------------------------------------------- Das ganze Gebiet
    Mission(
        "counting",
        ("Zähl die Runden", "Count the rounds"),
        ("Jeder Tauchgang bekommt im Logbuch eine Nummer. Lass eine Schleife fünfmal laufen und in jeder Runde anzeigen, die wievielte es ist.", "Every dive gets a number in the logbook. Let a "
                                                                                                 "loop run five times and show the number of the "
                                                                                                 "round each time."),
        [("Es sind zwei Zeilen. Die Zahl der Runde steckt schon in der for-Zeile, hinter dem Namen i.", "It is two lines. The number of the round is already in the for line, behind the name i."),
         ("In den Klammern von print() steht nur dieser Name, ohne Anführungszeichen.", "Only that name goes inside the brackets of print(), without quotation marks.")],
        "for i in range(5):\n    print(i)",
        [P("counter", ("Wozu ist das i da?", "What is the i for?"),
           ("Endlich die Auflösung: i ist eine Variable. In jeder Runde legt die Schleife die Nummer dieser Runde hinein. Du darfst sie benutzen wie jede andere.",
            "Here is the answer at last: i is a variable. In every round the loop puts the number of that round into it. You can use it like any other."),
           ("for ‹Name› in range(‹wie oft›):\n    print(‹Name›)", "for ‹name› in range(‹how often›):\n    print(‹name›)"),
           ("Vorsicht, Python zählt ab 0! Bei fünf Runden bekommst du 0, 1, 2, 3 und 4. Das ist praktisch, denn auch die Felder im Spiel zählen ab 0. Statt i darfst du jeden "
            "anderen Namen nehmen.",
            "Careful, Python starts counting at 0! Five rounds give you 0, 1, 2, 3 and 4. That is useful, because the tiles in the game also start at 0. You can use any other "
            "name instead of i."),
           ("Nenn mir die Nummer jedes Tauchgangs, bevor es losgeht.", "Tell me the number of each dive before it starts."))],
        [("for i in range(5):", "i ist erst 0, dann 1, dann 2, dann 3, dann 4.", "i is first 0, then 1, then 2, then 3, then 4."), ("print(i)", "Zeigt, was gerade in i steckt.", "Shows what is in i right now.")],
        LOOPING, names=("range", "print"), forms=("counter",)),
    Mission(
        "count_from",
        ("Fang bei 1 an", "Start at 1"),
        ("Tag 0 gibt es in keinem Logbuch. Lass dein Programm von 1 bis 5 zählen statt von 0 bis 4.", "No logbook has a day 0. Let your program count from 1 to 5 instead of from 0 "
                                                                     "to 4."),
        [("Es ist dasselbe Programm wie eben. Nur in den Klammern von range stehen jetzt zwei Zahlen.", "It is the same program as before. Only now there are two numbers inside the brackets of range."),
         ("Die zweite Zahl selbst kommt nicht mehr dran. Damit die 5 noch dabei ist, muss dort also 6 stehen.", "The second number itself is not included. So for the 5 to be there, it has to say 6.")],
        "for i in range(1, 6):\n    print(i)",
        [P("from_one", ("range() mit Anfang und Ende", "range() with a start and an end"),
           ("Gibst du zwei Zahlen an, fängt die Schleife bei der ersten an und hört vor der zweiten auf.", "If you give two numbers, the loop starts at the first one and stops before the second."),
           ("for ‹Name› in range(‹Anfang›, ‹Ende›):\n    ‹etwas mit der Zahl›", "for ‹name› in range(‹start›, ‹end›):\n    ‹something with the number›"),
           ("Das „davor“ ist gewöhnungsbedürftig, aber merk dir nur: Das Ende ist die erste Zahl, die nicht mehr drankommt. So kannst du später zum Beispiel die erste Spalte auslassen.",
            "The “before” takes getting used to, but just remember: the end is the first number that is not included. Later you can use this to skip the first column, for example."),
           ("Lies im Logbuch die Seiten 3 bis 9, bei 10 hörst du auf.", "Read pages 3 to 9 of the logbook, and stop at 10."))],
        [("for i in range(1, 6):", "Anfang 1, und vor der 6 ist Schluss.", "Start at 1, and stop before 6.")],
        LOOPING, names=("range", "print"), forms=("counter", "from_one")),
    Mission(
        "position",
        ("Wo bin ich?", "Where am I?"),
        ("Ohne Position kein Kurs. Lass deine Drohne anzeigen, in welcher Spalte und in welcher Zeile sie gerade steht.", "No course without a position. Let your drone "
                                                                                                 "show which column and which row it is in."),
        [("Zwei Zeilen, zwei Fragen, zweimal anzeigen.", "Two lines, two questions, shown twice."), ("Die Klammern der beiden Fragen bleiben leer.", "The brackets of both questions stay empty.")],
        "print(get_x())\nprint(get_y())",
        [P("get_x get_y", ("get_x() und get_y(): der Standort", "get_x() and get_y(): the position"),
           ("Jedes Feld hat zwei Nummern. get_x() sagt dir die Spalte, von links gezählt. get_y() sagt dir die Zeile, von unten gezählt.",
            "Every tile has two numbers. get_x() tells you the column, counted from the left. get_y() tells you the row, counted from the bottom."),
           ("get_x()\nget_y()", "get_x()\nget_y()"),
           ("Gezählt wird ab 0: Ganz links unten ist Spalte 0, Zeile 0. Merkhilfe: x geht quer, y geht hoch.", "Counting starts at 0: the bottom left corner is column 0, row 0. To remember: x goes across, y goes up."),
           ("Wie auf der Seekarte: Feld C4 ist Spalte C, Zeile 4.", "Like on a sea chart: square C4 is column C, row 4."))],
        [("print(get_x())", "Die Spalte.", "The column."), ("print(get_y())", "Die Zeile.", "The row.")],
        MOVING, names=("get_x", "get_y", "print")),
    Mission(
        "go_east",
        ("Fahr in Spalte 2", "Travel to column 2"),
        ("Neuer Kurs: Fahr nach rechts, bis die Drohne in Spalte 2 steht, egal wie weit links sie losfährt.", "New course: travel right until the drone is in "
                                                                                                  "column 2, no matter how far left it starts."),
        [("Solange die Spalte kleiner als 2 ist: ein Feld nach rechts.", "As long as the column is less than 2: one tile to the right."),
         ("Das ist wieder while mit einem Vergleich. Links steht die Frage nach der Spalte.", "This is while with a comparison again. The question for the column goes on the left.")],
        "while get_x() < 2:\n    move(East)",
        [P("", ("Auf ein Ziel zufahren", "Heading for a target"),
           ("Du musst nicht ausrechnen, wie viele Schritte es sind. Frag einfach nach jedem Schritt, ob du schon da bist.", "You don't have to work out how many steps it is. Simply ask after every step whether you are there yet."),
           ("while ‹wo bin ich?› < ‹wo will ich hin?›:\n    ‹ein Schritt in die richtige Richtung›", "while ‹where am I?› < ‹where do I want to go?›:\n    ‹one step in the right direction›"),
           ("Steht die Drohne schon in Spalte 2 oder weiter rechts, passiert nichts. Nach links fährt sie so also nicht, das kommt später dazu.",
            "If the drone is already in column 2 or further right, nothing happens. So this does not take it to the left, that comes later."),
           ("Solange du noch nicht an der Boje bist, schwimm einen Zug.", "As long as you are not at the buoy yet, swim one stroke."))],
        [("while get_x() < 2:", "Noch zu weit links?", "Still too far left?"), ("move(East)", "Dann ein Feld nach rechts und neu fragen.", "Then one tile to the right, and ask again.")],
        NESTED, names=("get_x",), looped=("move",), forms=("until", "compare")),
    Mission(
        "with_value",
        ("Ein Befehl mit einer Angabe", "A command that takes a value"),
        ("Mal eilt es, mal nicht. Erfinde einen Befehl zum Ernten, dem man in den Klammern sagt, wie viele Sekunden er vorher warten soll. Benutz "
         "ihn zweimal mit verschiedenen Zahlen.",
         "Sometimes you are in a hurry, sometimes not. Invent a command for harvesting that takes the number of seconds to wait in its brackets. "
         "Use it twice with different numbers."),
        [("In der def-Zeile steht in den Klammern diesmal ein Name, zum Beispiel seconds. Denselben Namen benutzt du darunter beim Warten.",
          "This time there is a name inside the brackets of the def line, for example seconds. Use the same name below for waiting."),
         ("Beim Benutzen schreibst du statt des Namens eine Zahl in die Klammern.", "When using the command, write a number in the brackets instead of the name.")],
        "def harvest(seconds):\n    wait(seconds)\n    collect()\n\nharvest(4)\nharvest(2)",
        [P("parameter", ("Einem Befehl etwas mitgeben", "Giving a command some information"),
           ("wait() bekommt eine Zahl, move() eine Richtung. Auch deine eigenen Befehle können eine Angabe bekommen. Dann kann ein Befehl vieles.",
            "wait() takes a number, move() takes a direction. Your own commands can take a value, too. Then one command can do many things."),
           ("def ‹befehl›(‹angabe›):\n    ‹etwas mit der Angabe tun›\n\n‹befehl›(‹Wert›)", "def ‹command›(‹input›):\n    ‹do something with the input›\n\n‹command›(‹value›)"),
           ("Der Name in der def-Zeile ist eine Variable, die nur in diesem Befehl gilt. Gefüllt wird sie erst beim Benutzen, mit dem Wert, den du dann hineinschreibst.",
            "The name in the def line is a variable that only exists inside this command. It only gets filled when you use the command, with the value you write there."),
           ("„Tauchen!“ Aber wie tief? „Tauchen, 30 Meter!“", "“Dive!” But how deep? “Dive, 30 metres!”"))],
        [("def harvest(seconds):", "seconds ist ein Platzhalter. Welche Zahl darin steckt, ist noch offen.", "seconds is a placeholder. Which number it holds is still open."),
         ("wait(seconds)", "Wartet so lange, wie beim Benutzen angegeben wurde.", "Waits for as long as was given when using it."),
         ("harvest(4)", "Hier ist seconds gleich 4.", "Here seconds is 4."), ("harvest(2)", "Und hier ist es 2.", "And here it is 2.")],
        DEFINING, names=("wait", "collect"), forms=("own", "parameter")),
    Mission(
        "go",
        ("Fahr zu jedem Feld", "Travel to any tile"),
        ("Ab heute reicht ein Ziel auf der Karte. Erfinde einen Befehl, der zu einem beliebigen Feld fährt. Er bekommt zwei Angaben: die Spalte "
         "und die Zeile. Probier ihn aus.",
         "From today a spot on the map is enough. Invent a command that travels to any tile. It takes two values: the column and the row. Try it "
         "out."),
        [("Die Schleife für „zu weit links“ hast du schon geschrieben. Jetzt steht statt der 2 der Name der Angabe dort, zum Beispiel x.",
          "You have already written the loop for “too far left”. Now instead of the 2, the name of the input goes there, for example x."),
         ("Es gibt vier Fälle: zu weit links, zu weit rechts, zu weit unten, zu weit oben. Das sind vier while-Schleifen untereinander, alle fast gleich.",
          "There are four cases: too far left, too far right, too low, too high. Those are four while loops below each other, all almost the same."),
         ("„Zu weit rechts“ heißt get_x() > x, dann geht es nach West. Für oben und unten nimmst du get_y() und y.", "“Too far right” is get_x() > x, then you go West. For up and down use get_y() and y.")],
        f"{GO[1]}\ngo(2, 1)",
        [P("go", ("Zwei Angaben auf einmal", "Two values at once"),
           ("Ein Befehl kann auch mehrere Angaben bekommen. Dazwischen steht ein Komma.", "A command can also take several values. Put a comma between them."),
           ("def ‹befehl›(‹erste›, ‹zweite›):\n    ‹etwas mit beiden tun›\n\n‹befehl›(‹Wert›, ‹anderer Wert›)", "def ‹command›(‹first›, ‹second›):\n    ‹do something with both›\n\n‹command›(‹value›, ‹other value›)"),
           ("Die Reihenfolge zählt: Der erste Wert landet im ersten Namen, der zweite im zweiten. Heb dir diesen Befehl gut auf, du wirst ihn ab jetzt in fast jedem Programm brauchen.",
            "The order matters: the first value ends up in the first name, the second in the second. Keep this command safe, from now on you will need it in almost every program."),
           ("Ein Kurs: Richtung und Entfernung sagen, den Rest macht das Ruder.", "A course: give the direction and the distance, the helm does the "
                                                                                 "rest."))],
        [*GO[3], ("go(2, 1)", "Probefahrt: Spalte 2, Zeile 1.", "Test drive: column 2, row 1.")],
        NESTED, names=("get_x", "get_y"), forms=("go",)),
    Mission(
        "every_row",
        ("Besuche jede Zeile", "Visit every row"),
        ("Kontrollfahrt: Fahr mit deinem neuen Befehl alle Felder der ersten Spalte ab und sammle überall. Die Anzahl der Zeilen soll dein "
         "Programm selbst herausfinden.",
         "Inspection round: use your new command to visit all tiles of the first column and collect everywhere. Your program should find out the "
         "number of rows by itself."),
        [("Unter deinen Befehl kommt eine for-Schleife. In ihre Klammern kommt statt einer Zahl die Frage nach der Größe.", "Below your command goes a for loop. Instead of a number, the question for the size goes inside its brackets."),
         ("Nenn die Variable der Schleife y. Dann fährst du in jeder Runde zu Spalte 0, Zeile y.", "Call the variable of the loop y. Then in every round travel to column 0, row y.")],
        f"{GO[1]}\nfor y in range(get_size()):\n    go(0, y)\n    collect()",
        [P("get_size", ("get_size(): wie groß ist das Gebiet?", "get_size(): how big is the area?"),
           ("Sagt dir, wie viele Felder das Gebiet breit und hoch ist. Wird es größer, stimmt dein Programm von allein weiter.",
            "Tells you how many tiles wide and high the area is. If it grows, your program still works without changes."),
           ("for ‹zeile› in range(get_size()):\n    ‹etwas mit dieser Zeile›", "for ‹row› in range(get_size()):\n    ‹something with this row›"),
           ("Jetzt zahlt es sich aus, dass Python ab 0 zählt: Bei Größe 5 bekommst du 0 bis 4, und genau so heißen auch die Zeilen.",
            "Now it pays off that Python starts at 0: with size 5 you get 0 to 4, and that is exactly what the rows are called."),
           ("Klopf an jede Kabinentür in diesem Gang, egal wie viele es sind.", "Knock on every cabin door in this passage, no matter how many "
                                                                                 "there are."))],
        [known(GO), ("for y in range(get_size()):", "y ist erst 0, dann 1, und so weiter bis zur obersten Zeile.", "y is first 0, then 1, and so on up to the top row."),
         ("go(0, y)", "Spalte 0, und jedes Mal eine Zeile höher.", "Column 0, and one row higher each time.")],
        NESTED, names=("get_size", "collect"), looped=("get_size", "collect"), forms=("go", "counter")),
    Mission(
        "all_tiles",
        ("Besuche jedes Feld", "Visit every tile"),
        ("Kein weißer Fleck mehr auf der Karte: Fahr jetzt nicht nur eine Spalte ab, sondern alle. Sammle auf jedem Feld.", "No blank spots left on the map: now visit not just one "
                                                                                      "column but all of them. Collect on every tile."),
        [("Pack die Schleife aus der letzten Mission in eine zweite Schleife, die die Spalten durchgeht.", "Put the loop from the last mission inside a second loop that goes through the columns."),
         ("Nenn die äußere Variable x. Innen fährst du dann nicht mehr zu Spalte 0, sondern zu Spalte x.", "Call the outer variable x. Inside, you no longer travel to column 0 but to column x.")],
        f"{GO[1]}\nfor x in range(get_size()):\n    for y in range(get_size()):\n        go(x, y)\n        collect()",
        [P("nested", ("Eine Schleife in der Schleife", "A loop inside a loop"),
           ("Für jede Runde der äußeren Schleife läuft die innere einmal komplett durch. Erst Spalte 0 mit allen Zeilen, dann Spalte 1 mit allen Zeilen, und so weiter.",
            "For every round of the outer loop, the inner one runs through completely. First column 0 with all rows, then column 1 with all rows, and so on."),
           ("for ‹spalte› in range(‹wie viele›):\n    for ‹zeile› in range(‹wie viele›):\n        ‹für jedes einzelne Feld›",
            "for ‹column› in range(‹how many›):\n    for ‹row› in range(‹how many›):\n        ‹for every single tile›"),
           ("Beide Schleifen brauchen verschiedene Namen, sonst kommen sie sich in die Quere.", "The two loops need different names, otherwise they get in each other's way."),
           ("Für jedes Deck: Klopf an jede Kabinentür.", "For every deck: knock on every cabin door."))],
        [known(GO), ("for x in range(get_size()):", "Die äußere Schleife: Spalte für Spalte.", "The outer loop: column by column."),
         ("for y in range(get_size()):", "Die innere: in jeder Spalte alle Zeilen.", "The inner one: all rows of each column."), ("go(x, y)", "So kommt jedes Feld genau einmal dran.", "That way every tile gets exactly one turn.")],
        NESTED, names=("get_size",), looped=("collect",), forms=("go", "nested")),
    Mission(
        "every_second",
        ("Nur jede zweite Zahl", "Only every second number"),
        ("Strom sparen, nur jede zweite Lampe bleibt an. Zähl von 0 bis 9, aber zeig nur jede zweite Zahl an: 0, 2, 4, 6 und 8.", "To save power, only every second lamp stays on. Count from 0 "
                                                                                   "to 9, but only show every second number: 0, 2, 4, 6 and 8."),
        [("Die Schleife kennst du. Neu ist ein if darin, das nur die geraden Zahlen durchlässt.", "You know the loop. The new part is an if inside it that only lets even numbers through."),
         ("Gerade ist eine Zahl, wenn beim Teilen durch 2 nichts übrig bleibt, der Rest also gleich 0 ist.", "A number is even if nothing is left over when dividing by 2, so the remainder equals 0.")],
        "for i in range(10):\n    if i % 2 == 0:\n        print(i)",
        [P("second", ("%: der Rest beim Teilen", "%: the remainder"),
           ("% teilt und sagt dir, was übrig bleibt. 7 % 2 ist 1, denn 2 passt dreimal in die 7, und 1 bleibt übrig. 8 % 2 ist 0.",
            "% divides and tells you what is left over. 7 % 2 is 1, because 2 goes into 7 three times and 1 is left. 8 % 2 is 0."),
           ("if ‹Zahl› % 2 == 0:\n    ‹nur bei geraden Zahlen›", "if ‹number› % 2 == 0:\n    ‹only for even numbers›"),
           ("Der Rest wechselt beim Zählen immer hin und her: 0, 1, 0, 1. So kommst du an „jedes Zweite“. Das brauchst du gleich für Bohrer, denn direkte Nachbarn heizen sich "
            "gegenseitig auf.",
            "While counting, the remainder goes back and forth: 0, 1, 0, 1. That gives you “every second one”. You will soon need this for drills, because direct neighbours heat "
            "each other up."),
           ("Beim Einteilen der Wachen: ich, du, ich, du.", "Sharing out the watches: me, you, me, you."))],
        [("for i in range(10):", "Alle Zahlen von 0 bis 9.", "All numbers from 0 to 9."), ("if i % 2 == 0:", "Kein Rest? Dann ist sie gerade.", "No remainder? Then it is even."),
         ("print(i)", "Ungerade Zahlen kommen hier nie an.", "Odd numbers never get here.")],
        NESTED, names=("range", "print"), forms=("counter", "if", "second")),
    Mission(
        "clear",
        ("Mach ein Feld frei", "Clear a tile"),
        ("Klar Schiff! Erfinde einen Befehl, der das Feld unter der Drohne immer frei macht: Erst einsammeln. Klappt das nicht, wird abgebaut, was "
         "dort steht.",
         "All hands, clean up! Invent a command that always clears the tile below the drone: first collect. If that doesn’t work, take down "
         "whatever is there."),
        [("Auch das Einsammeln antwortet mit Ja oder Nein. Du brauchst also ein if mit not.", "Collecting also answers with yes or no. So you need an if with not."),
         ("Die Anleitung hat drei Zeilen: def, if not und darunter das Abbauen. Vergiss nicht, den Befehl danach zu benutzen.", "The instructions have three lines: def, if not, and the removing below. Don't forget to use the command afterwards.")],
        f"{CLEAR[1]}\nclear()",
        [P("remove", ("remove(): abbauen", "remove(): take it down"),
           ("Baut das Gerät unter der Drohne ab. Danach ist das Feld wieder frei. Erz oder Kristalle bekommst du dafür nicht.",
            "Takes down the device below the drone. Then the tile is free again. You don't get any ore or crystals for it."),
           "remove()",
           ("Versuch deshalb immer erst einzusammeln. Wozu das Ganze? Steht auf einem Feld noch etwas Altes, kannst du dort nichts Neues bauen. Mit diesem Befehl bist du das Problem los.",
            "So always try to collect first. What is it for? If something old is still on a tile, you can't build anything new there. This command gets rid of the problem."),
           ("Räum das Deck auf. Was sich nicht mehr reparieren lässt, wirf weg.", "Tidy up the deck. If something can’t be repaired any more, "
                                                                                  "throw it away."))],
        [*CLEAR[3], ("clear()", "Ausprobieren, am besten auf einem Feld mit einem halbfertigen Kristall.", "Try it out, ideally on a tile with a half-grown crystal.")],
        DRILLS, names=("collect", "remove"), forms=("own", "not")),
    Mission(
        "drill_command",
        ("Ein Befehl für jeden Bohrer", "One command for every drill"),
        ("Bald stehen hier viele Bohrer. Erfinde einen Befehl, der sich um einen kümmert: Steht einer da, warte, bis er 60 Grad heiß ist. Mach dann das Feld frei und stell einen neuen auf. Benutz ihn zweimal.",
         "Soon there will be many drills here. Invent a command that takes care of one: if there is one, wait until it is 60 degrees hot. Then clear the tile and set up a new one. Use it twice."),
        [("Dein Befehl zum Freimachen aus einer früheren Mission hilft dir: Er leert den heißen Bohrer oder räumt ab, was im Weg steht.", "Your command for clearing from an earlier mission helps: it empties the hot drill or removes what is in the way."),
         ("Drei Schritte: das if mit dem Warten, dann clear(), dann build(). Die letzten beiden gelten immer und stehen auf einer Höhe mit dem if.",
          "Three steps: the if with the waiting, then clear(), then build(). The last two always apply and line up with the if.")],
        f"{CLEAR[1]}\n{DRILL[1]}\ndrill()\ndrill()",
        [P("", ("Beim ersten Mal anders als beim zweiten", "Different the first time than the second"),
           ("Beim ersten Mal steht noch kein Bohrer da. Dein Befehl stellt dann nur einen auf. Beim zweiten Mal findet er ihn vor, wartet, erntet und stellt den nächsten auf.",
            "The first time there is no drill yet. Your command then just sets one up. The second time it finds it there, waits, harvests and sets up the next one."),
           ("def ‹name›():\n    if ‹schon einer da?›:\n        ‹warten, bis er fertig ist›\n    ‹Feld frei machen›\n    ‹neuen aufstellen›", "def ‹name›():\n    if ‹one there already?›:\n        ‹wait until it is done›\n    ‹clear the tile›\n    ‹set up a new one›"),
           ("So ein Befehl passt in jede Runde, egal ob es die erste oder die hundertste ist. Genau das brauchst du gleich.", "A command like this fits every round, whether it is the first or the hundredth. That is exactly what you will need next."),
           ("Die Kaffeemaschine: Ist noch Kaffee drin, trink ihn aus. Dann setz neuen auf.", "The coffee machine: if there is still coffee in it, drink it. Then make a new pot."))],
        [("def clear():", "Kennst du schon: macht das Feld frei.", "You already know this: clears the tile."), ("def drill():", "Kümmert sich um einen Bohrer.", "Takes care of one drill."),
         ("if look() == Thing.DRILL:", "Steht schon einer da? Dann warten, bis er heiß genug ist.", "Is there one already? Then wait until it is hot enough."), ("drill()", "Aufstellen.", "Set up."), ("drill()", "Warten, ernten, neu aufstellen.", "Wait, harvest, set up again.")],
        DRILLS, names=("look", "DRILL", "measure", "build"), forms=("own",)),
    Mission(
        "drill_field",
        ("Viele Bohrer auf einmal", "Many drills at once"),
        ("Ein Bohrer allein bringt zu wenig. Stell zehn auf und fahr sie auf deiner Runde ab, bis der Balken voll ist.", "A single drill is not enough. Set up ten and do the rounds until the bar is full."),
        [("Du brauchst keine Wartezeit mehr! Bis die Drohne beim zehnten Bohrer war, ist der erste heiß. Leg vorher etwa 200 Knollen zurück.",
          "You don't need to wait any more! By the time the drone has reached the tenth drill, the first one is hot. Save up about 200 nodules first."),
         ("Teil 1 hast du schon: deinen Befehl für einen einzelnen Bohrer. Dazu brauchst du go() zum Hinfahren.",
          "You already have part 1: your command for a single drill. You also need go() for travelling there."),
         ("Teil 2: zwei Schleifen ineinander für 4 mal 5 Felder. Davon nimmst du nur jedes zweite, wie auf einem Schachbrett: wenn x + y gerade ist. Dort hinfahren und Teil 1 benutzen.",
          "Part 2: two nested loops for 4 by 5 tiles. Use only every second one, like on a chessboard: when x + y is even. Travel there and use part 1.")],
        SOLUTIONS["drill_field"],
        [P("", ("Die Rundreise", "Doing the rounds"),
           ("Bisher hat eine Drohne einen Bohrer bewacht. Besser: Sie bewacht viele nacheinander. Während sie beim einen ist, arbeiten alle anderen weiter.",
            "So far one drone has watched one drill. Better: it watches many, one after the other. While it is at one, all the others keep working."),
           None,
           ("Wie viele sind genug? So viele, dass der erste gerade fertig ist, wenn du wiederkommst. Bei zu wenigen wartest du, bei zu vielen brennen sie durch. Zehn passt gut, sobald „Tempo“ mindestens auf Stufe 2 ist. "
            "Diese Idee wird dir noch oft begegnen.",
            "How many are enough? Just so many that the first one is ready when you return. With too few you wait, with too many they burn out. Ten is a good number once “Speed” is at level 2 or higher. You will "
            "meet this idea again and again."),
           ("In der Kombüse stehen vier Töpfe auf dem Herd, und einer rührt reihum.", "There are four pots on the galley stove, and one person stirs them in "
                                                                         "turn.")),
         P("", ("Das Schachbrett", "The chessboard"),
           ("Bohrer direkt nebeneinander heizen sich gegenseitig auf. Deshalb bleibt zwischen ihnen immer ein Feld frei.", "Drills right next to each other heat each other up. So there is always one free tile between them."),
           ("if (‹spalte› + ‹zeile›) % 2 == 0:\n    ‹nur auf den weißen Feldern›", "if (‹column› + ‹row›) % 2 == 0:\n    ‹only on the white squares›"),
           ("Zähl Spalte und Zeile zusammen. Ist das Ergebnis gerade, ist es ein weißes Feld. Die Klammern sorgen dafür, dass erst zusammengezählt und dann geteilt wird.",
            "Add up the column and the row. If the result is even, it is a white square. The brackets make sure that it adds first and divides afterwards."),
           ("Beleg nur jede zweite Koje.", "Only use every second bunk."))],
        NOTES["drill_field"],
        DRILLS, rate={"ore": 150}),
    Mission(
        "choose",
        ("Was fehlt am meisten?", "What is needed most?"),
        ("Lagebericht: Was brauchst du gerade am dringendsten? Hast du unter 100 Knollen, soll dein Programm „Knollen“ anzeigen. Sonst, bei unter "
         "100 Erz, „Erz“. Und sonst „Kristalle“. Für den Fall in der Mitte gibt es etwas Neues.",
         "Status report: what do you need most right now? If you have fewer than 100 nodules, your program should show “nodules”. Otherwise, with "
         "less than 100 ore, “ore”. And otherwise “crystals”. There is something new for the case in the middle."),
        [("Es sind drei Möglichkeiten, also drei Teile: if, elif und else. Unter jedem steht ein print().", "There are three options, so three parts: if, elif and else. Below each of them goes a print()."),
         ("Hinter if und elif steht jeweils ein Vergleich mit der 100. Erz heißt im Code Item.ORE.", "After if and elif goes a comparison with 100 each. Ore is called Item.ORE in code.")],
        'if count(Item.NODULE) < 100:\n    print("Nodules")\nelif count(Item.ORE) < 100:\n    print("Ore")\nelse:\n    print("Crystals")',
        [P("elif", ("elif: sonst, wenn …", "elif: otherwise, if …"),
           ("Mit if und else gibt es zwei Wege. Mit elif kommen beliebig viele dazwischen. Python geht von oben nach unten und nimmt den ersten, der passt.",
            "if and else give you two ways. With elif you can add as many as you like in between. Python goes from top to bottom and takes the first one that fits."),
           ("if ‹erste Frage›:\n    ‹erster Fall›\nelif ‹zweite Frage›:\n    ‹zweiter Fall›\nelse:\n    ‹keiner davon›",
            "if ‹first question›:\n    ‹first case›\nelif ‹second question›:\n    ‹second case›\nelse:\n    ‹none of them›"),
           ("Es läuft immer nur ein einziger Teil. Deshalb ist die Reihenfolge wichtig: Das Dringendste kommt nach oben. elif ist kurz für „else if“.",
            "Only ever one part runs. That is why the order matters: the most urgent case goes first. elif is short for “else if”."),
           ("Wenn es brennt, lösch das Feuer. Sonst, wenn Wasser eindringt, hol die Pumpe. Sonst trink in Ruhe Tee.",
            "If there is a fire, put it out. Otherwise, if water is coming in, get the pump. Otherwise have a quiet cup of tea."))],
        [("if count(Item.NODULE) < 100:", "Zuerst das Wichtigste: Knollen braucht man für alles.", "The most important thing first: you need nodules for everything."),
         ("elif count(Item.ORE) < 100:", "Wird nur gefragt, wenn genug Knollen da sind.", "Only asked if there are enough nodules."), ("else:", "Von beidem ist genug da.", "There is enough of both.")],
        DECIDING, names=("count", "NODULE"), forms=("if", "elif", "else", "compare")),
    Mission(
        "buoy",
        ("Kaufe die Funkboje", "Buy the radio buoy"),
        ("Mit ihr kannst du endlich nach oben rufen. Sie empfängt verschlüsselte Signale, die du mit Python löst. Dafür brauchst du viel Erz und "
         "viele Kristalle.", "With it you can finally "
                                                                                                                         "call the surface. It "
                                                                                                                         "receives coded signals "
                                                                                                                         "that you solve with "
                                                                                                                         "Python. For that you "
                                                                                                                         "need lots of ore and "
                                                                                                                         "crystals."),
        [("Du hast schon alle Bausteine: einen Befehl für Knollen, einen für Erz, einen für Kristalle. Lass sie stehen und lösch nur die letzte Zeile, mit der du ausprobiert hast.",
          "You already have all the parts: one command for nodules, one for ore, one for crystals. Keep them and only delete the last line that you used for trying things out."),
         ("Das Hauptprogramm ist dann kurz: while True:, darin dein „Was fehlt am meisten?“ mit if, elif und else. Statt etwas anzuzeigen, rufst du den passenden Befehl auf.",
          "The main program is then short: while True:, and inside it your “What is needed most?” with if, elif and else. Instead of showing something, call the right command."),
         ("Als letzte Zeile der Runde: versuchen, Upgrade.BEACONS zu kaufen. „Tempo“ bis Stufe 3 und „Bohrer“ bis Stufe 2 machen es deutlich schneller.",
          "As the last line of the round: try to buy Upgrade.BEACONS. “Speed” up to level 3 and “Drill” up to level 2 make it a lot faster.")],
        SOLUTIONS["buoy"],
        [P("", ("Das Programm entscheidet selbst", "The program decides by itself"),
           ("Bisher hast du deine Bausteine einzeln aufgerufen. Jetzt übernimmt das der Code: Er schaut in jeder Runde nach, was fehlt, und ruft den passenden Befehl auf.",
            "So far you have called your parts one by one. Now the code takes over: in every round it checks what is missing and calls the right command."),
           ("def ‹arbeit›():\n    ‹schon ausprobiert›\n\ndef ‹andere_arbeit›():\n    ‹auch schon ausprobiert›\n\nwhile True:\n    if ‹fehlt das Wichtigste?›:\n        ‹arbeit›()\n    else:\n        ‹andere_arbeit›()\n    ‹versuchen zu kaufen›",
            "def ‹job›():\n    ‹already tested›\n\ndef ‹other_job›():\n    ‹also tested›\n\nwhile True:\n    if ‹is the most important thing missing?›:\n        ‹job›()\n    else:\n        ‹other_job›()\n    ‹try to buy›"),
           ("Wichtig: In den Befehlen darf kein while True: stehen. Sie sollen eine Runde arbeiten und dann fertig sein, damit das Hauptprogramm neu entscheiden kann.",
            "Important: there must not be a while True: inside the commands. They should work for one round and then be done, so that the main program can decide again."),
           ("Auf der Brücke macht niemand alles selbst. Man sieht nach, was fehlt, und sagt, wer dran ist.", "Nobody on the bridge does everything "
                                                                                                        "alone. You check what is missing and say "
                                                                                                        "whose turn it is."))],
        NOTES["buoy"],
        PLANNING, upgrade="beacons"),
]
