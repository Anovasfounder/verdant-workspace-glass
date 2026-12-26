const {chromium}=require('playwright');const D=__dirname,L='http://localhost:3123';(async()=>{const b=await chromium.launch();
const mk=async(w,h,m)=>{const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:m?3:2,isMobile:!!m,hasTouch:!!m});const p=await c.newPage();await p.clock.install({time:new Date('2026-11-18T11:20:00+05:30')});return p};
const tap=async(p,t,x)=>{const l=p.locator('button:visible,a:visible').filter({hasText:t}).first();let ok=1;if(await l.count())await l.click({timeout:3000}).catch(()=>l.evaluate(e=>e.click()).catch(()=>ok=0));else ok=0;if(!ok)console.log('no',String(t));await p.waitForTimeout(x||1500);return ok};
const tour=p=>tap(p,/^Not now$/,500);const shot=(p,n)=>p.screenshot({path:`${D}/c-${n}.png`});const list=async(p,n)=>console.log('##',n,(await p.locator('button:visible').allInnerTexts()).map(s=>s.replace(/\n/g,' ')).filter(Boolean).join('|').slice(0,700));
const desk=S=>async()=>{const p=await mk(1600,1000);await p.goto(L+'/demo');await p.waitForTimeout(4500);await tour(p);if(S.includes('home'))await shot(p,'home');for(const s of S.filter(s=>s!='home')){await tap(p,new RegExp('^'+s+'$'),2500);await tour(p);await shot(p,s.toLowerCase())}};
const ph=f=>async()=>{const p=await mk(430,900,1);await p.goto(L+'/demo/client');await p.waitForTimeout(3500);await tap(p,/^Skip$/,1500);await tour(p);await f(p)};
const J=[desk(['home','Leads','Projects']),desk(['Documents','Money','Chats']),
ph(async p=>{await shot(p,'phone');await tap(p,/Pay INV-015/,2000);await tour(p);await shot(p,'pay1');await tap(p,/Continue to payment/,2000);await shot(p,'pay2');await list(p,'pay2');await tap(p,/I.ve paid/,1800);await shot(p,'pay3');await list(p,'pay3')}),
ph(async p=>{await tap(p,/^Sign/,2000);await tour(p);await shot(p,'sign1');await list(p,'sign1');await tap(p,/Continue|Review|Sign/,1800);await shot(p,'sign2');await list(p,'sign2')}),
ph(async p=>{await tap(p,/^Review and approve$/,2500);await tour(p);await shot(p,'app1');await list(p,'app1');await p.mouse.wheel(0,1500);await p.waitForTimeout(800);await shot(p,'app2')})];
await Promise.all(J.map(j=>j().catch(e=>console.log(e.message.slice(0,200)))));await b.close()})()
