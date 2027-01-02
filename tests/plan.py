"""Entscheidet auf GitHub, welche Testteile nötig sind (Aufruf in .github/workflows/tests.yml).

In einem Pull Request läuft ein Teil nur, wenn er in diesem Zweig noch nie grün war oder sich seitdem etwas geändert
hat, das ihn betrifft (AFFECTS). Auf main und beim Start von Hand läuft immer alles. Erst wenn das grün ist, wird veröffentlicht.
Ändern sich Schritte in tests.yml, bitte von Hand starten: gh workflow run tests.yml --ref ZWEIG
"""
import json
import os
import re
import subprocess
import sys
import urllib.request

# Reine Texte und Hilfe: betreffen das Durchspielen der Missionen und die App-Pakete nicht
TEXTS = r"game/(coach|docs|docs_en|faq|course|advanced|news|walkthroughs)\.py"
CLICKS = r"tests/clicks/(browser\.mjs|server\.py)"
APP = r"packaging/|main\.py|game/(desktop|place|engine|runner|server|update|lang)\.py"
# Teil -> Muster der Dateien, die ihn betreffen
AFFECTS = {
    "rules": rf"game/|web/|docs/|README|main\.py|{CLICKS}|tests/(test_game|solution_bot|attempts)\.py|tests/(governor|played|search|shrink|score|say)\.mjs|tests/clicks/slowpc\.mjs",
    "missions": rf"(?!{TEXTS})game/|web/|{CLICKS}|tests/clicks/missions\.mjs",
    "features": rf"game/|web/|{CLICKS}|tests/clicks/features\.mjs",
    "hints": rf"game/|web/|{CLICKS}|tests/clicks/hints\.mjs",
    "safety": rf"game/|web/|{CLICKS}|tests/clicks/(safety|comfort|windows|layout|learn|desk|progress|steady|details|tips|typing|wanted)\.mjs",
    "extras": rf"game/|web/|{CLICKS}|tests/clicks/(riddles|projects|scenery|crash|headstart|takeaway|voice|sound|reader|freeplay|events|developer|moments)\.mjs",
    "views": rf"game/|web/|{CLICKS}|tests/clicks/(drone|surroundings|sights|apart|topbar|board|moving|leaf|lens)\.mjs",
    "projects": rf"(?!{TEXTS})game/|web/|{CLICKS}|tests/clicks/allprojects\.mjs",
    "story": rf"(?!{TEXTS})game/|web/|{CLICKS}|tests/clicks/(story|opening)\.mjs",
    "app": rf"{APP}|game/news\.py|tests/clicks/app\.py",
    "systems": rf"{APP}|tests/test_game\.py|tests/clicks/window\.py",
}
SIZES = {"de": "1400x850", "en": "960x600"}
FIRST = (0, 32, 64, 96, 128, 160)   # ab 0 gezählt, der letzte Teil spielt bis zum Ende


def parts():
    """Alle Teile: (Gruppe in tests.yml, Schlüssel in AFFECTS, Name auf GitHub, Werte für die Matrix)"""
    yield "rules", "rules", "Game rules", {}
    for lang in SIZES:
        for first in FIRST:
            yield "missions", "missions", f"Missions {first}+ ({lang})", {"first": first, "count": 999 if first == FIRST[-1] else 32, "size": SIZES[lang], "lang": lang}
    for lang in SIZES:
        for part in ("features", "hints", "safety", "extras", "views", "projects", "story"):
            yield "features", part, f"{part.capitalize()} ({lang})", {"part": part, "lang": lang}
    yield "app", "app", "Setup, app and update", {}
    # Linux: älteres System, damit die App auch auf älteren läuft
    for name, system in (("Linux", "ubuntu-22.04"), ("macOS (Apple Silicon)", "macos-15"), ("macOS (Intel)", "macos-15-intel")):
        yield "systems", "systems", f"App for {name}", {"system": system}


def api(path):
    request = urllib.request.Request(f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}/{path}",
                                     headers={"Authorization": f"Bearer {os.environ['GH_TOKEN']}", "Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(request, timeout=30) as reply:
        return json.load(reply)


def last_green(branch):
    """Name des Teils -> Stand, mit dem er zuletzt grün war."""
    green = {}
    runs = api(f"actions/workflows/tests.yml/runs?branch={branch}&event=pull_request&per_page=15")["workflow_runs"]
    for run in runs:   # der neueste zuerst
        if str(run["id"]) == os.environ.get("GITHUB_RUN_ID"):
            continue
        for job in api(f"actions/runs/{run['id']}/jobs?filter=all&per_page=100")["jobs"]:
            if job["conclusion"] == "success":
                green.setdefault(job["name"], run["head_sha"])
    return green


def changed(since, now):
    """Dateien, die sich seitdem geändert haben. None, wenn das nicht festzustellen ist."""
    result = subprocess.run(["git", "diff", "--name-only", "--no-renames", since, now], capture_output=True, text=True)
    return result.stdout.split("\n")[:-1] if result.returncode == 0 else None


def needed(green, files):
    """green: siehe last_green, files(Stand): siehe changed. Rückgabe: [(Teil, Grund oder None)]"""
    result = []
    for part in parts():
        since = green.get(part[2])
        found = files(since) if since else None
        if since is None:
            reason = "war hier noch nie grün"
        elif found is None:
            reason = "alter Stand nicht zu finden"
        else:
            reason = next((f"geändert: {name}" for name in found if re.match(AFFECTS[part[1]], name)), None)
        result.append((part, reason))
    return result


def main():
    branch, now = os.environ.get("BRANCH"), os.environ.get("HEAD_SHA", "HEAD")
    if branch:
        plan = needed(last_green(branch), lambda since: changed(since, now))
    else:
        plan = [(part, "hier läuft immer alles") for part in parts()]
    groups = {}
    for (group, _, name, values), reason in plan:
        print("läuft       " if reason else "übersprungen", name, f"({reason or 'seit dem letzten grünen Lauf nichts geändert, was ihn betrifft'})")
        groups.setdefault(group, [])
        if reason:
            groups[group].append({"name": name, **values})
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
            for group, chosen in groups.items():
                f.write(f"{group}={json.dumps(chosen)}\n")


if __name__ == "__main__":
    sys.exit(main())
