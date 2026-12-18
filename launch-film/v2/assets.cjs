const s=require('../../client/node_modules/sharp'),fs=require('fs')
;(async()=>{
let widths=[]
for(let i=0;i<19;i++){
let p=s('type'+i+'.png'),m=await p.metadata()
let stats=await p.clone().extract({top:0,left:0,width:1,height:1}).raw().toBuffer()
if(stats[3]>0)throw Error('opaque')
widths.push(m.width/2)
}
console.log(widths)
fs.writeFileSync('widths.h','D widths[]={'+widths+'};')
let sky=await s('back.png').resize(3840,2160).png().toBuffer()
for(let [name,src,a] of [['question','pink.png',.51],['studio','lilac.png',.24],['answer',sky,.37],['end',sky,.66]]){
let overlay=Buffer.from('<svg width="3840" height="2160"><defs><radialGradient id="g" cx=".5" cy=".43" r=".68"><stop stop-color="#ffffff" stop-opacity=".99"/><stop offset=".48" stop-color="#f6faff" stop-opacity=".9"/><stop offset="1" stop-color="#f1f4ff" stop-opacity="'+a+'"/></radialGradient></defs><rect width="3840" height="2160" fill="url(#g)"/></svg>')
await s(src).resize(3840,2160).composite([{input:overlay}]).png().toFile(name+'.png')
}
await s('review.png').extract({left:2400,top:1800,width:720,height:270}).toFile('rest.png')
})()
