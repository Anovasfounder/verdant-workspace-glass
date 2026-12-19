const s=require('../../client/node_modules/sharp')
async function make(){
for(let [name,src,x,y,w,h] of [
['payto','pay',.094,.464,.81,.26],['files','sign',.074,.365,.86,.417],['fees','pay',.076,.245,.84,.17],['post','sign',.075,.391,.86,.091],['late','../paper/one',0,0,.544,1],['cash','../paper/revenue',.01,.01,.638,.978],['paymix','../paper/revenue',.668,.01,.329,.968],['chat','../lee/menu',.316,.736,.261,.125]]){
let f=s('../hero/'+src+'.png'),m=await f.metadata();await f.extract({left:Math.floor(x*m.width),top:Math.floor(y*m.height),width:Math.floor(w*m.width),height:Math.floor(h*m.height)}).png().toFile(name+'.png')}}
make()
