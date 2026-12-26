// node build.cjs           -> the still logos (SVG and PNG)
// node build.cjs move DIR  -> frames of the moving version
const fs=require('fs'),P=__dirname;require('./art.js');const A=globalThis.ART,{chromium}=require('playwright');
const logo=fs.readFileSync(P+'/../motion/a/logo.svg','utf8'),d=[...logo.matchAll(/<path d="([^"]+)" fill="([^"]+)"/g)];
const parts={tail:d.find(x=>x[2].includes('it'))[1],body:d.find(x=>x[2].includes('ib'))[1]},word=d[d.length-1][1].replace('M110 10h10v10h-10z','');
const S=l=>l.map(([x,y,w,h,c])=>`<path d="M${x} ${y}h${w}v${h}h${-w}z" fill="${c}"/>`).join('');
const svg=(vb,w,h,b,defs='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}" role="img" aria-label="Quicklee"><title>Quicklee</title><defs>${defs}</defs><g shape-rendering="crispEdges">${b}</g></svg>`;
const{V,G,K,W}=A;
// the firework over the "i" lights the letters around it
const dot=[[110,8,10,10,'#FF8A3D'],[111,-6,8,9,G],[111,23,8,5,G],[96,9,9,8,G],[125,9,9,8,G],[100,-2,6,6,K],[124,-2,6,6,K],[100,20,6,6,K],[124,20,6,6,K],[112,-15,6,5,V],[87,10,5,6,V],[138,10,5,6,V],[92,-10,5,5,G],[133,-10,5,5,G]];
const lock=(base,mid,edge)=>svg('-5 -30 725 205',1450,410,S(A.lee(parts,{shades:0}))+S(A.tip)+`<g transform="translate(205 20) scale(1.4)"><path d="${word}" fill="url(#l)"/>${S(dot)}</g>`,
 `<radialGradient id="l" gradientUnits="userSpaceOnUse" cx="115" cy="13" r="235"><stop offset="0" stop-color="${edge[0]}"/><stop offset=".2" stop-color="${edge[1]}"/><stop offset=".42" stop-color="${edge[2]}"/><stop offset=".72" stop-color="${mid}"/><stop offset="1" stop-color="${base}"/></radialGradient>`);
(async()=>{const b=await chromium.launch();
if(process.argv[2]=='move'){const p=await b.newPage({viewport:{width:1080,height:1080}});await p.setContent('<style>*{margin:0}canvas{display:block}</style><canvas width=1080 height=1080></canvas>');await p.addScriptTag({path:P+'/art.js'});
 for(let f=0;f<180;f++){await p.evaluate(([t,parts])=>{const g=document.querySelector('canvas').getContext('2d'),s=ART.scene(parts,t),k=2.7,q=v=>Math.round(v*k);g.fillStyle='#0A0B2E';g.fillRect(0,0,1080,1080);for(const[x,y,w,h,c]of s.rects){g.fillStyle=c;const a=q(x+105),b=q(y+110);g.fillRect(a,b,q(x+w+105)-a,q(y+h+110)-b)}g.fillStyle=`rgba(255,244,214,${s.flash})`;g.fillRect(0,0,1080,1080);g.fillStyle=`rgba(10,11,46,${s.dark})`;g.fillRect(0,0,1080,1080)},[f/30,parts]);await p.screenshot({path:`${process.argv[3]}/${String(f).padStart(3,'0')}.png`})}}
else{const out={'on-light':lock('#0C1A14','#0C1A14',['#FFB21F','#FF4F8B','#6D4AFF']),'on-dark':lock('#3EE08F','#8DF7B4',['#FFF1B8','#FFC83D','#FF6FA3']),icon:svg('-10 -30 260 200',2080,1600,S(A.lee(parts,{shades:0}))+S(A.tip)),profile:svg('-80 -88 350 350',1080,1080,S(A.scene(parts,3.02,1).rects))};
 for(const[n,s]of Object.entries(out)){const f=`${P}/quicklee-new-year-${n}`;fs.writeFileSync(f+'.svg',s);const[w,h]=s.match(/width="(\d+)" height="(\d+)"/).slice(1).map(Number);const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:n.startsWith('on')?2:1});await p.setContent(`<style>*{margin:0}svg{display:block}</style>${s}`);await p.screenshot({path:f+'.png',omitBackground:n!='profile'});await p.close()}}
await b.close()})();
