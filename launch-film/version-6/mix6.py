# Sound for version 6. Times are film seconds; V lines are (file, take start, take end, film time, speed).
import subprocess,numpy as np,json
SR=48000;T=24.2;N=int(T*SR);K=1.08
def load(f,rate=1.,tempo=1.):
    af=f'asetrate=44100*{rate},aresample={SR}'+(f',atempo={tempo}' if tempo!=1 else '')
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','sound/'+f+'.mp3','-af',af,'-ac','2','-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,2).astype(float)
def env(x,a=.006,b=.02):
    x=x.copy();n,m=int(a*SR),int(b*SR);x[:n]*=np.linspace(0,1,n)[:,None];x[-m:]*=np.linspace(1,0,m)[:,None];return x
def put(o,x,t,g=1.,pan=0.):
    i=int(t*SR);x=x[:max(0,N-i)];o[i:i+len(x)]+=x*g*np.array([1-max(0,pan),1+min(0,pan)])
unit=lambda x:x/np.abs(x).max()
V=np.zeros((N,2));src={n:load(n,1,k) for n,k in(('voice0',1.),('voice',K),('voice2',K))}
for n in src: x=src[n];src[n]=x*.17/np.sqrt((x[np.abs(x).max(1)>.02]**2).mean())
for f,a,b,t in(('voice0',.14,1.0,.03),('voice0',1.09,2.18,.94),('voice0',2.48,3.18,2.12),('voice0',3.35,3.98,2.99),
  ('voice',.04,2.1,3.98),('voice',2.12,3.6,5.84),('voice',4.27,5.93,7.14),('voice',8.,10.32,8.5),
  ('voice2',2.74,3.75,10.58),('voice2',3.92,6.42,12.1),('voice2',6.52,7.98,14.22),('voice2',8.82,10.6,15.5),('voice2',10.72,13.95,17.03),('voice2',14.06,99,19.9)):
    k=1 if f=='voice0' else K;put(V,env(src[f][int(a/k*SR):int(b/k*SR)]),t)
# the drop (15.97 s in the track) hits at 4.0; two bars repeat so its last note meets the end card at 22.0
m=load('music2');M=np.zeros((N,2));x=int(.03*SR)
put(M,env(m[int(11.97*SR):int(14.09*SR)],.004,.012),0,1.25);put(M,env(m[int(15.96*SR):int(26.47*SR)+x],.004,.03),3.99);put(M,env(m[int(22.47*SR):],.03,.4),14.5)
M*=.17/np.sqrt((M[int(5*SR):int(20*SR)]**2).mean())
e=np.convolve(np.abs(V).max(1),np.ones(int(.1*SR))/int(.1*SR),'same');d=1-.55*np.clip(e/.07,0,1);M*=np.convolve(d,np.ones(int(.08*SR))/int(.08*SR),'same')[:,None]
S=np.zeros((N,2));boom=unit(load('thud',.62));thud=unit(load('thud',1.1));tk=[unit(env(load('thud',r)[:int(.13*SR)],.001,.09)) for r in(2.2,2.6,3.)];air=unit(load('air'));gl=unit(load('glass',1.25));pk=np.abs(air).max(1).argmax()/SR
def whoosh(t,g):
    l=min(pk,t);put(S,air[int((pk-l)*SR):],t-l,g)
put(S,boom,0,.5);put(S,thud,1.5,.5);put(S,boom,4.0,.5);put(S,boom,21.97,.4)
for i,t in enumerate((2.52,2.57,2.64,2.72,2.79)): put(S,tk[i%3],t,.2,[-.5,.4,0][i%3])
put(S,thud,2.98,.16)
for t,g in((5.85,.12),(7.15,.12),(8.5,.12),(10.75,.26),(14.25,.13),(15.5,.13),(19.9,.12)): whoosh(t,g)
hits=json.load(open('hits.json'))
for i,(h,ms,n) in enumerate(hits):
    t=8.5+(h-.8)/1.42
    if t>8.5: put(S,thud if n=='clock' or i%3==0 else tk[i%3],t,(.42 if n=='clock' else .1+.16*ms),[-.4,.4,.1][i%3])
for t in(12.03,15.15,16.54): put(S,tk[1],t,.36)
for t in(17.25,18.18,19.14): put(S,thud,t,.26)
put(S,gl,16.64,.17);put(S,gl,22.05,.12);put(S,gl,13.98,.1)
o=V+M*.62+S;f=int(.4*SR);o[-f:]*=np.linspace(1,0,f)[:,None];o/=max(1,np.abs(o).max()/.97)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','raw.wav'],input=o.astype(np.float32).tobytes(),check=True)
if __name__=='__main__':
    for n,x in(('voice',V),('music',M*.62),('fx',S)):print(n,[round(20*np.log10(np.sqrt((x[int(a*SR/2):int((a+1)*SR/2)]**2).mean())+1e-6)) for a in range(48)])
