# While Submerged

[Deutsch](README.de.md)

**Learn to program by coding your way back to the light.** You control a diving drone with **real Python**, gather
resources, buy upgrades and automate everything until you can build the escape pod and surface. After that, chapter 2
takes you back down to build a deep-sea station.

![Short film: typing a first loop, a drone covering the whole area, and later a whole fleet at work](docs/play-en.webp)

- **Made for people who have never programmed.** 174 small missions, each with at most one new thing, all explained first.
- **With a story:** your boat is stuck on the seabed, right next to an ancient submarine full of secrets. You can switch it off.
- **Real Python**, not a made-up language. What you learn works everywhere else, too.
- **Help that reads your code**, says what is wrong and only shows the solution at the very end.
- **Runs offline**, no account, no ads. English and German.

| Explained before you need it | Help when you are stuck | Plenty to unlock |
|---|---|---|
| ![Explanation window](docs/explain-en.jpg) | ![Help next to the code](docs/help-en.jpg) | ![Upgrade tree](docs/upgrades-en.jpg) |

## Download (Windows)

Get `While-Submerged-…-Windows-Setup.exe` from the [latest release](https://github.com/lLemmyl/while-submerged/releases/latest),
open it and click “Install”. You need neither Python nor administrator rights, just 64-bit Windows 10 or 11.

**You only download it once.** The game updates itself: it looks for a new version when it starts and installs it when you
close it. Your progress and your programs stay. So there is no need to download a new setup for every version.

The setup is not signed with a paid certificate, so Windows may show a blue “Windows protected your PC” window. Click
“More info” and then “Run anyway”. If you would rather not, start the game from the source code instead.

## Download (Linux and macOS)

Get the `.tar.gz` file for your system from the [latest release](https://github.com/lLemmyl/while-submerged/releases/latest) and unpack it.

- **Linux** (64-bit, about as new as Ubuntu 22.04 or newer): start `While Submerged` in the unpacked folder.
- **Mac** (`AppleSilicon` for an M1 or newer, otherwise `Intel`): drag “While Submerged” into “Applications” and open it. The app is not signed with a
  paid Apple certificate, so macOS blocks it the first time. Go to System Settings → Privacy & Security, scroll down and click “Open Anyway”.

These versions are new. They tell you when there is an update, but you download it yourself. Your progress stays.

## Start from the source code

Download the code, then double-click `While Submerged.pyw` or run:

```bash
python main.py
```

Needs Python 3.10 or newer and an up-to-date browser (Windows comes with Edge).
No other packages and no internet required. The game quits when you close its window.

The menu at the top right has graphics (low to ultra), text size, music, sounds and language (German on a
German system, otherwise English), and lets you reset your progress. “Automatic” adjusts the
graphics to keep the game smooth. F2 opens photo mode.

Never programmed before? No problem: a short introduction shows you the essentials when you first start, and the handbook contains a
Python course from zero up to recursion and path finding, answers to common problems and a search. Stuck? “Help” (F1) reads your
code, tells you what is wrong and has an explanation, hints and a solution for every mission. Already know how to program?
A switch in the menu skips the exercises.

## About the Windows app

After installing, the game appears in the Start menu and can be removed through Windows Settings like any other app.
A newer setup updates the game and keeps your progress. From then on the game looks for new versions at startup and installs them when you close it (can be
turned off in the menu). Before each new version it copies your progress and scripts to `backups/`.
If you would rather not install
anything, unpack the ZIP and start `While Submerged.exe`.

`python packaging/build.py` builds both into `dist/`. The app saves to
`%LOCALAPPDATA%\While Submerged`. Your scripts can use the whole Python standard library, but no
additionally installed packages (such as numpy).

## What to expect

| Area | Programming idea behind it |
|---|---|
| Manganese nodules | loops, covering an area |
| Drills (they overheat!) | timing, patterns without direct neighbours |
| Crystals | forming groups, dictionaries, counting |
| Radio buoys | puzzles: Caesar cipher, brackets, prime numbers, mazes |
| Sonar | finding a position from distances |
| Fleet | several drones at once |
| Mussels (chapter 2) | sorting |
| Trading (chapter 2) | following prices, finding peaks |
| Workshop (chapter 2) | recursion, nested recipes |

Every completed mission rewards you with resources. Big programs grow in small steps, and once your program is right, fast-forward shortens the wait. Exercises run next to your farm, which keeps working. Any earlier mission can be repeated, and the game offers a small refresher at most once a day.

All functions are explained in the in-game **handbook**.

## Files

- `scripts/`: your scripts, you can also edit them in VS Code
- `save.json`: save file (written automatically)
- `runs/`: further games, each with its own scripts
- `save.json.backup`, `scripts_backup/`: your old state after a reset
- `practice_backup/`: earlier versions of exercises you repeated
- `game/balance.py`: all costs and times, in case you want to tweak them
- `game/world.py`: rules of the game
- `game/route1.py` to `route4.py`, `game/topics.py`: missions, explanations, hints and solutions, `game/missions.py`: puts them together, `game/checks.py`: recognises them in your code
- `game/coach.py`: finds out for the help where you are stuck
- `game/course.py`, `game/advanced.py`, `game/faq.py`: Python course, common problems and glossary in the handbook
- `game/solutions.py`: solutions of the big missions
- `game/docs.py`, `game/docs_en.py`: handbook, `game/lang.py`: language detection
- `game/engine.py`, `game/runner.py`: run your code in its own process
- `game/server.py`: connects game and interface (only reachable from your own computer)
- `game/desktop.py`: everything that depends on the operating system, `packaging/`: app build
- `web/`: 3D interface. Models, textures, music and sounds are all generated in code, there are no
  asset files
- `web/vendor/`: Three.js, CodeMirror and fonts (licences in `LICENSES.txt`)
- `extras/`: **spoiler:** the best farm for maxed-out upgrades
- `tests/`: tests. **Spoiler:** `solution_bot.py` plays the whole game.

Run the tests: `python tests/test_game.py`

Note: your scripts are normal Python with full access to your computer.
Only run other people's scripts if you trust them.

## Feedback

Found a bug or got stuck? Choose “Give feedback” in the game menu. Your message is not public, and you don’t need an account. Or open a
public [issue](https://github.com/lLemmyl/while-submerged/issues/new/choose). Want to help? See [CONTRIBUTING.md](CONTRIBUTING.md).

Inspired by “The Farmer Was Replaced”, but an independent project with its own code, graphics and sounds.

## License

There is no open-source license: you may read the code and play the game, but not reuse or redistribute it.
The bundled libraries and fonts keep their own licenses, see `web/vendor/LICENSES.txt`.
