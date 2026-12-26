"""Was man am Meeresgrund sieht: Name und ein, zwei Sätze wie aus dem Logbuch, wenn man auf etwas zeigt oder es antippt.

Die Schlüssel stehen in web/js/landmarks.js und web/js/meridian.js als sight, gezeigt wird alles von web/js/sights.js.
Ändert sich im Lauf der Geschichte, was man über ein Ding weiß, gibt es mehrere Einträge: Jeder gilt ab seinem Abschnitt.
Nichts verraten, was erst später kommt. Keine Aufgabe und kein Code, und die Spielerin oder den Spieler nie mit einem Geschlecht ansprechen.
"""
from .lang import pick

# Schlüssel -> [(ab diesem Abschnitt, (Name de, en), (Text de, en)), …]
SIGHTS = {
    # Die Wahrzeichen, eins nach dem anderen
    "anchor": [("first_move", ("Der alte Anker", "The old anchor"), (
        "Er gehörte zu einem Segelschiff, das lange vor dem U-Boot gesunken ist. Dieser Anker wird nie mehr gelichtet. Meine Drohne aber fährt jetzt los.",
        "It belonged to a sailing ship that sank long before the submarine. This anchor will never be raised again. But my drone is on its way now."))],
    "arch": [("first_crystal", ("Der Felsbogen", "The rock arch"), (
        "Die Strömung hat ihn aus dem Stein gewaschen, tausend Jahre lang und ohne Eile. Jetzt wohnen Korallen und Schwämme darauf.",
        "The current washed it out of the rock, for a thousand years and in no hurry. Now corals and sponges live on it."))],
    "relay": [("first_signal", ("Die alte Funkschüssel", "The old radio dish"), (
        "Die Leute der Meridian haben sie aufgestellt. Halb steckt sie im Sand, aber ihr Kabel taugt noch. Ohne sie käme von oben nur Rauschen an.",
        "The Meridian’s people set it up. It is half buried in the sand, but its cable is still good. Without it, all I would hear from above is static."))],
    "rig": [("directions", ("Der verlassene Bohrturm", "The abandoned drilling rig"), (
        "Hier wurde schon vor langer Zeit nach Erz gebohrt. Dann sind alle gegangen, nur eine Lampe hat niemand ausgemacht.",
        "Somebody drilled for ore here a long time ago. Then everyone left, and nobody turned off the last lamp."))],
    "plane": [("cut", ("Das Wasserflugzeug", "The seaplane"), (
        "Es liegt im Sand, als wäre es hier gelandet. Die Sitze sind leer, also kamen wohl alle heil heraus. Im Cockpit wohnen jetzt Fische.",
        "It rests in the sand as if it had landed here. The seats are empty, so everyone must have got out safely. Fish live in the cockpit now."))],
    "bones": [("places", ("Das Walskelett", "The whale skeleton"), (
        "Ein alter Wal ist hier zur Ruhe gekommen. Von seinen Knochen leben winzige Bakterien, und nachts leuchten sie blau.",
        "An old whale came to rest here. Tiny bacteria live on its bones, and at night they glow blue."))],
    "clam": [("trade", ("Die Riesenmuschel", "The giant clam"), (
        "Sie ist größer als meine Drohne und bestimmt älter als ich. Ihre Perle lasse ich, wo sie ist.",
        "It is bigger than my drone and surely older than I am. Its pearl stays right where it is."))],
    "buoys": [("part_pearls", ("Die Bojenkette", "The chain of buoys"), (
        "Lampen an langen Seilen, bis ganz hinauf. Daran finden die Schiffe zu mir, und an einem der Seile hängt die Leitung für den Funk.",
        "Lamps on long ropes, all the way up. They show the ships where I am, and one of the ropes carries the line for the radio."))],

    # Das U-Boot und was daran hängt
    "meridian": [
        ("first_run", ("Ein großer Schatten", "A large shadow"), (
            "Gleich neben mir liegt etwas im Dunkeln. Solange die Drohne nicht vom Fleck kommt, sehe ich nicht, was es ist.",
            "Something is lying in the dark right beside me. As long as the drone cannot get anywhere, I cannot see what it is.")),
        ("first_move", ("Ein altes U-Boot", "An old submarine"), (
            "Voller Rost und ganz von Tang überwachsen. Irgendwo darunter muss ein Name stehen.",
            "Covered in rust and overgrown with seaweed. There must be a name somewhere underneath.")),
        ("ask", ("Die Meridian", "The Meridian"), (
            "Vor sechzig Jahren im Sturm verschwunden, und jetzt liegt sie direkt neben mir. So lange habe ich nach ihr gesucht!",
            "Lost in a storm sixty years ago, and now she is lying right beside me. I have been looking for her for so long!")),
        ("counting", ("Die Meridian", "The Meridian"), (
            "Mein neues Zuhause. Drinnen ist es trocken, die Luftpumpe brummt, und durch die Bullaugen habe ich alles im Blick.",
            "My new home. It is dry inside, the air pump is humming, and through the portholes I can keep an eye on everything.")),
        ("mussel_bed", ("Die Meridian", "The Meridian"), (
            "Sechzig Jahre lag sie im Sand. Jetzt steht sie auf eigenen Beinen, frisch gestrichen wird sie auch noch.",
            "She lay in the sand for sixty years. Now she stands on her own legs, and she is getting a fresh coat of paint as well.")),
    ],
    "sonar": [("ping", ("Die Sonarschüssel", "The sonar dish"), (
        "Sie dreht sich Tag und Nacht und horcht in die Dunkelheit. So finde ich wieder, was im Sturm verloren ging.",
        "It turns day and night and listens into the dark. That is how I find what was lost in the storm."))],
    "tanks": [("places", ("Die Tauchtanks", "The diving tanks"), (
        "Voller Luft tragen sie ein ganzes U-Boot. Die alten sind im Sturm gerissen. Diese hier halten, ich habe jede Naht dreimal geprüft.",
        "Filled with air, they carry a whole submarine. The old ones cracked in the storm. These will hold, I have checked every seam three times."))],

    # Der Hof
    "skiff": [
        ("first_run", ("Mein kleines Boot", "My little boat"), (
            "Bis hierher hat es mich gebracht, dann war der Strom weg. Luft ist genug da, und draußen wartet die Drohne.",
            "It brought me this far, then the power was gone. There is enough air, and the drone is waiting outside.")),
        ("edge", ("Mein kleines Boot", "My little boat"), (
            "Der Rumpf ist gebrochen, es kommt nie wieder hoch. Ich klopfe trotzdem jedes Mal darauf, wenn ich vorbeikomme.",
            "The hull is broken, it will never rise again. I still give it a pat every time I pass by.")),
    ],
    "lantern": [("first_move", ("Eine Laterne", "A lantern"), (
        "Sie zeigt mir den Weg zurück. Hier unten sieht sonst nach ein paar Metern alles gleich aus.",
        "It shows me the way back. Down here, everything looks the same after a few metres."))],
    "plans": [("first_drill", ("Die Kiste mit den Plänen", "The crate of plans"), (
        "Aus dem Sand gezogen und innen noch ganz trocken. Das Logbuch der Meridian lag obenauf.",
        "Pulled out of the sand and still perfectly dry inside. The Meridian’s logbook was lying on top."))],
    "floodlight": [("edge", ("Ein Scheinwerfer", "A floodlight"), (
        "Seit er brennt, reicht mein Blick doppelt so weit. Die Krabben finden ihn auch gemütlich.",
        "Since it has been on, I can see twice as far. The crabs seem to find it cosy, too."))],
    "posts": [("edge", ("Alte Pfosten", "Old posts"), (
        "Eine gerade Reihe, ordentlich vermessen. Wer so arbeitet, will länger bleiben.",
        "A straight row, neatly measured. People who work like that mean to stay for a while."))],
    "crevice": [("first_crystal", ("Die Kristallspalte", "The crystal crevice"), (
        "Hier habe ich das Leuchten zuerst gesehen. Wenn es ganz still ist, meint man, die Kristalle summen zu hören.",
        "This is where I first saw the glow. When it is very quiet, you would swear you can hear the crystals hum."))],
    "yard": [("part_nodules", ("Das Gestell für die Funkboje", "The frame for the radio buoy"), (
        "Hier wächst die Boje, Stück für Stück nach Adas Plan. Bald trägt sie meine Stimme nach oben.",
        "This is where the buoy is growing, piece by piece from Ada’s plan. Soon it will carry my voice to the surface."))],
    "wreckage": [("part_nodules", ("Was von meinem Boot übrig ist", "What is left of my boat"), (
        "Schrauben, Bleche und der alte Sitz. Weggeworfen wird hier unten nichts, man weiß nie, wofür es noch gut ist.",
        "Screws, metal sheets and the old seat. Nothing gets thrown away down here, you never know what it might be good for."))],
    "buoy": [
        ("first_signal", ("Die Funkboje", "The radio buoy"), (
            "Gebaut aus den Tauchtanks meines kleinen Boots. So taucht wenigstens ein Teil davon wieder auf.",
            "Built from the diving tanks of my little boat. At least a part of it will surface again.")),
        ("mussel_bed", ("Die Funkboje", "The radio buoy"), (
            "Sie hat auf uns gewartet. Kaum waren wir wieder unten, hat sie schon den ersten Gruß von oben durchgegeben.",
            "It waited for us. We had hardly come back down when it passed on the first greeting from above.")),
    ],
    "tank": [("directions", ("Ein neuer Tauchtank", "A new diving tank"), (
        "Genau nach der Zeichnung aus der Blechdose. Noch ist er ein Gerippe, aber eines Tages hebt er ein ganzes U-Boot.",
        "Exactly like the drawing from the tin. It is still a skeleton, but one day it will lift a whole submarine."))],
    "fleet": [("second_drone", ("Adas Drohnen", "Ada’s drones"), (
        "Sechzig Jahre standen sie im Dunkeln und haben gewartet. Wer gerade nicht gebraucht wird, darf hier ausruhen.",
        "They stood in the dark for sixty years, waiting. Any drone that is not needed right now may rest here."))],
    "mussels": [("mussel_bed", ("Das Muschelgestell", "The mussel rack"), (
        "Der Anfang von Adas Garten. Die schönsten Schalen lege ich hierher, keine ist wie die andere.",
        "The beginning of Ada’s garden. I put the most beautiful shells here, and no two are alike."))],
    "shelf": [("own_file", ("Das Regal mit den Schubladen", "The shelf of drawers"), (
        "Jede Schublade hat ihr Schild, so wie bei Ada. Nur in der untersten liegt alles, was nirgends hineinpasst.",
        "Every drawer has its label, just like Ada’s. Only the bottom one holds everything that fits nowhere else."))],
    "cargo": [("trade", ("Fracht nach oben", "Cargo for the surface"), (
        "Ballons statt Kran: ein bisschen Luft hinein, und die Container schweben von allein zu den Schiffen.",
        "Balloons instead of a crane: a little air, and the containers float up to the ships all by themselves."))],
    "freight": [("trade", ("Gepackte Container", "Packed containers"), (
        "Perlen, Kristalle und Erz für die Forschungsschiffe. An jedem hängt ein Zettel, damit oben nichts verwechselt wird.",
        "Pearls, crystals and ore for the research ships. There is a tag on each one so that nothing gets mixed up at the top."))],
    "lampions": [("ask_name", ("Die Papierlaternen", "The paper lanterns"), (
        "Aus wasserfestem Papier und einem ruhigen Abend. Die Drohne ist zweimal darum herumgefahren, das heißt wohl: gefällt.",
        "Made from waterproof paper and a quiet evening. The drone went around them twice, so I think it approves."))],
    "nook": [("ask_name", ("Mein Platz am Abend", "My evening spot"), (
        "Ein Liegestuhl, ein Buch und Tee aus der Thermoskanne. Daneben ist Platz für die Drohne, sie hört gut zu.",
        "A deck chair, a book and tea from the flask. There is room beside it for the drone, which is a good listener."))],
    "ground": [
        ("part_pearls", ("Der alte Bauplatz", "The old building site"), (
            "Genau hier sollte die Station stehen. Seit sechzig Jahren liegen nur Felsen und rostige Träger herum.",
            "The station was meant to stand right here. For sixty years there have been only rocks and rusty beams.")),
        ("first_part", ("Der Bauplatz", "The building site"), (
            "Die Ballons ziehen, die Felsen heben ab. Ganz langsam wird Platz für etwas Neues.",
            "The balloons pull, the rocks lift off. Very slowly there is room for something new.")),
        ("part_make", ("Der Bauplatz", "The building site"), (
            "Alles frei geräumt. Der Boden ist fest, das Gerüst steht, und oben auf dem Schiff hören alle zu.",
            "All cleared. The ground is firm, the scaffolding is up, and everybody on the ship is listening.")),
    ],
    "bench": [
        ("part_pearls", ("Adas Werkbank", "Ada’s workbench"), (
            "Verkrustet und voller Sand, aber sie steht noch. Das werde ich Ada gleich erzählen.",
            "Crusted over and full of sand, but it is still standing. I will tell Ada right away.")),
        ("first_part", ("Adas Werkbank", "Ada’s workbench"), (
            "Sie läuft wieder! In der Platte steckt eine Kerbe, daneben hat Ada „Autsch“ ins Holz geritzt.",
            "It is running again! There is a notch in the top, and beside it Ada scratched “Ouch” into the wood.")),
    ],
    "board": [("blueprint", ("Das Zeichenbrett", "The drawing board"), (
        "Adas Station in Weiß auf Blau. Am Rand ist noch viel Platz, den hat sie mir gelassen.",
        "Ada’s station in white on blue. There is plenty of room in the margin, and she left it for me."))],
    "station": [("part_make", ("Adas Station", "Ada’s station"), (
        "Sechzig Jahre lang war sie nur eine Zeichnung. Jetzt brennt hinter den Fenstern Licht, und der Tee ist aufgesetzt.",
        "For sixty years it was only a drawing. Now there is light behind the windows, and the kettle is on."))],
}


def every(order):
    """Alles in der eingestellten Sprache: Schlüssel -> [[Nummer des Abschnitts, Name, Text], …]. order: die Abschnitte der Reihe nach."""
    return {key: [[order.index(start), pick(name), pick(text)] for start, name, text in entries] for key, entries in SIGHTS.items()}
