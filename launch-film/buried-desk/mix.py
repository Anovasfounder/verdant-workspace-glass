import json,subprocess,wave,numpy as np
S='../deciding/sound/';SR=48000;T=6.6;N=int(SR*T);tt=np.arange(N)/SR
def load(n):
    r=subprocess.run(['ffmpeg','-v','error','-i',S+n+'.mp3','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
    x=np.frombuffer(r,np.float32).reshape(-1,2).astype(float);return x/np.abs(x).max()
def put(o,x,at,pre):
    s=int((at-pre)*SR);a=max(0,s);x=x[a-s:][:N-a];o[a:a+len(x)]+=x
def speed(x,k):
    i=np.arange(0,len(x)-1,k);return np.stack([np.interp(i,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
hits=json.load(open('hits.json'));thud,air,glass=load('thud'),load('air'),load('glass');o=np.zeros((N,2));rng=np.random.default_rng(4)
for t,m,n in hits:
    k=1.7-.75*m+rng.uniform(-.08,.08)
    if n=='clock':k=.85
    put(o,speed(thud,k)*(.75 if n=='clock' else .16+.34*m),t,.29/k)
for t in(3.05,3.38):put(o,speed(glass,.8)*(.3 if t<3.2 else .1),t,.21/.8)
put(o,speed(air,.62)*.8,4.45,.47/.62)
put(o,speed(thud,1.1)*.45,4.93,.29/1.1)
o*=np.interp(tt,(0,5.0,5.35,T),(1,1,.0,0))[:,None]
o=np.tanh(o*1.25);o*=.8/np.abs(o).max()
w=wave.open('raw.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((o*32767).astype('<i2').tobytes())
