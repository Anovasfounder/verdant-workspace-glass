// Every picture is a list of flat squares [x,y,w,h,colour] on Lee's own 10-unit grid. Shared by the stills and the moving version.
(function(g){
const V='#7A5CFF',VD='#4A2BD1',G='#FFC83D',GD='#E8960C',K='#FF4F8B',W='#FFFFFF',INK='#0B0D12';
const C=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),hx=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),css=c=>'#'+c.map(v=>Math.round(C(v,0,255)).toString(16).padStart(2,'0')).join('');
const ramp=(st,k)=>{for(let i=1;i<st.length;i++)if(k<=st[i][0])return mix(hx(st[i-1][1]),hx(st[i][1]),C((k-st[i-1][0])/(st[i][0]-st[i-1][0])));return hx(st[st.length-1][1])};
const R=i=>{const x=Math.sin(i*127.1+11.7)*43758.5453;return x-Math.floor(x)};
const cells=d=>[...d.matchAll(/M(-?\d+) (-?\d+)h(\d+)v(\d+)/g)].flatMap(m=>{const[x,y,w,h]=m.slice(1).map(Number),o=[];for(let a=0;a<w;a+=10)for(let b=0;b<h;b+=10)o.push([x+a,y+b]);return o});
const px=(c,l)=>l.map(([x,y,w=1,h=1])=>[x,y,w*10,h*10,c]);
// tail: lime where it meets Lee, then gold, pink and violet at the tip, like a rocket trail
const TAIL=[[0,'#8FDB5F'],[.22,'#C9F06B'],[.45,'#FFD24A'],[.68,'#FF7A6B'],[.85,'#FF4F9A'],[1,'#8A63FF']];
function order(x,y){return y>=60?C((150-y)/150):y>=30&&x>=150?C(.82+(y-10)/40*.18):C((150-y)/150*.92)}
function lee(p,o={}){const out=[],dy=o.dy||0;
 cells(p.tail).forEach(([x,y])=>out.push([x,y,10,10,css(ramp(TAIL,o.plain?0:order(x,y)))]));
 cells(p.body).forEach(([x,y])=>out.push([x,y,10,10,css(mix(hx('#7CF5B0'),hx('#0E9F6E'),C(((x-10)*170+(y-10)*150)/51400)))]));
 out.push(...px('#E6FFC7',[[40,120,4,3]]),...px(W,[[20,70],[70,70],[20,80,2],[70,80,2],[50,100]]),...px('#06140C',[[30,70],[80,70],[50,90]]));
 out.push(...px(V,[[10,30,4],[20,10,2],[20,0]]),...px(VD,[[50,30],[40,10],[30,0]]),...px(G,[[10,40,4],[20,20,2]]),...px(GD,[[50,40],[40,20]]),...px(G,[[20,-20],[10,-10,3]]),...px('#FFF1B8',[[20,-10]]));
 out.push(...px(V,[[30,110],[30,120,2],[70,120,2],[80,110]]),...px(VD,[[30,130],[80,130]]),...px(G,[[50,120,2]]));
 if(o.shades!==undefined){const s=o.shades,g=o.glint??1;out.push(...px(INK,[[0,70+s,10],[10,80+s,4],[60,80+s,4],[20,90+s,2],[70,90+s,2]]));
  // the fireworks reflected in the lenses
  if(g)out.push(...[[20,75,K],[25,80,K],[30,85,G],[70,75,K],[75,80,K],[80,85,G]].map(([x,y,c])=>[x,y+s,5,5,c]),[30,75+s,5,5,W],[80,75+s,5,5,W])}
 return dy?out.map(([x,y,w,h,c])=>[x,y+dy,w,h,c]):out}
const tip=px('#FF8A3D',[[200,10]]).concat(px(G,[[200,-10],[200,30],[180,10],[220,10]]),px(K,[[190,0],[210,0],[190,20],[210,20]]),[[202,-22,6,6,V],[202,46,6,6,V],[234,12,6,6,V],[227,-15,6,6,G],[177,-15,6,6,G],[227,39,6,6,G]]);
function burst(cx,cy,age,R0,cols,n=18,rings=5){const o=[];if(age<=0||age>1.7)return o;const e=1-Math.exp(-age*4.2),f=C(1-(age-.75)/.95);for(let j=1;j<=rings;j++)for(let i=0;i<n;i++){const a=(i+(j%2)*.5)/n*6.2832,r=R0*e*j/rings,s=j==rings?7:5;if(R(i*7+j*31)>f*1.15)continue;const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r+age*age*20*j/rings;const c=j==rings?(age<.35?W:cols[0]):cols[(j+(age*7|0))%cols.length];o.push([Math.round(x/5)*5,Math.round(y/5)*5,s>5?10:5,s>5?10:5,css(mix(hx('#150F3D'),hx(c),.25+.75*f))])}return o}
const DG={2:['1111','0001','0001','1111','1000','1111'],0:['1111','1001','1001','1001','1001','1111'],6:['1111','1000','1111','1001','1001','1111'],7:['1111','0001','0011','0010','0110','0100']};
const digits=(s,y0,lit)=>[...s].flatMap((n,i)=>DG[n].flatMap((r,y)=>[...r].flatMap((b,x)=>b=='1'?[[i*50+x*10,y0+y*10,10,10,css(lit?ramp([[0,'#FFF3B0'],[.35,'#FFC83D'],[1,'#FF5F86']],y/5):ramp([[0,'#5A52A8'],[1,'#3A3380']],y/5))]]:[])));
const BL=[[-110,70,40],[-70,110,30],[-40,85,30],[-10,45,50],[40,60,40],[80,35,40],[120,65,40],[160,50,40],[200,95,30],[230,75,30],[260,105,40]];
/* midnight. boom at 2 s: 2026 turns to 2027 and the glasses land */
const FW=[[95,40,2,185,[G,K,V],26,7],[-35,-15,2.45,75,[K,W],14,4],[232,-5,2.8,80,[V,'#7CF5B0'],14,4],[95,-55,3.3,70,['#E2FF7A',G],14,4],[-30,40,3.75,70,[V,K],14,4],[225,30,4.1,75,[G,K],14,4],[60,-50,4.5,75,[K,V],14,4]];
function scene(p,t,still){const o=[];const lights=FW.map(([x,y,a,r])=>[x,y,C(Math.exp(-(t-a)*(a==2?1.5:2.4)))*(t>=a?1:0)*(r/110)]);
 for(let y=-110;y<290;y+=10)for(let x=-110;x<300;x+=10){let c=ramp([[0,'#0A0B2E'],[.55,'#1C1250'],[1,'#4A1D6E']],(y+110)/400),q=0;for(const[a,b,k]of lights)q+=k*Math.exp(-((x-a)**2+(y-b)**2)/16000);q=Math.floor(q*7+R(x*3+y*17)*.7)/7;c=mix(c,hx('#8B3FA8'),C(q*.62));o.push([x,y,10,10,css(c)])}
 for(let i=0;i<34;i++)if(R(i+9)+.25*Math.sin(t*5+i*3)>.3)o.push([Math.round((R(i)*400-105)/5)*5,Math.round((R(i+50)*230-105)/5)*5,5,5,R(i+80)>.5?'#C9BEFF':'#8172DC']);
 for(const[x,y,a,r,c]of FW){const u=(t-a+.75)/.75;if(u>0&&u<1&&a!=2||a==2&&u>0&&u<1){const Y=230+(y-230)*(1-(1-u)**2);for(let i=0;i<5;i++)o.push([x,Math.round((Y+i*10)/5)*5,5,10,css(mix(hx(i?G:W),hx('#1C1250'),i/5))])}}
 for(const[x,y,a,r,c,n,k]of FW)o.push(...burst(x,y,t-a,r,c,n,k));
 BL.forEach(([x,h,w],i)=>{const y=235-h;o.push([x,y,w,300-y,'#0B0A26'],[x,y,w,5,'#2B2163']);for(let a=x+5;a<x+w-5;a+=10)for(let b=y+15;b<285;b+=15)if(R(a*3+b*7+(Math.floor(t*1.3+R(a+b)*4)))>.52)o.push([a,b,5,5,R(a+b*3)>.3?'#FFC83D':'#FF7FB0'])});
 const on=t>=2,hop=t<2?Math.max(0,Math.sin(C((t%.5)/.3)*Math.PI))*10*(t>.45?1:0):Math.max(0,Math.sin(C((t-2)/.45)*Math.PI))*35,dy=-Math.round(hop/5)*5,k=C((t-2.25)/.4),drop=on&&t>2.25?-Math.round((1-k*k)*190/5)*5:undefined;
 const L=lee(p,{dy,shades:drop,glint:t>2.7?1:0,plain:!on});if(on){const f=Math.floor(t*8);for(let i=0;i<14;i++){const a=R(i+f*3)*6.28,r=12+R(i*5+f)*26;L.push([Math.round((180+Math.cos(a)*r)/5)*5,Math.round((25+dy+Math.sin(a)*r-6)/5)*5,5,5,[G,K,W,V][i%4]])}}
 const D=digits(on?'2027':'2026',165,on||(t%.5)<.12&&t>.45);
 D.forEach(([x,y])=>o.push([x-5,y-5,20,20,'#0A0922']));L.forEach(([x,y,w,h])=>w>=10&&o.push([x-5,y-5,w+10,h+10,'#0A0922']));o.push(...D,...L);
 return {rects:o,flash:on?C(1-(t-2)/.22)*.85:0,dark:still?0:Math.max(C(1-t/.25),C((t-5.7)/.3))}}
g.ART={lee,tip,scene,cells,V,G,K,W};
})(typeof window=='undefined'?globalThis:window);
