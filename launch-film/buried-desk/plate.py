import cv2,numpy as np
a=cv2.imread('before.jpg').astype(float);b=cv2.imread('after.jpg').astype(float);H,W=a.shape[:2]
def M(p,f=1.2,g=0):
    m=np.zeros((H,W),np.float32);cv2.fillPoly(m,[np.array(p,np.int32)],1.)
    if g:m=cv2.dilate(m,np.ones((g,g)))
    return cv2.GaussianBlur(m,(0,0),f)[...,None]
rng=np.random.default_rng(1)
# 1. take the smiling person and the mug off the clean set
wall=b.copy();x0,x1=700,1290
sm=cv2.GaussianBlur(b,(0,0),7)
t=np.linspace(0,1,x1-x0)[None,:,None];fill=sm[:,x0-8:x0-7]*(1-t)+sm[:,x1+8:x1+9]*t
grain=(b-sm)[:, 70:70+(x1-x0)];wall[:,x0:x1]=fill+grain
body=M([(706,420),(1284,420),(1284,719),(706,719)],2);p=b*(1-body)+wall*body
desk=M([(655,722),(1366,722),(1372,770),(650,770)],.8)
p=p*(1-desk)+b*desk
# desk's back edge: keep the photo's own edge wherever nobody stands
# desk surface under the old arms and laptop: borrow bare wood from the right
hole=M([(712,719),(1284,719),(1284,757),(712,757)],1.5);src=np.zeros_like(b)
lo=cv2.GaussianBlur(b,(0,0),sigmaX=9,sigmaY=.6);t2=np.linspace(0,1,1290-706)[None,:,None]
src[:,706:1290]=lo[:,690:691]*(1-t2)+lo[:,1300:1301]*t2+rng.normal(0,1.6,(H,584,1))+cv2.GaussianBlur(rng.normal(0,14,(H,584)),(0,0),sigmaX=26,sigmaY=.7)[...,None]*[.6,.8,1]
p=p*(1-hole)+src*hole
# 2. chair, then the tired person and laptop from the first photo
ch=M([(1096,629),(1124,629),(1134,633),(1141,642),(1145,665),(1147,690),(1147,719),(1070,719)],1.6);p=p*(1-ch)+np.array([22,21,22.])*ch
P=[(740,608),(866,614),(880,655),(895,632),(918,598),(940,585),(957,579),(950,566),(944,554),(934,543),(927,532),(922,524),(927,512),(927,498),(934,484),(946,474),(960,467),(972,465),(986,471),(998,475),(1010,484),(1018,495),(1026,508),(1030,522),(1030,543),(1031,551),(1028,561),(1061,567),(1083,578),(1096,592),(1104,615),(1110,650),(1111,680),(1108,695),(1099,706),(1080,707),(1062,708),(1046,717),(986,721),(985,728),(935,736),(900,739),(889,738),(768,724)]
sh=M([(760,722),(990,722),(1000,742),(890,750),(765,735)],5)*.45;p*=1-sh*.6
sh2=M([(980,716),(1100,716),(1100,728),(985,730)],3)*.4;p*=1-sh2
m=M(P,.9);p=p*(1-m)+a*m
cv2.imwrite('plate.png',np.clip(p,0,255).astype(np.uint8));cv2.imwrite('person.png',(m*255).astype(np.uint8))
cv2.imwrite('v.png',np.vstack([cv2.resize(np.clip(p,0,255).astype(np.uint8),(1280,720)),cv2.resize(np.clip(p,0,255).astype(np.uint8)[440:800,640:1280],(1280,720),interpolation=3)]))
