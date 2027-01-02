"""Schaum auf Wasser als nahtlose Textur: R = Muster, so verteilt, dass ein Schwellenwert genau den bedeckten Anteil ergibt, GB = Gefälle der Schaumhaut. py -3.11 foam.py ZIEL"""
import sys, numpy as np
from PIL import Image
N, r = 1024, np.random.default_rng(12)
Y, X = np.mgrid[0:N, 0:N] / N
def noise(cut):   # weiches Rauschen, nahtlos
    f = np.fft.fft2(r.standard_normal((N, N))); k = np.hypot(np.fft.fftfreq(N)[:, None], np.fft.fftfreq(N)[None]) * N; f *= np.exp(-(k / cut) ** 2) / np.maximum(k, 1) ** 0.8; f[0, 0] = 0; a = np.fft.ifft2(f).real; return a / a.std()
def cells(g, warp, seed):   # Abstand zur Wand zwischen Blasen (g mal g Stück): Schaumnetze sind Blasenränder
    q = np.random.default_rng(seed).random((g, g, 2)); x, y = ((X + warp[0]) % 1.0) * g, ((Y + warp[1]) % 1.0) * g; i, j = x.astype(int), y.astype(int); one = np.full((N, N), 9.0); two = one.copy()
    for b in (-1, 0, 1):
        for a in (-1, 0, 1):
            c = q[(j + b) % g, (i + a) % g]; d = np.hypot(i + a + c[..., 0] - x, j + b + c[..., 1] - y); two = np.minimum(two, np.maximum(one, d)); one = np.minimum(one, d)
    return two - one
def gaussian_filter(c, wide, mode='wrap'): return np.fft.ifft2(np.fft.fft2(c) * np.exp(-2 * (np.pi * wide) ** 2 * (np.fft.fftfreq(N)[:, None] ** 2 + np.fft.fftfreq(N)[None] ** 2))).real
w = [noise(7) * 0.022 + noise(26) * 0.006 for _ in range(2)]; v = [noise(40) * 0.004 for _ in range(2)]
big, mid, small, fine = cells(9, w, 1), cells(26, [a * 0.8 for a in w], 2), cells(72, v, 3), cells(172, v, 4)
line = lambda c, wide: np.exp(-(c / wide) ** 1.3)
lumps = noise(9) * 0.5 + noise(30) * 0.35
p = line(big, 0.16) * 1.15 + line(mid, 0.24) * 0.75 * (0.6 + 0.4 * np.tanh(lumps + 0.3)) + line(small, 0.34) * 0.34 + line(fine, 0.4) * 0.12 + lumps * 0.30 + noise(200) * 0.05
rank = np.empty(N * N); rank[np.argsort(p, axis=None)] = np.linspace(0, 1, N * N); rank = rank.reshape(N, N)
h = gaussian_filter(rank, 1.2, mode='wrap') + 0.5 * gaussian_filter(rank, 5, mode='wrap') + 0.10 * line(fine, 0.5); gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)), (np.roll(h, -1, 0) - np.roll(h, 1, 0)); s = 3.2 * max(gx.std(), gy.std())
out = np.stack([rank * 255, np.clip(gx / s * 0.5 + 0.5, 0, 1) * 255, np.clip(gy / s * 0.5 + 0.5, 0, 1) * 255], -1).round().astype(np.uint8)
Image.fromarray(out).save(f'{sys.argv[1]}/foam.webp', lossless=True, method=4)
Image.fromarray(np.where(rank[..., None] > 0.7, 255, rank[..., None] * 90).astype(np.uint8).repeat(3, 2)).save('uu/himmel/schaum.jpg')
