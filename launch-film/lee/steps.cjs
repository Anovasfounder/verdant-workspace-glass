module.exports=async({ev,shot,click,view,cmd,wait,size})=>{
let coord=async name=>console.log(name,await ev('Array.from(document.querySelectorAll("button")).find(n=>n.innerText.trim().includes('+JSON.stringify(name)+'))?.getBoundingClientRect().toJSON()'))
await ev(`document.querySelector('[aria-label="Dark theme"][aria-checked="true"]')?.click()`)
await click('Skip');await wait(1200);await click("Not now");await wait(1250)
await click("Got it");await wait(500);await shot("dash")
await ev(`document.querySelector('[aria-label="Ask Lee"]')?.focus()`)
await wait(900);await coord('Lee Deep');await shot('menu');await click('Lee Deep');await wait(1500)
await shot('split');await ev(`document.querySelector('[aria-label="Full page"]')?.click()`);await wait(1100)
await coord('Follow-ups');await shot('reports');await ev("window.origTimer=window.setTimeout.bind(window);window.setTimeout=(cb,d,...a)=>[520,390,650].includes(d)?(window.advance=()=>cb(...a),-88):window.origTimer(cb,d,...a)");await click("Follow-ups")
await wait(730)
for(let j=0;j<10;j++){
await wait(580);console.log(await ev("document.querySelector('.ld-event')?.innerText"))
await shot('lane'+j,{x:295,y:242,width:690,height:570,scale:1})
await ev('window.advance?.()')
}
await ev('window.setTimeout=window.origTimer')
await wait(900);await shot('result')
await click('Kite Labs · INV-014');await wait(1300);await shot('money')
const words=['Who','needs','a','follow-up?','Meet','Lee','Deep','One','list.','Know','who','to','nudge.','quicklee.pro','Overdue','Unsigned','Pending','Unanswered','6 days late','₹18,500','Follow-ups','Get','the','full','picture.','Payments','Leads','Reviews','Signatures','Meetings','Overdue?','Still waiting?','Due today?','in Quicklee','Your','next','move.','Already','spotted.','by']
const fs=require('fs')
for(let i=0;i<words.length;i++){
let data=await ev(`(()=>{const c=document.createElement('canvas');const ctx=c.getContext('2d');ctx.font='620 280px Geist';ctx.letterSpacing='-16px';c.width=Math.ceil(ctx.measureText(${JSON.stringify(words[i])}).width+68);c.height=400;ctx.font='620 280px Geist';ctx.letterSpacing='-16px';ctx.fillStyle='#112821';ctx.fillText(${JSON.stringify(words[i])},28,294);return c.toDataURL()})()`)
fs.writeFileSync('w'+i+'.png',Buffer.from(data.split(',')[1],'base64'))
}
}
