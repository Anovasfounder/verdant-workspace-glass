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
string path=(n=="pane"||n=="rim"||n=="search"||n=="tile"||n=="orb"||n=="vignette"?"":"../v2/")+n+".png";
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
#include "../v2/widths.h"
void word(int n,D x,D y,D sc,D at,D fade=1){
D a=o(at,at+.71);if(t<=at||fade<=0)return;
push(x,y+(1-a)*109*sc,sc*(.96+.04*a),0,e(at,at+.41)*fade);
string layer="type"+to_string(n);
if(n==3||n==6||n==7||n==10||n==13){
D w=widths[n];
CGContextSaveGState(c);
CGContextScaleCTM(c,1,-1);
CGContextClipToMask(c,CGRectMake(-w/2,-142,w,276),load(layer));
col(0x35466d,.61);CGContextFillRect(c,CGRectMake(-w,-160,2*w,320));CGContextRestoreGState(c);
CGContextSaveGState(c);
CGContextScaleCTM(c,1,-1);
CGContextClipToMask(c,CGRectMake(-w/2,-138,w,276),load(layer));
CGContextScaleCTM(c,1,-1);
img("clouds",55*sin(1.19*(t-at))+(n==7?-72:18),-18+21*cos(1.61*(t-at)),max(675.,w+210));
box(0,0,w,276,0,0x2a3857,.19);
CGContextRestoreGState(c);
}else img(layer,0,0,widths[n],276);end();}
void row(int start,int count,D y,D size,D at,D gap,D f=1){
D w=0;for(int i=start;i<start+count;i++)w+=widths[i]-25;
D x=-w/2;for(int i=start;i<start+count;i++){D v=widths[i]-25;word(i,(x+v/2)*size,y,size,at+(i-start)*gap,f);x+=v;}}
void fadePic(string n,D w,D y,D a){if(a<=0)return;push(0,y,1,0,a);img(n,0,0,w);end();}
void deck(){
D ex=e(2.63,3.31);
push(0,-42*ex,1+.025*t+.22*ex);
row(0,2,-95,1.02,-.12,.185,1-ex);row(2,2,83,1.15,.38,.21,1-ex);
end();
for(int i=0;i<4;i++){
D at=.92+.31*i;if(t<=at)continue;
D h=pop(at,.88),u=e(2.58+i*.055,3.37+i*.06);
D x=(i%2?1:-1)*(548+160*(1-h)),y=(i<2?-1:1)*(319+170*(1-h))+sin(t*2+i)*12;
push(x*(1-u),y*(1-u)-670*u,.68+.32*h-.36*u,(i%2?.09:-.09)*(i<2?1:-1)+.036*sin(t+i)+.28*u,e(at,at+.22)*(1-u));
img("pane",0,0,578);shine(443,116,35,q(at+.1,at+1.22));int tones[]={0x69c584,0x729cef,0xf8ac65,0x9882ec};int k=tones[i];
box(-159,0,71,71,18,k);push(-159,0,1,0,.39);img("tile",0,0,72);end();box(-159,0,32,39,5,white);line(-168,-4,-150,-4,3,k);line(-168,4,-156,4,3,k);
D s=.219;img("type"+to_string(15+i),-106+widths[15+i]*s/2,0,widths[15+i]*s);end();}
}
void intro(){
img("question",0,0,1940+25*t);
if(t>=2.75)fadePic("answer",2120-15*t,0,e(2.75,3.68));
if(t<3.6)deck();
if(t>=3.05){
D a=e(3.05,4.23),b=e(5.9,6.88);
fadePic("front",2100+50*(t-3),230+400*(1-a)-155*b,a);
D f=1-e(5.78,6.48);
push(0,-112-145*b,1+.018*(t-4));row(4,2,-94,.89,3.26,.19,f);row(6,4,66,.9,3.83,.156,f);end();
}}
void still(string n,D cx,D cy,D s,D alpha=1){
push(0,0,1,0,alpha);img(n,(720-cx)*s,(450-cy)*s,1440*s,900*s);end();}
void screen(){
D from=e(5.96,6.94),exit=e(17.23,18.34);
if(t<6.94)intro();
fadePic("studio",2130+46*sin(t),0,from);
D cut=e(8.26,9.02),zoom=e(9.14,10.27),slide=e(10.62,11.19),del=e(11.19,12.1),modal=e(12.6,12.92),aim=e(13.63,14.58),release=e(15.56,16.52);
D ww=1570+70*e(6.46,8.55)+50*zoom+60*del;
D hh=ww*.555;
push(0,743*(1-from)-930*exit,.81+.19*from-.18*exit,-.032*(1-from)+.052*exit,1-exit);
img("rim",0,0,(ww+32)*1768/1640,(hh+32)*1058/930);box(0,0,ww,hh,37,white);
path(0,0,ww,hh,37);CGContextClip(c);
if(t<9.02){
D p=e(6.79,8.44);
still("home",720+119*p,351-1*p,ww/1440+.445*p);}
if(t>8.26&&t<11.34){
push(130*(1-cut),-135*slide);still("project",720-82*zoom,403+45*zoom,ww/1440+.455*zoom,cut*(1-slide));end();}
if(t>10.48&&t<13.13){
push(0,135*(1-slide));still("delivery",720+344*del,478-9*del,ww/1440+1.19*del,slide);end();}
if(t>=11.57&&t<12.98){
D a=o(11.57,12.59);cursor(805-750*a,538-487*a,1.03*(1-.17*sin(pi*q(12.46,12.72)))*(1-e(12.62,12.87)));}
if(t>12.6){
D s=1.67+.12*e(12.61,13.7)+1.09*aim-1.46*release, x=713+153*aim-153*release,y=450+139*aim-45*release;
D ok=e(15.4,15.54);
if(t<15.54)still("review",x,y,s,modal);
if(t>=14.5&&t<15.41){
D p=q(14.5,15.4);
push((921.14-x)*s,(641-y)*s,s);
box(0,0,175.7,48,24,0xf6f6f7);
push(0,0,1-.05*o(14.5,14.62));path(0,0,175.7,48,24);CGContextClip(c);img("rest",-1.14,4,240,90);
col(0x67d48a);CGContextSetLineWidth(c,2.1);CGContextAddArc(c,-55.8,0,10,-pi/2,2*pi*p-pi/2,false);CGContextStrokePath(c);end();end();}
if(t>15.4)still("approved",x,y,s,ok);
if(t>13.52&&t<15.56){D a=o(13.52,14.5);cursor((928-x)*s+358*(1-a),(648-y)*s+350*(1-a),1.09*(1-.17*o(14.49,14.6))*(1-e(15.33,15.56)));}
}
end();
}
void outro(){
D a=e(17.29,18.13),b=e(20.25,21.12);
fadePic("answer",2080+33*(t-18),0,a);
fadePic("front",2220+35*(t-18),254+510*(1-a)-36*b,a);
push(0,-91-184*b,1+.016*(t-18)+.14*b);
row(10,1,-82,1.32,17.62,.15,1-b);
row(11,3,93,.72,18.42,.18,1-b);end();
if(t>20.86){
D k=pop(20.86,.88),l=e(21.39,22.14);
push(0,-86-48*l+130*(1-k),.81+.19*k,0,e(20.86,21.22));
img("../icon",-311*l,0,214*(1.3-.3*l));if(l>0){CGContextSaveGState(c);CGContextClipToRect(c,CGRectMake(-188*l,-147,614*l,294));img("../wordmark-dark",110-429*(1-l),24,588);CGContextRestoreGState(c);}end();
if(t>21.46){
D h=pop(21.46,.71),p=e(23.22,23.42)-e(23.42,23.68);
push(0,77+55*(1-h),.88+.12*h,0,e(21.46,21.87));
img("search",0,0,840);
shine(704,128,64,q(21.5,22.62));
edge(-281,-5,42,42,21,0x293750,1,5.5);line(-265,10,-246,30,5.5,0x293750);
D cuts[]={29,124,208,237,324,408,443,522,606,634,723,777,859};
int count=clamp(int((t-21.86)*11.6)+1,0,12);
D x=-203,sc=.426;
if(count){push();CGContextClipToRect(c,CGRectMake(x,-56,cuts[count]*sc,112));img("type14",x+440*sc,0,880*sc);end();}
if(t<23.19)box(x+cuts[count]*sc+3,1,3.4,66,1.7,0x335990);
push(287,0,1-.13*p);circle(0,0,47,0x1a332d);push(0,0,1,0,.19);img("orb",0,0,94);end();
line(-18,0,18,0,5,white);line(3,-15,18,0,5,white);line(3,15,18,0,5,white);end();
end();}

}}
int main(int argc,char**argv){W=atoi(argv[1]);H=W*9/16;cs=CGColorSpaceCreateDeviceRGB();vector<unsigned char> buf(W*H*4),bg(buf.size());c=CGBitmapContextCreate(buf.data(),W,H,8,W*4,cs,kCGImageAlphaNoneSkipFirst|kCGBitmapByteOrder32Little);CGContextTranslateCTM(c,W/2,H/2);CGContextScaleCTM(c,W/1920.,-W/1920.);CGContextSetLineCap(c,kCGLineCapRound);CGContextSetLineJoin(c,kCGLineJoinRound);
for(int j=atoi(argv[2]);j<atoi(argv[3]);j+=atoi(argv[4])){D sec=j/60.;t=sec<12.9?sec*14.5/12.9:sec<13.8?14.5+sec-12.9:15.4+(sec-13.8)*8.6/7.8;if(t<5.96)intro();else if(t<18.34)screen();if(t>=17.29)outro();fadePic("vignette",1920,0,.47+.24*e(5.8,6.8)-.3*e(17.22,18.2)+.22*e(20.4,21.9));fwrite(buf.data(),1,buf.size(),stdout);if(j%120==0)fprintf(stderr,"%.2f s\n",t);}}
