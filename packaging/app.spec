# Bauplan für PyInstaller. Aufruf über build.py, gedacht für Windows, macOS und Linux.
import os
import re
import sys

from PyInstaller.utils.hooks import collect_data_files, collect_submodules

sys.path.insert(0, os.path.dirname(SPECPATH))
from game.desktop import COPYRIGHT, NAME, VERSION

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

if sys.platform.startswith("linux"):
    library += ["webview.platforms.qt", "PySide6.QtWebEngineWidgets", "PySide6.QtWebEngineCore", "PySide6.QtWebChannel", "PySide6.QtNetwork"]

version = None
if sys.platform == "win32":
    from PyInstaller.utils.win32.versioninfo import (FixedFileInfo, StringFileInfo, StringStruct,
                                                     StringTable, VarFileInfo, VarStruct, VSVersionInfo)
    numbers = tuple(int(n) for n in VERSION.split(".")) + (0,)
    version = VSVersionInfo(ffi=FixedFileInfo(filevers=numbers, prodvers=numbers), kids=[
        StringFileInfo([StringTable("040904B0", [StringStruct(k, v) for k, v in (
            ("FileDescription", NAME), ("ProductName", NAME), ("FileVersion", VERSION),
            ("LegalCopyright", COPYRIGHT),
            ("ProductVersion", VERSION), ("OriginalFilename", NAME + ".exe"))])]),
        VarFileInfo([VarStruct("Translation", [1033, 1200])])])

a = Analysis([os.path.join(SPECPATH, "app.py")], pathex=[ROOT],
             datas=[(os.path.join(ROOT, "web"), "web"),
                    (os.path.join(ROOT, "build", "LICENSES.txt"), "."),
                    *collect_data_files("tzdata")],
             hiddenimports=library, excludes=["PIL", "setuptools", "pip", "cryptography"])
a.datas = [entry for entry in a.datas if not entry[0].replace(os.sep, "/").startswith("web/rich/")]   # das Bildpaket lädt sich, wer es will (game/scenery.py)
if sys.platform.startswith("linux"):
    # Von Qt nur, was das Browserfenster braucht. Der Rest (Bedienelemente, 3D, PDF, Sprachen) wäre mehr als ein Drittel der Größe
    USELESS = re.compile(r"Qt/qml/|Qt/translations/(?!qtwebengine_locales/(de|en-US)\.pak)|devtools_resources|\.debug\."
                         r"|libQt6(3D|Quick3D|QuickControls2|QuickDialogs2|QuickTemplates2|QuickLayouts|QuickShapes|QuickParticles|QuickTimeline"
                         r"|QuickVectorImage|QuickEffects|QuickTest|Graphs|Charts|DataVis|Pdf|Multimedia|SpatialAudio|VirtualKeyboard|Labs|Location"
                         r"|Sensors|Scxml|StateMachine|RemoteObjects|TextToSpeech|WebEngineQuick|WebView|Test|Sql|ShaderTools)")
    a.binaries = [entry for entry in a.binaries if not USELESS.search(entry[0])]
    a.datas = [entry for entry in a.datas if not USELESS.search(entry[0])]
icon = os.path.join(SPECPATH, "icon.ico" if sys.platform == "win32" else "icon.png")
exe = EXE(PYZ(a.pure), a.scripts, [("X utf8", None, "OPTION")], exclude_binaries=True, name=NAME,
          console=False, icon=icon, version=version, upx=False)
folder = COLLECT(exe, a.binaries, a.datas, name=NAME, upx=False)
if sys.platform == "darwin":
    BUNDLE(folder, name=NAME + ".app", icon=icon, bundle_identifier=BUNDLE_ID, version=VERSION, info_plist={
        "NSHighResolutionCapable": True,   # sonst ist die Schrift auf Mac-Bildschirmen unscharf
        "NSAppTransportSecurity": {"NSAllowsLocalNetworking": True}})   # das Spiel läuft über http auf dem eigenen Rechner
