import sys
sys.path.insert(0,'/private/tmp/quicklee-narrator/modules')
import numpy as np
for i,fps in enumerate([60,30,30,30,29.97,30,60,30,30,30,30,30]):
 a=np.fromfile(f'/private/tmp/qMotion{i}.gray','u1').reshape(-1,144,240)
 rows=[]
 for start in range(0,len(a),75):
  x=a[start:start+75,43:101,26:214].astype('f')
  wt=np.abs(np.diff(x,axis=2))+np.abs(np.diff(x,axis=1,append=x[:,-1:,:]))[:,:,:-1];wt=np.maximum(0,wt-14)
  den=wt.sum((1,2))+.01
  Y,X=np.mgrid[0:58,0:187]
  def M(g):return (wt*g).sum((1,2))/den
  mx,my=M(X),M(Y);w=np.sqrt(np.maximum(0,M(X**2)-mx**2))
  rows.extend(zip(mx,my,w,den))
 v=np.array(rows);np.savetxt(f'/private/tmp/qlm{i}.csv',v,fmt='%.2f',delimiter=',')
 act=np.abs(np.diff(a[:,::3,::3].astype('f'),axis=0)).mean((1,2))
 print(i,len(a),'quiet%',round(100*(act<1.25).mean()),'width',*[round(j) for j in v[int(fps*[6.1,1,13,.9,7,2,2,4.67,.53,8.4,16,5][i]):][:12,2]])
