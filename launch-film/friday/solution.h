void ribbon(string verb,string noun,string symbol,string ui,D at,D stop,D width,string aside){
 if(t<at||t>=stop)return;
 D v=fade(stop),k=e(at+.53,at+.82),b=e(at+.87,at+1.51),bounce=ispring(at+.65,.45);
 D left=-(glyphs(noun,0).width*102/150+25)*.5;
 D right=(glyphs(verb,0).width*102/150+25)*.5;
 D baseX=mix(left,0,b),baseY=-401*b-47*(1-v);
 push(0,0,1,0,v);
 if(b<1){
 push(left-90*b,0,1,0,1-e(at+.87,at+1.15));
 reveal(verb,0,0,102,at);end();
 push(right,0,1,0,1-k);mask(1035,170);reveal(noun,0,-150*k,102,at+.096);end();}
 if(b>0){
 push(0,baseY,1,0,e(at+1.18,at+1.48));
 plain(verb+" "+noun,0,0,83,ink);end();}
 if(t>at+.52&&b<1){
 push(right,146*(1-bounce),bounce,0,1-e(at+.93,at+1.19));
 img("../hero/glyph-"+symbol,0,0,162);end();}
 if(b>.002){
 D p=cspring(at+.88,.8),h=width*imgRatio(ui);
 push(right*(1-b),18, .1+.9*p,0,e(at+1.09,at+1.48));
 D openW=width,openH=mix(min(126.,h),h,b);
 surface(openW,openH,39);
 mask(openW,openH,39);img(ui,0,0,width);end();}
 if(aside.size())say(aside,0,430,45,at+1.55,green,2,1530,.009);
 end();}
void solution(){
 ribbon("Keep","documents","documents","files",25.35,28.99,625,"Briefs, contracts and invoices");
 ribbon("Count","revisions","folder","../paper/revision",28.91,32.09,1391,"See what’s left before the next round.");
 ribbon("Share","payment details","wallet","payto",32.01,35.43,879,"UPI, bank transfer or QR");
 if(t>=35.33&&t<39.13){
 D a=e(35.91,36.65),z=e(38.28,39.04);
 push(0,-404*a,1-.14*a,0,1-z);
 reveal("Track payments",0,0,115,35.34);end();
 crop("cash",-320,35,980,36.07,38.98,38);
 crop("paymix",521,35,523,36.26,39.1,38);
 }
 if(t>=38.67&&t<42.95){
 D a=e(39.61,40.53),b=e(41.04,41.57),f=fade(42.88);
 push(0,0,1,0,life(38.67,42.88));
 say("Follow-ups",0,-378,87,38.74,ink,0,1170,.028,1-a);
 push(0,55,1-.18*a,0,1-a);
 cut("../paper/follow",0,0,1390,49);end();
 if(a>0){
 push(-310*(1-a),-178+128*a,.8+.2*a,0,o(39.61,39.89));
 cut("late",0,0,1414,40);end();}
 push(0,206,b);box(0,0,362,92,46,0xffede9);
 plain("6 days late",0,0,52,red);end();end();
 }
 if(t>42.42&&t<46.61){
 D k=e(42.41,43.2),f=fade(46.45),z=e(44.69,45.14);
 push(0,-213,k,0,f);
 img("../lee/lee-hello",-225,0,144);
 plain("Ask Lee",-5,0,90);end();
 push(0,37,.73+.27*k,0,life(42.54,46.48));
 surface(1460,199,69);
 say("Hi, could you check invoice INV-014?",-95,0,58,43.06,ink,2,1130,.024,1-z);
 say("Sent",0,0,80,44.92,green);
 circle(608,0,68,green);
 if(z<.56){line(608,23,608,-23,7,white);line(608,-23,585,0,7,white);line(608,-23,631,0,7,white);}
 else tick(608,0,57,white);
 tap(608,0,44.75,169,208);end();
 say("You choose when to send.",0,272,54,43.85,muted,2,1280,.015,f);}
 if(t>46.12&&t<48.89){
 D a=e(46.91,47.65),k=cspring(46.16,.77);
 push(0,0,k,0,life(46.12,48.89));
 surface(615,424,92);plain("Friday",0,-110,67,green);
 push(0,39);mask(489,170);
 plain("5:58",0,-180*a,174);plain("5:59",0,180*(1-a),174);end();
 plain("PM",0,159,32,grey,3);end();}
 if(t>48.92){
 D b=e(49.47,50.02),a=o(48.92,49.38);
 push(0,-73*b,1+.6*(1-a),0,a);img("../lockup-dark",0,0,801);end();
 say("quicklee.pro",0,151,58,49.54,green,2,842,.047);}
}
