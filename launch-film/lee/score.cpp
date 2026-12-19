#include "../v3/synth.h"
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
int roots[]={38,42,35,31};int chords[4][5]={{50,57,61,64,66},{49,54,57,61,64},{47,54,57,62,66},{47,50,54,57,62}};
for(int i=0;i<17;i++){clockTick(i*.25,i,.235+.045*(i%4==0));}
for(int i=0;i<4;i++)glass(.035+i*.13,((int[]){74,78,81,85})[i],.81,.11,(i-2)*.17);
air(.63,.65,.32);swell(1.43,.81,.66);thump(1.97,.49);
for(int i=0;i<8;i++){
double at=1.91+i*.138;
drop(at+.07,339+52*i,.18,cos(i*.78)*.67);
click(at+.23,.12,sin(i)*.5,1750+i*80);}
for(int i=0;i<6;i++){glass(2+i*.25,((int[]){62,57,64,69,73,76})[i],.44,.102);}
swell(3.47,.86,.88);thump(4.23,.55,55);drop(4.28,630,.22);
for(int j=0;j<9;j++){
double start=4.5+j*2;int k=j%4;if(j==8)k=0;
for(int h=0;h<5;h++){
int n=chords[k][h];
chord(start+h*.012,n,1.85,j==6?.04:.076,(h-2)*.29);
if(j!=3&&j!=6){
chord(start+.76+h*.008,n,.48,.067,(2-h)*.34);
chord(start+1.37+h*.008,n,.45,.059,(h-2)*.21);}}
for(int m=0;m<16;m++){
double at=start+m*.125;if((at>10.7&&at<13.26)||(at>17.14&&at<18.44)||at>21.74)continue;
if(m==0||m==6||m==8||m==13)thump(at,m==0?.42:.29,52);
if(m==0||m==6||m==11||m==14){bass(at+.024,roots[k]+(m==11?12:0),m?.213:.57);chord(at+.024,roots[k]+12,.28,.12);}
if(m==4||m==12){clap(at,.275);click(at,.11,0,960);thump(at,.16,161);}
if(m%4==2||m==7||m==15)hat(at,m%4==2?.059:.032,m%4==2?.14:.06,m==7?-.53:.33);
if(m%4==0)clockTick(at,j*4+m/4,.077);
if((m==2||m==5||m==9||m==12||m==15)&&j!=6){
int n=chords[k][(m==2?4:m==5?3:m==9?1:m==12?2:0)]+12;
glass(at,n,.59,.105,.28*cos(at*2));}}
}
air(4.51,.7,.43,-1);swell(5.87,.97,.63);
clockTick(7.08,2,.32);drop(7.19,521,.23);air(7.22,.52,.29,-1);
click(8.4,.34,.14,960);swell(8.25,.68,.49);drop(8.71,492,.21);
air(9.36,.92,.32,-1);click(10.66,.38,0,782);air(10.56,.65,.62);
for(int i=0;i<9;i++){
double at=11.16+.25*i;int n=((int[]){59,62,66,69,71,74,78,81,86})[i];
glass(at,n,.76,.19,(i-4)*.14);click(at,.11,-.23,970+220*i);
if(i%2==0)thump(at,.21,73);}
air(12.98,.72,.73,-1);thump(13.54,.45);
air(14.18,.96,.31);click(15.56,.36,.04,999);swell(15.42,.69,.59);drop(15.92,439,.15);
air(16.52,.92,.53,-1);clockTick(17.44,3,.3);glass(17.49,78,1.24,.21);glass(17.64,81,1,.16);glass(17.8,86,1.04,.14);
swell(18.1,.56,.41);drop(18.55,540,.25);click(18.82,.16);air(20,.72,.56);thump(20.45,.51);drop(20.57,670,.17);
for(int i=0;i<4;i++)glass(20.99+i*.168,((int[]){69,76,78,86})[i],1.45,.185,.18*sin(i*2));
chord(21.53,50,1.36,.14);chord(21.54,57,1.36,.09);
for(int i=0;i<23*R;i++){
if(i>9000){l[i]+=.106*r[i-9000];r[i]+=.106*l[i-9000];}
if(i>15793){l[i]+=.062*r[i-15793];r[i]+=.062*l[i-15793];}
double a=.85*min(1.,(23*R-i)/19500.);float x[]={float(a*tanh(l[i]*1.92)),float(a*tanh(r[i]*1.92))};fwrite(x,4,2,stdout);}
}
