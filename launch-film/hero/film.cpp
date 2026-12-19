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
 img("../lee/voice-cut/block",0,0,w);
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
 auto name="../lee/bento/word"+to_string(id);
 D w=CGImageGetWidth(load(name))*k;
 D b=spring(at,.54);
 push(x+(offsetX[id]-40)*k+w*.5,y+size*.66*(1-b),.78+.22*b,.08*(1-b),fade*o(at,at+.18));
 img(name,0,0,w);end();}
 x+=adv[id]*k; at+=step;
 }}
int navy=0x102338,teal=0x02634f;
unsigned char logo[71*62*4];
void text(string s,D x,D y,D size,int color,D start=-1,D step=.021,D opacity=1,bool serif=false,D limit=1750){
 if(opacity<=0||t<start)return;
 static map<pair<string,bool>,CTLineRef> lines;
 auto &l=lines[{s,serif}];
 if(!l){
 auto font=CTFontCreateWithName(serif?CFSTR("Georgia-Italic"):CFSTR("HelveticaNeue-Medium"),100,NULL);
 auto str=CFStringCreateWithCString(0,s.c_str(),kCFStringEncodingUTF8);
 double track=serif?-3.:-3.1;
 auto num=CFNumberCreate(0,kCFNumberDoubleType,&track);
 const void *k[]={kCTFontAttributeName,kCTKernAttributeName,kCTForegroundColorFromContextAttributeName},*v[]={font,num,kCFBooleanTrue};
 auto dict=CFDictionaryCreate(0,k,v,3,&kCFTypeDictionaryKeyCallBacks,&kCFTypeDictionaryValueCallBacks);
 auto attr=CFAttributedStringCreate(0,str,dict);
 l=CTLineCreateWithAttributedString(attr);CFRelease(font);CFRelease(dict);CFRelease(attr);CFRelease(num);CFRelease(str);}
 D width=CTLineGetTypographicBounds(l,0,0,0);
 push(x,y,min(size/100.,limit/width));
 CGContextScaleCTM(c,1,-1);CGContextSetTextMatrix(c,CGAffineTransformIdentity);
 auto runs=CTLineGetGlyphRuns(l);int idx=0;
 for(int r=0;r<CFArrayGetCount(runs);r++){
 auto run=(CTRunRef)CFArrayGetValueAtIndex(runs,r);
 auto f=(CTFontRef)CFDictionaryGetValue(CTRunGetAttributes(run),kCTFontAttributeName);
 for(int j=0;j<CTRunGetGlyphCount(run);j++,idx++){
 D at=start+idx*step;if(t<at)continue;
 CGGlyph glyph;CGPoint p;CTRunGetGlyphs(run,{j,1},&glyph);CTRunGetPositions(run,{j,1},&p);
 D a=spring(at,.46);
 p.x-=width/2;p.y+=-34-53*(1-a);
 col(color,opacity*o(at,at+.16));CTFontDrawGlyphs(f,&glyph,&p,1,c);
 }}end();
}
void track(D y,D start,D dur,int tint,D alpha,D amplitude=80){
 D b=q(start,start+dur),x=0,Y=0;
 for(int i=0;i<=100*b;i++){
 D u=i/100.,xx=-1000+2000*u,yy=y+amplitude*sin(7*u+t*.86)*sin(pi*u);
 if(i)line(x,Y,xx,yy,3,tint,alpha);
 if(i%20==0)circle(xx,yy,7,tint,alpha);
 x=xx;Y=yy;}
 circle(x,Y,10,tint,alpha);
}
void key(string n,D x,D y,D size,D angle=0,D opacity=1){
 if(size<2||opacity<.005)return;
 push(x,y,size/200,angle,opacity);glassKey(261,opacity);img("glyph-"+n,0,0,144);end();
}
void frame(string n,D x,D y,D w,D h,D fx,D fy,D zoom,D angle=0,D a=1){
 if(w<5||h<5||a<=0)return;
 push(x,y,1,angle,a);
 img("../v3/rim",0,0,(w+31)*1768/1640,(h+31)*1058/930);
 path(0,0,w,h,min(41.,w/5));CGContextClip(c);
 box(0,0,w,h,0,white);
 auto im=load(n);
 D ratio=D(CGImageGetHeight(im))/CGImageGetWidth(im);
 D dw=max(w,h/ratio)*zoom,dh=dw*ratio;
 img(n,clamp((.5-fx)*dw,(w-dw)*.5,(dw-w)*.5),clamp((.5-fy)*dh,(h-dh)*.5,(dh-h)*.5),dw,dh);
 end();
}
void particles(D p,D size,D fade){
 for(int y=0;y<62;y++)for(int x=0;x<71;x++){
 auto rgb=logo+(y*71+x)*4;if(rgb[3]<110)continue;
 D a=x*33.33+y*29.75,u=1-p;
 D xx=(x-35)*size+u*1050*sin(a+t*.4),yy=(y-31)*size+u*660*cos(2*a-t*.39);
 box(xx,yy,size*.81,size*.81,1,0xbaffdf,fade*(.68+.29*sin(a+t*4)));}}
void photo(string name,D w,D y=0,D opacity=1){push(0,y,1,0,opacity);img(name,0,0,w);end();}
void intro(){
 if(t<4.49){
 D scatter=e(1.12,1.96),rush=e(3.42,4.47);
 for(int i=-18;i<=18;i++){
 D u=i*54+fmod(t*30,54.);line(u,-540,u,540,1,white,.05);line(-960,u,960,u,1,white,.05);}
 track(198,.02,1.35,mint,.58,35);
 if(t<1.96){particles(spring(0,.92)*(1-scatter),5+scatter*15,1-scatter);
 text("One new client.",0,301,109,white,.13,.038,1-scatter);}
 string names[]={"wallet","calendar","folder","chat","documents","todo","megaphone","analytics"};
 for(int i=0;i<8;i++){
 D p=spring(1.21+i*.114,.72),th=i*pi*.25+.21*t+1.25*rush;
 D v=p*(1+1.5*rush);
 key(names[i],747*cos(th)*v,393*sin(th)*v,171*p,-.19*cos(th),1-rush);}
 text("Where did my",0,-94,120,white,1.94,.031,1-rush);
 text("day go?",0,63,167,mint,2.77,.055,1-rush,true);
 for(int i=0;i<60;i++){
 D th=i*pi/30+2*rush,R=526-63*scatter+300*rush;
 line(cos(th)*R,sin(th)*R,cos(th)*(R-(i%5?9:25)),sin(th)*(R-(i%5?9:25)),3,white,.26*scatter);}
 }
 if(t>3.82&&t<6.25){
 D a=e(3.82,4.47),b=e(5.48,6.21);
 photo("sun",2360-310*e(3.8,6.3),-48,a);
 box(0,0,1920,1080,0,0x111e34,.27*a);
 text("Take a breath.",0,-110,152,white,4.31,.033,1-b,true);
 }
 if(t>5.56){
 D p=e(5.56,6.18),f=e(7.36,7.93);
 for(int j=0;j<16;j++)for(int i=0;i<28;i++){
 D a=e(5.55+.29*abs(i-13.5)/14+.06*cos(i*91+j*7),5.85+.29*abs(i-13.5)/14+.06*cos(i*91+j*7));
 if(a>0&&p<1)box((i-13.5)*70,(j-7.5)*70,71*a,71*a,0,0xeff7ff);}
 if(t<6.18){push(0,0,1,0,e(5.92,6.17));img("day",0,0,1920,1080);end();}
 push(0,-75-165*f,spring(5.89,.76)*(1-.56*f),0,1-f);
 img("../lockup-dark",0,0,802);end();
 text("Your studio, in one place.",0,130,62,teal,6.32,.019,1-f,true);
 if(t>6.76){
 D a=e(6.76,7.84);
 frame("dash",0,871-382*a,1320,610,.57,.26,1.22,-.045*(1-a),a*(1-f));}
 }}
D bump(D s){return e(s-.22,s+.29)+.046*sin(pi*q(s+.29,s+.61));}
void head(string title,string sub,D at,D until){
 D fade=1-e(until-.29,until+.02);
 text(title,0,-365,105,navy,at,.021,fade,false,1660);
 text(sub,0,-245,44,teal,at+.24,.008,fade,false,1690);
}
void handset(string n,D x,D y,D w,D ang=0,D opacity=1){
 if(w<5)return;
 push(x,y,w/400,ang,opacity);
 box(0,16,445,911,74,navy,.1);
 box(0,0,425,894,68,0x172337);
 edge(0,0,428,897,70,white,.92,6);edge(0,0,418,887,66,0x9cb1ce,.83,4);
 path(0,0,400,866,58);CGContextClip(c);img(n,0,0,400,866);end();
}
void label(string s,D x,D y,D start,D width=336){
 D a=spring(start,.46);if(a<.01)return;
 push(x,y,a);box(0,0,width,80,40,navy,.95);text(s,0,-1,39,white,start,.009,1,false,width-36);end();
}
void row(string one,string two,string three,D t1,D t2,D t3,D last,D zoom=1.22){
 D slide=bump(t2)+bump(t3),out=e(last-.36,last+.06);
 string names[]={one,two,three};
 for(int j=0;j<3;j++){
 D enter=spring(t1+.04*j,.84),v=j-slide,amt=min(1.,abs(v)),sz=(1-amt*.23)*(.86+.14*enter);
 D x=v*1190,y=150+74*amt+550*(1-enter)+585*out;
 if(abs(x)<1630)frame(names[j],x,y,1310*sz,608*sz,.594,.405+.026*sin(3*t),zoom+.05*cos(t*4),v*.061,o(t1,t1+.34)*(1-out));
 }}
void sell(){
 if(t<11.54){
 track(180,7.7,.54,teal,.39,93);
 head("From leads to clients","Content  /  Ads  /  Goals  /  Playbook  /  Resources  /  Public page  /  Reviews  /  Referrals",7.74,11.31);
 row("Marketing","Leads","Clients",7.7,9.08,10.19,11.4);
 string a[]={"Marketing","Lead pipeline","Client profiles"};
 for(int j=0;j<3;j++){
 D start=((D[]){7.95,9.17,10.29})[j],stop=((D[]){9.03,10.15,11.29})[j];
 if(t>=start&&t<stop)label(a[j],0,444,start);
 }}
 if(t>11.11&&t<14.68){
 D a=spring(11.12,.78),z=bump(12.68),f=e(14.04,14.57);
 push(0,0,1,0,1-f);
 head("Get it in writing","Proposals  /  Quotes  /  Contracts  /  NDAs  /  Signatures",11.17,14.49);
 frame("Tools",-282-1320*z,157+768*(1-a),1040,581,.548,.47,1.38,-.028+.028*z,o(11.12,11.42));
 frame("DocScreen",840-1090*z,149+799*(1-a),1040,599,.589,.427,1.34,.038*(1-z),o(11.12,11.53));
 handset("sign",1321-664*z,167,302,.095*(1-z));
 if(t<12.74)label("Document tools",-302,449,11.56,400);
 else label("Documents",-294,449,12.76);
 end();}
 if(t>=14.08&&t<18.29){
 D p=e(14.08,14.61),k=e(15.18,16.23),out=e(17.66,18.26);
 push(0,0,1,0,p*(1-out));
 photo("back",2110-136*k,-8);photo("front",2210-230*k,21);
 box(0,0,1920,1080,0,0x0e2854,.23);
 end();
 if(t<14.66){push(0,0,1,0,1-p);box(0,0,1920,1080,0,white,.2);end();}
 if(t>14.29){
 D scale=spring(14.31,.77);
 push(-585*scale,48+60*(1-scale),scale,-.068*(1-scale),o(14.32,14.66)*(1-out));
 box(0,0,578,697,58,white,.3);
 path(0,0,562,681,52);CGContextClip(c);img("door",0,0,685);end();
 push(-267,32,1,0,1-out);
 handset("link",0,850*(1-k),354*k,.073*(1-k));end();
 text("One private link.",351,-169,105,white,14.62,.027,1-out,false,912);
 text("Your client portal",359,-34,83,white,15.2,.022,1-out,true,891);
 text("Your logo   /   Welcome kit",367,122,47,white,15.91,.012,1-out);
 text("4-digit device approval",367,195,47,white,16.32,.013,1-out);
 }}
}
void deliver(){
 if(t>17.85&&t<21.58){
 head("Bring everyone in","Encrypted chat  /  Meeting scheduler  /  Team roles, access & view-as",17.88,21.41);
 D y=142+683*(1-spring(17.92,.8))+650*e(21.06,21.55),a=bump(19),b=bump(20.11);
 frame("Chats",-172-1100*a-660*b,y,1165,625,.594,.523,1.37,-.026*(1-a));
 handset("phone",559-1144*a-660*b,y+24,304,.049-.093*a);
 frame("Meetings",1316-1055*a-1357*b,y,1040,635,.8,.655,1.79,.018*(1-b));
 frame("Team",2185-598*a-1575*b,y,1350,642,.59,.479,1.285,.032*(1-b));
 if(t>19.1&&t<20.19)label("Meetings",263,451,19.1);
 if(t>20.19&&t<21.28)label("Team",0,451,20.19,246);
 }
 if(t>=21.22&&t<25.6){
 D a=e(21.2,21.7),b=bump(22.65),d=e(23.56,24.15),f=e(24.97,25.57);
 head("Projects, from brief to approval","Stages  /  Milestones  /  Files  /  Revisions  /  Delivery",21.27,25.31);
 D y=150+630*(1-a)+692*f;
 frame("Projects",-204-1420*b,y,1150,602,.575,.532,1.32,-.027*(1-b));
 frame("../v2/project",908-1359*b,y,922,619,.46,.46,1.59,.03*(1-b));
 frame(d>.56?"../v2/approved":"../v2/review",1592-1124*b,y,807+73*d,611,.502,.524,1.94,.029*(1-d));
 if(t>23.64){
 D k=spring(24.02,.65);
 if(k>0){push(687,y+114,k);circle(0,0,88,teal);edge(0,0,172,172,86,white,.85,4);tick(0,0,77,white);end();}}
 if(t<22.6)label("Projects",-178,y+286,21.77);
 else label("Client review",454,y+280,22.93);
 }
 if(t>25.13&&t<29.47){
 D a=spring(25.14,.85),b=bump(26.6),d=e(28.86,29.4);
 head("Know what's been paid","GST invoices  /  UPI & bank transfer  /  Receipts  /  Overdue reminders",25.21,29.19);
 D y=150+805*(1-a)+621*d;
 frame("Requestpayment",-250-1341*b,y,899,620,.5,.515,1.87,.026*(1-b));
 handset("pay",484-1145*b,y+24,305,.052-.11*b);
 frame("Invoices",1550-1299*b,y,1143,633,.58,.42,1.24+.12*e(27.04,28.76),.045*(1-b));
 if(t<26.61)label("Request payment",-250,y+294,25.64,433);
 else label("Money",251,y+294,26.95,252);
 }
}
#include "ending.h"
void scene(){if(t>=7.7&&t<18.29)sell();if(t>17.85&&t<29.47)deliver();if(t>=29.28)ending();}
#include "main.h"
