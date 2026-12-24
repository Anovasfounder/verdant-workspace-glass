# Jingle Bells (1857, public domain) arranged for this film and played with the FluidR3 sampled instruments (MIT licence).
import mido,subprocess
E_,F,G,C,D,A,B=76,77,79,72,74,81,83
ev=[]  # (time s, length s, channel, note, velocity)
def n(t,l,ch,k,v):ev.append((t,l,ch,k,v))
# 0-8.7 s: the tune in C minor, plucked and grumpy, piling up as the letters do
def mi(x):return x-1 if x%12 in(4,9,11) else x
b=.25;low=[(0,1,E_),(1,1,E_),(2,2,E_),(4,1,E_),(5,1,E_),(6,2,E_),(8,1,E_),(9,1,G),(10,1.5,C),(11.5,.5,D),(12,4,E_),(16,1,F),(17,1,F),(18,1.5,F),(19.5,.5,F),(20,1,F),(21,1,E_),(22,1,E_),(23,.5,E_),(23.5,.5,E_),(24,1,E_),(25,1,D),(26,1,D),(27,1,E_),(28,2,D),(30,2,G),(32,1,G),(33,1,G+1)]
for t,l,x in low:
    n(.02+t*b,.3,0,mi(x)-12,96);n(.02+t*b,.3,8,mi(x)-36,92)
    if t>=16:n(.02+t*b,.25,1,mi(x)+0,70)
for i in range(17):
    r=[48,48,48,51,41,48,43,43][min(7,i//2)] ;n(.02+i*.5,.25,8,r-12,84);n(.27+i*.5,.12,0,r+15,58)
    if i>=8:n(.02+i*.5,.1,9,76,50+i*3);n(.27+i*.5,.1,9,77,44+i*3)
for x in(43,49,55):n(8.52,.3,3,x,100)
# 11.4 s: a small hopeful music box, then a run up into the drop
for t,x in((11.5,E_),(11.75,E_),(12,E_)):n(t,1,10,x,86)
for i,k in enumerate((67,69,71,72,74,76,77,79)):n(12.5+i*.0625,.3,2,k,60+i*6)
# 13-20 s: the chorus
T=13.;b=.25
mel=[(0,1,E_),(1,1,E_),(2,2,E_),(4,1,E_),(5,1,E_),(6,2,E_),(8,1,E_),(9,1,G),(10,1.5,C),(11.5,.5,D),(12,4,E_),
 (16,1,F),(17,1,F),(18,1.5,F),(19.5,.5,F),(20,1,F),(21,1,E_),(22,1,E_),(23,.5,E_),(23.5,.5,E_),(24,1,G),(25,1,G),(26,1,F),(27,1,D),(28,4,C)]
for t,l,k in mel:
    n(T+t*b,l*b*.95,2,k,112);n(T+t*b,l*b*.9,1,k+12,92);n(T+t*b,l*b*.8,3,k,88);n(T+t*b,l*b*.8,3,k-12,80)
ch=[(48,(60,64,67))]*4+[(41,(60,65,69)),(48,(60,64,67)),(43,(59,65,67)),(48,(60,64,67))]
for i,(r,c) in enumerate(ch):
    for h in range(2):
        n(T+i+h*.5,.2,5,r-12+(7 if h and i<7 else 0),112)
        for k in c:n(T+i+h*.5+.25,.12,4,k,86);n(T+i+h*.5,.42,6,k,52)
        n(T+i+h*.5,.1,9,36,122);n(T+i+h*.5+.25,.1,9,39 if h else 40,78+20*h)
    for s in range(4):n(T+i+s*.25,.1,9,42,62 if s%2 else 44)
for i in range(4):n(T+6.75+i*.0625,.05,9,38,60+i*18)
for t in(T,T+7):n(t,2,9,49,112)
# 20 s: last hit. 21.2 s: tubular bells, then the music box says goodnight
for k in(60,64,67,72,76,79):n(20.,1.2,6,k,88);n(20.,.5,3,k,92)
n(20.,1,5,36,118);n(20,.1,9,36,125)
for t,k in((21.2,72),(21.7,67),(22.2,72)):n(t,3,7,k-12,96)
for k in(48,55,64,67,72):n(21.2,2.2,6,k,60)
for t,k in((21.7,E_),(21.95,G),(22.2,C),(22.45,D),(22.7,84)):n(t,2,10,k,92)
PR=[45,68,9,61,45,33,48,14,70,0,10]
def render(name,keep):
    m=mido.MidiFile(ticks_per_beat=1000);tr=mido.MidiTrack();m.tracks.append(tr);tr.append(mido.MetaMessage('set_tempo',tempo=1000000))
    for c,p in enumerate(PR):tr.append(mido.Message('program_change',channel=c,program=p,time=0))
    L=[]
    for t,l,c,k,v in ev:
        if keep(c):L+=[(round(t*1000),1,mido.Message('note_on',channel=c,note=k,velocity=min(127,int(v)))),(round((t+l)*1000),0,mido.Message('note_off',channel=c,note=k))]
    L.sort(key=lambda x:x[:2]);p=0
    for t,_,g in L:tr.append(g.copy(time=t-p));p=t
    m.save(name+'.mid');subprocess.run(['fluidsynth','-ni','-q','-g','.5','-r','48000','-o','synth.reverb.room-size=.6','-o','synth.reverb.level=.5','-F',f'sound/{name}.wav','/usr/share/sounds/sf2/FluidR3_GM.sf2',name+'.mid'],check=True,capture_output=True)
if __name__=='__main__':
    render('tune',lambda c:c not in(5,9));render('beat',lambda c:c in(5,9))
