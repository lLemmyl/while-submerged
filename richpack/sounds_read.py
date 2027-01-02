"""blender -b -P hol.py -- ZIEL.npz LISTE.txt : Auswahl in voller Güte einlesen (44100 Hz, stereo, höchstens 30 s)"""
import aud,numpy as np,sys
a=sys.argv[sys.argv.index('--')+1:];out={}
for f in open(a[1],encoding='utf8').read().split('\n'):
    f=f.strip()
    if not f: continue
    try:
        d=aud.Sound(f).limit(0,30).resample(44100,3).data()
        if d.shape[1]==1: d=np.repeat(d,2,1)
        out[f]=d[:,:2].astype(np.float32)
    except Exception as e: print('NICHT',f,str(e)[:60])
np.savez(a[0],**out);print('GELESEN',len(out))
