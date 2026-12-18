const sharp=require('../../client/node_modules/sharp')
const {abs,cos,sin,sqrt,atan2,pow,exp,min,max,round,hypot}=Math
const cap=n=>min(1,max(n,0)),g=n=>exp(-n*n)
async function make(name,w,h,fn){
const data=Buffer.alloc(w*h*4)
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
const k=(y*w+x)*4,a=fn((2*x-w)/w,(2*y-h)/h,x,y)
if(!a)continue
for(let i=0;i<4;i++)data[k+i]=min(255,max(0,round(a[i]??255)))
}
await sharp(data,{raw:{width:w,height:h,channels:4}}).png().toFile(name+'.png')
}
;(async()=>{
await make('studio',3840,2160,(x,y,u,v)=>{
let d=hypot(x*.92,y),a=g((x+.8)*1.9)*g((y-.69)*1.3),b=g((x-.96)*1.72)*g((y+.8)*1.4),c=g((x+.87)*2.5)*g((y+.8)*1.6)
let grain=1.4*(Math.random()-.5),n=grain-12*d*d-1.8*(cos((x+y*.4)*20)+1)*b
return [252+n-39*a+6*b-5*c,252+n-2*a-6*b+4*c,246+n-1*a-40*b+9*c]})
await make('dial',2100,2100,(x,y)=>{
const r=hypot(x,y),a=atan2(y,x),d=r/.86
if(d>1){let s=.27*g((hypot(x-.004,y-.044)-.84)/.063)+.12*g((r-.86)/.009);return [26,58,52,255*s]}
if(d<.862){let h=g((x+.1)/.6)*g((y+.5)/.5),n=6*h-35*g((d-.865)/.032)*(1-.6*y)-18*d*d
return [249+n-8*x,249+n-7*x,239+n+5*x]}
let spec=cos(5*a+.7)+cos(9*a-.9)*.46+.22*cos(18*a)+.2*cos(28*a)
let n=174+48*spec+55*cos((d-.9)*71)+24*cos(167*d)+12*cos(1210*d)+60*g((d-.981)/.005)-73*g((d-.879)/.007)
if(d<.88)n=80+140*cap(.5+.43*cos(a-.78))+44*cos(d*364)
return [n-10+17*cos(a*2),n+7,n+5+11*sin(a*2)]})
await make('bubble',620,620,(x,y)=>{
let r=hypot(x,y)
if(r>1)return
let high=g((r-.948)/.053)*(1+.56*cos(atan2(y,x)*3)),f=1.1*g((x+.31)/.38)*g((y+.67)/.164)+.79*g((y-.83)/.09)*g((x-.21)/.7),v=cap(high+f)
return [190+65*v,220+35*v,219+36*v,18+215*v]})
await make('key',640,640,(x,y)=>{
const dist=(x,y)=>hypot(max(abs(x)-.49,0),max(abs(y)-.49,0))-.27
let d=dist(x,y+.05)
if(d>0){let s=.26*g(max(0,dist(x-.009,y-.049))/.10);return [18,62,52,s*255]}
let n=17*g((d+.04)/.023)-26*g((d+.012)/.011)-18*g((d+.089)/.043)+17*g((x+.53*y+.6)/.16)-17*y
return [237+n,246+n,245+n,236]})
await make('glass',1920,1152,(x,y)=>{
let w=960,h=576,r=55,px=abs(x*w),py=abs(y*h)
const d=(a,b)=>hypot(max(a-832,0),max(b-448,0))+min(max(a-832,b-448),0)-r
let E=d(px,py)
if(E>0)return [12,49,47,65*g(max(0,d(px,abs(y*h-20)))/31)+23*g(E/5)]
let n=24*g((E+2)/1.6)+11*cos(14*x-3*y)+14*g((x+y*.27+.65)/.053)-24*g((E+7)/2.8)
return [231+n,246+n,240+n,194+55*g((E+2)/2)]})
})()
