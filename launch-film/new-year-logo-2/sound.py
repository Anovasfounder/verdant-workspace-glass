# three ticks, midnight, fireworks: python3 sound.py out.wav
import numpy as np,sys
from scipy.signal import butter,sosfilt
from scipy.io import wavfile
sr=48000;N=6*sr;o=np.zeros((N,2));g=np.random.default_rng(3)
def put(x,at,a,p=0):
  i=int(at*sr);x=x[:N-i];o[i:i+len(x),0]+=x*a*min(1,1-p);o[i:i+len(x),1]+=x*a*min(1,1+p)
T=lambda d:np.arange(int(d*sr))/sr
bp=lambda x,a,b:sosfilt(butter(2,[a,b],'band',fs=sr,output='sos'),x)
sq=lambda f,k:np.sign(np.sin(2*np.pi*f*k))
for t,f in((.5,523),(1,523),(1.5,523)):k=T(.14);put(sq(f,k)*np.exp(-k*22),t,.13)
k=T(1.2);put(sum(sq(f,k)*np.exp(-k*4) for f in(523,659,784,1047)),2,.07)
for i,f in enumerate((523,659,784,1047,1319,1568)):k=T(.5);put(sq(f,k)*np.exp(-k*9),2.3+i*.0625,.05,(-1)**i*.3)
k=T(.6);put(np.sin(2*np.pi*(48*k+2.6*(1-np.exp(-k*30))))*np.exp(-k*6),2,.6)
k=T(.35);put(sq(1568,k)*np.exp(-k*14)+sq(2093,k)*np.exp(-k*12),2.66,.05)
for t,p,a in((2,0,.5),(2.45,-.6,.22),(2.8,.6,.22),(3.3,0,.2),(3.75,-.6,.2),(4.1,.6,.2),(4.5,-.2,.18)):
  k=T(1.1);n=g.standard_normal(len(k));put(bp(n,60,900)*np.exp(-k*9)*1.6,t,a,p);cr=(g.random(len(k))<.0016)*g.uniform(.4,1,len(k));put(bp(np.convolve(cr,np.exp(-T(.004)*1500))[:len(k)],1500,9000)*np.exp(-k*3)*5,t+.12,a,p)
  if t!=2:
    k=T(.6);w=np.sin(2*np.pi*(900*k+700*k*k))*np.sin(np.pi*k/.6)**2;put(w,t-.6,.018,p)
o*=np.interp(np.arange(N)/sr,[0,5.3,6],[1,1,0])[:,None];o*=.7/np.abs(o).max();wavfile.write(sys.argv[1],sr,(o*32767).astype(np.int16))
