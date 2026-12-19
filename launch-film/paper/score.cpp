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
int chordset[][5]={{41,48,57,60,64},{43,50,59,62,64},{45,52,55,60,64},{40,47,55,59,62},{38,45,53,60,64},{36,43,52,55,62},{41,48,55,60,64},{43,50,57,59,62}};
for(int j=0;j<46;j++){
 double t=4.42+2*j;
 int *a=chordset[(j+(j>16?2:0))%8];bool hush=j<2||j==11||j==18||j==22||j==28||j==29||j==38||j>=43;
 for(int h=0;h<5;h++){
 keys(t+h*.016,a[h],2.54,h==0?.164:.103,(h-2)*.26);
 if(j>=10&&j<39)chord(t+h*.03,a[h]+12,2.2,.043,(2-h)*.35);}
 if(hush)continue;
 for(int i=0;i<16;i++){
 double at=t+i*.125;
 if(i==0||i==6||i==11){thump(at,i==0?.35:.21);bass(at+.016,a[0]-((a[0]>40)?12:0),i?.24:.46);}
 if(i==4||i==12){clap(at,.16);click(at,.11,-.19,1200);}
 if(i%2==0||i==7||i==15)hat(at,i%4==2?.042:.026,.089,i%4==2?.42:-.46);
 if(i==2||i==5||i==9||i==14)glass(at,a[(i+2*j)%4+1]+(j%6<3?12:0),.65,.095,.38*cos(i));
 }}
glass(.37,76,1.12,.19);drop(.93,389,.24);drop(1.43,577,.17);
for(int i=0;i<9;i++)click(1.77+i*.061,.115,.31*cos(i),950+140*(i%3));
for(int i=0;i<12;i++)drop(5.29+i*.106,281+34*i,.13,(i%4-1.5)*.35);
for(double x:{3.92,7.88,9.8,11.4,12.91,15.75,17.89,19.,21.,22.5,25.2,28.15,30.24,34.,37.7,40.,42.13,43.2,45.3,47.1,49.3,51.7,53.67,56.92,59.1,61.4,64.18,67.24,70.41,74.,77.51,79.67,81.89,83.87,85.29,87.11,89.33,92.16,94.05,96.12}){
 air(x-.24,.52+.09*cos(x),.26+.082*cos(x),cos(x)>.0?1:-1,.91+.6*sin(x));
 if(sin(x*4)>.32)drop(x+.148,398+118*sin(x),.15,.23*cos(x));}
for(double x:{14.39,17.42,24.58,27.65,44.86,50.92,60.11,62.44,69.6,73.34,75.08,86.48,90.95}){click(x,.26,0,940);click(x+.06,.18,.24,1460);}
for(int i=0;i<4;i++){glass(8.27+i*.128,((int[]){64,67,72,76})[i],1.29,.22);drop(31.45+.139*i,432+76*i,.225);glass(63.36+i*.083,((int[]){67,72,76,79})[i],1.48,.24);glass(96.96+i*.166,((int[]){64,67,72,76})[i],1.83,.195);}
swell(62.38,1.06,.48);thump(63.35,.48);
for(int j=0;j<5;j++)keys(96.45+.046*j,chordset[5][j],3.4,.171,.16*j-.32);
for(int i=0;i<100*R;i++){
if(i>9000){l[i]+=.108*r[i-9000];r[i]+=.108*l[i-9000];}
double a=.84*min(1.,(100*R-i)/23000.);float x[]={float(a*tanh(l[i]*1.9)),float(a*tanh(r[i]*1.9))};fwrite(x,4,2,stdout);}}
