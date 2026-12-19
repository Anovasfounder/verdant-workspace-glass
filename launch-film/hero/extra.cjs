module.exports=async({ev,shot,click,view,cmd,wait,size})=>{
let coord=async name=>console.log(name,await ev('Array.from(document.querySelectorAll("button")).find(n=>n.innerText.trim().includes('+JSON.stringify(name)+'))?.getBoundingClientRect().toJSON()'))
await ev(`document.querySelector('[aria-label="Dark theme"][aria-checked="true"]')?.click()`)
await click('Skip');await wait(1200);await click("Not now");await wait(1250)
await click("Got it");await wait(500);await shot("dash")
let pick=async n=>{await ev(`[...document.querySelectorAll('button[aria-label="${n}"]')].filter(n=>!n.closest('[inert]')).at(-1)?.click()`);await wait(1080)}
await pick("Money");await click("Manual");await wait(1100);await shot('Invoices')
await pick("Home")
for(let n of ["Meetings","Calculator","To-do","Request payment"]){await pick(n);await shot(n.replace(' ',''));await pick(n)}
await pick("Marketing");await click('Page & reviews');await wait(1050);await shot('Public')
}
