"""Englische Fassung von docs.py. Reihenfolge und Anzahl der Kapitel müssen übereinstimmen."""
from .docs import arrange

API = {
    "move": ("move(direction)", "Moves one tile North, East, South or West. False at the edge."),
    "collect": ("collect()", "Collects what is below the drone. True if there was something."),
    "can_collect": ("can_collect()", "True if collect() would get you something right now."),
    "build": ("build(thing)", "Builds Thing.DRILL, CRYSTAL, BEACON or MUSSEL."),
    "remove": ("remove()", "Removes what is here, without any yield."),
    "look": ("look()", "What is here? Returns Thing.DRILL, for example."),
    "measure": ("measure()", "Drill: temperature 0 to 100. Crystal: frequency. Mussel: size."),
    "tune": ("tune()", "Switches the crystal to the next frequency."),
    "receive": ("receive()", "Returns (task, data) from the radio buoy, or None."),
    "send": ("send(answer)", "Answers the signal. True if it is correct."),
    "sonar": ("sonar()", "Steps to the nearest wreck."),
    "salvage": ("salvage()", "Recovers the relic directly below the drone."),
    "launch": ("launch(function, *arguments)", "Launches another drone. Returns its number."),
    "wait_for": ("wait_for(number)", "Waits for a drone and returns its result."),
    "wait": ("wait(seconds)", "Do nothing while time goes on."),
    "get_x": ("get_x()", "Column of the drone, 0 is left."),
    "get_y": ("get_y()", "Row of the drone, 0 is at the bottom."),
    "get_size": ("get_size()", "Side length of the area."),
    "get_time": ("get_time()", "Game time in seconds."),
    "count": ("count(item)", "How much of an item you own."),
    "get_cost": ("get_cost(upgrade)", "Cost as a dictionary {Item: amount}."),
    "get_level": ("get_level(upgrade)", "Current level of an upgrade."),
    "unlock": ("unlock(upgrade)", "Buys the next level. True on success."),
    "swap": ("swap(direction)", "Swaps the mussel here with the one next to it."),
    "get_price": ("get_price(item)", "Current price of one piece in coins."),
    "sell": ("sell(item, amount)", "Sells and returns the coins earned."),
    "get_recipe": ("get_recipe(item)", "Recipe as a dictionary {Item: amount}, None for raw items."),
    "craft": ("craft(item, amount)", "Builds parts in the workshop. False if something is missing."),
    "get_event": ("get_event()", "What is going on in the sea: (kind, content) or None."),
}

FIRST_SCRIPT = '''# Welcome to the deep!
# This is real Python.
# Lines with # are just notes for you.
# The line without # is a command: collect.

collect()
'''

HANDBOOK = [
    ("First steps", """# What is this about?
Your boat is lying on the seabed, and only the diving drone still obeys. You control it with code alone. Gather resources, buy upgrades and let more and more run by itself until you can surface.

# Stuck?
Click “Help” at the bottom or press F1. It looks at your code and tells you what is holding you up. It also briefly repeats what is new, gives you hints and, at the very end, shows you a solution. What a new command does is explained behind “Explanation” in the mission at the top.
Never programmed before? Then read the chapters under “Learn Python” whenever you meet something new. Nobody reads a logbook in one evening, so take your time.
Something does not work? The chapter “What if …?” has answers to the most common problems. If you don’t know a word, look it up in the “Glossary”. And the search box at the top finds everything.

# Practising while the farm runs
You solve some tasks in an exercise file of its own. “Open exercise” next to the mission takes you there. What you write and run there has nothing to do with your farm: your drone simply carries on with your other program.
Under “All missions” you can do everything behind you once more and catch up on what you skipped. Upgrades are not bought again. Now and then the game suggests an earlier task as a refresher, at most one a day. A yellow dot then appears on “All missions”. If you don't feel like it, click “Not today” there.

Every mission pays you resources the first time you complete it, “Think smart” missions twice as many. In purchase missions the upgrade is the reward.

# Already know how to program?
Turn on “I can already program” in the menu. Exercises are then skipped and explanations stay folded. With “Skip ahead” you answer a few short questions and start at a place that suits you. After that, “Your commands” shows you what you would have worked with by then. If that was too far, “Start a bit earlier” takes you back a little. All commands are listed briefly under “Reference”.

# Real Python
What you write here is real Python, as used everywhere, without any limits. Classes, list comprehensions and import work as well. The game commands are always available, there is nothing to import.

# Time
Time in the sea only passes while a program is running. Only game functions take time. Plain Python (maths, lists, dictionaries) is free, so think twice before you move.

Your program is right, but gathering takes a while? That is what the expensive upgrade “Fast-forward” is for: the button next to “Stop” then makes your farm run twice as fast, and faster still with every further level. It does not change anything about your program. A button like this only exists in the game: real programs get faster when you improve their code. Exercises always run at normal speed.

# Files
Your scripts are .py files in the “scripts” folder. The menu at the top right opens it. You can also edit them with another program, such as VS Code, which is free and used by many people to write code. The game reloads the files as soon as you come back. Use “import name” to use functions from another file. If you have several, the symbol next to the + lets you sort them and put them away.

To take a whole game with all its scripts to another computer, choose “Take a game with you” in the menu.

# Keys
| F1 | Help with the mission
| F5 | Start / Continue
| Shift+F5 | Stop
| F10 | Pause / run one line
| F9 | Set or remove a breakpoint
| Ctrl+/ | Comment lines in or out
| Ctrl+F | Search
| Ctrl+Space | Autocomplete

All keys, and what the mouse can do, are in the menu at the top right under “Keys and mouse”.

# Camera
Drag with the mouse to turn the view, use the wheel to zoom, double-click to reset. Point at a tile to see its temperature, frequency and yield.

# Starting over
Every voyage has its own logbook: click “New game” in the main menu. Your current game is kept: under “Load game” you can switch between your games at any time and delete old ones. Every game has its own scripts.

If a game itself should start from zero again, use “Reset a game” in the settings.
"""),
    ("Python cheat sheet", """# Loops
    while True:
        collect()

    for i in range(3):
        move(North)

# Conditions
    if can_collect():
        collect()
    elif get_x() == 0:
        move(East)
    else:
        wait(1)

# Functions
    def go_to(x, y):
        while get_x() < x:
            move(East)
        while get_x() > x:
            move(West)
        while get_y() < y:
            move(North)
        while get_y() > y:
            move(South)

# Lists and dictionaries
    values = [3, 1, 2]
    values.append(5)
    print(sorted(values), max(values))

    chart = {}
    chart[0, 1] = "drill"   # coordinates as key
    for (x, y), name in chart.items():
        print(x, y, name)

# Catching errors
    try:
        sonar()
    except GameError as e:
        print("not possible:", e)

# Texts
    line = "ore:5"
    name, amount = line.split(":")
    print(f"{name}: {int(amount) * 2}")
    print(line[0:3], " and ".join(["ore", "data"]))

# Questions and files
    name = input("What is your name? ")
    with open("log.txt", "w") as file:
        file.write(name)
    with open("log.txt") as file:
        print(file.read())

# Blueprints
    class Tank:
        def __init__(self, room):
            self.room = room
            self.level = 0

        def fill(self, amount):
            self.level += amount

    tank = Tank(50)
    tank.fill(20)
    print(tank.level)
"""),
    ("Moving and collecting", """# collect()
Collects whatever is on the tile below the drone. Returns True if there was something. Nodules grow back on every free tile within 4 seconds.

# can_collect()
True if collect() would get you something right now. Much faster than a useless collect().

# move(direction)
Moves one tile North, East, South or West. The edge is solid rock: nothing happens and you get False.
    while move(North):
        pass            # moves to the top edge

# Finding your way
| get_x(), get_y() | position, bottom left is 0, 0
| get_size() | side length of the area
| get_time() | game time in seconds
| wait(seconds) | do nothing
| count(Item.NODULE) | how much you own

# All resources and parts
| Item.NODULE | nodules
| Item.ORE | ore
| Item.CRYSTAL | crystals
| Item.DATA | data
| Item.RELIC | relics
| Item.PEARL | pearls
| Item.COIN | coins
| Item.ALLOY | alloy
| Item.GLASS | glass
| Item.CIRCUIT | circuits
| Item.ENGINE | engines
| Item.MODULE | modules

# Duration of actions (without speed upgrade)
| move, collect | 0.5 s
| build, remove | 0.4 s
| tune, receive | 0.2 s
| measure | 0.1 s
| can_collect | 0.05 s
| get_x, count, ... | 0.02 s
"""),
    ("Drills", """# build(Thing.DRILL)
Costs 4 nodules. The drill digs deeper and deeper, and the longer it digs, the more every further second is worth. Waiting twice as long gets you four times the ore.

But it heats up. At 100 degrees it burns out and yields nothing. Every drill heats up at its own pace, 20 seconds on average.

# measure()
On a drill it returns the temperature from 0 to 100.
    if measure() > 80:
        collect()
        build(Thing.DRILL)

# Neighbours add heat
Every drill right next to it (not diagonally) makes it heat up 50% faster. Think of a pattern without direct neighbours. Hint: (x + y) % 2

# More functions
| look() | what is here? Thing.NODULE, Thing.DRILL, ...
| remove() | removes something, without any yield

collect() also clears away burnt-out drills but returns False. build() only works on a tile without a device. A nodule lying there is lost, so collect it first.
"""),
    ("Crystals", """# build(Thing.CRYSTAL)
Costs 2 nodules and 4 ore, grows for 5 seconds. Each crystal vibrates at a random frequency from 1 to 4.

# Chain reaction
collect() harvests all connected ripe crystals of the same frequency at once. A group of n crystals yields n * n crystals:
| 1 crystal | 1
| 5 crystals | 25
| 25 crystals | 625

# Changing the frequency
| measure() | returns the frequency
| tune() | moves on to the next one: 1, 2, 3, 4, 1 ...

# Food for thought
Which target frequency needs the fewest tune() calls? Remember the frequencies in a dictionary while building. Then you don't have to visit every tile again.
"""),
    ("Radio buoys", """# build(Thing.BEACON)
Costs 60 ore and 40 crystals and stays in place. After 6 seconds it receives a signal.

# receive() and send(answer)
receive() returns a tuple (task, data), or None if there is nothing yet. send() returns True if the answer is correct. After that the buoy recharges, even if the answer was wrong.
    signal = receive()
    if signal:
        task, data = signal
        print(task, data)
        if task == "sum":
            send(sum(data))

# Level 1 (4 data)
| "sum" | list → sum of the numbers
| "max" | list → largest number
| "reverse" | text → backwards

# Level 2 (12 data)
| "sort" | list → sorted in ascending order
| "count" | [letter, text] → how often does it occur?
| "caesar" | [n, text] → plain text

For “caesar”, every letter from a to z was shifted n places to the right (z is followed by a). Shift it back. Spaces stay the same.

# Level 3 (32 data)
| "primes" | n → list of all prime numbers up to and including n
| "brackets" | text → True if all brackets ()[]{} are closed correctly, otherwise False
| "path" | maze → shortest path

“path” is a list of texts. '.' is free, '#' is rock. How many steps does it take from the top left to the bottom right without moving diagonally? If there is no path, the answer is -1. Keyword: breadth-first search, see chapter 13.

# Level 4 (90 data, chapter 2)
| "binary" | text → the binary number as a normal number
| "common" | list → the number that occurs most often
| "merge" | ranges → overlapping ones combined

“merge” is a list of [start, end]. Combine all ranges that overlap or touch and return them in ascending order. [[5, 9], [1, 3], [8, 12]] becomes [[1, 3], [5, 12]].

# Can't work it out?
The next chapter, “Solving radio puzzles”, explains every puzzle step by step. The solutions are folded away there.
"""),
    ("Sonar and relics", """# sonar()
There is a wreck somewhere in the area. sonar() tells you how many steps away it is:
    abs(x - wreck_x) + abs(y - wreck_y)

# salvage()
Recovers the relic if the drone is exactly above it (distance 0). After that, a new wreck appears somewhere else. The larger the area, the more relics per wreck.

# Food for thought
Every measurement rules out many tiles. Start with a list of all tiles and only keep those that fit every measurement. How few measurements do you need? And where is the best place to measure?
"""),
    ("Fleet", """# launch(function, *arguments)
Launches another drone at the position of the current one. It runs the function and then disappears. Important: pass the function without brackets.
    def column(x):
        go_to(x, 0)
        while True:
            collect()
            if not move(North):
                go_to(x, 0)

    for x in range(get_size()):
        launch(column, x)

launch() returns the number of the drone, or None if all drones are already out.

# wait_for(number)
Waits until the drone is done and returns the return value of its function.

All drones share variables and resources. The program ends when all of them are done. In single-step mode you only see the code of the first drone.
"""),
    ("Upgrades in code", """# unlock(upgrade)
You can automate shopping, too. Returns True if it worked.
    unlock(Upgrade.SPEED)

# get_cost(...)
Cost of the next level or of a device as a dictionary. None if an upgrade is fully built.
    for item, amount in get_cost(Upgrade.SIZE).items():
        print(item, count(item), "of", amount)

# get_level(upgrade)
Current level, 0 means locked.

# All upgrades
| Upgrade.DRIVE | Drive
| Upgrade.SPEED | Speed
| Upgrade.SIZE | Floodlights
| Upgrade.NODULES | Grabber arm
| Upgrade.DRILLS | Drill
| Upgrade.CRYSTALS | Resonance
| Upgrade.BEACONS | Radio buoy
| Upgrade.SONAR | Sonar
| Upgrade.FLEET | Fleet
| Upgrade.SURFACE | Surface
| Upgrade.GROWTH | Nutrients
| Upgrade.COOLING | Cooling
| Upgrade.TUNER | Tuning fork
| Upgrade.FAST_FORWARD | Fast-forward
| Upgrade.MUSSELS | Mussel bed
| Upgrade.MARKET | Trade radio
| Upgrade.WORKSHOP | Workshop
| Upgrade.STATION | Deep-sea station
| Upgrade.OUTER_FIELD | Outer field
| Upgrade.LOOKOUT | Lookout

The ultimate challenge: a single script that plays the whole game by itself from start to finish.
"""),
    ("Mussels", """# build(Thing.MUSSEL)
Available in chapter 2, after surfacing. Costs 50 nodules and 1,000 crystals and takes 6 seconds. Every mussel has a random size from 1 to 9.

# Sorted rows
collect() harvests all ripe mussels to the left and right in the same row, as long as they stay the same size or get bigger towards the east. A run of n mussels yields n * n pearls:
| 2 5 5 9 | 4 mussels, 16 pearls
| 2 5 3 9 | only 2 mussels, 4 pearls

# swap(direction)
Swaps the mussel below the drone with the one in that direction. Returns False if there is no mussel.
| measure() | returns the size

# Food for thought
There are many ways to sort. You can move each new mussel to the right spot while building. And while one row is growing, the next one can already be sorted.
"""),
    ("Trading", """# get_price(item)
Returns the current price of one piece in coins. Every good has its own wave: the price regularly rises and falls by up to 60%. You can sell anything except coins, even parts from the workshop.

# sell(item, amount)
Sells and returns the coins earned. If you don't have enough or it would bring less than one coin, nothing happens and you get 0.
    if get_price(Item.ORE) > 0.014:
        print(sell(Item.ORE, 5000))

# The price reacts
Every sale pushes down the price of that good, and it only recovers slowly. If you sell everything at once, you get next to nothing for the last pieces.

# Food for thought
How do you recognise the top of a wave? How long is a wave? And which good is worth the most right now?
"""),
    ("Workshop", """# get_recipe(item)
Returns the recipe for one piece as a dictionary, None for raw materials.
    for part, amount in get_recipe(Item.ENGINE).items():
        print(part, amount)

# craft(item, amount)
Builds parts. This works anywhere and takes 2 seconds per piece, less with speed upgrades. If something is missing, nothing happens and you get False.

# Parts
| Item.ALLOY | alloy
| Item.GLASS | glass
| Item.CIRCUIT | circuit
| Item.ENGINE | engine, needs other parts
| Item.MODULE | module, needs engines as well

# Food for thought
A module needs an engine, which needs alloys, which need ore. A function that calls itself solves this in a few lines. It can also work out how much ore you need in total.
"""),
    ("Events in the sea", """# What is this about?
Now and then something drifts past your farm. With the “Lookout” upgrade, your program hears about it. Everything is a gift: if you miss it, nothing is lost, and the next one is sure to come. The top left of the picture tells you what is going on.

# get_event()
Returns None as long as nothing is going on. Otherwise you get two values, as with receive(): the kind and the content.
| "chest", (x, y) | A chest lies on this tile. Go there and call salvage(): there are relics inside.
| "turtle", (x, y) | A turtle carries an old radio capsule. Meet it and call salvage(): this brings data.
| "current", item | A current brings nutrients. As long as it is there, you harvest twice as much of this resource.

An event lasts 45 seconds at most. After that it is quiet for a while.

# Going to the tile
    def go_to(x, y):
        while get_x() < x:
            move(East)
        while get_x() > x:
            move(West)
        while get_y() < y:
            move(North)
        while get_y() > y:
            move(South)

# Fetching a chest
    event = get_event()
    if event:
        kind, data = event
        if kind == "chest":
            go_to(data[0], data[1])
            salvage()

# Food for thought
The turtle keeps swimming while you are on your way. So ask again where it is as you go. And what do you grow when a current comes? With launch(), a drone of its own can keep watch while the others go on working.
"""),
]

HANDBOOK = arrange(HANDBOOK, True)
