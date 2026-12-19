const sharp=require('../../client/node_modules/sharp')
async function go(){
for(let n of ['users','todo','documents','wallet','calendar','analytics','chat','folder','megaphone','calculator','connections','briefcase','wand','home']){
await sharp('../../client/public/glossline/'+n+'-glass-light.svg',{density:640}).resize(445).png().toFile("glyph-"+n+'.png')}
} go()
