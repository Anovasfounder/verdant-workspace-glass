const fs=require('fs'),{spawn}=require('child_process')
const browser=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-pipe','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions','--user-data-dir='+fs.mkdtempSync('/private/tmp/quicklee-film-'),'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']})
let id=0,sessionId,buf='',queue={}
function cmd(method,params={}){return new Promise((resolve,reject)=>{queue[++id]=m=>m.error?reject(m.error):resolve(m.result);browser.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0')})}
browser.stdio[4].setEncoding('utf8').on('data',chunk=>{buf+=chunk;let i;while((i=buf.indexOf('\0'))>=0){let m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);if(queue[m.id]){queue[m.id](m);delete queue[m.id]}}})
const wait=ms=>new Promise(r=>setTimeout(r,ms)),ev=async expression=>(await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})).result?.value
const shot=async(name,clip)=>{let r=await cmd('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:false});fs.writeFileSync(name+'.png',Buffer.from(r.data,'base64'))}
const size=(width,height,deviceScaleFactor)=>cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false})
const view=async()=>console.log((await ev('document.body.innerText'))?.slice(-1100))
const click=async name=>console.log(name,await ev('Array.from(document.querySelectorAll("button,a")).find(n=>n.innerText.trim().includes('+JSON.stringify(name)+'))?.click()'))
;(async()=>{
const {targetId}=await cmd('Target.createTarget',{url:'about:blank'})
sessionId=(await cmd('Target.attachToTarget',{targetId,flatten:true})).sessionId
await cmd('Page.enable');await size(1280,830,3)
await cmd('Page.navigate',{url:require("url").pathToFileURL(process.cwd()+'/Preview.html').href})
await wait(1400)
const state=()=>ev(`({time:v.currentTime,duration:v.duration,muted:v.muted,paused:v.paused,captions:v.textTracks[0].cues.length,chapter:document.querySelector('h2').innerText,width:v.videoWidth,height:v.videoHeight,codec:v.currentSrc.split('.').pop(),error:v.error?.message})`)
console.log(await state())
await ev('v.pause();nav.children[8].click()')
await wait(480)
console.log(await state())
await size(390,820,1)
await wait(400)
console.log('mobile width',await ev('document.documentElement.scrollWidth'))
await cmd('Input.dispatchMouseEvent',{type:'mousePressed',x:310,y:42,button:'left',clickCount:1})
await cmd('Input.dispatchMouseEvent',{type:'mouseReleased',x:310,y:42,button:'left',clickCount:1})
await wait(500)
console.log(await state())
await cmd("Page.navigate",{url:require("url").pathToFileURL(process.cwd()+"/Whop-study.html").href});await wait(450);console.log(await ev("document.querySelector('output').textContent"));await ev("document.querySelector('#next').click()");console.log(await ev("document.querySelector('output').textContent"))
})().catch(console.error).finally(()=>browser.kill())
