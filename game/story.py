"""Die Geschichte: ein kurzer Logbuch-Eintrag am Anfang jedes Abschnitts und der Schluss jedes Kapitels.

Der Eintrag steht als erste Seite im Fenster „Erklärung“ und später unter „Alle Missionen“. Er erzählt nur. Eine Aufgabe oder
etwas zum Programmieren darf nie nur hier stehen, denn man kann die Geschichte abschalten. Höchstens drei, vier Sätze.
Nichts verraten, was erst später kommt, und die Spielerin oder den Spieler nie mit einem Geschlecht ansprechen.
"""
from .lang import pick

# Erste Mission des Abschnitts -> (Deutsch, Englisch)
STORY = {
    "first_run": (
        "Stromausfall. Dein Boot ist auf den Meeresgrund gesunken und lässt sich nicht mehr steuern. Dir geht es gut, und Luft gibt es mehr als genug. "
        "Nur die kleine Tauchdrohne draußen antwortet noch. Sie versteht aber nur eine Sprache: Code.",
        "Power failure. Your boat has sunk to the seabed and no longer obeys the controls. You are fine, and there is more than enough air. "
        "Only the little diving drone outside still answers. But it understands just one language: code."),
    "first_move": (
        "Der Antrieb läuft! Im Licht der Drohne siehst du zum ersten Mal, wo du gelandet bist. Ganz in der Nähe liegt noch ein U-Boot. "
        "Es ist uralt und voller Rost. Du bist also nicht die erste Person hier unten.",
        "The drive works! In the drone’s light you can see for the first time where you have landed. Another submarine is lying close by. "
        "It is ancient and covered in rust. So you are not the first person down here."),
    "ask": (
        "Die Drohne fährt am alten U-Boot entlang. Unter dem Rost wird ein Name lesbar: „Meridian“. "
        "Hinter einem Bullauge flackert Licht. Nach so vielen Jahren hat dort noch etwas Strom.",
        "The drone moves along the old submarine. A name appears beneath the rust: “Meridian”. "
        "A light is flickering behind one of the portholes. After all these years, something in there still has power."),
    "first_drill": (
        "Aus der offenen Luke der Meridian holt die Drohne eine Kiste. Darin liegen Baupläne für Bohrer, sauber gezeichnet und noch gut lesbar. "
        "Am Rand steht: „Geduld! Erst messen, dann graben.“",
        "The drone pulls a crate out of the Meridian’s open hatch. Inside are building plans for drills, neatly drawn and still easy to read. "
        "A note in the margin says: “Patience! Measure first, then dig.”"),
    "edge": (
        "Die neuen Scheinwerfer reichen weiter, als du gehofft hast. Zwischen den Felsen stehen alte Pfosten in einer geraden Reihe. "
        "Die Leute von der Meridian haben hier gearbeitet. Es sieht aus, als wollten sie bleiben.",
        "The new floodlights reach further than you had hoped. Old posts stand between the rocks in a straight row. "
        "The people from the Meridian worked here. It looks as if they meant to stay."),
    "first_crystal": (
        "In einer Spalte leuchtet etwas: Kristalle. Im Logbuch der Meridian steht dazu nur ein Satz: „Sie wachsen, wenn man ihnen den richtigen Ton vorspielt.“ "
        "Unterschrieben hat Ada, Technik.",
        "Something is glowing in a crevice: crystals. The Meridian’s logbook has just one sentence about them: “They grow if you play them the right note.” "
        "It is signed by Ada, engineering."),
    "counting": (
        "Mit den Kristallen kehrt ein wenig Strom in dein Boot zurück. Eine Lampe geht an, dann noch eine. "
        "Wenn du das ganze Gebiet nutzt, reicht es vielleicht bald für mehr als Licht.",
        "The crystals bring a little power back to your boat. One lamp comes on, then another. "
        "If you use the whole area, there may soon be enough for more than light."),
    "part_nodules": (
        "In Adas Unterlagen findest du den Plan für eine Funkboje. Damit könntest du nach oben rufen! "
        "Sie braucht viel Material, aber deine Drohne kann ja arbeiten, während du nachdenkst.",
        "Among Ada’s papers you find the plan for a radio buoy. With it you could call the surface! "
        "It takes a lot of material, but your drone can work while you think."),
    "first_signal": (
        "Es rauscht, dann eine Stimme: „Hier Leitstelle. Ist da unten jemand?“ Sofort ist die Verbindung wieder weg. "
        "Nur kurze Rätsel kommen noch durch. Jede richtige Antwort sagt der Leitstelle: Du bist da, und du denkst mit.",
        "There is static, then a voice: “This is control. Is anybody down there?” The connection drops right away. "
        "Only short puzzles still get through. Every correct answer tells control: you are here, and you are thinking."),
    "ping": (
        "Die Leitstelle hat in alten Akten nachgesehen. Die Meridian verschwand vor sechzig Jahren, aber alle an Bord wurden gerettet. "
        "Ihre Ausrüstung blieb hier liegen. Mit dem Sonar kannst du sie finden.",
        "Control has looked through old files. The Meridian disappeared sixty years ago, but everyone on board was rescued. "
        "Their equipment stayed behind down here. With the sonar you can find it."),
    "directions": (
        "Ein Fund ist etwas Besonderes: eine Blechdose mit einer Zeichnung darin. Sie zeigt eine Kapsel, die von allein nach oben steigt. "
        "So sind die Leute von der Meridian also entkommen. Und so kommst auch du nach Hause.",
        "One find is special: a tin with a drawing inside. It shows a capsule that rises to the surface by itself. "
        "So that is how the people from the Meridian escaped. And that is how you will get home, too."),
    "second_drone": (
        "Im Bauch der Meridian standen noch Drohnen, ordentlich aufgereiht. Du hast sie wieder zum Laufen gebracht. "
        "Zum ersten Mal, seit du hier bist, arbeitet deine Drohne nicht mehr allein.",
        "There were more drones inside the Meridian, lined up neatly. You have got them running again. "
        "For the first time since you arrived, your drone is no longer working alone."),
    "radio_2": (
        "Die Verbindung nach oben wird besser. „Wir schicken dir schwerere Aufgaben“, sagt die Leitstelle. „Bei den leichten bist du uns zu schnell.“ "
        "Man hört, dass da oben jemand lächelt.",
        "The connection to the surface is getting better. “We will send you harder tasks,” says control. “You are too fast with the easy ones.” "
        "You can hear somebody smiling up there."),
    "cut": (
        "Zwischen zwei Rätseln fragt die Leitstelle: „Was willst du als Erstes tun, wenn du wieder oben bist?“ "
        "Du schaust durch das Bullauge auf deine Drohnen im blauen Licht. Die Antwort fällt dir schwerer, als du dachtest.",
        "Between two puzzles control asks: “What will you do first when you are back up here?” "
        "You look through the porthole at your drones in the blue light. The answer is harder than you thought."),
    "radio_3": (
        "Noch ein Fund: Adas letzter Eintrag. „Die Kapsel ist fertig. Wir müssen gehen, aber unsere Station bleibt ein Traum. "
        "Wer das hier findet: Bau sie zu Ende.“ Du legst die Seite zu den anderen Plänen.",
        "Another find: Ada’s last entry. “The capsule is ready. We have to leave, and our station remains a dream. "
        "Whoever finds this: finish it.” You put the page with the other plans."),
    "places": (
        "Die Hülle deiner Kapsel steht. Jetzt fehlt noch viel Material, und am meisten fehlen Relikte. "
        "„Wir haben ein Schiff geschickt“, meldet die Leitstelle. „Es wartet genau über dir.“",
        "The hull of your capsule is standing. It still needs a lot of material, and relics most of all. "
        "“We have sent a ship,” control reports. “It is waiting right above you.”"),
    "mussel_bed": (
        "Zwei Wochen an der Sonne, dann war dir klar: Du willst zurück, und diesmal freiwillig. Dein Boot ist repariert, und Adas Pläne sind an Bord. "
        "Die Station soll endlich gebaut werden. Ihr Garten macht den Anfang: eine Muschelbank.",
        "After two weeks in the sun you knew: you want to go back, and this time by choice. Your boat is repaired, and Ada’s plans are on board. "
        "It is time to build the station at last. Its garden comes first: a mussel bed."),
    "own_file": (
        "In der Meridian hing an jeder Schublade ein Schild: Was man oft braucht, hatte bei Ada einen festen Platz. "
        "Dein Programm ist inzwischen ganz schön lang geworden. Auch deine Befehle verdienen Schubladen.",
        "Every drawer on the Meridian had a label: Ada kept a fixed place for everything used often. "
        "Your program has grown quite long by now. Your commands deserve drawers, too."),
    "trade": (
        "Deine Rettung hat sich herumgesprochen. Forschungsschiffe melden sich und fragen nach Perlen, Kristallen und Erz. "
        "Sie zahlen gut, aber nicht immer gleich viel. Eine Station kostet Geld, also hör genau hin.",
        "Word of your rescue has got around. Research ships are calling and asking for pearls, crystals and ore. "
        "They pay well, but not always the same. A station costs money, so listen closely."),
    "ask_name": (
        "Abends ist es still im Boot. Du hast dich dabei ertappt, wie du mit der Drohne redest. "
        "Warum soll sie eigentlich nicht antworten? Und ein eigenes Logbuch, so wie Ada, wolltest du auch schon lange führen.",
        "Evenings on the boat are quiet. You have caught yourself talking to the drone. "
        "Why shouldn’t it talk back? And you have long wanted to keep a logbook of your own, just like Ada."),
    "part_pearls": (
        "Funkspruch von oben: „Hier ist jemand, der mit dir sprechen will.“ Dann eine ruhige, alte Stimme: „Ada hier. "
        "Steht meine Werkbank noch?“ Du brauchst einen Moment, bis du antworten kannst.",
        "A call from the surface: “There is somebody here who wants to talk to you.” Then a calm, old voice: “This is Ada. "
        "Is my workbench still standing?” It takes you a moment before you can answer."),
    "first_part": (
        "Adas Werkbank steht noch, und jetzt läuft sie wieder. „Fang klein an“, sagt sie über Funk. "
        "„Eine Station ist auch nur ein Teil, das aus anderen Teilen besteht.“",
        "Ada’s workbench is still standing, and now it is running again. “Start small,” she says over the radio. "
        "“A station is just a part made of other parts.”"),
    "blueprint": (
        "Ada möchte sehen, was du kannst. „Meine Pläne kennst du jetzt alle“, sagt sie. „Zeichne mal selbst einen.“ "
        "Es klingt wie eine Prüfung. Eigentlich ist es ein Geschenk.",
        "Ada wants to see what you can do. “You know all of my plans by now,” she says. “Draw one yourself.” "
        "It sounds like a test. Really, it is a gift."),
    "part_make": (
        "Der Platz für die Station ist frei geräumt, gleich neben der Meridian. Oben auf dem Schiff hören alle mit, auch Ada. "
        "Du hast mit einem einzigen Befehl angefangen. Jetzt zeig, was daraus geworden ist.",
        "The site for the station has been cleared, right next to the Meridian. Up on the ship everybody is listening, and so is Ada. "
        "You began with a single command. Now show what has become of it."),
}

# Kauf, mit dem ein Kapitel endet -> (Kapitel, Überschrift, Text)
ENDINGS = {
    "surface": (("Kapitel 1 geschafft", "Chapter 1 complete"), ("Aufgetaucht!", "Surfaced!"), (
        "Die Kapsel bricht durch die Wellen. Du öffnest die Luke, und zum ersten Mal seit Langem riechst du Wind. Neben dir schaukelt deine Drohne im "
        "Sonnenlicht.\n\n„Willkommen zurück“, sagt die Leitstelle. Du hast dich selbst gerettet, Zeile für Zeile.",
        "The capsule breaks through the waves. You open the hatch, and for the first time in ages you can smell the wind. Your drone is bobbing beside you in "
        "the sunlight.\n\n“Welcome back,” says control. You have rescued yourself, line by line.")),
    "station": (("Kapitel 2 geschafft", "Chapter 2 complete"), ("Die Station steht!", "The station is built!"), (
        "Hinter den runden Fenstern geht Licht an, eins nach dem anderen. Sechzig Jahre lang war diese Station nur eine Zeichnung.\n\n"
        "„Sie ist schöner als auf meinem Papier“, sagt Ada leise. Dann lacht sie: „Und jetzt mach mir einen Tee. Ich komme runter.“",
        "Lights come on behind the round windows, one after another. For sixty years this station was only a drawing.\n\n"
        "“It is more beautiful than on my paper,” Ada says quietly. Then she laughs: “Now put the kettle on. I am coming down.”")),
}


def entry(key):
    return pick(STORY[key]) if key in STORY else None


def endings():
    return {key: [pick(part) for part in parts] for key, parts in ENDINGS.items()}
