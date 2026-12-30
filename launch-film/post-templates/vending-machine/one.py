import json,datetime,re
src=open('gen.py').read();exec(src[:src.index('def st(')])
B.update({'sent': 'c1c60541699e345ff764b9edc1b09784', 'sign-here': 'bcd3c42ab7c404072a99adb525c53cdf', 'message-me': '1feb11a790f3e235688694d5ab2676f1', 'one-more-round': '525c5058a818ba373c4e07a72de461b6', 'okay-noted': 'fef6170ef7b5f0d20bb99aae01b13a27', 'lets-meet': '4e12eeb68593c81e2b9bb497f592862c', 'invoice': 'ec00cbfcf0be8202d4c204f7df0a567d', 'deadline': '371b5d9b50743e3b7dd3d36b382809b2', 'approved': 'b728755c0dce8d930bff172a9d528567', 'hey-lee': '52f4c3c328b30697622ce87c22f33c08', 'wd': '6a613b34200ccae39612e9f2ec033285'})
W,HH=790,930;dx,dy=54,-44
def im(n,x,y,w,r=0,alt=None):return f'<img src="/_blob/{B[n]}" alt="{ALT[n] if alt is None else alt}" style="position: absolute; left: {x}px; top: {y}px; width: {w}px; height: auto; transform: rotate({r}deg)">'
R=lambda x,y,w,h,f,r=0,e='':f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" {e}></rect>'
hull=f'M0 0L{dx} {dy}H{W+dx}V{HH+dy}L{W} {HH}H0Z'
s=f'<path d="{hull}" fill="#fff" stroke="#fff" stroke-width="44" stroke-linejoin="round"></path>'
s+=f'<path d="M0 0L{dx} {dy}H{W+dx}L{W} 0Z" fill="#F2FFB8"></path><path d="M{W} 0L{W+dx} {dy}V{HH+dy}L{W} {HH}Z" fill="#6E8F14"></path><path d="M{W+18} 60l18 -15V330l-18 15z" fill="#577210"></path>'
s+=R(0,0,W,HH,'#D3F54E')
s+=f'<path d="M500 0h110L{610-HH*.34} {HH}h-110z" fill="#E6FF8A"></path><path d="M640 0h36L{676-HH*.34} {HH}h-36z" fill="#E6FF8A"></path>'
# window
wx,wy,ww,wh=30,128,560,590
s+=R(wx-10,wy-10,ww+20,wh+20,'#8FB01F',26)+R(wx,wy,ww,wh,'#0B1A12',18)
for r in range(3):
  y=wy+r*197
  s+=R(wx,y+150,ww,47,'#0E7F59',0 if r<2 else 18)+R(wx,y+150,ww,6,'#7CF5B0')
  if r==2:s+=R(wx,y+150,ww,24,'#0E7F59')+R(wx,y+150,ww,6,'#7CF5B0')
  for c in range(3):
    cx=wx+c*187+93
    s+=''.join(f'<ellipse cx="{cx-56+k*16}" cy="{y+126}" rx="11" ry="19" fill="none" stroke="#3E5A4B" stroke-width="5"></ellipse>' for k in range(8))
# control side
px=622
s+=R(px,118,140,610,'#0E9F6E',18)+R(px,118,140,12,'#0B7A55',6)+R(px+14,146,112,92,'#0B1A12',10)
def pix(rows,x,y,q,c):return ''.join(R(x+i*q,y+j*q,q+.4,q+.4,c) for j,l in enumerate(rows) for i,v in enumerate(l) if v=='#')
s+=pix(['#.#.###.###','#.#.#...#..','###.##..###','.#..#.....#','.#..###.###'],px+26,170,8,'#D8FA5C')
for j in range(4):
  for i in range(3):
    hot=(j,i)==(2,1);x=px+16+i*38;y=262+j*42
    s+=R(x,y+5,32,32,'#075239',7)+R(x,y+(5 if hot else 0),32,32,'#FF6A4D' if hot else '#F4FFF0',7)
s+=R(px+20,452,100,72,'#0B1A12',10)+R(px+34,482,72,10,'#7CF5B0',5)
s+=f'<circle cx="{px+70}" cy="586" r="36" fill="#075239"></circle><circle cx="{px+70}" cy="580" r="36" fill="#FFC83D"></circle><path d="M{px+50} 580l14 14 26-28" fill="none" stroke="#0B1A12" stroke-width="10"></path>'
for k in range(4):s+=R(px+26,646+k*18,88,8,'#075239',4)
# tray
s+=R(30,758,560,138,'#8FB01F',22)+R(42,770,536,114,'#0B1A12',14)+f'<path d="M42 784a14 14 0 0 1 14-14h508a14 14 0 0 1 14 14v18H42z" fill="#0E7F59"></path>'
s+=R(20,HH-16,W-40,16,'#8FB01F')
svg=f'<svg aria-hidden="true" width="{W+140}" height="{HH+140}" viewBox="-40 -80 {W+140} {HH+140}" style="position: absolute; left: -40px; top: -80px">{s}</svg>'
AR={'approved':1500/1419,'deadline':1500/1365,'invoice':1500/1072,'lets-meet':1425/1500,'message-me':1355/1500,'okay-noted':1500/1474,'one-more-round':1498/1500,'sent':1398/1500,'sign-here':1410/1500,'private':1500/1237}
items=[('sent','Proposals',-4),('sign-here','Contracts',5),('message-me','Client chat',-5),('one-more-round','Rounds',6),('okay-noted','Approvals',-5),('lets-meet','Meetings',4),('invoice','Invoices',-6),('deadline','Due dates',6),(None,'Excuses',0)]
g=''
for k,(n,l,r) in enumerate(items):
  c,j=k%3,k//3;cx=wx+c*187+93;y=wy+j*197
  if n:
    h=136;w=round(h/AR[n]);g+=im(n,cx-w//2,y+13,w,r)
  else:g+=f'<div style="position: absolute; left: {cx-68}px; top: {y+48}px; width: 136px; padding: 9px 0 11px; text-align: center; background: #FF6A4D; color: #0B1A12; border: 5px solid #FFFFFF; box-sizing: border-box; border-radius: 10px; font-size: 27px; line-height: 1; font-weight: 800; letter-spacing: -0.04em; transform: rotate(-9deg)">sold out</div>'
  g+=f'<div style="position: absolute; left: {cx-93}px; top: {y+159}px; width: 187px; text-align: center; font-size: 29px; line-height: 1.1; font-weight: 700; letter-spacing: -0.04em; color: #FFFFFF">{l}</div>'
# glass shine, above goods
g+=f'<svg aria-hidden="true" width="{ww}" height="{wh}" viewBox="0 0 {ww} {wh}" style="position: absolute; left: {wx}px; top: {wy}px" fill="#fff" fill-opacity=".10"><path d="M380 0h90L250 {wh}h-90zM500 0h26L306 {wh}h-26z"></path></svg>'
g+=f'<img src="/_blob/{B["wd"]}" alt="quicklee" style="position: absolute; left: 24px; top: 6px; width: 344px; height: auto"><div style="position: absolute; right: 30px; top: 40px; font-size: 38px; line-height: 1; font-weight: 700; letter-spacing: -0.04em; color: {INK}">quicklee.pro</div>'
g+=im('approved',204,738,212,9)
floor=''.join(R(i*54,a*54,55,900,'#0B1A12') for i,a in enumerate([4,4,4,3,3,2,2,1,1,1,0,0,1,1,1,2,2,3,3,3]))
def burst(x,y,r):return f'<svg aria-hidden="true" width="150" height="150" viewBox="0 0 150 150" style="position: absolute; left: {x}px; top: {y}px; transform: rotate({r}deg)" fill="{INK}"><path d="M0 62h62v18H0zM16 8l50 34-10 15L6 23zM16 134l50-34-10-15-50 34z"></path></svg>'
b=f'''<div aria-hidden="true" style="position: absolute; inset: 0; background-image: radial-gradient(rgba(11,26,18,.11) 24%, transparent 27%); background-size: 13px 13px"></div>
<svg aria-hidden="true" width="1080" height="400" viewBox="0 0 1080 400" shape-rendering="crispEdges" style="position: absolute; left: 0; top: 950px">{floor}</svg>
<h1 style="position: absolute; left: 44px; top: 26px; width: 1020px; margin: 0; font-size: 206px; line-height: .77; font-weight: 800; letter-spacing: -0.07em; color: {INK}">hungry<br>for a yes?</h1>
<p style="position: absolute; left: 734px; top: 66px; width: 300px; margin: 0; font-size: 34px; line-height: 1.08; font-weight: 700; letter-spacing: -0.04em; color: {INK}">Everything a<br>client job needs,<br>in one place.</p>
<div style="position: absolute; left: 78px; top: 512px; width: {W}px; height: {HH}px; transform: rotate(-5deg) scale(.84); transform-origin: 0 0">{svg}{g}</div>
'''+im('hey-lee',690,920,450,9,'Lee the pixel squirrel pushing the vending machine')+burst(905,740,-52)
b=b.replace('><','>\n<')
ground='#FF7DB4'
props=json.dumps({"ground":{"editor":"color","default":ground,"options":[ground,'#8468FF','#FF7A5C','#5FA8FF']},"$preview":{"width":1080,"height":1350}})
open('one/project/Main.dc.html','w').write(f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Hungry for a yes?</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400..900&amp;display=swap">
<style>
body{{margin:0}}
a{{color:#0E7F59}}a:hover{{color:#0B1A12}}
</style>
</helmet>
<div style="position: relative; width: 1080px; height: 1350px; box-sizing: border-box; overflow: hidden; background: {{{{ground}}}}; font-family: Geist, Arial, sans-serif">
{b}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{props}'>
class Component extends DCLogic {{
renderVals() {{
return {{ ground: this.props.ground ?? '{ground}' }};
}}
}}
</script>
</body>
</html>
''')
now=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
json.dump({"v":3,"createdOnFiles":{"v":1,"at":now},"title":"Hungry for a yes?","launch":{"view":"canvas"},"pages":[],"boards":{"Main.dc.html":{"x":0,"y":0,"w":1080,"h":1350,"title":"Vending machine poster"}},"order":["Main.dc.html"],"notes":{},"designSystems":[]},open('one/project/canvas.json','w'),indent=1)
for n in N:b=b.replace('/_blob/'+B[n],'../up/'+({'wd':'quicklee-wordmark-dark.svg','wl':'quicklee-wordmark-light.svg'}.get(n) or n+'.webp'))
open('one/look.html','w').write(f'<meta charset=utf8><style>@font-face{{font-family:Geist;src:url(../Geist.woff2);font-weight:100 900}}body{{margin:0}}</style><div style="position:relative;width:1080px;height:1350px;overflow:hidden;background:{ground};font-family:Geist">{b}</div>')
