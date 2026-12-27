"""Quicklee chat stickers: python3 make.py -> transparent GIF, WebP (WhatsApp size) and WebM (Telegram size) for each.
Everything is squares on Lee's own grid: 256 units = 512 px, Lee's pixel = 10 units. Loops are 3 s."""
import re,math,subprocess,sys,io
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation
P=Path(__file__).parent;FPS=20;N=60;T=3.0
svg=(P/'../motion/a/logo.svg').read_text();paths=re.findall(r'<path d="([^"]+)" fill="([^"]+)"',svg)
def cells(d):return [(x+a,y+b) for x,y,w,h in (map(int,m) for m in re.findall(r'M(\d+) (\d+)h(\d+)v(\d+)',d)) for a in range(0,w,10) for b in range(0,h,10)]
TAIL=cells(next(d for d,f in paths if 'it' in f));BODY=cells(next(d for d,f in paths if 'ib' in f));WORD=cells(paths[-1][0])
INK,W,LIME,GOLD,AMB,PINK,VIO,GRN,DK=(12,18,15),(255,255,255),(226,255,122),(255,200,61),(232,150,12),(255,79,139),(122,92,255),(18,150,92),(9,96,60)
mix=lambda a,b,k:tuple(int(round(p+(q-p)*k)) for p,q in zip(a,b));C=lambda x,a=0,b=1:min(b,max(a,x));s5=lambda v:round(v/5)*5
F={'A':'0110 1001 1001 1111 1001 1001','C':'0111 1000 1000 1000 1000 0111','D':'1110 1001 1001 1001 1001 1110','E':'1111 1000 1110 1000 1000 1111','G':'0111 1000 1011 1001 1001 0111','H':'1001 1001 1111 1001 1001 1001','I':'1 1 1 1 1 1','J':'0011 0001 0001 0001 1001 0110','K':'1001 1010 1100 1100 1010 1001','N':'1001 1101 1101 1011 1011 1001','O':'0110 1001 1001 1001 1001 0110','P':'1110 1001 1001 1110 1000 1000','S':'0111 1000 0110 0001 0001 1110','T':'111 010 010 010 010 010','U':'1001 1001 1001 1001 1001 0110','!':'1 1 1 1 0 1',' ':'00 00 00 00 00 00'}
F={k:v.split() for k,v in F.items()}
def width(s,c):return sum(len(F[q][0])+1 for q in s)*c-c
class Pic:
  def __init__(s):s.a=np.zeros((512,512,4),np.uint8)
  def r(s,x,y,w,h,c,bottom=256):
    x0,y0,x1,y1=[int(round(v*2)) for v in (x,y,x+w,min(y+h,bottom))]
    x0,y0=max(0,x0),max(0,y0)
    if x1>x0 and y1>y0:s.a[y0:y1,x0:x1]=(*c,255)
  def text(s,t,x,y,c,col,wob=None):
    for i,q in enumerate(t):
      dy=wob(i) if wob else 0
      for j,row in enumerate(F[q]):
        for k,b in enumerate(row):
          if b=='1':s.r(x+k*c-c*.2,y+j*c+dy,c*1.4,c,col(j) if callable(col) else col)  # wider strokes read better small
      x+=(len(F[q][0])+1)*c
  def word(s,x,y,c,col):  # the real wordmark
    for a,b in WORD:s.r(x+(a/10-1)*c,y+(b/10-1)*c,c,c,col)
  def plate(s,x,y,w,h,c,edge):
    s.r(x+5,y,w-10,h,edge);s.r(x,y+5,w,h-10,edge);s.r(x+5,y,w-10,h-5,c);s.r(x,y+5,w,h-15,c)
  def lee(s,x,y,look=(10,0),eyes='open',tail=0,shades=None,bottom=256,party=0,ear=0):
    R=lambda a,b,w,h,c:s.r(x+a,y+b,w,h,c,bottom)
    for a,b in TAIL:
      dx=tail*(5 if b<60 else 0)
      c=mix((226,255,122),(127,214,92),C(((a-10)*170+(b-10)*150)/51400))
      R(a+dx,b,10,10,c)
    for a,b in BODY:
      up=-5*ear if (a,b) in((20,30),(70,30)) else 0
      R(a,b+up,10,10-up,mix((124,245,176),(14,159,110),C(((a-10)*170+(b-10)*150)/51400)))
    R(40,120,40,30,(230,255,199));R(50,90,10,10,(6,20,12));R(50,100,10,10,W)
    skin=mix((124,245,176),(14,159,110),.4)
    for e in(20,70):
      R(e,70,20,20,W if eyes in('open','focus') else skin)
      if eyes=='open':R(e+look[0],70+look[1],10,10,(6,20,12))
      if eyes=='focus':R(e,70,20,5,skin);R(e+look[0],75,10,10,(6,20,12))
      if eyes=='closed':R(e,80,20,5,(6,20,12))
      if eyes=='sad':R(e,75,20,15,W);R(e+5,80,10,10,(6,20,12))
    if shades is not None:
      q=shades
      for a,b,w in((0,70,100),(10,80,40),(60,80,40),(20,90,20),(70,90,20)):R(a,b+q,w,10,INK)
      for a in(20,70):R(a,75+q,5,5,GOLD);R(a+5,80+q,5,5,GOLD);R(a+10,75+q,5,5,W)
  def done(s):  # white sticker edge, so it reads on light and dark chats
    m=s.a[...,3]>0;yy,xx=np.mgrid[-8:9,-8:9];e=binary_dilation(m,xx**2+yy**2<=70)&~m;s.a[e]=(255,255,255,255);return s.a
def ease(k):k=C(k);return 1-(1-k)**3
def back(k):k=C(k);return 1+2.7*(k-1)**3+1.7*(k-1)**2

def checking(t):
  """Lee looks over the card, knocks twice, hides, pops back."""
  p=Pic();duck=0
  if t>2.2:duck=115*(ease((t-2.2)/.2) if t<2.55 else 1-back((t-2.55)/.4))
  y=s5(8+duck);look=(10,0) if t<.35 else (0,0) if t<.75 else (10,0) if t<1.15 else (5,5)
  eyes='closed' if .33<=t<.43 or 1.1<=t<1.2 else 'open'
  p.lee(33,y+10,look,eyes,tail=int(t*4)%2,bottom=200,ear=1 if 1.2<t<1.9 else 0)
  kn=[1.3,1.6];hit=any(0<=t-k<.1 for k in kn);j=3 if hit else 0
  p.plate(5,122+j,246,124,LIME,(158,190,60))
  if duck<60:  # paws on the edge; the left one knocks
    up=any(-.12<=t-k<0 for k in kn)
    p.r(38,(102 if up else 117)+j,20,15,(74,205,140));p.r(118,117+j,20,15,(56,190,130))
  if hit or any(.1<=t-k<.2 for k in kn):
    for a,b in((20,112),(10,100),(28,98)):p.r(a,b-(0 if hit else 5),5,5,PINK)
  p.text('JUST',128-width('JUST',5)/2,132+j,5,INK);p.text('CHECKING IN',128-width('CHECKING IN',5)/2,170+j,5,INK)
  p.word(128-51,210+j,3,(14,120,78));return p.done()

def onit(t):
  """Typing at full speed; keys fly off the laptop."""
  p=Pic();f=int(t*FPS+.5);b=(f//2)%2*5
  R=lambda i:(math.sin(i*127.1+11.7)*43758.5453)%1
  for i in range(12):  # keys jump out from behind the lid and fall back
    u=(t+R(i+40))%1;side=-1 if i%2 else 1;x=88+side*(38+(22+R(i)*50)*u);yy=118-(330+R(i+3)*110)*u*(1-u)-(20 if u>.8 else 0)*0
    k=10 if i%3 else 12;p.r(s5(x),s5(yy),k,k,[GOLD,PINK,VIO,GRN][i%4])
  p.lee(33,5+b,(0 if (f//5)%2 else 10,0),'focus',tail=(f//3)%2,ear=(f//4)%2)
  # laptop, with the name on its lid
  p.r(28,114,125,54,INK);p.r(33,109,115,5,INK);p.r(23,168,135,8,(70,82,76));p.r(23,168,135,3,(150,165,157))
  p.word(39,126,3,LIME)
  for a,q in((38,f%2),(123,1-f%2)):p.r(a,100+q*5,20,14,(74,205,140))
  wob=lambda i:-5 if int(t*8)%8==i else 0
  p.text('ON IT!',128-width('ON IT!',10)/2,186,10,lambda j:INK,wob);return p.done()

def paid(t0):
  """UNPAID loses its UN: the glasses drop, coins rain."""
  t=(t0+.65)%T;p=Pic();on=t<2.25;R=lambda i:(math.sin(i*91.7+3.1)*43758.5453)%1
  def coin(i):
    st=R(i)*.9;u=t-st
    if not on and u>0:u=t-st
    if u<0 or t>2.25:return
    y=-20+u*(150+R(i+20)*70);x=6+(i*37%225)
    if y>165:return
    w=(15,10,5,10)[int(u*10+i)%4];x=s5(x)+(15-w)/2;y=s5(y);p.r(x,y,w,15,GOLD)
    if w>5:p.r(x+w-5,y,5,15,AMB);p.r(x,y,w,3,(255,236,160))
  for i in range(0,12):coin(i)
  hop=max(0,math.sin((t%.5)/.5*math.pi))*10 if .4<t<2.2 else 0;sh=None
  if t<.5:sh=-s5(110*(1-C((t-.1)/.35)**2))
  elif on:sh=0
  if t<.06:sh=None
  if 2.25<=t<2.4:sh=-s5(130*(t-2.25)/.15)
  p.lee(33,s5(2-hop),(10,0),'open' if on else 'sad',tail=int(t*4)%2 if on else 0,shades=sh,ear=0)
  for i in range(12,17):coin(i)
  j=5 if t<.1 else 0
  if on:
    p.plate(18,162+j,220,88,GRN if t>.08 else W,DK)
    p.text('PAID!',128-width('PAID!',8)/2,169+j,8,lambda q:[(255,247,200),(255,236,150),(255,220,100),GOLD,GOLD,(255,184,50)][q],lambda i:-4 if .4<t and int(t*8)%9==i else 0)
    p.word(128-51,221+j,3,LIME)
    if t<.35:  # the U and N are knocked off
      for q,x,v in(('U',20,-260),('N',60,-330)):
        x+=v*t;y=169-420*t+500*t*t;p.text(q,s5(x),s5(y),8,(220,70,80))
  else:
    if t<2.9:  # one tear
      p.r(58,82+s5((t-2.3)*60),5,10,(120,200,255))
    p.plate(18,162,220,88,(44,50,47),(20,24,22));p.text('UNPAID',128-width('UNPAID',8)/2,169,8,(255,120,125));p.word(128-51,221,3,(150,160,154))
  return p.done()

S={'just-checking-in':checking,'on-it':onit,'paid':paid}
BEST={'just-checking-in':.5,'on-it':1.3,'paid':0}  # the moment used for the still
def run(*a,inp=None):subprocess.run(a,input=inp,check=True)
def make(n):
    fn=S[n]
    fr=[fn(i/FPS) for i in range(N)];im=[Image.fromarray(f) for f in fr];o=str(P/f'quicklee-{n}')
    Image.fromarray(fn(BEST[n])).resize((1024,1024),Image.NEAREST).save(o+'.png',optimize=True)  # best pose, no background
    im[0].save(o+'.webp',save_all=True,append_images=im[1:],duration=1000//FPS,loop=0,lossless=True,method=4)
    raw=b''.join(f.tobytes() for f in fr);src=('ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','512x512','-r',str(FPS),'-i','-')
    run(*src,'-vf','split[a][b];[a]palettegen=max_colors=128:reserve_transparent=1:stats_mode=full[p];[b][p]paletteuse=dither=none:alpha_threshold=128',o+'.gif',inp=raw)
    run(*src,'-c:v','libvpx-vp9','-pix_fmt','yuva420p','-b:v','0','-crf','24','-an','-t','3',o+'.webm',inp=raw)
    print(n,{e:round((P/f'quicklee-{n}.{e}').stat().st_size/1024) for e in('gif','webp','webm')})
if __name__=='__main__':
  from multiprocessing import Pool
  with Pool(3) as q:q.map(make,S)
  Image.fromarray(checking(0)).resize((96,96),Image.LANCZOS).save(P/'tray-icon.png')  # WhatsApp packs ask for one
