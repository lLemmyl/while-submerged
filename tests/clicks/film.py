"""Macht aus den Aufnahmen von film.mjs den Film für die README: python film.py AUFNAHMEN SPRACHE ZIEL"""

import glob
import json
import os
import sys

from PIL import Image

# Millisekunden pro Bild. Bildschirme zeichnen alle 16,7 ms. Bei 34 kommt jedes Bild pünktlich, gemessen 29 pro Sekunde.
# Bei 33 verpasst der Browser ständig den Takt und zeigt nur 18
SMOOTH = 34
OLD = 200


def pictures(results: str, lang: str, every: int) -> list[str]:
    """Zu jedem Zeitpunkt das Bild, das gerade zu sehen war, gleichmäßig über alle Szenen."""
    files = []
    for folder in sorted(glob.glob(os.path.join(results, f"film_{lang}_[0-9]"))):
        with open(os.path.join(folder, "times.json"), encoding="utf-8") as file:
            times = json.load(file)
        shown = 0
        for step in range(int((times[-1] - times[0]) / every)):
            while shown + 1 < len(times) and times[shown + 1] <= times[0] + step * every:
                shown += 1
            files.append(os.path.join(folder, f"{shown:04}.jpg"))
    return files


def save(files: list[str], target: str, every: int, size: tuple[int, int] | None = None, **options) -> None:
    frames = [Image.open(file) for file in files]
    if size:
        frames = [frame.resize(size, Image.Resampling.LANCZOS) for frame in frames]
    frames[0].save(target, save_all=True, append_images=frames[1:], duration=every, loop=0, **options)
    print(f"{os.path.basename(target)}: {len(frames)} Bilder, {len(frames) * every / 1000} Sekunden, {os.path.getsize(target) // 1024} KB")


if __name__ == "__main__":
    results, lang, docs = sys.argv[1:]
    # AVIF packt Bewegung wie ein Video. WebP speichert fast jedes Bild ganz und ist nur für alte Browser da
    save(pictures(results, lang, SMOOTH), os.path.join(docs, f"play-{lang}.avif"), SMOOTH, quality=50, speed=6)
    save(pictures(results, lang, OLD), os.path.join(docs, f"play-{lang}.webp"), OLD, (880, 550), quality=40, method=4)
