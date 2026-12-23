"""Bringt einen Spielstand auf den Höchststand: alle Upgrades außer dem Außenfeld, alle Missionen, voller Vorrat und die Meisterfarm.

python extras/maximieren.py ORDNER     z. B. "%LOCALAPPDATA%/While Submerged" für die installierte App

Das Spiel muss geschlossen sein, sonst überschreibt es die Änderung beim Speichern.
Vorher wird alles nach backups/ kopiert, und das bisherige main.py bleibt als mein_code.py erhalten.
"""
import json
import os
import shutil
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from game import balance as B  # noqa: E402
from game import desktop, missions  # noqa: E402
from game.world import World  # noqa: E402


def maximise(folder):
    save, scripts = os.path.join(folder, "save.json"), os.path.join(folder, "scripts")
    backup = os.path.join(folder, "backups", time.strftime("vor_maximalstufe_%Y-%m-%d_%H-%M-%S"))
    shutil.copytree(scripts, os.path.join(backup, "scripts"))
    shutil.copy2(save, backup)
    with open(save, encoding="utf-8") as f:
        data = json.load(f)
    world = World.from_dict(data)
    for key, upgrade in B.UPGRADES.items():
        if key != "outer_field":   # Die Meisterfarm ist für 12x12 gebaut
            world.levels[key] = len(upgrade[3])
    if world.size < B.SIZES[-1]:
        world._resize(B.SIZES[-1])
    world.won_at = world.won_at or world.time
    world.station_at = world.station_at or world.time
    world.mission = len(missions.MISSIONS)
    for item in world.items:
        stock = 100 if item in B.RECIPES else 100_000
        world.total[item] += max(0, stock - world.items[item])
        world.items[item] = max(world.items[item], stock)
    with open(save + ".tmp", "w", encoding="utf-8") as f:
        json.dump({"app": data.get("app", desktop.VERSION), "name": data.get("name"), **world.to_dict()}, f)
    os.replace(save + ".tmp", save)
    main, old, number = os.path.join(scripts, "main.py"), os.path.join(scripts, "mein_code.py"), 1
    while os.path.exists(old):
        number += 1
        old = os.path.join(scripts, f"mein_code{number}.py")
    os.rename(main, old)
    shutil.copyfile(os.path.join(ROOT, "extras", "meisterfarm.py"), main)
    return backup


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    print("Sicherung:", maximise(sys.argv[1]))
