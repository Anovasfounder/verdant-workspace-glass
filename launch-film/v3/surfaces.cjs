const sharp=require('../../client/node_modules/sharp')
const {max,min,hypot,exp,pow,abs,round}=Math
const clamp=x=>min(1,max(x,0))
const gauss=t=>exp(-t*t)
async function glass(name,w,h,r,pad,s,frame=false){
const W=(w+pad*2)*s,H=(h+pad*2)*s
const rgba=Buffer.alloc(W*H*4)
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
const x=(i+.5-W/2)/s,y=(j+.5-H/2)/s,u=x/w+.5,v=y/h+.5
const a=abs(x)-w/2+r,b=abs(y)-h/2+r
const d=r-hypot(max(0,a),max(0,b))-min(0,max(a,b))
if(d< -pad||frame&&d>26)continue
const m=(j*W+i)*4
let R=0,G=0,B=0,A=0
function over(c,g,b,alpha){let z=clamp(alpha);if(!z)return;const t=A*(1-z);A=t+z;R=(R*t+c*z)/A;G=(G*t+g*z)/A;B=(B*t+b*z)/A}
const dy=abs(y-13)-h/2+r
const ds=r-hypot(max(0,a),max(0,dy))-min(0,max(a,dy))
over(34,46,90,.24*gauss(max(0,-ds)/24)*(1-clamp(d)))
over(48,51,80,.18*gauss((d+1)/3)*(1-clamp(d)))
if(d>0){
over(239,245,255,frame?.42:.54)
over(255,255,255,.68*pow(1-v,4)+.29*gauss((u-.51)/.57)*gauss(v/.25))
over(157,173,217,.24*pow(v,1.1))
over(255,255,255,.32*gauss((u+.28*v-.24)/.11)+.15*gauss((u+.2*v-.88)/.17))
over(71,89,141,.27*gauss((d-6)/7)*(.5+.5*v))
over(104,202,255,.36*gauss((d-4)/4)*(gauss((u-.16)/.16)+gauss((v-.52)/.22)))
over(255,192,127,.32*gauss((d-4)/4)*(gauss((u-.77)/.18)+gauss((v-.23)/.17)))
over(255,255,255,.82*gauss((d-2)/2.8)+.36*gauss((d-5)/6))
over(255,255,255,.82*gauss((d-1)/.92))
over(255,255,255,.46*gauss((d-5)/1.28)*gauss(v/.32))
}
rgba.set([round(R),round(G),round(B),round(255*A)],m)
}
await sharp(rgba,{raw:{width:W,height:H,channels:4}}).png().toFile(name+'.png')
}
;(async()=>{
await glass('pane',446,118,36,66,3)
await glass('search',708,130,65,66,3)
await glass('rim',1640,930,54,64,2,true)
await glass('orb',94,94,47,0,3);await glass('tile',72,72,20,0,3)
const w=1280,h=720,buf=Buffer.alloc(w*h*4)
for(let j=0;j<h;j++)for(let i=0;i<w;i++){
let u=i/w*2-1,v=j/h*2-1,d=hypot(u*.86,v)
buf.set([24,34,71,round(93*pow(clamp((d-.48)/.88),1.8))],(j*w+i)*4)}
await sharp(buf,{raw:{width:w,height:h,channels:4}}).png().toFile('vignette.png')
let {data,info}=await sharp('../v2/type14.png').ensureAlpha().raw().toBuffer({resolveWithObject:true})
let cuts=[],start=0
for(let x=0;x<info.width;x++){let hit=false;for(let y=0;y<info.height;y++)if(data[4*(x+y*info.width)+3]>12){hit=true;break}
if(hit&&!start)start=x
if(!hit&&start){cuts.push([start/2,x/2]);start=0}}
console.log(cuts)
})()
