const sharp=require('../../../client/node_modules/sharp')
const {exp,cos,sin,atan2,pow,hypot,min,max,abs,sqrt}=Math
let W=3840,H=2160
let data=Buffer.alloc(W*H*3)
let lim=x=>max(0,min(1,x)),g=x=>exp(-x*x)
let grad=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*lim(u))
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
let x=i/W,y=j/H
let p=grad([127,196,226],[241,239,216],y*1.3+.13)
let light=exp(-2*pow(x-.03,2)-1.4*pow(y-.58,2))
p=grad(p,[236,249,242],light*.66)
const ellipse=(cx,cy,w,h,r)=>hypot(((x-cx)*cos(r)+(y-cy)*sin(r)*.5625)/w,((y-cy)*cos(r)-(x-cx)*sin(r)*1.77778)/h)
let edge=1-ellipse(.801,.408,.554,.964,.26)
let core=1-ellipse(.512,.704,.463,1.02,-.52)
let l=1-ellipse(.03,1.36,.54,.57,.15)
let n=1.7*(Math.random()-.5)
let b=grad([55,102,191],[6,22,74],1.04*x-.45*y)
let z=sin(y*21+sin(x*9)+x*4)*.4+sin(y*6-x*14)*.4+sin(31*x+5*y)*.12
b=grad(b,[135,189,253],.16+.18*z+g((edge-.2)/.16)*.18+.13*y)
b=grad(b,[167,203,255],g(edge/.09)*.41)
b=grad(b,[238,253,255],.6*g(edge/.003))
p=grad(p,b,edge*640+.5)
if(edge>0)n+=3.8*(Math.random()-.5)
p=grad(p,[2,16,73],.54*lim(-core*600)*lim(edge*200))
p=grad(p,[170,222,255],.24*g(core/.006)*lim(edge*220))
p=grad(p,[100,177,255],.29*g((y+.8*x-1.41)/.18)*lim(edge*220))
p=grad(p,[118,181,207],.37*g((y-.97+.51*x)/.067)*lim(.37-x))
p=grad(p,grad([170,240,221],[43,164,208],y+x*.94-.82),.88*lim(l*430))
p=grad(p,[206,255,249],.76*g(l/.009))
for(let k=0;k<3;k++)data[(j*W+i)*3+k]=min(255,max(0,p[k]+n))
}
sharp(data,{raw:{width:W,height:H,channels:3}}).png().toFile("aqua.png")
