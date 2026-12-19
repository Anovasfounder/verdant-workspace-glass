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
int roots[]={38,42,35,31};int chords[4][5]={{50,57,61,64,66},{49,54,57,61,64},{47,54,57,62,66},{47,50,54,57,62}};
for(int i=0;i<7;i++){click(.15+.055*i,.085,0,1180+200*i);}
glass(.66,73,1.35,.17);drop(1.49,503,.24);air(1.28,.42,.4);
for(int i=0;i<4;i++){
 drop(1.93+i*.114,382+86*i,.23,i%2?.48:-.48);
 drop(3.94+i*.116,698-57*i,.19,i%2?.45:-.45);
 glass(4+i*.12,62+3*i,.88,.125);}
air(3.47,.62,.48);thump(3.95,.37);air(5.15,.49,.34);drop(5.55,330,.22);
swell(6.55,.73,.6);thump(7.21,.43);drop(7.46,560,.27);
for(int j=0;j<9;j++){
double start=7.15+j*2;int k=j%4;if(j==8)k=0;
for(int h=0;h<5;h++){
int n=chords[k][h];
chord(start+h*.012,n,1.85,j==6?.04:.076,(h-2)*.29);
if(j!=3&&j!=6){
chord(start+.76+h*.008,n,.48,.067,(2-h)*.34);
chord(start+1.37+h*.008,n,.45,.059,(h-2)*.21);}}
for(int m=0;m<16;m++){
double at=start+m*.125-2.65;if((at>10.7&&at<13.26)||(at>17.14&&at<18.44)||at>21.74||(at>16.95&&at<18.8))continue;at+=2.65;
if(m==0||m==6||m==8||m==13)thump(at,m==0?.42:.29,52);
if(m==0||m==6||m==11||m==14){bass(at+.024,roots[k]+(m==11?12:0),m?.213:.57);chord(at+.024,roots[k]+12,.28,.12);}
if(m==4||m==12){clap(at,.275);click(at,.11,0,960);thump(at,.16,161);}
if(m%4==2||m==7||m==15)hat(at,m%4==2?.059:.032,m%4==2?.14:.06,m==7?-.53:.33);
if(m%4==0)clockTick(at,j*4+m/4,.077);
if((m==2||m==5||m==9||m==12||m==15)&&j!=6){
int n=chords[k][(m==2?4:m==5?3:m==9?1:m==12?2:0)]+12;
glass(at,n,.59,.105,.28*cos(at*2));}}
}
air(7.16,.7,.43,-1);swell(8.52,.97,.63);
clockTick(9.73,2,.32);drop(9.84,521,.23);air(9.87,.52,.29,-1);
click(11.05,.34,.14,960);swell(10.9,.68,.49);drop(11.36,492,.21);
air(12.01,.92,.32,-1);click(13.31,.38,0,782);air(13.21,.65,.62);
for(int i=0;i<9;i++){
double at=13.81+.25*i;int n=((int[]){59,62,66,69,71,74,78,81,86})[i];
glass(at,n,.76,.19,(i-4)*.14);click(at,.11,-.23,970+220*i);
if(i%2==0)thump(at,.21,73);}
air(15.63,.72,.73,-1);thump(16.19,.45);
air(16.83,.96,.31);click(18.21,.36,.04,999);swell(18.07,.69,.59);drop(18.57,439,.15);
air(19.17,.72,.27,-1);glass(19.61,78,1.24,.21);glass(19.76,81,1,.16);glass(19.92,86,1.04,.14);
swell(20.75,.56,.41);drop(21.2,540,.25);click(21.47,.16);air(22.65,.72,.56);thump(23.1,.51);drop(23.22,670,.17);
for(int i=0;i<4;i++)glass(23.64+i*.168,((int[]){69,76,78,86})[i],1.45,.185,.18*sin(i*2));
chord(24.18,50,1.36,.14);chord(24.19,57,1.36,.09);
for(int i=0;i<26*R;i++){
if(i>9000){l[i]+=.106*r[i-9000];r[i]+=.106*l[i-9000];}
if(i>15793){l[i]+=.062*r[i-15793];r[i]+=.062*l[i-15793];}
double a=.85*min(1.,(26*R-i)/19500.);float x[]={float(a*tanh(l[i]*1.92)),float(a*tanh(r[i]*1.92))};fwrite(x,4,2,stdout);}
}
