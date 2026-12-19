#include "synth.h"
void glass(double at,int midi,double dur,double v,double pan=0){
double f=hz(midi);
voice(at,dur,v,pan,[=](double t){
double x=f*t;return exp(-4.7*t/dur)*(.75*S(x+.14*exp(-t*42)*S(3*x))+.21*S(2.002*x)+.18*S(3.99*x)*exp(-15*t)+.14*S(5.43*x)*exp(-28*t)+.23*S(x*1.002));});}
void chord(double at,int n,double dur,double v,double pan=0){
double f=hz(n);voice(at,dur,v,pan,[=](double t){
double x=t*f+.009*S(4*t);
return min(1.,t*57)*exp(-2.5*t/dur)*min(1.,(dur-t)*11)*(.52*S(x)+.39*S(x*1.005)+.27*S(.996*x)+.23*S(2*x)+.08*S(3*x));});}
void clockTick(double at,int i,double g){
double p=.28*((i%2)?1:-1);click(at,g,p,i%2?1530:1160);click(at+.016,g*.43,p,i%2?2370:2710);
voice(at,.09,g*.78,p,[=](double t){return exp(-62*t)*S((i%2?704:490)*t);});}
void swell(double at,double len,double gain){
air(at,len,gain,1,.73);
voice(at,len,gain*.17,0,[=](double t){double u=t/len;return pow(sin(M_PI*u),3)*S(82*t+120*t*u);});}
void horn(double at,int n,double d,double v,double pan){
 double f=hz(n);
 voice(at,d,v,pan,[=](double t){
 double x=f*(t-.006*(1-exp(-53*t)))+.037*S(t*5.4);
 return min(1.,t*65)*min(1.,(d-t)*24)*exp(-1.24*t)*tanh(1.4*S(x+.09*S(x*2))+.55*S(2.006*x)+.28*S(3.996*x)+.14*S(x*5.01)+.53*S(.998*x));});}
void scratch(double a,double v){
 for(int j=0;j<3;j++){
 voice(a+.091*j,.087,v,.25-j*.25,[=](double t){double x=t*(j==1?1550-15000*t:268+9520*t);return sin(M_PI*t/.087)*(.26*rnd()+.5*S(x+.3*S(3*x)));});}}
int main(){
 for(int j=0;j<2;j++){
 double x=0;voice(0,8.76,.125,j?-.71:.71,[&](double t){x+=.044*(rnd()-x);return x*(1+.54*S(t*.3));});}
 for(int i=0;i<230;i++)click(4.5+4.5*rnd(),.021+.018*rnd(),rnd()*.82,1500+710*rnd());
 swell(0,2.1,.28);scratch(.79,.16);
 for(double a:{0.,.416,.916,1.5})thump(a,.27,57);
 for(int i=0;i<4;i++){
 double a=1.94+i*1.53;int root[]={50,46,53,48};
 for(int n:{0,7,14,17})chord(a,root[i]+n,2.22,.101,.31*cos(n));
 horn(a+.33,root[i]+19,.92,.109,-.26);horn(a+.98,root[i]+17,.38,.082,.29);}
 for(int i=0;i<12;i++)clockTick(6.19+.245*i,i,.16);
 swell(7.4,1.82,.36);scratch(8.12,.29);scratch(8.54,.27);
 for(int i=0;i<28;i++){
 double a=9.166+i*.26;
 clockTick(a,i,.22);hat(a+.039,.054,.13,.31);
 if(i%3==0){thump(a,.32);click(a+.067,.24,-.31,480);}
 if(i%4==2){glass(a,76+i%7,.29,.102);clap(a,.18);}
 if(i%4==0)bass(a,38-i%3,.46);}
 for(double a:{9.16,11.46,12.75,14.29,15.71,18.96,20.875,22.55,24.41}){scratch(a,.14);air(a-.16,.34,.22,1,.85);}
 for(int j=0;j<13;j++){
 double a=j<5?16.416+j*1.875:28.125+(j-5)*1.875;
 int roots[]={38,41,36,34};int n=roots[j%4];
 for(int i=0;i<16;i++){
 double b=a+i*.1171875+(i%2?.011:0);
 if((j<5&&b>25.42)||(b>37.42&&b<38.53))continue;
 if(i==0||i==7||i==10||i==14){thump(b,i?.32:.48);bass(b+.012,n+(i==10?7:0),i?.196:.52);}
 if(i==4||i==12){clap(b,.43);thump(b,.135,166);hat(b,.092,.15,-.27);}
 if(i%2==0||i==11||i==15)hat(b,i%4?.046:.074,i==6?.27:.083,.39*cos(i));
 if(i==3||i==6||i==13)for(int m:{12,19,26,29})chord(b,n+m,.29,.077,m<20?-.3:.3);
 }}
 for(int i=0;i<7;i++)clockTick(24.5+.127*i,i,.244);
 thump(25.625,.34);swell(27.39,.74,.26);
 for(double a:{28.125,30.,33.75,38.54167,40.41667}){
 int seq[]={74,77,81,79,77,72};int steps[]={0,3,6,10,11,14};
 for(int j=0;j<6;j++){
 double b=a+steps[j]*.1171875,d=j==2?.423:j==3?.108:.213;
 horn(b,seq[j],d,.22,-.22);horn(b+.01,seq[j]-12,d,.164,.24);glass(b,seq[j]+12,d,.056);}}
 for(double a:{29.34,30.12,30.42,30.75,31.08,31.66,32.25,32.625,33.2,33.875,34.29,35.66,36.125,36.42,37.625,38.54,40.15}){click(a,.25);drop(a,440+122*cos(8*a),.143);}
 for(double a:{16.14,19.26,23.16,29.56,32.1,32.56,35.69,37.84})scratch(a,.24);
 for(int j=0;j<3;j++){double a=35.666+j*.38;thump(a,.43);air(a-.1,.37,.24,1,.81);}
 clap(37.625,.59);thump(38.54,.53);bass(42.18,38,.8);horn(42.18,74,.71,.22,0);
for(int i=0;i<43*R;i++){
if(i>9000){l[i]+=.108*r[i-9000];r[i]+=.108*l[i-9000];}
double a=.84*min(1.,(43*R-i)/23000.);float x[]={float(a*tanh(l[i]*1.9)),float(a*tanh(r[i]*1.9))};fwrite(x,4,2,stdout);}}
