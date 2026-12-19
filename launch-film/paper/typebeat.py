import sys,subprocess as sp
sys.path.insert(0,'/private/tmp/quicklee-narrator/modules')
import numpy as np
x=sp.check_output(['ffmpeg','-v','error','-framerate','24','-start_number','672','-i','/private/tmp/whopframes/%04d.jpg','-frames:v','189','-f','rawvideo','-pix_fmt','rgb24','-'])
a=np.frombuffer(x,np.uint8).reshape(-1,288,512,3)
for i,f in enumerate(a):
 m=f.min(2)<200;y,z=np.where(m)
 if i%3==0 and len(y):
  v=np.where(m.sum(0)>1)[0];pieces=np.split(v,np.where(np.diff(v)>7)[0]+1)
  print(i+672,' '.join(str(int(p[0]))+'-'+str(int(p[-1])) for p in pieces if len(p)>1)[:58],int(y.min()),int(y.max()),((f[:,:,0].astype(int)-f[:,:,2])>65).sum())
