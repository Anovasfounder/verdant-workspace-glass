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
D width(int n,D sz){return CGImageGetWidth(load("w"+to_string(n)))*sz/280.;}
void reveal(int n,D x,D y,D sz,D at,D f=1,int tint=0){
 if(t<=at||f<=0)return;
 D u=o(at,at+.65),w=width(n,sz),h=400*sz/280;
 push(x,y,1,0,e(at,at+.32)*f);
 CGContextClipToRect(c,CGRectMake(-w*.52,-h*.52,w*1.04,h*1.02));
 push(0,(1-u)*sz*.91,.97+.03*u,-.04*(1-u));
 string name="w"+to_string(n);
 if(!tint)img(name,0,0,w,h);
 else{CGContextScaleCTM(c,1,-1);CGContextClipToMask(c,CGRectMake(-w/2,-h/2,w,h),load(name));box(0,0,w,h,0,tint);}
 end();end();
}
void row(vector<int> ns,D x,D y,D sz,D at,D f=1,int accent=0){
 D total=0;for(int n:ns)total+=width(n,sz)-sz*.05;
 D loc=x-total/2;
 for(int n:ns){D w=width(n,sz)-sz*.05;reveal(n,loc+w/2,y,sz,at,f,n==ns.back()?accent:0);loc+=w;at+=.122;}
}
void marks(D radius,D angle,D alpha,bool fine=false){
 if(alpha<=0)return;
 push(0,0,1,angle,alpha);
 for(int i=0;i<60;i++){
 D a=i*pi/30;
 D h=radius*(i%5?.039:.086);
 line(cos(a)*radius,sin(a)*radius,cos(a)*(radius-h),sin(a)*(radius-h),radius*(i%5?.009:.019),i%15?0x3e514b:0xeb693c,i%5?.44:.86);
 }
 end();
}
void disc(D x,D y,D s,D rot,D face,D show,D hands,D ang){
 if(s<=0||show<=0)return;
 push(x,y,s,0,show);
 push(0,0,1,rot);img("dial",0,0,910);end();
 marks(314,.03*rot,1-.78*face);
 if(hands>0){push(0,0,hands,ang*.13);line(0,0,0,-163,24,ink);end();push(0,0,hands,ang);line(0,0,0,-228,14,0x17352d);end();
 push(0,0,hands,2.3*ang);line(0,50,0,-270,6,0xf07341);circle(0,0,23,ink);circle(0,0,12,0xff8a54);end();}
 if(face>0){
 push(0,4+6*sin(t*6),face,-.06*cos(t*5));
 img(t<5.2?"lee-searching":t<6.3?"lee-hello":t>21.3?"lee-celebrate":"lee-idle",0,0,436);end();}
 img("bubble",0,0,667);
 end();}
void beginning(){
 D a=e(1.43,2.24),b=e(3.61,4.52),c=e(4.6,5.28),d=e(5.97,6.73);
 if(t<2.37){
 push(0,0,1,0,1-a);
 marks(783+29*cos(t*3),.12*t+a*.78,.7);
 marks(871+40*sin(t*2),-.12*t-a*.8,.31);
 end();
 push(0,-220*a,1+.04*t-.36*a);
 row({0,1,2},0,-101,167,-.18,1-a);
 row({3},0,85,208,.24,1-a,0x007b60);
 D v=o(.68,1.21);
 if(t>.68)line(-418,207,-418+836*v,207,8,0xf38956,(1-a)*.92);
 end();}
 D h=pop(4.15,.81);
 D cx=-418*c-261*d,cy=340*d;
 D clocksize=(.78-.09*sin(3*t))*(1-b)+b*(.91-.13*c);
 D angle=-1.7+floor(t*4)*.62+o(floor(t*4)/4,floor(t*4)/4+.18)*.62+8*e(2.08,4.12);
 disc(cx,cy,(2.34*(1-a)+clocksize*a)*(1-.86*d),a*1.3+b*1.6,h,e(1.65,2.1)*(1-d),1-e(3.95,4.26),angle);
 string labels[]={"wallet","calendar","folder","documents","chat","analytics","todo","megaphone"};
 for(int i=0;i<8;i++){
 D at=1.91+i*.138,u=pop(at,.64);if(t<=at||b==1)continue;
 D ang=i*pi/4-.34+.23*(t-2)+2.54*b;
 D z=1+.16*sin(ang),m=(1-b)*u;
 D x=699*cos(ang)*m,y=389*sin(ang)*m;
 push(x,y,m*z,-.18*cos(ang*3)+.28*b,e(at,at+.18)*(1-b));
 img("key",0,0,238);img(labels[i],0,-4,123);
 if(t>at+.22){push(79,-81,pop(at+.22,.42));circle(0,0,22,white);circle(0,0,18,0xff7246);end();}
 end();}
 if(t>4.5){
 push(0,-155*d,1);
 reveal(4,63,-79,110,4.65,1-d,0x537169);
 row({5,6},305,61,173,4.92,1-d,0x007b60);end();}
}
void stage(D y,D scale,D rot,D opacity){
 push(0,y,scale,rot,opacity);img("glass",0,0,1920);
 path(0,0,1738,970,41);CGContextClip(c);box(0,0,1740,970,0,0xf4f6f7);
}
void ui(string n,D x,D y,D s,D alpha=1){
 if(alpha<=0)return;
 push(0,0,1,0,alpha);img(n,(640-x)*s,(415-y)*s,1280*s,830*s);end();}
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
 ui("result",640-221*b,421-125*b,1.54+1.23*b);
 point(792,438,-247,-42,14.59,15.55,15.82);
 end();}
 if(t>15.55){
 D a=e(15.55,15.98),b=e(16.54,17.47);
 push(257*(1-a),0,1,0,a);
 D lens=e(16.95,17.72),scale=1.49+1.05*b+1.31*lens;
 D focusX=640+224*b+9*lens,focusY=383+53*b+30*lens;
 ui("money",focusX,focusY,scale);
 if(lens>0){
 CGContextAddRect(c,CGRectMake(-920,-540,1840,1080));
 path((872.5-focusX)*scale,(466-focusY)*scale,446*scale,71*scale,34*scale);
 col(0xf6faf6,1.0*lens);CGContextEOFillPath(c);
 }

 end();}
 end();
}
void finish(){
 D a=e(18.19,18.79),b=e(20.04,20.86);
 if(t<20.86){
 push(0,-245*b,1+.12*b);
 row({9,10},0,-99,159,18.45,1-b);
 row({11,12},0,83,183,18.69,1-b,0x007c5b);
 end();
 for(int j=0;j<2;j++){
 D x=(j?1:-1)*(713-51*(1-a)),y=(j?1:-1)*(193+30*cos(t*3))*a;
 push(x*(1-b),y*(1-b),a*(1-b),j?.23:-.22*a,a*(1-b));img("key",0,0,252);img(j?"wallet":"todo",0,-7,135);end();}
 }
 if(t>20.26){
 D p=pop(20.26,.85),k=e(20.73,21.4);
 disc(-409*k,-40*k,.57*p,.7*k,1,e(20.27,20.58),0,0);
 row({5,6},235,-50,172,20.84,1,0x007b60);
 D fade=e(21.37,21.93);
 if(fade>0){push(0,166+53*(1-fade),1,0,fade);img("../wordmark-dark",0,0,251);end();}
 }
}
int main(int argc,char**argv){
 W=atoi(argv[1]);H=W*9/16;cs=CGColorSpaceCreateDeviceRGB();
 vector<unsigned char> buf(W*H*4),bg(buf.size());
 c=CGBitmapContextCreate(buf.data(),W,H,8,W*4,cs,kCGImageAlphaNoneSkipFirst|kCGBitmapByteOrder32Little);
 CGContextTranslateCTM(c,W/2,H/2);CGContextScaleCTM(c,W/1920.,-W/1920.);
 CGContextSetLineCap(c,kCGLineCapRound);CGContextSetLineJoin(c,kCGLineJoinRound);
 img("studio",0,0,1920,1080);bg=buf;
 for(int j=atoi(argv[2]);j<atoi(argv[3]);j+=atoi(argv[4])){
 t=j/60.;memcpy(buf.data(),bg.data(),bg.size());
 if(t<6.73)beginning();if(t>6&&t<18.86)demo();if(t>18.12)finish();
 fwrite(buf.data(),1,buf.size(),stdout);
 if(j%120==0)fprintf(stderr,"%.2f s\n",t);
 }}
