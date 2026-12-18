module.exports=async({ev,shot,click,view,cmd,wait,size})=>{
const light=async()=>{await ev(`document.querySelector('[aria-label="Dark theme"][aria-checked="true"]')?.click()`)};
await light();await click('Skip');await wait(1350);await click('Skip');await wait(1200)
await shot('home');console.log(await ev('[document.documentElement.className, [...document.fonts].map(f=>f.family)]'))
await ev("location.href='/demo/client?sheet=projects'");await wait(3100);await light()
await click('Skip');await wait(800);await shot('project')
let query='Array.from(document.querySelectorAll("button")).find(b=>b.querySelector(".anim-pulse"))'
console.log(await ev(query+'?.innerText'))
await ev(query+'?.scrollIntoView({block:"center"})');await wait(900);await shot('delivery')
await ev(query+'?.click()');await wait(1200);await shot('review')
let button='Array.from(document.querySelectorAll("button")).find(b=>b.innerText.includes("Hold to approve"))'
console.log(await ev(button+'?.getBoundingClientRect().toJSON()'))
let B=await ev(button+'.getBoundingClientRect().toJSON()')
if(!B)return
let x=B.x+90,y=B.y+28
await cmd('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x,y})
await wait(250);await shot('holding',{x:800,y:600,width:240,height:90,scale:1})
await wait(1010);await shot('approved')
await cmd('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',x,y})
await wait(1700);await shot('after')
}
