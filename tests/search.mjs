// Findet die Suche im Handbuch, was Anfänger wirklich fragen? Ohne Browser, dauert ein paar Sekunden.
// node tests/search.mjs [de|en] [-v]      braucht Python (PYTHON=… oder „python“)
// Jede Zeile: Frage = Abschnitte, die eine gute Antwort sind (| = einer davon reicht, „Kapitel > Abschnitt“, falls es die Überschrift mehrmals gibt).
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Search } from '../web/js/search.js';

const FIRST = 0.88, THREE = 0.95;   // so viele Fragen sollen den Treffer ganz oben und unter den ersten drei haben
const ASKED = {
  de: `
wie drehe ich die drohne = move(richtung) | Orientierung | Die Drohne bewegt sich nicht
wie warte ich bis etwas reif ist = Wie lasse ich die Drohne warten? | can_collect() | collect() bringt nichts | while: solange etwas stimmt | measure()
wie kann ich zwei fragen auf einmal stellen = Verknüpfen
wie fahre ich nach links = move(richtung) | Orientierung
wie bewege ich mich = move(richtung) | Die Drohne bewegt sich nicht | Orientierung
warum bewegt sich die drohne nicht = Die Drohne bewegt sich nicht
wie sammle ich etwas ein = collect() | collect() bringt nichts
warum bekomme ich keine knollen = collect() bringt nichts
wie wiederhole ich etwas = Wozu Schleifen? | for: eine feste Anzahl | Schleife | while True: für immer
wie mache ich etwas zehnmal = for: eine feste Anzahl
wie mache ich etwas für immer = while True: für immer | Endlosschleife
wie höre ich mit einer schleife auf = break: vorzeitig raus
schleife abbrechen = break: vorzeitig raus
wie merke ich mir etwas = Variablen: sich etwas merken | Variable
wie speichere ich eine zahl = Variablen: sich etwas merken | Variable
was ist eine variable = Variable | Variablen: sich etwas merken
was ist eine funktion = Funktion | def: einen Befehl erfinden
wie erfinde ich einen eigenen befehl = def: einen Befehl erfinden
was bedeutet return = return: eine Antwort geben | Rückgabewert
was bedeutet der doppelpunkt = SyntaxError: Python versteht eine Zeile nicht | Einrücken
warum muss ich einrücken = Einrücken | IndentationError: Die Einrückung stimmt nicht
wie rücke ich ein = Einrücken | IndentationError: Die Einrückung stimmt nicht
es steht etwas rotes da = Unten steht etwas in Rot. Was jetzt?
was heißt syntaxerror = SyntaxError: Python versteht eine Zeile nicht
nameerror = NameError: Einen Namen gibt es nicht
name is not defined = NameError: Einen Namen gibt es nicht
mein programm hängt = Das Programm bleibt hängen, nichts bewegt sich
mein programm hört nicht auf = Das Programm bleibt hängen, nichts bewegt sich | Endlosschleife | break: vorzeitig raus
mein programm ist gleich wieder vorbei = Das Programm ist sofort wieder fertig
warum passiert nichts = Das Programm bleibt hängen, nichts bewegt sich | Meine Funktion tut nichts | build() tut nichts | Die Drohne bewegt sich nicht | Meine Änderung wirkt nicht
meine änderung hat keine wirkung = Meine Änderung wirkt nicht | Das Programm tut nicht, was du geändert hast?
wie vergleiche ich zwei zahlen = Vergleichen
was ist der unterschied zwischen = und == = Vergleichen
wie prüfe ich ob etwas gleich ist = Vergleichen | if: nur wenn
wie frage ich ob ich genug habe = if: nur wenn | Vergleichen
was macht else = else: sonst
wie zeige ich text an = print() zeigt dir etwas an
wie gebe ich etwas aus = print() zeigt dir etwas an
wie zähle ich meine knollen = Befehle, die antworten | Alle Rohstoffe und Teile
wie kaufe ich ein upgrade = unlock(upgrade) | Ich weiß nicht, was ich als Nächstes tun soll
was kostet ein upgrade = get_cost(...) | Alle Upgrades
wie baue ich einen bohrer = build(Thing.DRILL)
wann ist der bohrer fertig = measure() | build(Thing.DRILL)
warum geht mein bohrer kaputt = Meine Bohrer brennen durch
wie bekomme ich mehr erz = Ich bekomme nur wenig Erz | So wird viel Erz daraus
wie baue ich kristalle = build(Thing.CRYSTAL)
warum bringen kristalle so wenig = Meine Kristalle bringen kaum etwas | Kettenreaktion
wie finde ich das wrack = Ich finde das Wrack nicht | Weg 1: wärmer, kälter | Weg 2: ausschließen | sonar()
wie fahre ich über alle felder = Wie fahre ich alle Felder ab? | Das ganze Gebiet
wie komme ich zu einem feld = Wie komme ich zu einem bestimmten Feld? | Zu einem bestimmten Feld fahren
wie kriege ich ein feld leer = Wie räume ich ein Feld frei?
wie werde ich schneller = Es geht mir zu langsam | Das Sammeln dauert so lange
das ist mir zu schnell = Das geht mir zu schnell
wie starte ich eine zweite drohne = launch(funktion, *argumente)
mehrere drohnen gleichzeitig = launch(funktion, *argumente) | Arbeit aufteilen | Die Drohnen nehmen sich alles gegenseitig weg
wie löse ich die funkrätsel = So gehst du an jedes Rätsel heran | Das Gerüst
wie beantworte ich ein signal = receive() und send(antwort)
was ist eine liste = Liste | Listen: viele Werte hintereinander
wie sortiere ich eine liste = Nach einem Maßstab sortieren | Fertige Helfer | Eine Liste verändern
wie finde ich die größte zahl = Den besten Wert finden | Fertige Helfer
wie runde ich eine zahl = Runden: round()
zufallszahl = Was Python mitbringt
wie teile ich ein wort = Zerlegen und zusammenkleben | Ein Stück herausschneiden
text und zahl zusammen = „can only concatenate str“ oder „unsupported operand“ | Text ist keine Zahl | Werte in einen Text einsetzen
wie lese ich eine datei = Dateien schreiben und lesen
wie schreibe ich einen kommentar = Notizen | Kommentar
was macht die raute = Notizen | Kommentar
wie sortiere ich muscheln = Sortierte Reihen | swap(richtung) | Schritt für Schritt | Denkanstoß
wann soll ich verkaufen = Wie erkenne ich den höchsten Punkt? | Der Preis reagiert | sell(item, menge) | Denkanstoß
wie verdiene ich geld = Ich verdiene kaum Münzen | sell(item, menge) | Welche Ware lohnt sich?
wie baue ich einen motor = craft(item, menge) | Teile | get_recipe(item) | Schritt für Schritt
ich weiß nicht weiter = Du weißt nicht weiter? | Ich weiß nicht, was ich als Nächstes tun soll | Wenn du nicht weiterkommst
wo finde ich die lösung = Du weißt nicht weiter?
wie speichere ich das spiel = Ist mein Fortschritt sicher?
schrift größer machen = Die Schrift ist mir zu klein
das spiel ruckelt = Das Spiel ruckelt
wie fange ich neu an = Von vorne anfangen
welche tasten gibt es = Tasten
wie drehe ich die kamera = Kamera
wie installiere ich python = Python auf deinem Computer
muschel = Muscheln
muscheln = Muscheln
bohrer = Bohrer
kristall = Kristalle
boje = Funkbojen
drohnen = Flotte | Die Drohne bewegt sich nicht | launch(funktion, *argumente) | launch() startet keine weitere Drohne | Die Drohnen nehmen sich alles gegenseitig weg
schleifen = 3. Schleifen
can_collect = can_collect()
move = move(richtung)
measure = measure()
break = break: vorzeitig raus
lambda = lambda: eine Funktion in einer Zeile
if = if: nur wenn
and = Verknüpfen
none = None: nichts da | Etwas mit „NoneType“
wie komm ich nach oben = move(richtung) | Orientierung
drohne nach rechts bewegen = move(richtung) | Orientierung
die drohne soll warten = Wie lasse ich die Drohne warten? | while: solange etwas stimmt | can_collect() | Zeit | Dauer der Aktionen (ohne Tempo-Upgrade)
wie kann ich etwas nur manchmal machen = if: nur wenn | Bedingungen | Verknüpfen
was wenn die bedingung nicht stimmt = else: sonst | Bedingung | elif: noch eine Möglichkeit | Eine Zeile wird nie ausgeführt
wie oft läuft die schleife = for: eine feste Anzahl | Wozu Schleifen?
endlosschleife stoppen = break: vorzeitig raus | Endlosschleife | Das Programm bleibt hängen, nichts bewegt sich
klammer vergessen = SyntaxError: Python versteht eine Zeile nicht
fehlermeldung verstehen = Schritt 1: die Meldung lesen | Unten steht etwas in Rot. Was jetzt? | Fehler sind normal
was bedeutet indentationerror = IndentationError: Die Einrückung stimmt nicht
schlaufe = Schleife | Wozu Schleifen? | 3. Schleifen
variable = Variable | Variablen: sich etwas merken
funktoin = Funktion | Mehr über Funktionen
wie heißt der befehl zum bauen = build(Thing.DRILL) | build(Thing.CRYSTAL) | build(Thing.BEACON) | build(Thing.MUSSEL) | Bauen | build() tut nichts
temperatur vom bohrer = measure() | build(Thing.DRILL) | Meine Bohrer brennen durch
bohrer explodiert = Meine Bohrer brennen durch
knollen zählen = Befehle, die antworten | Zählen lassen | Alle Rohstoffe und Teile
wie viele erze habe ich = Befehle, die antworten | Alle Rohstoffe und Teile
programm neu starten = Meine Änderung wirkt nicht | Programm starten | Von vorne anfangen
zwei programme gleichzeitig = launch(funktion, *argumente) | Arbeit aufteilen | Dateien | Eigene Dateien | Üben, während die Farm läuft
liste umdrehen = Eine Liste verändern | Lösungen zu sum, max und reverse | Fertige Helfer | Ein Stück herausschneiden
buchstaben zählen = Lösung zu count | Fragen an einen Text | Zählen lassen | Stufe 2: count
geheimschrift entschlüsseln = Lösung zu caesar | Stufe 2: caesar
primzahlen = Lösung zu primes | Stufe 3: primes
wie bekomme ich perlen = Meine Muscheln bringen kaum Perlen | Sortierte Reihen | build(Thing.MUSSEL)
wie bekomme ich daten = receive() und send(antwort) | build(Thing.BEACON) | Stufe 1 (4 Daten) | So gehst du an jedes Rätsel heran
wo ist das relikt = Ich finde das Wrack nicht | sonar() | Weg 1: wärmer, kälter
kann ich mein spiel verlieren = Ist mein Fortschritt sicher?
alte version vom code zurückholen = Ich habe mein Programm kaputt gemacht
gibt es tastenkürzel = Tasten
ist das echtes python = Echtes Python
was kommt nach dem spiel = Wie geht es nach dem Spiel weiter? | Die Station steht. Und jetzt? | Ideen für eigene Projekte | Python auf deinem Computer
sturm = Ereignisse im Meer | Worum geht es? | get_event()
kiste = Eine Kiste holen
was heißt parameter = Parameter
get_ = get_cost(...) | get_level(upgrade) | get_price(item) | get_recipe(item) | get_event()
can_col = can_collect()
unterschied zwischen while und for = while: solange etwas stimmt | for: eine feste Anzahl | Wozu Schleifen? | while True: für immer
wie benutze ich if und else zusammen = else: sonst | if: nur wenn | elif: noch eine Möglichkeit | Bedingungen
text großschreiben = Text verändern
`,
  en: `
how do i turn the drone = move(direction) | Finding your way | The drone does not move
how do i wait until something is ripe = How do I make the drone wait? | can_collect() | collect() gets me nothing | while: as long as something is true | measure()
how can i ask two questions at once = Combining
how do i go left = move(direction) | Finding your way
how do i move = move(direction) | The drone does not move | Finding your way
why is my drone not moving = The drone does not move
how do i pick something up = collect() | collect() gets me nothing
why am i not getting any nodules = collect() gets me nothing
how do i repeat something = Why loops? | for: a fixed number of times | Loop | while True: forever
how do i do something ten times = for: a fixed number of times
how do i do something forever = while True: forever | Endless loop
how do i get out of a loop = break: leave early
stop a loop = break: leave early
how do i remember something = Variables: remembering something | Variable
how do i store a number = Variables: remembering something | Variable
what is a variable = Variable | Variables: remembering something
what is a function = Function | def: inventing a command
how do i make my own command = def: inventing a command
what does return mean = return: giving an answer | Return value
what is the colon for = SyntaxError: Python does not understand a line | Indenting
why do i have to indent = Indenting | IndentationError: the indentation is wrong | Indentation
how do i indent = Indenting | IndentationError: the indentation is wrong | Indentation
there is something red = There is red text at the bottom. What now?
what does syntaxerror mean = SyntaxError: Python does not understand a line
nameerror = NameError: a name does not exist
name is not defined = NameError: a name does not exist
my program is frozen = The program is stuck, nothing moves
my program never ends = The program is stuck, nothing moves | Endless loop | break: leave early
my program ends immediately = The program is finished right away
why does nothing happen = The program is stuck, nothing moves | My function does nothing | build() does nothing | The drone does not move | My change has no effect
i changed something but nothing changes = My change has no effect | The program ignores your change?
how do i compare two numbers = Comparing
what is the difference between = and == = Comparing
how do i check if something is equal = Comparing | if: only when
how do i check if i have enough = if: only when | Comparing
what does else do = else: otherwise
how do i show text = print() shows you something
how do i output something = print() shows you something
how do i count my nodules = Commands that answer | All resources and parts
how do i buy an upgrade = unlock(upgrade) | I don't know what to do next
what does an upgrade cost = get_cost(...) | All upgrades
how do i build a drill = build(Thing.DRILL)
when is the drill done = measure() | build(Thing.DRILL)
why do my drills break = My drills burn out
how do i get more ore = I get very little ore | Turning this into a lot of ore
how do i build crystals = build(Thing.CRYSTAL)
why are my crystals worth so little = My crystals are hardly worth anything | Chain reaction
how do i find the wreck = I can't find the wreck | Way 1: warmer, colder | Way 2: ruling out | sonar()
how do i go over all tiles = How do I visit all tiles? | The whole area
how do i go to one tile = How do I get to a particular tile? | Travelling to a particular tile
how do i empty a tile = How do I clear a tile?
how can i be faster = It is too slow for me | Gathering takes so long
it is too fast = This is too fast for me
how do i start a second drone = launch(function, *arguments)
several drones at the same time = launch(function, *arguments) | Sharing the work | The drones take everything from each other
how do i solve the radio puzzles = How to tackle any puzzle | The framework
how do i answer a signal = receive() and send(answer)
what is a list = List | Lists: many values in a row
how do i sort a list = Sorting by a yardstick | Ready-made helpers | Changing a list
how do i find the biggest number = Finding the best value | Ready-made helpers
how do i round a number = Rounding: round()
random number = What Python brings along
how do i split a word = Taking apart and gluing together | Cutting out a piece
text and number together = “can only concatenate str” or “unsupported operand” | Text is not a number | Putting values into a text
how do i read a file = Writing and reading files
how do i write a comment = Notes | Comment
what does the hash sign do = Notes | Comment
how do i sort mussels = Sorted rows | swap(direction) | Step by step | Food for thought
when should i sell = How do I recognise the top? | The price reacts | sell(item, amount) | Food for thought
how do i make money = I hardly earn any coins | sell(item, amount) | Which good is worth it?
how do i build an engine = craft(item, amount) | Parts | get_recipe(item) | Step by step
i am stuck = Stuck? | I don't know what to do next | When you are stuck
where do i find the solution = Stuck?
how do i save the game = Is my progress safe?
bigger font = The text is too small for me
the game is laggy = The game stutters
how do i start over = Starting over
which keys are there = Keys
how do i turn the camera = Camera
how do i install python = Python on your computer
mussel = Mussels
mussels = Mussels
drill = Drills
crystal = Crystals
buoy = Radio buoys
drones = Fleet | The drone does not move | launch(function, *arguments) | launch() does not start another drone | The drones take everything from each other
loops = 3. Loops
can_collect = can_collect()
move = move(direction)
measure = measure()
break = break: leave early
lambda = lambda: a function in one line
if = if: only when
and = Combining
none = None: nothing there | Something about “NoneType”
how do i go up = move(direction) | Finding your way
move the drone to the right = move(direction) | Finding your way
make the drone wait = How do I make the drone wait? | while: as long as something is true | can_collect() | Time | Duration of actions (without speed upgrade)
only do something sometimes = if: only when | Conditions
what if the condition is false = else: otherwise | Condition | elif: another option | A line is never reached
how often does the loop run = for: a fixed number of times | Why loops?
stop an endless loop = break: leave early | Endless loop | The program is stuck, nothing moves
forgot a bracket = SyntaxError: Python does not understand a line
understand the error message = Step 1: read the message | There is red text at the bottom. What now? | Mistakes are normal
what does indentationerror mean = IndentationError: the indentation is wrong
varible = Variable | Variables: remembering something
fucntion = Function | More about functions
which command builds things = build(Thing.DRILL) | build(Thing.CRYSTAL) | build(Thing.BEACON) | build(Thing.MUSSEL) | Building | build() does nothing
temperature of the drill = measure() | build(Thing.DRILL) | My drills burn out
drill explodes = My drills burn out
count nodules = Commands that answer | Counting | All resources and parts
how much ore do i have = Commands that answer | All resources and parts
restart the program = My change has no effect | Running your program | Starting over
run two programs at once = launch(function, *arguments) | Sharing the work | Files | Files of your own | Practising while the farm runs
reverse a list = Changing a list | Solutions for sum, max and reverse | Ready-made helpers | Cutting out a piece
count letters = Solution for count | Asking a text questions | Counting | Level 2: count
decode secret message = Solution for caesar | Level 2: caesar
prime numbers = Solution for primes | Level 3: primes
how do i get pearls = My mussels hardly give any pearls | Sorted rows | build(Thing.MUSSEL)
how do i get data = receive() and send(answer) | build(Thing.BEACON) | Level 1 (4 data) | How to tackle any puzzle
where is the relic = I can't find the wreck | sonar() | Way 1: warmer, colder
can i lose my game = Is my progress safe?
get back an old version of my code = I broke my program
are there shortcuts = Keys
is this real python = Real Python
what comes after the game = What comes after the game? | The station is built. What now? | Ideas for your own projects | Python on your computer
storm = Events in the sea | What is this about? | get_event()
chest = Fetching a chest
what is a parameter = Parameter
get_ = get_cost(...) | get_level(upgrade) | get_price(item) | get_recipe(item) | get_event()
can_col = can_collect()
difference between while and for = while: as long as something is true | for: a fixed number of times | Why loops? | while True: forever
how do i use if and else together = else: otherwise | if: only when | elif: another option | Conditions
make text upper case = Changing text
`,
};
const NOTHING = { de: ['', '   ', 'xyzqq', 'pizza bestellen', '???'], en: ['', '   ', 'xyzqq', 'order a pizza', '???'] };

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const verbose = process.argv.includes('-v'), only = process.argv.slice(2).filter((a) => a in ASKED);
let failed = false;
const bad = (...words) => { failed = true; console.log('FEHLER', ...words); };
for (const lang of only.length ? only : ['de', 'en']) {
  const book = JSON.parse(execFileSync(process.env.PYTHON ?? 'python', ['-X', 'utf8', '-c', `import json, sys
sys.path.insert(0, '.')
from game import lang, search, server
lang.current = '${lang}'
print(json.dumps({"handbook": server.texts().HANDBOOK, "hints": search.hints()}))`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }));
  const begin = performance.now(), search = new Search(book.handbook, book.hints, lang), built = performance.now() - begin;
  const place = (hit) => `${hit.title} > ${hit.heading || hit.title}`, names = new Set(search.sections.map(place));
  const good = (hit, wanted) => wanted.some((w) => (w.includes(' > ') ? place(hit) === w : (hit.heading || hit.title) === w || hit.title === w && !hit.heading || hit.title.replace(/^\d+\. /, '') === w && !hit.heading));
  const asked = ASKED[lang].trim().split('\n').map((line) => { const at = line.lastIndexOf(' = '); return [line.slice(0, at), line.slice(at + 3).split(' | ')]; });
  let first = 0, three = 0, shown = 0, slowest = 0;
  for (const [question, wanted] of asked) {
    for (const w of wanted) if (![...names].some((n) => n === w || n.endsWith(` > ${w}`) || n.split(' > ')[0] === w || n.split(' > ')[0].replace(/^\d+\. /, '') === w)) bad('Diesen Abschnitt gibt es nicht:', w);
    const from = performance.now(), hits = search.find(question);
    slowest = Math.max(slowest, performance.now() - from);
    shown += hits.length;
    const at = hits.findIndex((hit) => good(hit, wanted));
    if (at === 0) first++;
    if (at >= 0 && at < 3) three++;
    if (hits.length > 8) bad('Zu viele Treffer:', question, hits.length);
    if (verbose && at !== 0) console.log(at < 0 ? '  –' : `  ${at + 1}.`, question, '→', hits.slice(0, 4).map((h) => h.heading || h.title).join(' / '));
  }
  console.log(`${lang}: ${asked.length} Fragen, ganz oben ${first} (${Math.round(first / asked.length * 100)} %), unter den ersten drei ${three} (${Math.round(three / asked.length * 100)} %), im Schnitt ${(shown / asked.length).toFixed(1)} Treffer, aufgebaut in ${built.toFixed(0)} ms, langsamste Suche ${slowest.toFixed(1)} ms`);
  if (first < asked.length * FIRST || three < asked.length * THREE) bad('Die Suche findet zu wenig');
  for (const question of NOTHING[lang]) if (search.find(question).length) bad('Hier sollte nichts kommen:', JSON.stringify(question), search.find(question).map((h) => h.heading || h.title));
  // Ein Befehl steht mit seinem eigenen Abschnitt ganz oben, auch wenn er erst halb getippt ist
  for (const { heading } of search.sections) {
    const name = /^([a-z_]{4,})\(/.exec(heading)?.[1];
    if (!name || name === 'build') continue;
    for (const part of [name, `${name}()`, name.slice(0, -1)]) if (!(search.find(part)[0]?.heading ?? '').startsWith(name)) bad(`„${part}“ zeigt zuerst`, search.find(part)[0]?.heading);
  }
}
console.log(failed ? 'NICHT IN ORDNUNG' : 'ALLES OK');
process.exit(failed ? 1 : 0);
