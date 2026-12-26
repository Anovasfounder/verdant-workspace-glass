import numpy as np,subprocess
sr=48000
def ld(p):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','2','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
m=ld('music.mp3');v=ld('voice.mp3');N=int(55*sr);o=np.zeros((N,2),np.float32)
def on(c,w=.7):
  e=np.array([np.abs(m[int((c-w)*sr)+i*240:int((c-w)*sr)+i*240+480]).max() for i in range(int(2*w*200))]);d=e[4:]-e[:-4];return c-w+(int(np.argmax(d))+3)*.005
# (output start of hit, source hit, end in output, gain)
S=[(0,None,15.0,1)]
def put(at,s0,end,g,pre=.03,fo=.25):
  a=max(0,int((at-pre)*sr));n=int((end-at+pre)*sr);src=int((s0-pre)*sr) if s0>pre else 0
  if s0<=pre:n=int((end-at)*sr)
  x=m[src:src+n].copy()*g;fi=int(.02*sr);x[:fi]*=np.linspace(0,1,fi)[:,None];f=int(fo*sr);x[-f:]*=np.linspace(1,0,f)[:,None];x=x[:N-a];o[a:a+len(x)]+=x
h={c:on(c) for c in(14.5,31,36,55)};print(h)
put(0,0,14.55,.8,fo=.12);put(14.42,h[14.5],21.3,.95,fo=1.2);put(21.2,h[36],27.35,.85,fo=.15);put(27.3,h[55],31.9,1.0,fo=.7);put(31.38,0,38.05,.75,fo=.12);put(37.98,h[31],46.2,.85,fo=.5);put(46.05,4.2,49.95,.7,fo=.12);put(49.9,h[55],55,1.0,fo=1.4)
R='/home/user/verdant-workspace-glass/launch-film/version-6/sound/';th=ld(R+'thud.mp3');pk=np.abs(th).max(1);k=int(np.argmax(pk>pk.max()*.35));th/=pk.max();air=ld(R+'air.mp3');air/=np.abs(air).max()
fx=np.zeros_like(o)
def add(x,t,g):
  i=int(t*sr);j=max(0,-i);i=max(0,i);x=x[j:][:N-i];fx[i:i+len(x)]+=x*g
for t,g in((6.95,.3),(7.9,.3),(8.85,.3),(9.9,.32),(11.25,.32),(12.41,.6),(14.4,.5),(21.2,.4),(27.3,.5),(32.05,.45),(49.9,.4)):add(th,t-k/sr,g)
vv=np.zeros_like(o);vv[:len(v)]=v[:N];r=np.sqrt(np.convolve((vv**2).mean(1),np.ones(2400)/2400,'same'));act=(r>.01).astype(np.float32);K=int(.25*sr);act=np.convolve(act,np.ones(K)/K,'same')
duck=10**(-(9*np.clip(act*1.4,0,1))/20);bed=(o*duck[:,None])+fx*.55
rv=np.sqrt((vv[act>.9]**2).mean());rb=np.sqrt((bed[act>.9]**2).mean());g=rv/rb*10**(-11/20);bed*=g
print('voice over bed 11 dB; bed gain',g);(vv+bed).astype(np.float32).tofile('mix.raw')
