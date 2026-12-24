"""Echte Tastendrücke: keys.py ins+down tab esc shift+tab …"""
import ctypes
import sys
import time
VK = {"tab": 9, "esc": 27, "down": 0x28, "up": 0x26, "left": 0x25, "right": 0x27, "ins": 0x2D, "shift": 0x10, "ctrl": 0x11, "alt": 0x12, "enter": 13, "h": 72, "b": 66, "space": 32, "home": 0x24}
for word in sys.argv[1:]:
    keys = [VK[k] for k in word.split("+")]
    for k in keys:
        ctypes.windll.user32.keybd_event(k, 0, 1 if k in (0x2D, 0x25, 0x26, 0x27, 0x28, 0x24) else 0, 0)
        time.sleep(0.03)
    for k in reversed(keys):
        ctypes.windll.user32.keybd_event(k, 0, 3 if k in (0x2D, 0x25, 0x26, 0x27, 0x28, 0x24) else 2, 0)
        time.sleep(0.03)
    time.sleep(0.45)
