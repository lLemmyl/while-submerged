"""Alle Zahlen des Spiels an einem Ort: Kosten, Zeiten, Upgrades.

Texte sind Paare (deutsch, englisch).
"""

ITEMS = {
    # key: (Enum-Name, Anzeigename, Farbe)
    "nodule": ("NODULE", ("Knollen", "Nodules"), "#d1aa80"),
    "ore": ("ORE", ("Erz", "Ore"), "#ff9f5a"),
    "crystal": ("CRYSTAL", ("Kristalle", "Crystals"), "#b58cff"),
    "data": ("DATA", ("Daten", "Data"), "#5be0c8"),
    "relic": ("RELIC", ("Relikte", "Relics"), "#ffd75e"),
    # Ab hier Kapitel 2, nach dem Auftauchen
    "pearl": ("PEARL", ("Perlen", "Pearls"), "#ffc4dd"),
    "coin": ("COIN", ("Münzen", "Coins"), "#ffe27a"),
    "alloy": ("ALLOY", ("Legierung", "Alloy"), "#a9c3d1"),
    "glass": ("GLASS", ("Panzerglas", "Glass"), "#8fe3ff"),
    "circuit": ("CIRCUIT", ("Schaltkreise", "Circuits"), "#7be08a"),
    "engine": ("ENGINE", ("Motoren", "Engines"), "#ff8f6b"),
    "module": ("MODULE", ("Module", "Modules"), "#d9a6ff"),
}

# Was auf einem Feld stehen kann: key -> Anzeigename. Im Code Thing.KEY
THINGS = {"nodule": ("Knolle", "Nodule"), "drill": ("Bohrer", "Drill"), "crystal": ("Kristall", "Crystal"),
          "beacon": ("Funkboje", "Radio buoy"), "mussel": ("Muschel", "Mussel")}

# Welches Upgrade einen Befehl freischaltet. Gilt für die Regeln (World.unlocked) und die Vorschläge im Editor
LOCKS = {"move": "drive", "launch": "fleet", "wait_for": "fleet", "swap": "mussels", "remove": "drills", "measure": "drills", "tune": "crystals",
         "receive": "beacons", "send": "beacons", "sonar": "sonar", "salvage": "sonar", "get_price": "market", "sell": "market",
         "get_recipe": "workshop", "craft": "workshop"}
THING_LOCKS = {"drill": "drills", "crystal": "crystals", "beacon": "beacons", "mussel": "mussels"}

# Dauer der Aktionen in Sekunden (wird durch das Tempo-Upgrade geteilt)
COST = {
    "move": 0.5, "collect": 0.5, "build": 0.4, "remove": 0.4, "tune": 0.2,
    "receive": 0.2, "send": 0.4, "sonar": 0.4, "salvage": 1.0, "launch": 0.5,
    "measure": 0.1, "can_collect": 0.05, "unlock": 0.2, "print": 0.02,
    "swap": 0.2, "sell": 0.3, "craft": 0.1,
}
SENSOR_COST = 0.02  # alles andere (get_x, count, ...)

NODULE_TIME = 4.0
CRYSTAL_TIME = 5.0
BEACON_TIME = 6.0
MUSSEL_TIME = 6.0
CRAFT_TIME = 2.0             # je Stück
DRILL_HEAT_TIME = 20.0       # Sekunden bis 100 Grad ohne Nachbarn
DRILL_NEIGHBOUR_HEAT = 0.5   # +50 % Erwärmung je benachbartem Bohrer
FREQUENCIES = 4

BUILD_COST = {
    "drill": {"nodule": 4},
    "crystal": {"nodule": 2, "ore": 4},
    "beacon": {"ore": 200, "crystal": 100},
    "mussel": {"nodule": 50, "crystal": 1000},
}

# Werkstatt: was ein Stück braucht
RECIPES = {
    "alloy": {"ore": 150, "nodule": 100},
    "glass": {"crystal": 2000},
    "circuit": {"data": 15, "ore": 50},
    "engine": {"alloy": 2, "circuit": 2, "pearl": 20},
    "module": {"glass": 3, "alloy": 3, "engine": 1, "coin": 50},
}

# Markt: Item -> (mittlerer Preis in Münzen, Dauer einer Preiswelle in Sekunden, Versatz)
PRICES = {
    "nodule": (0.02, 50, 0.0), "ore": (0.01, 70, 0.3), "crystal": (0.002, 90, 0.6),
    "data": (0.3, 60, 0.15), "relic": (1.0, 110, 0.45), "pearl": (0.5, 80, 0.8),
    "alloy": (6, 75, 0.5), "glass": (6, 65, 0.9), "circuit": (7, 55, 0.25),
    "engine": (40, 100, 0.7), "module": (160, 120, 0.1),
}
PRICE_SWING = 0.6            # Preise schwanken um +-60 %
MARKET_DEPTH = 300           # so viele Münzen Umsatz drücken den Preis auf gut ein Drittel
MARKET_RECOVERY = 60.0       # nach so vielen Sekunden ist davon nur noch ein Drittel zu spüren

GROWTH_FACTOR = 0.8          # Knollen brauchen je Stufe nur noch 80 % der Zeit
COOLING_FACTOR = 1.25        # Bohrer halten je Stufe 25 % länger durch

SIZES = [3, 4, 5, 6, 8, 10, 12]
FLEET = [1, 2, 3, 4, 6, 8, 12]
SPEED_FACTOR = 1.35
PUZZLE_REWARD = {1: 4, 2: 12, 3: 32, 4: 90}

# key: (Enum-Name, Titel, Beschreibung, Kosten je Stufe, benötigte Upgrades)
UPGRADES = {
    "drive": ("DRIVE", ("Antrieb", "Drive"),
              ("Löst die Verankerung. Die Drohne kann sich mit move() bewegen.",
               "Releases the anchor. The drone can move around with move()."),
              [{"nodule": 8}], []),
    "speed": ("SPEED", ("Tempo", "Speed"),
              ("Alle Aktionen der Drohne werden 35 % schneller.",
               "All actions of the drone become 35% faster."),
              [{"nodule": 20}, {"nodule": 80}, {"nodule": 200, "ore": 100}, {"ore": 800},
               {"ore": 2500, "crystal": 800}, {"crystal": 6000}, {"crystal": 15000, "data": 300},
               {"data": 1500, "relic": 60},
               {"pearl": 1500, "coin": 1000}, {"pearl": 5000, "coin": 4000}], []),
    "size": ("SIZE", ("Scheinwerfer", "Floodlights"),
             ("Leuchtet mehr Meeresgrund aus: Das Gebiet wird größer.",
              "Lights up more seabed: the area gets bigger."),
             [{"nodule": 50}, {"nodule": 200, "ore": 60}, {"nodule": 600, "ore": 500},
              {"ore": 3000, "crystal": 1000}, {"ore": 8000, "crystal": 8000},
              {"crystal": 25000, "data": 1000}], ["drive"]),
    "nodules": ("NODULES", ("Greifarm", "Grabber arm"),
                ("Verdoppelt den Ertrag von Manganknollen.",
                 "Doubles the yield of manganese nodules."),
                [{"nodule": 60}, {"nodule": 250, "ore": 60}, {"nodule": 800, "ore": 600},
                 {"nodule": 2500, "crystal": 1000}, {"nodule": 6000, "crystal": 6000},
                 {"nodule": 20000, "coin": 600}, {"nodule": 50000, "coin": 2000}], ["drive"]),
    "drills": ("DRILLS", ("Bohrer", "Drill"),
               ("Schaltet Thing.DRILL, measure() und remove() frei. "
                "Weitere Stufen verdoppeln den Erz-Ertrag.",
                "Unlocks Thing.DRILL, measure() and remove(). "
                "Further levels double the ore yield."),
               [{"nodule": 60}, {"nodule": 300, "ore": 150}, {"nodule": 1000, "ore": 1000},
                {"ore": 4000, "crystal": 2000}, {"ore": 10000, "data": 300},
                {"ore": 40000, "coin": 800}, {"ore": 100000, "coin": 2500}], ["drive"]),
    "crystals": ("CRYSTALS", ("Resonanz", "Resonance"),
                 ("Schaltet Thing.CRYSTAL und tune() frei. "
                  "Weitere Stufen verdoppeln den Kristall-Ertrag.",
                  "Unlocks Thing.CRYSTAL and tune(). "
                  "Further levels double the crystal yield."),
                 [{"nodule": 500, "ore": 400}, {"ore": 2000, "crystal": 800},
                  {"ore": 6000, "crystal": 5000}, {"crystal": 15000, "data": 600},
                  {"crystal": 200000, "pearl": 800}, {"crystal": 500000, "pearl": 2500}],
                 ["drills"]),
    "beacons": ("BEACONS", ("Funkboje", "Radio buoy"),
                ("Schaltet Thing.BEACON, receive() und send() frei. "
                 "Weitere Stufen bringen schwerere Rätsel mit mehr Daten.",
                 "Unlocks Thing.BEACON, receive() and send(). "
                 "Further levels bring harder puzzles with more data."),
                [{"ore": 2500, "crystal": 2000}, {"crystal": 6000, "data": 100},
                 {"crystal": 15000, "data": 600}, {"data": 6000, "coin": 1000}], ["crystals"]),
    "sonar": ("SONAR", ("Sonar", "Sonar"),
              ("Schaltet sonar() und salvage() frei, um Relikte in Wracks zu finden. "
               "Weitere Stufen verdoppeln die Relikte.",
               "Unlocks sonar() and salvage() to find relics in wrecks. "
               "Further levels double the relics."),
              [{"crystal": 5000, "data": 200}, {"data": 800, "relic": 40},
               {"data": 2500, "relic": 200}, {"relic": 1000, "pearl": 1500}], ["beacons"]),
    "fleet": ("FLEET", ("Flotte", "Fleet"),
              ("Schaltet launch() und wait_for() frei: mehrere Drohnen gleichzeitig.",
               "Unlocks launch() and wait_for(): several drones at the same time."),
              [{"data": 250, "crystal": 5000}, {"data": 1000, "relic": 50},
               {"data": 2500, "relic": 200}, {"data": 5000, "relic": 500},
               {"coin": 2500, "pearl": 2000}, {"coin": 8000, "engine": 10}], ["beacons"]),
    "surface": ("SURFACE", ("Auftauchen", "Surface"),
                ("Das große Ziel: Bau die Rettungskapsel und kehre ans Licht zurück.",
                 "The big goal: build the escape pod and return to the light."),
                [{"nodule": 20000, "ore": 30000, "crystal": 60000, "data": 8000, "relic": 1000}],
                ["sonar", "fleet"]),
    # Freiwillige Helfer
    "growth": ("GROWTH", ("Nährstoffe", "Nutrients"),
               ("Manganknollen wachsen 20 % schneller nach.",
                "Manganese nodules grow back 20% faster."),
               [{"nodule": 150, "ore": 30}, {"nodule": 800, "ore": 500},
                {"nodule": 3000, "crystal": 2000}], ["nodules"]),
    "cooling": ("COOLING", ("Kühlung", "Cooling"),
                ("Bohrer werden langsamer heiß und halten 25 % länger durch.",
                 "Drills heat up more slowly and last 25% longer."),
                [{"nodule": 300, "ore": 300}, {"ore": 2000, "crystal": 500},
                 {"ore": 8000, "crystal": 8000}], ["drills"]),
    "tuner": ("TUNER", ("Stimmgabel", "Tuning fork"),
              ("Neue Kristalle haben eine Frequenz weniger zur Auswahl. "
               "Sie passen also öfter von selbst zusammen.",
               "New crystals have one frequency less to choose from, "
               "so they match more often on their own."),
              [{"ore": 3000, "crystal": 3000}, {"crystal": 12000, "data": 200}], ["crystals"]),
    # Kapitel 2
    "mussels": ("MUSSELS", ("Muschelbank", "Mussel bed"),
                ("Schaltet Thing.MUSSEL und swap() frei. Sortierte Reihen bringen viele Perlen. "
                 "Weitere Stufen verdoppeln die Perlen.",
                 "Unlocks Thing.MUSSEL and swap(). Sorted rows yield lots of pearls. "
                 "Further levels double the pearls."),
                [{"crystal": 100000, "relic": 200}, {"crystal": 200000, "pearl": 1000},
                 {"pearl": 4000, "coin": 1500}], ["surface"]),
    "market": ("MARKET", ("Handelsfunk", "Trade radio"),
               ("Schaltet get_price() und sell() frei: Verkaufe, wenn die Preise hoch sind. "
                "Weitere Stufen finden doppelt so viele Käufer.",
                "Unlocks get_price() and sell(): sell when prices are high. "
                "Further levels find twice as many buyers."),
               [{"ore": 40000, "data": 4000}, {"data": 4000, "coin": 1500},
                {"pearl": 3000, "coin": 5000}], ["surface"]),
    "workshop": ("WORKSHOP", ("Werkstatt", "Workshop"),
                 ("Schaltet get_recipe() und craft() frei: Baue Teile aus anderen Teilen. "
                  "Weitere Stufen arbeiten doppelt so schnell.",
                  "Unlocks get_recipe() and craft(): build parts from other parts. "
                  "Further levels work twice as fast."),
                 [{"pearl": 1500, "coin": 2000}, {"coin": 3000, "alloy": 30},
                  {"coin": 8000, "engine": 15}], ["mussels", "market"]),
    "station": ("STATION", ("Tiefseestation", "Deep-sea station"),
                ("Das zweite große Ziel: ein Zuhause auf dem Meeresgrund.",
                 "The second big goal: a home on the seabed."),
                [{"pearl": 10000, "coin": 15000, "relic": 3000, "module": 60}], ["workshop"]),
}
