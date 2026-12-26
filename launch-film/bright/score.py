# Original piano and strings piece, timed to the voice. Played with FluidR3 instrument samples.
import mido,subprocess
R=16.46;B=(31.1-R)/7;ev=[];q=B/4
def n(ch,t,d,p,v):ev.append((max(0,t),'note_on',ch,p,v));ev.append((max(0,t)+d,'note_off',ch,p,0))
def cc(ch,t,c,v):ev.append((max(0,t),'cc',ch,c,v))
N={'D':2,'E':4,'F#':6,'G':7,'A':9,'B':11,'C#':1}
# quiet part: few notes, lots of air
for t,ps in [(0.0,(35,54,57)),(R-7*B,(62,)),(R-6*B+.05,()),(5.0,(31,55,59)),(5.0+2*q,(62,)),(5.0+3*q,(66,)),(R-4*B,(38,57,62)),(R-4*B+2*q,(66,)),(R-3*B,(37,57,61)),(R-3*B+2*q,(64,)),(R-3*B+3*q,(69,)),(R-2*B,(35,54,62)),(R-2*B+2*q,(66,)),(R-B,(33,57,64)),(R-B+2*q,(61,)),(R-B+3*q,(64,))]:
  for i,p in enumerate(ps):n(0,t+i*.012,3.6,p,44 if p>50 else 50)
# strings breathe in before the reveal
for p in(45,52,57,61):n(1,R-2*B,2*B+.1,p,46)
for k in range(24):cc(1,R-2*B+k*2*B/24,11,20+k*4)
ch=[((38,45),(62,66,69,74),(50,57,62,66)),((37,45),(61,64,69,73),(49,57,61,64)),((35,42),(59,62,66,74),(47,54,59,62)),((31,43),(59,62,67,69),(43,50,59,62)),((38,45),(62,66,69,74),(50,57,62,66)),((33,45),(61,64,69,76),(45,57,61,64)),((31,43),(62,67,71,74),(43,55,59,62))]
pat=[0,2,1,3,2,1,3,2]
for b,(lo,arp,pad) in enumerate(ch):
  t=R+b*B
  for p in lo:n(0,t,B*.98,p,58)
  for k in range(8):
    if b==5 and k>4:pass
    n(0,t+k*q/2+.004*(k%3),q*1.1,arp[pat[k]]+(12 if b>=4 and k%4==0 else 0),(60 if k%4==0 else 44)+min(b,4)*2)
  for p in pad:n(1,t-.05,B+.25,p,52+b*2)
  n(2,t,B*.5,lo[0],62);n(2,t+2.5*q,q*1.2,lo[0],52)
cc(1,R,11,92)
E=R+7*B
for i,p in enumerate((38,45,54,62,66,69,74)):n(0,E+i*.02,5,p,62-i*2)
for p in(50,57,62,66,69):n(1,E-.05,3.0,p,54)
n(2,E,2.6,38,58)
for k in range(20):cc(1,E+1+k*.12,11,92-k*4)
mid=mido.MidiFile(ticks_per_beat=1000);tr=mido.MidiTrack();mid.tracks.append(tr);tr.append(mido.MetaMessage('set_tempo',tempo=1000000))
for c,p in((0,0),(1,48),(2,32)):tr.append(mido.Message('program_change',channel=c,program=p))
for c,v,rv in((0,96,58),(1,70,80),(2,78,10)):
  tr.append(mido.Message('control_change',channel=c,control=7,value=v));tr.append(mido.Message('control_change',channel=c,control=91,value=rv))
last=0
for t,k,c,a,b in sorted(ev,key=lambda e:(e[0],e[1]!='note_off')):
  T=round(t*1000);d=T-last;last=T
  tr.append(mido.Message('control_change',channel=c,control=a,value=int(b),time=d) if k=='cc' else mido.Message(k,channel=c,note=a,velocity=int(b),time=d))
mid.save('score.mid')
subprocess.run(['fluidsynth','-ni','-q','-r','48000','-g','0.7','-F','score.wav','/usr/share/sounds/sf2/FluidR3_GM.sf2','score.mid'],check=True)
