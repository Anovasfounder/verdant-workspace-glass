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
int main(){
for(int i=0;i<45;i++){
 double at=.33+i*.48;clockTick(at,i,.105+(i%4==0?.079:0));
 if(i%4==0)chord(at,45-(i/4)%3*2,2.03,.109);
 if(i>=11&&i%2==0){keys(at,((int[]){76,72,71,69,65,71})[(i/2)%6],.36,.095,.27*cos(i));thump(at,.153,65);}}
drop(.56,490,.26);glass(.88,69,1.07,.18);drop(2.04,405,.25);drop(3.03,725,.22);click(3.04,.13);
for(int i=0;i<24;i++){click(6.25+.047*i,.145,(i%6-2.5)*.23,753+55*i);if(i%3==0)drop(6.34+i*.047,258+17*i,.098);}
for(double x:{4.86,6.27,9.56,10.04,11.94,13.9,16.54,18.28,19.95,22.34,23.94,25.41,26.45,29.,30.09,32.13,33.25,35.5,36.25,38.8,39.99,42.67,46.3,49.1})air(x-.21,.48,.22+.142*sin(2*x),cos(x)>.0?1:-1,.71+.41*sin(x*5));
for(int j=0;j<3;j++){
 double at=14.05+j*.255;drop(at,431+73*j,.19);click(at,.135);}
for(double at:{18.4,18.81}){drop(at,579,.19);glass(at+.06,74,.34,.095);}
for(int i=0;i<2;i++)voice(20.19+i*.42,.285,.052,0,[=](double t){return (S(440*t)+.73*S(480*t))*(.6+.4*sin(117*t));});
swell(23.55,.65,.33);
int notes[][5]={{41,48,52,57,60},{43,50,55,59,62},{40,47,55,59,62},{45,52,55,60,64}};
for(int j=0;j<12;j++){
 double t=24+j*2;int *a=notes[j%4];
 for(int k=0;k<5;k++){
 keys(t+.018*k,a[k]+12,1.68,.103,.16*k-.32);
 chord(t+.022*k,a[k],2.18,.081,.28*k-.56);}
 if(j==0||j==8||j==11)continue;
 for(int i=0;i<16;i++){
 double at=t+i*.125;
 if(i==0||i==7||i==10||i==13){thump(at,i?.225:.38);bass(at+.022,a[0]-(a[0]>42?12:0),i?.21:.55);}
 if(i==4||i==12)clap(at,.195);
 if(i%2==0||i==11)hat(at,.04,.092,.33*cos(i));
 if(i==3||i==6||i==9||i==14)glass(at,a[(j+i)%4+1]+12,.54,.079,.52*cos(at));}}
for(double at:{26.,29.56,32.66,36.26,39.69,41.21,42.92,47.25}){drop(at,493+113*sin(11*at),.15);click(at,.127);}
for(int i=0;i<9;i++)click(43.16+.088*i,.084,.28*cos(i),760+43*i);
click(44.75,.36);glass(44.94,76,.9,.2);glass(45.07,81,1,.17);
for(int i=0;i<4;i++){int n=((int[]){65,69,72,79})[i];glass(24.15+.116*i,n,1.46,.21);glass(49.03+.17*i,n,1.94,.198);chord(48.98+.02*i,n-24,2.72,.123);}
for(int i=0;i<52*R;i++){
if(i>9000){l[i]+=.108*r[i-9000];r[i]+=.108*l[i-9000];}
double a=.84*min(1.,(52*R-i)/23000.);float x[]={float(a*tanh(l[i]*1.9)),float(a*tanh(r[i]*1.9))};fwrite(x,4,2,stdout);}}
