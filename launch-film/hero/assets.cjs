const sharp=require('../../client/node_modules/sharp')
async function go(){
const landing='../../client/public/landing/'
for(let [src,out] of Object.entries({'golden-wing':'sun','dusk-sea':'dusk','hero':'sky','cloud-sea':'sea','meadow/card-door':'door','meadow/card-keyboard':'keys','meadow/card-plane':'plane','meadow/card-glass':'code','portal/light/talk':'phone','portal/light/pay':'pay','portal/light/docs':'sign','portal/light/work':'work','portal/light/link':'link','meadow/hero-back':'back','meadow/hero-front':'front'})){
let m=await sharp(landing+src+'.webp').png().toFile(out+'.png');console.log(out,m.width,m.height)}
for(let n of ['users','todo','documents','wallet','calendar','analytics','chat','folder','megaphone','calculator','connections','briefcase','wand','home']){
await sharp('../../client/public/glossline/'+n+'-glass-light.svg',{density:640}).resize(445).png().toFile("glyph-"+n+'.png')}
const logo=await sharp('../icon.png').ensureAlpha().resize(71,62,{fit:'contain',background:'#0000'}).raw().toBuffer();require('fs').writeFileSync('dots.bin',logo)
let w=3200,h=1800;
for(let n of ['night','day']){
let b=Buffer.alloc(w*h*3),seed=72
for(let i=0;i<w*h;i++){
let x=(i%w)/w,y=Math.floor(i/w)/h
let g=(u,v,r)=>Math.exp(-((x-u)**2+(y-v)**2)/r),l=g(.1,.1,.21),r=g(.94,.74,.16),v=g(.56,1,.25),z=g(.4,.35,.11);
seed=(seed*16807)%2147483647
let noise=(seed/2147483647-.5)*10
let col=n=='day'?[246-67*l+4*v-46*r+8*z,248-20*l-34*v+2*z,251-37*r-29*v]:[6+12*l+5*r,9+29*l+25*r,15+39*l+35*r]
for(let j=0;j<3;j++)b[i*3+j]=Math.min(255,col[j]+noise)}
await sharp(b,{raw:{width:w,height:h,channels:3}}).png().toFile(n+'.png')
}}
go()
