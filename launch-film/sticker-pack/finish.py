# python3 finish.py ARTDIR OUTDIR   adds print dots, the white die-cut edge and a thin shadow
import sys,glob,os
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt,binary_fill_holes,gaussian_filter
from multiprocessing import Pool
A,O=sys.argv[1:3]
def one(f):
  a=np.asarray(Image.open(f).convert('RGBA'),np.float32)/255;n=a.shape[0];k=n/4096;al=a[...,3];rgb=a[...,:3].copy()
  y,x=np.mgrid[0:n,0:n].astype(np.float32);p=34*k                     # dot spacing
  def dots(ox,oy,r):
    row=np.floor((y+oy)/(p/2));u=((x+ox+(row%2)*p/2)%p)-p/2;v=((y+oy)%(p/2))-p/4;return np.clip((r-np.hypot(u,v))/max(1,1.5*k)+.5,0,1)
  s=(x*.3+y)/(1.3*n);dk=dots(0,0,p*(.09+.12*s))*.2;lt=dots(p/2,0,p*(.21-.12*s))*.2
  rgb*=(1-dk[...,None]);rgb+=(1-rgb)*lt[...,None]
  R,E=138*k,110*k;q=int(E+8*k);d=edt(np.pad(al,q)<.5);o=binary_fill_holes(d<R+E);m=np.clip(edt(o)[q:-q,q:-q]-E+.5,0,1).astype(np.float32)   # grow, close gaps, shrink back
  sh=lambda dx,dy:np.pad(m,((dy,0),(dx,0)))[:n,:n]
  s1=sh(0,int(16*k));s2=gaussian_filter(sh(int(4*k),int(22*k)),9*k);S=np.maximum(s1*.34,s2*.26)
  oa=m+S*(1-m);c=np.ones((n,n,3),np.float32)*.995;c=rgb*al[...,None]+c*(1-al[...,None]);sc=np.array([.13,.17,.15],np.float32)
  out=(c*m[...,None]+sc*(S*(1-m))[...,None])/np.maximum(oa,1e-4)[...,None]
  im=Image.fromarray((np.dstack([out,oa])*255+.5).clip(0,255).astype(np.uint8),'RGBA');im.save(f'{O}/{os.path.basename(f)}',compress_level=6)
  e=max(oa[0].max(),oa[-1].max(),oa[:,0].max(),oa[:,-1].max());return os.path.basename(f),n,'edge',round(float(e),3)
if __name__=='__main__':
  os.makedirs(O,exist_ok=True)
  with Pool(3) as p:
    for r in p.imap_unordered(one,sorted(glob.glob(A+'/*.png'))):print(*r)
