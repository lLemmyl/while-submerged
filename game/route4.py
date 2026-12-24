"""Missionen, Teil 4: Kapitel 2 mit Muscheln, Handel und Werkstatt. Aufbau siehe mission.py."""
from .mission import LISTS, MARKET, MUSSELS, PLANNING, SEARCHING, SHOPPING, WORKSHOP, Mission, P
from .solutions import GO, NOTES, SOLUTIONS, SORT, known

MISSIONS = [
    # --------------------------------------------------------------------- Muscheln
    Mission(
        "mussel_bed",
        ("Kehre zurück: Kaufe die Muschelbank", "Return: buy the mussel bed"),
        ("Du bist frei, aber die Tiefe lässt dich nicht los. Kapitel 2 beginnt! In Muscheln stecken Perlen.", "You are free, but the deep won’t "
                                                                                                              "let you go. Chapter 2 begins! "
                                                                                                              "Mussels hold pearls."),
        [("Dein Programm vom Auftauchen kann schon alles, was du brauchst.", "Your program from surfacing can already do everything you need."),
         ("Nur der Einkaufszettel wird kürzer: Upgrade.MUSSELS mit Stufe 1.", "Only the shopping list gets shorter: Upgrade.MUSSELS with level 1.")],
        SOLUTIONS["mussel_bed"],
        [P("", ("Kapitel 2: Es geht weiter", "Chapter 2: the story goes on"),
           ("Jetzt kommen neue Rohstoffe dazu. Muscheln geben Perlen, und die brauchst du später zum Handeln und Bauen. Das Ziel am Ende ist eine eigene Station auf dem Meeresgrund.",
            "New resources are waiting. Mussels hold pearls, which you will need later for trading and building. The final goal is a station of your own on the seabed."),
           None,
           ("Heb deine alten Programme gut auf. Alles, was du in Kapitel 1 gebaut hast, brauchst du hier wieder.", "Keep your old programs safe. You will need everything you built in chapter 1 again."),
           ("Eine neue Fahrt, aber das Werkzeug bleibt dasselbe.", "A new voyage, but the tools stay the same."))],
        NOTES["mussel_bed"],
        MUSSELS, upgrade="mussels"),
    Mission(
        "first_mussel",
        ("Baue eine Muschel", "Build a mussel"),
        ("Der Garten der Station macht den Anfang. Baue eine Muschel und lass dir anzeigen, wie groß sie ist.", "The station’s garden comes first. Build a mussel and show how big it is."),
        [("Zwei Zeilen: bauen, dann messen und anzeigen.", "Two lines: build, then measure and show."), ("Muscheln heißen Thing.MUSSEL. Das Feld muss frei sein.", "Mussels are called Thing.MUSSEL. The tile has to be free.")],
        "build(Thing.MUSSEL)\nprint(measure())",
        [P("MUSSEL", ("Muscheln", "Mussels"),
           ("Eine Muschel kostet 50 Knollen und 1.000 Kristalle. Nach 6 Sekunden ist sie reif. Jede hat eine Größe von 1 bis 9, und die ist Zufall.",
            "A mussel costs 50 nodules and 1,000 crystals. It is ripe after 6 seconds. Each has a size from 1 to 9, which is random."),
           ("build(Thing.‹GERÄT›)\nprint(measure())", "build(Thing.‹DEVICE›)\nprint(measure())"),
           ("Muscheln heißen Thing.MUSSEL. measure() sagt dir hier ihre Größe. Geerntet wird wie immer mit collect().", "Mussels are called Thing.MUSSEL. Here measure() tells you their size. Harvest with collect() as always."),
           ("Setz eine Muschel ein und miss sie.", "Plant a mussel and measure it."))],
        [("build(Thing.MUSSEL)", "Kostet 50 Knollen und 1.000 Kristalle.", "Costs 50 nodules and 1,000 crystals."), ("print(measure())", "Eine Zahl von 1 bis 9.", "A number from 1 to 9.")],
        MUSSELS, names=("build", "MUSSEL", "measure", "print")),
    Mission(
        "swap",
        ("Tausche zwei Muscheln", "Swap two mussels"),
        ("Muscheln sind eigen, was ihre Nachbarn angeht. Baue zwei nebeneinander und tausche sie dann.", "Mussels are fussy about their neighbours. Build two next to each other, then "
                                                                   "swap them."),
        [("Vier Schritte: bauen, nach rechts fahren, bauen, tauschen.", "Four steps: build, move right, build, swap."), ("Die Drohne steht am Ende auf der rechten Muschel. Die andere liegt im Westen, also links.", "The drone ends up on the right mussel. The other one is to the west, which is left."),
         ("Es klappt nicht? Vielleicht steht die Drohne schon ganz rechts am Rand. Fahr vorher ein Stück nach links. Steht auf einem der beiden Felder schon etwas, mach es zuerst mit remove() frei.", "It does not work? Maybe the drone is already at the far right edge. Move a bit to the left first. If there is already something on one of the two tiles, clear it with remove() first.")],
        "build(Thing.MUSSEL)\nmove(East)\nbuild(Thing.MUSSEL)\nswap(West)",
        [P("swap", ("swap(): zwei Muscheln tauschen", "swap(): exchange two mussels"),
           ("Tauscht die Muschel unter der Drohne mit der nebenan. Die Drohne selbst bleibt stehen.", "Exchanges the mussel below the drone with the one next to it. The drone itself stays where it is."),
           ("swap(‹Richtung›)", "swap(‹direction›)"),
           ("Die Richtung sagt, mit welchem Nachbarn getauscht wird. Auf beiden Feldern muss eine Muschel liegen. Wozu das Ganze? Liegt eine Reihe der Größe nach, erntest du sie auf einmal, und das bringt viel mehr Perlen.",
            "The direction says which neighbour to exchange with. There has to be a mussel on both tiles. What is it for? If a row is sorted by size, you harvest it all at once, and that gets you many more pearls."),
           ("Ihr beiden, tauscht bitte die Plätze.", "You two, please swap places."))],
        [("build(Thing.MUSSEL)", "Die linke.", "The left one."), ("build(Thing.MUSSEL)", "Die rechte.", "The right one."), ("swap(West)", "Die beiden wechseln die Plätze.", "The two change places.")],
        MUSSELS, names=("build", "MUSSEL", "swap", "move")),
    Mission(
        "swap_if",
        ("Tausche nur, wenn es nötig ist", "Swap only if needed"),
        ("Die größere gehört nach rechts. Nimm deine zwei Muscheln von eben. Ist die rechte kleiner als die linke, sollen beide getauscht werden. "
         "Sonst bleibt alles, wie es ist.",
         "The bigger one belongs on the right. Take your two mussels from before. If the right one is smaller than the left one, the two should be "
         "swapped. Otherwise everything stays as it is."),
        [("Das kennst du vom Sonar: Wert merken, fahren, vergleichen.", "You know this from the sonar: remember the value, travel, compare."), ("Die Drohne steht noch auf der rechten Muschel. Fahr also zuerst nach links, miss dort, und fahr dann wieder nach rechts. Ist die rechte kleiner als die gemerkte, tausche nach Westen.", "The drone is still on the right mussel. So first move left, measure there, and then move right again. If the right one is smaller than the remembered one, swap to the west.")],
        "move(West)\nbefore = measure()\nmove(East)\nif measure() < before:\n    swap(West)",
        [P("", ("Sortieren heißt: immer nur zwei vergleichen", "Sorting means: only ever compare two"),
           ("Eine ganze Reihe zu ordnen klingt schwer. Aber du musst immer nur zwei Nachbarn ansehen und sie tauschen, wenn sie falsch herum liegen.",
            "Putting a whole row in order sounds hard. But you only ever have to look at two neighbours and swap them if they are the wrong way round."),
           ("‹links› = measure()\n‹nach rechts fahren›\nif ‹rechte ist kleiner als linke›:\n    ‹tauschen›", "‹left› = measure()\n‹move right›\nif ‹right one is smaller than the left›:\n    ‹swap›"),
           ("Nach dem Tauschen liegt die größere Muschel unter der Drohne, denn sie ist ja stehen geblieben. Das ist gleich sehr praktisch.", "After the swap the bigger mussel is below the drone, because it stayed where it is. That will be very handy in a moment."),
           ("Mannschaftsfoto: Der Kleinere von euch beiden bitte nach links.", "Crew photo: the shorter one of you two to the left, please."))],
        [("move(West)", "Zurück zur linken Muschel.", "Back to the left mussel."), ("before = measure()", "Die Größe der linken.", "The size of the left one."), ("if measure() < before:", "Ist die rechte kleiner?", "Is the right one smaller?"), ("swap(West)", "Dann tauschen. Sonst liegt schon alles richtig.", "Then swap. Otherwise everything is fine already.")],
        MUSSELS, names=("measure", "move", "swap"), forms=("variable", "if", "compare")),
    Mission(
        "sort_round",
        ("Eine Runde sortieren", "One round of sorting"),
        ("Ein Rundgang durch den Garten: Erfinde einen Befehl, der eine Muschelreihe einmal von links nach rechts durchgeht und dabei die größte "
         "Muschel ganz nach rechts mitnimmt.",
         "A walk through the garden: invent a command that goes through a row of mussels once from left to right and takes the biggest mussel "
         "along to the far right."),
        [("Merk dir vor der Schleife die Größe der ersten Muschel als größte bisher. Dann fährst du mit while nach rechts, solange es geht.",
          "Before the loop, remember the size of the first mussel as the biggest so far. Then travel right with while for as long as possible."),
         ("In der Schleife gibt es zwei Fälle: Ist die neue kleiner, tausche. Sonst ist die neue jetzt die größte, also merk dir ihre Größe.",
          "Inside the loop there are two cases: if the new one is smaller, swap. Otherwise the new one is now the biggest, so remember its size.")],
        f"{SORT[1]}\nfor x in range(get_size()):\n    while not build(Thing.MUSSEL):\n        wait(1)\n    move(East)\nwhile move(West):\n    pass\nsort_round()",
        [P("", ("Die größte wandert mit", "The biggest one moves along"),
           ("Beim Durchgehen merkst du dir die größte Muschel, die du bisher gesehen hast. Jede kleinere wird nach links getauscht. Am Ende liegt die größte ganz rechts, und dort gehört sie hin.",
            "While going through the row, remember the biggest mussel you have seen so far. Every smaller one is swapped to the left. In the end the biggest is at the far right, where it belongs."),
           ("‹größte› = ‹erste messen›\nwhile ‹nach rechts fahren›:\n    if ‹diese ist kleiner›:\n        ‹tauschen›\n    else:\n        ‹größte› = ‹diese messen›",
            "‹biggest› = ‹measure the first›\nwhile ‹move right›:\n    if ‹this one is smaller›:\n        ‹swap›\n    else:\n        ‹biggest› = ‹measure this one›"),
           ("Zum Ausprobieren brauchst du erst eine Reihe Muscheln, und die Drohne muss ganz links stehen. In jedem Feld der Reihe muss eine Muschel liegen, sonst gibt es nichts zu messen.",
            "To try it out you first need a row of mussels, and the drone has to be at the far left. There has to be a mussel on every tile of the row, otherwise there is nothing to measure."),
           ("Das größte Fass rollt ans Ende der Reihe und tauscht unterwegs mit jedem kleineren den Platz.", "The biggest barrel rolls to the "
                                                                                                                "end of the row, swapping places "
                                                                                                                "with every smaller one on the "
                                                                                                                "way."))],
        [*SORT[3], ("for x in range(get_size()):", "Zum Ausprobieren: erst eine Reihe bauen.", "To try it out: first build a row."), ("while move(West):", "Zurück an den Anfang der Reihe.", "Back to the start of the row."), ("sort_round()", "Ein Durchgang.", "One pass.")],
        SEARCHING, names=("measure", "swap"), looped=("swap",), forms=("own", "edge", "else")),
    Mission(
        "sort",
        ("Sortiere eine Muschelreihe", "Sort a row of mussels"),
        ("Perlenernte! Baue eine ganze Reihe Muscheln, sortiere sie und ernte sie auf einmal. Der Balken zeigt, wie viel deine beste Ernte "
         "gebracht hat.", "Pearl "
                                                                                                                                              "harvest! "
                                                                                                                                              "Build "
                                                                                                                                              "a "
                                                                                                                                              "whole "
                                                                                                                                              "row "
                                                                                                                                              "of "
                                                                                                                                              "mussels, "
                                                                                                                                              "sort "
                                                                                                                                              "it "
                                                                                                                                              "and "
                                                                                                                                              "harvest "
                                                                                                                                              "it "
                                                                                                                                              "at "
                                                                                                                                              "once. "
                                                                                                                                              "The "
                                                                                                                                              "bar "
                                                                                                                                              "shows "
                                                                                                                                              "how "
                                                                                                                                              "much "
                                                                                                                                              "your "
                                                                                                                                              "best "
                                                                                                                                              "harvest "
                                                                                                                                              "got "
                                                                                                                                              "you."),
        [("Nach einer Runde liegt die größte richtig, nach zwei Runden auch die zweitgrößte. Wie viele Runden reichen also für die ganze Reihe?",
          "After one round the biggest is in place, after two rounds the second biggest, too. So how many rounds are enough for the whole row?"),
         ("So viele, wie die Reihe lang ist. Fahr vor jeder Runde wieder ganz nach links und ruf dann deinen Befehl auf.", "As many as the row is long. Go all the way back to the left before every round, then call your command."),
         ("Der ganze Ablauf: Reihe bauen, alle Runden sortieren, 6 Sekunden warten, einmal einsammeln. Vorher brauchst du je Muschel 50 Knollen und 1.000 Kristalle.",
          "The whole plan: build a row, do all rounds of sorting, wait for 6 seconds, collect once. Beforehand you need 50 nodules and 1,000 crystals per mussel.")],
        f"{GO[1]}\n{SORT[1]}\nfor x in range(get_size()):\n    go(x, 0)\n    if not collect():\n        remove()\n    build(Thing.MUSSEL)\n"
        "for turn in range(get_size()):\n    go(0, 0)\n    sort_round()\nwait(6)\ncollect()",
        [P("", ("Ganz einfach statt ganz schlau", "Simple instead of clever"),
           ("Du musst nicht wissen, welche Muschel wohin gehört. Wiederhol einfach die kleine Runde oft genug, dann ordnet sich die Reihe von selbst. Das Verfahren ist berühmt und heißt Bubblesort.",
            "You don't need to know which mussel goes where. Just repeat the small round often enough, and the row sorts itself. This method is famous and is called bubble sort."),
           None,
           ("Es ist nicht das schnellste Verfahren, aber eins, das du verstehst und das sicher klappt. Erst richtig, dann schnell: In dieser Reihenfolge arbeiten auch Profis. Wie es schneller geht, steht im Handbuch.",
            "It is not the fastest method, but one that you understand and that surely works. First right, then fast: that is the order professionals work in, too. The handbook shows a faster way."),
           ("Immer wieder die Reihe entlanggehen und Nachbarn tauschen, bis alle richtig stehen.", "Keep walking along the row and swapping neighbours until everyone is in the right place."))],
        [known(GO), known(SORT), ("for x in range(get_size()):", "Die unterste Reihe bauen. Altes kommt vorher weg.", "Build the bottom row. Old things are cleared first."),
         ("for turn in range(get_size()):", "So viele Runden, wie die Reihe lang ist.", "As many rounds as the row is long."), ("go(0, 0)", "Jede Runde beginnt ganz links.", "Every round starts at the far left."),
         ("wait(6)", "Damit auch wirklich alle reif sind.", "So that all of them really are ripe."), ("collect()", "Erntet die ganze sortierte Reihe auf einmal.", "Harvests the whole sorted row at once.")],
        MUSSELS, record={"pearl": lambda w: (w.size - 1) ** 2}),
    # --------------------------------------------------------------------- Handel
    Mission(
        "trade",
        ("Kaufe den Handelsfunk", "Buy the trade radio"),
        ("Über dir kreuzen Schiffe, die Rohstoffe suchen. Mit dem Handelsfunk verkaufst du ihnen deine.", "Ships in need of resources are passing above you. With the trade radio you "
                                                                    "can sell them yours."),
        [("Wieder reicht dein Programm mit dem Einkaufszettel. Das Ziel heißt Upgrade.MARKET.", "Your program with the shopping list is enough again. The goal is called Upgrade.MARKET."),
         ("20.000 Erz sind viel. „Bohrer“ auf Stufe 4 bringt doppelt so viel wie Stufe 3.", "20,000 ore is a lot. “Drill” at level 4 gets you twice as much as level 3.")],
        SOLUTIONS["trade"],
        [P("", ("Was bremst gerade?", "What is the bottleneck?"),
           ("Für den Handelsfunk brauchst du vor allem Erz und Daten. Alles andere hast du längst genug.", "For the trade radio you mostly need ore and data. You have had enough of everything else for a long time."),
           None,
           ("Kauf zuerst, was das Langsamste schneller macht. Mehr Kristalle helfen dir hier zum Beispiel gar nicht.", "First buy whatever speeds up the slowest part. More crystals, for example, don't help you at all here."),
           ("Das langsamste Boot bestimmt, wann die ganze Flotte ankommt.", "The slowest boat decides when the whole fleet arrives."))],
        NOTES["trade"],
        SHOPPING, upgrade="market"),
    Mission(
        "price",
        ("Beobachte den Preis", "Watch the price"),
        ("Den Markt abhören: Lass dir mit einer Schleife zehnmal den Preis von Erz anzeigen, immer mit 5 Sekunden Pause.", "Listening in on the market: use a loop to "
                                                                                                        "show the price of ore ten times, with a "
                                                                                                        "5-second break each time."),
        [("Das ist derselbe Aufbau wie beim Thermometer des Bohrers.", "It is built just like the thermometer of the drill."), ("Erz heißt Item.ORE. Das kommt in die Klammern von get_price.", "Ore is called Item.ORE. That goes inside the brackets of get_price.")],
        "for i in range(10):\n    print(get_price(Item.ORE))\n    wait(5)",
        [P("get_price", ("get_price(): der aktuelle Preis", "get_price(): the current price"),
           ("Sagt dir, wie viele Münzen ein Stück gerade bringt. Der Preis steigt und fällt wie eine Welle.", "Tells you how many coins one piece currently gets you. The price goes up and down like a wave."),
           ("get_price(Item.‹ROHSTOFF›)", "get_price(Item.‹RESOURCE›)"),
           ("Erz bringt im Durchschnitt 0.01 Münzen, also eine Münze für 100 Stück. Mal ist es mehr, mal weniger. Jede Ware hat ihre eigene Welle.",
            "On average ore gets you 0.01 coins, which is one coin per 100 pieces. Sometimes it is more, sometimes less. Every item has its own wave."),
           ("Was kostet der Diesel heute im Hafen?", "How much is diesel in the harbour today?"))],
        [("for i in range(10):", "Zehnmal nachsehen.", "Check ten times."), ("print(get_price(Item.ORE))", "Schau zu, wie die Zahl steigt und fällt.", "Watch the number rise and fall.")],
        MARKET, names=("get_price", "print"), looped=("get_price", "wait")),
    Mission(
        "first_sale",
        ("Dein erster Verkauf", "Your first sale"),
        ("Das erste Schiff nimmt Ladung auf. Verkaufe 1000 Erz und lass dir anzeigen, wie viele Münzen du dafür bekommen hast.", "The first ship is taking on cargo. Sell 1000 ore "
                                                                                               "and show how many coins you got for it."),
        [("Das Verkaufen kommt in die Klammern von print(), denn es antwortet mit den Münzen.", "The selling goes inside the brackets of print(), because it answers with the coins."), ("Der Befehl braucht zwei Angaben: was und wie viel. Die 1000 schreibst du ohne Punkt.", "The command needs two values: what and how much. Write 1000 without a comma.")],
        "print(sell(Item.ORE, 1000))",
        [P("sell", ("sell(): verkaufen", "sell(): sell something"),
           ("Verkauft deine Rohstoffe an Schiffe über dir. Die Antwort ist die Zahl der Münzen, die du bekommen hast.", "Sells your resources to ships above you. The answer is the number of coins you got."),
           ("sell(Item.‹ROHSTOFF›, ‹Menge›)", "sell(Item.‹RESOURCE›, ‹amount›)"),
           ("Hast du nicht so viel, passiert nichts, und die Antwort ist 0. Große Zahlen schreibst du in Python ohne Punkt dazwischen. Jeder Verkauf drückt den Preis ein wenig, danach erholt er sich wieder.",
            "If you don't have that much, nothing happens and the answer is 0. In Python, write big numbers without a separator. Every sale pushes the price down a little, then it recovers."),
           ("Verkauf 12 Fische und sag mir, was du eingenommen hast.", "Sell 12 fish and tell me what you earned."))],
        [("print(sell(Item.ORE, 1000))", "Je nach Preis ungefähr 4 bis 16 Münzen.", "About 4 to 16 coins, depending on the price.")],
        MARKET, names=("sell", "print")),
    Mission(
        "sell",
        ("Verkaufe zum guten Preis", "Sell at a good price"),
        ("Nicht jedes Schiff zahlt gut. Lass dein Programm ohne Ende auf den Preis schauen und nur dann 1000 Erz verkaufen, wenn er über dem "
         "Durchschnitt von 0.01 liegt. Kommazahlen schreibt Python mit Punkt.",
         "Not every ship pays well. Let your program watch the price forever and only sell 1000 ore when it is above the average of 0.01."),
        [("Eine Endlosschleife, darin ein if mit einem Vergleich und danach eine kurze Pause.", "An endless loop, inside it an if with a comparison, followed by a short break."), ("Den Durchschnitt schreibst du mit Punkt: 0.01. Die Pause steht nicht im if, sondern darunter, sonst rennt dein Programm im Kreis.",
          "The average is 0.01. The break does not go inside the if but below it, otherwise your program runs in circles.")],
        "while True:\n    if get_price(Item.ORE) > 0.01:\n        sell(Item.ORE, 1000)\n    wait(1)",
        [P("", ("Auf den richtigen Moment warten", "Waiting for the right moment"),
           ("Ein Programm wird nie ungeduldig. Es kann jede Sekunde nachsehen und genau dann handeln, wenn es sich lohnt.", "A program never gets impatient. It can check every second and act exactly when it is worth it."),
           ("while True:\n    if ‹Preis› > ‹Durchschnitt›:\n        ‹verkaufen›\n    ‹kurz warten›", "while True:\n    if ‹price› > ‹average›:\n        ‹sell›\n    ‹wait a moment›"),
           ("Verkauf nicht alles auf einmal, denn dann fällt der Preis. Lieber öfter eine kleine Menge, solange er gut ist.", "Don't sell everything at once, because then the price drops. Better sell a small amount more often while it is good."),
           ("Horch jeden Tag auf den Handelsfunk. Verkauf nur, wenn jemand gut zahlt.", "Listen to the trade radio every day. Only sell if "
                                                                                           "somebody pays well."))],
        [("while True:", "Immer weiter beobachten.", "Keep watching."), ("if get_price(Item.ORE) > 0.01:", "Besser als der Durchschnitt?", "Better than average?"), ("sell(Item.ORE, 1000)", "Dann eine kleine Menge verkaufen.", "Then sell a small amount."), ("wait(1)", "Kurz warten, damit sich der Preis bewegt.", "Wait a moment so that the price can move.")],
        MARKET, looped=("get_price", "sell", "wait"), forms=("if", "compare")),
    Mission(
        "profit",
        ("Handle mit mehreren Waren", "Trade in several goods"),
        ("Mit Erz allein wird die Station nie fertig. Verkaufe abwechselnd mehrere Waren, jede nur zum guten Preis, und füll den Balken.", "With ore "
                                                                                                                                    "alone the "
                                                                                                                                    "station will "
                                                                                                                                    "never be "
                                                                                                                                    "finished. "
                                                                                                                                    "Take turns "
                                                                                                                                    "selling "
                                                                                                                                    "several "
                                                                                                                                    "goods, each "
                                                                                                                                    "only at a "
                                                                                                                                    "good price, "
                                                                                                                                    "and fill the "
                                                                                                                                    "bar."),
        [("Jede Ware hat ihre eigene Welle. Ist eine gerade billig, ist eine andere oft teuer. Prüf also alle der Reihe nach.", "Every item has its own wave. When one is cheap, another is often expensive. So check all of them in turn."),
         ("Leg eine Liste an. Jeder Eintrag hat drei Teile: die Ware, ihr Durchschnittspreis und wie viel du auf einmal verkaufst. In der for-Zeile stehen dann drei Namen.",
          "Create a list. Every entry has three parts: the item, its average price and how much you sell at once. The for line then has three names."),
         ("Durchschnittlich bringen: Erz 0.01, Kristalle 0.002, Daten 0.3 und Perlen 0.5. Nimm jeweils eine Menge, die ungefähr 100 Münzen wert ist.",
          "On average you get: ore 0.01, crystals 0.002, data 0.3 and pearls 0.5. For each, use an amount that is worth about 100 coins.")],
        "GOODS = [\n    (Item.ORE, 0.01, 10000),\n    (Item.CRYSTAL, 0.002, 50000),\n    (Item.DATA, 0.3, 300),\n]\n\nwhile True:\n    for item, price, amount in GOODS:\n"
        "        if get_price(item) > price:\n            sell(item, amount)\n    wait(1)",
        [P("", ("Daten vom Programm trennen", "Keeping data apart from the program"),
           ("Du könntest für jede Ware ein eigenes if schreiben. Besser: Alles, was sich unterscheidet, kommt in eine Liste, und das Programm bleibt kurz.",
            "You could write a separate if for every item. Better: put everything that differs into a list, and the program stays short."),
           ("‹LISTE› = [\n    (‹Ware›, ‹Preis›, ‹Menge›),\n    (‹andere Ware›, ‹Preis›, ‹Menge›),\n]\n\nfor ‹ware›, ‹preis›, ‹menge› in ‹LISTE›:\n    ‹für jede Ware dasselbe tun›",
            "‹LIST› = [\n    (‹item›, ‹price›, ‹amount›),\n    (‹other item›, ‹price›, ‹amount›),\n]\n\nfor ‹item›, ‹price›, ‹amount› in ‹LIST›:\n    ‹do the same for every item›"),
           ("Das ist dieselbe Idee wie bei deinem Einkaufszettel. Immer wenn du merkst, dass du fast dieselben Zeilen mehrmals schreibst, hilft eine Liste mit einer Schleife.",
            "It is the same idea as your shopping list. Whenever you notice that you are writing almost the same lines several times, a list with a loop helps."),
           ("Eine Seekarte, drei Reiseziele.", "One sea chart, three destinations."))],
        [("GOODS = [", "Alles, was sich von Ware zu Ware unterscheidet.", "Everything that differs from item to item."), ("for item, price, amount in GOODS:", "Jede Ware kommt der Reihe nach dran.", "Every item gets its turn."), ("if get_price(item) > price:", "Besser als ihr eigener Durchschnitt?", "Better than its own average?")],
        MARKET, rate={"coin": 250}),
    Mission(
        "workshop",
        ("Kaufe die Werkstatt", "Buy the workshop"),
        ("Adas Werkbank wartet seit sechzig Jahren. In der Werkstatt werden aus deinen Rohstoffen Teile für die Tiefseestation.", "Ada’s workbench has been waiting for sixty years. The workshop turns "
                                                                         "your resources into parts for the deep-sea station."),
        [("Dein großes Programm kann jetzt Perlen und Münzen besorgen. Es fehlt nur noch der Einkaufszettel mit Upgrade.WORKSHOP.",
          "Your big program can now get pearls and coins. Only the shopping list with Upgrade.WORKSHOP is missing."),
         ("Die zweite Stufe der Muschelbank verdoppelt die Perlen und lohnt sich schnell.", "Level two of the mussel bed doubles the pearls and quickly pays off.")],
        SOLUTIONS["workshop"],
        [P("", ("Dein Programm wächst mit", "Your program grows with you"),
           ("Zwei neue Rohstoffe, zwei neue Zeilen beim Besorgen. Weil alles sauber in Befehle zerlegt ist, musst du am Rest nichts ändern.",
            "Two new resources, two new cases for getting things. Because everything is neatly split into commands, you don't have to change the rest."),
           None,
           ("Das ist der Lohn für die vielen kleinen Befehle: Jeder ist einzeln erprobt, und zusammen schaffen sie etwas Großes.", "That is the reward for all those small commands: each one has been tested on its own, and together they achieve something big."),
           ("Ein neuer Raum im Boot, aber der Rumpf bleibt.", "A new room in the boat, but the hull stays."))],
        NOTES["workshop"],
        MARKET, upgrade="workshop"),
    # --------------------------------------------------------------------- Werkstatt
    Mission(
        "first_part",
        ("Baue ein Teil", "Build a part"),
        ("Klein anfangen, sagt Ada. Stell in der Werkstatt eine Legierung her. Dafür brauchst du 150 Erz und 100 Knollen.", "Start small, says Ada. Make one alloy in the "
                                                                                                  "workshop. You need 150 ore and 100 nodules for "
                                                                                                  "it."),
        [("Eine einzige Zeile reicht.", "A single line is enough."), ("Der Befehl braucht zwei Angaben: Item.ALLOY und die 1.", "The command needs two values: Item.ALLOY and the 1.")],
        "craft(Item.ALLOY, 1)",
        [P("craft", ("craft(): bauen", "craft(): put it together"),
           ("Baut aus Rohstoffen oder Teilen etwas Fertiges. Das dauert pro Stück einen Moment.", "Builds something finished from resources or parts. It takes a moment per piece."),
           ("craft(Item.‹WARE›, ‹Menge›)", "craft(Item.‹PRODUCT›, ‹amount›)"),
           ("Legierungen heißen Item.ALLOY. Fehlt etwas, passiert nichts, und die Antwort ist False.", "Alloys are called Item.ALLOY. If something is missing, nothing happens and the answer is False."),
           ("Bau mir eine Koje.", "Build me a bunk."))],
        [("craft(Item.ALLOY, 1)", "Verbraucht 150 Erz und 100 Knollen.", "Uses 150 ore and 100 nodules.")],
        WORKSHOP, names=("craft",)),
    Mission(
        "recipe",
        ("Lies einen Bauplan", "Read a recipe"),
        ("Erst der Plan, dann der Schraubenschlüssel: Lass dir anzeigen, welche Teile man für einen Motor braucht und wie viele davon.", "First the plan, then the spanner: show which parts "
                                                                                             "you need for an engine and how many of each."),
        [("Das ist dieselbe Schleife wie beim Nachschlagen der Kosten für die Flotte.", "It is the same loop as for looking up the cost of the fleet."), ("Statt get_cost nimmst du get_recipe, und in die Klammern kommt Item.ENGINE.", "Instead of get_cost use get_recipe, and Item.ENGINE goes inside the brackets.")],
        "for part, amount in get_recipe(Item.ENGINE).items():\n    print(part, amount)",
        [P("get_recipe", ("get_recipe(): der Bauplan", "get_recipe(): the recipe"),
           ("Schlägt nach, welche Teile du brauchst und wie viele davon. Die Antwort ist wieder eine kleine Tabelle.", "Looks up which parts you need and how many of each. The answer is a small table again."),
           ("for ‹teil›, ‹menge› in get_recipe(Item.‹WARE›).items():\n    ‹für jedes Teil›", "for ‹part›, ‹amount› in get_recipe(Item.‹PRODUCT›).items():\n    ‹for every part›"),
           ("Ein Motor braucht Legierungen und Schaltkreise, und die haben selbst einen Bauplan. Nur Rohstoffe wie Erz haben keinen, dort kommt None.",
            "An engine needs alloys and circuits, and those have recipes of their own. Only raw materials like ore have none, there you get None."),
           ("Was steht auf der Materialliste?", "What is on the list of materials?"))],
        [("for part, amount in get_recipe(Item.ENGINE).items():", "Jede Runde ein Teil und seine Anzahl.", "One part and its number per round.")],
        WORKSHOP, names=("get_recipe", "items", "print"), forms=("pairs",)),
    Mission(
        "engine",
        ("Baue einen Motor", "Build an engine"),
        ("Ein Motor besteht aus Teilen, die selbst einen Bauplan haben. Schreib einen Befehl, der alles Fehlende selbst herstellt, und bau damit einen Motor. Im Lager brauchst du dafür mindestens 400 Erz, 200 Knollen, 30 Daten und 20 Perlen.",
         "An engine consists of parts that have recipes of their own. Write a command that makes everything that is missing by itself, and use it to build an engine. You need at least 400 ore, 200 nodules, 30 data and 20 pearls in stock for it."),
        [("Denk an den Countdown: Ein Befehl darf sich selbst aufrufen. Um einen Motor zu bauen, ruft er sich für jedes Teil auf, das noch fehlt.",
          "Remember the countdown: a command may call itself. To build an engine, it calls itself for every part that is still missing."),
         ("Geh den Bauplan durch. Solange von einem Teil weniger da ist als gebraucht wird, stell eins davon her. Danach baust du das Ganze zusammen.",
          "Go through the recipe. As long as there is less of a part than needed, make one of it. Then put the whole thing together."),
         ("Rohstoffe wie Erz und Perlen haben keinen Bauplan. Du brauchst davon vorher genug: 400 Erz, 200 Knollen, 30 Daten und 20 Perlen.",
          "Raw materials like ore and pearls have no recipe. You need enough of them beforehand: 400 ore, 200 nodules, 30 data and 20 pearls.")],
        "def make(item):\n    for part, amount in get_recipe(item).items():\n        while count(part) < amount:\n            make(part)\n    craft(item, 1)\n\nmake(Item.ENGINE)",
        [P("", ("Wenn Teile aus Teilen bestehen", "When parts are made of parts"),
           ("Der Motor braucht Schaltkreise, die Schaltkreise brauchen Daten und Erz. Du müsstest das alles auswendig wissen. Oder du schreibst einen Befehl, der es nachschlägt.",
            "The engine needs circuits, the circuits need data and ore. You would have to know all of that by heart. Or you write a command that looks it up."),
           ("def ‹herstellen›(‹was›):\n    for ‹teil›, ‹menge› in ‹Bauplan›:\n        while ‹davon ist zu wenig da›:\n            ‹herstellen›(‹teil›)\n    ‹zusammenbauen›", "def ‹make›(‹what›):\n    for ‹part›, ‹amount› in ‹recipe›:\n        while ‹there is too little of it›:\n            ‹make›(‹part›)\n    ‹put it together›"),
           ("Beschreib nur einen einzigen Schritt richtig: Was fehlt, herstellen, dann zusammenbauen. Den Rest erledigt der Befehl, indem er sich selbst aufruft. Er endet bei den Rohstoffen, sofern davon genug da ist.",
            "Just describe a single step correctly: make what is missing, then put it together. The command does the rest by calling itself. It ends at the raw materials, as long as there are enough of them."),
           ("Ein Floß: Fehlt ein Seil, knüpf eins. Fehlt dafür Garn, dreh welches.", "A raft: if a rope is missing, make one. If there is no yarn for "
                                                                                "it, spin some."))],
        [("def make(item):", "Stellt ein Stück von irgendetwas her.", "Makes one piece of anything."), ("for part, amount in get_recipe(item).items():", "Was gehört alles dazu?", "What does it take?"),
         ("while count(part) < amount:", "Fehlt davon etwas?", "Is some of it missing?"), ("make(part)", "Dann erst das Teil herstellen, mit demselben Befehl.", "Then make the part first, with the same command."), ("craft(item, 1)", "Jetzt ist alles da.", "Now everything is there."),
         ("make(Item.ENGINE)", "Ein Aufruf, und alles Weitere passiert von allein.", "One call, and everything else happens by itself.")],
        WORKSHOP, proof=lambda w: w.total["engine"] >= 1),
    Mission(
        "station",
        ("Baue die Tiefseestation", "Build the deep-sea station"),
        ("Sechzig Jahre lang war sie nur eine Zeichnung. Dein neues Zuhause auf dem Meeresgrund braucht 6 Module und viele Vorräte.", "For sixty years it was only a drawing. Your new home on "
                                                                                       "the seabed needs 6 modules and plenty of supplies."),
        [("Dein großes Programm kann alles besorgen, was die Station braucht. Es fehlt nur noch der letzte Einkaufszettel mit Upgrade.STATION am Ende.",
          "Your big program can get everything the station needs. Only the last shopping list is missing, with Upgrade.STATION at the end."),
         ("Davor lohnen sich ein paar Verbesserungen: „Tempo“, „Bohrer“, „Scheinwerfer“ und je eine zweite Stufe für Handelsfunk und Werkstatt.",
          "A few improvements before that pay off: “Speed”, “Drill”, “Floodlights” and a second level each for the trade radio and the workshop.")],
        SOLUTIONS["station"],
        [P("", ("Das letzte große Ziel", "The last big goal"),
           ("Die Station besteht aus Modulen. Ein Modul heißt Item.MODULE und hat einen Bauplan, in dem auch Motoren stecken. Neue Befehle brauchst du nicht mehr.",
            "The station is made of modules. A module is called Item.MODULE and has a recipe that includes engines. You don't need any new commands."),
           None,
           ("Denk daran, wo du angefangen hast: bei einem einzigen collect(). Jetzt schreibst du ein Programm, das ganz allein eine Tiefseestation baut. Lass es laufen, schau zu, und verbessere, was dich stört.",
            "Remember where you started: with a single collect(). Now you are writing a program that builds a deep-sea station all by itself. Let it run, watch, and improve whatever bothers you."),
           ("Alles, was in diesem Logbuch steht, in einem einzigen Programm.", "Everything in this logbook, in a single program."))],
        NOTES["station"],
        PLANNING, upgrade="station"),
]
