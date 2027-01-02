"""Verbindet Engine und 3D-Oberfläche (web/) über einen kleinen lokalen Webserver.

Der Server ist nur auf diesem Rechner erreichbar. Jede Anfrage braucht einen zufälligen
Schlüssel, damit keine Webseite im Browser heimlich Code ausführen kann.
"""
import base64
import hashlib
import http.client
import json
import keyword
import mimetypes
import os
import platform
import re
import secrets
import shutil
import sys
import threading
import time
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from . import balance as B
from . import closer, coach, course, crash, desk, desktop, developer, docs, docs_en, feats, freeplay, headstart, lang, missions, names, news, orders, parcel, practice, projects, riddles, sea, sights, search, story, takeaway, toolbox, trials
from .engine import Session
from .lang import pick, tr
from .runner import API
from .scenery import Scenery
from .update import Updater, source
from .versions import PROVEN, Versions
from .world import SAVE_VERSION, World

NAME = desktop.NAME
WEB = os.path.join(desktop.ROOT, "web")
DATA = desktop.data_dir()
TIME = "%Y-%m-%d_%H-%M-%S"
DELETED = 10   # so viele gelöschte Skripte lassen sich zurückholen
BACKUP_NAME = re.compile(r"\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d")
# Der erste Spielstand liegt direkt in DATA, jeder weitere in DATA/runs/ZEITPUNKT
FIRST_RUN = "main"
RUN_NAME = re.compile(BACKUP_NAME.pattern + r"(_\d+)?")
PORTS = range(47613, 47633)
FRAME = 1 / 30
MAX_BODY = 5_000_000
# Woran ein zweiter Start erkennt, dass genau dieses Spiel schon läuft. Ein anderer Benutzer
# auf demselben Rechner hat einen anderen Ordner und bekommt sein eigenes Spiel.
IDENTITY = {"app": NAME, "data": hashlib.sha256(
    os.path.normcase(os.path.abspath(DATA)).encode("utf-8", "replace")).hexdigest()[:16]}
# Diese Dateinamen sind unter Windows für Geräte reserviert
RESERVED = {"con", "prn", "aux", "nul", *(f"{n}{i}" for n in ("com", "lpt") for i in range(10))}

# Fest eingetragen, weil Windows hier sonst die Einstellungen anderer Programme übernimmt
for _kind, _end in (("text/html", ".html"), ("text/css", ".css"), ("text/javascript", ".js"),
                    ("image/svg+xml", ".svg"), ("font/woff2", ".woff2"), ("audio/mpeg", ".mp3")):
    mimetypes.add_type(_kind, _end)


def read_file(path, encoding="utf-8", errors="strict", attempts=20):
    """Liest eine Textdatei und wartet kurz, falls ein Virenscanner oder eine Sicherung sie gerade sperrt."""
    while True:
        try:
            with open(path, encoding=encoding, errors=errors) as f:
                return f.read()
        except PermissionError:
            attempts -= 1
            if attempts <= 0 or os.path.isdir(path):
                raise
            time.sleep(0.05)


# Was zu einem Spielstand gehört und nicht zum Rechner, denn dort spielen vielleicht mehrere. So beginnt jedes neue Spiel:
# experienced: kann schon programmieren, also keine Übungen und weniger Hilfe von selbst.
# explain: neben if und while zeigen, wie die Frage ausging, und erklären, warum nichts passiert ist
# tips: kleine Hinweise auf Knöpfe, die man gerade brauchen könnte
HABITS = {"experienced": False, "explain": True, "tips": True}


def load_settings():
    """language: "auto", "de" oder "en", updates: automatisch aktualisieren?
    story: am Anfang jedes Abschnitts einen Logbuch-Eintrag zeigen?
    run: welcher Spielstand gerade gespielt wird
    experienced, explain: siehe HABITS, gehören inzwischen zum Spielstand und gelten hier nur noch für die, in denen sie noch nicht stehen"""
    settings = {"language": "auto", "updates": True, "experienced": False, "explain": True, "story": True, "run": FIRST_RUN}
    try:
        settings.update(json.loads(read_file(os.path.join(DATA, "settings.json"))))
    except (OSError, ValueError, TypeError):
        pass
    return settings


def store_setting(**changes):
    write_file(os.path.join(DATA, "settings.json"), json.dumps({**load_settings(), **changes}))


def texts():
    return tr(docs, docs_en)


def write_file(path, text):
    """Ersetzt die Datei in einem Schritt. Auch bei Absturz oder Stromausfall bleibt so immer
    entweder der alte oder der neue Inhalt ganz erhalten."""
    with open(path + ".tmp", "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
        f.flush()
        os.fsync(f.fileno())
    for attempt in range(25):
        try:
            return os.replace(path + ".tmp", path)
        except PermissionError:   # z. B. kurz durch Virenscanner oder Sicherung gesperrt
            if attempt == 24:
                raise
            time.sleep(0.08)


def free_path(path, ending=""):
    """path, oder mit einer Nummer dahinter, falls es das schon gibt."""
    number, base = 1, path
    while os.path.exists(path + ending):
        number += 1
        path = f"{base}_{number}"
    return path + ending


def run_folder(run):
    return DATA if run == FIRST_RUN else os.path.join(DATA, "runs", run)


def run_ids():
    """Alle Spielstände, der zuletzt gespielte zuerst."""
    try:
        names = [n for n in os.listdir(os.path.join(DATA, "runs")) if RUN_NAME.fullmatch(n)]
    except OSError:
        names = []
    found = []
    for run in (FIRST_RUN, *names):
        try:
            found.append((os.path.getmtime(os.path.join(run_folder(run), "save.json")), run))
        except OSError:
            pass
    return [run for _, run in sorted(found, reverse=True)]


def run_name(run, data):
    name = data.get("name") if isinstance(data, dict) else None
    if isinstance(name, str) and name:
        return name
    return tr("Spiel 1", "Game 1") if run == FIRST_RUN else tr(f"Spiel vom {run[:10]}", f"Game from {run[:10]}")


class UserError(Exception):
    """Wird dem Spieler als Meldung angezeigt."""


class Slot:
    """Ein Platz für ein laufendes Programm: die Farm oder die Übung daneben."""

    def __init__(self):
        self.session = None
        self.forget()

    def forget(self):
        self.ran = None        # Skripte beim letzten Start
        self.used = []         # die davon benutzten, das gestartete zuerst
        self.edited = []       # seitdem geänderte
        self.started = 0.0     # Spielzeit dabei
        self.failed = None     # Fehler, mit dem dieser Start endete
        self.counted = False   # steht dieser Start schon in der Statistik?
        self.kept = None       # [(Skript, Datei)], sobald diese Fassung aufgehoben ist, siehe Game.keep_versions

    @property
    def running(self):
        return self.session is not None and self.session.running

    def stop(self):
        if self.running:
            self.session.stop()

    def state(self, drain, world, explain, examiner):
        """Was die Oberfläche über dieses Programm wissen muss. explain: siehe load_settings"""
        session, running = self.session, self.running
        # Erst abwarten, ob die Mission damit geschafft ist. „Es ist nichts passiert“ wäre dann falsch, siehe Game._solved
        if session and not running and not session.explained and time.monotonic() - session.ended > 0.5 and not examiner.busy(self.used[0] if self.used else None):
            session.explained = True
            if explain and not session.stopped and not session.error and (why := coach.why_nothing(world, session)):
                session.output.append(("why", why))
        asking = session.asking if running else None
        state = {"running": running, "paused": session.paused if running else None, "ask": asking[1] if asking else None,
                 "line": session.line if running else None, "log": drain(session.output) if session else [], "error": None,
                 "start": session.number if session else 0,
                 # Wie die Fragen von if und while ausgingen: im Einzelschritt und sobald das Programm fertig ist
                 "asked": session.asked if session and explain and (not running or session.paused is not None) else [],
                 # Für den Hinweis, dass noch die alte Fassung läuft
                 "used": self.used if running else [], "edited": self.edited if running else []}
        if session and not running and session.error and not state["log"]:
            session.error["hint"] = coach.hint(session.error, self.ran or {})
            state["error"] = self.failed = session.error
            session.error, session.explained = None, True   # der Fehler sagt schon alles, „nichts passiert“ wäre daneben falsch
        return state


class Game:
    """Spielstand, Skripte und laufende Programme.

    farm ist das Programm im eigentlichen Spiel, lab die Übung daneben (siehe practice.py). Wohin ein Start gehört, sagt der Dateiname.
    """

    def __init__(self):
        self.lock = threading.RLock()       # schützt die Welt
        self.commands = threading.Lock()    # ein Befehl nach dem anderen
        self.saving = threading.RLock()     # schützt die Dateien, immer vor self.lock nehmen
        self.farm, self.lab = Slot(), Slot()
        self.notice = None
        self.reset = 0
        self.offered = None                 # heute angebotene Auffrischung
        self.run = None                     # Kennung des Spielstands, siehe run_folder
        self.crashed = crash.pending()   # was beim letzten Mal schiefging
        self.pace = 1                       # Zeitraffer der Farm, beginnt bei jedem Spielstart wieder normal
        self.rush = 1                       # noch schneller, nur im Entwicklermodus
        runs, last = run_ids(), load_settings()["run"]
        self.updated = self._open(last if last in runs else runs[0] if runs else FIRST_RUN)
        self.scenery = Scenery(DATA)
        self.updater = Updater(DATA)
        if load_settings()["updates"]:
            self.updater.start()

    # ---------------------------------------------------------- Spielstand
    @property
    def script_folder(self):
        return os.path.join(run_folder(self.run), "scripts")

    @property
    def save_file(self):
        return os.path.join(run_folder(self.run), "save.json")

    def _open(self, run):
        """Wechselt zu diesem Spielstand. Gibt die Version zurück, die ihn zuletzt gespielt hat, wenn es eine andere war, sonst None."""
        with self.saving, self.lock:
            before, self.run = self.run, run
            try:
                os.makedirs(self.script_folder, exist_ok=True)
                updated = self._back_up()
            except BaseException:
                self.run = before
                raise
            self.name = None                # vom Spieler vergeben
            self.habits = dict(HABITS)
            self.developer = False          # ob das der Spielstand des Entwicklermodus ist, siehe developer.py
            self.world = self._load()
            self.counted = time.monotonic()   # bis hierhin ist die Spielzeit gezählt, siehe cmd_played
            self.farm, self.lab = Slot(), Slot()
            self.versions = Versions(os.path.join(run_folder(run), "versions"), write_file, read_file)
            self.training = None            # Mission, die gerade freiwillig wiederholt wird
            self.trained = False            # ... und ob sie schon geschafft ist
            self.lab_world = self.lab_key = None
            self.code = missions.Code()     # was in den Skripten steht
            self.lab_code = None            # was in der Übungsdatei steht
            self.lab_files = {}             # sie und was sie importiert
            self.broken = set()             # Skripte, die zuletzt mit einem Fehler stehen blieben
            self.long_ways = {}             # Programme, denen nur noch der Baustein der Mission fehlt: Name -> (Skripte, Hinweis)
            self.farm_files = None          # (Name, Skripte) des Programms, in dem alles Verlangte vorkommt
            self.examiner = trials.Examiner(self.lock)
            self.seeker = closer.Seeker()
            self._code_state = None
            self._code_checked = 0.0
            self.desk = self._load_desk(run)
            if self.desk["seen"] is None:
                self.desk["seen"] = self._seen_before()
            self.world.record.look(self.world)   # was schon vor diesem Start geschafft war, wird nicht gefeiert
            self.reset += 1
            self.try_save()                 # hält die Version fest, siehe _back_up
            if not self.scripts() and not self.locked:
                self.write_script("main.py", texts().FIRST_SCRIPT)
        return updated

    def _back_up(self):
        """Kopiert Spielstand und Skripte, bevor eine andere Version sie zum ersten Mal anfasst."""
        try:
            data = json.loads(read_file(self.save_file))
            if data.get("version", 1) > SAVE_VERSION:
                raise SystemExit(tr(
                    f"Dein Spielstand stammt aus einer neueren Version von {NAME}. Bitte installiere die "
                    "neueste Version. Dein Spielstand bleibt unverändert.",
                    f"Your progress comes from a newer version of {NAME}. Please install the latest "
                    "version. Your progress has not been changed."))
            before = data.get("app")
        except FileNotFoundError:
            return False
        except PermissionError:   # gesperrt heißt nicht beschädigt
            raise SystemExit(tr(
                "Ein anderes Programm benutzt gerade deinen Spielstand. Warte einen Moment und versuch es noch einmal.",
                "Another program is using your save file right now. Wait a moment and try again.")) from None
        except (OSError, ValueError, AttributeError, TypeError):
            before = None   # beschädigt, darum kümmert sich _load
        if before == desktop.VERSION:
            return False
        backups = os.path.join(run_folder(self.run), "backups")
        folder = os.path.join(backups, time.strftime(TIME))
        try:
            shutil.copytree(self.script_folder, os.path.join(folder, "scripts"))
            shutil.copy2(self.save_file, folder)
            for old in sorted(n for n in os.listdir(backups) if BACKUP_NAME.fullmatch(n))[:-5]:
                shutil.rmtree(os.path.join(backups, old), ignore_errors=True)
        except (OSError, shutil.Error):
            pass   # z. B. Platte voll: lieber ohne Kopie spielen als gar nicht
        return before   # die Version, die den Spielstand zuletzt hatte, oder None

    def _load(self):
        if not os.path.exists(self.save_file):
            return World()
        try:
            data = json.loads(read_file(self.save_file))
            world = World.from_dict(data)
            self.name = data.get("name")
            self.developer = data.get("developer") is True
            self.habits = self._habits(data)
            return world
        except Exception:   # beschädigte Dateien können überall im Aufbau scheitern
            backup = free_path(self.save_file, ".defekt")
            try:
                os.replace(self.save_file, backup)
            except OSError:
                pass
            self.notice = tr(
                f"Der Spielstand war beschädigt, deshalb beginnt ein neues Spiel. Die alte Datei liegt hier:\n\n{backup}",
                f"The save file was damaged, so a new game begins. The old file is here:\n\n{backup}")
            return World()

    @property
    def experienced(self):
        return self.habits["experienced"]

    @property
    def explain(self):
        return self.habits["explain"]

    @staticmethod
    def _habits(data):
        """Bis 1.1.12 galt beides für alle Spielstände zusammen. Die von damals behalten, was eingestellt war."""
        settings = load_settings()
        return {key: bool(data.get(key, settings.get(key, usual))) for key, usual in HABITS.items()}

    def _change(self, **habits):
        with self.lock:
            self.habits.update(habits)
        self.save()

    @staticmethod
    def _save_data(name, world, dev=False, habits=HABITS):
        return {"app": desktop.VERSION, "name": name, **habits, **({"developer": True} if dev else {}), **world.to_dict()}

    def save(self):
        with self.saving:
            with self.lock:
                path = self.save_file
                data = json.dumps(self._save_data(self.name, self.world, self.developer, self.habits))
            write_file(path, data)

    def try_save(self):
        """Fürs Speichern nebenbei: Klappt es gerade nicht, folgt gleich der nächste Versuch."""
        try:
            self.save()
        except OSError:
            pass

    # ------------------------------------------------------------- Skripte
    def _load_desk(self, run):
        """Ordnung der Skripte und Haltepunkte, siehe desk.py"""
        folder = run_folder(run)
        try:
            found = os.listdir(os.path.join(folder, "scripts"))
            return desk.clean(json.loads(read_file(os.path.join(folder, "desk.json"))), found)
        except (OSError, ValueError):
            return dict(desk.EMPTY)

    def _seen_before(self):
        """Bis 1.1.12 war nicht je Spielstand vermerkt, was schon gezeigt wurde. Wer weit gespielt hat, bekommt die Hinweise für den Anfang nicht noch einmal."""
        world, keys = self.world, [m.key for m in missions.MISSIONS]
        if not world.mission:
            return []
        here = min(world.mission, len(keys) - 1)
        result = ["tour", f"news:{keys[here]}", f"log:{next(key for key in reversed(keys[:here + 1]) if key in missions.SECTIONS)}"]
        if here > keys.index("first_move") + 5:
            result += ["tip:help", "tip:book", "tip:step"]
        if world.fastest > 1:
            result += ["tip:fast", f"pace:{world.fastest}"]
        # Von den Rätseln und Projekten, die schon länger offen sind, bietet die Karte nur das neueste an. Alle anderen stehen im Menü
        for kind, items in (("riddle", riddles.RIDDLES), ("project", projects.PROJECTS)):
            older = [item for item in items if keys.index(item.after) < world.mission][:-1]
            result += [f"aside:{kind}:{older[-1].key}"] if older else []
        return result

    def cmd_desk(self, **changes):
        """order: Reihenfolge der Skripte, away: weggeräumte, stops: Haltepunkte {Skript: [Zeile, ...]}. Was fehlt, bleibt, wie es ist."""
        with self.saving:
            wanted = desk.clean({**self.desk, **changes}, os.listdir(self.script_folder))
            if wanted != self.desk:
                write_file(os.path.join(run_folder(self.run), "desk.json"), json.dumps(wanted))
                self.desk = wanted
        for slot in (self.farm, self.lab):
            # Nach einer Änderung passen die Zeilen nicht mehr zu dem, was gerade läuft. Dort bleibt es beim alten Stand
            if slot.running:
                before, now = slot.session.stops, self.scripts()
                slot.session.set_stops({n: (wanted["stops"] if slot.ran.get(n) == now.get(n) else before).get(n, []) for n in slot.used})

    def scripts(self, patient=True):
        """Alle Skripte {Name: Inhalt}. Was gerade gesperrt ist (Virenscanner, Sicherung), steht danach in self.locked."""
        names = sorted((n for n in os.listdir(self.script_folder) if n.endswith(".py")),
                       key=lambda n: (n != "main.py", n.lower()))
        result, locked = {}, []
        for name in names:
            path = os.path.join(self.script_folder, name)
            try:
                result[name] = read_file(path, "utf-8-sig", "replace", 10 if patient else 1)
            except OSError:
                if os.path.isfile(path):   # sonst ein Ordner, oder gerade gelöscht
                    locked.append(name)
        self.locked = locked
        return result

    def _path(self, name):
        # Im Ordner darf auch liegen, was sich nicht importieren lässt, z. B. "mein-test.py"
        if not (isinstance(name, str) and name.endswith(".py")
                and (name[:-3].isidentifier() or name in os.listdir(self.script_folder))):
            raise UserError(tr(
                "Nur Buchstaben, Ziffern und _ benutzen und nicht mit einer Ziffer beginnen.",
                "Only use letters, digits and _, and don't start with a digit."))
        return os.path.join(self.script_folder, name)

    def write_script(self, name, content):
        write_file(self._path(name), content)

    def keep_versions(self):
        """Hebt die Skripte des Farmprogramms auf, sobald es fehlerfrei fertig ist oder lange genug fehlerfrei läuft."""
        with self.saving:
            slot, session = self.farm, self.farm.session
            if session is None or slot.ran is None:
                return
            if session.error or slot.failed:   # doch noch abgebrochen: Diese Fassung funktioniert nicht
                for name, file in slot.kept or ():
                    self.versions.drop(name, file)
                slot.kept = []
            elif slot.kept is None and (self.world.time - slot.started >= PROVEN or not session.running and not session.stopped):
                try:
                    made = [(name, self.versions.keep(name, slot.ran[name])) for name in slot.used if name in slot.ran]
                    slot.kept = [(name, file) for name, file in made if file]
                except OSError:
                    pass   # nächster Versuch folgt gleich

    def cmd_versions(self, name):
        """Frühere Fassungen, die liefen, die neueste zuerst."""
        self._path(name)   # prüft den Namen
        self.keep_versions()
        return {"versions": [] if practice.mission_of(name) else self.versions.list(name)}

    def cmd_put_aside(self, name, content):
        """Hebt den jetzigen Stand auf, bevor eine frühere Fassung ihn ersetzt."""
        self._path(name)
        with self.saving:
            self.versions.keep(name, content, still_open=True)

    def _check_missions(self):
        """Liest geänderte Skripte neu ein (auch aus VS Code) und hakt Missionen ab."""
        now = time.monotonic()
        if now - self._code_checked > 0.25:
            self._code_checked = now
            try:
                with os.scandir(self.script_folder) as files:
                    found = sorted((f.name, f.stat().st_mtime_ns, f.stat().st_size)
                                   for f in files if f.name.endswith(".py"))
                focus, mission = self.focus, self.current
                if (found, focus, mission) != self._code_state:
                    scripts = self.scripts(patient=False)
                    if self.locked:   # sonst gälte das Skript als gelöscht, und die Mission bliebe offen
                        raise PermissionError(self.locked[0])
                    farm = {n: text for n, text in scripts.items() if not practice.mission_of(n)}
                    self.code = missions.analyse(farm)
                    name = practice.file_name(focus) if focus else None
                    self.lab_files = {n: scripts[n] for n in missions.used_files(scripts, name)} if name in scripts else {}
                    self.lab_code = missions.analyse(self.lab_files) if self.lab_files else None
                    self.world.record.most("lines", sum(bool(line.strip()) and not line.strip().startswith("#") for text in farm.values() for line in text.split("\n")))
                    self.farm_files = self._complete(farm, {n: changed for n, changed, _ in found})
                    self.long_ways = self._nearly(farm)
                    for slot in (self.farm, self.lab):
                        if slot.ran is not None:
                            slot.edited = [n for n in missions.changed(slot.ran, scripts) if n in slot.used or n in farm]
                    self._code_state = found, focus, mission
            except OSError:
                pass  # Datei wird gerade geschrieben, nächster Versuch folgt gleich
            self._count()
        world = self.world
        world.free.update(world)
        self._examine()
        if self.training:
            if not self.trained and self.lab_code and self.training.done(self.lab_world, self.lab_code):
                self.trained = True
                self._solved(self.training)
                self._also(self.training, self.lab_code, self.lab)
                if self.building:
                    projects.finish(world, self.training)
                else:
                    self._explain_zero(self.training, self.lab)
                    world.learned(self.training.key)
                    world.record.star(self.training, self.lab_files)
                if self.training is self.offered:
                    world.refreshed = practice.today()
        elif self.lab_code and self.focus.done(world, self.lab_code):   # in der Übungsdatei gelöst
            world.learned(self.focus.key)
            self._solved(self.focus)
            self._also(self.focus, self.lab_code, self.lab)
            world.record.star(self.focus, self.lab_files)
            world.mission += 1
            self._look_again()
        world.ordered = not (self.experienced or self.developer)
        before, mission = self.focus, self.current
        missions.advance(world, self.code, self.experienced and not self.developer)   # dort soll jede Mission stehen bleiben, zu der man springt
        if mission is not self.current and mission.key not in world.skipped:
            world.record.star(mission, self.farm_files[1] if self.farm_files else {n: self.farm.ran.get(n, "") for n in self.farm.used} if self.farm.ran else None)
        if mission is not self.current:
            self._solved(mission)
        if mission is not self.current and mission.key in world.proven and mission.key not in world.skipped:
            self._explain_zero(mission, self.farm)
            self._also(mission, self.code, self.farm)
        if self.focus is not before:
            self._look_again()

    def _solved(self, mission):
        """Womit eine Mission geschafft ist, das hat etwas gebracht. Dann fragt sich niemand mehr, warum nichts passiert ist."""
        if not mission.upgrade:
            for slot in (self.farm, self.lab):
                if slot.session:
                    slot.session.explained = True

    def _count(self):
        """Führt die Statistik über gestartete Programme."""
        world, record = self.world, self.world.record
        for slot, place in ((self.farm, world), (self.lab, self.lab_world)):
            session = slot.session
            if session is None or place is None or not slot.used:
                continue
            name, seconds = slot.used[0], place.time - slot.started
            if session.error or slot.failed:
                self.broken.add(name)
                slot.counted = True
                continue
            if session.paused is not None and session.line and session.line[1] in session.stops.get(session.line[0], ()):
                record.most("stops", 1)
            if slot is self.farm:
                record.most("longest", seconds)
                record.most("crew", len(place.drones))
            if not slot.counted and (seconds >= PROVEN or not session.running and not session.stopped):
                slot.counted = True
                if name in self.broken:
                    self.broken.discard(name)
                    record.counts["fixed"] += 1
        record.look(world)

    def cmd_progress(self):
        """Statistik und Erfolge, siehe feats.py"""
        with self.lock:
            self._count()
            return feats.progress(self.world)

    def cmd_played(self, seconds=0):
        """Zählt die Zeit dazu, in der wirklich gespielt wurde. Wann das ist, weiß die Oberfläche: web/js/played.js. Mehr, als seit dem
        letzten Mal vergangen ist, kommt nie dazu, auch nicht mit zwei offenen Fenstern."""
        with self.lock:
            now = time.monotonic()
            if type(seconds) in (int, float) and seconds > 0:
                self.world.played["seconds"] += min(seconds, now - self.counted)
            self.counted = now
            return dict(self.world.played)

    def cmd_riddle(self, key, answer):
        """Antwort auf ein Rätsel, siehe riddles.py"""
        with self.lock:
            result = riddles.solve(self.world, key, answer)
        if result is None:
            raise UserError(tr("Dieses Rätsel ist noch nicht dran.", "This puzzle is not available yet."))
        return result

    def cmd_peeked(self, key):
        """Der Spieler hat sich die Lösung zeigen lassen. Den Stern „Selbst gelöst“ gibt es dafür nicht."""
        if key in {m.key for m in missions.MISSIONS}:
            self.world.record.peeked.add(key)
            headstart.peeked(self.world, key)

    def _complete(self, farm, changed):
        """Das zuletzt bearbeitete Programm, in dem schon alles vorkommt, was die Mission verlangt, oder None."""
        mission = self.current
        if mission and mission.trial:
            for name in sorted(farm, key=lambda n: changed.get(n, 0), reverse=True):
                files = {n: farm[n] for n in missions.used_files(farm, name)}
                code = missions.analyse(files)
                if not code.broken and not mission.missing(code):
                    return name, files
        return None

    def _nearly(self, farm):
        """Programme, die schon laufen könnten, denen aber noch der Baustein fehlt, um den es in der Mission geht."""
        mission, found = self.training or self.current, {}
        if mission and mission.wants_code:
            for name, files in [*((n, {f: farm[f] for f in missions.used_files(farm, n)}) for n in farm), (practice.file_name(mission), self.lab_files)]:
                often = files and mission.looped and coach.written_out(mission, files)
                hint = coach.praise(mission, *often) if often else files and coach.only_lacks(mission, missions.analyse(files))
                if hint:
                    found[name] = files, hint
        return found

    def _also(self, mission, code, slot):
        """Geschafft, aber umständlicher als nötig: danach ein freundlicher Hinweis. Wer schon programmieren kann, braucht keinen."""
        hint = slot.session and code and not self.experienced and missions.shorter(mission, code)
        if hint:
            slot.session.output.append(("info", tr(f"Dein Weg stimmt! {hint}", f"Your way is right! {hint}")))

    def _long_way(self):
        """Der Hinweis dazu, aber erst, wenn das Programm so gestartet wurde. Wer noch tippt, wird nicht gestört."""
        for slot in (self.lab,) if self.training else (self.farm, self.lab):
            files, hint = self.long_ways.get(slot.used[0], (None, None)) if slot.used else (None, None)
            if files and slot.ran and not slot.failed and not slot.session.error and all(slot.ran.get(n) == text for n, text in files.items()):
                return hint
        return None

    def _explain_zero(self, mission, slot):
        """„Merk dir etwas“ ist geschafft, aber es kam 0 heraus, weil nichts reif war. Das soll niemanden verwirren."""
        if mission.key == "remember" and slot.session and not slot.session.harvests:
            slot.session.output.append(("info", tr(
                "Dein Programm stimmt! Diesmal kam 0 heraus, weil unter der Drohne noch nichts reif war. Es wächst nur etwas, solange ein Programm läuft. "
                "Schreib wait(5) ganz an den Anfang, dann siehst du, wie viel einmal Einsammeln bringt.",
                "Your program is right! This time it showed 0 because nothing was ripe below the drone yet. Things only grow while a program is running. "
                "Put wait(5) at the very start and you will see how much collecting once brings.")))

    def _examine(self):
        """Lässt den Code unsichtbar laufen, wenn alles Verlangte darin vorkommt."""
        mission = self.training or self.current
        if not mission or not mission.trial or self.training and self.trained:
            return
        world, slot, found = self.lab_world if self.training else self.world, self.farm, None if self.training else self.farm_files
        if self.lab_code and not self.lab_code.broken and not mission.missing(self.lab_code):
            slot, found = self.lab, (practice.file_name(mission), self.lab_files)
        if found and not any(line.strip() and not line.strip().startswith("#") for line in found[1].get(found[0], "").splitlines()):
            found = None   # noch nichts geschrieben: Da ist auch nichts „fast geschafft“
        if found is None:
            self.examiner.forget()
            world.proven.discard(mission.key)
            world.shown.discard(mission.key)
            return
        name, files = found
        started = bool(slot.ran) and slot.used[:1] == [name] and all(slot.ran.get(n) == text for n, text in files.items())
        self.examiner.look(world, mission, files, name, started)
        # Abgehakt wird erst, wenn der Spieler genau diesen Code gestartet und arbeiten gesehen hat
        if started and trials.watched(slot, (self.lab_world if slot is self.lab else self.world).time, self.examiner.ends):
            world.shown.add(mission.key)
        else:
            world.shown.discard(mission.key)

    def _look_again(self):
        """Es gehört jetzt eine andere Übungsdatei zur Aufgabe."""
        self.lab_code = self._code_state = None
        self._code_checked = 0.0

    # ------------------------------------------------------------- Übungen
    @property
    def current(self):
        """Die aktuelle Mission, oder None, wenn alle geschafft sind."""
        return missions.MISSIONS[self.world.mission] if self.world.mission < len(missions.MISSIONS) else None

    @property
    def focus(self):
        """Die Mission, zu der es gerade eine Übungsdatei gibt, oder None."""
        return self.training or (self.current if self.current and self.current.bench is not None else None)

    @property
    def on_field(self):
        """Ob statt der Farm das Übungsfeld zu sehen ist."""
        return self.training is not None and self.training.bench is None

    @property
    def building(self):
        """Ob gerade ein Projekt offen ist statt einer früheren Mission."""
        return isinstance(self.training, projects.Project)

    def _prepare_lab(self, mission):
        """Ein frisches Übungsfeld, falls diese Mission noch keins hat."""
        if self.lab_key != mission.key:
            self.lab.stop()
            self.lab = Slot()
            self.lab_world, self.lab_key = practice.field(mission), mission.key
            if mission is self.current and not self.training:
                self.lab_world.passed = self.world.passed

    def _slot(self, name):
        return self.lab if practice.mission_of(name) else self.farm

    def cmd_practice(self, key=None):
        """Öffnet die Übungsdatei der aktuellen Mission, oder mit key die Wiederholung einer früheren."""
        with self.lock:
            world, old = self.world, None
            if key is None:
                mission = self.focus
                if mission is None:
                    raise UserError(tr("Zu dieser Mission gibt es keine Übung.", "There is no exercise for this mission."))
            else:
                mission = practice.by_key(key)
                if isinstance(mission, projects.Project):
                    if projects.needs(mission) > world.mission:
                        raise UserError(tr("Dieses Projekt ist noch nicht dran.", "This project is not open yet."))
                elif mission is None or mission.upgrade or mission not in missions.MISSIONS[:world.mission]:
                    raise UserError(tr("Diese Mission kannst du noch nicht wiederholen.", "You can't repeat this mission yet."))
                self.offered = practice.refresh(world)
                self.lab_key = None
                self.training, self.trained = mission, False
            self._prepare_lab(mission)
            name, scripts = practice.file_name(mission), self.scripts()
            if self.training and not self.building and mission.key not in world.attempts:   # von vorn, die alte Fassung wird aufgehoben
                old = scripts.pop(name, None)
                world.attempts.add(mission.key)
                world.record.peeked.discard(mission.key)   # neuer Versuch, neue Chance
            if old and old.strip():
                folder = os.path.join(run_folder(self.run), "practice_backup")
                os.makedirs(folder, exist_ok=True)
                write_file(free_path(os.path.join(folder, f"{name[:-3]}_{time.strftime(TIME)}"), ".py"), old)
            if name not in scripts:
                # Die allererste Mission heißt „Klick auf Start“: Dafür muss schon etwas dastehen
                first = mission is missions.MISSIONS[0]
                self.write_script(name, texts().FIRST_SCRIPT if first else practice.first_code(mission, scripts))
            self._look_again()
        return {"name": name, "content": read_file(self._path(name), "utf-8-sig", "replace")}

    def cmd_end_practice(self):
        """Zurück zur eigentlichen Mission."""
        self.lab.stop()
        with self.lock:
            self.training, self.trained, self.lab_world, self.lab_key = None, False, None, None
            self.lab = Slot()
            self._look_again()

    def cmd_skip_refresh(self):
        """Heute keine Auffrischung mehr anbieten."""
        self.world.refreshed = practice.today()

    # ------------------------------------------------------------- Befehle
    @property
    def session(self):
        return self.farm.session

    @property
    def running(self):
        return self.farm.running

    @property
    def ran(self):
        return self.farm.ran

    def cmd_init(self):
        api = [{"name": n, "kind": "function" if callable(v) and not isinstance(v, type)
                else "class" if isinstance(v, type) else "constant",
                "members": [{"name": m.name, "title": names.title(n, m.name), "needs": names.needs(n, m.name)} for m in v] if n in docs.ENUMS else None,
                "needs": B.LOCKS.get(n),
                "doc": texts().API.get(n)} for n, v in sorted(API.items())]
        notice, self.notice = self.notice, None   # nur einmal zeigen
        return {
            "items": [{"key": k, "name": pick(n), "one": pick(B.ONE.get(k, n)), "code": f"Item.{code}", "color": c} for k, (code, n, c) in B.ITEMS.items()],
            "upgrades": [{"key": k, "title": pick(t), "code": f"Upgrade.{code}", "text": pick(d), "costs": c, "needs": r}
                         for k, (code, t, d, c, r) in B.UPGRADES.items()],
            "times": {"nodule": B.NODULE_TIME, "crystal": B.CRYSTAL_TIME,
                      "beacon": B.BEACON_TIME, "mussel": B.MUSSEL_TIME, "drill": B.DRILL_HEAT_TIME},
            "lang": lang.current, "language": load_settings()["language"],
            "developer": self.developer, "experienced": self.experienced, "explain": self.explain, "tips": self.habits["tips"], "story": bool(load_settings()["story"]), "feats": feats.titles(), "endings": story.endings(), "sights": sights.every(list(missions.SECTIONS)), "trouble": missions.TROUBLE, "handbook": texts().HANDBOOK, "search": search.hints(), "groups": {i: pick(t) for i, t in course.GROUPS.items()}, "pictures": course.PICTURES,
            "missions": missions.overview(), "riddles": riddles.overview(), "projects": projects.overview(), "stations": headstart.overview(),
            "api": api, "scripts": self.scripts(), "desk": self.desk, "notice": notice,
            "runs": len(run_ids()), "run": run_name(self.run, {"name": self.name}), "run_id": self.run,
            "version": desktop.VERSION, "updated": self.updated, "news": news.since(self.updated) if self.updated else [], "crashed": self.crashed,
            "updates": load_settings()["updates"] if source() else None, "window": desktop.window is not None, "scenery": self.scenery.state()}

    def cmd_seen_news(self):
        """Der Spieler weiß jetzt vom Update. Sonst käme das Fenster nach jedem neuen oder geladenen Spiel wieder."""
        self.updated = None

    def cmd_scripts(self):
        return {"scripts": self.scripts(), "locked": self.locked}

    def cmd_save_script(self, name, content):
        self.write_script(name, content)

    def cmd_create_script(self, name):
        name = re.sub(r"\.py$", "", str(name).strip()) + ".py"
        path = self._path(name)
        if keyword.iskeyword(name[:-3]) or name[:-3].lower() in RESERVED:
            raise UserError(tr(f"„{name[:-3]}“ ist reserviert. Nimm einen anderen Namen.",
                               f"“{name[:-3]}” is reserved. Pick another name."))
        if name[:-3] in sys.stdlib_module_names:
            raise UserError(tr(
                f"„{name[:-3]}“ heißt schon ein Python-Modul. Nimm einen anderen Namen.",
                f"“{name[:-3]}” is already a Python module. Pick another name."))
        if name.lower() in (n.lower() for n in self.scripts()):
            raise UserError(tr("Diese Datei gibt es schon.", "This file already exists."))
        with open(path, "x", encoding="utf-8"):
            pass
        return {"name": name}

    def cmd_delete_script(self, name):
        if name == "main.py":
            raise UserError(tr("main.py kann nicht gelöscht werden.", "main.py can't be deleted."))
        path, bin = self._path(name), os.path.join(run_folder(self.run), "deleted")
        for old in sorted(os.listdir(bin))[:-DELETED + 1] if os.path.isdir(bin) else ():   # nur die letzten bleiben
            shutil.rmtree(os.path.join(bin, old), ignore_errors=True)
        place = free_path(os.path.join(bin, time.strftime(TIME)))
        os.makedirs(place)
        try:
            os.replace(path, os.path.join(place, name))
        except OSError:   # gerade in einem anderen Programm offen, oder schon weg
            os.rmdir(place)
            raise UserError(tr(f"{name} lässt sich gerade nicht löschen. Ist die Datei noch in einem anderen Programm offen?",
                               f"{name} can't be deleted right now. Is the file still open in another program?")) from None
        try:
            os.rename(os.path.join(self.versions.folder, name), os.path.join(place, "versions"))
        except OSError:
            pass   # keine früheren Fassungen, oder ein anderes Programm hat eine davon offen
        self.cmd_desk()   # vergisst, was zu diesem Skript gehörte

    def cmd_restore_script(self, name):
        """Holt ein gelöschtes Skript samt seinen früheren Fassungen zurück, das zuletzt gelöschte zuerst."""
        path, bin = self._path(name), os.path.join(run_folder(self.run), "deleted")
        place = next((os.path.join(bin, p) for p in sorted(os.listdir(bin) if os.path.isdir(bin) else (), reverse=True)
                      if os.path.isfile(os.path.join(bin, p, name))), None)
        if place is None:
            raise UserError(tr(f"{name} ist nicht mehr da.", f"{name} is no longer there."))
        if name.lower() in (n.lower() for n in self.scripts()):
            raise UserError(tr("Diese Datei gibt es schon.", "This file already exists."))
        os.replace(os.path.join(place, name), path)
        try:
            os.rename(os.path.join(place, "versions"), os.path.join(self.versions.folder, name))
        except OSError:
            pass
        shutil.rmtree(place, ignore_errors=True)
        return {"content": read_file(path, "utf-8-sig", "replace")}

    def cmd_run(self, name, step=False, restart=False):
        if restart:
            self.cmd_stop(name)
        slot = self._slot(name)
        if slot.running:
            slot.session.resume()
            return
        if not os.path.exists(self._path(name)):
            raise UserError(tr(f"{name} gibt es nicht mehr.", f"{name} no longer exists."))
        self.keep_versions()   # die vom letzten Start, bevor sie vergessen wird
        with self.lock:
            self._count()
            world, mission = self.world, self.current if not self.training else None
            exercise = practice.mission_of(name)
            if exercise:
                if self.training not in (None, exercise):
                    raise UserError(tr("Gerade ist eine andere Übung offen.", "Another exercise is open right now."))
                self._prepare_lab(exercise)
                practice.supply(exercise, self.script_folder)
                slot, world, mission = self.lab, self.lab_world, exercise
            slot.forget()
            ran = self.scripts()
            slot.used = [name, *sorted(missions.used_files(ran, name) - {name})]
            slot.ran, slot.started = ran, world.time
            self.world.record.counts["starts"] += 1
            if not self.training and name not in toolbox.FILES:
                headstart.started(self.world, self.current)
            if slot is self.farm:
                self.world.record.most("files", len(slot.used))
            if mission and (exercise or name not in toolbox.FILES):
                mission.begin(world)
            world.passed.clear()
            bench = (mission.key, mission.bench) if mission and mission.bench is not None else None
            slot.session = Session(world, self.script_folder, name, step=step, lock=self.lock, bench=bench,
                                   pace=1 if slot is self.lab else self._pace(), stops={n: self.desk["stops"].get(n, []) for n in slot.used})

    def _pace(self):
        """Der gewählte Zeitraffer, aber nie mehr, als sich dieser Spielstand schon verdient hat."""
        return self.rush if self.developer and self.rush > 1 else min(self.pace, self.world.fastest)

    def cmd_set_pace(self, pace):
        """Zeitraffer: Die Farm läuft so viel schneller. Übungen bleiben, wie sie sind."""
        if type(pace) is not int or not 1 <= pace <= self.world.fastest:
            raise UserError("Unknown speed.")
        with self.lock:
            self.pace, self.rush = pace, 1
            if self.farm.running:
                self.farm.session.set_pace(self._pace())

    def cmd_answer(self, text, name=None):
        """Antwort auf input()"""
        slot = self._slot(name)
        if slot.running:
            slot.session.answer(str(text)[:2000])

    def cmd_step(self, name):
        slot = self._slot(name)
        if slot.running:
            slot.session.step()
        else:
            self.cmd_run(name, step=True)

    def cmd_stop(self, name=None):
        """Ohne name beide Programme."""
        for slot in (self.farm, self.lab) if name is None else (self._slot(name),):
            slot.stop()

    def _examine_now(self, patience=2.5):
        """Wartet kurz auf den Probelauf, sonst hieße es „Dein Code sieht gut aus“, obwohl gleich herauskommt, dass etwas nicht stimmt."""
        with self.lock:
            self.examiner.hurry, self._code_checked = True, 0.0
            try:
                self._check_missions()
            finally:
                self.examiner.hurry = False
            thread = self.examiner.thread
        if thread:
            thread.join(patience)

    def cmd_help(self, name):
        """Sieht nach, wo der Spieler hängt. name ist das Skript, das er gerade offen hat."""
        self._examine_now()
        scripts, exercise, slot = self.scripts(), practice.mission_of(name), self._slot(name)
        with self.lock:
            mission, world = self.training or self.current, self.world
            result = {"mission": self._numbers()[mission.key] if mission else len(missions.MISSIONS)}
            if exercise is not None and exercise is not mission or self.training and exercise is None:
                return {**result, "finding": coach.explain_wrong_file(bool(self.training or mission and mission.bench is not None)), "steps": []}
            if exercise:
                self._prepare_lab(exercise)
                world, slot = self.lab_world, self.lab
                scripts = {n: scripts.get(n, "") for n in missions.used_files(scripts, name) | {name}}
            else:   # nur das Programm, zu dem die offene Datei gehört. Andere Skripte zählen auch für die Mission nicht mit
                farm = {n: text for n, text in scripts.items() if not practice.mission_of(n)}
                likely = [files[0] for files in (self.farm_files, slot.used) if files]
                scripts = {n: farm.get(n, "") for n in missions.program(farm, name, likely[0] if likely else None)}
            session, running, ran = slot.session, slot.running, slot.ran
            other = bool(slot.used) and slot.used[0] not in scripts   # gestartet war ein anderes Programm
            if ran is not None:
                ran = None if other else {n: text for n, text in ran.items() if n in scripts}
            checked = bool(exercise) or self.farm_files is not None and name in self.farm_files[1]
            place = self.lab_world if self.training else self.world
            key = mission.key if mission else None
            situation = coach.Situation(
                world, mission, scripts, name, missions.analyse(scripts), ran,
                (session.error or slot.failed) if session and not running and not other else None,
                running, running and session.paused is not None, world.time - slot.started,
                session.silent() if running else 0.0, bool(running and session.asking), session.tested if session else None,
                bool(exercise), self.examiner.verdict if checked else None, checked and key in place.proven, checked and key in place.shown,
                told=self.examiner.told if checked else "")
            seek = coach.wants_closer(situation)
        looking = False
        if seek:   # ohne Sperre, denn dafür laufen Probeläufe
            situation.closer, looking = self.seeker.look(mission, scripts, name)
        with self.lock:
            return {**result, "finding": coach.diagnose(situation), "steps": coach.checklist(situation), "looking": looking}

    def cmd_unlock(self, key):
        if key not in B.UPGRADES:
            raise UserError(tr("Unbekanntes Upgrade.", "Unknown upgrade."))
        with self.lock:
            self.world.ordered = not (self.experienced or self.developer)
            done = self.world.unlock(key)
        if done:
            self.try_save()
        return {"done": done}

    def cmd_free_goal(self, kind, item, amount):
        """Setzt das eigene Ziel im freien Spiel."""
        with self.lock:
            if not self.world.free.aim(self.world, kind, item, amount):
                raise UserError(tr("Dieses Ziel geht nicht.", "This goal is not possible."))
        self.try_save()

    def cmd_free_swap(self):
        """Nimmt die Aufgabe von heute statt einer alten."""
        with self.lock:
            self.world.free.swap(self.world)
        self.try_save()

    def cmd_set_language(self, language):
        """Wirkt auf alle Texte, die danach abgerufen werden. Die Oberfläche lädt sich neu."""
        if language not in ("auto", *lang.LANGUAGES):
            raise UserError("Unknown language.")
        store_setting(language=language)
        lang.use(language)

    def cmd_set_experienced(self, on):
        """Wer schon programmieren kann, überspringt die Übungen. Gilt nur für diesen Spielstand."""
        self._change(experienced=bool(on))

    def cmd_set_explain(self, on):
        """Zeigen, wie die Fragen von if und while ausgingen, und warum nichts passiert ist. Gilt nur für diesen Spielstand."""
        self._change(explain=bool(on))

    def cmd_set_tips(self, on):
        """Kleine Hinweise auf Knöpfe. Gilt nur für diesen Spielstand."""
        self._change(tips=bool(on))

    def cmd_set_story(self, on):
        store_setting(story=bool(on))

    def cmd_set_updates(self, on):
        store_setting(updates=bool(on))
        if on:
            self.updater.start()
        else:
            self.updater.stop()

    def cmd_scenery(self, wish):
        """Bildpaket für „Tiefsee“: load, stop oder remove"""
        {"load": self.scenery.start, "stop": self.scenery.stop, "remove": self.scenery.remove}[wish]()

    def cmd_open_scripts(self):
        desktop.open_folder(self.script_folder)

    def cmd_open_voices(self):
        desktop.open_voices()

    def cmd_feedback(self, kind, text, extra=True, graphics="", preview=False, script=None):
        """Speichert die Nachricht und schickt sie an das Formular. Ob sie wirklich ankam, steht in "sent"."""
        world = self.world
        mission = missions.MISSIONS[world.mission].key if world.mission < len(missions.MISSIONS) else "-"
        details = "\n".join((f"Version: {desktop.VERSION}", f"System: {platform.system()} {platform.version()}",
                             f"Sprache/Language: {lang.current}", f"Mission: {mission}", f"Grafik/Graphics: {graphics[:80]}")) if extra else ""
        if script:   # nur auf Wunsch
            details = f"{details}\n\n{script}:\n{read_file(self._path(script))[:8000]}".strip()
        if preview:
            return {"details": details}
        text = str(text).strip()[:4000]
        if not text:
            raise UserError(tr("Schreib erst etwas hinein.", "Write something first."))
        full = f"{text}\n\n{details}".strip()
        folder = os.path.join(DATA, "feedback")
        os.makedirs(folder, exist_ok=True)
        write_file(free_path(os.path.join(folder, time.strftime(TIME)), ".txt"), f"[{kind}]\n{full}\n")
        # Die Antworten liest nur der Entwickler, deshalb auf Deutsch
        sort = {"bug": "Fehler", "idea": "Idee", "stuck": "Nicht verstanden"}.get(kind, "Anderes")
        return {"sent": self._send(sort, text, details), "text": full}

    @staticmethod
    def _send(sort, text, details):
        """Schickt das Formular ab. Rückgabe: ob es wirklich ankam"""
        fields = {"kind": sort, "text": text, "details": details}
        data = urllib.parse.urlencode({desktop.FEEDBACK_FIELDS[name]: value for name, value in fields.items()}).encode()
        try:
            with urllib.request.urlopen(desktop.FEEDBACK, data, timeout=12) as answer:
                # Geschlossene Formulare leiten um, und falsche Adressen melden trotzdem 200
                return answer.url.split("?")[0].endswith("/formResponse") and b"FB_PUBLIC_LOAD_DATA_" in answer.read(2_000_000)
        except (OSError, http.client.HTTPException):
            return False

    def cmd_page_error(self, text):
        """In der Oberfläche ging etwas schief. Gefragt wird erst beim nächsten Start."""
        crash.note("Oberfläche", str(text)[:8000])

    def cmd_crash_report(self, send, text=""):
        """Die Antwort auf die Frage nach einem Absturz. Kam der Bericht nicht an, fragt das Spiel beim nächsten Start noch einmal."""
        report = self.crashed
        if send is True and report:
            note = str(text).strip()[:2000]
            if not self._send("Fehler", f"Absturzbericht\n\n{note}".strip(), report):
                return {"sent": False}
        self.crashed = None
        crash.forget()
        return {"sent": bool(send is True and report)}

    def cmd_fullscreen(self):
        """Nur im eigenen App-Fenster, im Browser macht das die Oberfläche selbst."""
        if desktop.window is not None:
            desktop.toggle_fullscreen()

    # --------------------------------------------------------- Spielstände
    def cmd_runs(self):
        """Alle Spielstände für „Spiel laden“ und zum Zurücksetzen."""
        self.try_save()
        return {"runs": self._runs()}

    def _runs(self):
        result = []
        for run in run_ids():
            path = os.path.join(run_folder(run), "save.json")
            entry = {"id": run, "active": run == self.run, "state": "ok", "mission": None, "time": 0, "played": None}
            data = None
            try:
                entry["saved"] = os.path.getmtime(path)
                data = json.loads(read_file(path))
                if data.get("version", 1) > SAVE_VERSION:
                    entry["state"] = "newer"
                else:
                    world = World.from_dict(data)
                    entry["time"], entry["played"] = world.time, world.played
                    entry["mission"] = world.mission if world.mission < len(missions.MISSIONS) else None
            except FileNotFoundError:
                continue
            except Exception:   # wie in _load
                entry["state"] = "damaged"
            result.append({**entry, "name": run_name(run, data)})
        return result

    def _existing(self, run):
        if run not in run_ids():   # schützt auch vor fremden Pfaden
            raise UserError(tr("Diesen Spielstand gibt es nicht mehr.", "This game no longer exists."))
        return run

    def _taken(self):
        """Die Namen aller Spielstände, klein geschrieben: „Ada“ und „ada“ könnte man in der Liste nicht auseinanderhalten."""
        return {r["name"].strip().casefold() for r in self._runs()}

    def cmd_free_name(self):
        """Der Name, den ein neues Spiel ohne eigenen bekommt."""
        used, number = self._taken(), 1
        while (name := tr(f"Spiel {number}", f"Game {number}")).casefold() in used:
            number += 1
        return {"name": name}

    @staticmethod
    def _tidy_name(name):
        return "".join(c for c in " ".join(str(name or "").split()) if c.isprintable())[:40].strip()

    def _create(self, name="", dev=False):
        """Legt einen leeren Spielstand an, ohne zu ihm zu wechseln."""
        name = self._tidy_name(name) or self.cmd_free_name()["name"]
        folder = free_path(run_folder(time.strftime(TIME)))
        run = os.path.basename(folder)
        try:
            os.makedirs(os.path.join(folder, "scripts"))
            write_file(os.path.join(folder, "scripts", "main.py"), texts().FIRST_SCRIPT)
            write_file(os.path.join(folder, "save.json"), json.dumps(self._save_data(name, World(), dev)))
        except OSError:
            shutil.rmtree(folder, ignore_errors=True)
            raise
        return run

    def cmd_export_game(self, run):
        """Ein Spielstand mit allen Skripten als eine Datei, siehe parcel.py. Nicht dabei: frühere Fassungen und Sicherungen."""
        folder = run_folder(self._existing(run))
        if run == self.run:
            self.save()
        with self.saving:
            try:
                data = json.loads(read_file(os.path.join(folder, "save.json")))
                World.from_dict(data)
            except Exception:   # wie in _load
                raise UserError(tr("Dieser Spielstand ist beschädigt.", "This game is damaged.")) from None
            code, scripts = os.path.join(folder, "scripts"), {}
            for name in os.listdir(code) if os.path.isdir(code) else ():
                if name.endswith(".py") and os.path.isfile(os.path.join(code, name)):
                    scripts[name] = read_file(os.path.join(code, name), "utf-8-sig", "replace")
            packed = parcel.pack({**data, "name": run_name(run, data), **self._habits(data)}, self._load_desk(run), scripts)
        return {"name": run_name(run, data), "data": base64.b64encode(packed).decode()}

    def cmd_programs(self):
        """Welche eigenen Programme auch ohne das Spiel laufen, siehe takeaway.py"""
        return {"programs": takeaway.overview(self.scripts())}

    def cmd_take(self, name):
        """Ein eigenes Programm als Datei für normales Python."""
        self._path(name)   # prüft den Namen
        scripts = self.scripts()
        if name not in scripts:
            raise UserError(tr("Dieses Skript gibt es nicht mehr.", "This script no longer exists."))
        found = takeaway.look(scripts, name)
        if found["broken"] or found["commands"]:
            raise UserError(tr("Dieses Programm läuft nur im Spiel.", "This program only runs in the game."))
        file, data = takeaway.pack(scripts, name, self.script_folder)
        return {"file": file, "data": base64.b64encode(data).decode()}

    def cmd_import_game(self, data):
        """Legt aus so einer Datei einen neuen Spielstand an, ohne zu ihm zu wechseln. Vorhandene bleiben, wie sie sind."""
        try:
            save, order, scripts = parcel.unpack(base64.b64decode(data))
            if save.get("version", 1) > SAVE_VERSION:
                raise UserError(tr("Diese Datei stammt aus einer neueren Version. Bitte aktualisiere erst das Spiel.",
                                   "This file comes from a newer version. Please update the game first."))
            world = World.from_dict(save)
            if not world.sound():
                raise ValueError("strange numbers")
            name = str(save.get("name") or "")
        except UserError:
            raise
        except Exception:   # auch ein Spielstand voller Unsinn darf hier überall scheitern
            raise UserError(tr("Diese Datei ist kein Spielstand oder beschädigt.", "This file is not a saved game or is damaged.")) from None
        taken = self._taken()
        name = plain = self._tidy_name(name)
        number = 1
        while name.casefold() in taken:
            number += 1
            name = f"{plain[:34].rstrip()} ({number})"
        run = self._create(name)
        folder = run_folder(run)
        try:
            for file, text in scripts.items():
                if file[:-3].lower() not in RESERVED:
                    write_file(os.path.join(folder, "scripts", file), text)
            write_file(os.path.join(folder, "desk.json"), json.dumps(desk.clean(order, scripts)))
            made = json.loads(read_file(os.path.join(folder, "save.json")))
            write_file(os.path.join(folder, "save.json"), json.dumps(self._save_data(made["name"], world, habits={key: bool(save.get(key, usual)) for key, usual in HABITS.items()})))
        except OSError:
            shutil.rmtree(folder, ignore_errors=True)
            raise
        return {"run": run, "name": made["name"]}

    def _switch(self, run):
        try:
            self._open(run)
        except SystemExit as e:   # aus einer neueren Version
            raise UserError(str(e)) from None
        store_setting(run=run)

    def cmd_new_game(self, name=""):
        """Beginnt einen neuen Spielstand. Der bisherige bleibt, wie er ist."""
        if self._tidy_name(name).casefold() in self._taken():
            raise UserError(tr("So heißt schon ein anderes Spiel. Nimm einen anderen Namen, sonst kannst du sie beim Laden nicht unterscheiden.",
                               "Another game already has this name. Pick a different one, otherwise you can’t tell them apart when loading."))
        self.cmd_stop()
        self.save()
        self._switch(self._create(name))

    def cmd_placement(self, answers, mix=0):
        """Die nächste Frage im Fenster „Weiter vorn einsteigen“ oder das Ergebnis. answers: alle Antworten bisher."""
        return headstart.ask(self.world, answers, mix)

    def cmd_head_start(self, key):
        """Setzt das laufende Spiel nach vorn, siehe headstart.py."""
        self.cmd_stop()
        self.cmd_end_practice()
        with self.lock:
            if not headstart.begin(self.world, key, self.experienced and not self.developer):
                raise UserError(tr("So weit bist du schon.", "You are already that far."))
            self._look_again()
        self.save()

    def cmd_earlier(self):
        """Wo man nach einem Sprung früher einsteigen kann."""
        return {"places": headstart.earlier(self.world), "practice": self.experienced}

    def cmd_head_back(self, key):
        """Nach einem Sprung doch früher einsteigen. Die Übungen gehören dann wieder dazu, sonst wäre man gleich wieder dort."""
        self.cmd_stop()
        self.cmd_end_practice()
        with self.lock:
            if not headstart.back(self.world, key):
                raise UserError(tr("Diesen Einstieg gibt es nicht.", "There is no such starting point."))
            self._look_again()
        if self.experienced:
            self._change(experienced=False)
        self.save()

    def cmd_toolbox(self):
        """Die Übersicht „Deine Befehle“, siehe toolbox.py"""
        numbers = self._numbers()
        found = toolbox.groups(self.world.mission)
        return {"groups": [{**group, "teaches": [numbers[k] for k in group["teaches"] if k in self.world.skipped]} for group in found]}

    def cmd_load_game(self, run):
        self._existing(run)
        if run != self.run:
            self.cmd_stop()
            self.save()
            self._switch(run)

    # ----------------------------------------------------- Entwicklermodus
    def _is_developer(self, run):
        try:
            return json.loads(read_file(os.path.join(run_folder(run), "save.json"))).get("developer") is True
        except (OSError, ValueError, AttributeError):
            return False

    def cmd_developer(self, on=True):
        """Wechselt in den Spielstand des Entwicklermodus oder zurück zu dem davor. Das eigene Spiel bleibt, wie es ist."""
        if bool(on) == self.developer:
            return
        self.cmd_stop()
        self.save()
        self.rush = 1
        if on:
            store_setting(played=self.run)
            run = next((r for r in run_ids() if self._is_developer(r)), None) or self._create(tr("Entwicklermodus", "Developer mode"), dev=True)
        else:
            before, runs = load_settings().get("played"), [r for r in run_ids() if not self._is_developer(r)]
            run = before if before in runs else runs[0] if runs else self._create()
        self._switch(run)

    def cmd_dev(self, action, value=None, key=None):
        """Ein Knopf im Entwicklermodus, siehe developer.py."""
        if not self.developer:
            raise UserError(tr("Das geht nur im Entwicklermodus.", "This only works in developer mode."))
        if action in ("jump", "level", "levels", "done", "stock"):
            self.cmd_stop()
        if action == "jump":
            self.cmd_end_practice()
        try:
            with self.lock:
                result = self._dev(action, value, key)
        except (KeyError, ValueError, TypeError, IndexError, AttributeError):
            raise UserError("Unknown action.") from None
        self.try_save()
        return result

    def _dev(self, action, value, key):
        world = self.world
        if action == "jump":
            self.world = developer.jump(world, key)
            self.reset += 1        # die Oberfläche fängt neu an, statt alles Übersprungene zu feiern
            self._look_again()
        elif action == "level":
            developer.level(world, key, value)
        elif action == "levels":
            for name, (_, _, _, costs, _) in B.UPGRADES.items():
                developer.level(world, name, len(costs) if value else 0)
            self.reset += 1
        elif action == "solve":
            return developer.solve(world)
        elif action == "news":
            return {"news": news.since("0")}
        elif action == "done":
            developer.everything(world, value)
            self.reset += 1        # sonst käme für jeden Erfolg eine Meldung
        elif action == "puzzles":
            developer.puzzles(world)
        elif action == "stock":
            developer.stock(world, value)
        elif action == "forward":
            developer.forward(world, value)
        elif action == "event":
            developer.event(world, key)
        elif action == "refresher":
            developer.refresher(world)
        elif action == "daily":
            developer.daily(world)
        elif action == "rush":
            self.rush = 20 if value else 1
            if self.farm.running:
                self.farm.session.set_pace(self._pace())
        else:
            raise ValueError(action)

    def cmd_delete_game(self, run):
        """Löscht Spielstand und Skripte endgültig. Beim ersten bleibt backups/ liegen, weil er in DATA selbst liegt."""
        self._existing(run)
        active = run == self.run
        if active:
            self.cmd_stop()
        folder, runs = run_folder(run), os.path.join(DATA, "runs")
        paths = [folder] if run != FIRST_RUN else [
            p for p in (os.path.join(folder, n) for n in ("save.json", "scripts", "versions", "deleted", "desk.json", "save.json.backup")) if os.path.exists(p)]
        # Erst beiseitelegen: Hat ein anderes Programm etwas davon offen, bleibt so alles ganz
        trash, moved = os.path.join(runs, f".trash-{secrets.token_hex(4)}"), []
        with self.saving, self.lock:
            os.makedirs(trash)
            try:
                for path in paths:
                    target = os.path.join(trash, os.path.basename(path))
                    os.rename(path, target)
                    moved.append((target, path))
            except OSError:
                for target, path in moved:
                    os.rename(target, path)
                os.rmdir(trash)
                raise UserError(tr(
                    "Der Spielstand ist noch in einem anderen Programm offen, zum Beispiel in VS Code. "
                    "Schließ es und versuch es noch einmal.",
                    "Another program still has this game open, for example VS Code. "
                    "Close it and try again.")) from None
            if active:
                self._switch((run_ids() or [self._create()])[0])
        for name in os.listdir(runs):
            if name.startswith(".trash-"):
                shutil.rmtree(os.path.join(runs, name), ignore_errors=True)

    def cmd_reset_game(self, run=None, scripts=False):
        """Setzt den Fortschritt eines Spielstands zurück. Der alte Stand bleibt als Sicherung liegen."""
        run = self.run if run is None else self._existing(run)
        active, folder = run == self.run, run_folder(run)
        save, code = os.path.join(folder, "save.json"), os.path.join(folder, "scripts")
        if active:
            self.cmd_stop()
            self.save()
        with self.saving, self.lock:
            name, dev, habits = self.name, self.developer, self.habits
            if not active:
                try:
                    data = json.loads(read_file(save))
                    name, dev, habits = data.get("name"), data.get("developer") is True, self._habits(data)
                except (OSError, ValueError, AttributeError, TypeError):
                    name, dev, habits = None, False, HABITS   # beschädigt
            shutil.copyfile(save, save + ".backup")
            if scripts:
                target = free_path(os.path.join(folder, "scripts_backup", time.strftime(TIME)))
                os.makedirs(target)
                for file in os.listdir(code) if os.path.isdir(code) else ():
                    if file.endswith(".py") and os.path.isfile(os.path.join(code, file)):
                        os.replace(os.path.join(code, file), os.path.join(target, file))
                for part in ("versions", "desk.json"):   # gehört zu den alten Skripten
                    try:
                        os.rename(os.path.join(folder, part), os.path.join(target, part))
                    except OSError:
                        pass   # gibt es noch nicht, oder ein anderes Programm hat etwas davon offen
                os.makedirs(code, exist_ok=True)
                write_file(os.path.join(code, "main.py"), texts().FIRST_SCRIPT)
            write_file(save, json.dumps(self._save_data(name, World(), dev, habits)))
            if not scripts:   # wer von vorn beginnt, bekommt auch die Einführung und die Hinweise wieder
                order = self._load_desk(run)
                write_file(os.path.join(folder, "desk.json"), json.dumps({**order, "seen": []}))
            if active:
                self._open(run)

    @staticmethod
    def _numbers():
        """Nummern für die Oberfläche: erst alle Missionen, dahinter die Projekte."""
        return {m.key: i for i, m in enumerate((*missions.MISSIONS, *projects.PROJECTS))}

    # -------------------------------------------------------------- Zustand
    def snapshot(self):
        """Alles, was die Oberfläche für das nächste Bild braucht."""
        with self.lock:
            world = self.world
            self._check_missions()
            mission, focus, numbers = self.current, self.training or self.current, self._numbers()
            shown, slot = (self.lab_world, self.lab) if self.on_field else (world, self.farm)
            if self.on_field:   # sonst käme beim Zurückkehren alles auf einmal
                world.moves.clear()
                world.events.clear()
            # Eine Aufgabe mit Übungsdatei darf man auch in einem eigenen Skript lösen
            codes = [c for c in ((self.lab_code,) if self.training else (self.lab_code, self.code)) if c]
            code = min(codes, key=lambda c: len(focus.missing(c))) if focus and codes else self.code
            offer = None if self.training or self.experienced else practice.refresh(world)
            name = practice.file_name(self.focus) if self.focus else None
            tried = self.lab_world if self.training else world   # dort stehen Probelauf und Zusehen
            clock = slot.session.view_time() if slot.running else shown.time
            state = {
                "reset": f"{self.reset}{f':{self.training.key}' if self.on_field else ''}", "update": self.updater.found, "scenery": self.scenery.state(),
                "time": round(clock, 4),
                "pace": slot.session.pace if slot.running else 1, "fast": [self._pace(), world.fastest],
                "speed": shown.speed, "size": shown.size, "items": dict(shown.items),
                "rates": shown.rates(), "levels": dict(shown.levels), "won": world.won_at, "wanted": orders.waiting(world),
                "opens": {key: number + 1 for key in B.UPGRADES if (number := orders.opens(world, key)) is not None},
                "yard": {"levels": dict(world.levels), "total": {k: round(v) for k, v in world.total.items() if v}},   # was rund ums Feld steht, auch auf dem Übungsfeld
                "station": world.station_at, "stands": shown.station_at, "grow": shown.nodule_time,
                "known": self._known(shown),
                "mission": world.mission if mission else None,
                "goals": focus.goals(self.lab_world if self.training else world) if focus else [],
                "missing": focus.missing(code) if focus else [],
                "broken": code.broken, "practice": name, "almost": self.examiner.verdict if focus and focus.trial else None, "unsure": isinstance(self.examiner.verdict, trials.Unsure), "long": self._long_way(),
                # Richtig getippt, aber noch nicht gestartet und zugesehen
                "ready": bool(focus and focus.trial and focus.key in tried.proven and focus.key not in tried.shown),
                "training": {"index": numbers[self.training.key], "done": self.trained, "field": self.on_field} if self.training else None,
                "aboard": {k: int(v) for k, v in world.items.items() if v >= 1} if self.on_field else None,   # die Anzeigen zählen dann den Vorrat des Übungsfelds
                "jump": {"to": world.jump["to"], "far": headstart.too_far(world)} if world.jump else None,
                "refresh": numbers[offer.key] if offer else None, "skipped": sorted(numbers[k] for k in world.skipped if k in numbers),
                "earned": list(world.record.earned), "stars": dict(world.record.stars), "riddles": sorted(world.riddles), "projects": sorted(world.projects), "free": freeplay.view(world), "sea": sea.view(shown, clock),
                "drones": [[d.id, d.x, d.y] for d in shown.drones.values()],
                "cells": [[c.kind[0], round(c.t0, 3), round(c.heat, 2), round(c.heat_t, 3),
                           round(c.rate, 4), c.freq] for row in shown.cells for c in row],
                "moves": self._drain(shown.moves), "events": self._drain(shown.events)}
        return {**state, **self.farm.state(self._drain, world, self.explain, self.examiner), "lab": self.lab.state(self._drain, self.lab_world, self.explain, self.examiner)}

    def _known(self, shown):
        """Rohstoffe für die Leiste: jeder erst, wenn man ihn zum ersten Mal hatte oder das Upgrade dafür gekauft hat. Danach bleibt er immer da, auch mit 0."""
        source = {"nodule": True, "ore": "drills", "crystal": "crystals", "data": "beacons", "relic": "sonar", "pearl": "mussels", "coin": "market", **dict.fromkeys(B.RECIPES, "workshop")}
        return [k for k in B.ITEMS if source.get(k) is True or any(w.total[k] or w.items[k] or w.levels.get(source.get(k)) for w in (shown, self.world))]

    @staticmethod
    def _drain(queue):
        result = []
        while queue and len(result) < 300:
            result.append(queue.popleft())
        return result


class Handler(BaseHTTPRequestHandler):
    game = token = None
    stream = 0               # nur das zuletzt geöffnete Fenster bekommt Daten
    last_seen = None
    opened = None      # Seite geladen, aber noch nicht verbunden
    connected = False
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def _reply(self, status, body=b"", kind="application/json"):
        if not isinstance(body, bytes):
            body = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; style-src 'self' 'unsafe-inline'; "
                         "img-src 'self' data: blob:; frame-ancestors 'none'")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _allowed(self, token):
        host = self.headers.get("Host", "")
        return (host == f"127.0.0.1:{self.server.server_port}"
                and secrets.compare_digest((token or "").encode(), Handler.token.encode()))

    def do_GET(self):
        url = urllib.parse.urlsplit(self.path)
        query = urllib.parse.parse_qs(url.query)
        if url.path == "/ping":
            return self._reply(200, IDENTITY)
        if url.path == "/events":
            if not self._allowed(query.get("token", [""])[0]):
                return self._reply(403, {"error": "No access"})
            return self._events()
        relative = urllib.parse.unquote(url.path).lstrip("/") or "index.html"
        path = os.path.realpath(os.path.join(WEB, relative))
        if relative.startswith("rich/"):   # Bildpaket, siehe scenery.py
            path = self.game.scenery.find(relative.removeprefix("rich/"))
            if not path:
                return self._reply(404, {"error": "Not found"})
        elif not path.startswith(os.path.realpath(WEB) + os.sep) or not os.path.isfile(path):
            return self._reply(404, {"error": "Not found"})
        if relative == "index.html":
            Handler.opened = time.monotonic()
        with open(path, "rb") as f:
            self._reply(200, f.read(), mimetypes.guess_type(path)[0] or "application/octet-stream")

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        # Erst lesen, dann ablehnen: Sonst bricht Windows die Verbindung ab, bevor die Antwort ankommt
        body = self.rfile.read(length) if length <= MAX_BODY else None
        if body is None or not self._allowed(self.headers.get("X-Token")):
            self.close_connection = True
            return self._reply(403, {"error": "No access"})
        command = getattr(self.game, "cmd_" + self.path.removeprefix("/api/"), None)
        if command is None:
            return self._reply(404, {"error": "Unknown command"})
        try:
            with self.game.commands:
                self._reply(200, command(**json.loads(body or b"{}")) or {})
        except UserError as e:
            self._reply(400, {"error": str(e)})
        except (OSError, TypeError, ValueError) as e:
            self._reply(400, {"error": tr(f"Das hat nicht geklappt: {e}", f"That did not work: {e}")})

    def _events(self):
        """Schickt den Zustand als Server-Sent Events, solange das Fenster offen ist."""
        Handler.stream += 1
        mine = Handler.stream
        Handler.connected, Handler.opened = True, None
        self.close_connection = True
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        last, cells, sent = None, None, 0.0
        try:
            while mine == Handler.stream:
                Handler.last_seen = now = time.monotonic()
                state = self.game.snapshot()
                if state["cells"] == cells:
                    del state["cells"]
                else:
                    cells = state["cells"]
                data = json.dumps(state, separators=(",", ":"))
                if data != last or now - sent > 1:
                    last, sent = data, now
                    self.wfile.write(b"data: " + data.encode() + b"\n\n")
                    self.wfile.flush()
                time.sleep(FRAME)
        except OSError:
            pass
        finally:
            if mine == Handler.stream:
                Handler.connected = False


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 64      # mit den üblichen 5 lehnt ein ausgelasteter PC beim Laden Dateien ab, und das Hauptmenü bleibt hängen
    allow_reuse_address = False  # sonst könnten unter Windows zwei Spiele denselben Port teilen

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError):   # Seite mitten im Laden geschlossen: kein Fehler
            crash.error(sys.exc_info()[1])
            super().handle_error(request, client_address)


def _already_running(port):
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=1)   # ohne Proxy
    try:
        connection.request("GET", "/ping")
        return json.load(connection.getresponse()) == IDENTITY
    except (OSError, ValueError, http.client.HTTPException):
        return False
    finally:
        connection.close()


def start_server():
    lang.use(load_settings()["language"])
    for port in PORTS:
        try:
            server = Server(("127.0.0.1", port), Handler)
        except OSError:
            if _already_running(port):
                if desktop.show_running():
                    raise SystemExit from None
                raise SystemExit(tr(f"{NAME} läuft bereits.",
                                    f"{NAME} is already running.")) from None
            continue
        Handler.token = secrets.token_urlsafe(24)
        Handler.game = Game()
        threading.Thread(target=server.serve_forever, daemon=True).start()
        return server, f"http://127.0.0.1:{port}/#{Handler.token}"
    raise SystemExit(tr("Kein freier Port gefunden.", "No free port found."))


def main(window=True):
    crash.watch(DATA)
    try:
        server, url = start_server()
    except SystemExit as e:
        if e.code:
            desktop.message(str(e))
        return
    game = Handler.game
    closed = threading.Event()
    loop = threading.Thread(target=_keep_running, args=(game, closed))
    loop.start()
    try:
        if not window:
            print(url, flush=True)
        elif desktop.run_window(url, DATA):
            closed.set()
        else:
            desktop.open_browser(url, DATA)
        while loop.is_alive():
            loop.join(0.5)
    except KeyboardInterrupt:
        closed.set()
        loop.join()
    game.cmd_stop()
    game.try_save()
    server.shutdown()
    game.updater.install()


def _keep_running(game, closed):
    """Speichert regelmäßig und endet, wenn das Fenster zu ist."""
    started = last_save = time.monotonic()
    while not closed.wait(0.5):
        now = time.monotonic()
        game.keep_versions()
        if now - last_save > 15:
            last_save = now
            game.try_save()
        # Browserfenster geschlossen? Solange die Seite noch lädt, viel länger warten: Das dauert auf langsamen Rechnern.
        seen, opened = Handler.last_seen, Handler.opened
        loading = opened or (None if seen else started)
        if (desktop.window is None and not Handler.connected
                and now - (loading or seen) > (90 if loading else 12)):
            break
