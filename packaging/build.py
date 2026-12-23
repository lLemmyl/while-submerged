"""Baut die fertige App nach dist/: python packaging/build.py

Richtet beim ersten Mal eine eigene Umgebung in build/ ein (braucht Internet). Gebaut wird immer
für das System, auf dem das Skript läuft. Unter Windows entstehen ein Setup und ein ZIP ohne Installation.
"""
import glob
import os
import platform
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
from game.desktop import COPYRIGHT, NAME, VERSION  # noqa: E402

BUILD, DIST = os.path.join(ROOT, "build"), os.path.join(ROOT, "dist")
PACKAGES = ["pyinstaller==6.22.3", "pywebview==6.2.1", "pillow==13.0.0", "tzdata", "cryptography"]
if sys.platform.startswith("linux"):   # Dort gibt es keine Browser-Engine, auf die man sich verlassen kann, also kommt eine mit (ab 6.12 ein eigenes Paket)
    PACKAGES += ["QtPy==2.4.3", "PySide6-Essentials==6.11.3", "PySide6-Addons==6.11.3"]
# Dateien aus dem Internet markiert Windows. Ohne diese Erlaubnis lädt .NET sie nicht, und statt
# des App-Fensters ginge nur ein Edge-Fenster auf.
DOTNET_CONFIG = """<?xml version="1.0" encoding="utf-8"?>
<configuration><runtime><loadFromRemoteSources enabled="true"/></runtime></configuration>
"""


def environment():
    folder = os.path.join(BUILD, "venv")
    python = os.path.join(folder, *(("Scripts", "python.exe") if os.name == "nt" else ("bin", "python")))
    if not os.path.exists(python):
        subprocess.run([sys.executable, "-m", "venv", folder], check=True)
    subprocess.run([python, "-m", "pip", "install", "-q", "--disable-pip-version-check", *PACKAGES], check=True)
    return python


def licences():
    """Der eigene Hinweis und die Lizenztexte von Python und allen mitgelieferten Paketen."""
    parts = []
    for path in [os.path.join(ROOT, "LICENSE"), os.path.join(sys.base_prefix, "LICENSE.txt"), os.path.join(ROOT, "web", "vendor", "LICENSES.txt"),
                 *glob.glob(os.path.join(BUILD, "venv", "**", "*.dist-info", "**", "LICEN[SC]E*"), recursive=True)]:
        if os.path.isfile(path) and not any(skip in path for skip in ("pip-", "setuptools-", "pillow-", "cryptography-", "cffi-")):
            name = next((p for p in path.split(os.sep) if p.endswith(".dist-info")), os.path.basename(path))
            with open(path, encoding="utf-8", errors="replace") as f:
                parts.append(f"{'=' * 70}\n{name.removesuffix('.dist-info')}\n{'=' * 70}\n{f.read()}")
    with open(os.path.join(BUILD, "LICENSES.txt"), "w", encoding="utf-8") as f:
        f.write("\n\n".join(parts))


def setup(archive):
    """Packt die App in eine einzige Setup-Datei (setup.cs)."""
    work = os.path.join(BUILD, "setup")
    os.makedirs(work, exist_ok=True)
    payload = shutil.make_archive(os.path.join(work, "app"), "zip", os.path.join(DIST, NAME))
    info = os.path.join(work, "info.cs")
    with open(info, "w", encoding="utf-8-sig") as f:
        f.write(f'using System.Reflection;\n[assembly: AssemblyVersion("{VERSION}.0")]\n'
                f'[assembly: AssemblyTitle("{NAME} Setup")]\n[assembly: AssemblyProduct("{NAME}")]\n[assembly: AssemblyCopyright("{COPYRIGHT}")]\n')
    compiler = os.path.join(os.environ["WINDIR"], "Microsoft.NET", "Framework64", "v4.0.30319", "csc.exe")
    uninstaller = os.path.join(work, "Uninstall.exe")
    for target, extra in ((uninstaller, []),
                          (archive + "-Setup.exe", [f"/resource:{payload},app.zip",
                                                    f"/resource:{uninstaller},uninstall.exe"])):
        subprocess.run([compiler, "/nologo", "/target:winexe", "/optimize+", "/codepage:65001", f"/out:{target}",
                        f"/win32icon:{os.path.join(HERE, 'icon.ico')}", f"/win32manifest:{os.path.join(HERE, 'setup.manifest')}",
                        f"/resource:{os.path.join(HERE, 'icon.png')},icon.png", "/reference:System.IO.Compression.dll",
                        "/reference:System.IO.Compression.FileSystem.dll", *extra,
                        os.path.join(HERE, "setup.cs"), info], check=True)


def main():
    os.makedirs(BUILD, exist_ok=True)
    python = environment()
    licences()
    subprocess.run([python, "-m", "PyInstaller", "--noconfirm", "--log-level", "WARN", "--distpath", DIST,
                    "--workpath", os.path.join(BUILD, "pyinstaller"), os.path.join(HERE, "app.spec")], check=True)
    system = {"win32": "Windows", "darwin": "macOS-AppleSilicon" if platform.machine() == "arm64" else "macOS-Intel"}.get(sys.platform, "Linux")
    content = NAME + ".app" if sys.platform == "darwin" else NAME
    archive = os.path.join(DIST, f"{NAME.replace(' ', '-')}-{VERSION}-{system}")
    if sys.platform == "win32":
        with open(os.path.join(DIST, NAME, NAME + ".exe.config"), "w", encoding="utf-8") as f:
            f.write(DOTNET_CONFIG)
        shutil.make_archive(archive, "zip", DIST, content)
        setup(archive)
        subprocess.run([python, os.path.join(HERE, "sign.py"), archive + "-Setup.exe", VERSION], check=True)
    else:   # zip verliert Ausführungsrechte und Verknüpfungen
        shutil.make_archive(archive, "gztar", DIST, content)
    print("Fertig:", DIST)


if __name__ == "__main__":
    main()
