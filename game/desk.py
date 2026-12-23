"""Wie der Spieler seine Skripte geordnet hat: Reihenfolge, weggeräumte Skripte und Haltepunkte, dazu das Aussehen der Drohne. Liegt als desk.json neben save.json."""

EMPTY = {"order": [], "away": [], "stops": {}, "look": {}}
LOOK = ("paint", "lamp", "sticker")   # was es gibt und ab wann, weiß die Oberfläche: web/js/look.js


def clean(data, scripts):
    """Nur, was gültig ist und zu einem vorhandenen Skript gehört. main.py lässt sich nicht wegräumen."""
    data = data if isinstance(data, dict) else {}
    names = lambda key: [n for n in dict.fromkeys(x for x in _list(data.get(key)) if isinstance(x, str)) if n in scripts]  # noqa: E731
    stops = data.get("stops") if isinstance(data.get("stops"), dict) else {}
    kept = {name: sorted({n for n in _list(lines) if type(n) is int and 0 < n < 10**6})[:200] for name, lines in stops.items() if name in scripts}
    look = data.get("look") if isinstance(data.get("look"), dict) else {}
    return {"order": names("order"), "away": [n for n in names("away") if n != "main.py"], "stops": {n: lines for n, lines in kept.items() if lines},
            "look": {k: look[k] for k in LOOK if isinstance(look.get(k), str) and look[k].isalpha() and len(look[k]) < 20}}


def _list(value):
    return value if isinstance(value, list) else []
