import sys,wave
sys.path.insert(0,'/private/tmp/quicklee-narrator/modules')
import numpy as np
R=24000
a=np.zeros(52*R)
starts=[.08,2.18,4.97,6.64,10.03,14.25,16.61,18.5,22.47,24.33,25.61,29.26,32.39,35.65,39.09,42.78,46.44,49.36]
lines=open('script.txt').read().splitlines()
def stamp(x):
 m=round(x*1000)
 return '00:%02d:%02d,%03d'%(m//60000,m//1000%60,m%1000)
with open('Quicklee-Friday.srt','w') as f:
 for i,s in enumerate(starts):
  x=np.load(str(i)+'.npy')
  rate=.987 if i<6 else .96 if i in (6,7,11,13,16,17) else .975
  y=np.interp(np.arange(0,len(x),rate),np.arange(len(x)),x)
  if i in (0,8,16): y*=.89
  assert s+len(y)/R < (starts+[52])[i+1]
  a[round(s*R):round(s*R)+len(y)]+=y
  print(i+1,stamp(s)+' --> '+stamp(s+len(y)/R),lines[i].replace('Five fifty eight.', '5:58 p.m.').replace('twenty four','24').replace('follow up','follow-up').replace('Quickly','Quicklee').replace('U P I','UPI'),'',sep='\n',file=f)
rng=np.random.default_rng(7)
for s,d,v in [(4.65,.23,.005),(9.69,.22,.006),(13.87,.29,.008),(18.15,.25,.006),(21.81,.55,.014),(38.68,.28,.005),(45.79,.44,.012)]:
 n=int(d*R);u=np.linspace(0,1,n);freq=np.fft.rfftfreq(n,1/R)
 env=sum(g*np.exp(-((freq-f)/w)**2) for f,w,g in [(590,180,.65),(1250,370,.48),(2550,480,.22),(4700,1200,.08)])
 x=np.fft.irfft(np.fft.rfft(rng.normal(size=n))*env,n)
 a[round(s*R):round(s*R)+n]+=v*x/x.std()*np.sin(np.pi*u**.68)**1.55*(.93+.07*np.sin(20*u))
with wave.open('Mira-Friday.wav','w') as f:
 f.setparams((1,2,R,0,'NONE','NONE'));f.writeframes((np.clip(a,-1,1)*32767).astype('<i2').tobytes())
