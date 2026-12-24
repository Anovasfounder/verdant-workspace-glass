# Places Asher's lines, the score and the effects. Times are film seconds.
import subprocess,numpy as np
SR=48000;T=23.8;N=int(T*SR);K=1.1
def load(f,rate=1.,tempo=1.):
    src=44100 if f.endswith('mp3') else SR
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','sound/'+f,'-af',f'aresample={src},asetrate={int(src*rate)},aresample={SR}'+(f',atempo={tempo}' if tempo!=1 else ''),'-ac','2','-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,2).astype(float)
def env(x,a=.006,b=.02):
    x=x.copy();n,m=int(a*SR),int(b*SR);x[:n]*=np.linspace(0,1,n)[:,None];x[-m:]*=np.linspace(1,0,m)[:,None];return x
def put(o,x,t,g=1.,pan=0.):
    i=int(t*SR);x=x[:max(0,N-i)];o[i:i+len(x)]+=x*g*np.array([1-max(0,pan),1+min(0,pan)])
unit=lambda x:x/np.abs(x).max();rms=lambda x:np.sqrt((x[np.abs(x).max(1)>.01]**2).mean())
v=load('voice.mp3',1,K);v*=.17/rms(v);V=np.zeros((N,2))
for a,b,t in((.14,1.76,.05),(1.96,4.72,1.55),(4.94,5.92,4.05),(5.96,7.6,4.95),(7.64,10.3,6.4),(10.72,13.2,8.98),(13.5,16.05,11.5),(16.12,18.8,13.85),(18.8,19.9,16.26),(19.9,21.7,17.3),(21.9,22.95,19.),(23.08,25.1,20.3)):put(V,env(v[int(a/K*SR):int(b/K*SR)]),t)
M=np.zeros((N,2));put(M,load('tune.wav'),0,1);put(M,load('beat.wav'),0,1.15);M*=.2/rms(M[int(13*SR):int(20*SR)])
m=np.ones(N);a,b=int(8.95*SR),int(11.42*SR);m[a:b]=0;m[int(8.8*SR):a]=np.linspace(1,0,a-int(8.8*SR));M*=m[:,None]
M[:a]*=1.25
e=np.convolve(np.abs(V).max(1),np.ones(4800)/4800,'same');d=1-.5*np.clip(e/.07,0,1);M*=np.convolve(d,np.ones(3840)/3840,'same')[:,None]
S=np.zeros((N,2));boom=unit(load('thud.mp3',.62));thud=unit(load('thud.mp3',1.1));tk=[unit(env(load('thud.mp3',r)[:int(.12*SR)],.001,.08)) for r in(2.2,2.6,3.)];air=unit(load('air.mp3'));pk=np.abs(air).max(1).argmax()/SR;gl=[unit(load('glass.mp3',r)) for r in(1.25,1.5,1.12)]
def whoosh(t,g):l=min(pk,t);put(S,air[int((pk-l)*SR):],t-l,g)
put(S,boom,0,.3)
for t,g in((1.5,.1),(4.05,.12),(6.4,.12),(12.9,.34),(13.85,.12),(14.7,.1),(15.42,.1),(16.3,.14),(17.3,.13),(18.98,.16),(20.2,.12)):whoosh(t,g)
r=np.random.default_rng(3)
for i in range(16):put(S,tk[i%3],1.62+i*.145+r.uniform(-.02,.02),.07,r.uniform(-.3,.3)) # typing
put(S,thud,4.42,.42)
for i in range(22):put(S,tk[i%3],4.97+i*.058,.05+.006*i,.3) # counter
put(S,thud,6.22,.3)
for i,t in enumerate((6.75,7.02,7.3,7.55,7.78,8.0,8.2)):put(S,gl[i%3],t,.1,[-.4,.4][i%2])
put(S,gl[2],8.95,.12);put(S,boom,13.05,.5);put(S,thud,15.98,.26);put(S,gl[1],16.0,.1);put(S,thud,17.62,.2);put(S,tk[1],18.68,.3);put(S,gl[0],18.72,.09);put(S,thud,19.35,.26);put(S,boom,20.0,.3)
o=V+M*.6+S;f=int(.7*SR);o[-f:]*=np.linspace(1,0,f)[:,None];o/=max(1,np.abs(o).max()/.97)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','raw.wav'],input=o.astype(np.float32).tobytes(),check=True)
if __name__=='__main__':
    for n,x in(('voice',V),('music',M*.6),('fx',S)):print(n,[round(20*np.log10(np.sqrt((x[int(a*SR/2):int((a+1)*SR/2)]**2).mean())+1e-6)) for a in range(47)])
