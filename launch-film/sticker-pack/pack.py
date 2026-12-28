# python3 pack.py FULLDIR   makes png/ (4K), chat/ (512 px webp) and the poster sheet
import sys,glob,os
import numpy as np
from PIL import Image
from multiprocessing import Pool
A=sys.argv[1];n=lambda f:os.path.basename(f)[:-4]
def small(f):
  im=Image.open(f);im.save(f'png/quicklee-{n(f)}.png',optimize=False,compress_level=9)
  s=im.resize((512,512),Image.LANCZOS)
  for q in(92,85,75,65):
    s.save(f'chat/quicklee-{n(f)}.webp',quality=q,method=6)
    if os.path.getsize(f'chat/quicklee-{n(f)}.webp')<100_000:break
  return n(f),im.size,im.mode,im.getpixel((0,0))[3],os.path.getsize(f'png/quicklee-{n(f)}.png')//1024,os.path.getsize(f'chat/quicklee-{n(f)}.webp')//1024
# name, centre x, y, size, turn
P=[('on-it',560,560,900,0),('approved',1500,640,860,0),('sent',2560,560,1020,0),('private',560,1530,860,0),('hey-lee',1610,1590,1090,0),('message-me',2660,1480,880,0),('paid',620,2480,980,0),('launching',1680,2600,960,0),('lets-meet',2650,2380,900,0),('need-coffee',560,3420,900,0),('fire',1420,3520,820,0),('invoice',2085,3440,900,0),('deadline',2840,3260,820,0),('okay-noted',600,4330,860,0),('one-more-round',1590,4400,860,0),('sign-here',2580,4200,960,0)]
def sheet():
  W,H=3277,4915;y,x=np.mgrid[0:H,0:W].astype(np.float32);p=22;r=np.floor(y/(p/2));u=((x+(r%2)*p/2)%p)-p/2;v=(y%(p/2))-p/4;d=np.clip(2.6-np.hypot(u,v)+.5,0,1)*.13
  b=np.array([238,240,236],np.float32)*(1-d[...,None]);S=Image.fromarray(b.astype(np.uint8)).convert('RGBA')
  for k,cx,cy,z,a in P:
    m=Image.open(f'{A}/{k}.png').resize((z,z),Image.LANCZOS);S.alpha_composite(m,(cx-z//2,cy-z//2))
  S.convert('RGB').save('Quicklee-Sticker-Sheet.png')
if __name__=='__main__':
  for d in('png','chat'):os.makedirs(d,exist_ok=True)
  with Pool(3) as p:
    q=p.apply_async(sheet)
    for r in p.imap_unordered(small,sorted(glob.glob(A+'/*.png'))):print(*r)
    q.get()
