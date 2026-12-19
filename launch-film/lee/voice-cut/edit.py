import wave,array,json
from pathlib import Path
def audio(name):
 with wave.open(name+'.wav') as f:return array.array('h',f.readframes(f.getnframes()))
src=audio('Mira-B');extra=audio('takes')
out=array.array('h',[0])*552000
def cut(orig,a,b,dst,gain=1):
 x=orig[round(a*24000):round(b*24000)]
 for i,n in enumerate(x):out[round(dst*24000)+i]=round(n*gain*min(1,i/120,(len(x)-i)/145))
cut(src,.08,1.53,.1)
cut(extra,10,12.27,1.985)
cut(extra,0,.444,4.69,.86)
cut(src,20.99,21.69,5.17)
cut(src,6.8,8.47,6.71)
cut(src,8.98,10.63,9.26)
cut(extra,12.5,14.97,10.94)
cut(extra,15,17.14,13.48)
cut(extra,17.5,19.8,15.86)
cut(src,18.6,20.43,18.57)
cut(src,20.99,22.97,21.01)
with wave.open('Mira-VO.wav','wb') as f:
 f.setparams((1,2,24000,0,'NONE','NONE'));f.writeframes(out.tobytes())
