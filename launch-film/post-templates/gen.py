import json,os,datetime
N='approved deadline fire hey-lee invoice launching lets-meet message-me need-coffee okay-noted on-it one-more-round paid private sent sign-here wd wl'.split()
U='085e1272522d43d0f41a8e268852d581 767483a0bcdf504ff61cb075f566a339 b80d6bb705cd1ffff34d92bca7f9bffc b0da0ab61017c07ad60fbca4fdaa0b97 49da5f39da73c70be208c35fe98efd31 e7d923f3bb9ea6b7f2c20f01ab4e9d36 2aa242c7bcf32878e52e08359b8a6d99 9f7df5ef32b891b27b372620193ab61c 72b25c442fb8e2b18f178f80d3136d72 08d0cbc6ee12558ee97167226281bb66 f9c57721fb426aa5b5e875018a0c5cb1 3ef5627709d9d916b51b98c12209adef 5cf78329c39e865ed253c989062905ba 67ae6348d1c713ed0db99211245b1ed1 2ad7b65eb1b527420578551b0bda6b0d 22facd92e8c999eba97e9615a5cf014e 1f16c95280d680a936765cf088acd861 69f161395e354cafea385dea435953e7'.split()
B=dict(zip(N,U));INK='#0B1A12'
ALT={'approved':'Approved seal','deadline':'Stopwatch','fire':'Flame','hey-lee':'Lee the pixel squirrel','invoice':'Invoice','launching':'Rocket','lets-meet':'Calendar','message-me':'Chat bubbles','need-coffee':'Coffee mug with Lee on it','okay-noted':'Pixel thumbs up','on-it':'Lightning bolt','one-more-round':'Two arrows circling plus one','paid':'Rupee coins','private':'Padlock','sent':'Paper plane','sign-here':'Pen signing'}
def st(n,x,y,w,r=0):return f'<img src="/_blob/{B[n]}" alt="{ALT[n]} sticker" style="position: absolute; left: {x}px; top: {y}px; width: {w}px; height: auto; transform: rotate({r}deg)">'
def bar(light=0,right='quicklee.pro',c=None):
  c=c or('#E2FF7A' if light else INK)
  return f'<div style="position: absolute; left: 64px; right: 72px; top: 44px; display: flex; justify-content: space-between; align-items: center; gap: 24px"><img src="/_blob/{B["wl" if light else "wd"]}" alt="quicklee" style="width: 270px; height: auto; margin-left: -8px"><div style="font-size: 32px; font-weight: 600; letter-spacing: -0.02em; color: {c}">{right}</div></div>'
def dots(c='rgba(11,26,18,.10)'):return f'<div aria-hidden="true" style="position: absolute; inset: 0; background-image: radial-gradient({c} 24%, transparent 27%); background-size: 13px 13px"></div>'
def stairs(y,c,steps,q=54,h=None):
  # a pixel edge: one column per step, everything below it filled
  H=1350-y;r=''.join(f'<rect x="{i*q}" y="{s*q}" width="{q+1}" height="{H-s*q}"></rect>' for i,s in enumerate(steps))
  return f'<svg aria-hidden="true" width="1080" height="{H}" viewBox="0 0 1080 {H}" shape-rendering="crispEdges" style="position: absolute; left: 0; top: {y}px" fill="{c}">{r}</svg>'
H=lambda t,s,x,y,w,c=INK,lh=.84,tag='h1':f'<{tag} style="position: absolute; left: {x}px; top: {y}px; width: {w}px; margin: 0; font-size: {s}px; line-height: {lh}; font-weight: 800; letter-spacing: -0.065em; color: {c}">{t}</{tag}>'
def T(t,s,x,y,w,c=INK,wt=600,lh=1.12,extra=''):return f'<p style="position: absolute; left: {x}px; top: {y}px; width: {w}px; margin: 0; font-size: {s}px; line-height: {lh}; font-weight: {wt}; letter-spacing: -0.035em; color: {c}; {extra}">{t}</p>'
B8=[]
B8.append(('Main','Headline','#D8FA5C',['#D8FA5C','#7CF5B0','#FFD23F','#FF8FBD'],
 dots()+bar()+H('one<br>small<br>change',288,48,176,1010)+st('one-more-round',470,948,620,8)+
 T('Round 14<br>of 3.',84,64,1000,420,wt=800,lh=.94)+T('Quicklee counts<br>every round.',34,64,1192,340)))
def bub(t,s,x,y,w,bg,c,side,pad='52px 60px 62px'):
  tail=f'left: 70px' if side=='l' else 'right: 70px'
  pts='0,0 84,0 84,28 56,28 56,56 28,56 28,84 0,84' if side=='l' else '0,0 84,0 84,84 56,84 56,56 28,56 28,28 0,28'
  return f'<div style="position: absolute; left: {x}px; top: {y}px; width: {w}px"><div style="box-sizing: border-box; padding: {pad}; border-radius: 64px; background: {bg}; color: {c}; font-size: {s}px; line-height: .92; font-weight: 800; letter-spacing: -0.06em">{t}</div><svg aria-hidden="true" width="84" height="84" viewBox="0 0 84 84" shape-rendering="crispEdges" style="position: absolute; {tail}; top: calc(100% - 1px)" fill="{bg}"><polygon points="{pts}"></polygon></svg></div>'
B8.append(('Client-said','Client said','#1E63F0',['#1E63F0','#5B3DF5','#0E7F59','#C93A22'],
 dots('rgba(255,255,255,.13)')+bar(0,'client, 11:42 pm','#FFFFFF').replace(B['wd'],B['wl'])+bub('can you<br>make it<br>pop more?',170,56,176,968,'#FFFFFF',INK,'l','44px 60px 62px')+bub('define pop.',100,384,800,640,'#D8FA5C',INK,'r','34px 48px 46px')+st('hey-lee',-40,905,520,-5)+T('Keep the whole<br>conversation<br>in one place.',40,560,1130,460,'#FFFFFF')))
row=lambda a,b:f'<div style="display: flex; justify-content: space-between; align-items: baseline; gap: 20px; padding: 17px 0; border-bottom: 3px dashed #C9CFC9"><span>{a}</span><span style="font-weight: 700">{b}</span></div>'
zz=','.join(f'{i*100/22:.2f}% {"100%" if i%2 else "calc(100% - 26px)"}' for i in range(22,-1,-1))
B8.append(('Receipt','Receipt','#8468FF',['#8468FF','#FF7A5C','#3FD98C','#FFD23F'],
 dots()+bar()+f'<div style="position: absolute; left: 134px; top: 208px; width: 800px; transform: rotate(-4deg)"><div style="box-sizing: border-box; padding: 58px 62px 84px; background: #FBFFF4; color: {INK}; clip-path: polygon(0 0, 100% 0, {zz}); font-family: \'Geist Mono\', monospace; font-size: 35px; letter-spacing: -0.04em"><h1 style="margin: 0 0 30px; font-family: Geist, sans-serif; font-size: 116px; line-height: .86; font-weight: 800; letter-spacing: -0.06em">Your week, itemised</h1>'+row('Actual design work','6 h')+row('Finding that one file','5 h')+row('“Quick calls”','9')+row('Files named final','14')+row('Follow-ups sent','11')+'<div style="display: flex; justify-content: space-between; align-items: baseline; gap: 20px; padding-top: 34px; font-family: Geist, sans-serif; font-size: 62px; font-weight: 800; letter-spacing: -0.05em"><span>Free evenings</span><span>0</span></div></div></div>'
 +st('need-coffee',-50,1000,420,-8)+st('deadline',868,990,250,10)+T('Same work. Less admin.',46,420,1270,600,wt=800)))
B8.append(('Its-live','Announcement','#FF6A4D',['#FF6A4D','#FFD23F','#8468FF','#7CF5B0'],
 dots()+bar()+H('it’s<br>live.',430,40,150,1000,lh=.76)+stairs(856,INK,[5,5,4,4,4,3,3,2,2,2,1,1,1,0,0,0,1,1,2,2])+st('launching',545,700,540,4)+T('Say what shipped<br>in one line.',62,64,1150,620,'#FFFFFF',wt=800,lh=1)+T('Now in Quicklee',32,64,1282,500,'#D8FA5C')))
tick=lambda t,on=1:f'<div style="display: flex; align-items: center; gap: 32px; padding: 20px 0; border-top: 5px solid {INK}"><svg aria-hidden="true" width="66" height="66" viewBox="0 0 11 11" shape-rendering="crispEdges" style="flex: none"><rect width="11" height="11" fill="{INK}"></rect>'+('<path d="M2 5h1v1h1v1h1v-1h1v-1h1v-1h1v-1h1v2h-1v1h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1z" fill="#D8FA5C"></path>' if on else '<rect x="1.5" y="1.5" width="8" height="8" fill="{{ground}}"></rect>')+f'</svg><span>{t}</span></div>'
B8.append(('Checklist','Checklist','#7CF5B0',['#7CF5B0','#D8FA5C','#FFD23F','#A9CBFF'],
 dots()+bar()+H('before<br>you say<br>yes',206,52,172,780,lh=.82)+st('approved',722,392,320,9)+f'<div style="position: absolute; left: 64px; top: 756px; width: 952px; display: flex; flex-direction: column; font-size: 52px; line-height: 1; font-weight: 700; letter-spacing: -0.045em; color: {INK}">'+tick('Scope, in writing')+tick('How many rounds')+tick('One person who approves')+tick('A deadline with a date')+tick('Payment terms, signed',0)+'</div>'))
B8.append(('Say-this','Say this, not that','#0B1A12',['#0B1A12','#2A1280','#5B0F33','#07204D'],
 dots('rgba(255,255,255,.07)')+bar(1)+T('Don’t send',38,64,196,400,'#FF9A85',wt=700)+H('“no worries, take your time!”',142,60,252,900,'#FFFFFF',lh=.9)+stairs(640,'#D8FA5C',[3,3,2,2,2,1,1,1,2,2,1,1,0,0,0,1,1,2,2,3])+T('Send',38,64,850,400,INK,wt=700)+H('“I need your notes by Thursday to keep Friday’s date.”',104,60,906,960,lh=.93,tag='h2')+st('sent',690,560,370,4)))
B8.append(('Meet-Lee','Brand line','#0B1A12',['#0B1A12','#0B5A3E','#2A1280','#07204D'],
 dots('rgba(124,245,176,.09)')+bar(1)+H('Lee drafts<br>the awkward<br>emails.',163,59,194,1000,'#FFFFFF',lh=.86)+st('hey-lee',290,700,900,-4)+T('You read them.<br>You hit send.',36,60,1216,250,'#D8FA5C',wt=700,lh=1.06)))
B8.append(('Sticker-wall','Sticker wall','#FF8FBD',['#FF8FBD','#D8FA5C','#8468FF','#FFD23F'],
 dots()+st('on-it',-60,-40,330,-10)+st('approved',290,-70,320,8)+st('message-me',640,-40,350,6)+st('paid',870,190,340,-6)+st('sign-here',-120,318,270,-6)+st('hey-lee',-60,960,460,-7)+st('launching',360,1020,360,10)+st('need-coffee',690,960,340,4)+st('private',930,760,260,12)+st('fire',900,1160,240,8)
 +H('all your<br>client work.<br>one place.',142,100,430,880,lh=.86).replace('margin: 0;','margin: 0; text-align: center;')+f'<div style="position: absolute; left: 0; right: 0; top: 872px; display: flex; justify-content: center"><div style="padding: 16px 38px 20px; border-radius: 99px; background: {INK}; color: #D8FA5C; font-size: 44px; line-height: 1.1; font-weight: 700; letter-spacing: -0.035em">quicklee.pro</div></div>'))
os.makedirs('project',exist_ok=True);boards={};order=[]
for i,(f,t,g,opt,b) in enumerate(B8):
  props=json.dumps({"ground":{"editor":"color","default":g,"options":opt},"$preview":{"width":1080,"height":1350}})
  open(f'project/{f}.dc.html','w').write(f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{t}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400..900&amp;family=Geist+Mono:wght@400..800&amp;display=swap">
<style>
body{{margin:0}}
a{{color:#0E7F59}}a:hover{{color:#0B1A12}}
</style>
</helmet>
<div style="position: relative; width: 1080px; height: 1350px; box-sizing: border-box; overflow: hidden; background: {{{{ground}}}}; font-family: Geist, Arial, sans-serif">
{b.replace('><','>'+chr(10)+'<')}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{props}'>
class Component extends DCLogic {{
renderVals() {{
return {{ ground: this.props.ground ?? '{g}' }};
}}
}}
</script>
</body>
</html>
''');k=f+'.dc.html';boards[k]={"x":(i%4)*1160,"y":(i//4)*1490,"w":1080,"h":1350,"title":t};order.append(k)
json.dump({"v":3,"createdOnFiles":{"v":1,"at":datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ')},"title":"Quicklee post templates","launch":{"view":"canvas"},"pages":[],"boards":boards,"order":order,"notes":{"t":{"x":0,"y":-300,"text":"Quicklee post templates","kind":"title1","maxW":4560}},"designSystems":[]},open('project/canvas.json','w'),indent=1)
# quick local look
os.makedirs('look',exist_ok=True)
F="@font-face{font-family:'Geist Mono';src:url(../GeistMono.woff2);font-weight:100 900}@font-face{font-family:Geist;src:url(../Geist.woff2);font-weight:100 900}"
for f,t,g,o,b in B8:
  b=b.replace('{{ground}}',g)
  for n in N:b=b.replace('/_blob/'+B[n],'../up/'+({'wd':'quicklee-wordmark-dark.svg','wl':'quicklee-wordmark-light.svg'}.get(n) or n+'.webp'))
  open(f'look/{f}.html','w').write(f'<meta charset=utf8><style>{F}body{{margin:0}}</style><div style="position:relative;width:1080px;height:1350px;overflow:hidden;background:{g};font-family:Geist">{b}</div>')
