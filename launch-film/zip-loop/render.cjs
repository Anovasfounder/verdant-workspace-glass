// node render.cjs OUTDIR [frame,frame,...]   no list = all 360 frames, on 4 pages
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');const[,,O,list]=process.argv;
const ty={'.html':'text/html','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2'};
const s=http.createServer((q,r)=>{const f=path.join(__dirname,path.normalize(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':ty[path.extname(f)]||'text/plain'});r.end(d)})}).listen(0,'127.0.0.1',async()=>{
 fs.mkdirSync(O,{recursive:true});const F=list?list.split(',').map(Number):[...Array(360).keys()];
 await Promise.all([0,1,2,3].slice(0,F.length).map(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:1350}});p.on('pageerror',e=>console.log(String(e)));await p.goto(`http://127.0.0.1:${s.address().port}/film.html?render`);await p.evaluate(()=>ready);let f;while((f=F.shift())!==undefined){const u=await p.evaluate(f=>{frame(f);return cv.toDataURL('image/png')},f);fs.writeFileSync(`${O}/${String(f).padStart(3,'0')}.png`,Buffer.from(u.slice(22),'base64'))}await b.close()}));s.close()});
