int red=0xe8482e,blue=0x3361e9,stone=0xeff0f2;
void plain(string s,D x,D y,D sz,int k=0x141516,int style=0,D lim=1700){say(s,x,y,sz,-2,k,style,lim,0);}
void mask(D w,D h,D r=0){path(0,0,w,h,r);CGContextClip(c);}
void reveal(string s,D x,D y,D sz,D at,int k=0x141516,D lim=1550,int style=0){
 D p=ispring(at,.64);if(t<at)return;
 push(x,y,1,0,o(at,at+.25));mask(lim+60,sz*1.52);
 plain(s,0,sz*1.3*(1-p),sz,k,style,lim);end();}
void cross(D x,D y,D r,int k){
 line(x-r,y-r,x+r,y+r,3,k);line(x+r,y-r,x-r,y+r,3,k);}
void clockFace(){
 D enter=e(.37,.99),f=e(1.62,2.21),s=cspring(-.23,.86);
 push(0,-35*f,(1-.66*f),0,1-f);
 D w=524+91*enter;
 if(enter>0){push(0,0,spring(.37,.76));surface(w,424,92);end();}
 push(0,-110*enter,(1-.665*enter)*s);
 say("Friday",0,0,198,-.13,red,0,788,.041);end();
 reveal("5:58",0,39,174,.67,ink,495);
 if(t>.99)plain("PM",0,159,32,grey,3);
 end();}
void message(){
 D a=cspring(1.88,.72),z=e(4.37,4.87);
 push(0,0,(1-.12*z)*a,0,life(1.88,4.89));
 D b=e(2.65,3.27);
 surface(562+782*b,231,110);
 circle(-190-387*b,0,69,0xd5e5ff);
 plain("AM",-190-387*b,0,54,0x254fb3);
 if(t<3.08)for(int j=0;j<3;j++)circle(61+55*j,-17*sin(11*t-j),13,grey,fade(3.07));
 say("Has Kite Labs paid us?",55,0,91,2.92,ink,0,1035,.016);
 say("Quick question",0,-204,52,2.14,muted,2,707,.025);
 end();}
void tabs(){
 D a=e(6.15,6.9),b=e(9.21,10.11);
 grid(a*(1-b)*.81);
 if(t<6.9){
 push(0,0,1-.62*a,0,1-a);
 say("One small",0,-99,156,4.85);say("agency.",0,84,189,5.17,ink,0,1120,.031);end();}
 if(t>6.18){
 string fields[]={"Contract","Docs","Mail","Tasks","Invoices","Drive","Calendar","Team","Files","Payouts","Online store","Chat","Invoice 14","Calls","Work","Receipts","Bank","Revision 2","Brief","Meeting","Client","Proposal","Estimate","Review"};
 int colors[]={red,blue,green,0xe89221};
 for(int j=0;j<24;j++){
 D at=6.19+j*.047,k=ispring(at,.62),r=e(9.09+.012*(23-j),9.68+.012*(23-j));if(k<=0||r>=1)continue;
 D col=j%6-2.5,row=j/6-1.5;
 D x=col*283*(1-r),y=row*133*(1-r);
 push(x*k,y*k+82*(1-k),k*(1-.5*r),col*.028*(1-k),o(at,at+.16)*(1-r));
 surface(261,111,26,1,.5);circle(-97,0,10,colors[j%4]);plain(fields[j],-2,0,29,ink,2,150);cross(100,0,6,grey);end();}
 if(t<9.9){
 push(0,0,1,0,1-b);
 say("24 tabs.",0,-374,99,6.41,ink,0,1330,.047);
 say("Still guessing.",0,382,89,8.11,red,0,1470,.032);end();}
 }}
void sheet(string name,string sub,int tone,D at,D x,D y,D rot,D a){
 D k=cspring(at,.76);if(k<.01)return;
 push(x*k,y+184*(1-k),k,rot,a*o(at,at+.36));
 surface(493,602,38);box(-151,-207,92,49,12,tone);
 plain("PDF",-151,-207,25,white,3);plain(name,0,-88,74,ink,0,380);
 for(int i=0;i<5;i++)box(i==4?-65:0,20+i*36,i==4?248:378,11,5,0xe5e7e9);
 plain(sub,0,228,41,tone,2);end();}
void folder(){
 D p=e(11.56,12.47),exit=e(13.56,14.34);
 D x=432*p;
 sheet("Invoice","In my inbox",red,9.65,-x-368*exit,0,-.079*p-.49*exit,1-exit);
 sheet("Contract","In another drive",blue,11.67,x+368*exit,0,.079*p+.49*exit,1-exit);
 if(t>12&&t<14.18){
 push(0,0,ispring(12.11,.78),0,1-exit);
 for(int i=-2;i<=2;i++)circle(51*i,0,7,grey);end();}
}
void revisions(){
 D z=e(15.89,16.74);
 string s[]={"Final.pdf","Final_v2.pdf","Final_v2_FINAL.pdf"};
 for(int j=0;j<3;j++){
 D start=13.92+j*.255,k=cspring(start,.57),y=-134+j*153;
 if(k<=0)continue;
 push(0,y+85*(1-k),k*(1-.59*z),0,life(start,16.55));
 surface(835,127,31,1,.65);box(-331,0,89,54,13,red);plain("PDF",-331,0,28,white,3);plain(s[j],21,0,52,ink,2,542);end();}
 say("Last revision?",0,-361,108,14.28,ink,0,1600,.024,1-z);
 }
void bank(){
 D a=life(16.22,18.68),b=e(17.94,18.68);
 push(0,0,1-.55*b,0,a);
 say("Which account?",0,-276,104,16.33);
 for(int i=0;i<2;i++){
 D dir=i?1:-1,k=cspring(16.53+i*.163);
 push(dir*341*k,67,k,dir*.077);
 box(0,0,566,336,42,i?0x202329:0xe5ebf3);
 box(-192,-78,76,58,12,i?0xffdb91:0xc5a467);
 plain(i?"••••    0412":"••••    7780",0,67,60,i?white:ink,2);
 end();}end();}
void chase(){
 D b=e(19.54,20.35),f=e(21.66,22.49);
 if(t<20.46)for(int i=0;i<2;i++){
 D at=18.26+i*.42,k=cspring(at,.66);
 if(k<=0)continue;
 push((i?1:-1)*111*(1-b),(i?1:-1)*99*(1-b),k*(1-.75*b),0,1-b);
 box(0,0,i?865:745,156,78,0xf2f3f4);
 plain(i?"Any update on the payment?":"Just following up.",0,0,52,ink,2);
 end();}
 if(t>=19.71){
 D k=ispring(19.69,.72);
 push(0,0,1-.51*f,0,1-f);
 say("Call again?",0,-155,139,19.97,ink,0,1300,.025);
 push(0,108,k,.084*sin(36*t)*(1-e(21.06,21.46)));
 circle(0,0,113,red);push(0,0,1,-.78);col(white);CGContextSetLineWidth(c,23);CGContextAddArc(c,0,-50,69,.22*pi,.78*pi,false);CGContextStrokePath(c);for(int h:{-1,1}){push(57*h,-4,1,-.46*h);box(0,0,39,55,12,white);end();}end();end();
 D g=q(20.02,21.72);
 for(int j=0;j<2;j++){
 D u=fmod(2*g+j*.5,1.),d=224+182*u;
 edge(0,108,d,d,d/2,red,(1-u)*.48*fade(21.66),4);}
 end();}}
void resetScene(){
 if(t<24.56){
 D a=e(23.56,24.46);
 push(0,0,1-.56*a,0,1-a);
 reveal("There’s a",0,-94,115,22.2);
 reveal("better way.",0,59,168,22.45,green);end();}
 if(t>=23.82){
 D p=e(23.82,24.64),f=e(24.92,25.37);
 push(0,0,1.67-.67*p-.38*f,0,o(23.82,24.18)*(1-f));
 img("../lockup-dark",0,0,795);end();}}
#include "solution.h"
void body(){
 if(t<2.21)clockFace();if(t>1.88&&t<5.06)message();if(t>=4.84&&t<10.12)tabs();
 if(t>=9.65&&t<14.36)folder();if(t>=13.92&&t<16.77)revisions();if(t>=16.22&&t<18.68)bank();
 if(t>=18.26&&t<22.5)chase();if(t>=22.17&&t<25.86)resetScene();if(t>=25.35)solution();}
