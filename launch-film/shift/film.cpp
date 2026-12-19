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
 D weight=style==2?.01:style==3?.13:.21;
 auto num=CFNumberCreate(0,kCFNumberDoubleType,&weight);
 const void *wk[]={kCTFontWeightTrait},*wv[]={num};
 auto tr=CFDictionaryCreate(0,wk,wv,1,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
 const void* tk[]={kCTFontTraitsAttribute},*tv[]={tr};
 auto a=CFDictionaryCreate(0,tk,tv,1,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
 auto desc=CTFontDescriptorCreateWithAttributes(a);
 auto font=style==1?CTFontCreateWithName(CFSTR("Baskerville-Italic"),150,0):CTFontCreateCopyWithAttributes(base,150,nullptr,desc);
 auto str=CFStringCreateWithCString(0,s.c_str(),kCFStringEncodingUTF8);
 D kern=style==1?-4:style==2?-.6:style==3?6:-2.9;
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
int F; unsigned char *pixels;
void txt(string s,D x,D y,D size,int k=0x121314,int style=0,D w=1800,D a=1){say(s,x,y,size,-3,k,style,w,0,a);}
void movie(int n,D zoom=1,D x=0,D y=0,D rot=0){
 char path[100];snprintf(path,100,"/private/tmp/qfr/rush/%04d.jpg",n);
 auto p=CGDataProviderCreateWithFilename(path);if(!p){fprintf(stderr,"missing %s\n",path);abort();}
 auto im=CGImageCreateWithJPEGDataProvider(p,0,false,kCGRenderingIntentDefault);CGDataProviderRelease(p);
 push(x,y,zoom,rot);CGContextScaleCTM(c,1,-1);CGContextDrawImage(c,CGRectMake(-960,-540,1920,1080),im);end();CGImageRelease(im);}
int pixelByte(int k){return clamp(k,0,255);}
void treatment(){
 // Film contrast, monochrome, grain, soft circular gate, dust, light leaks
 bool invert=(F>=9&&F<12)||F==44||F==45||F==212||F==379||F==583;
 D burn=0; for(int mark:{46,67,112,161,218,273,393,454,563,674,920})burn=max(burn,max(0.,1.-abs(F-mark)/5.));
 D band=sin(.27*F)*.85;
 bool gate=F>=220&&F<394;
 bool bw=F<286;
 bool eye=F>=615&&F<675;
 D level=F<47?1.27:F<220?.85:gate?.99:eye?.9:1;
 if(F==46||F==220||F==394||F==674)level=1.61;
 vector<float> xx(W),light(W);
 for(int i=0;i<W;i++){D x=(2.*i/W-1);xx[i]=x*x;light[i]=burn*exp(-23*pow(x-band,2));}
 unsigned seed=994+F*173;
 for(int j=0;j<H;j++){
 float y=2.f*j/H-1.f,yy=y*y,scan=(j%4==0?-.023f:.0f);
 for(int i=0;i<W;i++){
 auto p=pixels+4*(j*W+i);
 float x=xx[i],u=x+yy,d=gate?x*1.53+yy*.54:u;
 float v=gate?clamp((1.06f-d)*3.3f,0.f,1.f):F<47?1-.13f*d:F<220?max(.04f,1-.55f*d):max(.12f,1-.38f*d);
 seed=seed*1664525u+1013904223u;
 float g=(float(seed>>24)-128.f)*(bw?.165f:.084f);
 float l=p[2]*.27+p[1]*.61+p[0]*.12;
 float Y=(l-105)*(F<47?1.92f:1.24f)+92;
 if(invert)Y=255-Y;
 float chroma=bw?0.f:eye?.6f:.78f;
 float k=v*level*(1+scan),a=light[i];
 float base=Y*k+g*(.21+.79*v)+8;
 p[2]=pixelByte(base+(p[2]-l)*chroma*k+((bw||gate)?0:9)*v+156*a);
 p[1]=pixelByte(base+(p[1]-l)*chroma*k+43*a);
 p[0]=pixelByte(base+(p[0]-l)*chroma*k+(F<47?4:gate?7:bw?0:-4)*v+13*a);
 }}}
void rush(){
 D zoom=1.065+.038*sin(3*t),r=.003*sin(19*t),x=0,y=0;
 if(F<47){zoom=1.04+.19*(F%5)/5.;r=.035*cos(23*t);}
 if(F>=47&&F<193){
 zoom=1.16+.36*q(2,8.14);if(F>=91&&F<115)x=126;
 }
 if(F>=193&&F<220)zoom=1.61;
 if(F>=220&&F<394){zoom=1.43+.21*sin(t*5);r=.05*cos(t*3.1);}
 if(F>=394&&F<455){zoom=1.22+.19*q(16.42,18.92);x=69;}
 if(F>=541&&F<586){zoom=1.32+q(22.54,24.43)*.29;x=-176;}
 if(F>=615&&F<675){zoom=1.06+.29*e(25.6,28.1);x=-224+115*q(25.6,28.12);y=8;r=-.018;zoom+=.24;}
 movie(F,zoom,x,y,r);
 if(F>=220&&F<394){
 D d=F-220;
 if(F>=239&&F<256)img("../paper/tool",0,(d-28)*16,2310);
 if(F>=275&&F<293)img("../friday/files",0,451-(F-275)*64,1590);
 if(F>=306&&F<324)img("../paper/request",0,(F-315)*99,1710);
 if(F>=343&&F<359)img("../paper/review",0,-602,2099);
 if(F>=377)img("../paper/thread",0,192-(F-377)*20,1651);
 }
 if(F>=455&&F<477){
 push(0,-97,1.29+.018*(F-455),-.031);img("../paper/revision",0,0,1700);end();}
 if(F>=501&&F<524){img("../friday/payto",0,255-(F-501)*29,2078);}
 if(F>=615&&F<668){
 push(-50,9,.48,-.071,.095*(1-e(27.25,27.82)));img("../paper/one",0,0,1481);end();}
 treatment();
 if(F>=47&&F<192){
 box(0,0,1920,1080,0,0x000000,.23);
 string s=F<69?"You started":F<91?"an agency":F<115?"to make":F<164?"great work.":"";
 txt(s,0,0,66,white,2,1370);
 }
 if(F>=164&&F<220){
 int n=min(24,1+(F-164)/2);
 box(0,-464,1950,160,0,0xdadddf);
 string names[]={"Inbox","Drive","Brief","Draft","Invoice","Review"};
 for(int i=0;i<n;i++){
 D d=min(342.,1880./n),x=-940+(i+.5)*d;
 if(i==n-1)box(x,-448,d,121,20,white);
 else line(x+d/2,-475,x+d/2,-414,3,0xa7a7a9);
 circle(x-d/2+39,-448,19,i%3==0?0xd15b3e:i%3==1?0x3779cf:green);
 if(d>200)txt(names[i%6],x+10,-448,40,ink,2,118);
 if(d>118)txt("×",x+d/2-30,-448,40,grey);
 }
 box(0,-386,1930,20,0,white);
 box(0,0,1920,740,0,0,.23);
 txt(to_string(n)+(n==1?" tab":" tabs"),0,0,99,white);
 }
 if(F>=220&&F<394){
 string s=F<275?"work":F<293?"paperwork.":F<343?"contracts in one drive":"invoices in another";
 if(F>220)txt(s,0,454,37,0xffc597,2,1100);}
 if(F>=394&&F<586){
 string s=F<430?"How many revisions":F<477?"are left?":F<501?"Did they pay?":F<524?"Which account?":F<552?"Another reminder.":"Another call.";
 box(0,0,1920,1080,0,0x1c0a00,.1);txt(s,0,416,49,0xffca85,0);
 }
 if(F>=615&&F<666)txt("What if one tab was enough?",0,405,52,white,2,1260,fade(27.76));
 if(F<47&&F>5&&F<13)txt("17:58",0,0,102,F<9?ink:white);
 if(F>=32&&F<46){push(0,0,.24+q(1.36,1.9)*.18,0,.77);img("../icon",0,0,400);end();}
}
void ledger(){
 box(0,0,1920,1080,0,0xf7f6f1);
 string rows[]={"INV-006","INV-008","INV-010","INV-011","INV-012","INV-013","INV-014","INV-015","INV-016","INV-017","INV-019"};
 D y=587-587*o(24.41,25.36);
 push(0,y,1+.23*e(24.61,25.64),-.016*fade(25.37));
 for(int j=0;j<11;j++){
 D v=(j-6)*179;
 bool late=j==6||j==4||j==1||j==9;
 box(0,v,2000,172,0,late?0xfff4ec:white);txt(rows[j],-535,v,51,ink,2);
 txt(j==6?"Kite Labs":j%2?"Meera Interiors":"Asha Foods",-144,v,54,ink,2);
 box(425,v,411,101,24,late?0xe64d27:0x242321);
 txt(late?"Overdue":"Paid",425,v,52,white);
 }end();treatment();
}
void payoff();
int main(int argc,char**argv){
 W=atoi(argv[1]);H=W*9/16;cs=CGColorSpaceCreateDeviceRGB();vector<unsigned char> buf(W*H*4);pixels=buf.data();
 c=CGBitmapContextCreate(pixels,W,H,8,W*4,cs,kCGImageAlphaNoneSkipFirst|kCGBitmapByteOrder32Little);
 CGContextTranslateCTM(c,W/2,H/2);CGContextScaleCTM(c,W/1920.,-W/1920.);
 CGContextSetLineCap(c,kCGLineCapRound);CGContextSetLineJoin(c,kCGLineJoinRound);
 for(F=atoi(argv[2]);F<atoi(argv[3]);F+=atoi(argv[4])){
 t=F/24.;memset(pixels,255,buf.size());
 if(F>=586&&F<615)ledger();else if(F<675)rush();else payoff();
 fwrite(pixels,1,buf.size(),stdout);if(F%120==0)fprintf(stderr,"%g s\n",t);
 }}
#include "payoff.h"
