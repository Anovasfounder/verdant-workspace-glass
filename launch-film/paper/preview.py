import json,re
from pathlib import Path
chapters=[
[0,"Hello","A new client","Asha Foods needs an online store. Follow that first message through to the final payment."],
[9.76,"Home","The studio","Start with active clients, outstanding invoices, collected payments, leads and projects. See what needs attention, check recent activity and use quick actions to start work."],
[11.58,"Marketing","From a post to an enquiry","Plan content on a board, table or calendar. Track ad spend, leads and monthly goals. Keep your playbook, links and resources together. Share a public page, ask for reviews and track referrals."],
[15.88,"Leads & clients","Keep the next conversation in sight","Track pipeline value, sources, quality and follow-ups. Move a lead through stages. Open a client profile for contact details, projects, documents, payments, chat, activity and portal access."],
[21.12,"Documents","Put the details in writing","Prepare proposals, quotations, contracts, scopes of work, NDAs, change requests, onboarding briefs, handover notes and retainer agreements. Reuse project details, choose a layout, collect signatures and follow document status."],
[28.25,"Client portal","One private link per client","Personalize the portal with your name, logo and welcome kit. Approve a new device with four digits. Clients can open the portal on their phone, review work, sign documents, see payments and message you."],
[37.75,"Chat & team","Bring the right people in","Use encrypted client chat, organize conversations, share attachments and schedule meetings. Invite teammates, assign projects and control section access by role. See the workspace from a teammate’s point of view."],
[49.32,"Projects","From kickoff to handover","Set a brief, scope, dates, deliverables, revision limits and payment milestones. Track stages, tasks and files. Share work for review, handle change requests and collect approval."],
[57.32,"Review","Hold to approve","The client opens a delivery, asks for changes or holds the approval button until the confirmation appears."],
[67.22,"Money","See what’s due","Prepare GST invoices, request payments and share UPI, QR or bank details. Record payments, issue receipts and send reminders. Check revenue, outstanding balances and payment history, then export a statement."],
[77.71,"Quick tools","The smaller jobs","Search across the workspace, check notifications, open the calculator or GST calculator, and keep a to-do list. Set up available connections and automations. Use quick actions for meetings, documents and payment requests."],
[81.95,"Ask Lee","You stay in control","Use Lee Quick for questions and drafts. Review messages, meetings and documents before confirming them. Revisit chat history or open Lee Deep for follow-ups and reports across money, leads, projects, documents, clients, meetings and marketing."],
[92.24,"Finale","From hello to paid","Quicklee brings client work into a single workspace for freelancers and agencies. Features vary by plan."]]
raw=Path('Quicklee-Paper.srt').read_text().strip().split('\n\n')
def seconds(stamp):
 h,m,s=stamp.replace(',','.').split(':');return int(h)*3600+int(m)*60+float(s)
subs=[]
for cue in raw:
 _,stamp,words=cue.split('\n')
 subs.append([*map(seconds,stamp.split(' --> ')),words])
html="""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Quicklee · From hello to paid</title>
<style>
*{box-sizing:border-box}body{background:white;color:#102338;font:16px -apple-system,BlinkMacSystemFont,Arial,sans-serif;margin:0;min-height:100vh}main{width:min(1100px,94%);margin:auto;padding:3vh 0}header,footer{display:flex;align-items:center;justify-content:space-between;gap:14px}h1{letter-spacing:-.055em;font-size:clamp(23px,3.2vw,39px);margin:0 0 16px}header span,small{font-size:13px;color:#295669}video{width:100%;display:block;aspect-ratio:16/9;background:#f2f5ff;border-radius:24px;box-shadow:0 10px 48px #28435d25;outline:3px solid #ffffffcc}nav{display:flex;gap:7px;flex-wrap:wrap;margin:21px 0 14px}button{border:1px solid #d8e0dc;color:inherit;border-radius:40px;background:#f8faf9;padding:9px 13px;font:inherit;font-size:14px;cursor:pointer}button:hover{background:white}button[aria-current=true],#sound{background:#122a3d;color:white}article{background:#f8faf9;border:1px solid #d8e0dc;border-radius:22px;padding:20px 25px}h2{font-size:23px;letter-spacing:-.035em;margin:0 0 7px}p{margin:0;line-height:1.52;max-width:92ch;color:#3f5766}footer{margin:15px 0}summary{cursor:pointer}details p{margin-top:12px}#sound{margin-bottom:14px} @media(max-width:600px){nav{flex-wrap:nowrap;overflow:auto;padding:4px}button{white-space:nowrap}article{padding:15px}video{border-radius:13px}header span{display:none}}
</style>
<main><header><h1>From hello to paid.</h1><span>QUICKLEE &nbsp; / &nbsp; 1 MIN 40 SEC</span><button id="sound">Play with sound</button></header>
<video id="film" playsinline muted controls preload="metadata" poster="Poster.png"  aria-label="Quicklee product tour"><source src="Quicklee-Paper-Preview.webm" type="video/webm"><source src="Quicklee-Paper-Web.mp4" type="video/mp4"></video>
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
Path('Feature-guide.md').write_text('# Quicklee · From hello to paid\n\nThe film groups related tools. This guide expands on the features in each chapter. Availability varies by plan.\n\n'+'\n\n'.join(f'## {int(t)//60}:{int(t)%60:02d} · {name}\n\n{detail}' for t,name,_,detail in chapters)+'\n')
