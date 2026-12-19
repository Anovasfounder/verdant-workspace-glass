import json,re
from pathlib import Path
chapters=[
[0,"Agency","Why start an agency?","To make great work. Then the tabs start piling up."],
[6.84,"24 tabs","Where’s the signed copy?","Contracts in one drive. Invoices in another."],
[16.42,"Revisions","What’s included?","The client wants one more change. How many rounds are left?"],
[19.6,"Payments","Did they pay?","Checking the account turns into another reminder and another call."],
[25.63,"One tab","What if one tab was enough?","Meet Quicklee."],
[29.38,"Tracking","Track payments","See payment options and check revenue."],
[31.67,"Review","Count revisions","See how many rounds remain and which version the client approved."],
[33.21,"Documents","Share documents","Find the contract, invoice and receipt in the same place."],
[35.67,"Portal","One client portal","Give your client one place to review the work, sign and pay."]]
raw=Path('Quicklee-Shift.srt').read_text().strip().split('\n\n')
def seconds(stamp):
 h,m,s=stamp.replace(',','.').split(':');return int(h)*3600+int(m)*60+float(s)
subs=[]
for cue in raw:
 _,stamp,words=cue.split('\n')
 subs.append([*map(seconds,stamp.split(' --> ')),words])
html="""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Quicklee · One Tab</title>
<style>
*{box-sizing:border-box}body{background:white;color:#102338;font:16px -apple-system,BlinkMacSystemFont,Arial,sans-serif;margin:0;min-height:100vh}main{width:min(1100px,94%);margin:auto;padding:3vh 0}header,footer{display:flex;align-items:center;justify-content:space-between;gap:14px}h1{letter-spacing:-.055em;font-size:clamp(23px,3.2vw,39px);margin:0 0 16px}header span,small{font-size:13px;color:#295669}video{width:100%;display:block;aspect-ratio:16/9;background:#f2f5ff;border-radius:24px;box-shadow:0 10px 48px #28435d25;outline:3px solid #ffffffcc}nav{display:flex;gap:7px;flex-wrap:wrap;margin:21px 0 14px}button{border:1px solid #d8e0dc;color:inherit;border-radius:40px;background:#f8faf9;padding:9px 13px;font:inherit;font-size:14px;cursor:pointer}button:hover{background:white}button[aria-current=true],#sound{background:#122a3d;color:white}article{background:#f8faf9;border:1px solid #d8e0dc;border-radius:22px;padding:20px 25px}h2{font-size:23px;letter-spacing:-.035em;margin:0 0 7px}p{margin:0;line-height:1.52;max-width:92ch;color:#3f5766}footer{margin:15px 0}summary{cursor:pointer}details p{margin-top:12px}#sound{margin-bottom:14px} @media(max-width:600px){nav{flex-wrap:nowrap;overflow:auto;padding:4px}button{white-space:nowrap}article{padding:15px}video{border-radius:13px}header span{display:none}}
</style>
<main><header><h1>One Tab</h1><span>QUICKLEE &nbsp; / &nbsp; 43 SEC</span><button id="sound">Play with sound</button></header>
<video id="film" playsinline muted controls preload="metadata" poster="Poster.png"  aria-label="One Tab by Quicklee"><source src="Quicklee-Shift-Preview.webm" type="video/webm"><source src="Quicklee-Shift-Web.mp4" type="video/mp4"></video>
<nav aria-label="Jump to a feature"></nav><article><h2></h2><p></p></article>
<footer><small>Quicklee · Demo workspace · Features vary by plan</small><small>English CC</small></footer>
<details><summary>Read the narration</summary><p></p></details></main>
<script>
const chapters=CHAPTERS, subs=SUBS;
const v=document.querySelector('video'),nav=document.querySelector('nav'),btn=document.querySelector('#sound');
const track=v.addTextTrack('captions','English','en');track.mode='hidden';for(const c of subs)track.addCue(new VTTCue(...c));
document.querySelector('details p').textContent=subs.map(c=>c[2]).join(' ');
let active=-1;
function sync(){let i=chapters.findLastIndex(c=>c[0]<=v.currentTime);if(active===i)return;active=i;document.querySelector('h2').textContent=chapters[i][2];document.querySelector('article p').textContent=chapters[i][3];[...nav.children].forEach((b,k)=>b.setAttribute('aria-current',k===i));}
chapters.forEach(([s,title])=>{const b=document.createElement('button');b.textContent=title;b.onclick=()=>{v.currentTime=s;sync();v.play().catch(()=>{})};nav.append(b)});
v.ontimeupdate=sync;sync();v.onvolumechange=()=>btn.textContent=v.muted?'Play with sound':'Mute';btn.onclick=()=>{if(v.muted){v.currentTime=0;v.muted=false;v.play().catch(()=>{})}else v.muted=true};
v.onended=()=>{if(v.muted){v.currentTime=0;v.play().catch(()=>{})}};if(!matchMedia('(prefers-reduced-motion: reduce)').matches)v.play().catch(()=>{});
</script></html>"""
Path('Preview.html').write_text(html.replace('CHAPTERS',json.dumps(chapters)).replace('SUBS',json.dumps(subs)))
Path('Feature-guide.md').write_text('# Quicklee · One Tab\n\nThe agency story is illustrative. The invoice and amounts are from Quicklee’s demo workspace.\n\n'+'\n\n'.join(f'## {int(t)//60}:{int(t)%60:02d} · {name}\n\n{detail}' for t,name,_,detail in chapters)+'\n')
