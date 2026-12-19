import sys,wave
sys.path.insert(0,'/private/tmp/quicklee-narrator/modules')
import numpy as np
R=24000
a=np.zeros(43*R)
starts=[2.08,9.26,12.28,16.51,19.60,22.37,25.66]
lines=open('script.txt').read().splitlines()
def stamp(x):
 m=round(x*1000)
 return '00:%02d:%02d,%03d'%(m//60000,m//1000%60,m%1000)
with open('Quicklee-Shift.srt','w') as f:
 for i,s in enumerate(starts):
  x=np.load(str(i)+'.npy')
  rate=.98
  y=np.interp(np.arange(0,len(x),rate),np.arange(len(x)),x)
  if i in (0,8,16): y*=.89
  assert s+len(y)/R < (starts+[43])[i+1]
  a[round(s*R):round(s*R)+len(y)]+=y
  print(i+1,stamp(s)+' --> '+stamp(s+len(y)/R),lines[i].replace('Five fifty eight.', '5:58 p.m.').replace('twenty four','24').replace('follow up','follow-up').replace('Quickly','Quicklee').replace('U P I','UPI'),'',sep='\n',file=f)
with wave.open('Narrator.wav','w') as f:
 f.setparams((1,2,R,0,'NONE','NONE'));f.writeframes((np.clip(a,-1,1)*32767).astype('<i2').tobytes())
