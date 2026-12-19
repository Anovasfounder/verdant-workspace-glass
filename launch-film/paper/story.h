void mobile(string name,D x,D y,D w,D start,D end,D tilt=0){
 if(t<=start||t>=end)return;
 D a=cspring(start,.82),f=life(start,end),bob=sin((t-start)*1.7)*5*e(start+.5,start+1.2);
 push(x,y+lift(start,end)+bob,w/410*(.9+.1*a),tilt+.03*(1-a),f);
 surface(429,902,64);
 box(0,0,419,891,60,0x242827);edge(0,0,416,888,60,0x778282,1,3);
 path(0,0,399,866,51);CGContextClip(c);img("../hero/"+name,0,0,399,866);::end();}
void banner(string word,D start,D end,D size=148){
 D u=e(start,start+1.07),v=e(end-.43,end);
 push(0,0,.91+.09*u+.18*v);
 say(word,0,0,size,start,ink,0,1640,.033,1-v,17*(1-u));::end();}
void tag(string s,D x,D y,D at,D end,D width=300){
 if(t<at||t>end)return;
 D a=.62+.38*ispring(at,.46),mw=mix(76,width,min(1.02,cspring(at+.05,.62)));
 push(x,y,a*(1-.18*e(end-.37,end)),0,life(at,end));
 box(0,0,mw,76,38,0xe8f7ef);say(s,0,0,39,at+.17,green,2,width-45,.009,sat((mw/width-.72)/.24));::end();}
void acquire(){
 if(t<16.24){
 D k=e(12.54,13.28),p=e(14.87,15.66),v=fade(16.09);
 if(t<13.25){
 D a=spring(11.48,.69);
 push(-426*k,0,a*(1-.39*k),-.08*(1-k),1-k);
 cut("post",0,-63,443,54);say("One post.",0,286,90,11.62);end();}
 if(t>12.54){
 push(0,0,1,0,k*v);
 say("Marketing",0,-412,94,12.66);
 D w=1428+236*p;
 cut("posts",0,-19,w,41);
 if(t<15.2)tap(-423,-107,14.39);
 for(int i=0;i<4;i++)tag(((string[]){"Content","Ads","Goals","Reviews"})[i],(i-1.5)*306,374,13.05+i*.085,15.89,260);
 end();}
 }
 if(t>=15.68&&t<21.36){
 D focus=e(17.36,18.22),close=e(20.64,21.3);
 say("Where did they find you?",0,-338,91,15.8,ink,0,1610,.019,1-focus);
 D a=e(15.71,16.28);
 if(t<18.28){
 push(0,35,1-.21*focus,0,a*(1-focus));
 cut("pipeline",0,0,1560);
 end();}
 tag("Lead sources",0,414,16.17,17.99,362);
 tap(-9,6,17.42,-317,307);
 if(t>17.57){
 D z=e(18.6,19.31);
 crop("clients",0,0,1577,17.61,19.27);
 if(t>=18.65){
 D d=e(18.65,19.45);
 push(mix(-528,411,d),-16,.97-.21*(1-d),0,d*(1-close));
 cut("asha",0,0,704,61);end();
 section("CLIENTS","Meet","Asha Foods.","Profile, work and billing",18.84,21.16);
 }}
 }
 if(t>=20.97&&t<28.64){
 D z=e(22.19,22.98),b=e(24.75,25.6);
 if(t<23.12){
 push(0,-198*z,1-.7*z,0,1-z);
 say("Quote",0,0,238,21.06,ink,0,1410,.054,1-z);
 rule(0,134,608,21.65);end();}
 if(t>22.25&&t<25.58){
 D z=spring(22.28,.8);
 push(0,-20,z*(1-.32*b),0,(1-b)*o(22.28,22.59));
 cut("tool",0,0,1285,40);
 D a=e(22.77,23.13),y=1-279*e(23.38,24.03);
 edge(0,y,1265,85,22,green,.8*a,4);end();
 tap(486,-263,24.58);
 say("Tools",0,-426,74,22.56,ink,0,780,.03,1-b);
 say("Briefs, scopes, NDAs and handovers",0,406,48,22.77,muted,2,1500,.011,1-b);}
 if(t>25.02){
 mobile("sign",494,0,423,25.09,28.49);
 section("DOCUMENTS","Contract","to signature.","Review and sign in the portal.",25.18,28.31);
 tap(639,-69,27.65,103,209);
 }}
}
void portal(){
 if(t<31.05){
 D z=e(29.87,30.92),p=spring(28.11,.86);
 push(0,0,1-.62*z,0,1-z);
 D w=mix(212,1282,e(28.79,29.43));
 if(t>28.66)box(0,0,w,212,103,0xeaf8f1,o(28.66,28.9));
 say("One private link.",0,0,147,28.13,ink,0,1210,.021,1,14*(1-p));end();}
 if(t>30.1&&t<37.99){
 D shift=e(30.72,31.51),f=e(33.57,34.38);
 mobile("link",-444*shift,0,427,30.21,34.33,.035*(1-shift));
 if(t<34.42){
 say("Approve the device",390,-176,70,30.99,ink,0,854,.022,1-f);
 for(int i=0;i<4;i++){
 D at=31.39+.139*i,k=spring(at);
 if(k>0){push(389+(i-1.5)*165,12,k,0,1-f);surface(145,175,30);say(string(1,"4827"[i]),0,-1,99,at+.06);end();}}
 say("Your client needs no password.",390,192,45,32.12,muted,2,818,.014,1-f);}
 if(t>33.72){
 D z=e(36.88,37.79),k=spring(33.78,.69);
 push(0,0,k*(1-.53*z),0,life(33.78,37.79));
 D u=e(34.37,35.2);
 for(int i=-1;i<=1;i++){
 push(i*(351*u),-58+abs(i)*37,.94-abs(i)*.13,i*.16*u);
 if(i!=0){surface(443,369,30);say(i<0?"Projects":"Files",0,-4,67,34.36,green);}
 end();}
 push(0,-97);surface(505,415,33);img("../lockup-dark",0,-14,328);
 rule(0,84,264,35.42);end();end();
 say("Your welcome kit.",0,278,113,34.18,ink,0,1420,.022,1-z);
 say("Your name. Your logo.",0,397,50,35.61,green,2,1120,.015,1-z);}
 }}
void collaborate(){
 if(t<42.43){
 D b=e(39.81,40.55);
 crop("thread",465-878*b,0,752,37.51,42.28,40,-.017*(1-b));
 if(t<40.56)section("CHAT","Just the","two of you.","End-to-end encrypted messages",37.64,39.96);
 mobile("phone",480,0,428,39.86,42.31);
 
 }
 if(t>41.96&&t<45.7){
 D a=e(42.89,43.63),f=fade(45.36);
 push(-437*a,0,1-.36*a,0,f);
 say("Need a call?",0,-47*a,124,42.02);
 say("Pick a time.",0,101,119,43.2,green,1);end();
 crop("meeting",445,0,743,43.07,45.54,38);
 tap(646,-102,44.86);
 }
 if(t>45.13&&t<49.74){
 D b=e(46.74,47.25);
 if(t<47.66){
 say("Bring in your team.",0,-381,102,45.15,ink,0,1570,.024,1-b);
 crop("staff",0,76,1235,45.28,47.34);
 }
 if(t>46.94){
 grid(life(47,49.37)*.55);
 crop("roster",0,46,1165,47,49.51,44);
 say("Roles & access",0,-393,89,47.27,ink,0,1320,.03,fade(49.32));
 tag("View as a teammate",0,440,47.59,49.39,477);}
 }}
void project(){
 if(t<52.77){
 D f=e(50.84,51.67);
 say("Projects",0,-405,99,49.27,ink,0,1190,.039,1-f);
 crop("board",0,41,1420,49.24,51.49);
 tap(-487,146,50.92);
 if(t>50.88){
 D b=e(50.88,51.75);
 push(-465+870*b,174-174*b,.6+.4*b,0,b*fade(52.39));
 cut("store",0,0,752);end();
 say("Online store",-438,-84,110,51.18,ink,0,799,.028,fade(52.31));
 say("Asha Foods",-438,67,97,51.28,green,1,710,.031,fade(52.31));}}
 if(t>52.13&&t<57.58){
 D a=e(53.17,53.95),b=e(54.64,55.31),f=fade(57.37);
 crop("flow",-405*a,0,810-58*a,52.33,57.44,37);
 crop("progress",423,-162*b,666,53.33,57.43);
 crop("revision",423,304,666,54.89,57.44,29);
 if(t>55.18)edge(422,305,681,304,34,green,e(55.18,55.63)*f,4);
 }
 if(t>57.08&&t<64.67){
 D z=e(58.27,59.32),lock=e(60.84,61.64),a=e(57.1,57.73),f=e(63.91,64.42);
 D size=(1+.44*z-.39*lock)*a*(1-.6*f);
 push(0,(-78-204*z+208*lock)*size,size,0,a*(1-f));
 cut(t<63.35?"review":"approved",0,0,1080,56);
 tap(167,338,60.11,-254,67);
 if(t>=61.81&&t<63.35){
 D v=q(62.45,63.35),x=351,y=333;
 if(v>0){col(0x10ca7a);CGContextSetLineWidth(c,9);
 CGContextAddArc(c,x,y,80,-pi*.5,-pi*.5+2*pi*v,false);CGContextStrokePath(c);}
 cursor(362+228*(1-e(61.85,62.45)),337+67*(1-e(61.85,62.45)),.85-.09*e(62.36,62.48));}
 end();
 if(t<61.55)say("Request changes",0,445,66,58.23,ink,0,1588,.02,fade(61.44));
 if(t>=61.49&&t<63.36)say("Hold to approve",0,441,75,61.51,ink,0,1365,.025,fade(63.5));
 if(t>=63.35)say("Approved.",0,435,100,63.35,green,1,1266,.038,1-f);
 }
 if(t>63.68&&t<67.57){
 D z=e(66.66,67.54),k=ispring(64.33,.7);
 push(0,-202,k*(1-z),-.5*(1-k));circle(0,0,84,green);tick(0,-2,78,white);end();
 say("My favourite",0,-19,126,64.49,ink,0,1700,.037,1-z);
 say("button.",0,133,161,64.79,green,1,870,.046,1-z);}
}
void money(){
 if(t<70.84){
 D b=e(68.39,69.11);
 crop("request",414,0,643,67.02,70.76);
 section("MONEY","Request","payment.","From the project to the invoice",67.15,70.66);
 if(t>68.55){
 D x=414+4*b,y=199+43*b;
 push(x,y,.54+.46*b,0,b*fade(70.66));cut("tax",0,0,855,41);end();}
 }
 if(t>70.28&&t<74.81){
 D a=e(70.56,71.38);
 mobile("pay",409-875*a,0,428,70.35,74.42);
 say("Pay by",388,-211,75,70.99,muted,2,807,.03,fade(74.44));
 say("UPI",388,-56,151,71.47,ink,0,833,.052,fade(74.44));
 say("or bank transfer",388,103,98,72.17,green,1,852,.022,fade(74.44));
 tag("Scan a QR code",388,249,72.91,74.36,419);
 tap(-465,260,73.34,267,111);}
 if(t>=74.19&&t<78.03){
 D a=e(74.25,75.07);
 crop("revenue",0,38,1481,74.36,77.68);
 say("Payment confirmed.",0,-376,92,74.47,ink,0,1600,.026,fade(77.82));
 tag("Receipt sent",0,413,75.73,77.81,387);}
}
void shortcut(){
 if(t<82.27){
 grid(life(77.61,82.2)*.68);
 string cards[]={"To-do","Calculator","Connections","Automations"};
 string icons[]={"todo","calculator","connections","wand"};
 D a=e(80.43,81.16),b=e(81.42,82.08);
 for(int i=0;i<4;i++){
 D at=77.72+.142*i,p=spring(at,.63),m=e(80.25+i*.071,80.94+i*.071);
 if(p>0&&m<1){
 D x=(i%2?1:-1)*321,y=(i<2?-1:1)*152;
 push(x*(1-m),y*(1-m)+sin(t*1.5+i*1.3)*4*(1-m),p*(1-.72*m),.039*(1-p),1-m);
 surface(603,258,45,1,1+(1-sat(p)));
 D ic=ispring(at+.07,.6);if(ic>0){push(0,-39+18*(1-ic),.6+.4*ic,.22*(1-ic),sat(ic*1.6));img("../hero/glyph-"+icons[i],0,0,112);end();}
 say(cards[i],0,62,53,at+.15,ink,0,554,.02);end();}
 }
 if(t>80.67){D k=.7+.3*ispring(80.67,.5),mw=mix(129,712,min(1.02,cspring(80.72,.66)));push(0,0,k,0,1-b);
 surface(mw,129,64.5);say("Search or ask Lee",0,0,56,80.86,muted,2,650,.016,sat((mw-540)/150));end();}
 say("Quick tools",0,-400,90,77.79,ink,0,1670,.038,1-a);
 say("Tasks, search and alerts",0,394,53,78.63,muted,2,1480,.013,1-a);
 }
 if(t>81.72&&t<84.39){
 D s=e(81.81,82.69),z=e(83.4,84.3);
 push(0,0,.86+.14*s-.4*z);
 say("Did I",0,-93,120,81.89,ink,0,1500,.038,1-z);
 say("follow up?",0,80,186,82.38,green,1,1370,.043,1-z,44*(1-s));end();}
 if(t>83.66&&t<89.74){
 D a=spring(83.72),b=e(84.76,85.65),z=e(86.42,86.99),f=e(88.93,89.67);
 push(-468*b,-113,a*(1-.31*b),0,1-f);
 img("../lee/lee-hello",0,0,276);end();
 say("Ask Lee",-468*b,117,147-41*b,83.97,ink,0,770,.038,1-f);
 say("Lee Quick   /   Lee Deep",-468,260,46,85.02,muted,2,711,.013,1-f);
 crop("reports",465,0,860,84.94,86.95);
 tap(258,1,86.48,416,265);
 crop("follow",461,0,872,86.52,89.64);
 if(t>87.08){
 D a=spring(87.12,.8);
 push(461-93*a,-169-24*a,1+.31*a,0,o(87.1,87.42)*(1-f));cut("one",0,0,802,18);end();}
 }
 if(t>89.12&&t<92.46){
 D b=e(90.8,91.39),z=e(91.78,92.41);
 say("You decide.",0,-222,123,89.37,ink,0,1470,.03,1-z);
 push(0,46,1-.44*z,0,life(89.22,92.38));
 surface(1224,181,58);
 say("Hi, shall we review the open invoice?",-64,0,53,89.71,ink,2,978,.017,1-b);
 say("Sent",0,0,74,91.02,green,0,830,.048,b);
 circle(523,0,56,green);if(b<.35){line(523,21,523,-21,6,white);line(523,-21,502,1,6,white);line(523,-21,544,1,6,white);}else tick(523,0,43,white);
 tap(522,0,90.95,146,189);end();}
}
void closeBook(){
 if(t<96.59){
 D b=e(93.69,94.55),v=e(95.82,96.48);
 push(0,0,(1-.5*v)*(.95+.05*e(92.06,93.12)),0,1-v);
 say("Hello",-371*b,0,227,92.24,ink,0,986,.065);
 D x=291-367*b;
 circle(x,71-71*b,21,green);
 if(b>0){
 D right=x+307*b;line(x,0,right,0,10,green,b);
 line(right-47,-49,right,0,10,green,b);line(right-47,49,right,0,10,green,b);}
 say("Paid",525,0,242,94.24,green,1,680,.06);end();}
 if(t>96.06){
 D p=spring(96.1,.81),z=e(99.54,100);
 push(0,-94,p*(1-.12*z),0,o(96.1,96.43)*(1-z));img("../lockup-dark",0,0,836);end();
 if(t>96.81){D mw=mix(112,576,min(1.02,cspring(96.86,.7))),r=sat((mw-470)/100);push(0,165,.7+.3*ispring(96.81,.5),0,1-z);
 surface(mw,112,56);edge(-195,-4,34,34,17,ink,r,5);line(-183,7,-166,24,5,ink,r);
 say("quicklee.pro",28,0,57,97.05,ink,0,443,.045,r);shine(576,112,56,q(97.72,98.6));end();}
 }}
void body(){
 if(t>=11.45&&t<28.64)acquire();if(t>=28&&t<38)portal();if(t>37.47&&t<49.74)collaborate();
 if(t>=49.1&&t<67.57)project();if(t>=67&&t<78.03)money();
 if(t>77.5&&t<92.46)shortcut();if(t>92.16)closeBook();}
