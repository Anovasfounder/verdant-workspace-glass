const s=require('../../client/node_modules/sharp'),fs=require('fs');
(async()=>{let a=[],i=0;
for(let f of process.argv.slice(2)){
let input=await s(f).resize(290,182,{fit:'contain'}).png().toBuffer();a.push({input,left:292*(i%3),top:184*Math.floor(i++/3)})}
await s({create:{width:876,height:184*Math.ceil(i/3),channels:3,background:'black'}}).composite(a).jpeg().toFile('/private/tmp/gg.jpg')})()
