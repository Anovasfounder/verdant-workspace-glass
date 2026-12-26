import numpy as np,subprocess
sr=48000;N=int(10.5*sr);R='/home/user/verdant-workspace-glass/launch-film/version-6/sound/'
def ld(p):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','2','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
m=ld('music.mp3')[int(7.3*sr):][:N].copy();m[:int(.05*sr)]*=np.linspace(0,1,int(.05*sr))[:,None]
# music comes up from quiet so the first light feels alone
t=np.arange(N)/sr;m*=(np.interp(t,[0,1.5,2.25,2.3,10.5],[.45,.6,.75,1,1]))[:,None]
fx=np.zeros((N,2),np.float32);rng=np.random.default_rng(3)
def sub(at,f=48,g=.5,d=.9):
  n=int(d*sr);k=np.arange(n)/sr;x=np.sin(2*np.pi*(f*k+18*(1-np.exp(-k*22))/22))*np.exp(-k*4.2)*np.minimum(k*400,1)*g;i=int(at*sr);x=x[:N-i];fx[i:i+len(x)]+=x[:,None]
def whoosh(a,pk,b,g,lo=250,hi=2600):
  n=int((b-a)*sr);k=np.arange(n)/sr+a;e=np.where(k<pk,((k-a)/(pk-a))**2.4,np.maximum(0,1-(k-pk)/(b-pk))**2)
  for ch in(0,1):
    w=rng.standard_normal(n);f=lo+(hi-lo)*e;y=np.zeros(n);s1=s2=0.
    q=.9;c=2*np.sin(np.pi*np.minimum(f,7000)/sr)
    for i in range(n):
      s1+=c[i]*s2;h=w[i]-s1-q*s2;s2+=c[i]*h;y[i]=s2
    fx[int(a*sr):int(a*sr)+n,ch]+=(y*e*g).astype(np.float32)
def tick(at,g,f=2100):
  n=int(.05*sr);k=np.arange(n)/sr;x=np.sin(2*np.pi*f*k)*np.exp(-k*110)*g;i=int(at*sr);p=rng.random();fx[i:i+n,0]+=x*(1-p*.6);fx[i:i+n,1]+=x*(.4+p*.6)
sub(1.55,58,.28,.5);sub(2.3,46,.55);sub(5.89,60,.3,.5);sub(7.11,46,.5);sub(8.84,42,.6);sub(9.5,50,.35)
whoosh(1.35,1.6,2.3,.10);whoosh(4.35,5.25,5.95,.22);whoosh(7.95,8.8,9.7,.30);whoosh(9.0,9.45,10.4,.10,600,4200)
for i in range(26):tick(1.75+i*.021+rng.random()*.012,.05,1700+rng.random()*1500)
g=ld(R+'glass.mp3');g/=np.abs(g).max();p=np.abs(g).max(1);on=int(np.argmax(p>.3));i=int(5.89*sr)-on;j=max(0,-i);i=max(i,0);x=g[j:][:N-i];fx[i:i+len(x)]+=x*.28
o=m*.8+fx;f=int(.6*sr);o[-f:]*=(np.linspace(1,0,f)**1.5)[:,None];o.astype(np.float32).tofile('mix.raw')
print([round(20*np.log10(np.sqrt((o[int(a*sr):int((a+.5)*sr)]**2).mean())+1e-6)) for a in np.arange(0,10.5,.5)])
