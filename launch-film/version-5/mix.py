# Voice cut at its own pauses and spaced to the picture; music placed so its closing hit lands on the logo.
import subprocess,numpy as np
SR=48000;T=33.6;N=int(T*SR)
def load(f,rate=1.):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','sound/'+f+'.mp3','-af',f'asetrate=44100*{rate},aresample={SR}','-ac','2','-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,2);return x.astype(float)
def env(x,a=.006,b=.02):
    x=x.copy();n,m=int(a*SR),int(b*SR);x[:n]*=np.linspace(0,1,n)[:,None];x[-m:]*=np.linspace(1,0,m)[:,None];return x
def put(o,x,t,g=1.,pan=0.):
    i=int(t*SR);x=x[:max(0,N-i)];o[i:i+len(x)]+=x*g*np.array([1-max(0,pan),1+min(0,pan)])
v=load('voice');V=np.zeros((N,2))
for a,b,d in((0,2.06,0),(2.06,3.56,.4),(3.56,5.95,.5),(5.95,7.85,.7),(7.85,10.3,.8),(10.3,99,.95)): put(V,env(v[int(a*SR):int(b*SR)]),a+d)
v=load('voice2')
for a,b,d in((0,2.6,12.7),(2.6,3.75,12.9),(3.75,6.42,13.3),(6.42,7.95,13.35),(7.95,8.68,13.6),(8.68,10.6,13.6),(10.6,13.93,13.7),(13.93,15.76,13.8),(15.76,99,13.9)): put(V,env(v[int(a*SR):int(b*SR)]),a+d)
V*=.17/np.sqrt((V[np.abs(V).max(1)>.02]**2).mean())
# The track's drop (16.0 s) meets the first logo at 11.5; three bars repeat at 22.0 so its last hit (30.0 s) meets the end card at 31.5.
m=load('music2');M=np.zeros((N,2));x=int(.03*SR);cut=int((26.5-.03)*SR);back=int((20.5-.03)*SR)
put(M,env(m[int(4.5*SR):cut+x],.02,.03),0);put(M,env(m[back:],.03,.4),22-.03)
M*=.165/np.sqrt((M[int(12*SR):int(30*SR)]**2).mean())
M[:int(11.4*SR)]*=1.22
e=np.convolve(np.abs(V).max(1),np.ones(int(.12*SR))/int(.12*SR),'same');duck=1-.62*np.clip(e/.07,0,1);M*=np.convolve(duck,np.ones(int(.1*SR))/int(.1*SR),'same')[:,None]
S=np.zeros((N,2));tap=lambda r:env(load('thud',r)[:int(.13*SR)],.001,.09)
air=load('air');air/=np.abs(air).max();gl=load('glass',1.25);gl/=np.abs(gl).max()
k=[tap(r) for r in(2.3,2.6,2.9)];k=[x/np.abs(x).max() for x in k]
for i,(t,g) in enumerate([(1.4,.16),(2.96,.2),(3.28,.26)]+[(x+.06,.075) for x in(4.72,4.8,4.9,4.98,5.08,5.16,5.26,5.36,5.46)]): put(S,k[i%3],t,g,[-.3,.3,0][i%3])
pk=np.abs(air).max(1).argmax()/SR
for t,g in((2.45,.09),(6.62,.12),(11.5,.1),(12.6,.09),(16.8,.1),(17.52,.11),(21.6,.11),(24.5,.09),(27.8,.09),(31.1,.15)): put(S,air[max(0,int((pk-min(pk,t))*SR)):],t-min(pk,t),g)
put(S,gl,7.18,.13);put(S,gl,11.86,.1);put(S,gl,19.72,.1);put(S,gl,23.72,.13);put(S,gl,30.42,.09)
for t in(17.24,20.94,23.62): put(S,k[1],t,.26)
low=load('thud',1.15);low/=np.abs(low).max()
for t in(24.74,25.74,26.78): put(S,low,t,.2)
o=V+M*.62+S;f=int(.35*SR);o[-f:]*=np.linspace(1,0,f)[:,None]
o/=max(1,np.abs(o).max()/.97)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','raw.wav'],input=o.astype(np.float32).tobytes(),check=True)
for n,x in(('voice',V),('music',M*.62),('fx',S)):print(n,[round(20*np.log10(np.sqrt((x[int(a*SR):int((a+1)*SR)]**2).mean())+1e-6)) for a in range(33)])
