const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try{
 const p=await browser.newPage({viewport:{width:1360,height:860},reducedMotion:"reduce"});
 p.setDefaultTimeout(7500)
 p.on('pageerror',e=>console.log(e.message.slice(0,120)))
 await p.goto('http://127.0.0.1:38933/demo?sheet=settings')
 const button=name=>p.getByRole('dialog',{name:'Settings'}).getByRole("button",{name,exact:true}).first()
 try{
 await p.getByText("Support",{exact:true}).last().click()
 await p.locator('select').filter({hasText:"Choose a topic"}).selectOption('Billing')
 await button("Tax invoice or GST").click()
 await p.screenshot({path:"/private/tmp/support-desktop.png"})
 assert.equal(await p.locator('a[href="mailto:contact@quicklee.pro"]').count(),1)
 await button("Continue").click()
 await p.getByPlaceholder('What happened?',{exact:false}).fill("My invoice is missing.")
 await button('Review').click()
 await button('Back').click()
 assert.equal(await p.getByPlaceholder('What happened?',{exact:false}).inputValue(),"My invoice is missing.")
 await p.setViewportSize({width:375,height:780})
 await button("Review").click()
 await p.screenshot({path:"/private/tmp/support-mobile.png"})
 await button('Save preview').click()
 await p.getByText("Saved on this device",{exact:true}).waitFor()
 console.log("Success",await p.evaluate(()=>document.documentElement.scrollWidth))
 }catch(e){console.log((await p.locator('body').innerText()).slice(-550));throw e}
 }finally{await browser.close()}
})()
