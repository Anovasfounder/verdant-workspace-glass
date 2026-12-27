// 6 s loop, 1080x1350. draw(t) paints any moment from its time alone; frame(f) averages sub-frames for motion blur.
const W=1080,H=1350,T=6,SUB=8,TAU=Math.PI*2;
const cv=document.querySelector('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';
const C=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),L=(a,b,k)=>a+(b-a)*k,sm=x=>{x=C(x);return x*x*(3-2*x)},io=x=>{x=C(x);return x<.5?4*x**3:1-(2-2*x)**3/2},out=x=>1-(1-C(x))**3;
const spring=(x,f=2.4,d=5)=>x<=0?0:1-Math.exp(-d*x)*Math.cos(f*TAU*x*.5);
const rr=(c,x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r)};
const img=s=>new Promise((r,j)=>{const i=new Image;i.onload=()=>r(i);i.onerror=()=>j(s);i.src=s});
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.imageSmoothingQuality='high';return[c,x]};
// ---- timing (seconds)
const SUCK=1.35,STEP=.085,FLY=.72,SHUT=2.72,SHUTD=.5,OPEN=4.95,OPEND=.3,OUT=5.06,OSTEP=.022,OFLY=.9;
// ---- the twelve apps: file, tile colours, logo size, where it floats, size, tilt, order in, order out
const A=[
 ['whatsapp',['#5BF07E','#1FC24E'],.64,[196,452],208,[-.42,.38,-.2],6],
 ['google-gmail',['#ffffff','#EDEFF1'],.62,[884,436],200,[-.38,-.42,.2],4],
 ['canva',['#19C9D6','#7A35EA'],.8,[146,806],196,[.2,.5,.14],8],
 ['upi',['#ffffff','#EDEFF1'],.78,[930,770],206,[.16,-.46,-.12],5],
 ['stripe',['#7F78FF','#5148EA'],.6,[186,1178],210,[.42,.36,-.17],10],
 ['slack-icon',['#ffffff','#EDEFF1'],.56,[868,1140],204,[.4,-.36,.2],9],
 ['notion-icon',['#ffffff','#EDEFF1'],.62,[416,352],150,[-.5,.12,.13],2],
 ['google-drive',['#ffffff','#EDEFF1'],.6,[654,340],158,[-.46,-.2,-.16],1],
 ['google-calendar',['#ffffff','#EDEFF1'],.6,[98,1000],134,[.12,.55,-.24],7],
 ['figma',['#3A3A3F','#1B1B1F'],.6,[978,972],140,[.2,-.5,.26],3],
 ['zoom',['#4B9BFF','#0B5CFF'],.72,[446,1256],146,[.52,.1,.12],11],
 ['trello',['#3A8DF5','#0A5AD0'],.62,[668,1250],140,[.5,-.16,-.2],0],
];
const ART={};
async function load(){
 await document.fonts.load('700 80px Geist');await document.fonts.load('500 40px Geist');
 ART.lock=await img('quicklee-lockup-light.svg');ART.lee=await img('quicklee-icon.svg');
 for(const a of A){const i=await img('logos/'+a[0]+'.svg'),N=512,R=122,[c,x]=mk(N,N);
  rr(x,0,0,N,N,R);x.clip();let q=x.createLinearGradient(a[0]=='canva'?0:N*.3,0,N*.75,N);q.addColorStop(0,a[1][0]);q.addColorStop(1,a[1][1]);x.fillStyle=q;x.fillRect(0,0,N,N);
  const b=a[2]*N,r=i.naturalWidth/i.naturalHeight,w=r>1?b:b*r,h=r>1?b/r:b;
  x.save();x.shadowColor='rgba(0,20,10,.22)';x.shadowBlur=14;x.shadowOffsetY=7;x.drawImage(i,(N-w)/2,(N-h)/2,w,h);x.restore();
  // puffy edge: light from the top left, soft shade at the bottom right
  x.save();x.filter='blur(9px)';x.lineWidth=20;q=x.createLinearGradient(0,0,N,N);q.addColorStop(0,'rgba(255,255,255,.95)');q.addColorStop(.45,'rgba(255,255,255,.1)');q.addColorStop(.6,'rgba(0,0,0,.04)');q.addColorStop(1,'rgba(0,0,0,.3)');x.strokeStyle=q;rr(x,0,0,N,N,R);x.stroke();x.restore();
  q=x.createRadialGradient(N*.25,-N*.1,0,N*.25,-N*.1,N*.85);q.addColorStop(0,'rgba(255,255,255,.34)');q.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=q;x.fillRect(0,0,N,N);
  a.face=c;const light=a[1][1]=='#EDEFF1',[sc,sx]=mk(256,256);sx.fillStyle=light?'#C9CFCB':a[1][1];rr(sx,0,0,256,256,61);sx.fill();if(!light){sx.fillStyle='rgba(0,0,0,.28)';rr(sx,0,0,256,256,61);sx.fill()}a.side=sc}
 {const[c,x]=mk(400,400);x.filter='blur(26px)';x.fillStyle='#10281C';rr(x,90,90,220,220,56);x.fill();ART.sh=c}
 // paper-like background with a very quiet grain, the same in every frame
 {const[c,x]=mk(W,H);let q=x.createRadialGradient(430,420,80,560,720,1000);q.addColorStop(0,'#FAFBF4');q.addColorStop(.6,'#ECEFE4');q.addColorStop(1,'#D9DFD2');x.fillStyle=q;x.fillRect(0,0,W,H);const d=x.getImageData(0,0,W,H);let s=7;for(let i=0;i<d.data.length;i+=4){s=(s*1103515245+12345)&0x7fffffff;const n=((s>>16)%7-3)*.7;d.data[i]+=n;d.data[i+1]+=n;d.data[i+2]+=n}x.putImageData(d,0,0);ART.bg=c}
 pouchArt();
}
// ---- pouch: a browser tab you can zip. Local units, body top is y=0
const PW=640,PH=690,TABW=212,TABH=66,ZX=PW/2+44,ZL=430,HW=128;
function outline(c,r=46){c.beginPath();c.moveTo(0,r);c.lineTo(0,-TABH+30);c.quadraticCurveTo(0,-TABH,30,-TABH);c.lineTo(TABW-30,-TABH);c.quadraticCurveTo(TABW,-TABH,TABW,-TABH+28);c.lineTo(TABW,-20);c.quadraticCurveTo(TABW,0,TABW+20,0);c.lineTo(PW-r,0);c.quadraticCurveTo(PW,0,PW,r);c.lineTo(PW,PH-r);c.quadraticCurveTo(PW,PH,PW-r,PH);c.lineTo(r,PH);c.quadraticCurveTo(0,PH,0,PH-r);c.closePath()}
const PAD=90,K=1.5;
function pouchArt(){
 const w=(PW+PAD*2)*K,h=(PH+TABH+PAD*2)*K,on=(x,f)=>{x.save();x.scale(K,K);x.translate(PAD,PAD+TABH);f();x.restore()};
 {const[c,x]=mk(w,h);on(x,()=>{outline(x);x.save();x.clip();let q=x.createLinearGradient(0,-TABH,PW,PH);q.addColorStop(0,'#1F4A34');q.addColorStop(.4,'#123322');q.addColorStop(1,'#081C12');x.fillStyle=q;x.fillRect(-9,-99,PW+99,PH+199);
   q=x.createRadialGradient(150,60,0,150,60,560);q.addColorStop(0,'rgba(150,255,195,.20)');q.addColorStop(1,'rgba(150,255,195,0)');x.fillStyle=q;x.fillRect(0,-99,PW,PH+99);
   x.filter=`blur(${7*K}px)`;x.lineWidth=16;q=x.createLinearGradient(0,-TABH,PW,PH);q.addColorStop(0,'rgba(190,255,215,.75)');q.addColorStop(.4,'rgba(160,255,200,.14)');q.addColorStop(.62,'rgba(0,0,0,.12)');q.addColorStop(1,'rgba(0,0,0,.75)');x.strokeStyle=q;outline(x);x.stroke();x.filter='none';
   // zip channel
   x.fillStyle='rgba(0,0,0,.2)';rr(x,ZX-48,-40,96,ZL+70,26);x.fill();x.strokeStyle='rgba(170,255,205,.13)';x.lineWidth=1.5;rr(x,ZX-48,-40,96,ZL+70,26);x.stroke();
   // stitching
   x.setLineDash([9,8]);x.lineWidth=2;x.strokeStyle='rgba(190,255,215,.22)';x.save();x.translate(PW/2,PH/2-TABH/2);x.scale(1-34/PW,1-34/PH);x.translate(-PW/2,-PH/2+TABH/2);outline(x,34);x.stroke();x.restore();x.setLineDash([]);
   x.restore();
   x.drawImage(ART.lee,26,-TABH+19,42,42*ART.lee.naturalHeight/ART.lee.naturalWidth);x.fillStyle='#E9FFF0';x.font='500 21px Geist';x.textBaseline='middle';x.fillText('quicklee.pro',74,-TABH+40);
   const lw=452,lh=lw*190/700;x.save();x.shadowColor='rgba(0,0,0,.45)';x.shadowBlur=14*K;x.shadowOffsetY=6*K;x.drawImage(ART.lock,48,PH-lh-54,lw,lh);x.restore()});ART.front=c}
 {const[c,x]=mk(w,h);on(x,()=>{x.filter=`blur(${26*K}px)`;x.fillStyle='#0A2416';outline(x);x.fill()});ART.psh=c}
}
const steel=(x0,y0,x1,y1)=>{const q=g.createLinearGradient(x0,y0,x1,y1);q.addColorStop(0,'#FFFFFF');q.addColorStop(.28,'#D5DAD8');q.addColorStop(.52,'#858D8A');q.addColorStop(.7,'#C9CFCC');q.addColorStop(1,'#5C6461');return q};
// half width of the opening at height y, when the slider is d down
const half=(y,d,o)=>y>=d?0:HW*o*(1-y/d)**1.12;
function pouchState(t){ // o: how open 0..1, d: slider depth
 let o;if(t<SHUT)o=1;else if(t<OPEN)o=1-io((t-SHUT)/SHUTD);else o=out((t-OPEN)/OPEND);
 const breathe=Math.sin(t/T*TAU*2);
 let s=L(1,.83,sm(o));const k=t-(SHUT+SHUTD);if(k>0&&t<OPEN)s*=1+.035*Math.exp(-k*7)*Math.sin(k*24);
 let sq=0;A.forEach((a,i)=>{const u=t-(SUCK+a[6]*STEP+FLY*.93);if(u>0&&u<.35)sq+=Math.exp(-u*13)*Math.sin(u*30)*.012});
 const pre=t>OPEN-.32&&t<OPEN+.05?Math.sin(C((t-(OPEN-.32))/.37)*Math.PI):0; // holds its breath before bursting
 return{o,d:L(16,ZL-20,o),s:s*(1-pre*.03),sx:1-sq+pre*.02,sy:1+sq-pre*.02,rot:Math.sin(t/T*TAU)*.008+pre*Math.sin(t*75)*.006,y:breathe*3}}
const PC=[540,804];
function toPouch(p){g.translate(PC[0],PC[1]+p.y);g.rotate(p.rot);g.scale(p.s*p.sx,p.s*p.sy);g.translate(-PW/2,-(PH-TABH)/2)}
const world=(p,x,y)=>[PC[0]+(x-PW/2)*p.s,PC[1]+p.y+(y-(PH-TABH)/2)*p.s];
const edge=(p,side)=>{const n=26,a=[];for(let i=0;i<=n;i++){const y=p.d*i/n;a.push([ZX+side*half(y,p.d,p.o),y])}return a};
function lining(p){if(p.o<.01)return;g.save();toPouch(p);const l=edge(p,-1),r=edge(p,1);g.beginPath();g.moveTo(l[0][0]-4,2);g.lineTo(r[0][0]+4,2);r.forEach(q=>g.lineTo(q[0]+4,q[1]));l.slice().reverse().forEach(q=>g.lineTo(q[0]-4,q[1]));g.closePath();const q=g.createLinearGradient(0,0,0,p.d);q.addColorStop(0,'#C9F25E');q.addColorStop(.35,'#7FBF45');q.addColorStop(1,'#1F5A34');g.fillStyle=q;g.fill();g.restore()}
function front(p){
 g.save();toPouch(p);g.save();
 if(p.o>.01){g.beginPath();g.rect(-200,-200,PW+400,PH+500);const l=edge(p,-1),r=edge(p,1);g.moveTo(l[0][0],-100);l.forEach(q=>g.lineTo(...q));r.slice().reverse().forEach(q=>g.lineTo(...q));g.lineTo(r[0][0],-100);g.closePath();g.clip('evenodd')}
 g.drawImage(ART.front,-PAD,-PAD-TABH,PW+PAD*2,PH+TABH+PAD*2);g.restore();
 if(p.o>.01)for(const s of[-1,1]){const e=edge(p,s),n=e.length-1;
  // the folded-back flap: wide at the top, nothing at the slider
  const f=i=>[e[i][0]+s*(46*p.o*(1-i/n)**.8+2),e[i][1]+(i==0?0:8*(1-i/n))];
  g.save();g.shadowColor='rgba(0,10,4,.55)';g.shadowBlur=20*p.s;g.shadowOffsetX=s*8;g.shadowOffsetY=10;g.beginPath();e.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));for(let i=n;i>=0;i--)g.lineTo(...f(i));g.closePath();const x0=ZX+s*HW*p.o,q=g.createLinearGradient(x0-s*70,0,x0+s*52,30);q.addColorStop(0,'#A9DB55');q.addColorStop(.5,'#E2FF7A');q.addColorStop(.78,'#F4FFC0');q.addColorStop(1,'#93C848');g.fillStyle=q;g.fill();g.restore()}
 // teeth: apart above the slider, locked below it
 const N=21,gap=(ZL-6)/N;for(let i=0;i<N;i++){const y=14+i*gap,s=i%2?1:-1;for(const side of y<p.d+10?[-1,1]:[s]){const h=half(y,p.d,p.o),up=y<p.d+10&&p.o>.02;if(up&&(side!=s))continue;
   const x=ZX+side*(up?h+4:0),a=up?side*-.26*p.o*C(1-y/p.d+.25):0;g.save();g.translate(x,y);g.rotate(a);const w=40,x0=up?(side<0?-w+8:-8):(side<0?-w+7:-7);g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=5;g.shadowOffsetY=4;g.fillStyle=steel(0,-7,0,7);rr(g,x0,-6.5,w,13,6);g.fill();g.shadowColor='transparent';g.fillStyle='rgba(255,255,255,.75)';rr(g,x0+5,-4.5,w-12,2.4,1.2);g.fill();g.restore()}}
 // end stop
 g.fillStyle=steel(0,ZL+4,0,ZL+16);rr(g,ZX-17,ZL+6,34,12,5);g.fill();
 g.restore()}
function slider(p,t){g.save();toPouch(p);g.translate(ZX,p.d);
 // the pull hangs down, flips up as the zip shuts, and swings to rest
 const k=t-(SHUT+SHUTD);let a=0;if(t>SHUT&&t<SHUT+SHUTD)a=-.16*Math.sin((t-SHUT)/SHUTD*Math.PI);if(k>0&&t<OPEN)a=.34*Math.exp(-k*3.2)*Math.sin(k*15);if(t>=OPEN)a=.3*Math.exp(-(t-OPEN)*4)*Math.sin((t-OPEN)*17);a+=Math.sin(t/T*TAU*2)*.03;
 g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=14;g.shadowOffsetY=9;
 g.beginPath();g.moveTo(-30,-26);g.quadraticCurveTo(-33,-36,-22,-36);g.lineTo(22,-36);g.quadraticCurveTo(33,-36,30,-26);g.lineTo(21,24);g.quadraticCurveTo(18,34,8,34);g.lineTo(-8,34);g.quadraticCurveTo(-18,34,-21,24);g.closePath();g.fillStyle=steel(-30,-36,30,34);g.fill();g.shadowColor='transparent';g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=2;g.stroke();
 g.save();g.translate(0,-4);g.rotate(a);g.shadowColor='rgba(0,0,0,.5)';g.shadowBlur=14;g.shadowOffsetY=10;
 g.beginPath();g.roundRect(-19,-8,38,112,[13,13,17,17]);g.roundRect(-9,4,18,34,8);g.fillStyle=steel(-22,0,24,96);g.fill('evenodd');g.shadowColor='transparent';g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=1.8;g.beginPath();g.roundRect(-18,-7,36,110,[12,12,16,16]);g.stroke();
 g.fillStyle='#E2FF7A';rr(g,-11,50,22,42,7);g.fill();g.fillStyle='rgba(255,255,255,.6)';rr(g,-7,54,4,34,2);g.fill();g.restore();
 g.fillStyle=steel(-10,-14,10,8);rr(g,-13,-14,26,19,8);g.fill();g.restore()}
// ---- one app at time t: null when it is inside and hidden
function app(i,t){const a=A[i],n=a[6],[hx,hy]=a[3],p=pouchState(t);let u,mode;const t0=SUCK+n*STEP,o0=OUT+(11-n)*OSTEP;
 if(t<t0){u=0}else if(t<t0+FLY){const k=(t-t0)/FLY;u=k<.16?-.05*Math.sin(k/.16*Math.PI):((k-.16)/.84)**2.1}else if(t<o0)return null;else{const k=(t-o0)/OFLY;u=1-spring(k*1.25,1.5,6.2);if(k>=1)u=0}
 // springs left over at the loop point fade to exactly zero
 if(t>5.7&&t>=o0)u*=1-sm((t-5.7)/.3);
 const dx=((i*37)%7-3)*13;const[ax,ay]=world(p,ZX+dx*.5,-96),[bx,by]=world(p,ZX+dx*.2,300);const cx=ax+(hx-ax)*.25,cy=Math.min(ay-190,hy-120)<215?215:Math.min(ay-190,hy-120);
 let x,y,s,q=u,V=.72;
 if(u<=V){const k=u/V;if(k<0){x=hx+(hx-540)*-k*1.4;y=hy+(hy-760)*-k*1.4}else{x=(1-k)**2*hx+2*(1-k)*k*cx+k*k*ax;y=(1-k)**2*hy+2*(1-k)*k*cy+k*k*ay}}else{const k=(u-V)/(1-V);x=L(ax,bx,k);y=L(ay,by,k)}
 s=a[4]*L(1,118*p.s/a[4],sm(u/V))*(u>V?L(1,.8,(u-V)/(1-V)):1);
 const f=1-sm(u/.5),w=TAU*t/T,ph=i*1.7;x+=Math.sin(w*(1+i%2)+ph)*7*f;y+=Math.sin(w*(2-i%2)+ph*2)*11*f;
 const r=a[5],spin=sm(u/V);return{x,y,s,rx:L(r[0],.15,spin)+Math.sin(w*2+ph)*.07*f+Math.sin(spin*Math.PI)*.5,ry:L(r[1],0,spin)+Math.cos(w+ph)*.09*f+Math.sin(spin*Math.PI)*(i%2?.6:-.6),rz:L(r[2],dx*.004,spin)+Math.sin(w+ph)*.035*f+Math.sin(spin*Math.PI)*(i%2?-.35:.35),inn:u>V,u,z:a[4]}}
function tile(a,q){const{rx,ry,rz,s}=q,c1=Math.cos(rx),s1=Math.sin(rx),c2=Math.cos(ry),s2=Math.sin(ry),c3=Math.cos(rz),s3=Math.sin(rz);
 // columns of Rz*Ry*Rx: x axis, y axis, normal
 const X=[c3*c2,s3*c2],Y=[c3*s2*s1-s3*c1,s3*s2*s1+c3*c1],Z=[c3*s2*c1+s3*s1,s3*s2*c1-c3*s1],th=.17,n=11;
 g.save();for(let i=0;i<=n;i++){const k=(i/n-1)*th*s,m=i==0||i==n-1?.985:1;g.setTransform(X[0]*m,X[1]*m,Y[0]*m,Y[1]*m,q.x+Z[0]*k,q.y+Z[1]*k);g.drawImage(i==n?a.face:a.side,-s/2,-s/2,s,s)}
 // a sheen that slides as the tile turns
 rr(g,-s/2,-s/2,s,s,s*.238);g.clip();const m=(ry*1.1+rx*.6)*s;const w=g.createLinearGradient(-s*.6+m,-s*.6,s*.5+m,s*.3);w.addColorStop(.3,'rgba(255,255,255,0)');w.addColorStop(.46,'rgba(255,255,255,.3)');w.addColorStop(.5,'rgba(255,255,255,.1)');w.addColorStop(.62,'rgba(255,255,255,0)');g.fillStyle=w;g.fillRect(-s/2,-s/2,s,s);g.restore()}
const shadow=(q,al=.3)=>{const k=q.s*1.82;g.save();g.globalAlpha=al*(1-sm(q.u/.75));g.drawImage(ART.sh,q.x-k/2+q.s*.12,q.y-k/2+q.s*.3,k,k);g.restore()};
const[wc,wx]=mk(W,300);
function words(t){ // the two lines swap in place, rolling behind a soft edge
 wx.clearRect(0,0,W,300);const line=(s,k,dir)=>{if(k<=0)return;wx.save();wx.font='700 124px Geist';wx.letterSpacing='-5px';wx.textAlign='center';wx.fillStyle='#0B1A12';wx.fillText(s,W/2-2,196+(1-k)*150*dir);wx.restore()};
 const sw=SHUT+.3,k1=io((t-sw)/.36),k2=io((t-OPEN)/.36);
 if(t<sw+.36)line('12 apps.',1-k1,-1);if(t>sw&&t<OPEN)line('One tab.',k1,1);if(t>=OPEN){line('One tab.',1-k2,1);line('12 apps.',k2,-1)}
 if(k1>0&&k1<1||k2>0&&k2<1){const q=wx.createLinearGradient(0,60,0,250);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(.24,'#000');q.addColorStop(.76,'#000');q.addColorStop(1,'rgba(0,0,0,0)');wx.save();wx.globalCompositeOperation='destination-in';wx.fillStyle=q;wx.fillRect(0,0,W,300);wx.restore()}
 g.drawImage(wc,0,0)}
function draw(t){t=((t%T)+T)%T;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.drawImage(ART.bg,0,0);words(t);const p=pouchState(t);
 g.save();g.globalAlpha=.42;toPouch(p);g.drawImage(ART.psh,-PAD+12,-PAD-TABH+38,PW+PAD*2,PH+TABH+PAD*2);g.restore();
 lining(p);const Q=A.map((a,i)=>[a,app(i,t)]).filter(q=>q[1]).sort((a,b)=>a[1].z-b[1].z);
 Q.filter(q=>q[1].inn).sort((a,b)=>a[1].y-b[1].y).forEach(q=>tile(q[0],q[1]));
 if(p.o>.05){ /* shade falling into the opening */ g.save();toPouch(p);const l=edge(p,-1),r=edge(p,1);g.beginPath();l.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));r.slice().reverse().forEach(q=>g.lineTo(...q));g.closePath();const q=g.createLinearGradient(0,0,0,p.d);q.addColorStop(0,'rgba(8,40,20,0)');q.addColorStop(.7,'rgba(8,40,20,.75)');g.fillStyle=q;g.fill();g.restore()}
 front(p);slider(p,t);const O=Q.filter(q=>!q[1].inn);O.forEach(q=>{shadow(q[1]);tile(q[0],q[1])});g.setTransform(1,0,0,1,0,0)}
// sub-frames only where things move fast
function frame(f){const t=f/60,fast=t>SUCK-.05&&t<SHUT+SHUTD+.4||t>OPEN-.05&&t<5.75,n=t>OPEN+.05&&t<5.5?18:fast?SUB:1;if(n==1){draw(t);return}const acc=new Float32Array(W*H*4);for(let i=0;i<n;i++){draw(t+(i/n-.5+.5/n)*.62/60);const d=g.getImageData(0,0,W,H).data;for(let j=0;j<acc.length;j++)acc[j]+=d[j]}const o=g.createImageData(W,H);for(let j=0;j<acc.length;j++)o.data[j]=acc[j]/n+.5;g.putImageData(o,0,0)}
window.ready=load();
