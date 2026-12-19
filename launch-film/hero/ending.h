void routing(){
 D p=e(29.28,29.81),z=e(30.98,31.66);
 if(t<29.81){push(0,0,1,0,1-p);img("day",0,0,1920,1080);end();}
 string names[]={"Connections","Automations","To-do lists","GST calculator","Search & alerts"};
 string icons[]={"connections","wand","todo","calculator","home"};
 text("The little things.",-426,-81,99,white,29.33,.025,1-z,false,839);
 text("All connected.",-426,36,89,mint,29.64,.022,1-z,true,827);
 for(int i=0;i<5;i++){
 D at=29.36+.087*i,amount=o(at,at+.74);
 D y=(i-2)*166*(1-z),x=523*(1-z);
 D xx=-118,yy=182;
 for(int j=0;j<=amount*44;j++){
 D u=j/44.,step=u*u*(3-2*u);
 D X=-118+(x-288+118)*u,Y=182+(y-182)*step;
 line(xx,yy,X,Y,2,mint,.55*(1-z)*p);xx=X;yy=Y;}
 circle(xx,yy,6,mint,1-z);
 D b=spring(at+.37,.53);
 if(b>0&&z<1){
 push(x,y,b*(1-.6*z),0,1-z);
 box(0,0,576,128,64,white,.13);edge(0,0,576,128,64,white,.42,2);
 img("glyph-"+icons[i],-206,0,91);
 text(names[i],34,0,50,white,at+.39,.011,1,false,380);end();}
 }}
void ending(){
 if(t<31.67)routing();
 if(t>31.07&&t<35.64){
 D a=spring(31.09,.84),b=e(31.78,32.48),z=e(33.34,33.94),f=e(34.93,35.52);
 D x=-513*b;
 push(x,-197*b,a*(1-.45*b)*(1-.63*f),-.07+.07*b,o(31.09,31.43)*(1-f));
 glassKey(349,1-f);img(t<31.7?"../lee/lee-thinking":t<33.46?"../lee/lee-hello":"../lee/lee-done",0,0,207);end();
 type("Ask Lee",x,225-203*b,132,31.41,.035,1-f);
 text("Lee Quick   /   Lee Deep",x,152,49,mint,32.01,.017,1-f,false,733);
 text("Drafts, history & reports",x,228,48,white,32.49,.014,1-f,true,732);
 D u=1371-948*b+1002*f;
 frame("../lee/menu",u-1262*z,-47,964,634,.52,.76,1.85,.033*(1-b),b*(1-z));
 if(z>0)frame("../lee/result",u+620*(1-z),-47,968,643,.44,.399,1.36+.26*e(33.81,35.16),.028*(1-z),z*(1-f));
 if(t>32.23&&t<35.31)text(t<33.65?"Lee drafts.":"You decide.",439,352,66,white,t<33.65?32.24:33.65,.026,1-f,true);
 }
 if(t>35.05){
 D p=e(35.05,35.53),a=e(35.15,37.74),k=e(37.23,37.98);
 if(t<37.98){
 photo("sea",2350-340*a,-70+115*a,p);
 box(0,0,1920,1080,0,0x041831,.33*p);
 text("There's my day.",0,0,151,white,35.78,.045,1-k,true);
 }
 if(t>=37.22){
 D loop=e(39.74,40);
 push(0,0,1,0,k);
 img("sky",0,-65,2056-98*e(37.2,40));box(0,0,1920,1080,0,white,.35);end();
 D v=spring(37.49,.81);
 push(0,-151+83*(1-v),.83+.17*v,0,o(37.47,37.94));
 img("../lockup-dark",0,0,794);end();
 text("From hello to paid.",0,58,89,navy,37.95,.025,1,true);
 if(t>38.31){
 push(0,243+42*(1-spring(38.32)),spring(38.31));
 box(0,0,529,108,54,white,.66);edge(0,0,529,108,54,white,.92,3);
 edge(-191,-4,31,31,15.5,navy,.96,4);line(-180,8,-166,22,4,navy);
 text("quicklee.pro",24,0,56,navy,38.43,.034);shine(529,108,54,q(38.81,39.55));end();}
 if(loop>0)photo("night",1920,0,loop);
 }}
}
