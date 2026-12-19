// node capture.cjs <scale 1|2> <out.mp4> [fromFrame] [toFrame] [step]
// Serves the repo, opens index.html in headless Chrome and pipes each frame into ffmpeg.
const fs=require('fs'),path=require('path'),http=require('http'),{spawn}=require('child_process')
const root=path.resolve(__dirname,'../..')
const [scale=1,out='/private/tmp/xcut.mp4',from=0,to=0,step=1]=process.argv.slice(2).map((v,i)=>i==1?v:+v)
const types={'.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.js':'text/javascript'}
const server=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split(/[?#]/)[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end();console.error('404',q.url);return}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(0,'127.0.0.1')
const browser=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-pipe','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions','--force-color-profile=srgb','--hide-scrollbars','--user-data-dir='+fs.mkdtempSync('/private/tmp/xcut-chrome-'),'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']})
let id=0,sessionId,buf='',queue={}
const cmd=(method,params={})=>new Promise((res,rej)=>{queue[++id]=m=>m.error?rej(new Error(JSON.stringify(m.error))):res(m.result);browser.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0')})
browser.stdio[4].setEncoding('utf8').on('data',c=>{buf+=c;let i;while((i=buf.indexOf('\0'))>=0){const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);if(queue[m.id]){queue[m.id](m);delete queue[m.id]}}})
const ev=async e=>{const r=await cmd('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value}
;(async()=>{
 const {targetId}=await cmd('Target.createTarget',{url:'about:blank'})
 sessionId=(await cmd('Target.attachToTarget',{targetId,flatten:true})).sessionId
 await cmd('Page.enable')
 await cmd('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:scale,mobile:false})
 await cmd('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/launch-film/xcut/index.html`})
 await new Promise(r=>setTimeout(r,1500))
 console.log('shots',await ev('window.ready'))
 const total=Math.round(await ev('DURATION')*60),end=to||total
 const ff=spawn('ffmpeg',['-v','error','-f','image2pipe','-framerate',String(60/step),'-c:v','png','-i','-','-vf','format=yuv420p','-c:v','libx264','-preset',scale>1?'slow':'veryfast','-crf',scale>1?'12':'18','-g','120','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-y',out],{stdio:['pipe','inherit','inherit']})
 for(let f=from;f<end;f+=step){
  await ev(`seek(${f/60})`)
  const r=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})
  if(!ff.stdin.write(Buffer.from(r.data,'base64')))await new Promise(r=>ff.stdin.once('drain',r))
  if(f%60==0)process.stdout.write(f/60+'s ')
 }
 ff.stdin.end();await new Promise(r=>ff.on('close',r));console.log('\ndone',out)
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{browser.kill();server.close()})
