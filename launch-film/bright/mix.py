import numpy as np,subprocess
from scipy.signal import butter,sosfilt,fftconvolve
sr=48000;D=35.6;N=int(D*sr);R='/home/user/verdant-workspace-glass/launch-film/'
def ld(p,ex=''):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p]+(['-af',ex] if ex else [])+['-ac','2','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
def fit(x):y=np.zeros((N,2));y[:min(N,len(x))]=x[:N];return y
db=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
v=fit(np.vstack([np.zeros((int(.3*sr),2)),ld(R+'voice/Quicklee-Voice-Ezra.mp3','highpass=f=75,equalizer=f=220:t=q:w=1:g=-1.5,equalizer=f=4200:t=q:w=1.2:g=1.5,acompressor=threshold=-22dB:ratio=2.6:attack=12:release=160')]))
m=fit(ld('score.wav','highpass=f=35,lowpass=f=9000'));m*=10**(-20/20)/np.sqrt((m**2).mean())
act=v[int(.5*sr):int(32.6*sr)];v*=10**(-18/20)/np.sqrt((act[np.abs(act).max(1)>.01]**2).mean())
w=int(.12*sr);env=np.sqrt(np.abs(fftconvolve((v**2).mean(1),np.ones(w)/w,'same')));duck=1-.5*np.clip(env/.06,0,1);k=int(.25*sr);duck=fftconvolve(duck,np.ones(k)/k,'same')
t=np.arange(N)/sr;auto=np.interp(t,[0,3.2,4.2,5,15.0,16.4,17.1,31,32.6,33.4,D],[.75,.75,.25,.75,.6,.5,.36,.36,.42,.8,.8])
m*=(duck*auto)[:,None]
fx=np.zeros((N,2));rng=np.random.default_rng(5)
def put(x,at,g,pan=0):
  i=int(at*sr);x=x[:N-i];fx[i:i+len(x),0]+=x*g*(1-max(0,pan));fx[i:i+len(x),1]+=x*g*(1+min(0,pan))
def bp(x,a,b):return sosfilt(butter(2,[a,b],'band',fs=sr,output='sos'),x)
def key(at,g):
  n=int(.06*sr);k=np.arange(n)/sr;f=rng.uniform(.9,1.12);x=bp(rng.standard_normal(n),1500*f,5200*f)*np.exp(-k*170)+.5*np.sin(2*np.pi*230*f*k)*np.exp(-k*95);put(x,at,g*rng.uniform(.75,1.1),rng.uniform(-.2,.2))
def tap(at,g):
  n=int(.12*sr);k=np.arange(n)/sr;put(bp(rng.standard_normal(n),900,3800)*np.exp(-k*210)+.8*np.sin(2*np.pi*(150*k+1.2*(1-np.exp(-k*60))))*np.exp(-k*42),at,g)
def air(a,b,pk,g):
  n=int((b-a)*sr);k=np.linspace(0,1,n);e=np.where(k<pk,(k/pk)**2,(1-(k-pk)/(1-pk))**2);put(bp(rng.standard_normal(n),180,1100)*e,a,g)
def bell(at,g,f):
  n=int(1.3*sr);k=np.arange(n)/sr;put(sum(a*np.sin(2*np.pi*f*r*k)*np.exp(-k*d) for a,r,d in((1,1,4),(.35,2,6),(.12,3.01,10)))*np.minimum(k*300,1),at,g)
KT=[8.28,8.36,8.44,8.56,8.8,8.92,8.99,9.06,9.13,9.19,9.25,9.31,9.37,9.43,9.49,9.55,9.61,9.67,9.73,9.8,9.9]
for x in KT:key(x,.05)
for i in range(0,21,2):key(10.42+.55*(1-(1-i/21)**1.6),.035)
tap(21.44,.22);air(21.35,22.1,.35,.16);bell(21.98,.05,1174.7);bell(22.08,.05,1760)
air(15.05,16.6,.6,.10);air(17.45,18.6,.5,.06);air(22.65,23.5,.3,.09);air(27.1,27.7,.4,.09);air(5.65,6.4,.3,.05);air(28.35,29.2,.3,.06);air(30.65,31.3,.6,.07)
for x in(24.2,25.22,26.42):air(x-.05,x+.4,.3,.07)
tap(25.98,.12);bell(26.02,.028,1480);tap(26.84,.17);bell(26.92,.04,1174.7);bell(27.02,.04,1480)
o=v+m+fx;f=int(.9*sr);o[-f:]*=np.linspace(1,0,f)[:,None]**1.3
o.astype(np.float32).tofile('mix.raw')
sp=np.abs(v).max(1)>.02;print('voice',round(db(v[sp]),1),'music under voice',round(db(m[sp]),1),'fx peak',round(np.abs(fx).max(),2),'mix peak',round(np.abs(o).max(),2))
print('music per 2s',[round(db(m[int(a*sr):int((a+2)*sr)])) for a in range(0,34,2)])
