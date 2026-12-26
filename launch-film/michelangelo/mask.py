import cv2,numpy as np,sys
def gc(src,scale,fgf,bgf,rect,out,refine=5,extra=None):
  im=cv2.imread(src);h,w=im.shape[:2];s=scale/max(h,w);sm=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA);H,W=sm.shape[:2]
  m=np.full((H,W),cv2.GC_PR_BGD,np.uint8);x0,y0,x1,y1=[int(v) for v in(rect[0]*W,rect[1]*H,rect[2]*W,rect[3]*H)];m[y0:y1,x0:x1]=cv2.GC_PR_FGD
  for p in fgf:cv2.fillPoly(m,[np.array([[int(a*W),int(b*H)] for a,b in p])],cv2.GC_FGD)
  for p in bgf:cv2.fillPoly(m,[np.array([[int(a*W),int(b*H)] for a,b in p])],cv2.GC_BGD)
  cv2.grabCut(sm,m,None,np.zeros((1,65)),np.zeros((1,65)),8,cv2.GC_INIT_WITH_MASK)
  a=((m==1)|(m==3)).astype(np.uint8)*255
  a=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((5,5)));a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((9,9)))
  n,l,st,_=cv2.connectedComponentsWithStats(a);a=np.where(l==1+np.argmax(st[1:,4]),255,0).astype(np.uint8)
  inv=255-a;n,l,st,_=cv2.connectedComponentsWithStats(inv)
  for i in range(1,n):
    if st[i,4]<H*W*.01:a[l==i]=255
  a=cv2.erode(a,np.ones((3,3)));a=cv2.resize(a,(w,h),interpolation=cv2.INTER_CUBIC);a=cv2.GaussianBlur(a,(0,0),refine);a=np.clip((a.astype(float)-60)*255/150,0,255).astype(np.uint8)
  cv2.imwrite(out,np.dstack([im,a]));print(out,(a>128).mean())
if __name__=='__main__':
  k=sys.argv[1]
  if k=='m':gc('src/mich2.jpg',900,[[(.3,.2),(.6,.16),(.72,.4),(.72,.75),(.6,.88),(.35,.6),(.22,.4)],[(.05,1),(.2,.75),(.35,.65),(.6,.95),(.7,1)]],[[(0,0),(1,0),(1,.04),(0,.04)],[(0,0),(.12,0),(.12,.45),(0,.55)],[(.88,0),(1,0),(1,1),(.88,1)]],(.12,.05,.88,1),'a/mich.png')
  else:gc('src/julius.jpg',900,[[(.4,.18),(.58,.18),(.6,.42),(.8,.62),(.95,.75),(.85,1),(.2,1),(.1,.7),(.3,.4)]],[[(0,0),(1,0),(1,.13),(0,.13)],[(.8,.1),(1,.1),(1,.55),(.8,.55)],[(.2,.13),(.33,.13),(.33,.3),(.2,.3)]],(.03,.14,1,1),'a/julius.png',3)
