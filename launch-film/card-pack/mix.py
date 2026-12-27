# python3 mix.py out.wav   reads the keyframes from film.js, so every sound lands on its move
import numpy as np,sys,subprocess,os,re
from scipy.signal import butter,sosfilt,resample
from scipy.io import wavfile
P=os.path.dirname(os.path.abspath(__file__));K={a:float(b) for a,b in re.findall(r'(\w+):([\d.]+)',re.search(r'const K=\{(.*?)\}',open(P+'/film.js').read())[1])}
sr=48000;N=12*sr;o=np.zeros((N,2));h=lambda i:K['HERO']+i*K['STEP']
def load(f,a,b,fade=.03):
  x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32)[int(a*sr):int(b*sr)].astype(float)
  k=120;x[:k]*=np.linspace(0,1,k);n=int(fade*sr);x[-n:]*=np.linspace(1,0,n);return x/np.abs(x).max()
s=lambda n,a,b,fade=.03:load(f'{P}/sound/{n}.mp3',a,b,fade);z=lambda n,a,b:load(f'{P}/../zip-loop/sound/{n}.mp3',a,b)
sp=lambda x,k:resample(x,int(len(x)/k));fit=lambda x,d:sp(x,len(x)/sr/d)
hp=lambda x,f:sosfilt(butter(2,f,'high',fs=sr,output='sos'),x);lp=lambda x,f:sosfilt(butter(2,f,'low',fs=sr,output='sos'),x)
def put(x,t,a,p=0):
  i=int(t*sr);n=min(len(x),N-i);o[i:i+n,0]+=x[:n]*a*np.sqrt(1-p);o[i:i+n,1]+=x[:n]*a*np.sqrt(1+p)
sq=lambda x,k=3:np.tanh(x*k)/np.tanh(k)                       # evens out a crackly recording
rip,crk,pop=s('rip',2.12,2.76),s('rip',1.5,2.0),s('pop',0,2.6,.8)
snap=s('card',.13,.42);note=s('note',0,1.9,.3);air,thud=z('air',.3,.8),z('thud',.24,.46)
fA,fB,fIn=s('wrap',2.5,3.1),s('wrap',3.1,3.7),s('wrap',1.35,1.95);press,clunk=s('seal',2.75,3.15),s('seal',3.28,3.62)
semi=lambda n:2**(n/12);SCALE=[-9,-7,-5,-2,0,3]              # C D E G A C: one step up for every card
# the pack: a pinch, the tear, the burst
put(sq(crk),K['TEAR']-.26,.07);put(sq(fit(rip,K['TEARD']+.06),2.5),K['TEAR'],.52,-.15)
put(pop,K['BURST'],.5);put(lp(thud,900),K['BURST'],.55);put(sp(air,.9),K['BURST']+.02,.32)
for i in range(6):put(hp(sp(snap,1.25+.05*i),700),K['BURST']+.16+i*.045,.13,(i-2.5)*.22)
for i in range(6):put(hp(sp(air,1.7),500),K['BURST']+.42+i*.02,.045,-.5 if i%2==0 else .5)
# six cards: a swish from its side, the snap as it lands face up, one note higher each time
for i in range(6):
  d=-.55 if i%2==0 else .55;put(hp(sp(air,1.35),350),h(i)-.02,.2,d);put(snap,h(i)+.21,.42,d*.2);put(sp(note,semi(SCALE[i])),h(i)+.25,.2);put(lp(sp(thud,1.5),1200),h(i)+.27,.16)
# lining up, and the shine that runs across
for i in range(6):put(hp(sp(snap,1.15),500),K['GRID']+i*K['GSTEP']+.26,.17,(i%3-1)*.5);put(sp(note,semi(SCALE[i]+12)),K['GRID']+.74+i*.045,.05,(i%3-1)*.4)
for n in(-9,-5,-2):put(sp(note,semi(n)),K['GRID']+.6,.1)
# stacking, wrapping, pressing shut
for i in range(6):put(sp(snap,1+.05*i),K['STACK']+i*K['SSTEP']+.2,.17)
put(lp(sp(thud,1.3),1500),K['STACK']+.56,.24);put(hp(sp(air,.85),250),K['FOIL'],.24);put(sq(fIn),K['FOIL']+.05,.09)
put(sq(fit(fA,.5),2),K['FL'],.3,-.45);put(sq(fit(fB,.5),2),K['FR'],.32,.45);put(lp(sp(thud,1.6),1500),K['FL']+.34,.17,-.3);put(lp(sp(thud,1.5),1500),K['FR']+.34,.2,.3)
put(sq(fit(press,.34),2.5),K['CRIMP'],.17);put(clunk,K['DONE']-.1,.5);put(lp(thud,1000),K['DONE']-.01,.6)
for j,n in enumerate((-9,-5,-2,3)):put(sp(note,semi(n)),K['DONE']+.03+j*.012,.15,(j-1.5)*.2)
put(hp(pop,900),K['DONE'],.07)
# a gentle look-ahead limiter: holds the peaks down without crushing the quiet parts
from scipy.ndimage import minimum_filter1d,uniform_filter1d
o*=3.4/np.abs(o).max();env=np.minimum(1,1/np.maximum(np.abs(o).max(1),1e-6));w=int(.006*sr)
o*=uniform_filter1d(minimum_filter1d(env,2*w),w)[:,None];o*=.68/np.abs(o).max()
o[-4800:]*=np.linspace(1,0,4800)[:,None];wavfile.write(sys.argv[1],sr,(o*32767).astype(np.int16))
