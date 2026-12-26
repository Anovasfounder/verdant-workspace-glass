// Draws the New Year logo from the Christmas files' own Lee and wordmark: node build.cjs
const fs=require('fs'),P=__dirname,X=P+'/../christmas-logo/quicklee-christmas-';const {chromium}=require('playwright');
const src=fs.readFileSync(X+'on-dark.svg','utf8');
const lee=src.match(/<g shape-rendering="crispEdges">([\s\S]*?fill="#06140C"\/>)/)[1];
const defs=src.match(/<defs>[\s\S]*?<\/defs>/)[0];
const word=fs.readFileSync(P+'/../motion/a/logo.svg','utf8').match(/scale\(1\.4\)"[^>]*><path d="([^"]+)"/)[1].replace('M110 10h10v10h-10z','');
const V='#6D4AFF',VD='#4A2BD1',G='#FFC83D',GD='#E8960C',W='#FFFFFF',K='#FF5C8A';
const px=(c,l,s=10)=>l.map(([x,y,w=1,h=1])=>`<path d="M${x} ${y}h${w*s}v${h*s}h${-w*s}z" fill="${c}"/>`).join('');
const outfit=px(V,[[10,30,4],[20,10,2],[20,0]])+px(VD,[[50,30],[40,10],[30,0]])+px(G,[[10,40,4],[20,20,2]])+px(GD,[[50,40],[40,20]])
 +px(G,[[20,-20],[10,-10,3]])+px('#FFF1B8',[[20,-10]])            // star on the hat
 +px(V,[[30,110],[30,120,2],[70,120,2],[80,110]])+px(VD,[[30,130],[80,130]])+px(G,[[50,120,2]]); // bow tie
const tail=px(V,[[130,20],[140,80],[120,130]])+px(G,[[160,10],[120,50],[150,110]])+px(K,[[130,100],[130,60]]);
const sparks=px(G,[[200,0],[200,-20],[200,20],[180,0],[220,0]])+px(K,[[190,-10],[210,-10],[190,10],[210,10]]);
const dot=px(G,[[110,10]])+[[113,2,4,5,G],[113,23,4,4,G],[102,13,5,4,G],[123,13,5,4,G],[104,4,4,4,K],[122,4,4,4,K],[104,22,4,4,V],[122,22,4,4,V],[113,13,4,4,W]].map(([x,y,w,h,c])=>`<path d="M${x} ${y}h${w}v${h}h${-w}z" fill="${c}"/>`).join('');
const mark=(c,spark=1)=>`<g shape-rendering="crispEdges">${lee}${outfit}${tail}${spark?sparks:''}</g>`;
const svg=(vb,w,h,b)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}" role="img" aria-label="Quicklee"><title>Quicklee</title>${defs}${b}</svg>`;
const lock=(fill,c)=>svg('-5 -25 725 200',1450,400,mark(c)+`<g transform="translate(205 20) scale(1.4)" shape-rendering="crispEdges"><path d="${word}" fill="${fill}"/>${dot}</g>`);
// profile picture: midnight, pixel fireworks, 2027
const burst=(x,y,c,d,r)=>{const o=[];for(const[a,b]of[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]])for(let i=2;i<=r;i++){if(a&&b&&i==r)continue;o.push([x+a*i*10,y+b*i*10,i==r?d:c])}return px(W,[[x,y]])+o.map(([x,y,c])=>px(c,[[x,y]])).join('')};
const DG={2:['111','001','111','100','111'],0:['111','101','101','101','111'],7:['111','001','001','010','010']};
const year=[...'2027'].map((n,i)=>DG[n].map((r,y)=>[...r].map((b,x)=>b=='1'?px('#FFC83D',[[25+i*40+x*10,190+y*10]]):'').join('')).join('')).join('');
const stars=px('#8E7BFF',[[-70,90],[250,110],[190,-70],[-30,160],[230,170]])+px('#FFFFFF',[[-50,40],[250,60],[20,-70]]);
const prof=svg('-105 -110 400 400',1080,1080,`<path d="M-105-110h400v400h-400z" fill="#0F1033"/><g shape-rendering="crispEdges">${stars}${burst(-40,-30,V,K,3)}${burst(220,-10,K,G,3)}${burst(100,-60,G,V,3)}</g>${mark(W,0)}<g shape-rendering="crispEdges">${year}</g>`);
const out={'on-light':lock('#0C1A14',K),'on-dark':lock('url(#w)',W),icon:svg('0 -25 235 190',1880,1520,mark(K)),profile:prof};
(async()=>{const b=await chromium.launch();for(const[n,s]of Object.entries(out)){const f=`${P}/quicklee-new-year-${n}`;fs.writeFileSync(f+'.svg',s);const[w,h]=s.match(/width="(\d+)" height="(\d+)"/).slice(1).map(Number);const k=n.startsWith('on')?2:1;const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:k});await p.setContent(`<style>*{margin:0}svg{display:block}</style>${s}`);await p.screenshot({path:f+'.png',omitBackground:n!='profile'});await p.close()}await b.close()})();
