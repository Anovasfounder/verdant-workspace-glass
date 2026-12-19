module.exports=async({ev,shot,click,view,cmd,wait,size})=>{
let coord=async name=>console.log(name,await ev('Array.from(document.querySelectorAll("button")).find(n=>n.innerText.trim().includes('+JSON.stringify(name)+'))?.getBoundingClientRect().toJSON()'))
await ev(`document.querySelector('[aria-label="Dark theme"][aria-checked="true"]')?.click()`)
await click('Skip');await wait(1200);await click("Not now");await wait(1250)
await click("Got it");await wait(500);await shot("dash")
await ev('document.querySelector(\'button[aria-label="Documents"]\').click()')
await wait(1350);await shot('DocScreen')
}
