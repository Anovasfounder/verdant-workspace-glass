module.exports=async({ev,shot,click,view,cmd,wait,size})=>{
let coord=async name=>console.log(name,await ev('Array.from(document.querySelectorAll("button")).find(n=>n.innerText.trim().includes('+JSON.stringify(name)+'))?.getBoundingClientRect().toJSON()'))
await ev(`document.querySelector('[aria-label="Dark theme"][aria-checked="true"]')?.click()`)
await click('Skip');await wait(1200);await click("Not now");await wait(1250)
await click("Got it");await wait(500);await shot("dash")
for(let name of ['Home','Marketing','Leads','Clients','Projects','Chats','Documents','Money','Tools','Team']){
let ok=await ev(`!!document.querySelector('button[aria-label="${name}"]')`)
if(ok){await ev(`document.querySelector('button[aria-label="${name}"]').click()`);await wait(1350);await shot(name);console.log(name,(await ev('document.body.innerText')).slice(140,320))}
else console.log('unavailable',name)}
await view()
}
