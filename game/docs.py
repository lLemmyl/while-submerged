"""Deutsche Texte (englisch: docs_en.py): Handbuch, Kurzhilfe und das erste Skript."""
from . import advanced, course, faq, margins, missions, names, walkthroughs

ENUMS = ("Item", "Thing", "Upgrade", "Direction")

# Kurzhilfe im Editor: Name -> (Aufruf, Beschreibung)
API = {
    "move": ("move(richtung)", "Fährt ein Feld nach North, East, South oder West. False am Rand."),
    "collect": ("collect()", "Sammelt ein, was unter der Drohne ist. True, wenn es etwas gab."),
    "can_collect": ("can_collect()", "True, wenn collect() gerade etwas bringen würde."),
    "build": ("build(thing)", "Baut Thing.DRILL, CRYSTAL, BEACON oder MUSSEL."),
    "remove": ("remove()", "Baut ab, was hier steht, ohne Ertrag."),
    "look": ("look()", "Was steht hier? Gibt z. B. Thing.DRILL zurück."),
    "measure": ("measure()", "Bohrer: Temperatur 0 bis 100. Kristall: Frequenz. Muschel: Größe."),
    "tune": ("tune()", "Schaltet den Kristall eine Frequenz weiter."),
    "receive": ("receive()", "Gibt (aufgabe, inhalt) der Funkboje zurück oder None."),
    "send": ("send(antwort)", "Antwortet auf das Signal. True, wenn es stimmt."),
    "sonar": ("sonar()", "Schritte bis zum nächsten Wrack."),
    "salvage": ("salvage()", "Birgt das Relikt direkt unter der Drohne."),
    "launch": ("launch(funktion, *argumente)", "Startet eine weitere Drohne. Gibt ihre Nummer zurück."),
    "wait_for": ("wait_for(nummer)", "Wartet auf eine Drohne und gibt ihr Ergebnis zurück."),
    "wait": ("wait(sekunden)", "Nichts tun, während die Zeit weiterläuft."),
    "get_x": ("get_x()", "Spalte der Drohne, links ist 0."),
    "get_y": ("get_y()", "Zeile der Drohne, unten ist 0."),
    "get_size": ("get_size()", "Kantenlänge des Gebiets."),
    "get_time": ("get_time()", "Spielzeit in Sekunden."),
    "count": ("count(item)", "Wie viel du von einem Item besitzt."),
    "get_cost": ("get_cost(upgrade)", "Kosten als Dictionary {Item: Menge}."),
    "get_level": ("get_level(upgrade)", "Aktuelle Stufe eines Upgrades."),
    "unlock": ("unlock(upgrade)", "Kauft die nächste Stufe. True bei Erfolg."),
    "swap": ("swap(richtung)", "Tauscht die Muschel hier mit der Muschel nebenan."),
    "get_price": ("get_price(item)", "Aktueller Preis für ein Stück in Münzen."),
    "sell": ("sell(item, menge)", "Verkauft und gibt die verdienten Münzen zurück."),
    "get_recipe": ("get_recipe(item)", "Bauplan als Dictionary {Item: Menge}, bei Rohstoffen None."),
    "craft": ("craft(item, menge)", "Baut Teile in der Werkstatt. False, wenn etwas fehlt."),
    "get_event": ("get_event()", "Was im Meer los ist: (art, inhalt) oder None."),
}

FIRST_SCRIPT = '''# Willkommen in der Tiefe!
# Das hier ist echtes Python.
# Zeilen mit # sind nur Notizen für dich.
# Die Zeile ohne # ist ein Befehl: einsammeln.

collect()
'''

# Einfaches Format: "# " Überschrift, "~ " Randnotiz, 4 Leerzeichen = Code, sonst Fließtext
HANDBOOK = [
    ("Erste Schritte", """# Worum geht es?
Dein Boot liegt auf Grund, und nur die Tauchdrohne gehorcht noch. Du steuerst sie allein mit Code. Sammle Rohstoffe, kaufe Upgrades und lass immer mehr von selbst laufen, bis du auftauchen kannst.

# Du weißt nicht weiter?
Klick unten auf „Hilfe“ oder drück F1. Die Hilfe sieht sich deinen Code an und sagt dir, woran es gerade hängt. Dazu wiederholt sie kurz, was neu ist, gibt dir Tipps und zeigt dir ganz am Ende auch eine Lösung. Was ein neuer Befehl macht, steht oben in der Mission hinter „Erklärung“.
Du hast noch nie programmiert? Dann lies die Kapitel unter „Python lernen“, immer wenn dir etwas Neues begegnet. Niemand liest ein Logbuch an einem Abend, also lass dir Zeit.
Etwas klappt nicht? Im Kapitel „Was tun, wenn …?“ stehen Antworten auf die häufigsten Probleme. Verstehst du ein Wort nicht, sieh ins „Wörterbuch“. Und mit dem Suchfeld oben findest du alles.

# Üben, während die Farm läuft
Manche Aufgaben löst du in einer eigenen Übungsdatei. Sie öffnet sich mit „Übung öffnen“ bei der Mission. Was du dort schreibst und startest, hat nichts mit deiner Farm zu tun: Deine Drohne arbeitet mit deinem anderen Programm einfach weiter.
Unter „Alle Missionen“ kannst du alles, was du hinter dir hast, noch einmal machen und Übersprungenes nachholen. Upgrades kaufst du dabei nicht noch einmal. Ab und zu schlägt dir das Spiel eine frühere Aufgabe zum Auffrischen vor, höchstens eine am Tag. Dann erscheint ein gelber Punkt an „Alle Missionen“. Wenn du nicht willst, klick dort auf „Heute nicht“.

Für jede geschaffte Mission gibt es beim ersten Mal Rohstoffe als Belohnung, für „Köpfchen“-Aufgaben doppelt so viele. Bei Kauf-Missionen ist das Upgrade die Belohnung.

# Du kannst schon programmieren?
Schalte im Menü „Ich kann schon programmieren“ ein. Übungen fallen dann weg, und Erklärungen bleiben zugeklappt. Mit „Weiter vorn einsteigen“ beantwortest du ein paar kurze Fragen und beginnst an einer Stelle, die zu dir passt. Danach zeigt dir „Deine Befehle“, womit du bis dahin gearbeitet hättest. War das zu weit, geht es mit „Früher einsteigen“ wieder ein Stück zurück. Alle Befehle stehen kurz und knapp unter „Nachschlagen“.

# Echtes Python
Was du hier schreibst, ist das echte Python, wie es überall benutzt wird, ohne Einschränkungen. Auch Klassen, List Comprehensions und import gehen. Die Befehle des Spiels sind immer da, du musst nichts importieren.

# Zeit
Zeit vergeht im Meer nur, solange ein Programm läuft. Nur Spielfunktionen kosten Zeit. Reines Python (rechnen, Listen, Dictionaries) ist kostenlos, also denk lieber einmal mehr nach, bevor du fährst.

Dein Programm stimmt, aber das Sammeln dauert? Dafür gibt es das teure Upgrade „Zeitraffer“: Mit dem Knopf neben „Stopp“ läuft deine Farm dann doppelt so schnell, mit jeder weiteren Stufe noch schneller. An deinem Programm ändert sich dadurch nichts. So einen Knopf gibt es nur im Spiel: Echte Programme werden schneller, wenn du ihren Code verbesserst. Übungen laufen immer in normalem Tempo.

# Dateien
Deine Skripte liegen als .py-Dateien im Ordner „scripts“. Das Menü oben rechts öffnet ihn. Du kannst sie auch mit einem anderen Programm bearbeiten, zum Beispiel mit VS Code. Das ist kostenlos, und viele Leute programmieren damit. Das Spiel lädt die Dateien neu, sobald du zurückkommst. Mit „import name“ nutzt du Funktionen aus einer anderen Datei. Hast du mehrere, kannst du sie über das Zeichen neben dem + sortieren und wegräumen.

Ein ganzes Spiel mit allen Skripten nimmst du im Menü mit „Spielstand mitnehmen“ auf einen anderen Rechner mit.

# Tasten
| F1 | Hilfe zur Mission
| F5 | Starten / Weiter
| Umschalt+F5 | Stopp
| F10 | Pause / eine Zeile ausführen
| F9 | Haltepunkt setzen oder entfernen
| Strg+# | Zeilen aus-/einkommentieren
| Strg+F | Suchen
| Strg+Leer | Vervollständigen

Alle Tasten und was die Maus kann, stehen im Menü oben rechts unter „Tasten und Maus“.

# Kamera
Ziehen mit der Maus dreht die Ansicht, das Mausrad zoomt, ein Doppelklick setzt sie zurück. Wenn du auf ein Feld zeigst, siehst du Temperatur, Frequenz und Ertrag.

# Von vorne anfangen
Jede Fahrt hat ihr eigenes Logbuch: Klick im Hauptmenü auf „Neues Spiel“. Dein bisheriges Spiel bleibt dabei erhalten: Unter „Spiel laden“ kannst du jederzeit zwischen deinen Spielen wechseln und alte löschen. Jedes Spiel hat seine eigenen Skripte.

Soll ein Spiel selbst wieder bei null beginnen, nimm in den Einstellungen „Spielstand zurücksetzen“.
"""),
    ("Python-Spickzettel", """# Schleifen
    while True:
        collect()

    for i in range(3):
        move(North)

# Bedingungen
    if can_collect():
        collect()
    elif get_x() == 0:
        move(East)
    else:
        wait(1)

# Funktionen
    def go_to(x, y):
        while get_x() < x:
            move(East)
        while get_x() > x:
            move(West)
        while get_y() < y:
            move(North)
        while get_y() > y:
            move(South)

# Listen und Dictionaries
    werte = [3, 1, 2]
    werte.append(5)
    print(sorted(werte), max(werte))

    karte = {}
    karte[0, 1] = "bohrer"   # Koordinaten als Schlüssel
    for (x, y), name in karte.items():
        print(x, y, name)

# Fehler abfangen
    try:
        sonar()
    except GameError as e:
        print("geht nicht:", e)

# Texte
    zeile = "erz:5"
    name, menge = zeile.split(":")
    print(f"{name}: {int(menge) * 2}")
    print(zeile[0:3], " und ".join(["Erz", "Daten"]))

# Fragen und Dateien
    name = input("Wie heißt du? ")
    with open("log.txt", "w") as datei:
        datei.write(name)
    with open("log.txt") as datei:
        print(datei.read())

# Baupläne
    class Tank:
        def __init__(self, platz):
            self.platz = platz
            self.stand = 0

        def fill(self, menge):
            self.stand += menge

    tank = Tank(50)
    tank.fill(20)
    print(tank.stand)
"""),
    ("Bewegen und sammeln", """# collect()
Sammelt ein, was auf dem Feld unter der Drohne ist. Gibt True zurück, wenn es etwas gab. Knollen wachsen auf jedem freien Feld in 4 Sekunden nach.

# can_collect()
True, wenn collect() gerade etwas bringen würde. Viel schneller als ein vergebliches collect().

# move(richtung)
Fährt ein Feld nach North, East, South oder West. Am Rand ist Fels: Dann passiert nichts und du bekommst False.
    while move(North):
        pass            # fährt bis zum oberen Rand

# Orientierung
| get_x(), get_y() | Position, unten links ist 0, 0
| get_size() | Kantenlänge des Gebiets
| get_time() | Spielzeit in Sekunden
| wait(sekunden) | nichts tun
| count(Item.NODULE) | wie viel du besitzt

# Alle Rohstoffe und Teile
| Item.NODULE | Knollen
| Item.ORE | Erz
| Item.CRYSTAL | Kristalle
| Item.DATA | Daten
| Item.RELIC | Relikte
| Item.PEARL | Perlen
| Item.COIN | Münzen
| Item.ALLOY | Legierung
| Item.GLASS | Panzerglas
| Item.CIRCUIT | Schaltkreise
| Item.ENGINE | Motoren
| Item.MODULE | Module

# Dauer der Aktionen (ohne Tempo-Upgrade)
| move, collect | 0,5 s
| build, remove | 0,4 s
| tune, receive | 0,2 s
| measure | 0,1 s
| can_collect | 0,05 s
| get_x, count, ... | 0,02 s
"""),
    ("Bohrer", """# build(Thing.DRILL)
Kostet 4 Knollen. Der Bohrer gräbt sich immer tiefer, und je länger er gräbt, desto mehr bringt jede weitere Sekunde. Doppelt so lange warten bringt viermal so viel Erz.

Aber: Er wird heiß. Bei 100 Grad brennt er durch und bringt nichts mehr. Jeder Bohrer erwärmt sich unterschiedlich schnell, im Schnitt dauert es 20 Sekunden.

# measure()
Gibt auf einem Bohrer die Temperatur von 0 bis 100 zurück.
    if measure() > 80:
        collect()
        build(Thing.DRILL)

# Nachbarn heizen mit
Jeder Bohrer direkt nebenan (nicht diagonal) lässt ihn 50 % schneller heiß werden. Überleg dir ein Muster ohne direkte Nachbarn. Tipp: (x + y) % 2

# Weitere Funktionen
| look() | was steht hier? Thing.NODULE, Thing.DRILL, ...
| remove() | baut etwas ab, ohne Ertrag

collect() räumt auch durchgebrannte Bohrer weg, gibt dann aber False zurück. build() klappt nur auf einem Feld ohne Gerät. Eine Knolle, die dort liegt, geht verloren: also vorher einsammeln.
"""),
    ("Kristalle", """# build(Thing.CRYSTAL)
Kostet 2 Knollen und 4 Erz, wächst 5 Sekunden. Jeder Kristall schwingt auf einer zufälligen Frequenz von 1 bis 4.

# Kettenreaktion
collect() erntet alle zusammenhängenden reifen Kristalle mit derselben Frequenz auf einmal. Eine Gruppe aus n Kristallen bringt n * n Kristalle:
| 1 Kristall | 1
| 5 Kristalle | 25
| 25 Kristalle | 625

# Frequenz ändern
| measure() | gibt die Frequenz zurück
| tune() | schaltet eine Frequenz weiter: 1, 2, 3, 4, 1 ...

# Denkanstoß
Welche Zielfrequenz braucht am wenigsten tune()? Merk dir die Frequenzen beim Bauen in einem Dictionary. Dann musst du nicht jedes Feld noch einmal besuchen.
"""),
    ("Funkbojen", """# build(Thing.BEACON)
Kostet 60 Erz und 40 Kristalle und bleibt stehen. Nach 6 Sekunden empfängt sie ein Signal.

# receive() und send(antwort)
receive() gibt ein Tupel (aufgabe, inhalt) zurück, oder None, wenn noch nichts da ist. send() gibt True zurück, wenn die Antwort stimmt. Danach lädt die Boje neu, auch bei einer falschen Antwort.
    signal = receive()
    if signal:
        aufgabe, inhalt = signal
        print(aufgabe, inhalt)
        if aufgabe == "sum":
            send(sum(inhalt))

# Stufe 1 (4 Daten)
| "sum" | Liste → Summe der Zahlen
| "max" | Liste → größte Zahl
| "reverse" | Text → rückwärts

# Stufe 2 (12 Daten)
| "sort" | Liste → aufsteigend sortiert
| "count" | [buchstabe, text] → wie oft kommt er vor?
| "caesar" | [n, text] → Klartext

Bei „caesar“ wurde jeder Buchstabe a bis z um n Stellen nach rechts verschoben (nach z kommt a). Schieb ihn zurück. Leerzeichen und Umlaute bleiben gleich.

# Stufe 3 (32 Daten)
| "primes" | n → Liste aller Primzahlen bis einschließlich n
| "brackets" | Text → True, wenn alle Klammern ()[]{} korrekt geschlossen werden, sonst False
| "path" | Labyrinth → kürzester Weg

„path“ ist eine Liste von Texten. '.' ist frei, '#' ist Fels. Wie viele Schritte braucht man von oben links nach unten rechts, ohne diagonal zu gehen? Ohne Weg ist die Antwort -1. Stichwort: Breitensuche, siehe Kapitel 13.

# Stufe 4 (90 Daten, Kapitel 2)
| "binary" | Text → die Binärzahl als normale Zahl
| "common" | Liste → die Zahl, die am häufigsten vorkommt
| "merge" | Bereiche → überlappende zusammengefasst

„merge“ ist eine Liste aus [anfang, ende]. Fass alle Bereiche zusammen, die sich überlappen oder berühren, und gib sie aufsteigend sortiert zurück. Aus [[5, 9], [1, 3], [8, 12]] wird [[1, 3], [5, 12]].

# Du kommst nicht drauf?
Im nächsten Kapitel, „Funkrätsel lösen“, wird jedes Rätsel Schritt für Schritt erklärt. Die Lösungen sind dort zugeklappt.
"""),
    ("Sonar und Relikte", """# sonar()
Irgendwo im Gebiet liegt ein Wrack. sonar() sagt dir, wie viele Schritte es entfernt ist:
    abs(x - wrack_x) + abs(y - wrack_y)

# salvage()
Birgt das Relikt, wenn die Drohne genau darüber steht (Entfernung 0). Danach taucht woanders ein neues Wrack auf. Je größer das Gebiet, desto mehr Relikte gibt es pro Wrack.

# Denkanstoß
Jede Messung schließt viele Felder aus. Starte mit einer Liste aller Felder und behalte nur die, die zu jeder Messung passen. Wie wenige Messungen brauchst du? Und von wo misst man am besten?
"""),
    ("Flotte", """# launch(funktion, *argumente)
Startet eine weitere Drohne am Ort der jetzigen. Sie führt die Funktion aus und verschwindet danach. Wichtig: die Funktion ohne Klammern übergeben.
    def spalte(x):
        go_to(x, 0)
        while True:
            collect()
            if not move(North):
                go_to(x, 0)

    for x in range(get_size()):
        launch(spalte, x)

launch() gibt die Nummer der Drohne zurück, oder None, wenn schon alle unterwegs sind.

# wait_for(nummer)
Wartet, bis die Drohne fertig ist, und gibt den Rückgabewert ihrer Funktion zurück.

Alle Drohnen teilen sich Variablen und Rohstoffe. Das Programm endet, wenn alle fertig sind. Im Einzelschritt siehst du nur den Code der ersten Drohne.
"""),
    ("Upgrades per Code", """# unlock(upgrade)
Auch das Einkaufen kannst du automatisieren. Gibt True zurück, wenn es geklappt hat.
    unlock(Upgrade.SPEED)

# get_cost(...)
Kosten der nächsten Stufe oder eines Geräts als Dictionary. Bei voll ausgebauten Upgrades None.
    for item, menge in get_cost(Upgrade.SIZE).items():
        print(item, count(item), "von", menge)

# get_level(upgrade)
Aktuelle Stufe, 0 heißt gesperrt.

# Alle Upgrades
| Upgrade.DRIVE | Antrieb
| Upgrade.SPEED | Tempo
| Upgrade.SIZE | Scheinwerfer
| Upgrade.NODULES | Greifarm
| Upgrade.DRILLS | Bohrer
| Upgrade.CRYSTALS | Resonanz
| Upgrade.BEACONS | Funkboje
| Upgrade.SONAR | Sonar
| Upgrade.FLEET | Flotte
| Upgrade.SURFACE | Auftauchen
| Upgrade.GROWTH | Nährstoffe
| Upgrade.COOLING | Kühlung
| Upgrade.TUNER | Stimmgabel
| Upgrade.FAST_FORWARD | Zeitraffer
| Upgrade.MUSSELS | Muschelbank
| Upgrade.MARKET | Handelsfunk
| Upgrade.WORKSHOP | Werkstatt
| Upgrade.STATION | Tiefseestation
| Upgrade.OUTER_FIELD | Außenfeld
| Upgrade.LOOKOUT | Ausguck

Die Königsdisziplin: ein einziges Skript, das das ganze Spiel von Anfang bis Ende alleine spielt.
"""),
    ("Muscheln", """# build(Thing.MUSSEL)
Gibt es in Kapitel 2, nach dem Auftauchen. Kostet 50 Knollen und 1.000 Kristalle und braucht 6 Sekunden. Jede Muschel hat eine zufällige Größe von 1 bis 9.

# Sortierte Reihen
collect() erntet alle reifen Muscheln links und rechts in derselben Reihe, solange sie nach Osten hin gleich groß bleiben oder größer werden. Ein Stück aus n Muscheln bringt n * n Perlen:
| 2 5 5 9 | 4 Muscheln, 16 Perlen
| 2 5 3 9 | nur 2 Muscheln, 4 Perlen

# swap(richtung)
Tauscht die Muschel unter der Drohne mit der in dieser Richtung. Gibt False zurück, wenn dort keine Muschel ist.
| measure() | gibt die Größe zurück

# Denkanstoß
Sortieren geht auf viele Arten. Du kannst schon beim Bauen jede neue Muschel an die richtige Stelle schieben. Und während eine Reihe wächst, kann die nächste schon sortiert werden.
"""),
    ("Handel", """# get_price(item)
Gibt den aktuellen Preis für ein Stück in Münzen zurück. Jede Ware hat ihre eigene Welle: Der Preis steigt und fällt regelmäßig um bis zu 60 %. Verkaufen kannst du alles außer Münzen, auch Teile aus der Werkstatt.

# sell(item, menge)
Verkauft und gibt die verdienten Münzen zurück. Hast du nicht genug davon oder bringt es weniger als eine Münze, passiert nichts und du bekommst 0.
    if get_price(Item.ORE) > 0.014:
        print(sell(Item.ORE, 5000))

# Der Preis reagiert
Jeder Verkauf drückt den Preis dieser Ware, und er erholt sich nur langsam. Wer alles auf einmal verkauft, bekommt für die letzten Stücke fast nichts mehr.

# Denkanstoß
Wie erkennst du den höchsten Punkt einer Welle? Wie lang ist eine Welle? Und welche Ware lohnt sich gerade am meisten?
"""),
    ("Werkstatt", """# get_recipe(item)
Gibt den Bauplan für ein Stück als Dictionary zurück, bei Rohstoffen None.
    for part, menge in get_recipe(Item.ENGINE).items():
        print(part, menge)

# craft(item, menge)
Baut Teile. Das geht überall und dauert 2 Sekunden je Stück, mit Tempo-Upgrades weniger. Fehlt etwas, passiert nichts und du bekommst False.

# Teile
| Item.ALLOY | Legierung
| Item.GLASS | Panzerglas
| Item.CIRCUIT | Schaltkreis
| Item.ENGINE | Motor, braucht andere Teile
| Item.MODULE | Modul, braucht auch Motoren

# Denkanstoß
Ein Modul braucht einen Motor, der braucht Legierungen, die brauchen Erz. Eine Funktion, die sich selbst aufruft, löst das in wenigen Zeilen. Sie kann auch ausrechnen, wie viel Erz du insgesamt brauchst.
"""),
    ("Ereignisse im Meer", """# Worum geht es?
Ab und zu treibt etwas an deiner Farm vorbei. Mit dem Upgrade „Ausguck“ erfährt dein Programm davon. Alles ist ein Geschenk: Verpasst du es, geht nichts verloren, und das Nächste kommt bestimmt. Oben links im Bild steht, was gerade los ist.

# get_event()
Gibt None zurück, solange nichts los ist. Sonst bekommst du zwei Werte wie bei receive(): die Art und den Inhalt.
| "chest", (x, y) | Eine Kiste liegt auf diesem Feld. Fahr hin und ruf salvage() auf: Darin sind Relikte.
| "turtle", (x, y) | Eine Schildkröte trägt eine alte Funkkapsel. Triff sie und ruf salvage() auf: Das bringt Daten.
| "current", item | Eine Strömung bringt Nährstoffe. Solange sie da ist, erntest du von diesem Rohstoff doppelt so viel.

Ein Ereignis dauert höchstens 45 Sekunden. Danach ist eine Weile Ruhe.

# Zum Feld fahren
    def go_to(x, y):
        while get_x() < x:
            move(East)
        while get_x() > x:
            move(West)
        while get_y() < y:
            move(North)
        while get_y() > y:
            move(South)

# Eine Kiste holen
    event = get_event()
    if event:
        kind, data = event
        if kind == "chest":
            go_to(data[0], data[1])
            salvage()

# Denkanstoß
Die Schildkröte schwimmt weiter, während du fährst. Frag also unterwegs noch einmal nach, wo sie ist. Und was baust du an, wenn eine Strömung kommt? Mit launch() kann eine eigene Drohne Ausschau halten, während die anderen weiterarbeiten.
"""),
]


def arrange(book, english):
    """Setzt alle Kapitel zusammen. Die Reihenfolge steht auch in missions.py (START, TROUBLE, ...)."""
    start, *reference = book
    reference.insert(5, advanced.SIGNALS[english])   # nach „Funkbojen“
    parts = [start, faq.TROUBLE[english], (faq.GLOSSARY[english][0], names.tables(english).lstrip() + "\n" + faq.GLOSSARY[english][1]),
             *(pair[english] for pair in course.CHAPTERS), *(pair[english] for pair in advanced.CHAPTERS), *reference]
    for name in walkthroughs.WALKTHROUGHS:
        title, text = parts[getattr(missions, name)]
        parts[getattr(missions, name)] = (title, text + walkthroughs.walkthrough(name, english))
    return [(title, f"~ {note[english]}\n{text}") for (title, text), note in zip(parts, margins.NOTES, strict=True)]


HANDBOOK = arrange(HANDBOOK, False)
