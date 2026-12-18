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
void img(string n,D x,D y,D w,D h=0){auto &im=pics[n];if(!im){auto p=CGDataProviderCreateWithFilename((n+".png").c_str());im=CGImageCreateWithPNGDataProvider(p,0,false,kCGRenderingIntentDefault);CGDataProviderRelease(p);}if(!h)h=w*CGImageGetHeight(im)/CGImageGetWidth(im);CGContextSaveGState(c);CGContextTranslateCTM(c,x,y);CGContextScaleCTM(c,1,-1);CGContextDrawImage(c,CGRectMake(-w/2,-h/2,w,h),im);CGContextRestoreGState(c);}
map<string,CTLineRef> cache;
D txt(string str,D x,D y,D size,int k=0x151918,int style=0,D align=.5,D tracking=-.045){
string id=str+to_string(size)+"_"+to_string(style)+"_"+to_string(tracking);
auto &l=cache[id];if(!l){
auto font=CTFontCreateWithName(style==1?CFSTR("HelveticaNeue-Bold"):style==2?CFSTR("TimesNewRomanPS-ItalicMT"):style==3?CFSTR("Menlo-Regular"):CFSTR("HelveticaNeue-Medium"),size,0);
auto s=CFStringCreateWithCString(0,str.c_str(),kCFStringEncodingUTF8);D space=size*tracking;
auto kn=CFNumberCreate(0,kCFNumberDoubleType,&space);
const void *keys[]={kCTFontAttributeName,kCTForegroundColorFromContextAttributeName,kCTKernAttributeName},*vals[]={font,kCFBooleanTrue,kn};
auto attr=CFDictionaryCreate(0,keys,vals,3,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
auto as=CFAttributedStringCreate(0,s,attr);l=CTLineCreateWithAttributedString(as);CFRelease(as);CFRelease(attr);CFRelease(s);CFRelease(kn);CFRelease(font);}
D w=CTLineGetTypographicBounds(l,0,0,0);CGContextSaveGState(c);col(k);CGContextTranslateCTM(c,x-align*w,y+size*.345);CGContextScaleCTM(c,1,-1);CGContextSetTextMatrix(c,CGAffineTransformIdentity);CGContextSetTextPosition(c,0,0);CTLineDraw(l,c);CGContextRestoreGState(c);return w;}
void cursor(D x,D y,D s=1){push(x,y,s,-.19);for(int i=0;i<2;i++){CGPoint ps[]={{0,0},{5,64},{21,48},{34,77},{47,71},{34,42},{58,42}};CGContextAddLines(c,ps,7);CGContextClosePath(c);col(i?ink:white);CGContextSetLineWidth(c,9);if(i)CGContextFillPath(c);else CGContextStrokePath(c);}end();}
void plane(D x,D y,D s,D rot){push(x,y,s,rot);CGPoint a[]={{-98,-46},{116,0},{-98,53},{-63,0}},b[]={{-63,0},{116,0},{-53,21}};col(ink);CGContextAddLines(c,a,4);CGContextFillPath(c);col(mint);CGContextAddLines(c,b,3);CGContextFillPath(c);end();}
void file(int i){
card(340,246,24);CGContextSaveGState(c);path(0,-27,314,166,14);CGContextClip(c);img(i%3?"photo":"sky",0,-25,344+12*(i%4));CGContextRestoreGState(c);txt("Aether",0,-26,51,white,2);string names[]={"Final.pdf","Final_v2.pdf","Final_final.pdf","Use_this.pdf","Latest.pdf","New_final.pdf","Final_v7.pdf","Really_final.pdf"};txt(names[i%8],-147,87,24,ink,0,0);for(int j=-1;j<=1;j++)circle(135+8*j,87,2,grey);}
void opening(){
D z=e(.79,1.14);if(t<2.72){push(0,-15*z,1-.51*z,0,1-e(2.36,2.72));
D p=pop(0,.42);push(-210,80*(1-p),.85+.15*p,0,.25+.75*q(0,.12));txt("Is this",0,0,182,ink,0,.5,-.067);end();
if(t>.29){D a=pop(.29,.52);push(250,100*(1-a),.65+.35*a,-.1*(1-a),q(.29,.39));txt("final?",0,-4,212,green,2);end();
D u=o(.53,.85);line(70,99,70+365*u,94,7,green);}
end();}
if(t<.85)return;
D exit=e(3.94,4.49),spin=e(3.26,4.5);
for(int i=0;i<16;i++){D st=.88+i*.117-(i>7?(i-7)*.052:0);if(t<st)continue;
D a=pop(st,.6);D angle=pi*2*(i%8)/8-.31+.09*(t-st)+spin*2.6;
D x=(i<8?665:930)*cos(angle),y=(i<8?359:550)*sin(angle);
D f=1-exit;push(x*f,y*f,(i<8?1:.79)*a*f,.19*sin(7*i+t)+spin*3,1-exit);file(i);end();}
string msg[]={"Which version?","Sent it yesterday.","Can you resend?","Wait. Which one?"};
for(int i=0;i<4;i++){D st=2.51+i*.24;if(t<st)continue;D a=pop(st,.5);push((i%2?1:-1)*(115+310*(1-a))*(1-exit),-154+i*106+85*(1-a),a*(1-exit),.05*cos(3*i+t)+spin*.28,1-exit);card(509,113,56,i%2?ink:white);circle(-203,0,32,i%2?mint:0xe9eae7);txt(i%2?"R":"M",-203,0,28,ink,1);txt(msg[i],-145,0,37,i%2?white:ink,0,0);end();}
}
void linkscene(){
D a=pop(4.48,.57),b=e(5.28,5.92),d=e(6.75,7.24);
push(0,0,.65+.35*a,0,q(4.48,4.56));
if(b<1){push(0,-124*b,1-.26*b,0,1-b);txt("One", -159,0,174,ink,0);txt("link.",190,-3,193,green,2);end();}
if(b>0&&d<1){push(0,0,b*(1-d),0,b);card(860,150,75);for(int i=-1;i<=1;i++){push(-341+11*i,-9*i,1,-.68);edge(0,0,46,24,12,green,1,5);end();}txt("quicklee.pro", -275,0,49,ink,0,0);txt("/aether", -25,0,49,grey,0,0);circle(352,0,58*(1-.13*sin(pi*q(6.42,6.62))),ink);if(t<6.52) {line(332,0,372,0,5,white);line(356,-16,372,0,5,white);line(356,16,372,0,5,white);}else tick(352,0,38,mint);end();}
end();
if(t>6.86&&t<7){D m=e(6.86,7);plane(352*(1-d),0,.37*m,-.5*m);}
if(t>5.85&&t<6.9){D r=o(5.85,6.49);cursor(701-342*r,550-536*r,1.3*(1-e(6.59,6.86)));}
}
void flight(){
D u=q(7,9.5),d=e(8.9,9.58);
push(0,150-170*u,1,0,.75*e(7,7.62)*(1-d));img("sky",0,0,2340+380*u);end();
auto pos=[](D p){return CGPointMake(-1240+2370*p,220*sin(2*pi*p+.36)-150*p);};
D p=.52*e(7.43,8.19)+.55*e(8.2,9.36);
for(int i=0;i<150;i++){D a=i/150.;if(a>p-.035||p-a>.53||i%2)continue;auto A=pos(a),B=pos(a+.006);line(A.x,A.y,B.x,B.y,4,green,(1-d)*sat((.53-p+a)*4));}
auto v=pos(p);if(t<7.43){D m=q(7,7.43);plane(352*(1-e(6.75,7.24))+1400*m*m,-610*m,.37+1.35*m,-.5);}else if(t<9.4)plane(v.x,v.y,1.15+.12*sin(7*u),.48*cos(p*2*pi+.36)-.08);
if(t>7.83&&t<9.46){D a=pop(7.83,.63);push(0,110+94*(1-a),.86+.14*a,0,e(7.83,8.09)*(1-d));txt("Straight to your client.",0,0,93,ink,0);end();}
}
void seal(D x,D y,D s,D r){
push(x,y,s,r);
for(int i=0;i<3;i++){col(i==0?0x0a4f3d:i==1?0x087459:0x169669);for(int j=0;j<=320;j++){D a=j*pi/160,l=100+3*cos(24*a);D X=cos(a)*l,Y=sin(a)*l+5*(2-i);if(!j)CGContextMoveToPoint(c,X,Y);else CGContextAddLineToPoint(c,X,Y);}CGContextFillPath(c);}
circle(0,0,84,0x66d6aa);circle(0,1,81,0x08654a);circle(0,4,79,0x118761);tick(0,5,89,0x075e44);tick(0,0,89,0xe2ffe6);end();}
void portal(){
D a=pop(9.25,.85),b=e(11.38,12.62),z=e(12.75,13.62),out=e(16.69,17.48),done=pop(15.49,.66);
D size=(.72+.28*a+.09*b+1.15*z)*(1-.64*out);
D bx=380,by=319;
D X=-size*bx*z,Y=395*(1-a)-size*by*z;
push(X,Y,size,.075*(1-a),e(9.25,9.6)*(1-out));
card(1300,820,44);
img("icon",-583,-350,63);txt("Client portal",-535,-349,30,ink,1,0);
txt("Projects",-32,-348,24,ink);txt("Documents",117,-348,24,grey);txt("Payments",280,-348,24,grey);txt("Chat",404,-348,24,grey);circle(576,-349,28,0xe6f5ef);txt("M",576,-349,23,green,1);
line(-610,-298,610,-298,1,ink,.1);line(-76,-298,13,-298,4,green);
txt("Aether",-588,-232,52,ink,1,0);txt("Website design   /   Version 03",-395,-225,26,grey,0,0);
if(t<15.5){box(488,-228,206,51,25,0xf3f3ef);circle(414,-228,6,grey);txt("For review",501,-228,23,ink);}else{box(488,-228,206,51,25,mint);txt("Approved",488,-228,23,green);}
CGContextSaveGState(c);path(0,32,1180,421,23);CGContextClip(c);img("photo",0,40-36*b,1210+120*b);box(0,32,1182,423,0,0x182935,.19);
txt("AETHER",-533,-128,19,white,1,0,.14);txt("Journal      About      Contact",530,-128,17,white,0,1,0);
D rev=o(9.68,10.64);push(0,49*(1-rev)-7,1+.1*b,0,rev);txt("Above it all.",0,-6,121,white,2);txt("E X P L O R E   T H E   C O L L E C T I O N",0,93,13,white,0,.5,.04);end();CGContextRestoreGState(c);
txt("Homepage.png",-588,305,29,ink,1,0);txt("Delivered today",-588,346,23,grey,0,0);
if(t<15.5){edge(-25,by,318,92,46,ink,.14,2);txt("Request changes",-25,by,29,ink);
push(bx,by,1-.05*o(14.42,14.57));box(0,0,414,96,48,ink);edge(-143,0,40,40,20,white,.28,4);D h=q(14.5,15.4);
if(h>0){col(mint);CGContextSetLineWidth(c,5);CGContextAddArc(c,-143,0,20,-pi/2,2*pi*h-pi/2,false);CGContextStrokePath(c);}
txt("Hold to approve",30,0,37,white);end();}
else{box(bx,by,414,96,48,mint);tick(bx-105,by,33,green);txt("Approved",bx+30,by,39,green,1);}
if(t>13.54&&t<15.55){D f=o(13.54,14.5);cursor(bx+367-330*f,by+268-236*f,(1-.19*o(14.45,14.6))*(1-e(15.32,15.52)));}
end();
if(t>=15.49){D sx=X+size*(bx-323),sy=Y+size*(by-74);D m=e(15.79,16.78);
for(int i=0;i<24;i++){D r=pi*i/12,l=136+o(15.62,16.65)*(110+37*(i%4));push(sx+l*cos(r),sy+l*sin(r),1-m,r);box(0,0,24,7,3,i%3?green:ink,.55);end();}
push(0,0,1,0,q(15.49,15.58));seal(sx*(1-out),sy*(1-out),(.67*size*(2.2-1.2*done))*(1-out)+out*1.26,-.68+.54*done+.14*out);end();}
}
void closing(){
D a=e(17.56,18.05),b=e(18.88,19.33);
if(t<19.33){push(0,-495*b,1-.22*b,0,1-b);seal(-432*a,0,1.26-.54*a,-a*.13);if(a>0){push(80+290*(1-a),75*(1-a),1,0,a);txt("Approved.",0,0,173,ink,0,.5,-.069);end();}end();}
if(t>18.88&&t<21.32){D m=e(20.86,21.32);push(0,445*(1-b),1+1.8*m,0,b*(1-m));txt("Without",-298,0,142,ink,0);D h=pop(19.37,.55);if(h>0){push(70,100*(1-h),h);txt("the",0,0,142,ink);end();}h=pop(19.72,.6);if(h>0){push(410,71*(1-h),h,-.08*(1-h));txt("chase.",0,-4,158,green,2);end();}end();}
if(t>=21.12){D p=pop(21.12,.69),l=e(21.56,22.25);push(0,-35*l,.8+.2*p,0,e(21.12,21.32));img("icon",-297*l,0,204*(1.3-.3*l));if(l>0){CGContextSaveGState(c);CGContextClipToRect(c,CGRectMake(-173*l,-130,597*l,280));img("wordmark-dark",110-410*(1-l),22,568);CGContextRestoreGState(c);}end();
D u=o(22.15,22.74);push(0,157+40*(1-u),1,0,u);txt("quicklee.pro",0,0,46,green,0);end();}
}
int main(int argc,char**argv){W=atoi(argv[1]);H=W*9/16;cs=CGColorSpaceCreateDeviceRGB();vector<unsigned char> buf(W*H*4),bg(buf.size());c=CGBitmapContextCreate(buf.data(),W,H,8,W*4,cs,kCGImageAlphaNoneSkipFirst|kCGBitmapByteOrder32Little);CGContextTranslateCTM(c,W/2,H/2);CGContextScaleCTM(c,W/1920.,-W/1920.);CGContextSetLineCap(c,kCGLineCapRound);CGContextSetLineJoin(c,kCGLineJoinRound);img("bg",0,0,1920,1080);bg=buf;
for(int j=atoi(argv[2]);j<atoi(argv[3]);j+=atoi(argv[4])){t=j/60.;memcpy(buf.data(),bg.data(),bg.size());if(t<4.49)opening();if(t>=4.48&&t<7.25)linkscene();if(t>=7&&t<9.58)flight();if(t>=9.25&&t<17.48)portal();if(t>=17.48)closing();fwrite(buf.data(),1,buf.size(),stdout);if(j%120==0)fprintf(stderr,"%.2f s\n",t);}
}
