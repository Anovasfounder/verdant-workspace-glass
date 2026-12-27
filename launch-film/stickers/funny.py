"""Four funny stickers, on the same grid as make.py: python3 funny.py"""
from make import *
import make
F.update({k:v.split() for k,v in {'M':'10001 11011 10101 10101 10001 10001','L':'1000 1000 1000 1000 1000 1111','V':'10001 10001 10001 01010 01010 00100','F':'1111 1000 1110 1000 1000 1000','Y':'101 101 101 010 010 010','R':'1110 1001 1001 1110 1010 1001','Q':'0110 1001 1001 1001 1011 0111','_':'000 000 000 000 000 111','?':'1110 0001 0001 0110 0000 0110','0':'0110 1001 1001 1001 1001 0110','1':'01 11 01 01 01 01','2':'1110 0001 0001 0110 1000 1111','3':'1110 0001 0110 0001 0001 1110','4':'1001 1001 1001 1111 0001 0001','5':'1111 1000 1110 0001 0001 1110','6':'0110 1000 1110 1001 1001 0110','7':'1111 0001 0010 0010 0100 0100','8':'0110 1001 0110 1001 1001 0110','9':'0110 1001 1001 0111 0001 0110'}.items()})
mid=lambda p,s,y,c,col,wob=None,x=128:p.text(s,x-width(s,c)/2,y,c,col,wob)
def paste(p,q,box,x,y,w,h):
  """Put a stretched or shrunk copy of picture q (box in units) at x,y."""
  a=np.asarray(Image.fromarray(q.a).crop([int(v*2) for v in box]).resize((max(1,int(w*2)),max(1,int(h*2))),Image.NEAREST));X,Y=int(x*2),int(y*2)
  x0,y0,x1,y1=max(0,X),max(0,Y),min(512,X+a.shape[1]),min(512,Y+a.shape[0])
  if x1<=x0 or y1<=y0:return
  a=a[y0-Y:y1-Y,x0-X:x1-X];d=p.a[y0:y1,x0:x1];k=a[...,3]>0;d[k]=a[k]
def eyes(p,x,y,px,py,s=20,q=10):
  for e in(0,50):p.r(x+e,y,s,s,W);p.r(x+e+px,y+py,q,q,(6,20,12))
STONE,STD=(255,79,110),(176,36,72)

def small(t0):
  t=(t0+1.15)%T;p=Pic();hitT=.8;off=2.55
  if t<hitT:sy=1
  elif t<off:sy=.4+.06*math.exp(-(t-hitT)*8)*math.cos((t-hitT)*30)
  else:u=t-off;sy=1+.35*math.exp(-u*9)*math.cos(u*24) if u>.05 else .7
  q=Pic();q.lee(33,5,(10,0),'open' if t<hitT or t>=off else 'none',tail=int(t*5)%2 if sy>.5 else 0)
  if t<hitT:  # looking up, worried
    for e in(53,103):q.r(e,75,20,20,W);q.r(e+(10 if t<.35 else 5),75,10,10,(6,20,12))
    if t>.4:q.r(130,55+s5((t-.4)*40),5,10,(120,200,255))
  H=155*sy;w=190*(1+(1-min(sy,1))*.28);paste(p,q,(33,10,223,170),128-w/2,248-H,w,H)
  if hitT<=t<off:
    bl=1.55<=t<1.65 or 2.05<=t<2.12;X=128-w/2+w*20/190;Y=248-H*.62
    for i in(0,1):
      e=X+i*w*50/190-3
      if bl:p.r(e,Y+10,26,5,(6,20,12))
      else:p.r(e,Y,26,22,W);p.r(e+(13 if int((t-.8)*2)%2 else 3),Y+2,10,10,(6,20,12))
    if t>1.2:  # a tiny white flag
      f=5 if int(t*7)%2 else 0;p.r(236,190,5,54,(120,90,60));p.r(204+f,192,32-f,22,W);p.r(204+f,192,32-f,3,(190,200,195));p.r(204+f,211,32-f,3,(190,200,195));p.r(204+f,192,3,22,(190,200,195))
  if t<.55:by=-185
  elif t<hitT:by=-185+(26+185)*((t-.55)/.25)**2
  elif t<off:by=26+(5 if hitT+.05<t<hitT+.1 else 0)
  else:by=26-240*(C((t-off)/.22))**2
  by=s5(by);p.plate(4,by,248,156,STONE,STD)
  mid(p,'ONE',by+7,4,W);mid(p,'SMALL',by+37,9,W);mid(p,'CHANGE',by+97,4,W);p.word(128-51,by+126,3,(255,215,222))
  u=t-hitT
  if 0<=u<.45:
    for i in range(8):
      s=1 if i%2 else -1;x=128+s*(95+u*70+i*4);p.r(s5(x),s5(236-(i%4)*14-u*30),12-u*18,12-u*18,(214,220,214))
  return p.done()

VS=[(0,'7'),(.45,'8'),(.8,'9'),(1.05,'12'),(1.2,'23'),(1.3,'41'),(1.4,'68'),(1.5,'99')]
def final(t0):
  t=(t0+2.1)%T;p=Pic();v=[n for a,n in VS if t>=a][-1];dead=t>=1.65;j=0 if dead or t<.8 else (5 if int(t*20)%2 else 0)
  f=int(t*FPS+.5);q=Pic();y=8+(s5(22*ease((t-1.65)/.2)) if dead else 0)
  q.lee(33+j,y,(10,0),'closed' if dead else 'open',tail=0 if dead else f%2 if t>.8 else 0)
  if .45<=t<1.65:  # the eyes go
    big=t>=1.05
    for i,e in enumerate((53,103)):
      q.r(e+j,y+70,20,20,W);k=5 if big else 10;q.r(e+j+(10-k/2 if big else 5)+(5 if i and f%2 else 0),y+70+(7 if big else 5),k,k,(6,20,12))
    if t>=1.05:
      for e in(53,103):q.r(e+j,y+85,5,5,(255,120,130));q.r(e+j+15,y+70,5,5,(255,120,130))
  if dead:
    m=q.a[...,3]>0;c=q.a[...,:3].astype(float);g=c.mean(1 if 0 else 2,keepdims=True);q.a[...,:3]=np.where(m[...,None],c*.45+g*.55,0).astype(np.uint8)
  paste(p,q,(0,0,256,256),0,0,256,256)
  if 1.05<=t<1.65:
    for i in range(4):u=((t*2.2+i/4)%1);p.r(60+i*24,s5(34-u*40),8,8,(170,178,174))
  p.plate(5,170,246,80,W,(150,162,155));p.r(5,170+5,10,65,VIO)
  mid(p,'FINAL_V'+v,178,5,INK if t<1.05 else (226,40,80),(lambda i:-3 if (i+f)%3==0 else 0) if 1.05<=t<1.65 else None,x=131)
  p.word(131-51,216,3,(14,140,88))
  if dead:  # up goes the soul, waving
    u=(t-1.65)/1.35;g=Pic();g.lee(33,40,(0,0),'closed',tail=int(t*5)%2);a=g.a;m=a[...,3]>0;lum=a[...,:3].mean(2,keepdims=True)/255
    a[...,:3]=np.where(m[...,None],np.where(lum<.2,(70,90,140),np.array([214,232,255])*(.72+.34*lum)).clip(0,255),0).astype(np.uint8)
    g.r(65,25,50,5,GOLD);g.r(60,30,5,5,GOLD);g.r(115,30,5,5,GOLD);g.r(65,35,50,5,GOLD);g.done()
    hh=.62;paste(p,g,(27,16,229,205),62+s5(8*math.sin(u*9)),s5(56-u*92),190*hh,185*hh)
    wv=5 if int(t*8)%2 else 0
  return p.done()

DAYS=[(0,'1',0),(.5,'9',1),(.95,'47',2),(1.4,'120',3),(1.8,'365',4)]
def waiting(t0):
  t=(t0+2.2)%T;p=Pic();_,n,L=[d for d in DAYS if t>=d[0]][-1];new=min(t-a for a,_,_ in DAYS if t>=a)<.1
  bl=(t*1.6)%1<.1;p.lee(33,0,(5,10),'closed' if bl else 'open',tail=int(t*2)%2 if L<2 else 0,bottom=146)
  g1,g2=(226,232,230),(188,198,195)
  if L>=2:  # heavy eyelids and eyebrows
    for e in(53,103):
      p.r(e,70,20,10,mix((124,245,176),(14,159,110),.42));p.r(e-5,62,30,6,g1)
      if L>=3:p.r(e-8 if e==53 else e+22,66,6,14,g1)
  p.plate(12,142,232,108,(38,46,72),(18,22,40))
  mid(p,'DAY '+n,149-(4 if new else 0),6.5 if len(n)<3 else 6,LIME if L<4 else (255,120,125));mid(p,'NO REPLY',193,3.6,W);p.word(128-51,220,3,(150,170,255))
  if L:  # the beard
    h=(0,12,24,34,45)[L];sw=5 if int(t*2.5)%2 else 0
    for i,(x,k) in enumerate(((55,.55),(65,.8),(75,1),(85,1),(95,.8),(105,.55))):
      hh=s5(h*k);p.r(x+(sw if h>30 else 0)*0,98,10,hh+6,g1 if i%2 else g2)
    p.r(60,98,55,8,g1);p.r(50,94+0,15,8,g1);p.r(110,94,15,8,g1);p.r(83,100,10,8,W);p.r(83,90,10,10,(6,20,12))
  # the phone Lee never puts down
  p.r(26,112,26,42,INK);p.r(29,116,20,30,(120,190,255) if int(t*2)%2 else (90,160,235));p.r(46,126,12,14,(74,205,140))
  return p.done()

def call(t0):
  t=(t0+1.7)%T;p=Pic();f=int(t*FPS+.5);ring=t<.75;j=(3 if f%2 else -3) if ring and (t%.38)<.26 else 0
  duck=0 if t<.95 else 125*ease((t-.95)/.12) if t<2.7 else 125*(1-back((t-2.7)/.25))
  y=s5(6+duck)
  if duck<120:
    p.lee(33,y,(10,0),'open',tail=f//4%2 if t<.6 else 0,bottom=200)
    if .45<=t<1.1:  # the horror
      for e in(53,103):p.r(e-3,y+66,26,26,W);p.r(e+8,y+77,5,5,(6,20,12))
    if duck<60:p.r(38,125,20,15,(74,205,140));p.r(118,125,20,15,(56,190,130))
  s=0 if t<1.15 else back((t-1.15)/.28) if t<2.5 else 1-ease((t-2.5)/.15)
  if s>0:
    Y=s5(132-108*s);X=s5(5*math.sin((t-1.15)*11)) if t>1.45 else 0
    p.r(122+X/2,Y+50,12,90,(150,108,66));p.plate(42+X,Y,172,66,W,(200,60,90));mid(p,'NOPE',Y+9,7.5,(226,40,80),x=128+X)
    p.r(114,122,28,18,(74,205,140))
  p.plate(8+j,132,240,118,(68,120,255),(34,66,180));mid(p,'QUICK',139,6,W,x=128+j);mid(p,'CALL?',180,6,W,x=128+j);p.word(128-51+j,221,3,(205,222,255))
  if ring and (t%.38)<.26:
    for a,b in((236,112),(244,100),(226,104),(14,112),(6,100),(24,104)):p.r(a,b,6,6,PINK)
  return p.done()

S={'one-small-change':small,'final-v99':final,'no-reply-day-365':waiting,'quick-call-nope':call}
make.S.update(S);make.BEST.update({'one-small-change':.4,'final-v99':.5,'no-reply-day-365':0,'quick-call-nope':0})
if __name__=='__main__':
  from multiprocessing import Pool
  with Pool(4) as q:q.map(make.make,S)
