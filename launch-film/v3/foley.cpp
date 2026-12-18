#include "synth.h"
int main(){
for(int i=0;i<12;i++){
 double at=13.8+(21.86+i/11.6-15.4)*7.8/8.6;
 double p=.08*sin(i*4.8);
 click(at,.138,p,1430+170*cos(1.58*i));
 click(at+.026,.063,p,2340+250*sin(i*5.33));
 voice(at,.062,.112,p,[](double t){return S(324*t)*exp(-73*t);});
}
double at=13.8+(23.42-15.4)*7.8/8.6;
click(at,.28,0,812);click(at+.054,.17,0,1580);
drop(at+.031,539,.143,.17);note(at+.065,81,.49,.09);note(at+.12,88,.35,.071);
for(int i=0;i<1036800;i++){float x[]={float(l[i]),float(r[i])};fwrite(x,4,2,stdout);}
}
