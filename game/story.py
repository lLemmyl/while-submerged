"""Die Geschichte: ein kurzer Logbuch-Eintrag am Anfang jedes Abschnitts und der Schluss jedes Kapitels.

Der Eintrag steht als erste Seite im Fenster „Erklärung“ und später unter „Alle Missionen“. Er erzählt nur. Eine Aufgabe oder
etwas zum Programmieren darf nie nur hier stehen, denn man kann die Geschichte abschalten. Höchstens drei, vier Sätze.
Nichts verraten, was erst später kommt, und die Spielerin oder den Spieler nie mit einem Geschlecht ansprechen.
"""
from .lang import pick

# Die Tuschezeichnung zu jedem Eintrag, Bilder in web/drawings. Sie zeigt, wovon er erzählt
PICTURES = {
    "first_run": "drone", "first_move": "boat", "ask": "porthole", "first_drill": "plans", "edge": "posts", "first_crystal": "crystal", "counting": "lantern", "part_nodules": "yard",
    "first_signal": "buoy", "ping": "sonar", "directions": "tank", "second_drone": "fleet", "radio_2": "antenna", "cut": "window", "radio_3": "book", "places": "tanks",
    "mussel_bed": "mussel", "own_file": "shelf", "trade": "cargo", "ask_name": "drone", "part_pearls": "oldbench", "first_part": "bench", "blueprint": "board", "part_make": "station",
}

# Erste Mission des Abschnitts -> (Deutsch, Englisch)
STORY = {
    "first_run": (
        "Tag 1. Seit Jahren suche ich die „Meridian“, ein U-Boot, das vor sechzig Jahren in einem Sturm verschwand. Heute, kurz über dem Grund, "
        "fiel bei mir der Strom aus, und mein kleines Boot ist abgesackt. Mir geht es gut, Luft ist genug da, und die Kameraboje schwebt an ihrem Kabel "
        "über mir: Was draußen ist, sehe ich auf dem großen Schirm. Antworten tut dort nur noch die Tauchdrohne, und die versteht bloß eine Sprache: Code.",
        "Day 1. For years I have been looking for the “Meridian”, a submarine that vanished in a storm sixty years ago. Today, just above the seabed, "
        "my power failed and my little boat went down. I am fine, there is enough air, and the camera buoy is floating on its cable above me: the big "
        "screen shows me what is outside. Only the diving drone still answers out there, and it understands just one language: code."),
    "first_move": (
        "Tag 1, abends. Der Antrieb läuft! Im Licht der Drohne sehe ich zum ersten Mal, wo ich gelandet bin. Ganz in der Nähe liegt ein großes "
        "U-Boot, uralt und voller Rost, und dahinter ein Anker, der noch viel älter ist. Sollte ich sie wirklich gefunden haben?",
        "Day 1, evening. The drive works! In the drone’s light I can see for the first time where I have landed. A large submarine is lying close "
        "by, ancient and covered in rust, and behind it an anchor that is far older still. Could I really have found her?"),
    "ask": (
        "Tag 2. Mit der Drohne am alten U-Boot entlanggefahren. Unter dem Rost wird ein Name lesbar: „Meridian“. Sie ist es! Aber hinter einem "
        "Bullauge flackert Licht. Wie kann da nach sechzig Jahren noch Strom sein?",
        "Day 2. Took the drone along the old submarine. A name appears beneath the rust: “Meridian”. It is her! But a light is flickering behind "
        "one of the portholes. How can there still be power after sixty years?"),
    "first_drill": (
        "Tag 3. Neben der Meridian eine Kiste aus dem Sand gezogen, noch fest verschlossen. Darin: ihr Logbuch und Baupläne für Bohrer, sauber "
        "gezeichnet und gut lesbar. Am Rand hat jemand notiert: „Geduld! Erst messen, dann graben.“ Das merke ich mir.",
        "Day 3. Pulled a crate out of the sand beside the Meridian, still tightly sealed. Inside: her logbook and building plans for drills, "
        "neatly drawn and easy to read. Somebody made a note in the margin: “Patience! Measure first, then dig.” I will remember that."),
    "edge": (
        "Tag 5. Schlechte Nachricht: Beim Aufprall ist der Rumpf meines Boots gebrochen, es kommt nie wieder hoch. Gute Nachricht: Die Meridian "
        "ist dicht. Im Licht der neuen Scheinwerfer stehen alte Pfosten in einer geraden Reihe. Ihre Leute haben hier gearbeitet, und es sieht "
        "aus, als wollten sie bleiben.",
        "Day 5. Bad news: the hull of my boat broke when I hit the seabed, it will never rise again. Good news: the Meridian is watertight. In "
        "the light of the new floodlights, old posts stand in a straight row. Her people worked here, and it looks as if they meant to stay."),
    "first_crystal": (
        "Tag 8. In einer Spalte leuchtet etwas: Kristalle. So einer steckt auch in der Lampe hinter dem Bullauge, darum brennt sie noch! Im "
        "Logbuch der Meridian steht dazu nur ein Satz: „Sie wachsen, wenn man ihnen den richtigen Ton vorspielt.“ Unterschrieben: Ada, Technik.",
        "Day 8. Something is glowing in a crevice: crystals. There is one in the lamp behind the porthole, too, that is why it still burns! The "
        "Meridian’s logbook has just one sentence about them: “They grow if you play them the right note.” Signed: Ada, engineering."),
    "counting": (
        "Tag 9. Ich bin umgezogen, in die Meridian. Mit den Kristallen kehrt der Strom in sie zurück: Die Luftpumpe brummt wieder, eine Lampe geht an, dann noch eine. "
        "Das Kabel der Kameraboje passt sogar an Adas alten Schirm, und darauf steht jetzt der große Felsbogen. Wenn ich das ganze Gebiet nutze, reicht es vielleicht bald für mehr als Licht.",
        "Day 9. I have moved into the Meridian. The crystals bring the power back to her: the air pump is humming again, one lamp comes on, then another. "
        "The cable of the camera buoy even fits Ada’s old screen, and it now shows the great rock arch. If I use the whole area, there may soon be enough for more than light."),
    "part_nodules": (
        "Tag 12. In Adas Unterlagen liegt der Plan für eine Funkboje. Damit könnte ich nach oben rufen! Mein kleines Boot fährt nie wieder, also "
        "zerlege ich es: Seine Tauchtanks sollen die Boje tragen. Den Rest sammelt die Drohne, während ich nachdenke.",
        "Day 12. Among Ada’s papers is the plan for a radio buoy. With it I could call the surface! My little boat will never sail again, so I am "
        "taking it apart: its diving tanks shall carry the buoy. The drone gathers the rest while I think."),
    "first_signal": (
        "Tag 15. Die Boje hängt jetzt an der alten Funkschüssel. Es rauscht, dann eine Stimme: „Hier Leitstelle. Ist da unten jemand?“ Sofort ist die Verbindung wieder weg. Nur kurze Rätsel "
        "kommen noch durch. Jede richtige Antwort sagt der Leitstelle: Ich bin da, und ich denke mit.",
        "Day 15. The buoy is now connected to the old radio dish. Static, then a voice: “This is control. Is anybody down there?” The connection drops right away. Only short puzzles still get "
        "through. Every correct answer tells control: I am here, and I am thinking."),
    "ping": (
        "Tag 18. Die Leitstelle hat in alten Akten nachgesehen. Die Meridian sollte hier die erste Station am Meeresgrund bauen, dann kam der "
        "Sturm. Alle an Bord wurden gerettet, nur den Platz hat niemand aufgeschrieben. Mir ist ein Stein vom Herzen gefallen. Ihre Ausrüstung "
        "liegt noch hier, und mit dem Sonar kann ich sie finden.",
        "Day 18. Control has looked through old files. The Meridian was meant to build the first station on the seabed here, then the storm came. "
        "Everyone on board was rescued, but nobody wrote down the place. What a relief. Their equipment is still down here, and with the sonar I "
        "can find it."),
    "directions": (
        "Tag 21. Besonderer Fund: eine Blechdose mit einer Zeichnung darin. Sie zeigt Tanks, die man mit Luft füllt, bis sie ein ganzes U-Boot "
        "nach oben tragen. Die alten sind im Sturm gerissen. Aber neue kann ich bauen. Dann bringt mich die Meridian nach Hause.",
        "Day 21. A special find: a tin with a drawing inside. It shows tanks that you fill with air until they carry a whole submarine to the "
        "surface. The old ones cracked in the storm. But I can build new ones. Then the Meridian will take me home."),
    "second_drone": (
        "Tag 24. Im Bauch der Meridian standen noch Drohnen, ordentlich aufgereiht. Ada hat sie gebaut, aber ihnen fehlte, was meine hat: ein "
        "Programm. Den ganzen Tag geschraubt, jetzt laufen sie. Zum ersten Mal, seit ich hier bin, arbeitet meine Drohne nicht mehr allein.",
        "Day 24. There were more drones inside the Meridian, lined up neatly. Ada built them, but they lacked what mine has: a program. Spent all "
        "day on them, and now they are running. For the first time since I arrived, my drone is no longer working alone."),
    "radio_2": (
        "Tag 26. Am verlassenen Bohrturm brennt noch immer eine Lampe, und auch die Verbindung nach oben wird besser. „Wir schicken dir schwerere Aufgaben“, sagt die Leitstelle. „Bei den leichten bist du uns "
        "zu schnell.“ Man hört, dass da oben jemand lächelt.",
        "Day 26. A lamp is still burning on the abandoned drilling rig, and the connection to the surface is getting better, too. “We will send you harder tasks,” says control. “You are too fast with the easy "
        "ones.” You can hear somebody smiling up there."),
    "cut": (
        "Tag 29. Zwischen zwei Rätseln fragt die Leitstelle: „Was willst du als Erstes tun, wenn du wieder oben bist?“ Ich habe durch das Bullauge "
        "auf meine Drohnen geschaut und auf das alte Wasserflugzeug im blauen Licht. Die Antwort fiel mir schwerer, als ich dachte.",
        "Day 29. Between two puzzles control asks: “What will you do first when you are back up here?” I looked through the porthole at my drones "
        "and at the old seaplane in the blue light. The answer was harder than I thought."),
    "radio_3": (
        "Tag 31. Adas letzten Eintrag gefunden: „Die Tanks sind gerissen, und für neue fehlt uns das Material. Morgen holt uns eine Taucherglocke "
        "ab. Die Meridian muss hierbleiben, und unsere Station bleibt ein Traum. Wer das findet: Bring beides zu Ende.“ Die Seite liegt jetzt "
        "vorn in diesem Buch.",
        "Day 31. Found Ada’s last entry: “The tanks are cracked, and we lack the material for new ones. Tomorrow a diving bell will fetch us. The "
        "Meridian has to stay here, and our station remains a dream. Whoever finds this: finish them both.” I now keep the page at the front of "
        "this book."),
    "places": (
        "Tag 35. Die neuen Tanks sitzen am Rumpf der Meridian. Es fehlt noch viel Material, und am meisten fehlen Relikte. „Wir haben ein Schiff "
        "geschickt“, meldet die Leitstelle. „Es wartet genau über dir. So tief tauchen kann es nicht, hoch musst du selbst.“",
        "Day 35. The new tanks are fixed to the Meridian’s hull. She still needs a lot of material, and relics most of all. “We have sent a "
        "ship,” control reports. “It is waiting right above you. It cannot dive that deep, so the way up is yours.”"),
    "mussel_bed": (
        "Zweite Fahrt, Tag 1. Nach zwei Wochen an der Sonne war mir klar: Ich will zurück, und diesmal freiwillig. Also sind wir wieder abgetaucht, "
        "die Meridian und ich, genau an den alten Platz. Adas Station soll endlich gebaut werden. Ihr Garten macht den Anfang: eine Muschelbank.",
        "Second voyage, day 1. After two weeks in the sun I knew: I want to go back, and this time by choice. So we dived again, the Meridian and "
        "I, right to the old spot. It is time to build Ada’s station at last. Its garden comes first: a mussel bed."),
    "own_file": (
        "Zweite Fahrt, Tag 4. Draußen leuchtet das Walskelett, drinnen räume ich auf. In der Meridian hing an jeder Schublade ein Schild: Was man oft braucht, hatte bei Ada einen festen Platz. Mein "
        "Programm ist inzwischen ganz schön lang geworden. Auch meine Befehle verdienen Schubladen.",
        "Second voyage, day 4. Outside the whale skeleton is glowing, inside I am tidying up. Every drawer on the Meridian had a label: Ada kept a fixed place for everything used often. My program has grown "
        "quite long by now. My commands deserve drawers, too."),
    "trade": (
        "Zweite Fahrt, Tag 6. Meine Rettung hat sich herumgesprochen. Forschungsschiffe melden sich und fragen nach Perlen, Kristallen und Erz. "
        "Sie zahlen gut, aber nicht immer gleich viel. Eine Station kostet Geld, also höre ich genau hin.",
        "Second voyage, day 6. Word of my rescue has got around. Research ships are calling and asking for pearls, crystals and ore. They pay "
        "well, but not always the same. A station costs money, so I listen closely."),
    "ask_name": (
        "Zweite Fahrt, Tag 9. Abends ist es still im Boot, nur die Riesenmuschel leuchtet herein. Ich habe mich dabei ertappt, wie ich mit der Drohne rede. Warum soll sie eigentlich "
        "nicht antworten? Und ein Logbuch könnte sie auch selbst führen, dann muss ich nicht alles aufschreiben.",
        "Second voyage, day 9. Evenings on the boat are quiet, with only the giant clam glowing outside. I have caught myself talking to the drone. Why shouldn’t it talk back? And it could "
        "keep a logbook of its own, so that I don’t have to write everything down."),
    "part_pearls": (
        "Zweite Fahrt, Tag 13. Die Bojenkette reicht jetzt bis zum Schiff, und der erste Funkspruch kommt: „Hier ist jemand, der mit dir sprechen will.“ Dann eine ruhige, alte Stimme: „Ada hier. Steht "
        "meine Werkbank noch?“ Ich habe einen Moment gebraucht, bis ich antworten konnte.",
        "Second voyage, day 13. The chain of buoys now reaches the ship, and the first call comes in: “There is somebody here who wants to talk to you.” Then a calm, old voice: “This is Ada. "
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
        "Tag 40. Ein Ruck, und die Meridian löst sich vom Grund. Nach sechzig Jahren bricht sie durch die Wellen. Ich öffne die Luke und rieche zum "
        "ersten Mal seit Langem wieder Wind. Neben uns schaukelt die Drohne im Sonnenlicht, und am Horizont kommt das Schiff.\n\n„Willkommen zurück“, sagt die Leitstelle, „ihr alle "
        "drei.“ Ich habe uns nach Hause gebracht, Zeile für Zeile.",
        "Day 40. A jolt, and the Meridian breaks free from the ground. After sixty years she bursts through the waves. I open the hatch, and for "
        "the first time in ages I can smell the wind. The drone is bobbing beside us in the sunlight, and the ship is coming over the horizon.\n\n“Welcome back,” says control, “all three "
        "of you.” I have brought us home, line by line.")),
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
