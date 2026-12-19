import sys,wave
sys.path.insert(0,'/private/tmp/quicklee-narrator/modules')
import numpy as np
R=24000
a=np.zeros(40*R)
starts=[.15,1.66,4.53,6.06,7.93,11.42,14.55,18.16,21.52,25.43,29.45,31.55,35.69,37.85]
lines=open('script.txt').read().splitlines()
def stamp(x):
 m=round(x*1000)
 return '00:00:%02d,%03d'%(m//1000,m%1000)
with open('Quicklee-Hero.srt','w') as f:
 for i,s in enumerate(starts):
  x=np.load(str(i)+'.npy')
  rate=[.95,.96,.94,.95,.98,.96,.955,.935,.985,.98,.965,.986,.944,.96][i]
  y=np.interp(np.arange(0,len(x),rate),np.arange(len(x)),x)
  y*=[.94,.95,.82,1,1,1,1,.98,1,1,.95,1,.84,1][i]
  a[round(s*R):round(s*R)+len(y)]+=y
  print(i+1,stamp(s)+' --> '+stamp(s+len(y)/R),lines[i].replace('Quickly','Quicklee').replace('G S T','GST'),'',sep='\n',file=f)
rng=np.random.default_rng(7)
for s,d,v in [(1.29,.28,.008),(3.98,.44,.011),(5.43,.42,.004),(11,.21,.003),(17.6,.26,.003),(24.92,.23,.003),(31.07,.28,.004),(35.7,.53,.016)]:
 n=int(d*R);u=np.linspace(0,1,n);freq=np.fft.rfftfreq(n,1/R)
 env=sum(g*np.exp(-((freq-f)/w)**2) for f,w,g in [(590,180,.65),(1250,370,.48),(2550,480,.22),(4700,1200,.08)])
 x=np.fft.irfft(np.fft.rfft(rng.normal(size=n))*env,n)
 a[round(s*R):round(s*R)+n]+=v*x/x.std()*np.sin(np.pi*u**.68)**1.55*(.93+.07*np.sin(20*u))
with wave.open('Mira-Hero.wav','w') as f:
 f.setparams((1,2,R,0,'NONE','NONE'));f.writeframes((np.clip(a,-1,1)*32767).astype('<i2').tobytes())
