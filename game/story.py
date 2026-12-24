"""Die Geschichte: ein kurzer Logbuch-Eintrag am Anfang jedes Abschnitts und der Schluss jedes Kapitels.

Der Eintrag steht als erste Seite im Fenster „Erklärung“ und später unter „Alle Missionen“. Er erzählt nur. Eine Aufgabe oder
etwas zum Programmieren darf nie nur hier stehen, denn man kann die Geschichte abschalten. Höchstens drei, vier Sätze.
Nichts verraten, was erst später kommt, und die Spielerin oder den Spieler nie mit einem Geschlecht ansprechen.
"""
from .lang import pick

# Die Tuschezeichnung zu jedem Eintrag, Bilder in web/drawings. Sie zeigt, wovon er erzählt
PICTURES = {
    "first_run": "drone", "first_move": "boat", "ask": "porthole", "first_drill": "plans", "edge": "posts", "first_crystal": "crystal", "counting": "lantern", "part_nodules": "yard",
    "first_signal": "buoy", "ping": "sonar", "directions": "capsule", "second_drone": "fleet", "radio_2": "antenna", "cut": "window", "radio_3": "book", "places": "hull",
    "mussel_bed": "mussel", "own_file": "shelf", "trade": "cargo", "ask_name": "drone", "part_pearls": "oldbench", "first_part": "bench", "blueprint": "board", "part_make": "station",
}

# Erste Mission des Abschnitts -> (Deutsch, Englisch)
STORY = {
    "first_run": (
        "Tag 1. Stromausfall. Mein Boot ist auf den Meeresgrund gesunken und lässt sich nicht mehr steuern. Mir geht es gut, Luft ist mehr als "
        "genug da. Nur die kleine Tauchdrohne draußen antwortet noch. Sie versteht aber nur eine Sprache: Code.",
        "Day 1. Power failure. My boat has sunk to the seabed and no longer obeys the controls. I am fine, and there is more than enough air. Only "
        "the little diving drone outside still answers. But it understands just one language: code."),
    "first_move": (
        "Tag 1, abends. Der Antrieb läuft! Im Licht der Drohne sehe ich zum ersten Mal, wo ich gelandet bin. Ganz in der Nähe liegt noch ein "
        "U-Boot, uralt und voller Rost. Ich bin also nicht die erste Person hier unten.",
        "Day 1, evening. The drive works! In the drone’s light I can see for the first time where I have landed. Another submarine is lying close "
        "by, ancient and covered in rust. So I am not the first person down here."),
    "ask": (
        "Tag 2. Mit der Drohne am alten U-Boot entlanggefahren. Unter dem Rost wird ein Name lesbar: „Meridian“. Hinter einem Bullauge flackert "
        "Licht. Nach so vielen Jahren hat dort noch etwas Strom.",
        "Day 2. Took the drone along the old submarine. A name appears beneath the rust: “Meridian”. A light is flickering behind one of the "
        "portholes. After all these years, something in there still has power."),
    "first_drill": (
        "Tag 3. Eine Kiste aus der offenen Luke der Meridian geholt. Darin: Baupläne für Bohrer, sauber gezeichnet und noch gut lesbar. Am Rand "
        "hat jemand notiert: „Geduld! Erst messen, dann graben.“ Das merke ich mir.",
        "Day 3. Pulled a crate out of the Meridian’s open hatch. Inside: building plans for drills, neatly drawn and still easy to read. Somebody "
        "made a note in the margin: “Patience! Measure first, then dig.” I will remember that."),
    "edge": (
        "Tag 5. Die neuen Scheinwerfer reichen weiter, als ich gehofft habe. Zwischen den Felsen stehen alte Pfosten in einer geraden Reihe. Die "
        "Leute von der Meridian haben hier gearbeitet. Es sieht aus, als wollten sie bleiben.",
        "Day 5. The new floodlights reach further than I had hoped. Old posts stand between the rocks in a straight row. The people from the "
        "Meridian worked here. It looks as if they meant to stay."),
    "first_crystal": (
        "Tag 8. In einer Spalte leuchtet etwas: Kristalle. Im Logbuch der Meridian steht dazu nur ein Satz: „Sie wachsen, wenn man ihnen den "
        "richtigen Ton vorspielt.“ Unterschrieben: Ada, Technik.",
        "Day 8. Something is glowing in a crevice: crystals. The Meridian’s logbook has just one sentence about them: “They grow if you play them "
        "the right note.” Signed: Ada, engineering."),
    "counting": (
        "Tag 9. Mit den Kristallen kehrt ein wenig Strom ins Boot zurück. Eine Lampe geht an, dann noch eine. Wenn ich das ganze Gebiet nutze, "
        "reicht es vielleicht bald für mehr als Licht.",
        "Day 9. The crystals bring a little power back to the boat. One lamp comes on, then another. If I use the whole area, there may soon be "
        "enough for more than light."),
    "part_nodules": (
        "Tag 12. In Adas Unterlagen liegt der Plan für eine Funkboje. Damit könnte ich nach oben rufen! Sie braucht viel Material. Aber die Drohne "
        "kann ja arbeiten, während ich nachdenke.",
        "Day 12. Among Ada’s papers is the plan for a radio buoy. With it I could call the surface! It takes a lot of material. But the drone can "
        "work while I think."),
    "first_signal": (
        "Tag 15. Es rauscht, dann eine Stimme: „Hier Leitstelle. Ist da unten jemand?“ Sofort ist die Verbindung wieder weg. Nur kurze Rätsel "
        "kommen noch durch. Jede richtige Antwort sagt der Leitstelle: Ich bin da, und ich denke mit.",
        "Day 15. Static, then a voice: “This is control. Is anybody down there?” The connection drops right away. Only short puzzles still get "
        "through. Every correct answer tells control: I am here, and I am thinking."),
    "ping": (
        "Tag 18. Die Leitstelle hat in alten Akten nachgesehen. Die Meridian verschwand vor sechzig Jahren, aber alle an Bord wurden gerettet. Mir "
        "ist ein Stein vom Herzen gefallen. Ihre Ausrüstung liegt noch hier. Mit dem Sonar kann ich sie finden.",
        "Day 18. Control has looked through old files. The Meridian disappeared sixty years ago, but everyone on board was rescued. What a relief. "
        "Their equipment is still down here. With the sonar I can find it."),
    "directions": (
        "Tag 21. Besonderer Fund: eine Blechdose mit einer Zeichnung darin. Sie zeigt eine Kapsel, die von allein nach oben steigt. So sind die "
        "Leute von der Meridian also entkommen. Und so komme auch ich nach Hause.",
        "Day 21. A special find: a tin with a drawing inside. It shows a capsule that rises to the surface by itself. So that is how the people "
        "from the Meridian escaped. And that is how I will get home, too."),
    "second_drone": (
        "Tag 24. Im Bauch der Meridian standen noch Drohnen, ordentlich aufgereiht. Den ganzen Tag geschraubt, jetzt laufen sie wieder. Zum ersten "
        "Mal, seit ich hier bin, arbeitet meine Drohne nicht mehr allein.",
        "Day 24. There were more drones inside the Meridian, lined up neatly. Spent all day on them, and now they are running again. For the first "
        "time since I arrived, my drone is no longer working alone."),
    "radio_2": (
        "Tag 26. Die Verbindung nach oben wird besser. „Wir schicken dir schwerere Aufgaben“, sagt die Leitstelle. „Bei den leichten bist du uns "
        "zu schnell.“ Man hört, dass da oben jemand lächelt.",
        "Day 26. The connection to the surface is getting better. “We will send you harder tasks,” says control. “You are too fast with the easy "
        "ones.” You can hear somebody smiling up there."),
    "cut": (
        "Tag 29. Zwischen zwei Rätseln fragt die Leitstelle: „Was willst du als Erstes tun, wenn du wieder oben bist?“ Ich habe durch das Bullauge "
        "auf meine Drohnen im blauen Licht geschaut. Die Antwort fiel mir schwerer, als ich dachte.",
        "Day 29. Between two puzzles control asks: “What will you do first when you are back up here?” I looked through the porthole at my drones "
        "in the blue light. The answer was harder than I thought."),
    "radio_3": (
        "Tag 31. Adas letzten Eintrag gefunden: „Die Kapsel ist fertig. Wir müssen gehen, aber unsere Station bleibt ein Traum. Wer das hier "
        "findet: Bau sie zu Ende.“ Die Seite liegt jetzt vorn in diesem Buch.",
        "Day 31. Found Ada’s last entry: “The capsule is ready. We have to leave, and our station remains a dream. Whoever finds this: finish it.” "
        "I now keep the page at the front of this book."),
    "places": (
        "Tag 35. Die Hülle meiner Kapsel steht. Es fehlt noch viel Material, und am meisten fehlen Relikte. „Wir haben ein Schiff geschickt“, "
        "meldet die Leitstelle. „Es wartet genau über dir.“",
        "Day 35. The hull of my capsule is standing. It still needs a lot of material, and relics most of all. “We have sent a ship,” control "
        "reports. “It is waiting right above you.”"),
    "mussel_bed": (
        "Zweite Fahrt, Tag 1. Nach zwei Wochen an der Sonne war mir klar: Ich will zurück, und diesmal freiwillig. Das Boot ist repariert, Adas "
        "Pläne sind an Bord. Die Station soll endlich gebaut werden. Ihr Garten macht den Anfang: eine Muschelbank.",
        "Second voyage, day 1. After two weeks in the sun I knew: I want to go back, and this time by choice. The boat is repaired, and Ada’s "
        "plans are on board. It is time to build the station at last. Its garden comes first: a mussel bed."),
    "own_file": (
        "Zweite Fahrt, Tag 4. In der Meridian hing an jeder Schublade ein Schild: Was man oft braucht, hatte bei Ada einen festen Platz. Mein "
        "Programm ist inzwischen ganz schön lang geworden. Auch meine Befehle verdienen Schubladen.",
        "Second voyage, day 4. Every drawer on the Meridian had a label: Ada kept a fixed place for everything used often. My program has grown "
        "quite long by now. My commands deserve drawers, too."),
    "trade": (
        "Zweite Fahrt, Tag 6. Meine Rettung hat sich herumgesprochen. Forschungsschiffe melden sich und fragen nach Perlen, Kristallen und Erz. "
        "Sie zahlen gut, aber nicht immer gleich viel. Eine Station kostet Geld, also höre ich genau hin.",
        "Second voyage, day 6. Word of my rescue has got around. Research ships are calling and asking for pearls, crystals and ore. They pay "
        "well, but not always the same. A station costs money, so I listen closely."),
    "ask_name": (
        "Zweite Fahrt, Tag 9. Abends ist es still im Boot. Ich habe mich dabei ertappt, wie ich mit der Drohne rede. Warum soll sie eigentlich "
        "nicht antworten? Und ein Logbuch könnte sie auch selbst führen, dann muss ich nicht alles aufschreiben.",
        "Second voyage, day 9. Evenings on the boat are quiet. I have caught myself talking to the drone. Why shouldn’t it talk back? And it could "
        "keep a logbook of its own, so that I don’t have to write everything down."),
    "part_pearls": (
        "Zweite Fahrt, Tag 13. Funkspruch von oben: „Hier ist jemand, der mit dir sprechen will.“ Dann eine ruhige, alte Stimme: „Ada hier. Steht "
        "meine Werkbank noch?“ Ich habe einen Moment gebraucht, bis ich antworten konnte.",
        "Second voyage, day 13. A call from the surface: “There is somebody here who wants to talk to you.” Then a calm, old voice: “This is Ada. "
        "Is my workbench still standing?” It took me a moment before I could answer."),
    "first_part": (
        "Zweite Fahrt, Tag 16. Adas Werkbank steht noch, und seit heute läuft sie wieder. „Fang klein an“, sagt sie über Funk. „Eine Station ist "
        "auch nur ein Teil, das aus anderen Teilen besteht.“",
        "Second voyage, day 16. Ada’s workbench is still standing, and since today it is running again. “Start small,” she says over the radio. “A "
        "station is just a part made of other parts.”"),
    "blueprint": (
        "Zweite Fahrt, Tag 20. Ada möchte sehen, was ich kann. „Meine Pläne kennst du jetzt alle“, sagt sie. „Zeichne mal selbst einen.“ Es klingt "
        "wie eine Prüfung. Eigentlich ist es ein Geschenk.",
        "Second voyage, day 20. Ada wants to see what I can do. “You know all of my plans by now,” she says. “Draw one yourself.” It sounds like a "
        "test. Really, it is a gift."),
    "part_make": (
        "Zweite Fahrt, Tag 24. Der Platz für die Station ist frei geräumt, gleich neben der Meridian. Oben auf dem Schiff hören alle mit, auch "
        "Ada. Ich habe mit einem einzigen Befehl angefangen. Jetzt zeige ich, was daraus geworden ist.",
        "Second voyage, day 24. The site for the station has been cleared, right next to the Meridian. Up on the ship everybody is listening, and "
        "so is Ada. I began with a single command. Now I will show what has become of it."),
}

# Kauf, mit dem ein Kapitel endet -> (Kapitel, Überschrift, Text)
ENDINGS = {
    "surface": (("Kapitel 1 geschafft", "Chapter 1 complete"), ("Aufgetaucht!", "Surfaced!"), (
        "Tag 40. Die Kapsel bricht durch die Wellen. Ich öffne die Luke, und zum ersten Mal seit Langem rieche ich Wind. Neben mir schaukelt die "
        "Drohne im Sonnenlicht.\n\n„Willkommen zurück“, sagt die Leitstelle. Ich habe mich selbst gerettet, Zeile für Zeile.",
        "Day 40. The capsule breaks through the waves. I open the hatch, and for the first time in ages I can smell the wind. The drone is bobbing "
        "beside me in the sunlight.\n\n“Welcome back,” says control. I have rescued myself, line by line.")),
    "station": (("Kapitel 2 geschafft", "Chapter 2 complete"), ("Die Station steht!", "The station is built!"), (
        "Zweite Fahrt, letzter Eintrag. Hinter den runden Fenstern geht Licht an, eins nach dem anderen. Sechzig Jahre lang war diese Station nur "
        "eine Zeichnung.\n\n„Sie ist schöner als auf meinem Papier“, sagt Ada leise. Dann lacht sie: „Und jetzt mach mir einen Tee. Ich komme "
        "runter.“",
        "Second voyage, last entry. Lights come on behind the round windows, one after another. For sixty years this station was only a "
        "drawing.\n\n“It is more beautiful than on my paper,” Ada says quietly. Then she laughs: “Now put the kettle on. I am coming down.”")),
}


def entry(key):
    return pick(STORY[key]) if key in STORY else None


def endings():
    return {key: [pick(part) for part in parts] for key, parts in ENDINGS.items()}
