#include <cmath>
#include <algorithm>
#include <cstdio>
#include <random>
using namespace std;
const int R=48000,N=R*102;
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
