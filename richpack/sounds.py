"""Macht aus echten Aufnahmen die Klänge in web/sounds/. Reihenfolge, alles in einem Ordner mit den Quellen (vsco, nps, noaa, oga, siehe README):
node sounds_measure.mjs mass.json   misst die gerechneten Klänge, damit die Aufnahmen genauso laut werden
blender -b -P sounds_read.py -- voll.npz liste.txt   liest die Aufnahmen ein
py -3.11 sounds.py   schneidet, stimmt, macht Schleifen nahtlos: fertig/*.wav und fertig/sounds.json
blender -b -P sounds_mp3.py -- fertig ZIEL"""
import numpy as np, json, re, os, sys, wave
from math import gcd
R=44100; V=np.load('voll.npz'); M=json.load(open('mass.json')); KEYS=list(V.files)
def S(pat):
    k=[k for k in KEYS if k.endswith(pat)] or [k for k in KEYS if pat in k]
    if not k: raise SystemExit('fehlt '+pat)
    return V[sorted(k,key=len)[0]].astype(np.float64)
def spec(d,g):
    l=len(d); n=next(a*2**b for b in range(8,26) for a in (1,) if a*2**b>=l+4096); F=np.fft.rfft(d,n,axis=0); f=np.fft.rfftfreq(n,1/R); return np.fft.irfft(F*g(f)[:,None],n,axis=0)[:l]
def lp(d,c,o=2): return spec(d,lambda f:1/np.sqrt(1+(f/c)**(2*o)))
def hp(d,c,o=2): return spec(d,lambda f:1/np.sqrt(1+(c/np.maximum(f,1e-3))**(2*o)))
def pitch(d,r):   # r<1 tiefer und länger
    n=int(len(d)/r); x=np.arange(n)*r
    if r>1: d=lp(d,20000/r,4)
    return np.stack([np.interp(x,np.arange(len(d)),d[:,c]) for c in (0,1)],1) if r>1 else fourier(d,r)
def fourier(d,r):
    n=len(d); m=int(round(n/r)); F=np.fft.rfft(d,axis=0); G=np.zeros((m//2+1,2),complex); G[:len(F)]=F[:len(G)]; return np.fft.irfft(G,m,axis=0)*m/n
def cut(d,a,b): return d[int(a*R):int(b*R)].copy()
def onset(d,pre=.004,th=.06):
    e=np.abs(d).max(1); i=np.argmax(e>th*e.max()); return d[max(0,i-int(pre*R)):]
def fade(d,a=.002,b=.1):
    d=d.copy(); n=len(d); A=max(1,int(a*R)); B=min(n,max(1,int(b*R))); d[:A]*=np.linspace(0,1,A)[:,None]; d[-B:]*=(np.cos(np.linspace(0,np.pi,B))[:,None]+1)/2; return d
def N(d,t=.9): return d*(t/np.abs(d).max())
def mix(sec,*L):
    o=np.zeros((int(sec*R),2))
    for at,g,d in L:
        i=int(at*R); m=min(len(d),len(o)-i); o[i:i+m]+=d[:m]*g
    return o
def env(d,*p): return d*np.interp(np.arange(len(d))/R,[a for a,_ in p],[b for _,b in p])[:,None]
def loud(d):
    e=(hp(d,120,1)**2).mean(1); w=int(.3*R); c=np.cumsum(np.r_[0,e]); return np.sqrt((c[w:]-c[:-w]).max()/w) if len(e)>w else np.sqrt(e.sum()/w if 0 else e.mean())
def conv(a,k):   # wie np.convolve(...,'valid'), aber schnell
    n=1<<(len(a)+len(k)).bit_length(); return np.fft.irfft(np.fft.rfft(a,n)*np.fft.rfft(k,n),n)[len(k)-1:len(a)]
def even(d,w=.5):  # Pegel einer Schleife sanft ausgleichen
    e=(d**2).mean(1); k=int(w*R); ker=np.hanning(k); ker/=ker.sum(); s=np.sqrt(np.maximum(conv(np.pad(e,(k//2,k-k//2-1),'reflect'),ker),0))[:len(d)]; return d*(np.median(s)/np.maximum(s,s.max()*.05))[:,None]
def seam(d,x,search=0):
    """nahtlos: Ende über Anfang. search: sucht in diesem Bereich die Länge mit der besten Übereinstimmung"""
    X=int(x*R); n=len(d)-X; k=0.
    if search:
        m=d.mean(1); a=m[:X]; best=(-9,n)
        for L in range(n-int(search*R),n):
            if L%3 and best[0]<.2: pass
        Lm=n-int(search*R); seg=m[Lm:n+X]; c=conv(seg,a[::-1]); cs=np.cumsum(np.r_[0,seg**2]); nr=np.sqrt((cs[X:]-cs[:-X])*(a**2).sum())+1e-9; q=c/nr[:len(c)]; j=int(np.argmax(q)); n=Lm+j; k=max(0,q[j])
    t=np.linspace(0,1,X)[:,None]; A,B=np.sin(t*np.pi/2),np.cos(t*np.pi/2); g=1/np.sqrt(A*A+B*B+2*k*A*B)
    o=d[:n].copy(); o[:X]=(d[:X]*A+d[n:n+X]*B)*g; return o,k
out={}
def put(name,takes,**f): out[name]=(takes,f)
# ---------------------------------------------------------------- Instrumente
NM={'C':0,'Cs':1,'D':2,'Ds':3,'E':4,'F':5,'Fs':6,'G':7,'Gs':8,'A':9,'As':10,'B':11}
def f0(d,lo=28,hi=100):
    m=d.mean(1); n=min(len(m),1<<16); m=m[:n]*np.hanning(n); P=np.abs(np.fft.rfft(m,1<<18)); P=np.sqrt(P); F=R/(1<<18); best=(-1,0)
    notes=np.arange(lo,hi,.05); sc=[]
    for q in notes:
        h=440*2**((q-69)/12)*np.arange(1,9); h=h[h<12000]; i=(h/F).astype(int); i2=((h-h[0]/2)/F).astype(int); sc.append((P[i]*.85**np.arange(len(i))).sum()-(P[i2]*.85**np.arange(len(i))).sum())
    return notes[int(np.argmax(sc))]
def instr(name,pat,want,loop=False,sec=4.,start=.9,lo=28,hi=100,bright=None,tail=1.2):
    have=[]
    for k in KEYS:
        m=re.search(pat,k)
        if not m: continue
        d=V[k].astype(np.float64); o=onset(d); q=f0(o[int(.35*R):int(.35*R)+R*2],lo,hi); nominal=NM[m[1]]+12*int(m[2])+12
        r=(q-nominal+6)%12-6   # reine Verstimmung gegenüber dem Namen
        have.append((q,nominal,k,o))
    have.sort(key=lambda a:a[1]); dif=np.median([round((h[0]-h[1])/12)*12 for h in have]); T=[]
    for w in want:
        h=min(have,key=lambda h:abs(h[1]+dif-w)); note=h[1]+dif; tune=(h[0]-note+6)%12-6
        if abs(tune)>.6: tune=0
        if any(abs(t[1]-note)<.9 for t in T): continue
        o=h[3]
        if loop:
            b=min(len(o),int((start+sec+1.)*R)); d=even(o[int(start*R):b],.8); d,k=seam(d,.7,.5)
        else: d=fade(o[:int(sec*R)],.001,tail); k=0
        d=hp(d,440*2**((note-69)/12)*.6,3)   # das Brummen des Aufnahmeraums
        T.append((d,round(float(note+tune),2))); 
    print(name,'Versatz',dif,[t[1] for t in T],[round(len(t[0])/R,1) for t in T]); put(name,T,loop=loop,note=True)
instr('celli',r'Cello_Section.*susvib_([A-G]s?)(\d)_',[36,40,43,47,50,53,57],True,lo=34,hi=72)
instr('violas',r'ViolaEns_susvib_([A-G]s?)(\d)_',[48,52,55,59,62,65,69],True,lo=44,hi=84)
instr('violins',r'VlnEns_susVib_([A-G]s?)(\d)_',[59,62,66,69,72,76,79,83],True,lo=52,hi=95)
instr('brass',r'MOHorn_sus_([A-G]s?)(\d)_v1',[41,46,50,53,57,62,65,72],True,sec=2.6,start=.7,lo=30,hi=80)
instr('harplow',r'KSHarp_([A-G]s?)(\d)_m?[fp]',[38,43,47,52,55],sec=4,lo=26,hi=104)
instr('harp',r'KSHarp_([A-G]s?)(\d)_m?[fp]',[53,57,60,64,69,74,79,86],sec=3.6,lo=26,hi=104)
instr('piano',r'UR1_([A-G]s?)(\d)_pp',[43,48,55,60,67,72,79],sec=4.6,lo=22,hi=108)
instr('pianohigh',r'UR1_([A-G]s?)(\d)_pp',[60,67,72,79,84,91],sec=4.2,lo=22,hi=108)
instr('glass',r'glock_medium_([A-G]s?)(\d)',[67,72,79,84,91,96],sec=3.2,lo=60,hi=115)
# ---------------------------------------------------------------- Dauernde Klänge
def lo_(name,d,x=.8): d,_=seam(even(d,1.2),x); put(name,[(d,None)],loop=True)
lo_('rain',hp(cut(S('loop_rain.ogg'),0,6.7),60))
fum=hp(S('FumarolesSmall'),1400)
lo_('tin',mix(6.6,(0,1,N(lp(S('loop_rain.ogg'),1300),.5)),(0,1,N(cut(fum,3,9.6),.55))))
lo_('bubbles',pitch(cut(S('loop_bubbles_02.ogg'),0,7.2),.9),.6)
lo_('gush',hp(cut(S('yell-CliffGeyser.mp3'),4,12),70))
lo_('ocean',hp(cut(S('OceanOlympicNP'),.4,6.3),35),1.2)
lo_('gale',hp(cut(S('HurricaneVent'),3,13),40),1.5)
lo_('motor',hp(cut(S('loop_machine_01.ogg'),0,7.5),30),.6)
# ---------------------------------------------------------------- Himmel und Wasser
th=onset(cut(S('nri-Thunder'),1.5,24),.05,.15); oc=hp(cut(S('OceanOlympicNP'),.4,6.3),45); cg=hp(S('yell-CliffGeyser.mp3'),90); can=onset(S('nri-cannon'),.004,.1); sp=lambda n:hp(onset(S(f'slime-sfx/splash_{n:02d}.ogg')),45)
put('crack',[(fade(mix(8,(0,.9,N(pitch(can,1.15))),(.02,.45,N(hp(pitch(can,1.9),900))),(.05,.9,N(cut(th,0,7.9))),(.35,.4,N(pitch(can,.7)))),.002,4),None)])
put('rolling',[(fade(lp(pitch(cut(th,1.2,8),.72),650),.5,4),None)])
put('rolling2',[(fade(lp(pitch(cut(S('thunder_01.ogg'),0,5.2),.62),900),.3,4),None)])
def woge(sec,att,top,f1,f2,seed):
    n=int(sec*R); a=np.tile(cg,(2,1))[seed*R:seed*R+n]; b=np.tile(oc,(4,1))[:n]; t=np.arange(n)/R; u=np.clip((t-att)/(sec-att),0,1); e=np.where(t<att,(t/att)**2,(1-u)**2.4)
    bright=lp(a,f1)*((1-u)**2)[:,None]+lp(a,f2)*u[:,None]*.9; return (N(bright,.8)+N(b,.5)*.6)*e[:,None]*top
put('slap',[(fade(mix(2.6,(0,.55,N(lp(pitch(can,.8),900))),(0,.9,N(pitch(sp(4),.8))),(.03,.5,N(pitch(sp(11),.85))),(.02,.45,woge(2.4,.05,1,6000,1800,2))),.002,1),None),
            (fade(mix(2.6,(0,.5,N(lp(pitch(can,.9),800))),(0,.9,N(pitch(sp(1),.75))),(.05,.5,N(pitch(sp(7),.8))),(.02,.45,woge(2.4,.06,1,5200,1600,7))),.002,1),None)])
put('crash',[(fade(mix(6.5,(0,.7,N(lp(pitch(can,.5),420))),(0,.9,woge(6.4,.09,1,8000,1500,4)),(.05,.45,N(pitch(sp(7),.55))),(.5,.3,N(pitch(sp(5),.6)))),.004,2.5),None)])
put('sweep',[(fade(woge(4.2,1.1,1,4200,1700,9),.05,1.2),None)])
put('drop',[(fade(onset(S('SFX_0/plop_02.ogg')),.001,.05),None),(fade(sp(10),.001,.08),None),(fade(pitch(onset(S('SFX_0/plop_01.ogg')),.9),.001,.05),None)])
# ---------------------------------------------------------------- Metall: Türangeln und ein gestrichener Gong, tiefer abgespielt, sind ein ächzender Rumpf
d1,d2=hp(S('SFX_0/door_01.ogg'),90),hp(S('SFX_0/door_02.ogg'),90); gs=hp(S('gong__scrape1'),35)
room=lambda d,c:lp(d,c,1)
put('creak',[(fade(room(pitch(d2,.62),3000),.05,.6),None),(fade(room(pitch(d1,.55),2600),.05,.8),None)])
put('moan',[(fade(mix(5.4,(0,.8,N(room(pitch(d2,.30),1000))),(0,.45,N(room(pitch(gs,.6),700)))),.25,1.6),None),(fade(mix(5.6,(0,.8,N(room(pitch(d1,.28),900))),(.2,.4,N(room(pitch(gs,.5),600)))),.25,1.8),None)])
mh=lambda n:hp(onset(S(f'metal_hit{n}.wav')),40)
put('buckle',[(fade(mix(3.4,(0,.7,N(room(pitch(d2,.42),1900))),(.1,.7,N(lp(pitch(mh(10),.5),1400))),(.62,.5,N(lp(pitch(mh(14),.6),1700))),(1.25,.4,N(lp(pitch(mh(6),.5),1300))),(0,.3,N(lp(pitch(S('chain_grind.wav'),.4),1500)))),.01,1),None)])
g1=hp(onset(S('gong__hit_light1')),40)
put('clang',[(fade(mix(4.2,(0,1,N(pitch(mh(a),p))),(0,.35,N(lp(pitch(g1,q),900)))),.001,2),None) for a,p,q in((13,.62,.62),(14,.58,.7),(11,.66,.55))])
put('knock',[(fade(cut(pitch(mh(a),p),0,1.3),.001,.5),None) for a,p in((6,1.05),(8,1.1),(10,1.2),(9,1.05))])
def sparks(seed,sec=1.5):
    r=np.random.default_rng(seed); o=np.zeros((int(sec*R),2)); t=0
    while t<sec*.75:
        a=r.uniform(0,20); d=fade(cut(fum,a,a+r.uniform(.03,.14)),.001,.02); i=int(t*R); m=min(len(d),len(o)-i); o[i:i+m]+=N(hp(d,1800))[:m]*r.uniform(.3,1)*(1-t/sec); t+=r.exponential(.07)
    return o
put('spark',[(sparks(1),None),(sparks(4),None)])
# ---------------------------------------------------------------- Ferne: Schiffshorn aus tiefen Hörnern, Möwe, Wal
def horn(a): return onset(S(f'MOHorn_sus_{a}_1.wav'))
def hold(d,sec): return fade(d[:int(sec*R)],.12,.5)
put('horn',[(fade(mix(4.2,(0,.9,N(hold(pitch(horn('D2_v2'),.5),4))),(0,.6,N(hold(pitch(horn('A2_v2'),.5),4))),(.02,.4,N(hold(horn('D2_v2'),3.8)))),.05,.6),None)])
gl=hp(S('588a7add'),750,4); put('gull',[(fade(cut(gl,.35,2.1),.03,.25),None)]); put('gull2',[(fade(pitch(cut(gl,2.4,3.75),.9),.03,.25),None)])
wh=lp(hp(S('Meno-song'),110,3),3800,2); put('whale',[(fade(cut(wh,0,7.2),.3,1.2),None)])
ow=hp(S('KillerWhaleGLBA'),700,4); put('whistle',[(fade(cut(ow,3.0,5.9),.3,.7),None)])
# ---------------------------------------------------------------- Handgriffe
q=lambda n,a=0:onset(S(n),.003)
put('latch',[(fade(mix(.55,(0,.9,N(q('metalLatch.ogg'))),(.11,.5,N(pitch(q('metal_close_01.ogg'),1.15)))),.001,.15),None)])
put('breaker',[(fade(mix(.9,(0,.5,N(q('sfx100v2_switch_01.ogg'))),(.07,1,N(pitch(q('metal_slam_01.ogg'),.9))),(.07,.5,N(q('sfx100v2_switch_02.ogg')))),.001,.3),None)])
put('plate',[(fade(pitch(q('metal_close_01.ogg'),.85),.001,.25),None)])
put('ratchet',[(fade(N(q('sfx100v2_lock_open_01.ogg')),.001,.05),None)])
put('button',[(fade(cut(q('SFX_0/switch_02.ogg'),0,.28),.001,.08),None)])
put('steam',[(fade(cut(S('air_02.ogg'),0,1.05),.02,.5),None)])
put('coin',[(fade(q('handleCoins2.ogg'),.001,.1),None),(fade(q('handleCoins.ogg'),.001,.1),None)])
put('rustle',[(fade(S('SFX_0/paper_02.ogg'),.02,.1),None),(fade(S('SFX_0/paper_01.ogg'),.02,.1),None)])
put('sheet',[(fade(S('bookFlip2.ogg'),.01,.1),None),(fade(mix(.7,(0,.7,N(S('SFX_0/paper_04.ogg'))),(.2,.5,N(S('bookFlip3.ogg')))),.01,.1),None)])
put('shut',[(fade(mix(.6,(0,.3,N(S('bookFlip3.ogg'))),(.16,1,N(S('bookClose.ogg')))),.005,.1),None)])
# ---------------------------------------------------------------- Ausgeben: gleich laut wie der bisherige Klang, den es ersetzt
os.makedirs('fertig',exist_ok=True); book={}; EXTRA={'ocean':'pink','gale':'pink'}
for name,(takes,f) in out.items():
    ref=M[EXTRA.get(name,name)]['loud']; L=[]; ref*=dict(slap=1.3,crash=1.23,clang=1.2,crack=1.19,gush=.75,gale=1.25).get(name,1); top=dict(glass=1.7,pianohigh=1.6,drop=1.7,coin=1.5).get(name,9)
    for i,(d,note) in enumerate(takes):
        d=np.nan_to_num(d); d=d-d.mean(0); g=ref/max(loud(d),1e-6)
        pk=np.abs(d).max(); file=f'{name}-{round(note) if note else i+1}'; length=len(d)/R; w=d/pk*.8
        if f.get('loop'): w=np.concatenate([w[-int(.1*R):],w,w[:int(.2*R)]])
        mono=name in('knock','drop','latch','breaker','plate','ratchet','button','coin','rustle','sheet','shut','spark','gull','gull2','whale','whistle','motor','horn')
        x=(w.mean(1,keepdims=True) if mono else w); x=(np.clip(x,-1,1)*32767).astype('<i2')
        with wave.open(f'fertig/{file}.wav','wb') as o: o.setnchannels(x.shape[1]); o.setsampwidth(2); o.setframerate(R); o.writeframes(x.tobytes())
        e={'file':file,'gain':round(min(top,float(g*pk/.8)),4)}
        if note: e['note']=note
        if f.get('loop'): e['loop']=round(length,5)
        L.append(e)
    book[name]=L
    print(f'{name:10}',' '.join(f"{e['gain']:.2f}" for e in L))
json.dump(book,open('fertig/sounds.json','w'),separators=(',',':'))
