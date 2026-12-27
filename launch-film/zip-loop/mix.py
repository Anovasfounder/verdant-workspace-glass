# python3 mix.py out.wav   every sound sits on the moment it happens in film.js
import numpy as np,sys,subprocess,os
from scipy.signal import butter,sosfilt,resample
from scipy.io import wavfile
sr=48000;N=6*sr;o=np.zeros((N,2));P=os.path.dirname(os.path.abspath(__file__))
def load(f,a,b):
  x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{P}/sound/{f}.mp3','-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32)[int(a*sr):int(b*sr)].astype(float)
  k=240;x[:k]*=np.linspace(0,1,k);x[-960:]*=np.linspace(1,0,960);return x/np.abs(x).max()
sp=lambda x,k:resample(x,int(len(x)/k))
hp=lambda x,f:sosfilt(butter(2,f,'high',fs=sr,output='sos'),x);lp=lambda x,f:sosfilt(butter(2,f,'low',fs=sr,output='sos'),x)
def put(x,t,a,p=0):
  i=int(t*sr);n=min(len(x),N-i);o[i:i+n,0]+=x[:n]*a*np.sqrt((1-p)/2)*1.414;o[i:i+n,1]+=x[:n]*a*np.sqrt((1+p)/2)*1.414
zipa=load('zip',.2,.82);zipb=load('zip',.3,.75);air=load('air',.3,.8);thud=load('thud',.24,.46)
side=[.5,-.2,.2,.7,.6,.7,-.6,-.7,-.7,.6,-.6,-.1] # where each app starts, in the order they leave
for n in range(12):
  t0=1.35+n*.085;put(hp(sp(air,1.5+.05*(n%4)),500),t0+.26,.13+.006*n,side[n])      # flies past
  put(lp(sp(thud,1.75+.035*n),2600),t0+.63,.3+.012*n,side[n]*.2)                      # drops in, a little higher each time
z=sp(zipa,len(zipa)/sr/.52);z*=np.linspace(.55,1,len(z));put(z,2.72,.85)               # zip shuts, 2.72 to 3.22
put(sp(thud,1.05),3.21,.75);put(hp(sp(thud,2.6),1500),3.215,.4)                        # click and thump
z=sp(zipb,len(zipb)/sr/.3)[::-1].copy();put(z,4.95,.7)                                 # rips open
put(sp(air,.95),5.0,.55);put(hp(sp(air,1.3),700),5.04,.25,-.5);put(hp(sp(air,1.2),700),5.08,.25,.5)
for n in range(12):put(lp(sp(thud,2.1+.05*n),3000),5.12+n*.03,.1,side[11-n])
o=np.tanh(o*1.5);o*=.74/np.abs(o).max();o[-960:]*=np.linspace(1,0,960)[:,None];wavfile.write(sys.argv[1],sr,(o*32767).astype(np.int16))
