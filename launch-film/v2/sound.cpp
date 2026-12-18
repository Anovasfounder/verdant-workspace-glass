#include <cmath>
#include <algorithm>
#include <cstdio>
#include <random>
using namespace std;
const int R=48000,N=R*24;
const double tau=2*M_PI;
double l[N],r[N];mt19937 gen(80);
double rnd(){return gen()/2147483648.-1;}
double hz(int note){return 440*pow(2.,(note-69)/12.);}
double S(double a){return sin(tau*a);}
void add(int i,double v,double p){if(i>=0&&i<N){l[i]+=v*sqrt(1-p);r[i]+=v*sqrt(1+p);}}
template<class F>void voice(double at,double duration,double gain,double p,F fn){
for(int i=0;i<duration*R;i++){double t=i/double(R);add(round(at*R)+i,gain*min({1.,t*1800,(duration-t)*100})*fn(t),p);}}
void note(double at,int n,double len,double vol,double p=0){
double h=hz(n);voice(at,len,vol,p,[=](double t){return (S(t*h+.12*S(2*t*h)*exp(-18*t))+.32*S(t*h*2.003)*exp(-6*t)+.21*S(t*h*4.02)*exp(-19*t))*exp(-4*t/len)*min(1.,t*250);});}
void thump(double at,double v,double f=48){voice(at,.55,v,0,[=](double t){return exp(-10*t)*(S(f*t+3.6*(1-exp(-57*t)))+.17*S(2*f*t)*exp(-4*t)+.14*rnd()*exp(-270*t));});}
void click(double at,double v,double p=0,double f=1450){double a=0;voice(at,.055,v,p,[&](double t){a+=.61*(rnd()-a);return exp(-110*t)*(a+S(f*t)*.52+S(f*1.64*t)*.42);});}
void drop(double at,double f,double v,double p=0){voice(at,.21,v,p,[=](double t){return exp(-26*t)*(S(f*t*(.59+6*t))+.17*S(f*t*2.07));});}
void air(double at,double len,double gain,double pan=1,double f=1){
double a=0,b=0,prev=0;
for(int i=0;i<len*R;i++){double u=i/(len*R),h=pow(sin(M_PI*u),3),noise=rnd();a+=(noise-a)*(.019+.14*h)*f;b+=(a-b)*.022;prev+=(b-prev)*.004;
add(int(R*at)+i,gain*(.58+.14*cos(at*2))*h*((a-b)*.8+(b-prev)*1.4),pan*(u*1.6-.8));}}
void clap(double at,double g){for(int j=0;j<3;j++){double a=0;voice(at+.009*j,.18,g,j*.24-.24,[&](double t){double x=rnd();a+=(x-a)*.24;return (a-.14*x)*exp(-(j==2?25:126)*t);});}}
void hat(double at,double vol,double len,double p){double a=0;voice(at,len,vol,p,[&](double t){double x=rnd(),v=x-a;a=x;return v*exp(-6*t/len);});}
void bass(double at,int n,double len){double f=hz(n);voice(at,len,.205,0,[=](double t){return (S(f*t)+.38*S(2*f*t)+.14*S(3*f*t))*min(1.,t*63)*min(1.,(len-t)*13)*exp(-1.4*t);});}
void keys(double at,int n,double dur,double gain,double pan){
double f=hz(n);
voice(at,dur,gain,pan,[=](double t){
double phase=t*f+.07*S(t*4)*t;
return (.58*S(phase+.23*exp(-7*t)*S(phase*2))+.4*S(phase*1.004)+.22*S(2.002*phase)+.09*S(phase*3.01))*min(t*145.,1.)*exp(-2.7*t/dur)*min(1.,(dur-t)*13);});}
void lead(double at,int n,double dur,double gain){
double f=hz(n);
voice(at,dur,gain,0,[=](double t){double z=f*t+.014*S(5*t)-.078*(1-exp(-75*t));
return (S(z)+.28*S(z*2)+.1*S(z*3))*min(1.,t*75)*exp(-2.9*t/dur);});
note(at+.375,n,.45,gain*.21,-.55);note(at+.75,n,.4,gain*.1,.52);}
int main(){
int roots[]={38,40,37,42};
int ch[][5]={{54,57,61,64,69},{56,59,62,66,71},{52,56,59,63,68},{52,57,61,68,73}};
int melody[][6]={{81,78,76,73,76,78},{83,80,78,76,71,76},{80,76,75,73,71,68},{78,76,73,69,73,76}};
for(int j=0;j<12;j++){
int k=j%4;if(j==11)k=0;
double b=j*2;
for(int i=0;i<5;i++){
keys(b+.013*i,ch[k][i],1.88,.072,(i-2)*.28);
if(j==11)continue;
keys(b+.759+i*.009,ch[k][i],.48,.061,(i-2)*.3);
if(j!=7)keys(b+1.384+i*.008,ch[k][i],.52,.06,(i-2)*-.25);
}
if(j==11)break;
for(int m=0;m<16;m++){
double at=b+m*.125;if((at>=14.5&&at<15.5)||(at>=2.78&&at<3.5)||(at>=20.55&&at<21.1))continue;
if(m==0||m==8||m==11||(j%2&&m==6))thump(at,.41,56);
if(m%4==2||m==15||m==7)hat(at,m%4==2?.077:.04,m%4==2?.12:.05,.45*S(at));
if(m==4||m==12){clap(at,.32);click(at,.13,.18,940);thump(at,.11,184);}
if(m==0||m==6||m==10||m==14){bass(at+.014,roots[k]+(m==10?12:0),m?.225:.52);keys(at+.032,roots[k]+12,.28,.085,0);}
if(m==2||m==5||m==8||m==11||m==13||m==15){
int i=m==2?0:m==5?1:m==8?2:m==11?3:m==13?4:5;
if((j%2==0||i<3)&&j!=7)lead(at,melody[k][i],i==2?.59:.42,.129);}
}}
click(.04,.22);air(.18,.66,.35);drop(.67,670,.18);
for(int i=0;i<4;i++){double a=.92+i*.31;click(a+.025,.22,i%2?.53:-.53,1210+i*110);drop(a+.07,345+90*i,.26,i%2?.42:-.42);}
air(2.48,.92,.78,-1);air(3.21,1.01,.38,1,1.35);thump(3.46,.35);
for(int i=0;i<4;i++)click(3.94+.156*i,.135,.2,1240+185*i);
air(5.81,1.12,.65);thump(6.76,.34,51);drop(6.84,548,.21);
air(8.27,.83,.53,-1);click(8.71,.22);air(9.19,.89,.22);air(10.44,.88,.65,1,.71);air(11.34,.61,.48);
click(12.54,.42,0,780);click(12.61,.27,.1,1330);drop(12.74,642,.23);air(12.51,.45,.31);
air(13.52,.94,.53,-1);click(14.5,.36,0,720);
for(int i=0;i<13;i++){double u=i/13.;click(14.52+.85*(1-pow(1-u,1.61)),.11+.09*u,.14,860+1730*u);}
voice(14.5,.88,.112,0,[](double t){return (S(230*t+212*t*t)+.27*S(460*t+424*t*t))*t;});
air(15.28,.29,.59,-.4);thump(15.48,.87,48);clap(15.483,.52);click(15.48,.53,0,530);
for(int i=0;i<4;i++)note(15.54+i*.086,((int[]){73,76,81,85})[i],1.2,.19,-.42+.28*i);
air(15.7,.81,.29,-1);air(17.23,.84,.58);drop(17.86,609,.22);
for(int i=0;i<3;i++)click(18.52+i*.18,.13,.15,940+220*i);
air(20.3,.91,.64,-1);drop(21.05,565,.27);air(21.49,.71,.39);
thump(22,.45);bass(22,38,.79);
for(int i=0;i<4;i++)note(21.72+i*.15,((int[]){69,76,78,81})[i],1.67,.185,-.46+.3*i);
note(22.32,88,1.34,.12);
for(int i=0;i<N;i++){
if(i>9000){l[i]+=.104*r[i-9000];r[i]+=.104*l[i-9000];}
if(i>13717){l[i]+=.052*r[i-13717];r[i]+=.052*l[i-13717];}
double a=.86*min(1.,(N-i)/27000.);float x[]={float(a*tanh(l[i]*1.89)),float(a*tanh(r[i]*1.89))};fwrite(x,4,2,stdout);}
}
