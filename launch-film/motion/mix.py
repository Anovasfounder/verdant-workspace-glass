import numpy as np,subprocess
from scipy.signal import butter,sosfilt,fftconvolve
sr=48000;D=29.0;N=int(D*sr);R='/home/user/verdant-workspace-glass/launch-film/'
def ld(p,*pre):return np.frombuffer(subprocess.run(['ffmpeg','-v','error',*pre,'-i',p]+['-ac','2','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
def fit(x):y=np.zeros((N,2));y[:min(N,len(x))]=x[:N];return y
db=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9);rms=lambda x:np.sqrt((x**2).mean())
raw=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar','48000','-ac','1','-i','voice.raw','-af','highpass=f=80,equalizer=f=230:t=q:w=1:g=-2,equalizer=f=3800:t=q:w=1.1:g=3,acompressor=threshold=-26dB:ratio=3.5:attack=6:release=120','-f','f32le','-'],capture_output=True).stdout
v=np.repeat(np.frombuffer(raw,np.float32).astype(float)[:,None],2,1);v=fit(v);sp=np.abs(v).max(1)>.012;v*=10**(-15/20)/rms(v[sp])
m=fit(ld(R+'launch-bw/music.mp3')).astype(float);m*=10**(-15/20)/rms(m[:26*sr])
w=int(.1*sr);env=np.sqrt(np.abs(fftconvolve((v**2).mean(1),np.ones(w)/w,'same')));k=int(.14*sr)
duck=10**(-(12*np.clip(env/.06,0,1))/20);duck=fftconvolve(duck,np.ones(k)/k,'same')
# leave room for the voice's own range as well
mid=sosfilt(butter(2,[700,4000],'band',fs=sr,output='sos'),m,axis=0);t=np.arange(N)/sr
m=m-mid*(.45*np.clip(env/.06,0,1))[:,None]
dip=np.interp(t,[0,3.4,3.5,4.0,4.2,15.6,15.9,16,30],[.85,.85,.3,.3,.8,.85,.35,1.1,1.1]);m*=(duck*dip)[:,None]
fx=np.zeros((N,2));g=np.random.default_rng(8)
def put(x,at,a,pan=0):
  i=int(at*sr);x=x[:N-i];fx[i:i+len(x),0]+=x*a*(1-max(0,pan));fx[i:i+len(x),1]+=x*a*(1+min(0,pan))
bp=lambda x,a,b:sosfilt(butter(2,[a,b],'band',fs=sr,output='sos'),x)
def whoosh(at,d=.45,a=.16,lo=250,hi=2600,p0=-.6,p1=.6):
  n=int(d*sr);k=np.linspace(0,1,n);e=np.where(k<.55,(k/.55)**2.2,((1-k)/.45)**1.6);x=bp(g.standard_normal(n),lo,hi)*e*a;i=int((at-d*.55)*sr);i=max(i,0);x=x[:N-i];p=np.linspace(p0,p1,len(x));fx[i:i+len(x),0]+=x*np.sqrt((1-p)/2)*1.4;fx[i:i+len(x),1]+=x*np.sqrt((1+p)/2)*1.4
def thud(at,a=.4,f=52):
  n=int(.45*sr);k=np.arange(n)/sr;put(np.sin(2*np.pi*(f*k+2.2*(1-np.exp(-k*38))))*np.exp(-k*9)*np.minimum(k*900,1),at,a)
def click(at,a=.07,f=1):
  n=int(.05*sr);k=np.arange(n)/sr;put(bp(g.standard_normal(n),1500*f,5500*f)*np.exp(-k*190)+.5*np.sin(2*np.pi*240*f*k)*np.exp(-k*100),at,a*g.uniform(.75,1.1),g.uniform(-.25,.25))
def pop(at,a=.1,f=520):
  n=int(.12*sr);k=np.arange(n)/sr;put(np.sin(2*np.pi*(f*k+f*.9*k*k*4))*np.exp(-k*34)*np.minimum(k*900,1),at,a)
def bell(at,a,f):
  n=int(1.1*sr);k=np.arange(n)/sr;put(sum(q*np.sin(2*np.pi*f*r*k)*np.exp(-k*d) for q,r,d in((1,1,5),(.3,2,8),(.1,3.01,12)))*np.minimum(k*400,1),at,a)
for i,a in enumerate((.5,1,1.5)):whoosh(a,.34,.2,p0=-.7+.4*i,p1=.5);thud(a,.26,50+8*i);pop(a+.03,.08,380+110*i)
whoosh(2.05,.4,.14);whoosh(2.85,.35,.16,200,1500,0,0)
for i in range(3):pop(2.98+i*.06,.08,430+60*i)
thud(3.5,.45,42);whoosh(4.12,.4,.16,300,3000,.3,-.3);whoosh(4.45,.4,.1)
for i in range(12):click(4.4+i*.115,.022,1.3)
KT=[5.9,5.97,6.05,6.14,6.38,6.46,6.52,6.58,6.64,6.7,6.75,6.8,6.85,6.9,6.95,7.0,7.05,7.09,7.13,7.18,7.24]
for x in KT:click(x,.085)
for i in range(0,21,2):click(7.52+.46*(1-(1-i/21)**1.5),.06,.8)
whoosh(8.15,.45,.2,p0=.8,p1=-.8);whoosh(9.4,.42,.2,p0=.8,p1=-.8)
for i in range(14):
  n=int(.09*sr);k=np.arange(n)/sr;put(bp(g.standard_normal(n),220,1500)*np.exp(-k*60),9.62+i*.115,.17,g.uniform(-.4,.4))
whoosh(11.32,.6,.2,200,3500,0,0)
for i in range(22):click(11.55+i*.02,.035,1.5)
thud(12.0,.5,46);bell(12.0,.05,880);whoosh(12.75,.5,.15)
for i in range(13):pop(12.78+i*.035,.035,500+i*45)
whoosh(14.15,.55,.15);pop(14.55,.08,420);whoosh(15.3,.3,.09,900,5000);whoosh(15.8,.35,.14,300,2500,0,0)
click(15.99,.3,.7);thud(16.0,.65,44);whoosh(16.12,.5,.24,200,3500,0,0);bell(16.38,.07,1174.7);bell(16.46,.07,1760);whoosh(17.4,.4,.17,p0=-.5,p1=0)
for i,a in enumerate((18.9,19.9,20.8)):whoosh(a,.5,.2,p0=.7,p1=-.7);thud(a+.02,.22,54)
whoosh(20.32,.3,.08,900,4000);bell(20.52,.05,1318.5);click(21.02,.2,.8);bell(21.14,.07,1174.7);bell(21.22,.07,1760);pop(21.12,.1,520)
whoosh(21.68,.35,.18,250,2000,0,0);whoosh(22.45,.6,.28,200,4000,0,0);whoosh(24.65,.6,.2,200,3500,0,0)
for i in range(20):click(24.9+i*.02,.035,1.5)
thud(26.0,.5,42);bell(26.02,.05,880);bell(27.5,.03,1318.5)
tail=np.ones(N);f=int(.7*sr);tail[-f:]=np.linspace(1,0,f)
o=(v*1.0+m+fx*.8)*tail[:,None];o.astype(np.float32).tofile('mix.raw')
print('voice',round(db(v[sp]),1),'music under it',round(db(m[sp]),1),'music alone',round(db(m[:26*sr][~sp[:26*sr]]),1),'fx',round(db(fx[sp]),1),'peak',round(np.abs(o).max(),2))
