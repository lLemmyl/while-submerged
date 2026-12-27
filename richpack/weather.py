"""Was schon lange im Meer steht, setzt an: Seepocken, Röhrenwürmer, Krusten und kleine Algenbüschel, unten am dichtesten. Kommt als letzter Schritt auf die fertigen Formen.
blender -b -P richpack/weather.py -- VON NACH [NAME …]     Was in NACH schon neuer ist, bleibt"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import diver as d
SOURCE, TARGET, JOBS, d.JOBS = d.SOURCE, d.TARGET, d.JOBS, ["nothing"]
import fouling  # noqa: E402
from forms import Mesh, fbm, normals, smooth  # noqa: E402

# Name: Größe der Tiere, Zahl je Quadratmeter Fläche, bis zu welcher Höhe über dem Fuß es dicht ist, wie viel weiter oben noch sitzt
PLAN = {"yard-arm": (0.8, 1.0, 0.35, 0.30), "yard-bench": (0.6, 0.5, 0.35, 0.05), "yard-board": (0.6, 0.6, 0.40, 0.06), "yard-container": (0.8, 1.0, 0.25, 0.25), "yard-debris": (0.8, 1.6, 0.6, 0.6), "yard-hulk": (0.7, 1.0, 0.45, 0.35), "yard-tankframe": (0.25, 0.4, 0.06, 0.03), "yard-tankhalf": (0.25, 0.4, 0.06, 0.03), "yard-lantern": (0.6, 0.9, 0.5, 0.15), "yard-floodlight": (0.6, 0.9, 0.5, 0.10),
        "yard-poles": (0.8, 1.6, 1.2, 0.5), "yard-post": (0.6, 1.2, 0.35, 0.12), "yard-shelf": (0.6, 0.6, 0.35, 0.06), "yard-scaffold": (0.7, 1.0, 0.5, 0.15), "yard-goods": (0.7, 0.8, 0.3, 0.15), "yard-buoybody": (0.9, 1.6, 0.4, 0.25), "yard-buoy": (0.9, 1.6, 0.6, 0.15), "yard-beacon": (0.45, 0.8, 0.10, 0.10), "yard-lampcage": (0.3, 0.8, 0.10, 0.05), "yard-hoist": (0.9, 0.6, 1.0, 0.5),
        "yard-chest": (0.35, 0.8, 0.10, 0.03), "135312_45104_-137_-14_-52_150_98_97": (0.55, 0.7, 0.30, 0.05), "19668_6556_-328_-3_-48_195_140_88": (0.55, 0.7, 0.22, 0.04), "7296_2432_-11_-1_-11_11_36_11": (0.6, 0.9, 0.25, 0.1),
        "mark-anchor": (1.5, 1.3, 2.5, 0.9), "mark-plane": (1.4, 1.1, 1.5, 0.8), "mark-rig": (1.5, 1.2, 3.0, 0.7), "mark-bones": (1.3, 0.35, 1.0, 0.3), "mark-buoys": (1.4, 0.9, 2.0, 0.5), "yard-station": (0.6, 0.55, 0.26, 0.015)}


def weather(name):
    big, much, high, above = PLAN[name]; z = dict(np.load(f"{SOURCE}/{name}.npz")); p, f = z["p"].astype(float), z["f"].astype(int); a = p[f]; w = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); area = np.linalg.norm(w, axis=1).sum() / 2; low = p[:, 1].min() + 0.02
    if name == "yard-station": low = -0.10
    def dense(q, n):
        y = q[:, 1] - low; down = np.clip(1 - y / high, 0, 1) ** 0.8; return np.clip(down + above * (0.4 + 0.6 * smooth(n[:, 1], 0.1, 0.8)), 0, 1) * smooth(y, -0.01, 0.03) * (0.35 + 0.65 * smooth(np.abs(fbm(q * 1.3, 2, 3)), 0.02, 0.2)) * (1 - 0.75 * smooth(n[:, 1], 0.85, 0.99))
    k = min(area, 16) * much / big ** 1.6; wish = {"barnacles": int(190 * k), "specks": int(420 * k), "worms": int(12 * k), "lumps": int(6 * k), "tufts": int(26 * k)}
    fouling.KINDS = {**BASE, **{kind: (BASE[kind][0], tuple(big * (0.75 if kind == "lumps" else 1) * v for v in BASE[kind][1]), *BASE[kind][2:]) for kind in wish}}; cost = {kind: np.mean([len(q[1]) for q in fouling.stock(BASE[kind][0])]) * (2 if kind == 'tufts' else 1) for kind in wish}; total = sum(cost[q] * n for q, n in wish.items()); most = 420000 if name == 'yard-station' else 110000 if name.startswith('mark-') or area > 25 else 45000; wish = {kind: max(1, int(n * min(1, most / total))) for kind, n in wish.items() if n > 0}; seed = sum(map(ord, name)) % 97 + 1
    P, F, C, R, _ = fouling.grow(p, f, wish, dense, seed); many = len(P); n = normals(Mesh(P, F)); from scipy_free import nearest
    from_ = nearest(p, R); m = len(p); out = {}
    for key, v in z.items():
        if key == "p": out[key] = np.concatenate([p, P])
        elif key == "f": out[key] = np.concatenate([f, F + m]).astype(np.uint32)
        elif key == "n": out[key] = np.concatenate([v, n])
        elif key == "ao": out[key] = np.concatenate([v, np.clip(v[from_] * 0.35 + 0.60, 0, 1)]).astype(np.float32)
        elif key in ("worn", "scaly"): out[key] = np.concatenate([v, np.zeros(many, np.float32)])
        elif key == "a_color": out[key] = np.concatenate([v, np.clip(C * 0.85, 0, None)]).astype(np.float32)
        else:
            extra = v[from_].copy()
            if key == "a_aStep": extra[:, 1] = 0
            out[key] = np.concatenate([v, extra]).astype(np.float32)
    np.savez(f"{TARGET}/{name}.npz", **out); print("NEU", name, f"{area:.1f} m2", len(f), "+", len(F), flush=True)


BASE = dict(fouling.KINDS)
def cheap(kind, most):
    """Kleine Tiere brauchen auf Geräten nur wenige Dreiecke"""
    from forms import slim; from fouling import stamp
    out = []
    for q, t, tone in fouling.stock(kind):
        m = slim(Mesh(np.asarray(q, float), np.asarray(t).astype(np.uint32)), most); k = np.argmin(((np.asarray(m.p)[:, None] - np.asarray(q)[None]) ** 2).sum(2), 1) if len(q) < 4000 else np.zeros(len(m.p), int); tone = None if tone is None else np.asarray(tone)[k]; out.append((np.asarray(m.p), np.asarray(m.f, int), tone))
    fouling.STOCK[kind] = out
for kind, most in (("big", 90), ("small", 30), ("worm", 110), ("lump", 260), ("tuft", 160)): cheap(kind, most)
if __name__ == "__main__":
    for name in JOBS or PLAN:
        a, b = f"{SOURCE}/{name}.npz", f"{TARGET}/{name}.npz"
        if os.path.exists(a) and (JOBS or not os.path.exists(b) or os.path.getmtime(b) < os.path.getmtime(a)): weather(name)
