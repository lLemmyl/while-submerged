# Bauplan für PyInstaller. Aufruf über build.py, gedacht für Windows, macOS und Linux.
import os
import sys

from PyInstaller.utils.hooks import collect_data_files, collect_submodules

sys.path.insert(0, os.path.dirname(SPECPATH))
from game.desktop import NAME, VERSION

ROOT = os.path.dirname(SPECPATH)
BUNDLE_ID = "com.whilesubmerged.game"

# Spieler dürfen alles aus der Python-Bibliothek importieren, deshalb kommt sie komplett mit
SKIP = {"test", "idlelib", "lib2to3", "turtledemo", "ensurepip", "antigravity", "this", "__main__"}
library = ["this"]
for name in sorted(sys.stdlib_module_names - SKIP):
    library.append(name)
    try:
        library += collect_submodules(name, filter=lambda n: ".test" not in n)
    except Exception:
        pass   # gibt es auf diesem System nicht

library += collect_submodules("tzdata")   # ohne das kennt zoneinfo unter Windows keine Zeitzonen

version = None
if sys.platform == "win32":
    from PyInstaller.utils.win32.versioninfo import (FixedFileInfo, StringFileInfo, StringStruct,
                                                     StringTable, VarFileInfo, VarStruct, VSVersionInfo)
    numbers = tuple(int(n) for n in VERSION.split(".")) + (0,)
    version = VSVersionInfo(ffi=FixedFileInfo(filevers=numbers, prodvers=numbers), kids=[
        StringFileInfo([StringTable("040904B0", [StringStruct(k, v) for k, v in (
            ("FileDescription", NAME), ("ProductName", NAME), ("FileVersion", VERSION),
            ("ProductVersion", VERSION), ("OriginalFilename", NAME + ".exe"))])]),
        VarFileInfo([VarStruct("Translation", [1033, 1200])])])

a = Analysis([os.path.join(SPECPATH, "app.py")], pathex=[ROOT],
             datas=[(os.path.join(ROOT, "web"), "web"),
                    (os.path.join(ROOT, "build", "LICENSES.txt"), "."),
                    *collect_data_files("tzdata")],
             hiddenimports=library, excludes=["PIL", "setuptools", "pip", "cryptography"])
icon = os.path.join(SPECPATH, "icon.ico" if sys.platform == "win32" else "icon.png")
exe = EXE(PYZ(a.pure), a.scripts, [("X utf8", None, "OPTION")], exclude_binaries=True, name=NAME,
          console=False, icon=icon, version=version, upx=False)
folder = COLLECT(exe, a.binaries, a.datas, name=NAME, upx=False)
if sys.platform == "darwin":
    BUNDLE(folder, name=NAME + ".app", icon=icon, bundle_identifier=BUNDLE_ID, version=VERSION)
