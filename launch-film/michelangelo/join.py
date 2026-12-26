import numpy as np,glob,os
from PIL import Image
from multiprocessing import Pool
def j(f):
  P=sorted(glob.glob(f'f/{f:04d}_*.jpg'));q=f'o/{f:04d}.jpg'
  if not P:return f
  if os.path.exists(q):os.remove(q)
  if len(P)==1:os.link(P[0],q);return
  a=sum(np.asarray(Image.open(p).convert('RGB'),np.float32)for p in P)/len(P);Image.fromarray((a+.5).astype(np.uint8)).save(q,quality=95)
if __name__=='__main__':
  with Pool(4) as p:print('missing',[x for x in p.map(j,range(3300)) if x is not None])
