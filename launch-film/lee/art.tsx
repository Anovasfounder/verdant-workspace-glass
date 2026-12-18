import React from '../../client/node_modules/react'
import {renderToStaticMarkup} from '../../client/node_modules/react-dom/server'
import {Lee} from '../../client/src/components/brand/Brand'
import sharp from '../../client/node_modules/sharp'
for(const mood of ['hello','searching','celebrate','idle','done','thinking','dash']){
 const svg=renderToStaticMarkup(React.createElement(Lee,{size:960,mood,still:true})).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')
 await sharp(Buffer.from(svg)).png().toFile('lee-'+mood+'.png')
}
for(const name of ['wallet','analytics','documents','calendar','folder','todo','chat','megaphone']){
await sharp('../../client/public/glossline/'+name+'-glass-light.svg',{density:300}).resize(460).png().toFile(name+'.png')
}
