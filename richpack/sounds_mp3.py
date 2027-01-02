import aud,sys,glob,os
a=sys.argv[sys.argv.index('--')+1:]
os.makedirs(a[1],exist_ok=True)
for f in sorted(glob.glob(a[0]+'/*.wav')):
    s=aud.Sound(f); r,c=s.specs; n=os.path.basename(f)[:-4]; tief=n.split('-')[0] in('celli','moan','rolling','rolling2')
    s.write(a[1]+'/'+n+'.mp3',int(r),c,aud.FORMAT_S16,aud.CONTAINER_MP3,aud.CODEC_MP3,(64000 if c==1 else 112000))
print('MP3',len(glob.glob(a[1]+'/*.mp3')))
