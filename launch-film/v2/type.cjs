module.exports=async({ev,shot,cmd,size,wait})=>{
await size(1630,1600,2)
await cmd('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}})
const words=['Which','version','is','final?','Give','clients','one','place','to','review.','Approved.','Without','the','chase.','quicklee.pro','Final.fig','Final_v2.fig','Final_FINAL.fig','Homepage_v3.fig']
await ev(`document.documentElement.className='';document.body.innerHTML='';document.documentElement.style='background:transparent!important';document.body.style='background:transparent!important';let page=document.createElement('style');page.textContent='body:before,body:after,html:before,html:after{display:none!important}';document.head.appendChild(page)`)
for(let i=0;i<words.length;i++){
const sky=[3,6,7,10,13].includes(i)
const w=await ev(`document.body.innerHTML='<span id="glyph" class="${sky?'sky-type':''}" style="position:absolute;top:30px;left:30px;display:inline-block;font:600 160px/210px Geist;letter-spacing:-.064em;white-space:nowrap;${sky?'animation:none;background-size:100% 100%,5.5em auto;':'color:#14233c;'}">${words[i]}</span>'; Math.ceil(document.querySelector('#glyph').getBoundingClientRect().width)+60`)
await wait(i==3?600:80);await shot('type'+i,{x:0,y:0,width:w,height:276,scale:1})
}
}
