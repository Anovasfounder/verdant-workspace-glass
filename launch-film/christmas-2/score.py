# Jingle Bells (1857, public domain) arranged for this film and played with the FluidR3 sampled instruments (MIT licence).
import mido,subprocess
E_,F,G,C,D,A,B=76,77,79,72,74,81,83
ev=[]  # (time s, length s, channel, note, velocity)
def n(t,l,ch,k,v):ev.append((t,l,ch,k,v))
# the hook: two dry plucks and a lot of air
b=.25
def mi(x):return x-1 if x%12 in(4,9,11) else x
for t,x in((.86,48),(1.36,43)):n(t,.3,0,x,92);n(t,.3,8,x-12,86)
# 2-6.2 s: the tune in C minor on plucked strings, tiptoeing
low=[(0,1,E_),(1,1,E_),(2,2,E_),(4,1,E_),(5,1,E_),(6,2,E_),(8,1,E_),(9,1,G),(10,1.5,C),(11.5,.5,D),(12,2,E_),(14,2,D)]
for t,l,x in low:n(2+t*b,.3,0,mi(x)-12,92);n(2+t*b,.3,8,mi(x)-36,80)
for k in range(8):n(2.25+k*.5,.12,0,[63,63,63,63,60,60,63,59][k],52);n(2.+k*.5,.1,9,76,42)
# 10-11.5 s: a hopeful music box, then a run up into the screen
for t,x in((10.,E_),(10.25,E_),(10.5,E_)):n(t,1.2,10,x,80)
for i,k in enumerate((67,69,71,72,74,76,77,79)):n(11.+i*.0625,.3,2,k,54+i*6)
# 11.5-19.5 s: the chorus; its last note is "Sent". 19.5-22.5 s: half of it again for Santa.
T=11.5
mel=[(0,1,E_),(1,1,E_),(2,2,E_),(4,1,E_),(5,1,E_),(6,2,E_),(8,1,E_),(9,1,G),(10,1.5,C),(11.5,.5,D),(12,4,E_),
 (16,1,F),(17,1,F),(18,1.5,F),(19.5,.5,F),(20,1,F),(21,1,E_),(22,1,E_),(23,.5,E_),(23.5,.5,E_),(24,1,G),(25,1,G),(26,1,F),(27,1,D),(28,3,C)]
mel+=[(t+32,l,k) for t,l,k in mel[:10]]+[(44,3,84)]
for t,l,k in mel:
    n(T+t*b,l*b*.95,2,k,106);n(T+t*b,l*b*.9,1,k+12,80);n(T+t*b,l*b*.8,3,k-12,58 if t<32 else 84)
ch=[(48,(60,64,67))]*4+[(41,(60,65,69)),(48,(60,64,67)),(43,(59,65,67)),(48,(60,64,67))]+[(48,(60,64,67))]*3
for i,(r,c) in enumerate(ch):
    for h in range(2):
        n(T+i+h*.5,.2,5,r-12+(7 if h and i not in(7,10) else 0),108)
        for k in c:n(T+i+h*.5+.25,.12,4,k,78);n(T+i+h*.5,.42,6,k,46)
        n(T+i+h*.5,.1,9,36,118);n(T+i+h*.5+.25,.1,9,39,84)
    for z in range(4):n(T+i+z*.25,.1,9,42,54 if z%2 else 38)
for t in(T,T+8):n(t,2,9,49,96)
# 22.5 s: bells, then the music box says goodnight
for k in(48,55,60,64,67,72):n(22.5,3,6,k,66)
for t,k in((22.5,72),(23,67),(23.5,72)):n(t,3,7,k-12,92)
for t,k in((23.75,E_),(24,G),(24.25,C),(24.5,D),(24.75,84)):n(t,2,10,k,88)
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
