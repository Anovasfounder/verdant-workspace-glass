# Places Asher's lines, the score and the effects. Times are film seconds.
import subprocess,numpy as np
from lines import L,K
import json
C=json.loads(open('cues.js').read().split('window.C=')[1])
SR=48000;T=C['end'];N=int(T*SR)
def load(f,rate=1.,tempo=1.):
    src=44100 if f.endswith('mp3') else SR
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','sound/'+f,'-af',f'aresample={src},asetrate={int(src*rate)},aresample={SR}'+(f',atempo={tempo}' if tempo!=1 else ''),'-ac','2','-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,2).astype(float)
def env(x,a=.006,b=.02):
    x=x.copy();n,m=int(a*SR),int(b*SR);x[:n]*=np.linspace(0,1,n)[:,None];x[-m:]*=np.linspace(1,0,m)[:,None];return x
def put(o,x,t,g=1.,pan=0.):
    i=int(t*SR);x=x[:max(0,N-i)];o[i:i+len(x)]+=x*g*np.array([1-max(0,pan),1+min(0,pan)])
unit=lambda x:x/np.abs(x).max();rms=lambda x:np.sqrt((x[np.abs(x).max(1)>.01]**2).mean())
v=load('voice.mp3',1,K);v*=.17/rms(v);V=np.zeros((N,2))
for k,a,b,t,_ in L:x=env(v[int(a/K*SR):int(b/K*SR)]);put(V,x*(.17/rms(x))**.75,t) # evens out the quiet lines
M=np.zeros((N,2));put(M,load('tune.wav'),0,1);put(M,load('beat.wav'),0,1.1);M*=.2/rms(M[int(12*SR):int(18*SR)]);M[:int(9*SR)]*=1.35
m=np.ones(N);a,b=int(6.3*SR),int(9.9*SR);m[a:b]=0;m[int(6.05*SR):a]=np.linspace(1,0,a-int(6.05*SR));M*=m[:,None]
e=np.convolve(np.abs(V).max(1),np.ones(4800)/4800,'same');d=1-.5*np.clip(e/.07,0,1);M*=np.convolve(d,np.ones(5760)/5760,'same')[:,None]
S=np.zeros((N,2));boom=unit(load('thud.mp3',.62));thud=unit(load('thud.mp3',1.1));tk=[unit(env(load('thud.mp3',r)[:int(.12*SR)],.001,.08)) for r in(2.2,2.6,3.)];air=unit(load('air.mp3'));pk=np.abs(air).max(1).argmax()/SR;gl=[unit(load('glass.mp3',r)) for r in(1.25,1.5,1.12)]
def whoosh(t,g):l=min(pk,t);put(S,air[int((pk-l)*SR):],t-l,g)
c=C;land=c['bil'][0]+.02;a=c['nope'];Q=c['quickly']
put(S,thud,.43,.34,.2);put(S,tk[0],.8,.12,.2) # the hat lands, and bounces
whoosh(land-.2,.12);put(S,boom,land,.5) # Santa lands
for i in range(20):put(S,tk[i%3],land+.35+i*.17,.045+.002*i,[-.4,.4,0][i%3]) # letters
put(S,tk[0],c['dead'][1]+.38,.34,-.3) # the calendar
put(S,gl[2],c['bike'][0]-.18,.1)
whoosh(a+.42,.3);put(S,thud,a+1.09,.28,.2)
whoosh(Q+.25,.26)
for k,g in(('client',.07),('file',.09),('yes',.09),('place',.1),('lee',.08)):whoosh(c[k][0]+.05,g)
put(S,tk[1],c['yes'][1]+.42,.3);put(S,gl[1],c['yes'][1]+.44,.08)
put(S,tk[1],c['send'][2],.36);put(S,gl[0],c['send'][2]+.3,.11);whoosh(c['back'][0]-.3,.14)
put(S,thud,c['early'][2]+.02,.22);whoosh(c['merry'][0]-.1,.12)
o=V+M*.6+S;f=int(.7*SR);o[-f:]*=np.linspace(1,0,f)[:,None];o/=max(1,np.abs(o).max()/.97)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','raw.wav'],input=o.astype(np.float32).tobytes(),check=True)
if __name__=='__main__':
    for n,x in(('voice',V),('music',M*.6),('fx',S)):print(n,[round(20*np.log10(np.sqrt((x[int(a*SR/2):int((a+1)*SR/2)]**2).mean())+1e-6)) for a in range(51)])
