const sharp=require('../../client/node_modules/sharp')
for(let [key,n] of Object.entries({back:'meadow/hero-back',front:'meadow/hero-front',pink:'pink-clouds',blue:'meadow-clouds',lilac:'lilac-sky',hills:'green-hills',clouds:'sky-type'})){
sharp('../../client/public/landing/'+n+'.webp').resize(3200,1800).png().toFile(key+'.png')
}
