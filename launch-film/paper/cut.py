import sys,wave
sys.path.insert(0,'/private/tmp/quicklee-narrator/modules')
import numpy as np
R=24000
a=np.zeros(100*R)
starts=[.13,1.81,4,5.34,8.54,9.98,11.97,16.69,18.71,21.32,23.19,28.46,31.23,34.43,38,42.33,45.45,49.56,52.4,57.48,61.63,64.44,67.41,70.88,74.17,77.86,82.1,84.19,85.67,89.74,92.41,94.48,97.04]
lines=open('script.txt').read().splitlines()
def stamp(x):
 m=round(x*1000)
 return '00:%02d:%02d,%03d'%(m//60000,m//1000%60,m%1000)
with open('Quicklee-Paper.srt','w') as f:
 for i,s in enumerate(starts):
  x=np.load(str(i)+'.npy')
  rate=.99 if i in (3,14,6) else .95 if i in (1,7,11,15,16,22,25,29) else .975
  y=np.interp(np.arange(0,len(x),rate),np.arange(len(x)),x)
  if i in (0,2,21,30): y*=.89
  assert s+len(y)/R < (starts+[100])[i+1]
  a[round(s*R):round(s*R)+len(y)]+=y
  print(i+1,stamp(s)+' --> '+stamp(s+len(y)/R),lines[i].replace('Quickly','Quicklee').replace('U P I','UPI'),'',sep='\n',file=f)
rng=np.random.default_rng(7)
for s,d,v in [(3.61,.26,.006),(7.99,.26,.005),(11.62,.25,.006),(22.84,.23,.005),(37.55,.23,.004),(51.86,.34,.005),(61.15,.35,.008),(64.05,.28,.009),(81.56,.29,.006),(91.76,.43,.009)]:
 n=int(d*R);u=np.linspace(0,1,n);freq=np.fft.rfftfreq(n,1/R)
 env=sum(g*np.exp(-((freq-f)/w)**2) for f,w,g in [(590,180,.65),(1250,370,.48),(2550,480,.22),(4700,1200,.08)])
 x=np.fft.irfft(np.fft.rfft(rng.normal(size=n))*env,n)
 a[round(s*R):round(s*R)+n]+=v*x/x.std()*np.sin(np.pi*u**.68)**1.55*(.93+.07*np.sin(20*u))
with wave.open('Mira-Paper.wav','w') as f:
 f.setparams((1,2,R,0,'NONE','NONE'));f.writeframes((np.clip(a,-1,1)*32767).astype('<i2').tobytes())
