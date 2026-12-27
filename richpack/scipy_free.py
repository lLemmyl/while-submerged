"""Nächste Ecke ohne scipy (gibt es in Blender nicht): mathutils kann das"""
import numpy as np
from mathutils.kdtree import KDTree


def nearest(p, at):
    step = max(1, len(p) // 400000); tree = KDTree(len(p[::step]))
    for i, q in enumerate(p[::step]): tree.insert(q, i)
    tree.balance(); u, back = np.unique(np.round(at, 5), axis=0, return_inverse=True); near = np.array([tree.find(q)[1] for q in u]) * step; return near[back.reshape(-1)]
