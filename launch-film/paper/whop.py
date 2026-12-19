from pathlib import Path
import sys,subprocess as sp
sys.path.insert(0,'/private/tmp/quicklee-narrator/modules')
import numpy as np
p=Path('/private/tmp/whopframes')
ids=sorted(int(x.stem) for x in p.glob('*.jpg'))
print('frames',len(ids),min(ids),max(ids),'missing',sorted(set(range(max(ids)+1))-set(ids))[:35])
v=sp.check_output(['ffmpeg','-v','error','-pattern_type','glob','-framerate','24','-i',str(p/'*.jpg'),'-vf','scale=192:108','-pix_fmt','gray','-f','rawvideo','-'])
x=np.frombuffer(v,np.uint8).reshape(-1,108,192).astype('f')
delta=abs(np.diff(x,axis=0,prepend=x[:1]))
d=delta.mean((1,2));y,xpos=np.mgrid[0:108,0:192]
edges=np.maximum(0,abs(np.diff(x,axis=2,prepend=x[:,:,:1]))+abs(np.diff(x,axis=1,prepend=x[:,:1,:]))-22)
def cen(g):return (edges*g).sum((1,2))/(edges.sum((1,2))+.01)
cx=cen(xpos);cy=cen(y);sx=np.sqrt(np.maximum(0,cen(xpos**2)-cx**2));sy=np.sqrt(np.maximum(0,cen(y**2)-cy**2))
np.savetxt("Whop-motion.csv",np.c_[ids,np.array(ids)/24,d,x.mean((1,2)),cx,cy,sx,sy],fmt=['%d']+['%.3f']*7,delimiter=',',header='frame,time_seconds,change,brightness,edge_x,edge_y,horizontal_spread,vertical_spread',comments='')
peaks=[]
for i in np.argsort(-d):
 if all(abs(i-j)>8 for j in peaks):peaks.append(i)
 if len(peaks)==26:break
print('movement peaks',[(int(i),round(i/24,2)) for i in sorted(peaks)])
print('zero deltas',sum(d==0))
