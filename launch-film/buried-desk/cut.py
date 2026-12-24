import cv2,numpy as np,json,os;os.makedirs('pc',exist_ok=True)
a=cv2.imread('before.jpg');p=cv2.imread('plate.png');H,W=a.shape[:2];per=cv2.imread('person.png',0)
d=cv2.GaussianBlur(np.abs(a.astype(float)-p).max(2),(0,0),1.2)
# back to front: name, landing order, polygon
Z=[('envTop',22,[(1560,150),(1640,35),(1808,98),(1708,282),(1630,275),(1610,130)]),('envPale',19,[(1325,240),(1352,132),(1475,155),(1460,290),(1410,285)]),('bindTop',21,[(1785,160),(1912,230),(1885,365),(1705,280)]),
('bindRight',16,[(1605,345),(1690,330),(1920,375),(1920,480),(1815,475)]),('stackTop',20,[(1170,330),(1212,248),(1400,230),(1412,285),(1230,350)]),('bindMid',14,[(1095,450),(1265,300),(1440,278),(1365,365),(1270,405),(1130,470)]),
('stackR',13,[(1585,480),(1820,448),(1855,565),(1590,560)]),('stackClock',18,[(1355,375),(1388,312),(1625,325),(1640,400),(1480,436)]),('bindDark',10,[(1610,650),(1640,610),(1790,590),(1920,560),(1920,720),(1620,700)]),
('stackLow',8,[(1490,700),(1690,690),(1660,800),(1520,800)]),('creamHead',12,[(980,490),(1050,428),(1147,485),(1040,565)]),('envMid',11,[(1100,562),(1190,428),(1265,445),(1182,602)]),('calc',17,[(1236,472),(1365,354),(1508,490),(1385,585)]),
('fan',9,[(1145,662),(1305,505),(1415,580),(1402,628),(1250,650)]),('envFront',15,[(1405,668),(1525,518),(1700,560),(1580,695),(1480,700)]),('brown',7,[(1598,775),(1780,668),(1920,825),(1845,902),(1650,855)]),
('fgPapers',5,[(1465,905),(1520,798),(1708,860),(1560,962)]),('fgEnv',4,[(1235,952),(1320,828),(1503,853),(1428,995)]),('binder',3,[(1545,945),(1600,876),(1893,915),(1885,985),(1780,1035),(1555,1000)]),
('floorR',2,[(1110,1003),(1230,960),(1420,985),(1680,1010),(1590,1045),(1320,1048)]),('ruler',1.5,[(825,990),(860,930),(1050,920),(1220,950),(1100,1010),(960,1025)]),('leftBack',9.5,[(815,600),(815,450),(925,450),(930,560),(885,642)]),
('envLeft',6.5,[(635,632),(692,556),(810,585),(755,700)]),('stackL1',5.5,[(555,765),(585,658),(765,660),(845,735),(700,792)]),('stackL2',3.5,[(525,812),(600,782),(700,782),(702,930),(525,900)]),('plugL',2.5,[(445,832),(445,755),(520,722),(585,745),(515,835)]),
('stamp',16.5,[(1350,718),(1420,668),(1470,690),(1500,645),(1510,602),(1565,600),(1592,640),(1582,682),(1520,705),(1502,722),(1520,772),(1455,838),(1360,750)]),
('cables',10.5,[(1030,750),(1080,700),(1130,672),(1180,640),(1250,622),(1400,690),(1345,745),(1360,840),(1300,770),(1130,790),(1100,910),(1070,900),(1090,770)]),
('plugs',6,[(1020,930),(1100,880),(1170,850),(1250,930),(1230,965),(1080,975)]),
('clock',25,[(1448,240),(1474,180),(1474,125),(1512,112),(1540,96),(1592,98),(1618,138),(1642,143),(1645,195),(1630,208),(1632,275),(1600,312),(1565,338),(1545,332),(1500,305),(1450,322)])]
n=len(Z);lab=np.zeros((H,W),np.int32)
for i,(_,_,q) in enumerate(Z): cv2.fillPoly(lab,[np.array(q,np.int32)],i+1)
# everything else goes with its nearest piece
_,ix=cv2.distanceTransformWithLabels((lab==0).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
near=np.zeros(ix.max()+1,np.int32);near[ix[lab>0]]=lab[lab>0];full=near[ix]
noc=np.where(lab==n,0,lab);_,ix=cv2.distanceTransformWithLabels((noc==0).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
near=np.zeros(ix.max()+1,np.int32);near[ix[noc>0]]=noc[noc>0];under=near[ix];full=np.where(lab==n,n,under)   # only the clock itself is the clock
clk=cv2.dilate((lab==n).astype(np.uint8),np.ones((5,5)));behind=cv2.inpaint(a,clk,7,cv2.INPAINT_TELEA)
hsv=cv2.cvtColor(a,cv2.COLOR_BGR2HSV);green=(hsv[...,0]>42)&(hsv[...,0]<62)&(hsv[...,1]>105)&(hsv[...,2]>55)     # the set itself, lit or in shade
wood=np.zeros((H,W),np.uint8);cv2.fillPoly(wood,[np.array([(652,755),(1366,755),(1330,945),(695,945)],np.int32)],1)
solid=((d>16)&~green&(per<100)).astype(np.uint8)
solid[(wood>0)&(d<40)]=0
top=np.zeros_like(solid);top[716:760,640:1372]=1;solid[(top>0)&(hsv[...,0]<24)&(hsv[...,1]>75)&(hsv[...,2]<175)]=0
solid=cv2.morphologyEx(cv2.morphologyEx(solid,cv2.MORPH_CLOSE,np.ones((5,5))),cv2.MORPH_OPEN,np.ones((3,3)))
out=[]
lid=np.zeros((H,W),np.uint8);cv2.fillPoly(lid,[np.array([(740,608),(866,614),(898,739),(768,724)],np.int32)],255);cv2.imwrite('lid.png',np.dstack([a,cv2.GaussianBlur(lid,(0,0),.8)])[600:745,730:910])
near_pile=cv2.GaussianBlur(np.clip(1-cv2.distanceTransform(1-solid,cv2.DIST_L2,5)/70,0,1),(0,0),8)   # shadows stay close to the things that cast them
keep=cv2.GaussianBlur((per>100).astype(np.float32),(0,0),1)
for i,(name,o,q) in enumerate(Z):
    m=((full==i+1)&(solid>0)).astype(np.uint8);k,l,s,_=cv2.connectedComponentsWithStats(m)
    for j in range(1,k):
        if s[j,4]<140:m[l==j]=0
    ys,xs=np.where(m);x0,x1,y0,y1=max(0,xs.min()-3),min(W,xs.max()+4),max(0,ys.min()-3),min(H,ys.max()+4)
    al=cv2.GaussianBlur(cv2.erode(m,np.ones((2,2))).astype(np.float32),(0,0),.8)
    cv2.imwrite(f'pc/{name}.png',np.dstack([a,al*255]).astype(np.uint8)[y0:y1,x0:x1])
    R=cv2.GaussianBlur(cv2.dilate((full==i+1).astype(np.uint8),np.ones((9,9))).astype(np.float32),(0,0),5);R=np.clip(R*1.6,0,1)*(1-keep)*np.clip(near_pile*1.5,0,1)
    src=a
    if name!='clock':
        R=np.maximum(R,cv2.GaussianBlur(((under==i+1)&(clk>0)).astype(np.float32),(0,0),2)*(clk>0));src=behind
    ys,xs=np.where(R>.01);X0,X1,Y0,Y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    cv2.imwrite(f'pc/{name}_land.png',np.dstack([src,R*255]).astype(np.uint8)[Y0:Y1,X0:X1])
    out.append(dict(n=name,o=o,x=int(x0),y=int(y0),w=int(x1-x0),h=int(y1-y0),X=int(X0),Y=int(Y0)))
open('pieces.js','w').write('const PIECES='+json.dumps(out))
col=np.random.default_rng(3).integers(60,255,(n+1,3));vis=(col[full]*(solid[...,None]>0)).astype(np.uint8)
cv2.imwrite('v.png',cv2.resize(np.vstack([cv2.addWeighted(vis,.55,a,.45,0)[:, 280:],(a*(solid[...,None]>0)+np.array([200,0,200])*(solid[...,None]==0)).astype(np.uint8)[:,280:]]),None,fx=.8,fy=.8))
