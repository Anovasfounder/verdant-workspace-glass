import numpy as np,glob,os
from PIL import Image
from multiprocessing import Pool
def j(f):
  P=sorted(glob.glob(f'f/{f:04d}_*.jpg'))
  if not P:return f
  if len(P)==1:
    os.link(P[0],f'o/{f:04d}.jpg');return
  a=sum(np.asarray(Image.open(p).convert('RGB'),np.float32)for p in P)/len(P);Image.fromarray((a+.5).astype(np.uint8)).save(f'o/{f:04d}.jpg',quality=97)
if __name__=='__main__':
  with Pool(4) as p:print('missing',[x for x in p.map(j,range(1770)) if x is not None])
