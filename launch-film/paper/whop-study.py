import json,csv
from pathlib import Path
a=[list(map(float,r)) for r in list(csv.reader(open("Whop-motion.csv")))[1:]]
beats=[
[0,"City in fragments","The first two seconds jump through very short, high-contrast city views. Watch the light reverse around frame 8. The cut is legible because the upright lines of the buildings stay prominent."],
[47,"A different tempo","The bright frame hands off to a dark, centrally framed historical montage. The same visual weight stays near the middle while the subjects change."],
[192,"The rewind","Earlier pictures return in much quicker succession, with a light flash around frame 220. Repetition makes the acceleration easy to notice."],
[221,"One aperture","A circular field holds machinery, retail signs, code and familiar screens in the same place. The frame stays consistent while the content changes."],
[394,"Into the room","The image opens out to warmer footage. Cuts move from performers and audiences to people working alone."],
[471,"From hands to a screen","The overhead desk view moves closer to the keyboard. The hands create a direction for the cut into the monitor."],
[535,"Changing windows","Software screens change rapidly inside the monitor. Their edges stay in place. The pale payment list then replaces the monitor frame."],
[586,"Status column","The orange payment states sit in a single column. The eye can follow the changes without scanning the whole interface."],
[615,"The blink","An extreme close-up holds much longer than the preceding UI flashes. A closing eyelid provides the cut into white."],
[675,"Logo landing","The orange mark arrives very large, contracts rapidly, then eases. The name joins it from the right. The combined mark shifts toward the centre."],
[705,"First phrase","The first line fits into the space the wordmark occupied. Its edges tighten over about 9 frames, then barely move for the next 9."],
[723,"Hold the verb","The second word lifts out. The first word stays at approximately x 167–242 in a 512-pixel-wide capture. New icons rise through the second word’s space. Most of the motion happens on the right."],
[760,"Repeat with a faster beat","The next two-word phrase enters slightly below its resting position and settles upwards. Once again only the second half changes into icons."],
[797,"From type to a window","The new verb rises first. A longer noun appears beside it and becomes the caption on a small image. The picture changes at frames 813, 820, 826, 832, 837, 842 and 847, with intervals tightening from 7 frames to 5."],
[856,"Three panels","The white field cuts to dark. Vertical strips open at different times, around frames 856, 867 and 874. A short burst of footage follows."],
[925,"Hold the mark","The silhouette stays in one place. Shifting warm highlights inside it give the closing beat movement without another change of scale."]]
page="""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>Whop motion study</title>
<style>body{max-width:990px;margin:5vh auto;padding:0 5vw;font:17px/1.52 -apple-system,BlinkMacSystemFont,sans-serif;color:#191a1b}a{color:#00724c}h1{font-size:clamp(38px,6vw,68px);letter-spacing:-.062em;line-height:1.04;margin:.28em 0}h2{font-size:29px;letter-spacing:-.04em}p{max-width:74ch}small{color:#55645e}canvas,input{width:100%;accent-color:#00724c}canvas{margin-top:18px}button{background:white;border:1px solid #d8ddda;border-radius:20px;padding:9px 14px;font:inherit;font-size:14px;cursor:pointer;margin:4px}button.on{background:#17221f;color:white}output{font-variant-numeric:tabular-nums}section{padding:14px 24px;border-radius:18px;background:#f2f7f4;margin:18px 0}nav{margin:16px 0}</style>
<small>ACHX STUDIO　 /　 24 FPS　 /　 1,032 FRAMES</small><h1>Launch film for Whop</h1>
<p>Choose a moment to see how the timing works. Taller bars show a stronger change in brightness from the preceding frame. A thin line marks the selected frame.</p>
<canvas width="2064" height="250"></canvas><input aria-label="Film frame" type="range" min="0" max="1031" value="723">
<button id="back">−1</button><button id="next">+1</button> <output></output>
<section><h2></h2><p></p><a target="_blank" rel="noopener">Open this second on YouTube ↗</a></section>
<nav></nav>
<h2>What fits Quicklee</h2><p>Keep “Send” fixed. Let “a quote” rise through a mask, settle for a beat, then give up its place to the real quote card. Change only that card for a contract and an invoice. The point of focus stays fixed even as the examples speed up.</p>
<small>Measured from reduced-resolution browser playback. Frames start at zero. Thirty-nine skipped positions were recovered by seeking. Timings describe visible movement, not the artist’s project settings. Visual analysis only.</small>
<script>
const a=VALUES,b=BEATS,r=document.querySelector('input'),ctx=document.querySelector('canvas').getContext('2d'),buttons=[];
function show(n){r.value=n;n=Number(r.value);let i=b.findLastIndex(x=>x[0]<=n),c=b[i];ctx.fillStyle='#f5f7f6';ctx.fillRect(0,0,2064,250);a.forEach(([k,t,d])=>{ctx.fillStyle=k>=c[0]&&k<(b[i+1]?.[0]??1032)?'#00835a':'#a1afa8';let h=44*Math.log1p(d);ctx.fillRect(k*2,250-h,2,h)});ctx.fillStyle='#d25818';ctx.fillRect(n*2,0,4,250);document.querySelector('output').textContent='Frame '+n+'  ·  '+(n/24).toFixed(3)+' s';document.querySelector('h2').textContent=c[1];document.querySelector('section p').textContent=c[2];document.querySelector('a').href='https://www.youtube.com/watch?v=13Yjzw3CvFE&t='+Math.floor(n/24)+'s';buttons.forEach((x,j)=>x.className=i===j?'on':'')}
b.forEach(([n,name])=>{let x=document.createElement('button');x.textContent=(n/24).toFixed(2)+'s  '+name;x.onclick=()=>show(n);buttons.push(x);document.querySelector('nav').append(x)});r.oninput=()=>show(r.value);document.querySelector('#back').onclick=()=>show(+r.value-1);document.querySelector('#next').onclick=()=>show(+r.value+1);show(723)
</script>"""
Path("Whop-study.html").write_text(page.replace('VALUES',json.dumps([r[:3] for r in a])).replace('BEATS',json.dumps(beats)))
