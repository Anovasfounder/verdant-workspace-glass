#include <CoreGraphics/CoreGraphics.h>
#include <CoreText/CoreText.h>
#include <cmath>
#include <map>
#include <string>
#include <vector>
#include <algorithm>
using namespace std;
using D=double;
CGContextRef c; CGColorSpaceRef cs; int W,H;
D t,pi=M_PI;
int ink=0x151918,green=0x087559,mint=0xbff5d9,grey=0x69706e,white=0xffffff;
D sat(D a){return clamp(a,0.,1.);}
D q(D a,D b){return sat((t-a)/(b-a));}
D e(D a,D b){D u=q(a,b);return u*u*u*(10+u*(-15+6*u));}
D o(D a,D b){return 1-pow(1-q(a,b),4);}
D pop(D a,D d=.6){D u=sat((t-a)/d);return 1-pow(1-u,4)*cos(9*u);}
void push(D x=0,D y=0,D s=1,D r=0,D a=1){CGContextSaveGState(c);CGContextTranslateCTM(c,x,y);CGContextRotateCTM(c,r);CGContextScaleCTM(c,max(.0001,s),max(.0001,s));if(a<1)CGContextSetAlpha(c,sat(a));}
void end(){CGContextRestoreGState(c);}
void col(int k,D a=1){D r=(k>>16)/255.,g=(k>>8&255)/255.,b=(k&255)/255.;CGContextSetRGBFillColor(c,r,g,b,a);CGContextSetRGBStrokeColor(c,r,g,b,a);}
void path(D x,D y,D w,D h,D r){auto p=CGPathCreateWithRoundedRect(CGRectMake(x-w/2,y-h/2,w,h),r,r,0);CGContextAddPath(c,p);CGPathRelease(p);}
void box(D x,D y,D w,D h,D r,int k,D a=1){col(k,a);path(x,y,w,h,r);CGContextFillPath(c);}
void edge(D x,D y,D w,D h,D r,int k,D a=1,D l=1){col(k,a);path(x,y,w,h,r);CGContextSetLineWidth(c,l);CGContextStrokePath(c);}
void card(D w,D h,D r,int k=0xffffff,D shadow=1){for(int i=8;i>0;i--){D d=i*i*.66*shadow;box(0,shadow*(5+i*2),w+d*2,h+d*2,r+d,0x183431,.007+.008*(9-i)/8);}box(0,0,w,h,r,k);edge(0,0,w,h,r,0x132b23,.09);}
void line(D x,D y,D X,D Y,D w,int k,D a=1){col(k,a);CGContextSetLineWidth(c,w);CGContextMoveToPoint(c,x,y);CGContextAddLineToPoint(c,X,Y);CGContextStrokePath(c);}
void circle(D x,D y,D r,int k,D a=1){col(k,a);CGContextFillEllipseInRect(c,CGRectMake(x-r,y-r,2*r,2*r));}
void tick(D x,D y,D s,int k){line(x-s*.48,y,x-s*.11,y+.34*s,.12*s,k);line(x-s*.11,y+.34*s,x+.53*s,y-.38*s,.12*s,k);}
map<string,CGImageRef> pics;
CGImageRef load(string n){
auto &im=pics[n];if(!im){
string path=n+".png";
auto p=CGDataProviderCreateWithFilename(path.c_str());if(!p)abort();
auto src=CGImageCreateWithPNGDataProvider(p,0,false,kCGRenderingIntentDefault);CGDataProviderRelease(p);
int w=CGImageGetWidth(src),h=CGImageGetHeight(src);
auto a=CGImageGetAlphaInfo(src);
bool solid=a==kCGImageAlphaNone||a==kCGImageAlphaNoneSkipFirst||a==kCGImageAlphaNoneSkipLast;
auto ctx=CGBitmapContextCreate(0,w,h,8,w*4,cs,(solid?kCGImageAlphaNoneSkipFirst:kCGImageAlphaPremultipliedFirst)|kCGBitmapByteOrder32Little);
CGContextDrawImage(ctx,CGRectMake(0,0,w,h),src);im=CGBitmapContextCreateImage(ctx);CGContextRelease(ctx);CGImageRelease(src);}
return im;}
void img(string n,D x,D y,D w,D h=0){auto im=load(n);if(!h)h=w*CGImageGetHeight(im)/CGImageGetWidth(im);CGContextSaveGState(c);CGContextTranslateCTM(c,x,y);CGContextScaleCTM(c,1,-1);CGContextDrawImage(c,CGRectMake(-w/2,-h/2,w,h),im);CGContextRestoreGState(c);}
void shine(D w,D h,D r,D pos){
if(pos<=0||pos>=1)return;
push();path(0,0,w,h,r);CGContextClip(c);
D x=(pos-.5)*(w+240);push(x,0,1,.42);
CGFloat vals[]={1,1,1,0,1,1,1,.45,1,1,1,0};auto g=CGGradientCreateWithColorComponents(cs,vals,0,3);
CGContextDrawLinearGradient(c,g,CGPointMake(-96,0),CGPointMake(96,0),0);CGGradientRelease(g);end();end();}
void cursor(D x,D y,D s=1){push(x,y,s,-.19);for(int i=0;i<2;i++){CGPoint ps[]={{0,0},{5,64},{21,48},{34,77},{47,71},{34,42},{58,42}};CGContextAddLines(c,ps,7);CGContextClosePath(c);col(i?ink:white);CGContextSetLineWidth(c,9);if(i)CGContextFillPath(c);else CGContextStrokePath(c);}end();}
D mix(D a,D b,D k){return a+(b-a)*k;}

#include "title.h"
void stage(D y,D scale,D rot,D opacity){
 push(0,y,scale,rot,opacity);img("voice-cut/rim",0,0,1846);
 path(0,0,1738,970,41);CGContextClip(c);box(0,0,1740,970,0,0xf4f6f7);
}
void ui(string n,D x,D y,D s,D alpha=1){
 if(alpha<=0)return;
 push(0,0,1,0,alpha);img(n,(640-x)*s,(415-y)*s,1280*s,830*s);end();}
#include "lift.h"
void point(D ax,D ay,D bx,D by,D start,D click,D gone){
 if(t<=start||t>=gone)return;
 D d=e(start,click);
 cursor(mix(ax,bx,d),mix(ay,by,d),(1-.2*sin(pi*q(click-.07,click+.1)))*(1-e(click+.04,gone))*o(start,start+.18));}
void demo(){
 D intro=e(6,6.71),flip=e(18.13,18.59);
 stage(650*(1-intro)-26*flip,.73+.27*intro-.24*flip,.035*(1-intro),intro*(1-flip));
 if(t<8.86){
 D a=e(7.08,7.74),z=e(7.68,8.49);
 D x=640+22*z,y=667-117*a-112*z,s=3.12-.99*a+1.03*z;
 if(t<7.74)ui("dash",x,y,s);
 if(a>0)ui("menu",x,y,s,a);
 point(490,579,-18,294,6.54,7.09,7.34);
 point(-18,294,146,-220,7.58,8.4,8.65);
 }
 if(t>8.4&&t<11.09){
 D a=e(8.4,8.85),zoom=e(9.1,10.48);
 push(195*(1-a),0,1,0,a);
 D x=640-197*zoom,y=410+39*zoom,s=1.39+.91*zoom;
 ui("reports",x,y,s);
 D liftAmt=spring(9.43,.76)*(1-e(10.63,10.99));
 box(0,0,1780,995,0,0x1e3766,.20*liftAmt);
 lift("reports",x,y,s,406,461,440,68,32,liftAmt,.28,112,-23);
 point(581,-443,169,41,9.38,10.65,10.95);
 end();}
 if(t>10.65&&t<13.65){
 D a=e(10.65,11.09),exit=e(13.22,13.65);
 D move=e(10.91,13.27),s=2.68-.86*move;
 int j=clamp(int((t-10.91)*4),0,9);
 push(0,114*(1-a)-79*exit,.84+.16*a+.05*exit,0,a*(1-exit));
 img("lane"+to_string(j),0,(285-(157+89*move))*s,690*s,570*s);
 end();}
 if(t>13.21&&t<15.98){
 D a=e(13.21,13.66),b=e(13.93,15.4);
 push(0,130*(1-a),1,0,a);
 D x=640-221*b,y=421-125*b,s=1.54+1.23*b;
 ui("result",x,y,s);
 for(int i=5;i>=0;i--){
 D k=1-e(13.32+.061*i,13.61+.061*i);
 if(k>0)box(0,(278+70.6*i-y)*s,1550,72*s,0,0xf4f6f7,k);}
 D h=spring(14.15,.8)*(1-e(15.51,15.94));
 box(0,0,1800,1000,0,0x1d3561,.16*h);
 lift("result",x,y,s,640,278,904,68,21,h,.085,-33,-10);
 point(792,438,-247,-42,14.59,15.55,15.82);
 end();}
 if(t>15.55){
 D a=e(15.55,15.98),b=e(16.54,17.47);
 push(257*(1-a),0,1,0,a);
 D lens=e(16.95,17.72),scale=1.49+1.05*b+1.31*lens;
 D focusX=640+224*b+9*lens,focusY=383+53*b+30*lens;
 ui("money",focusX,focusY,scale);
 D parts=spring(15.79,.65)*(1-e(16.38,17));
 lift("money",focusX,focusY,scale,406,357,440,217,28,parts,.046,-32,-21);
 lift("money",focusX,focusY,scale,406,581,440,180,27,parts,.046,-32,23);
 lift("money",focusX,focusY,scale,872,336,430,158,27,parts,.046,32,-23);
 lift("money",focusX,focusY,scale,872,466,441,68,33,parts,.086,43,18);
 if(lens>0){
 CGContextAddRect(c,CGRectMake(-920,-540,1840,1080));
 path((872.5-focusX)*scale,(466-focusY)*scale,446*scale,71*scale,34*scale);
 col(0xf6faf6,1.0*lens);CGContextEOFillPath(c);
 }

 end();}
 end();
}
D adv[95],offsetX[95];
D spring(D start,D dur=.67){
 D u=q(start,start+dur);
 return 1-pow(1-u,4.6)*cos(u*8.2);
}
void type(string s,D x,D y,D size,D at,D step=.036,D fade=1){
 D k=size/460,width=0;
 for(char ch:s)width+=adv[ch-32]*k;
 x-=width/2;
 for(char ch:s){
 int id=ch-32;
 if(id&&t>=at&&fade>0){
 auto name="bento/word"+to_string(id);
 D w=CGImageGetWidth(load(name))*k;
 D b=spring(at,.54);
 push(x+(offsetX[id]-40)*k+w*.5,y+size*.66*(1-b),.78+.22*b,.08*(1-b),fade*o(at,at+.18));
 img(name,0,0,w);end();}
 x+=adv[id]*k; at+=step;
 }}
void panel(D w,D h,D r,D pos){
 box(0,12,w+12,h+10,r+8,0x122859,.1);
 box(0,0,w,h,r,0x0c3180,.42);box(0,0,w,h,r,white,.074);edge(0,0,w,h,r,white,.8,3);
 edge(0,1,w-13,h-13,r-6,0xbbeaff,.3,5);
 shine(w,h,r,pos);
}
void opening(){
 if(t<1.85){
 D k=e(1.26,1.82);
 push(0,-70*k,1-.71*k);
 type("Oh, wait.",0,0,232,.04,.068,1-k);end();}
 D out=e(6.44,7.15),split=e(3.75,4.35),fade=e(3.47,3.98);
 if(t>1.27&&t<7.17){
 D a=spring(1.3,.8);
 push(0,0,(.44+.56*a)*(1-.68*out)*(1-1.*e(3.61,4.17)*(1-spring(5.12,.67))),0,o(1.3,1.72)*(1-out));
 if(t<4.17||t>5.12)panel(995-220*split,396-140*split,93-26*split,q(1.3,2.49));
 end();
 type("Did I follow up?",0,-84,86,1.47,.031,1-fade);
 type("Kite Labs",0,50,166,2.63,.036,1-fade);
 type("Somewhere.",0,0,116,5.32,.044,1-out);
 string names[]={"wallet","calendar","documents","chat"};
 for(int i=0;i<4;i++){
 D s=1.76+.114*i,show=spring(s),b=spring(3.91+.095*i,.78),exit=e(6.43+.068*i,7.03+.068*i);
 if(t<=s||exit>=1)continue;
 D dir=i%2?1:-1,top=i<2?-1:1;
 D dx=dir*mix(671,406,b),dy=top*mix(158,152+144*e(5.02,5.59),b);
 D life=o(s,s+.21)*(1-exit);
 push(dx*show*(1-exit),dy*show*(1-exit)+sin(t*3+i)*8,show*(1-.79*exit),dir*(.16*(1-b)+.5*exit),life);
 if(b>0){
 D w=242+501*b;
 panel(w,234,63,q(s+2.03,s+2.79));
 if(b>.18){
 push(94,0,.52+.48*b,0,life*sat((b-.2)*1.25));
 string titles[]={"Money","Meetings","Documents","Clients"};
 type(titles[i],0,0,79,4.09+.095*i,.027,life);
 end();}}
 push(-239*b,0,1-.26*b);glassKey(303,life);
 img(names[i],0,0,163*(1+.12*sin(q(3.62+i*.116,4.15+i*.116)*pi)));end();end();
 }}
 if(t>6.76){
 D k=spring(6.76,.86),f=e(8.45,9.24),b=e(7.3,7.97);
 push(-445*b,-40*f,k*(1-.62*f),-.12*(1-b),o(6.76,7.14)*(1-f));
 glassKey(481,1-f);img(t<7.53?"lee-thinking":"lee-hello",0,4*sin(t*6),276);end();
 type("Ask Lee",226,2,196,7.47,.055,1-f);
 }}
void closeFilm(){
 D m=e(22.85,23.56);
 if(t<23.57){
 D f=e(20.82,21.28);
 for(int i=0;i<2;i++){
 D a=spring(20.86+.14*i),dir=i?1:-1;
 push(dir*705*a*(1-m),dir*141*a*(1-m),a*(1-m),dir*.18*a,f*(1-m));
 glassKey(310,f*(1-m));img(i?"todo":"wallet",0,0,166);end();}
 push(0,-134*m,1-.43*m);
 type("Now I know",0,-90,144,21.22,.035,1-m);
 type("who to nudge.",0,90,147,21.82,.035,1-m);end();}
 if(t>22.92){
 D b=spring(22.92,.79),shift=e(23.33,23.94);
 push(-460*shift,-46*shift,b,.13*(1-shift));
 glassKey(428,1);img("lee-celebrate",0,4*sin(5*t),237);end();
 type("Lee Deep",199,-46,188,23.62,.047);
 D f=spring(24.37);
 if(f>0){
 push(0,212+60*(1-f),.76+.24*f,0,o(24.37,24.6));
 panel(545,113,56,q(24.5,25.6));
 edge(-186,-5,33,33,16.5,white,.95,5);line(-174,7,-160,21,5,white);
 type("quicklee.pro",28,-2,58,24.46,.032);end();}
 }}
int main(int argc,char**argv){
 FILE*f=fopen("bento/metrics.txt","r");for(int i=0;i<95;i++)fscanf(f,"%lf %lf",adv+i,offsetX+i);fclose(f);
 W=atoi(argv[1]);H=W*9/16;cs=CGColorSpaceCreateDeviceRGB();
 vector<unsigned char> buf(W*H*4),bg(buf.size());
 c=CGBitmapContextCreate(buf.data(),W,H,8,W*4,cs,kCGImageAlphaNoneSkipFirst|kCGBitmapByteOrder32Little);
 CGContextTranslateCTM(c,W/2,H/2);CGContextScaleCTM(c,W/1920.,-W/1920.);
 CGContextSetLineCap(c,kCGLineCapRound);CGContextSetLineJoin(c,kCGLineJoinRound);
 img("voice-cut/aqua",0,0,1920,1080);bg=buf;
 for(int j=atoi(argv[2]);j<atoi(argv[3]);j+=atoi(argv[4])){
 t=j/60.;memcpy(buf.data(),bg.data(),bg.size());
 if(t<9.27)opening();if(t>8.65&&t<21.24){t-=2.65;demo();t+=2.65;}if(t>20.78)closeFilm();
 fwrite(buf.data(),1,buf.size(),stdout);
 if(j%120==0)fprintf(stderr,"%.2f s\n",t);
 }}
