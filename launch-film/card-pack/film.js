// "What's inside?" 12 s loop, 1080x1350, 60 fps. Everything is worked out from the time t.
const W=1080,H=1350,T=12,TAU=Math.PI*2,PI=Math.PI;
const cv=document.querySelector('canvas');cv.width=W;cv.height=H;let g=cv.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';
const C=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),L=(a,b,k)=>a+(b-a)*k,seg=(t,a,d)=>C((t-a)/d),sm=x=>{x=C(x);return x*x*(3-2*x)},io=x=>{x=C(x);return x<.5?8*x**4:1-(2-2*x)**4/2},out=(x,p=4)=>1-(1-C(x))**p,back=(x,s=1.1)=>{x=C(x)-1;return 1+(s+1)*x**3+s*x*x},R=i=>{const x=Math.sin(i*127.1+11.7)*43758.5453;return x-Math.floor(x)};
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.imageSmoothingQuality='high';return[c,x]},rr=(c,x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r)};
const img=s=>new Promise((r,j)=>{const i=new Image;i.onload=()=>r(i);i.onerror=()=>j(s);i.src=s});
// ---- the keyframes (seconds). mix.py reads this block, so sound and picture cannot drift apart
const K={TEAR:.75,TEARD:.55,BURST:1.3,HERO:2.12,STEP:.86,FLIP:.46,GRID:7.32,GSTEP:.05,GDUR:.52,STACK:8.47,SSTEP:.035,SDUR:.42,FOIL:8.72,FOILD:.42,FL:9.15,FR:9.39,FD:.5,CRIMP:9.89,CRIMPD:.3,DONE:10.19,LOOP:11.62};
const h=i=>K.HERO+i*K.STEP;
// ---- cards
const CW=620,CH=868,CARDS=[
 {o:'portal',t:'Client portal',s:['One link for each client.','No account needed.'],c:['#8F7BFF','#5B3DF5'],w:['#2B1B8F','#140A4D'],p:'stars',f:'#FFFFFF',d:1},
 {o:'paper',t:'Proposals',s:['Contracts too. Lee writes','the first draft.'],c:['#FFC2AE','#FF9478'],w:['#FF6F61','#E8433F'],p:'rings',f:'#3A0D08'},
 {o:'seal',t:'Approvals',s:['Every yes is saved.','Every round is counted.'],c:['#F0FFB0','#D5F74F'],w:['#0F7A55','#063D2A'],p:'grid',f:'#0B1A12'},
 {o:'chat',t:'Private chat',s:['End-to-end encrypted.','Just you and your client.'],c:['#BFE1FF','#84BFFF'],w:['#3C82FF','#1446C8'],p:'dots',f:'#07204D'},
 {o:'bill',t:'GST invoices',s:['Clients pay you by UPI,','straight to your account.'],c:['#FFE48A','#FFC02E'],w:['#FF8A3D','#F0457A'],p:'rays',f:'#3D2200'},
 {o:'lee',t:'Lee, your AI',s:['Drafts papers and reminders.','You stay in charge.'],c:['#17382A','#0A1A12'],w:['#184D38','#07130D'],p:'holo',f:'#FFFFFF',d:1}];
const A={};
function cardArt(k,i){const Q=1.5,[c,x]=mk(CW*Q,CH*Q);x.scale(Q,Q);rr(x,0,0,CW,CH,46);x.clip();let q=x.createLinearGradient(0,0,CW*.6,CH);q.addColorStop(0,k.c[0]);q.addColorStop(1,k.c[1]);x.fillStyle=q;x.fillRect(0,0,CW,CH);
 if(k.p=='holo'){q=x.createLinearGradient(0,CH*.55,CW,CH);['#0F5C3F','#1D6B9A','#5B3DF5','#B8388F','#C98A1B'].forEach((v,j)=>q.addColorStop(j/4,v));x.globalAlpha=.42;x.fillStyle=q;x.fillRect(0,0,CW,CH);x.globalAlpha=1}
 x.save();rr(x,28,28,564,540,30);x.clip();q=x.createRadialGradient(310,250,20,310,300,430);q.addColorStop(0,k.w[0]);q.addColorStop(1,k.w[1]);x.fillStyle=q;x.fillRect(0,0,CW,CH);x.fillStyle='#fff';x.strokeStyle='#fff';
 if(k.p=='stars')for(let j=0;j<90;j++){x.globalAlpha=.25+R(j+7)*.6;const z=1.5+R(j+40)*2.6;x.fillRect(28+R(j)*564,28+R(j+90)*540,z,z)}
 if(k.p=='rings'){x.globalAlpha=.16;x.lineWidth=20;for(let j=1;j<9;j++){x.beginPath();x.arc(310,298,j*46,0,7);x.stroke()}}
 if(k.p=='grid'){x.globalAlpha=.17;x.lineWidth=2;for(let j=-14;j<30;j++){x.beginPath();x.moveTo(j*42,28);x.lineTo(j*42+300,568);x.moveTo(j*42+300,28);x.lineTo(j*42,568);x.stroke()}}
 if(k.p=='dots'){x.globalAlpha=.22;for(let a=0;a<22;a++)for(let b=0;b<21;b++){x.beginPath();x.arc(40+a*27,42+b*27,3.4,0,7);x.fill()}}
 if(k.p=='rays'||k.p=='holo'){const n=18;x.globalAlpha=k.p=='rays'?.3:.13;x.fillStyle=k.p=='rays'?'#FFE27A':'#7CF5B0';for(let j=0;j<n;j++){x.beginPath();x.moveTo(310,300);x.arc(310,300,620,j/n*TAU,(j+.5)/n*TAU);x.fill()}}
 x.globalAlpha=1;x.filter='blur(14px)';x.lineWidth=26;x.strokeStyle='rgba(0,0,0,.4)';rr(x,20,20,580,556,36);x.stroke();x.restore();
 x.lineWidth=2.5;x.strokeStyle='rgba(255,255,255,.35)';rr(x,28,28,564,540,30);x.stroke();
 x.fillStyle=k.f;x.textBaseline='alphabetic';x.font='700 70px Geist';x.letterSpacing='-2.6px';x.fillText(k.t,36,654);x.letterSpacing='-.4px';x.font='500 36px Geist';x.globalAlpha=.84;k.s.forEach((s,j)=>x.fillText(s,38,708+j*45));
 x.globalAlpha=.25;x.fillRect(38,786,544,2);x.globalAlpha=.75;x.font='500 26px Geist';x.fillText(`${i+1} of 6`,38,828);x.globalAlpha=1;const w=k.d?A.wl:A.wd;x.drawImage(w,470,797,118,118*110/360);
 x.filter='blur(5px)';x.lineWidth=12;q=x.createLinearGradient(0,0,CW,CH);q.addColorStop(0,'rgba(255,255,255,.95)');q.addColorStop(.45,'rgba(255,255,255,.15)');q.addColorStop(1,'rgba(0,0,0,.3)');x.strokeStyle=q;rr(x,0,0,CW,CH,46);x.stroke();return c}
function backArt(){const[c,x]=mk(CW*1.5,CH*1.5);x.scale(1.5,1.5);rr(x,0,0,CW,CH,46);x.clip();let q=x.createLinearGradient(0,0,CW,CH);q.addColorStop(0,'#1C5A40');q.addColorStop(1,'#07170F');x.fillStyle=q;x.fillRect(0,0,CW,CH);x.globalAlpha=.09;for(let a=0;a<8;a++)for(let b=0;b<11;b++)x.drawImage(A.icon,a*86-20+(b%2)*43,b*84-14,54,54*A.icon.height/A.icon.width);x.globalAlpha=1;x.strokeStyle='#E2FF7A';x.lineWidth=5;rr(x,26,26,CW-52,CH-52,30);x.stroke();
 x.drawImage(A.icon,CW/2-130,CH/2-165,260,260*A.icon.height/A.icon.width);x.drawImage(A.wl,CW/2-150,CH/2+95,300,300*110/360);x.filter='blur(5px)';x.lineWidth=12;q=x.createLinearGradient(0,0,CW,CH);q.addColorStop(0,'rgba(255,255,255,.8)');q.addColorStop(.5,'rgba(255,255,255,.05)');q.addColorStop(1,'rgba(0,0,0,.4)');x.strokeStyle=q;rr(x,0,0,CW,CH,46);x.stroke();return c}
// ---- the pack
const PW=500,PH=740,PK=1.6,CR=46,TY=96,PC=[540,752];
const zig=(x,y0,dir)=>{const n=33,p=[];for(let i=0;i<=n;i++)p.push([i*PW/n,y0+(i%2?0:7)*dir]);return p};
function packPath(x,crimped){x.beginPath();if(!crimped){x.roundRect(0,3,PW,PH-6,3);return}zig(x,0,1).forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));zig(x,PH,-1).reverse().forEach(p=>x.lineTo(...p));x.closePath()}
function packArt(crimped){const[c,x]=mk(PW*PK,PH*PK);x.scale(PK,PK);packPath(x,crimped);x.clip();let q=x.createLinearGradient(0,0,PW,PH);q.addColorStop(0,'#EEFF9C');q.addColorStop(.35,'#DBFB5C');q.addColorStop(1,'#A9DB2B');x.fillStyle=q;x.fillRect(0,0,PW,PH);
 // creases in the foil
 for(let i=0;i<34;i++){const a=R(i)*PW,b=R(i+50)*PH,l=30+R(i+99)*110,r=R(i+150)*3.1;x.save();x.translate(a,b);x.rotate(r);x.filter='blur(3px)';x.fillStyle=i%2?'rgba(255,255,255,.34)':'rgba(70,110,0,.15)';x.beginPath();x.moveTo(-l/2,0);x.quadraticCurveTo(0,6+R(i+9)*9,l/2,0);x.quadraticCurveTo(0,-3,-l/2,0);x.fill();x.restore()}
 x.drawImage(A.wd,30,103,262,262*110/360);x.fillStyle='#0B1A12';x.font='500 23px Geist';x.textAlign='right';x.globalAlpha=.8;x.fillText('No. 01',PW-34,155);x.globalAlpha=1;x.textAlign='left';
 x.save();rr(x,30,194,PW-60,396,34);x.clip();q=x.createRadialGradient(PW/2,390,20,PW/2,390,330);q.addColorStop(0,'#1F6A4B');q.addColorStop(1,'#071A11');x.fillStyle=q;x.fillRect(0,0,PW,PH);x.fillStyle='rgba(124,245,176,.13)';for(let j=0;j<16;j++){x.beginPath();x.moveTo(PW/2,392);x.arc(PW/2,392,460,j/16*TAU,(j+.5)/16*TAU);x.fill()}x.restore();
 x.fillStyle='#0B1A12';x.font='700 37px Geist';x.letterSpacing='-1.2px';x.fillText('Client work',32,644);x.letterSpacing='0px';x.font='500 27px Geist';x.textAlign='right';x.fillText('6 cards',PW-34,643);
 if(crimped)for(const y of[0,PH-CR]){x.fillStyle='rgba(60,100,0,.16)';x.fillRect(0,y,PW,CR);for(let i=0;i<42;i++){q=x.createLinearGradient(i*12,0,i*12+12,0);q.addColorStop(0,'rgba(255,255,255,.6)');q.addColorStop(.5,'rgba(255,255,255,0)');q.addColorStop(1,'rgba(50,90,0,.42)');x.fillStyle=q;x.fillRect(i*12,y,12,CR)}x.fillStyle='rgba(50,90,0,.28)';x.fillRect(0,y?y-3:y+CR,PW,3)}
 return c}
function puffArt(){const[c,x]=mk(PW*PK,PH*PK);x.scale(PK,PK);packPath(x,1);x.clip();const sh=(a,b)=>{x.beginPath();x.moveTo(0,CR);x.quadraticCurveTo(a,PH/2,0,PH-CR);x.lineTo(-90,PH);x.lineTo(-90,0);x.closePath();x.fill()};
 x.filter='blur(16px)';x.fillStyle='rgba(255,255,255,.55)';x.save();x.translate(30,0);x.beginPath();x.ellipse(10,PH/2,13,PH*.38,0,0,7);x.fill();x.restore();x.fillStyle='rgba(50,85,0,.42)';x.beginPath();x.ellipse(PW-2,PH/2,20,PH*.43,0,0,7);x.fill();x.fillStyle='rgba(50,85,0,.32)';x.fillRect(0,PH-CR-24,PW,20);x.fillStyle='rgba(255,255,255,.6)';x.fillRect(0,CR+8,PW,16);
 for(let i=0;i<13;i++){x.filter='blur(5px)';const a=(i+.5)/13*PW,l=30+R(i+3)*44;for(const s of[0,1]){x.fillStyle=i%2?'rgba(255,255,255,.42)':'rgba(50,85,0,.26)';x.beginPath();const y=s?PH-CR:CR;x.moveTo(a-9,y);x.lineTo(a+9,y);x.lineTo(a+(R(i+s*20)-.5)*30,y+(s?-l:l));x.fill()}}return c}
function silver(){const[c,x]=mk(PW,PH);let q=x.createLinearGradient(0,0,PW,PH);['#F4F7F5','#C6CEC9','#EEF2EF','#B4BDB7','#E3E9E5'].forEach((v,i)=>q.addColorStop(i/4,v));x.fillStyle=q;x.fillRect(0,0,PW,PH);for(let i=0;i<26;i++){x.save();x.translate(R(i)*PW,R(i+60)*PH);x.rotate(R(i+120)*3);x.filter='blur(12px)';x.fillStyle=i%2?'rgba(255,255,255,.6)':'rgba(60,90,75,.13)';x.beginPath();x.moveTo(-90,-14);x.lineTo(100,0);x.lineTo(-70,18);x.fill();x.restore()}return c}
async function load(){await document.fonts.load('700 80px Geist');await document.fonts.load('500 40px Geist');A.wd=await img('quicklee-wordmark-dark.svg');A.wl=await img('quicklee-wordmark-light.svg');A.icon=await img('quicklee-icon.svg');
 CARDS.forEach((k,i)=>{k.face=cardArt(k,i);const s=OBJ.render(k.o,-.32,.1),[c,x]=mk(680,680);x.drawImage(s,0,0);k.still=c;const[d,y]=mk(CW/2,CH/2);y.fillStyle=k.c[1];rr(y,0,0,CW/2,CH/2,23);y.fill();y.fillStyle='rgba(0,0,0,.22)';y.fill();k.side=d});
 A.back=backArt();A.flat=packArt(0);A.pack=packArt(1);A.puff=puffArt();A.sil=silver();{const[c,x]=mk(PW*PK,PH*PK);A.tex=c;A.tx=x}
 {const[c,x]=mk(400,500);x.filter='blur(28px)';x.fillStyle='#20302A';rr(x,80,80,240,340,24);x.fill();A.sh=c}
 {const[c,x]=mk(W,H);let q=x.createRadialGradient(540,560,60,540,700,1020);q.addColorStop(0,'#FBFAF6');q.addColorStop(.55,'#EDEBE4');q.addColorStop(1,'#D8D5CB');x.fillStyle=q;x.fillRect(0,0,W,H);const d=x.getImageData(0,0,W,H);let s=7;for(let i=0;i<d.data.length;i+=4){s=(s*1103515245+12345)&0x7fffffff;const n=((s>>16)%7-3)*.6;d.data[i]+=n;d.data[i+1]+=n;d.data[i+2]+=n}x.putImageData(d,0,0);A.bg=c}
 {const[c,x]=mk(W,H);A.rc=c;A.rx=x}{const[c,x]=mk(W,300);A.wc=c;A.wx=x}}
// ---- where each card is
const SLOT=[[56,702,-.1],[1024,702,.1],[56,338,.08],[1024,338,-.09],[56,1070,.09],[1024,1070,-.08]],GX=[192,540,888],GY=[512,972];
const keys=CARDS.map((k,i)=>{const f=i-2.5,[sx,sy,sr]=SLOT[i],d=i%2?1:-1;return[ // time it arrives, travel time, ease, x y scale rx ry rz
 [K.BURST,0,out,540,800,.66,0,PI*d,0],
 [K.BURST+.42+i*.012,.42,x=>out(x,3.2),540+f*128,470+Math.abs(f)*34,.47,.25,PI*d,f*.13],
 [K.BURST+.8+i*.02,.46,sm,sx,sy,.46,0,PI*d,sr],
 [h(i)+K.FLIP,K.FLIP,x=>back(x,.85),540,676,1.08,0,0,0],
 [h(i+1)+.5,.5,io,sx,sy,.46,0,d*.22,sr],
 [K.GRID+i*K.GSTEP+K.GDUR,K.GDUR,x=>back(io(x)*.6+x*.4,.7),GX[i%3],GY[i/3|0],.5,0,0,0],
 [K.STACK+i*K.SSTEP+K.SDUR,K.SDUR,io,540,PC[1]+4,.68,0,0,(R(i+3)-.5)*.05]]});
// every move starts from wherever the card is at that moment, so moves can overlap without a jump
function card(i,t){const k=keys[i];let v=k[0].slice(3);for(let j=1;j<k.length;j++){const b=k[j],u=(t-b[0]+b[1])/b[1];if(u<=0||i==5&&j==4)continue;const e=b[2](C(u));v=v.map((x,n)=>L(x,b[3+n],e));const m=Math.sin(PI*C(u));if(j==3){v[1]-=m*60;v[5]+=m*(i%2?-.12:.12)}if(j==4)v[1]+=m*46}return fin(i,t,v)}
function fin(i,t,v){const hero=sm(seg(t,h(i)+.2,.3))*(1-sm(seg(t,h(i+1)-.02,.3))),fl=sm(seg(t,2,.4))*(1-sm(seg(t,K.STACK,.3))),w=t*TAU/2.4+i*1.3;
 // the hero turns slowly while you read it, the others float
 v[4]+=hero*(.2-.4*seg(t,h(i)+.2,K.STEP))+fl*(1-hero)*Math.sin(w)*.07;v[3]+=hero*Math.sin(w)*.05+fl*Math.cos(w*.8)*.05;v[1]+=fl*Math.sin(w*.9)*6;
 const wave=Math.sin(PI*seg(t,K.GRID+.62+i*.045,.38));v[2]*=1+.055*wave*(t<K.STACK?1:0);v[1]-=14*wave*(t<K.STACK?1:0);return{x:v[0],y:v[1],s:v[2],rx:v[3],ry:v[4],rz:v[5],hero,wave}}
const basis=q=>{const c1=Math.cos(q.rx),s1=Math.sin(q.rx),c2=Math.cos(q.ry),s2=Math.sin(q.ry),c3=Math.cos(q.rz),s3=Math.sin(q.rz);return[[c3*c2,s3*c2],[c3*s2*s1-s3*c1,s3*s2*s1+c3*c1],[c3*s2*c1+s3*s1,s3*s2*c1-c3*s1],c2*c1]};
function shadow(q,a){const s=q.s*CW/240,w=Math.abs(Math.cos(q.ry))*.8+.2;g.save();g.globalAlpha=a;g.translate(q.x+q.s*26,q.y+q.s*58);g.rotate(q.rz);g.scale(s*w,s*CH/CW*240/340);g.drawImage(A.sh,-200,-250);g.restore()}
function drawCard(i,q,obj){const k=CARDS[i],[X,Y,Z,n]=basis(q),front=n>0,th=20*q.s,N=7,sd=front?1:-1;
 for(let j=0;j<=N;j++){const d=(j/N-.5)*th*sd;g.setTransform(X[0]*q.s,X[1]*q.s,Y[0]*q.s,Y[1]*q.s,q.x+Z[0]*d,q.y+Z[1]*d);if(j<N){g.drawImage(k.side,-CW/2,-CH/2,CW,CH);continue}
  if(!front){g.scale(-1,1);g.drawImage(A.back,-CW/2,-CH/2,CW,CH);g.scale(-1,1)}else{g.drawImage(k.face,-CW/2,-CH/2,CW,CH);
   // the object stands in front of the card, so it slides a little as the card turns
   const pop=obj?.76+.24*back(seg(obj.u,.16,.42),1.5):1,z=600*pop,px=-Math.sin(q.ry)*-46,py=Math.sin(q.rx)*46;g.save();g.globalAlpha=.32;g.filter='none';g.drawImage(A.sh,-CW/2+130+px*.2,-CH/2+390,380,190);g.globalAlpha=1;g.drawImage(obj?obj.c:k.still,-z/2+px,-CH/2+296-z/2+py,z,z);g.restore()}
  // foil: a rainbow that moves as the card tilts, and a hard glint
  g.save();rr(g,-CW/2,-CH/2,CW,CH,46);g.clip();const m=(q.ry*1.5+q.rx+q.rz*.6)*CW+(q.wave-.5)*(q.wave?CW*2.2:0),r=g.createLinearGradient(-CW*.7+m,-CH*.5,CW*.7+m,CH*.4);[['255,80,120',0],['255,210,80',.2],['120,255,140',.4],['80,200,255',.6],['170,110,255',.8],['255,80,160',1]].forEach(([c,p])=>r.addColorStop(p,`rgba(${c},${i==5?.3:.15})`));g.globalCompositeOperation='overlay';g.fillStyle=r;g.fillRect(-CW/2,-CH/2,CW,CH);g.globalCompositeOperation='source-over';
  const w=g.createLinearGradient(-CW*.55+m*1.3,-CH*.4,CW*.35+m*1.3,CH*.25);w.addColorStop(.36,'rgba(255,255,255,0)');w.addColorStop(.42,'rgba(255,255,255,.26)');w.addColorStop(.5,'rgba(255,255,255,.12)');w.addColorStop(.505,'rgba(255,255,255,0)');w.addColorStop(.54,'rgba(255,255,255,.12)');w.addColorStop(.57,'rgba(255,255,255,0)');g.fillStyle=w;g.fillRect(-CW/2,-CH/2,CW,CH);g.restore()}
 g.setTransform(1,0,0,1,0,0)}
// ---- pack motion
function pack(t){const w=TAU*t/T;let y=Math.sin(w*4)*8,r=Math.sin(w*2)*.012,sx=1,sy=1,vis=1;
 if(t<K.BURST){const a=seg(t,K.TEAR-.22,.22);y-=sm(a)*10;const u=seg(t,K.TEAR,K.TEARD);r+=Math.sin((t-K.TEAR)*70)*.006*Math.sin(u*PI)-.05*sm(Math.sin(u*PI));sx+=.02*Math.sin(u*PI);const q=seg(t,K.BURST-.1,.1);sy-=.05*q;sx+=.04*q;y+=20*q}
 else if(t<K.FOIL-.1){const u=t-K.BURST;sy=.95+.1*out(u/.12);sx=1.04-.06*out(u/.12);y+=10+1500*Math.max(0,u-.02)**2.1/.36;r+=-u*.16;if(u>.75)vis=0}
 else{const u=t-K.DONE,k=u>0?Math.exp(-u*5.2):0;sx+=.05*k*Math.cos(u*21);sy-=.055*k*Math.cos(u*21);y=y*sm(seg(t,K.DONE,.9))+(u>0?0:0);r*=sm(seg(t,K.DONE,.9));const p=Math.sin(PI*seg(t,K.CRIMP,K.CRIMPD));sx-=.012*p}
 return{y,r,sx,sy,vis}}
function toPack(p){g.translate(PC[0],PC[1]+p.y);g.rotate(p.r);g.scale(p.sx,p.sy);g.translate(-PW/2,-PH/2)}
const jag=x=>TY+Math.sin(x*.11)*3+Math.sin(x*.47)*2.4+(R(Math.floor(x/9))-.5)*7;
let lee=null;const leeAt=x=>{const z=440;x.drawImage(lee,PW/2-z/2+4,392-z/2,z,z)};
function gloss(t,al=1){const u=((t+.6)%3)/3,m=L(-1.1,2.1,u)*PW;const w=g.createLinearGradient(m-150,0,m+110,170);w.addColorStop(.3,'rgba(255,255,255,0)');w.addColorStop(.5,`rgba(255,255,255,${.5*al})`);w.addColorStop(.52,`rgba(255,255,255,${.16*al})`);w.addColorStop(.7,'rgba(255,255,255,0)');g.fillStyle=w;g.fillRect(0,0,PW,PH)}
const packShadow=(p,a,w=1)=>{g.save();g.globalAlpha=a;g.translate(PC[0]+16,PC[1]+34+p.y*.4);g.scale(PW/240*p.sx*w,PH/340*p.sy);g.drawImage(A.sh,-200,-250);g.restore()};
function strip(t){ // the torn top: a ribbon of foil that curls away behind the tear, then flies off
 const u=seg(t,K.TEAR,K.TEARD);if(u<=0||t>2.15)return;const fr=u*PW,n=Math.ceil(fr/6),ds=fr/n;g.save();const f=Math.max(0,t-K.BURST);if(f>0){g.translate(f*1250,-f*620+f*f*900);g.translate(PW*.75,20);g.rotate(f*5);g.translate(-PW*.75,-20)}
 let x=fr,y=TY/2,q=[];for(let i=0;i<n;i++){const d=(i+.5)*ds,a=Math.min(2.75+f*.5,(d/84)**1.2);x-=Math.cos(a)*ds;y-=Math.sin(a)*ds;q.push([x,y,a,fr-d])}
 for(let i=n-1;i>=0;i--){const[X,Y,a,s]=q[i],in_=a>1.35;g.save();g.translate(X,Y);g.rotate(a);const w=ds+1.4,hh=TY*(in_?.92:1);if(in_)g.drawImage(A.sil,C(s,0,PW-7),30,6,80,-w/2,-hh/2,w,hh);else g.drawImage(A.pack,C(s-3,0,PW-7)*PK,0,6*PK,TY*PK,-w/2,-hh/2,w,hh);g.fillStyle=in_?`rgba(20,40,30,${.3*Math.abs(Math.cos(a))})`:`rgba(40,70,0,${.42*Math.sin(Math.min(a,1.5))})`;g.fillRect(-w/2,-hh/2,w,hh);g.restore()}g.restore()}
function openPack(p,t){ // front of the pack while it is being torn and after
 const u=seg(t,K.TEAR,K.TEARD),fr=u*PW;g.save();toPack(p);g.save();g.beginPath();g.moveTo(-9,PH+20);g.lineTo(-9,jag(0));for(let x=0;x<=fr;x+=5)g.lineTo(x,jag(x));if(fr<PW){g.lineTo(fr,-20);g.lineTo(PW+9,-20)}else g.lineTo(PW+9,jag(PW));g.lineTo(PW+9,PH+20);g.closePath();g.clip();g.drawImage(A.pack,0,0,PW,PH);g.drawImage(A.puff,0,0,PW,PH);leeAt(g);gloss(t);g.restore();
 if(fr>4){g.lineWidth=5;g.lineJoin='round';g.strokeStyle='#FFFFFF';g.shadowColor='rgba(0,30,10,.4)';g.shadowBlur=6;g.beginPath();for(let x=0;x<=fr;x+=5)x?g.lineTo(x,jag(x)):g.moveTo(x,jag(x));g.stroke()}g.restore()}
// ---- the burst: ribbons of colour, then paper
const RB=['#E2FF7A','#0E9F6E','#7CF5B0','#7A5CFF','#FF5C8A','#FFC83D','#3C82FF'];
function ribbons(p,t){const u=seg(t,K.TEAR,K.TEARD);if(u<=0||t>2.35)return;const b=t-K.BURST,x=A.rx,ox=PC[0],oy=PC[1]-PH/2+TY+330+(b>0?0:p.y),r1=b<0?338+150*sm(u)+Math.sin(t*40)*5:480+1500*out(b/.5,3),r0=b<.16?300:300+1800*((b-.16)/.72)**1.7;if(r0>1500)return;
 x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);const n=30,sp=b<0?.72:L(.72,1.28,out(b/.4));for(let i=0;i<n;i++){const m=(i+.5)/n;if(b<0&&m>u*1.02)continue;const a0=(i/n-.5)*sp,a1=((i+1.06)/n-.5)*sp;x.fillStyle=RB[i%7];x.beginPath();const st=22,e=Math.min(r1,1500),wob=r=>Math.sin(r*.034-t*17+i*.35)*.017*C((r-300)/130);for(let j=0;j<=st;j++){const r=L(r0,e,j/st),a=a0+wob(r);x.lineTo(ox+Math.sin(a)*r,oy-Math.cos(a)*r)}for(let j=st;j>=0;j--){const r=L(r0,e,j/st),a=a1+wob(r);x.lineTo(ox+Math.sin(a)*r,oy-Math.cos(a)*r)}x.fill()}
 x.globalCompositeOperation='destination-in';const q=x.createRadialGradient(ox,oy,Math.max(1,r0),ox,oy,Math.max(r0+2,r1));q.addColorStop(0,b>.16?'rgba(0,0,0,0)':'#000');q.addColorStop(.14,'#000');q.addColorStop(.7,'#000');q.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=q;x.fillRect(0,0,W,H);x.globalCompositeOperation='source-over';g.drawImage(A.rc,0,0)}
function paper(t,front){const go=(t0,n,ox,oy,pw,sd,wid)=>{const a=t-t0;if(a<=0||a>3.6)return;const z=1-sm(seg(a,3,.6));for(let i=0;i<n;i++){if((i%3==0)!=front)continue;const v=(.45+R(i+sd)*.75)*pw,an=(R(i+sd+200)-.5)*wid,k=2.5,e=(1-Math.exp(-k*a))/k,x=ox+(R(i+sd+77)-.5)*300+Math.sin(an)*v*e+Math.sin(a*3+i)*14,y=oy-Math.cos(an)*v*e+(330+R(i+sd+31)*260)*(a-e)*1.0;if(y>H+30)continue;const s=(9+R(i+sd+5)*13*(front?1.25:1))*z;g.save();g.translate(x,y);g.rotate(a*(R(i+9)*9-4.5)+i);g.scale(1,Math.cos(a*(4+R(i+3)*7)+i));g.fillStyle=i%9==4?'#FFFFFF':RB[i%7];if(i%4==0){g.beginPath();g.arc(0,0,s*.55,0,7);g.fill()}else if(i%4==1){g.beginPath();for(let j=0;j<8;j++){const r=j%2?s*.28:s*.85;g.lineTo(Math.cos(j*PI/4)*r,Math.sin(j*PI/4)*r)}g.fill()}else{rr(g,-s*.7,-s*.4,s*1.4,s*.8,3);g.fill()}g.restore()}};
 go(K.BURST,190,540,PC[1]-280,2900,1,2.1);// the last confetti keeps falling across the loop point
 for(const d of[K.DONE,K.DONE-T]){go(d,26,270,PC[1]-330,900,400,2.4);go(d,26,810,PC[1]-330,900,500,2.4)}}
// ---- wrapping
function flap(side,k){ // one side of the sheet, folding over in a soft roll. The far edge follows late, the way foil does
 const n=46,hw=PW/2,ds=hw/n;let x=side<0?0:PW,z=0;g.save();for(let j=0;j<n;j++){const s=(j+.5)/n,th=PI*io(C(k*1.55-s*.55)),dx=Math.cos(th)*ds,dz=Math.sin(th)*ds,x0=x;x+=side*dx;z+=dz;const f=1+z*.00062,X0=PW/2+(x0-PW/2)*f,X1=PW/2+(x-PW/2)*f,lo=Math.min(X0,X1),w=Math.abs(X1-X0)+1.2,y0=PH/2-PH/2*f,HH=PH*f,sc=side<0?j*ds:PW-(j+1)*ds;
  if(Math.cos(th)>0)g.drawImage(A.sil,side<0?hw-j*ds-ds:hw+j*ds,0,ds,PH,lo,y0,w,HH);else g.drawImage(A.tex,sc*PK,0,ds*PK,PH*PK,lo,y0,w,HH);
  const l=Math.sin(th);g.fillStyle=side<0?`rgba(255,255,255,${.5*l*(th>1.57?1:.4)})`:`rgba(20,45,0,${.4*l})`;if(l>.02)g.fillRect(lo,y0,w,HH);if(th>PI*.8&&k<.999){g.fillStyle=`rgba(30,60,0,${.12*(1-k)})`;g.fillRect(lo,y0,w,HH)}}g.restore()}
function wrap(t,p){const u=seg(t,K.FOIL,K.FOILD),a=seg(t,K.FL,K.FD),b=seg(t,K.FR,K.FD),c=seg(t,K.CRIMP,K.CRIMPD);A.tx.setTransform(PK,0,0,PK,0,0);A.tx.clearRect(0,0,PW,PH);A.tx.drawImage(A.flat,0,0,PW,PH);leeAt(A.tx);
 return{under(){if(t<K.FOIL)return;const dy=1150*(1-out(u,3.4));g.save();g.translate(0,dy);packShadow(p,.34*u,1+.8*(1-a));toPack(p);const open=C(u*1.3-.1);g.drawImage(A.sil,0,0,PW,PH);if(a<=0||b<=0){for(const s of[-1,1])if((s<0?a:b)<=0){flap(s,0)}}g.restore()},
 over(){if(t<K.FL)return;g.save();toPack(p);if(a>0)flap(-1,a);if(b>0)flap(1,b);
  if(b>=1){g.fillStyle='rgba(50,90,0,.3)';g.fillRect(PW/2-1,0,2.5,PH);g.fillStyle='rgba(255,255,255,.5)';g.fillRect(PW/2+1.5,0,2,PH)}
  if(c>0){const x=PW*io(c);for(const y of[0,PH-CR-4]){g.save();g.beginPath();g.rect(-10,y-10,x+10,CR+18);g.clip();g.clearRect;g.drawImage(A.pack,0,0,PW,PH);g.restore();if(c<1){g.globalAlpha=sm(Math.min(c,1-c)*5);const q=g.createRadialGradient(x,y+CR/2,0,x,y+CR/2,95);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.25,'rgba(240,255,150,.8)');q.addColorStop(1,'rgba(226,255,122,0)');g.fillStyle=q;g.fillRect(x-100,y-80,200,210);g.globalAlpha=1}}}g.restore()}}}
function closed(p,t){const k=t>K.FL?out((t-K.DONE)/.3):1;packShadow(p,.34);g.save();toPack(p);g.drawImage(A.pack,0,0,PW,PH);g.save();g.globalAlpha=k;g.drawImage(A.puff,0,0,PW,PH);g.restore();if(k<1){g.globalAlpha=1-k;g.fillStyle='rgba(50,90,0,.3)';g.fillRect(PW/2-1,0,2.5,PH);g.globalAlpha=1}leeAt(g);packPath(g,1);g.clip();gloss(t,k);g.restore()}
// ---- words
const LINES=[["What's inside?",K.LOOP-T,K.BURST-.24],['Client work, sorted.',K.GRID+.1,K.DONE-.12],['All in one pack.',K.DONE-.12,K.LOOP],["What's inside?",K.LOOP,T+1]];
function words(t){const x=A.wx;x.clearRect(0,0,W,300);let mv=0;for(const[s,a,b]of LINES){const i=io((t-a)/.42),o=io((t-b)/.42);if(i<=0||o>=1)continue;if(i<1||o>0)mv=1;x.font='700 104px Geist';x.letterSpacing='-4.4px';x.textAlign='center';x.fillStyle='#0B1A12';x.fillText(s,W/2-2,190+(1-i)*150-o*150)}
 if(mv){const q=x.createLinearGradient(0,56,0,246);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(.24,'#000');q.addColorStop(.78,'#000');q.addColorStop(1,'rgba(0,0,0,0)');x.save();x.globalCompositeOperation='destination-in';x.fillStyle=q;x.fillRect(0,0,W,300);x.restore()}g.drawImage(A.wc,0,0)}
// ---- one picture
let objs={};
function prep(t){t=((t%T)+T)%T;objs={}; // 3D is drawn once a frame, the rest once a sub-frame
 if(t<2.2||t>K.FOIL-.05){const sq=t>K.TEAR-.06&&t<2.3||t>K.CRIMP&&t<K.DONE+.22,w=TAU*t/T;lee=OBJ.render('lee',-.2+Math.sin(w*2)*.24*(t>K.FL&&t<K.DONE?0:sm(seg(t,K.DONE,.8))+(t<K.BURST+1?1:0)),.08,{shut:sq,slot:'pack'})}
 CARDS.forEach((k,i)=>{const u=t-h(i);if(u>0&&u<K.STEP+.12)objs[i]={u,c:OBJ.render(k.o,-.32+1.9*(1-out(u/.86,3.4)),.1+.12*(1-out(u/.7)),{open:.25+.7*sm(seg(u,.2,.45))})}})}
function draw(t){t=((t%T)+T)%T;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.drawImage(A.bg,0,0);const p=pack(t);
 if(t<K.BURST+.8){ribbons(p,t)}words(t);paper(t,false);
 if(t<K.TEAR||t>=K.DONE){closed(p,t);paper(t,true);return}
 const Q=CARDS.map((k,i)=>[i,card(i,t)]),cur=Math.floor((t-K.HERO)/K.STEP),pr=([i])=>t>K.GRID?(t>K.STACK?i:i):i==cur?99:i==cur-1?50:t<K.HERO?-Math.abs(i-2.5):i;
 if(t<K.BURST){packShadow(p,.34);g.save();toPack(p);g.beginPath();g.rect(0,TY-14,seg(t,K.TEAR,K.TEARD)*PW,60);g.clip();g.drawImage(A.sil,0,0,PW,PH);g.fillStyle='rgba(10,40,20,.5)';g.fillRect(0,TY-14,PW,60);g.restore();openPack(p,t);g.save();toPack(p);strip(t);g.restore();return}
 const wr=t>K.FOIL-.05?wrap(t,p):null;if(wr)wr.under();
 const hid=wr&&t>K.FR+K.FD;if(!hid)Q.sort((a,b)=>pr(a)-pr(b)).forEach(([i,q])=>{const st=sm(seg(t,K.STACK+.1,.4));shadow(q,(.2+.16*q.hero)*(1-st*.75));drawCard(i,q,objs[i])});
 if(wr)wr.over();if(p.vis&&t<K.BURST+.8)openPack(p,t);if(t<2.15){g.save();g.translate(PC[0]-PW/2,PC[1]-PH/2);strip(t);g.restore()}paper(t,true)}
const moves=[[K.TEAR,K.BURST+1.1,10],[K.GRID,K.GRID+.8,6],[K.STACK,K.DONE+.35,6],[K.LOOP,K.LOOP+.42,4]];
function frame(f){const t=f/60;prep(t);let n=1;for(const[a,b,k]of moves)if(t>=a-.02&&t<b)n=k;for(let i=0;i<6;i++){const u=t-h(i);if(u>-.02&&u<.5)n=Math.max(n,8)}if(t>1.28&&t<1.75)n=14;
 if(n==1){draw(t);return}const acc=new Float32Array(W*H*4);for(let i=0;i<n;i++){draw(t+(i/n-.5+.5/n)*.6/60);const d=g.getImageData(0,0,W,H).data;for(let j=0;j<acc.length;j++)acc[j]+=d[j]}const o=g.createImageData(W,H);for(let j=0;j<acc.length;j++)o.data[j]=acc[j]/n+.5;g.setTransform(1,0,0,1,0,0);g.putImageData(o,0,0)}
