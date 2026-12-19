void glassKey(D w,D opacity){
 auto tx=CGContextGetCTM(c);
 auto ptr=(unsigned char*)CGBitmapContextGetData(c);
 D m=hypot(tx.a,tx.b),half=.381*w,r=.206*half*2;
 if(m<.08)return;
 auto center=CGPointApplyAffineTransform({0,0},tx);
 auto inv=CGAffineTransformInvert(tx);
 D side=m*half*1.45;
 int loX=max(0,int(center.x-side)-2),hiX=min(W,int(center.x+side)+2);
 int loY=max(0,int(center.y-side)-2),hiY=min(H,int(center.y+side)+2);
 if(loX>=hiX||loY>=hiY||opacity<.006)return;
 int stride=hiX-loX;
 vector<unsigned char> snap(stride*(hiY-loY)*4);
 for(int y=loY;y<hiY;y++)memcpy(snap.data()+4*(y-loY)*stride,ptr+4*(y*W+loX),stride*4);
 for(int j=loY;j<hiY;j++){
 for(int i=max(0,int(center.x-side));i<min(W,int(center.x+side));i++){
 auto v=CGPointApplyAffineTransform({D(i),D(j)},inv);
 D u=abs(v.x)-half+r,b=abs(v.y)-half+r;
 D distance=r-hypot(max(0.,u),max(0.,b))-min(0.,max(u,b));
 if(distance<0)continue;
 D factor=.86-.32*pow(1-sat(distance/19),3);
 auto point=CGPointApplyAffineTransform({v.x*factor,v.y*factor},tx);
 auto dst=ptr+4*(i+W*j);
 auto src=snap.data()+4*(clamp(int(point.x),loX,hiX-1)-loX+stride*(clamp(int(point.y),loY,hiY-1)-loY));
 for(int ch=0;ch<3;ch++)dst[ch]=mix(dst[ch],src[ch],.76*opacity);
 }}
 img("voice-cut/block",0,0,w);
}
