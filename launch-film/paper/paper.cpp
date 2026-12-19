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
int ink=0x141516,green=0x007651,mint=0xbff5d9,grey=0x69706e,white=0xffffff;
D sat(D a){return clamp(a,0.,1.);}
D q(D a,D b){return sat((t-a)/(b-a));}
D e(D a,D b){D u=q(a,b);return u*u*u*(10+u*(-15+6*u));}
D o(D a,D b){return 1-pow(1-q(a,b),4);}
D pop(D a,D d=.6){D u=sat((t-a)/d);return 1-pow(1-u,4)*cos(9*u);}
vector<D> alphas{1};
void push(D x=0,D y=0,D s=1,D r=0,D a=1){CGContextSaveGState(c);CGContextTranslateCTM(c,x,y);CGContextRotateCTM(c,r);CGContextScaleCTM(c,max(.0001,s),max(.0001,s));D cur=alphas.back()*sat(a);alphas.push_back(cur);if(cur<1)CGContextSetAlpha(c,cur);}
void end(){alphas.pop_back();CGContextRestoreGState(c);}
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
D spring(D at,D duration=.56){D u=q(at,at+duration);return 1-pow(1-u,5)*cos(7.6*u);}
// motion presets: type settles almost flat, cards a touch of overshoot, icons a little livelier
D tspring(D at,D d=.62){D u=q(at,at+d);return 1-pow(1-u,6)*cos(7.2*u);}
D cspring(D at,D d=.76){D u=q(at,at+d);return 1-pow(1-u,5)*cos(7.9*u);}
D ispring(D at,D d=.66){D u=q(at,at+d);return 1-pow(1-u,4)*cos(9.2*u);}
int lerpc(int a,int b,D k){k=sat(k);int r=0;for(int sh=0;sh<=16;sh+=8){D x=(a>>sh&255),y=(b>>sh&255);r|=int(x+(y-x)*k+.5)<<sh;}return r;}
D life(D s,D end){return o(s,s+.25)*(1-e(end-.35,end));}
D fade(D out){return 1-e(out-.32,out);}
D lift(D s,D end){return (1-cspring(s,.74))*78-71*e(end-.35,end);}
int pale=0xf4f6f6,muted=0x59615e;
struct Glyph{CGGlyph id;CGPoint pt;CTFontRef font;};
struct Line{vector<Glyph>g; D width;};
map<pair<string,int>,Line> cache;
Line& glyphs(string s,int style){
 auto &l=cache[{s,style}];if(l.g.size())return l;
 auto base=CTFontCreateUIFontForLanguage(kCTFontUIFontSystem,150,nullptr);
 D weight=style==2?.04:style==3?.18:.32;
 auto num=CFNumberCreate(0,kCFNumberDoubleType,&weight);
 const void *wk[]={kCTFontWeightTrait},*wv[]={num};
 auto tr=CFDictionaryCreate(0,wk,wv,1,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
 const void* tk[]={kCTFontTraitsAttribute},*tv[]={tr};
 auto a=CFDictionaryCreate(0,tk,tv,1,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
 auto desc=CTFontDescriptorCreateWithAttributes(a);
 auto font=style==1?CTFontCreateWithName(CFSTR("Baskerville-Italic"),150,0):CTFontCreateCopyWithAttributes(base,150,nullptr,desc);
 auto str=CFStringCreateWithCString(0,s.c_str(),kCFStringEncodingUTF8);
 D kern=style==1?-4:style==2?-.6:style==3?6:-3.75;
 auto val=CFNumberCreate(0,kCFNumberDoubleType,&kern);
 const void *k[]={kCTFontAttributeName,kCTKernAttributeName,kCTForegroundColorFromContextAttributeName},*v[]={font,val,kCFBooleanTrue};
 auto dict=CFDictionaryCreate(0,k,v,3,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
 auto attr=CFAttributedStringCreate(0,str,dict);
 auto line=CTLineCreateWithAttributedString(attr);
 l.width=CTLineGetTypographicBounds(line,0,0,0)-kern;
 auto runs=CTLineGetGlyphRuns(line);
 for(int r=0;r<CFArrayGetCount(runs);r++){
 auto run=(CTRunRef)CFArrayGetValueAtIndex(runs,r);
 auto f=(CTFontRef)CFDictionaryGetValue(CTRunGetAttributes(run),kCTFontAttributeName);
 for(int j=0;j<CTRunGetGlyphCount(run);j++){
 Glyph g;g.font=f;CTRunGetGlyphs(run,{j,1},&g.id);CTRunGetPositions(run,{j,1},&g.pt);l.g.push_back(g);}}
 return l;
}
void say(string s,D x,D y,D size,D start=-2,int color=0x141516,int style=0,D maxw=1700,D delay=.024,D vis=1,D spacing=0){
 if(t<start||vis<.001)return;
 auto &l=glyphs(s,style);D scale=min(size/150.,maxw/l.width);
 push(x,y,scale);CGContextScaleCTM(c,1,-1);CGContextSetTextMatrix(c,CGAffineTransformIdentity);
 int n=l.g.size();
 for(int i=0;i<n;i++){
 D at=start+delay*i;if(t<at)break;auto g=l.g[i];D u=tspring(at,.6);
 D drift=(1-u)*(min(5.,.009*l.width))+spacing;
 CGPoint p={g.pt.x-l.width*.5+drift*(i-(n-1)*.5),g.pt.y-(style==1?43.:51.)-46*(1-u)};
 D alpha=o(at,at+.24)*vis;
 int k=style==1&&color!=ink?lerpc(ink,color,e(at+.04,at+.56)):color;
 D b=1-q(at,at+.4);b=b*b*15;
 if(b>.5){col(k,alpha*.12);for(int d=0;d<8;d++){CGPoint pp={p.x+b*cos(d*pi/4),p.y+b*sin(d*pi/4)};CTFontDrawGlyphs(g.font,&g.id,&pp,1,c);}col(k,alpha*(1-.62*b/15));}
 else col(k,alpha);
 CTFontDrawGlyphs(g.font,&g.id,&p,1,c);
 }end();}
void rule(D x,D y,D w,D at,int color=0x07875c){
 D d=e(at,at+.38);if(d>0)line(x-w*.5,y,x-w*.5+w*d,y,4,color);}
void grid(D k){
 if(k<=0)return;
 for(int i=-8;i<=8;i++)for(int j=-4;j<=4;j++){
 D a=max(0.,1.-hypot(i/9.,j/5.));
 if(a>0){D x=i*117,y=j*117;line(x-58,y,x+58,y,1.4,ink,k*.14*a);line(x,y-58,x,y+58,1.4,ink,k*.14*a);circle(x,y,3,ink,k*.25*a);}}}
void surface(D w,D h,D radius,D opacity=1,D soft=1){
 for(int j=1;j<=6;j++){
 D p=j*j*.94*soft;box(0,(9+j*2)*soft,w+2*p,h+2*p,radius+p,0x1c312d,opacity*.012/sqrt(soft));}
 box(0,0,w,h,radius,white,opacity);edge(0,0,w,h,radius,ink,.105*opacity,1.8);}
D imgRatio(string n){auto im=load(n);return D(CGImageGetHeight(im))/CGImageGetWidth(im);}
void crop(string n,D x,D y,D w,D s,D out,D r=36,D rot=0,D factor=1){
 if(t<s||t>=out||w<2)return;
 D a=life(s,out),k=cspring(s,.78),h=w*imgRatio(n),m=min(k,1.02);
 D cw=w*mix(.72,1,m),ch=h*mix(.44,1,m),cr=mix(min(cw,ch)*.5,r,e(s+.06,s+.62));
 push(x,y+lift(s,out),factor*(.95+.05*k),rot,a);
 surface(cw,ch,cr,1,1+1.3*(1-sat(k)));
 D ca=sat((m-.5)/.38);
 if(ca>0){path(0,0,cw,ch,cr);CGContextClip(c);push(0,10*(1-ca),1.035-.035*ca,0,ca);img(n,0,0,w);end();}
 end();}
void cut(string n,D x,D y,D w,D r=34){
 D h=w*imgRatio(n);push(x,y);surface(w,h,r);path(0,0,w,h,r);CGContextClip(c);img(n,0,0,w);end();}
void tap(D x,D y,D at,D dx=190,D dy=178){
 if(t<at-.58||t>at+.48)return;
 D p=e(at-.58,at),a=life(at-.58,at+.48);
 if(t>at&&t<at+.26){D pr=q(at,at+.26);circle(x,y,30*(1-.18*sin(pi*pr)),ink,.09*(1-pr));}
 if(t>at)edge(x,y,15+95*o(at,at+.4),15+95*o(at,at+.4),7.5+47.5*o(at,at+.4),green,1-q(at,at+.36),4);
 cursor(x+dx*(1-p),y+dy*(1-p),a*(1-.28*sin(pi*q(at-.07,at+.14))));}
void section(string tag,string first,string second,string info,D s,D out,D x=-455){
 D f=fade(out);
 say(tag,x,-220,30,s,green,3,734,.012,f);
 say(first,x,-86,103,s+.09,ink,0,790,.026,f);
 say(second,x,28,121,s+.19,green,1,805,.024,f);
 say(info,x,188,43,s+.54,muted,2,777,.009,f);}
void begin(){
 if(t<4.35){
 D b=e(.84,1.58),m=e(1.34,1.77),z=e(3.72,4.36);
 D w=674+631*m,h=286-57*m;
 push(0,-44*b,(1.23-.23*o(0,.8))*(1-.63*z),0,1-z);
 if(b>0){box(0,0,w*b,h*b,112*b,0xecf6f0,b);circle(-w*.42,h*.35,42*b,0xecf6f0,b);circle(-w*.47,h*.56,14*b,0xecf6f0,b);}
 push(-17*(1-m),-130*m,1-.56*b);
 say("Hello",0,0,232,-.03,ink,0,1400,.066,1-m,9*(1-o(0,.71)));
 circle(291,-94*(1-spring(.4,.57))+72,22*spring(.38),green,1-m);end();
 say("Could you build our online store?",0,0,74,1.71,ink,0,1165,.015,1);
 say("Asha Foods",0,215,43,1.73,muted,2,650,.016);
 end();}
 if(t>=3.94&&t<5.52){
 D z=e(5,5.52);
 push(0,0,1+.15*e(3.94,5.38),0,1-z);
 say("I love",0,-100,146,3.99);say("that part.",0,73,210,4.2,green,1);end();}
 if(t>5.12&&t<8.79){
 D a=e(5.12,5.57),z=e(7.86,8.59);
 grid(a*(1-z));
 string labels[]={"Brief","Files","Leads","Invoice","Sign","Review","Tasks","Calls","Notes","Team","Quotes","Chat"};
 for(int j=0;j<12;j++){
 D u=5.21+.106*j,v=spring(u,.54);if(!v)continue;
 D merge=e(7.52+.034*(j%4+j/4),8.17+.034*(j%4+j/4));
 D x=(j%4-1.5)*357*(1-merge),y=(j/4-1)*184*(1-merge);
 push(x,y+71*(1-v)+sin(t*1.8+j*.9)*3.5*(1-merge),v*(1-.85*merge),.032*(1-v)+.006*sin(t*1.3+j),1-merge);
 surface(322,148,31);circle(-118,0,9,j%3==0?0x00ab74:j%3==1?0xf6ae39:0x599cf2);
 say(labels[j],18,0,46,u+.052,ink,0,205,.017);end();}
 say("Twelve tabs?",0,-360,99,5.31,ink,0,1250,.03,1-z);
 say("Less so.",0,365,98,7.26,green,1,890,.033,1-z);}
 if(t>=7.99&&t<11.9){
 D k=spring(8.02,.73),b=e(9.56,10.46),z=e(11.12,11.86);
 push(0,-385*b,k*(1-.46*b)*(1-z),0,o(8,8.3));img("../lockup-dark",0,0,911);end();
 if(t>9.55){
 D x=0,y=91+650*(1-b);D scale=.72+.28*b+.74*z;
 push(x,y-15*z,scale,0,b*(1-z));cut("dash",0,0,907);end();
 }}
}
void body();
int main(int argc,char**argv){
 W=atoi(argv[1]);H=W*9/16;cs=CGColorSpaceCreateDeviceRGB();vector<unsigned char> buf(W*H*4);
 c=CGBitmapContextCreate(buf.data(),W,H,8,W*4,cs,kCGImageAlphaNoneSkipFirst|kCGBitmapByteOrder32Little);
 CGContextTranslateCTM(c,W/2,H/2);CGContextScaleCTM(c,W/1920.,-W/1920.);
 CGContextSetLineCap(c,kCGLineCapRound);CGContextSetLineJoin(c,kCGLineJoinRound);
 for(int i=atoi(argv[2]);i<atoi(argv[3]);i+=atoi(argv[4])){
 t=i/60.;memset(buf.data(),255,buf.size());
 if(t<11.9)begin();body();fwrite(buf.data(),1,buf.size(),stdout);if(i%300==0)fprintf(stderr,"%g s\n",t);
 }}
#include "story.h"
