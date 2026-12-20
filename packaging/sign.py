"""Unterschreibt Updates. Läuft in der Umgebung von build.py.

python sign.py new                    neues Schlüsselpaar, nur ein einziges Mal nötig
python sign.py SETUP.exe VERSION      schreibt update.json neben das Setup

Der private Schlüssel liegt absichtlich außerhalb des Projekts. Er darf nie veröffentlicht werden.
Geht er verloren, nehmen schon installierte Spiele keine Updates mehr an.
"""
import hashlib
import json
import os
import sys

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from game import update  # noqa: E402

PRIVATE = os.path.join(os.path.expanduser("~"), ".while-submerged", "update-key.pem")


def new():
    os.makedirs(os.path.dirname(PRIVATE), exist_ok=True)
    key = rsa.generate_private_key(public_exponent=update.EXPONENT, key_size=3072)
    with open(PRIVATE, "xb") as f:   # überschreibt nie einen vorhandenen
        f.write(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                  serialization.NoEncryption()))
    print(f"KEY = {key.public_key().public_numbers().n:#x}")


def sign(setup, version):
    with open(PRIVATE, "rb") as f:
        key = serialization.load_pem_private_key(f.read(), None)
    with open(setup, "rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    size = os.path.getsize(setup)
    data = update.message(version, size, digest)
    signature = key.sign(data, padding.PKCS1v15(), hashes.SHA256())
    if not update.verify(data, signature):
        raise SystemExit("Der Schlüssel passt nicht zu KEY in game/update.py.")
    with open(os.path.join(os.path.dirname(setup), "update.json"), "w", encoding="utf-8") as f:
        json.dump({"version": version, "file": os.path.basename(setup), "size": size,
                   "sha256": digest, "signature": signature.hex()}, f, indent=1)


if __name__ == "__main__":
    if sys.argv[1:] == ["new"]:
        new()
    else:
        sign(os.path.abspath(sys.argv[1]), sys.argv[2])
