void payoff(){
 if(F<705){
 D z=pop(675/24.,.65),p=e(28.79,29.14);
 for(int i=5;i>=0;i--){
 D w=192+700*(1-o(28.125,28.55))+65*(1-z)-77*p+i*57*(1-o(28.125,28.47));
 push(-210*p,0,1,0,i?.13:1);
 img("../icon",0,0,w);end();}
 if(p){push();path(42,0,364*p,160,0);CGContextClip(c);img("../wordmark-dark",42,65*(1-p),338);end();}
 return;}
 if(F<856){
 int a=F<760?705:F<797?760:797,b=a==705?723:a==760?774:813;
 int i=a==705?0:a==760?1:2;
 string verbs[]={"Track","Count","Share"}, nouns[]={"payments","revisions","documents"};
 D k=pop(a/24.,.5),g=pop(b/24.,.51),y=1-e((b-4)/24.,(b+2)/24.);
 D x=i==1?-169:i==0?-196:-216;
 push(0,0,1+.215*(1-k));
 push();path(x-135*g,0,260,118,0);CGContextClip(c);
 txt(verbs[i],x-135*g,90*(1-k),79);end();
 if(y>0){push();path(113,0,450,120,0);CGContextClip(c);txt(nouns[i],113,98*(1-pop((a+2)/24.,.48))-113*(1-y),79);end();}
 end();
 if(F<b)return;
 int j=F-b;
 // keep the verb at the edge of the sample
 push(i==2?269:210,95*(1-g),.8+.2*g,0,sat(g));
 if(i==0&&j<15){
 D s=pop((b+(j<7?0:7))/24.,.42);
 push(0,0,.85+.15*s,-.12*(1-s));
 if(j<7){circle(0,0,103,ink);txt("₹",0,0,138,white);}
 else {box(0,0,399,155,77,mint);tick(-111,0,57,green);txt("Paid",40,0,95,green);}
 end();
 }else {
 string title=i==0?(j<23?"friday/payto":"friday/cash"):i==1?(j<9?"paper/revision":"paper/approved"):(j<10?"friday/files":"paper/docs");
 D w=title=="friday/files"?404:title=="paper/docs"?740:624;
 D h=w*CGImageGetHeight(load("../"+title))/CGImageGetWidth(load("../"+title));
 D r=pop((b+(i==0?(j<23?15:23):i==1?(j<9?0:9):(j<10?0:10)))/24.,.5);
 push(0,32*(1-r),.93+.07*r+.002*j);
 card(w,h,25);path(0,0,w,h,25);CGContextClip(c);img("../"+title,0,0,w);end();}
 end();return;}
 if(F<925){
 if(F<903){box(0,0,1920,1080,0,ink);
 for(int i=0;i<3;i++){
 int a=i==0?856:i==1?867:874;
 if(F<a)continue;
 push((i-1)*640,0);D w=640*o(a/24.,(a+7)/24.);
 path(0,0,w,1080,0);CGContextClip(c);
 movie(i==0?F+244:i==1?F:F+344,1.06,0,0);
 box(0,0,640,1080,0,0,.32);
 txt(i==0?"One":i==1?"client":"portal.",0,60*(1-pop(a/24.,.44)),100,white);end();}
 }else movie(F,1.03);
 treatment();return;}
 box(0,0,1920,1080,0,0x090a09);
 D w=326+260*(1-pop(925/24.,.68)),h=w*1889/2111.,p=e(39.7,40.17);
 push(0,-39*p);
 img("../icon",0,0,w);
 push(0,0,1,0,1-e(39.3,40.18));
 CGContextScaleCTM(c,1,-1);CGContextClipToMask(c,CGRectMake(-w/2,-h/2,w,h),load("../icon"));CGContextScaleCTM(c,1,-1);
 movie(1100+(F-925)%47,1.48,0,-130);
 CGContextSetBlendMode(c,kCGBlendModeScreen);
 box(0,0,900,900,0,F%9<4?0xd55109:0x629519,.86);end();end();
 txt("quicklee.pro",0,210-34*p,55,white,0,1000,p);
}
