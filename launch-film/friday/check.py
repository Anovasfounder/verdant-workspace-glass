import sys,subprocess as sp
sys.path.insert(0,'/private/tmp/quicklee-narrator/modules')
import numpy as np
v=sp.Popen(['/private/tmp/friday','384','0','3120','2'],stdout=sp.PIPE)
a=[]
for i in range(1560):
 data=v.stdout.read(384*216*4);im=np.frombuffer(data,'u1').reshape(216,384,4)
 mask=im[:,:,1]<200
 margin=mask[:6].sum()+mask[-6:].sum()+mask[:,:9].sum()+mask[:,-9:].sum()
 a.append([i/30,mask.sum(),margin,0 if not i else abs(im[:,:,1].astype(float)-last).mean()])
 last=im[:,:,1]
np.savetxt('motion.csv',a,fmt='%.3f',delimiter=',',header='seconds,ink,edges,change')
for label,b in [('edge',np.array(a)[:,2]>24),('white',np.array(a)[:,1]<15)]:
 start=None
 for i,on in enumerate(b):
  if on and start==None:start=i
  if not on and start!=None:
   if i-start>=2: print(label,round(start/30,2),round(i/30,2))
   start=None
print('strongest deltas',sorted(a,key=lambda r:-r[3])[:5])
