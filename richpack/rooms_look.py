"""Zimmer als Bild anschauen und für rooms_pack.py ablegen: blender -b -P rooms_look.py -- ORDNER"""
import sys, glob, os, numpy as np, OpenImageIO as oiio
D = sys.argv[sys.argv.index('--') + 1]
for p in glob.glob(D + '/*.exr'):
    if os.path.exists(p[:-4] + '.npz') and os.path.getmtime(p[:-4] + '.npz') > os.path.getmtime(p): continue
    i = oiio.ImageInput.open(p); k = 0; got = {}
    while i.seek_subimage(k, 0):   # Blender legt jeden Durchgang als eigenen Teil ab
        s = i.spec(); a = np.asarray(i.read_image(k, 0, 0, s.nchannels, 'float')).reshape(s.height, s.width, s.nchannels)
        for j, n in enumerate(s.channelnames): got[n.split('.', 1)[-1]] = a[..., j]
        k += 1
    c = np.stack([got['Combined.' + n] for n in 'RGB'], -1); z = next(v for n, v in got.items() if 'epth' in n or n in ('Z', 'V'))
    np.savez(p[:-4] + '.npz', c=c.astype('float16'), z=z.astype('float32')); x = np.clip(c * 0.16 / np.clip(c, 0, 1).mean(), 0, None); x = x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14); print(os.path.basename(p), c.mean(), np.percentile(c, 99), z.min(), np.percentile(z, 99))
    b = oiio.ImageBuf(oiio.ImageSpec(c.shape[1], c.shape[0], 3, 'uint8')); b.set_pixels(oiio.ROI(), (np.clip(x, 0, 1) ** (1 / 2.2)).astype('float32').copy(order='C')); b.write(p[:-4] + '.png')
