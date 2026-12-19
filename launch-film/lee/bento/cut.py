import sys,wave
sys.path.insert(0,'/private/tmp/quicklee-narrator/modules')
import numpy as np
R=24000
a=np.zeros(26*R)
starts=[.13,1.59,4,5.62,7.02,9.32,12.18,13.44,16.48,17.67,20.12,21.87,24.13]
lines=open('script.txt').read().splitlines()
def stamp(x):
 m=round(x*1000)
 return '00:00:%02d,%03d'%(m//1000,m%1000)
with open('Lee-Bento.srt','w') as f:
 for i,s in enumerate(starts):
  x=np.load(str(i)+'.npy')
  rate=[.97,.994,.986,.93,1.015,.98,1,.991,1.024,.956,.91,.975,.95][i]
  u=np.linspace(0,1,len(x))
  warp=np.cumsum(rate+(.035 if i in [0,1,3,8,10] else .016)*np.sin(2*np.pi*u))
  y=np.interp(np.arange(len(x)),warp,x,right=0) if rate>=1 else np.interp(np.arange(0,len(x),rate),np.arange(len(x)),x)
  y*=([.86,1,.96,.76,1,1,1,.99,.96,.97,.78,1,1][i])
  a[round(s*R):round(s*R)+len(y)]+=y
  print(i+1,stamp(s)+' --> '+stamp(s+len(y)/R),lines[i].replace('Quickly','Quicklee'),'',sep='\n',file=f)
rng=np.random.default_rng(7)
for s,d,v in [(1.31,.19,.006),(3.68,.28,.006),(6.39,.48,.009),(16.19,.19,.007),(20.14,.62,.021),(21.55,.19,.009)]:
 n=int(d*R);u=np.linspace(0,1,n);freq=np.fft.rfftfreq(n,1/R)
 env=sum(g*np.exp(-((freq-f)/w)**2) for f,w,g in [(590,180,.65),(1250,370,.48),(2550,480,.22),(4700,1200,.08)])
 x=np.fft.irfft(np.fft.rfft(rng.normal(size=n))*env,n)
 a[round(s*R):round(s*R)+n]+=v*x/x.std()*np.sin(np.pi*u**.68)**1.55*(.93+.07*np.sin(20*u))
with wave.open('Mira-Bento.wav','w') as f:
 f.setparams((1,2,R,0,'NONE','NONE'));f.writeframes((np.clip(a,-1,1)*32767).astype('<i2').tobytes())
