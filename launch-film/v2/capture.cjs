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
await cmd('Page.enable');await size(1440,900,3)
const font=fs.readFileSync('../../client/node_modules/next/dist/next-devtools/server/font/geist-latin.woff2').toString('base64')
await cmd('Network.enable')
await cmd('Network.setBlockedURLs',{urls:['https://*','http://localhost/*']})
await cmd('Page.addScriptToEvaluateOnNewDocument',{source:"localStorage.setItem('verdant-theme','light');const gf=new FontFace('Geist','url(data:font/woff2;base64,"+font+")',{weight:'100 900'});document.fonts.add(gf);gf.load()"})
await cmd('Page.navigate',{url:'http://127.0.0.1:3815/demo/client'})
await wait(3000)
await require("./steps.cjs")({ev,shot,click,view,cmd,wait,size});await require("./type.cjs")({ev,shot,cmd,size,wait})
})().catch(console.error).finally(()=>browser.kill())
