# While Submerged in class

[Deutsch](teachers.de.md) · [About the game](../README.md)

While Submerged teaches programming with **real Python**. Students write short programs that steer a diving drone, and the game
checks what the program does. It starts from zero: nobody needs to have programmed before.

![The drones of a finished farm at work next to the code that steers them](farm-en.jpg)

## In brief

| | |
|---|---|
| **Previous knowledge** | none, only reading and typing |
| **Language** | English or German, can be switched at any time |
| **Extent** | 190 small missions in 24 sections, plus 28 puzzles about reading code and 14 small projects |
| **Way of working** | everyone at their own pace, alone or in pairs at one computer |
| **Cost** | free, no account, no ads |
| **Devices** | computers with Windows 10 or 11 (64-bit), no internet needed while playing |

Every mission introduces at most one new thing and explains it first. If someone is stuck, “Help” reads the code, says what is
wrong and gives hints. The solution only appears at the very end. So you have time for those who need you.

## Topics

The sections follow each other in this order. The game shows the same names.

| Section | Missions | What it is about |
|---|---|---|
| First commands | 10 | commands, order, `print()`, `for`, `while True`, indentation, reading error messages |
| Getting around | 5 | moving, planning in words first, finding waste |
| Thinking ahead | 11 | `if` and `else`, true and false, variables, putting values into texts, calculating |
| Mining ore | 11 | comparisons, `and`, `or`, `while` with a condition, nested blocks |
| Your own commands | 15 | functions with `def`, `not`, `break`, planning longer programs, finding errors |
| Growing crystals | 7 | `!=`, `pass`, calculating before building |
| The whole area | 16 | `range()`, coordinates, parameters, nested loops, remainder with `%`, `elif` |
| Your big program | 4 | putting small commands together into one program |
| Radio puzzles | 17 | lists, `return`, `None`, trying things out with examples, tidying up code |
| Searching wrecks | 5 | finding a position from distances |
| Planning ahead | 16 | dictionaries, going through lists, first recursion |
| The fleet | 3 | several drones at once, dividing work fairly |
| Harder puzzles | 10 | `sorted()`, access by index, going through texts, Caesar cipher |
| Taking texts apart | 8 | slices, `split()`, `join()`, `int()`, `try` and `except` |
| Even harder puzzles | 7 | prime numbers, checking brackets, breaking problems down |
| Mastering lists | 12 | `enumerate()`, `zip()`, lists in one line, sets, sorting by a rule |
| Mussels | 6 | writing a sorting method yourself (chapter 2 starts here) |
| The toolbox | 2 | `import`, several files |
| Trading | 5 | bottlenecks, prices, separating data from the program |
| Your program talks to you | 6 | `input()`, a small game of your own, reading and writing files |
| Everything on demand | 3 | extending a program that has grown |
| The workshop | 3 | recipes made of recipes, recursion |
| Your own blueprints | 6 | classes and objects |
| The big goal | 2 | two functions that help each other, everything together |

The handbook in the game explains all of this again as a course with 15 chapters and has a search.

## Suggested schedule

This is an estimate for lessons of 45 minutes and has not been tried out with a class yet. Some students will be much faster.
Let them carry on: nobody has to wait for the others.

**Short course, about 10 lessons:** loops, decisions, variables and functions

| Lesson | Section | Idea for the lesson |
|---|---|---|
| 1 and 2 | First commands | Start together with the first three missions, then everyone alone. At the end: what does indentation do? |
| 3 | Getting around | Write the route on paper first, then as a program |
| 4 and 5 | Thinking ahead | Collect decisions from everyday life: “If it rains, …” |
| 6 and 7 | Mining ore | Who gets by without waiting? Compare two programs |
| 8 and 9 | Your own commands | Which steps deserve a name of their own? |
| 10 | Finish | Everyone shows a program and explains it line by line |

**Longer course, about 20 lessons:** then continue with

| Lesson | Section | Idea for the lesson |
|---|---|---|
| 11 | Growing crystals | Work out the cost before building |
| 12 to 14 | The whole area | Draw the grid and mark the coordinates |
| 15 | Your big program | Plan in pairs, then program |
| 16 to 19 | Radio puzzles | Write down examples first, then the program |
| 20 | Finish | A project of your choice from the menu, or a presentation |

Everything after that suits a course for a whole year, a club or students who want more.

**Tips**

- The puzzles about reading code in the menu are short and make a good start to a lesson.
- Error messages are part of it. Let the students read them aloud before you help.
- Students who can already program turn on “I can already program” in the menu. The exercises are then skipped.
- If you would rather do without the story, turn off “Tell the story” in the menu.
- Hard to read? The menu has larger text, a font for dyslexia and less motion.
- The programs are ordinary text files. Students can hand them in or print them.

## Installation

1. Download `While-Submerged-…-Windows-Setup.exe` from the [latest release](https://github.com/lLemmyl/while-submerged/releases/latest) and open it.
2. Click “Install”. Administrator rights and Python are not needed.

- **Blue window from Windows:** The setup is not signed with a paid certificate, so Windows may warn you. Click “More info” and
  then “Run anyway”. On school computers with strict rules, the IT staff may have to allow the game.
- **Without clicking:** `While-Submerged-…-Windows-Setup.exe /S` installs without any questions.
- **For each user account:** The game installs itself only for whoever is signed in.
- **Without installing:** With Python 3.10 or newer it also runs from the source code, see the [README](../README.md#start-from-the-source-code).
- **Try it first** on one of your school computers. It needs a graphics chip that can show 3D, and “Low” in the menu helps
  older devices.

## Progress and data

- **Where is it?** Progress and programs are stored only on the computer, in `%LOCALAPPDATA%\While Submerged`. If your computers
  are reset after each lesson, everyone saves their game as a file beforehand: “Load game” in the main menu, then “As a file”. Next
  time they continue with “Load from a file” in the same place, on any computer.
- **Several students at one computer:** “New game” in the main menu creates a separate game with its own programs. Anyone at the
  computer can open every game.
- **What goes to the internet?** When it starts, the game asks GitHub for a new version. You can turn that off in the menu under
  “Automatic updates”. Feedback and crash reports are only sent if someone clicks “Send”. They go to a Google form.
- **Programs are real Python** and can do whatever the signed-in user can do, including deleting files. Only run programs from
  others if you trust them.

## Questions?

Tell us what works in class and what is missing: in the [discussions](https://github.com/lLemmyl/while-submerged/discussions) or
under “Give feedback” in the game menu.
