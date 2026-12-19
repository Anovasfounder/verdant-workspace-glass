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
thump(.05,.55);glass(.23,71,2,.21);
chord(.1,35,4.1,.19);chord(.14,42,3.7,.145);
for(int j=0;j<14;j++){double t=1.19+.26*j-.0052*j*j;clockTick(t,j,.17);if(j%3==1)drop(t,280+j*26,.19);}
air(.92,.58,.47,-1);swell(3.09,1.16,.78);
for(int i=0;i<5;i++)keys(4.21+i*.084,((int[]){43,50,57,59,66})[i],3,.19,.2*i-.4);
air(5.61,.72,.41);for(int i=0;i<3;i++)glass(6.04+i*.142,((int[]){71,74,81})[i],1.28,.195);
int notes[][5]={{43,50,57,59,62},{38,45,54,57,64},{47,54,57,62,66},{45,52,59,61,64}};
for(int j=0;j<15;j++){
double start=6+j*2;int *a=notes[j%4];bool rest=j==4||j==12||j==9;
for(int k=0;k<5;k++){chord(start+.019*k,a[k],2.45,k?.08:.1,k*.27-.5);keys(start+.023*k,a[k]+12,1.57,.079,k*.32-.6);}
if(rest||j==0)continue;
for(int k=0;k<16;k++){
double t=start+k*.125;
if(k==0||k==6||k==11){thump(t,k?.29:.44);bass(t+.02,a[0]-12,k?.26:.52);}
if(k==4||k==12){clap(t,.18);click(t,.13,.1,760);}
if(k%2==0||k==13)hat(t,.041,.084,k%4?.31:-.35);
if(k==2||k==7||k==10||k==13)glass(t,a[(j+k)%4+1]+12,.62,.087,.48*sin(t));
}}
for(double x:{7.6,8.9,10.,11.25,12.74,14.17,15.77,17.84,19.01,20.,21.27,22.62,23.59,25.1,26.73,27.9,29.18,31.18,32.24,33.78,35.15,37.56}){
 air(x-.12,.42+.13*cos(x*2),.26+.12*cos(x),sin(x)>.0?1:-1,.82+.43*sin(x));if(sin(x*3)>.03)drop(x+.21,470+146*cos(x*3),.18,.4*sin(x));else glass(x+.21,72+int(x)%6,.54,.086);}
for(double x:{7.24,9.47,11.53,13.7,16.57,18.51,19.5,20.42,21.74,23.,24.09,25.71,27.22,28.34,31.61,33.9})click(x,.21,0,950);
for(int j=0;j<5;j++){glass(24.26+j*.078,notes[0][j]+24,1.35,.16);drop(30.31+j*.094,443+j*73,.145);}
swell(34.41,1,.55);
for(int i=0;i<5;i++)keys(35.47+i*.083,notes[1][i],4.3,.16,.15*i-.33);
for(int i=0;i<4;i++)glass(37.87+i*.155,((int[]){66,69,74,81})[i],1.58,.186);
for(int i=0;i<40*R;i++){
if(i>9000){l[i]+=.11*r[i-9000];r[i]+=.11*l[i-9000];}
double a=.84*min(1.,(40*R-i)/23000.);float x[]={float(a*tanh(l[i]*1.8)),float(a*tanh(r[i]*1.8))};fwrite(x,4,2,stdout);}}
