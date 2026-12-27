"""„Deine Befehle“: was man an dieser Stelle des Spiels schon benutzt hat. Für alle, die weiter vorn einsteigen und es deshalb nie gesehen haben.

Jede Gruppe sagt erst, worum es im Meer geht, dann die Befehle, dann ein kleines Programm zum Ausprobieren. Gezeigt wird nur, was vor der aktuellen Mission liegt.
"""
from . import docs, docs_en, lang, missions
from .lang import pick

# (Schlüssel, Name, worum es geht, Befehle, ((ab dieser Mission, Programm), ...), Dateiname). Ohne Dateinamen gibt es nichts auszuprobieren.
GROUPS = (
    ("collect", ("Sammeln", "Collecting"),
     ("Auf jedem freien Feld wächst nach vier Sekunden eine Knolle. Zeit vergeht aber nur, solange ein Programm läuft.",
      "A nodule grows on every free tile within four seconds. But time only passes while a program is running."),
     ("collect", "wait", "count", "can_collect"),
     (("stock", ("wait(5)\ncollect()\nprint(count(Item.NODULE))",) * 2),
      ("decide", ("for i in range(3):\n    wait(3)\n    if can_collect():\n        collect()\nprint(count(Item.NODULE))",) * 2)), ("probe_sammeln.py", "try_collecting.py")),
    ("move", ("Fahren", "Moving"),
     ("Norden ist im Gebiet oben. Am Rand ist Fels: Dann bleibt die Drohne stehen, und move() sagt False.",
      "North is up in your area. There is rock at the edge: the drone stays put and move() says False."),
     ("move", "get_x", "get_y", "get_size"),
     (("first_move", ("move(North)\ncollect()\nmove(South)",) * 2),
      ("edge", ('while move(North):\n    collect()\nprint("Oben am Rand")', 'while move(North):\n    collect()\nprint("At the top edge")')),
      ("every_row", ("while get_x() > 0:\n    move(West)\nwhile get_y() > 0:\n    move(South)\nprint(get_x(), get_y())\nprint(get_size())",) * 2)), ("probe_fahren.py", "try_moving.py")),
    ("shop", ("Einkaufen", "Shopping"),
     ("Upgrades kaufst du im Fenster „Upgrades“ oder mit deinem Programm.", "You buy upgrades in the “Upgrades” window or with your program."),
     ("unlock", "get_level", "get_cost"),
     (("shop", ("unlock(Upgrade.SPEED)",) * 2), ("limit", ("if get_level(Upgrade.SPEED) < 3:\n    unlock(Upgrade.SPEED)",) * 2)), None),
    ("drill", ("Bohrer", "Drills"),
     ("Je länger ein Bohrer gräbt, desto mehr Erz bringt jede weitere Sekunde. Bei 100 Grad brennt er durch und bringt nichts mehr. Hol ihn also vorher ab.",
      "The longer a drill digs, the more ore every further second brings. At 100 degrees it burns out and brings nothing. So collect it before that."),
     ("build", "measure", "look", "remove"),
     (("first_drill", ("collect()\nbuild(Thing.DRILL)\nwait(8)\ncollect()\nprint(count(Item.ORE))",) * 2),
      ("thermometer", ("collect()\nbuild(Thing.DRILL)\nwait(8)\nprint(measure())\ncollect()\nprint(count(Item.ORE))",) * 2),
      ("wait_until", ("collect()\nbuild(Thing.DRILL)\nwhile measure() < 60:\n    wait(1)\ncollect()\nprint(count(Item.ORE))",) * 2)), ("probe_bohrer.py", "try_drill.py")),
    ("crystal", ("Kristalle", "Crystals"),
     ("Ein Kristall wächst fünf Sekunden und schwingt auf einer Frequenz von 1 bis 4. Reife Nachbarn mit derselben Frequenz erntest du auf einmal, und je größer die Gruppe, desto mehr bringt jeder.",
      "A crystal grows for five seconds and vibrates at a frequency from 1 to 4. You harvest ripe neighbours with the same frequency all at once, and the bigger the group, the more each one brings."),
     ("build", "measure", "tune"),
     (("first_crystal", ("collect()\nbuild(Thing.CRYSTAL)\nwait(6)\ncollect()\nprint(count(Item.CRYSTAL))",) * 2),
      ("tune_to", ("collect()\nbuild(Thing.CRYSTAL)\nwhile measure() != 1:\n    tune()\nprint(measure())\nwait(6)\ncollect()\nprint(count(Item.CRYSTAL))",) * 2),),
     ("probe_kristall.py", "try_crystal.py")),
    ("radio", ("Funkboje", "Radio buoy"),
     ("Eine Boje empfängt nach sechs Sekunden ein Rätsel: ein Wort, das die Aufgabe nennt, und den Inhalt dazu. Für die richtige Antwort gibt es Daten.",
      "After six seconds a buoy receives a puzzle: a word that names the task, and the contents. The right answer brings data."),
     ("build", "receive", "send"),
     (("first_signal", ("collect()\nbuild(Thing.BEACON)\nwait(7)\nprint(receive())",) * 2),
      ("puzzle", ('collect()\nbuild(Thing.BEACON)\nwait(7)\nsignal = receive()\nprint(signal)\nif signal:\n    task, data = signal\n    if task == "sum":\n        print(send(sum(data)))',) * 2)),
     ("probe_funk.py", "try_radio.py")),
    ("wreck", ("Wracks", "Wrecks"),
     ("Irgendwo im Gebiet liegt ein Wrack. sonar() sagt, wie viele Schritte es noch sind. Bei 0 stehst du genau darüber.",
      "There is a wreck somewhere in the area. sonar() says how many steps are left. At 0 you are right above it."),
     ("sonar", "salvage"),
     (("ping", ("print(sonar())\nmove(North)\nprint(sonar())",) * 2),
      ("wreck", ("for way in [North, East, South, West]:\n    before = sonar()\n    while move(way) and sonar() < before:\n        before = sonar()\nprint(sonar())\nif sonar() == 0:\n    salvage()\nprint(count(Item.RELIC))",) * 2)),
     ("probe_sonar.py", "try_sonar.py")),
    ("fleet", ("Flotte", "Fleet"),
     ("Eine zweite Drohne startet dort, wo deine gerade ist, und führt einen Befehl von dir aus. Gib ihn ohne Klammern weiter.",
      "A second drone starts right where yours is and runs one of your commands. Pass it on without brackets."),
     ("launch",),
     (("second_drone", ("def up():\n    while move(North):\n        collect()\n\nlaunch(up)\nmove(East)\nup()",) * 2),), ("probe_flotte.py", "try_fleet.py")),
    ("mussel", ("Muscheln", "Mussels"),
     ("Jede Muschel hat eine Größe von 1 bis 9. Eine Reihe bringt viel mehr Perlen, wenn die Größen nach Osten hin nie kleiner werden.",
      "Every mussel has a size from 1 to 9. A row brings many more pearls if the sizes never get smaller towards the east."),
     ("build", "measure", "swap"),
     (("first_mussel", ("collect()\nbuild(Thing.MUSSEL)\nprint(measure())",) * 2),), ("probe_muschel.py", "try_mussel.py")),
    ("market", ("Handel", "Trading"),
     ("Preise steigen und fallen wie Wellen. Verkaufst du viel auf einmal, fällt der Preis.", "Prices rise and fall like waves. If you sell a lot at once, the price drops."),
     ("get_price", "sell"),
     (("price", ("for i in range(5):\n    print(get_price(Item.ORE))\n    wait(2)",) * 2),), ("probe_handel.py", "try_trading.py")),
    ("workshop", ("Werkstatt", "Workshop"),
     ("In der Werkstatt baust du Teile aus Rohstoffen und aus anderen Teilen.", "In the workshop you build parts from resources and from other parts."),
     ("craft", "get_recipe"),
     (("recipe", ("print(get_recipe(Item.ALLOY))",) * 2),), ("probe_werkstatt.py", "try_workshop.py")),
)


def _taught():
    """Befehl -> Nummer der Mission, die ihn erklärt."""
    result = {}
    for index, mission in enumerate(missions.MISSIONS):
        for page in mission.pages:
            for name in page[0]:
                result.setdefault(name, index)
    return result


FILES = {name for *_, files in GROUPS if files for name in files}
TAUGHT, ORDER = _taught(), {m.key: i for i, m in enumerate(missions.MISSIONS)}


def groups(mission):
    """Alles, was vor dieser Mission (Nummer) schon dran war."""
    api, result = (docs_en if lang.current == "en" else docs).API, []
    for key, title, about, commands, examples, files in GROUPS:
        ready = [code for since, code in examples if ORDER[since] < mission]
        known = [name for name in commands if TAUGHT[name] < mission]
        if not ready or not known:
            continue
        code = pick(ready[-1])
        result.append({"key": key, "title": pick(title), "about": pick(about), "commands": [[name, *api[name]] for name in known], "code": code, "file": pick(files) if files else None,
                       "teaches": [m.key for m in missions.MISSIONS[:mission] if any(TAUGHT[name] == ORDER[m.key] for name in known) and not m.upgrade and _belongs(key, m)]})
    return result


OWN = {"drill": "Thing.DRILL", "crystal": "Thing.CRYSTAL", "radio": "Thing.BEACON", "mussel": "Thing.MUSSEL"}


def _belongs(key, mission):
    """build() und measure() stehen in mehreren Gruppen. Die Mission zum Nachholen soll zum selben Gerät gehören."""
    return key not in OWN or OWN[key] in mission.solution
