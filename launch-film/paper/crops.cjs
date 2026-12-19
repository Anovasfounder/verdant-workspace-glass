const s=require('../../client/node_modules/sharp');
const crops={
dash:['dash',117,26,333,256],stats:['dash',118,86,333,68],posts:['Marketing',121,101,339,139],post:['Marketing',130,140,62,46],pipeline:['Leads',122,98,344,127],source:['Leads',261,99,95,125],clients:['Clients',120,155,346,119],asha:['Clients',123,156,105,109],tool:['Tools',121,104,343,183],docs:['DocScreen',120,71,349,133],
thread:['Chats',109,68,186,191],msg:['Chats',118,188,105,19],meeting:['Meetings',265,101,135,145],staff:['Team',109,67,310,166],roster:['Team',242,84,178,105],board:['Projects',109,65,310,151],store:['Projects',110,136,97,80],
flow:['v2/project',97,63,182,188],progress:['v2/project',287,63,130,125],revision:['v2/project',287,200,130,57],review:['v2/review',120,67,196,152],approved:['v2/approved',120,67,196,152],
request:['Requestpayment',128,26,179,234],tax:['Requestpayment',137,186,155,23],revenue:['Invoices',107,66,314,129],lee:['lee/menu',134,119,165,134],reports:['lee/reports',63,71,315,171],follow:['lee/result',65,85,309,145],one:['lee/result',65,85,309,25],
}
;(async()=>{
for(let [name,[src,x,y,w,h]] of Object.entries(crops)){
const f=s('../'+(src.includes('/')?'':'hero/')+src+'.png'),m=await f.metadata()
const scale=m.width/(['dash','Marketing','Leads','Clients','Tools','DocScreen'].includes(src)?490:440),sy=m.height/(['dash','Marketing','Leads','Clients','Tools','DocScreen'].includes(src)?318:286);
await f.extract({left:Math.round(x*scale),top:Math.round(y*sy),width:Math.round(w*scale),height:Math.round(h*sy)}).png().toFile(name+'.png')}
})()
