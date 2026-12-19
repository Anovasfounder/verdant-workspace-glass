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
;(async()=>{for(let i=1;i<95;i++)await glyph(i)})()