const fs=require('fs'),s=require('../../../client/node_modules/sharp')
const {abs,exp,min,max,hypot,cos,sin,floor,round}=Math
const bound=x=>min(1,max(0,x)),g=x=>exp(-x*x),blend=(a,b,f)=>a.map((v,k)=>v+(b[k]-v)*bound(f))
function dist(a,w,h){
 const d=Float32Array.from(a,v=>v===255?999:v/255)
 for(let i=w+1;i<d.length-w-1;i++)if(d[i])d[i]=min(d[i],1+d[i-1],1+d[i-w],1.414+d[i-w-1],1.414+d[i-w+1])
 for(let i=d.length-1-w;i>w;i--)if(d[i])d[i]=min(d[i],d[i+1]+1,d[i+w]+1,1.414+d[i+w+1],1.414+d[i+w-1])
 return d
}
async function glyph(j){
 const mask=fs.readFileSync('/private/tmp/leeGlyph'+j+'.raw'),h=620,w=mask.length/h,d=dist(mask,w,h)
 const sm=await s(Buffer.from(d.map(v=>min(250,v*2))),{raw:{width:w,height:h,channels:1}}).blur(3).greyscale().raw().toBuffer()
 let data=Buffer.alloc(w*h*4)
 for(let i=0;i<mask.length;i++)if(mask[i]){
 let x=(i%w)/w,y=(floor(i/w)-120)/345,r=d[i],nx=(sm[i+3]-sm[i-3])/12,ny=(sm[i+w*3]-sm[i-w*3])/12
 let normal=nx*.57+ny*.82
 let b=blend([141,174,248],[199,221,255],.35+.32*sin(x*6.1+y*2+j)+.27*y)
 b=blend(b,[221,249,255],.66*g((x-.16*y-.038)/.28))
 b=blend(b,[79,119,221],.245*g((r-8)/11)*(.8-normal*.43))
 b=blend(b,[245,253,255],.83*g((r-1.5)/1.85)+.18*g((r-4)/5)+.2*g((r-12)/9)*max(0,normal))
 b=blend(b,[255,255,255],.92*g((r-2)/1.65)*abs(normal))
 for(let c=0;c<3;c++)data[i*4+c]=round(b[c])
 data[i*4+3]=round(mask[i]*(.93+.065*g(r/8)))
 }
 const params={raw:{width:w,height:h,channels:4}}
 const shadow=Buffer.alloc(data.length)
 for(let i=0;i<mask.length;i++){shadow[i*4]=8;shadow[i*4+1]=35;shadow[i*4+2]=111;shadow[i*4+3]=round(mask[i]*.35)}
 const blur=await s(shadow,params).blur(10).png().toBuffer()
 await s(blur).composite([{input:data,...params}]).png().toFile('word'+j+'.png')
}
async function frame(name,w,h,r,p,scl,only){
 let W=(w+2*p)*scl,H=(h+2*p)*scl,out=Buffer.alloc(W*H*4)
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
 const x=(i-W/2)/scl,y=(j-H/2)/scl,u=x/w+.5,v=y/h+.5
 const d=(a,b)=>r-hypot(max(0,a),max(0,b))-min(0,max(a,b))
 const edge=d(abs(x)-w/2+r,abs(y)-h/2+r)
 if(only&&edge>26)continue
 let b=[0,16,83],alpha=.38*g(max(0,-d(abs(x)-w/2+r,abs(y-7)-h/2+r))/13)
 if(edge>=0){
 let sun=.5+.5*cos(7*u+2*v)
 let soft=g((edge-5)/6),rim=g((edge-1)/1.15)
 b=blend([142,209,255],[237,255,255],.19+.53*sun+.45*(1-v))
 b=blend(b,[60,82,221],soft*(1-sun)*.83)
 b=blend(b,[230,94,251],g((edge-4)/1.8)*g((v-.12)/.11)*g((u-.91)/.12))
 b=blend(b,[61,245,255],rim*.89*(1-sun))
 b=blend(b,[255,255,255],rim*sun+.3*g((edge-2)/2))
 alpha=bound(.105+.07*sin(7*u-3*v)+.52*rim+.21*soft+.13*g(v/.33))
 }
 out.set([...b.map(round),round(255*alpha)],(j*W+i)*4)
 }
 await s(out,{raw:{width:W,height:H,channels:4}}).png().toFile(name+'.png')
}
;(async()=>{for(let i=0;i<14;i++)await glyph(i);await frame('rim',1778,1010,62,34,2,true);await frame('block',186,186,48,29,3,false)})()
