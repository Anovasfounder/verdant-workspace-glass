D spring(D,D);
// Focus a source rectangle without redrawing any of its content.
void lift(string src,D fx,D fy,D scale,D x,D y,D w,D h,D r,D amount,D zoom,D dx=0,D dy=0){
 if(amount<=.001)return;
 D X=(x-fx)*scale,Y=(y-fy)*scale;
 push(X+dx*amount,Y+dy*amount,scale*(1+zoom*amount));
 for(int i=10;i>0;i--){
 D spread=.15*i*i*amount;
 box(0,6*amount,w+spread*2,h+spread*2,r+spread,0x142861,.026*amount);}
 push();path(0,0,w,h,r);CGContextClip(c);ui(src,x,y,1);end();
 edge(0,0,w,h,r,white,amount*.85,1.35);
 end();
}
