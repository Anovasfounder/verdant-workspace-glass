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
int main(){
for(int j=0;j<8;j++){
double at=5.25+j*2;
if(j==5)continue;
int root=((int[]){62,61,59,57})[j%4];
for(int k=0;k<3;k++){int n=root+((int[]){0,7,14})[k];note(at+.015*k,n,.46,.055,(k-1)*.65);note(at+.373+.013*k,n,.32,.032,(1-k)*.6);}
}
int chords[][5]={{50,57,61,64,69},{49,56,59,64,68},{47,54,57,61,66},{45,52,56,59,64}};
int roots[]={38,37,35,33};
for(int j=0;j<12;j++){
int k=j%4;double base=.5+2*j;
if(j==2||j==7||j==11)k=0;
for(int m=0;m<5;m++){
int n=chords[k][m];double f=hz(n);
double len=j==1?1.55:j==6?1.74:j==10?.72:2.04;
voice(base+.009*m,len,.032,(m-2)*.32,[=](double t){return (S(f*t)+.6*S(1.003*f*t)+.13*S(2*f*t))*min(1.,t*8)*min(1.,(len-t)*3.8)*(.76-.24*cos(tau*t*2));});}
if(j==11)break;
for(int m=0;m<16;m++){
double at=base+m*.125;if((at>3.95&&at<4.5)||(at>14.48&&at<15.7)||at>21)continue;
if(m==0||m==6||m==10||m==14)bass(at+.026,roots[k]+(m==10?12:0),m==0?.52:.217);
if(m==0||m==8||(m==6&&j%2)||(m==11&&j%3))thump(at,.33);
if(m==4||m==12){clap(at,.225);click(at,.11,-.2,710);}
if(m%4==2||m==13||m==15)hat(at,(m%4==2?.057:.028),m%4==2?.137:.046,.36*S(at*.39));
if((m==2||m==5||m==9||m==14)&&j>=2&&j!=7){
int idx=(j+m*2)%5;note(at,chords[k][idx]+12,.52,.083,.52*S(at));}
}
}
thump(0,.51,64);click(.02,.26);drop(.31,660,.3,.16);air(.42,.43,.45);
for(int i=0;i<16;i++){double at=.88+i*.117-max(0,i-7)*.052;
click(at,.2,.62*cos(.8*i),900+i*83);air(at-.063,.16,.31,.6*cos(.9*i),1.45);
if(i%2==0)drop(at+.02,380+38*i,.11,.4*sin(i));}
for(int i=0;i<4;i++){double at=2.51+.24*i;drop(at,520+i*92,.29,i%2?.45:-.45);note(at+.03,76+i*2,.28,.08);}
air(3.38,1,.74,-1);voice(3.55,.79,.125,0,[](double t){return S(t*69+110*t*t)*t;});
thump(4.49,.53);note(4.5,81,1,.14);note(4.53,88,.8,.09,.45);
air(5.17,.74,.67);drop(5.73,491,.25);click(6.45,.31);click(6.52,.29,.16,825);note(6.54,83,.5,.13);
air(6.73,.72,.85,1,.68);air(7.38,.85,.69,1,1.3);air(8.44,.93,.81,1,.68);
for(int i=0;i<12;i++)click(7.53+i*.041,.059,-.68+.093*i,1120+i*130);
thump(9.33,.51,55);drop(9.48,382,.24);air(9.6,.79,.44,-1);note(10,76,.84,.11);
air(11.33,1.06,.29);air(12.54,1.12,.79,-1,.68);thump(13.48,.4);air(13.62,.74,.38);click(14.48,.39,0,827);
for(int i=0;i<13;i++){double u=i/13.;click(14.5+.9*(1-pow(1-u,1.5)),.12+.08*u,.18,900+1900*u);}
voice(14.5,.895,.115,0,[](double t){return (S(221*t+209*t*t)+.24*S(442*t+418*t*t))*t;});
air(15.41,.25,.82,-.5);thump(15.59,.88,45);clap(15.594,.48);click(15.596,.49,0,528);drop(15.665,524,.24);
for(int i=0;i<4;i++)note(15.67+i*.079,((int[]){74,81,85,88})[i],1.18,.144,-.45+.3*i);
air(16.51,1.03,.62);air(17.49,.57,.64,-1);drop(17.91,590,.18);
air(18.78,.61,.55);click(19.39,.25);drop(19.74,570,.35);air(20.67,.71,.67);
thump(21.17,.6);drop(21.19,489,.27);air(21.49,.69,.53);
for(int i=0;i<4;i++)note(21.36+i*.157,((int[]){69,76,81,85})[i],1.18,.17,-.45+.3*i);
note(22.25,88,1.5,.13);note(22.26,76,1.62,.13);drop(22.26,750,.18);
for(int i=0;i<N;i++){if(i>9000){l[i]+=.106*r[i-9000];r[i]+=.096*l[i-9000];}if(i>13717){l[i]+=.057*r[i-13717];r[i]+=.057*l[i-13717];}
double amp=.89*min(1.,(N-i)/24000.);float x[]={float(amp*tanh(l[i]*1.43)),float(amp*tanh(r[i]*1.43))};fwrite(x,4,2,stdout);}
}
