import numpy as np,subprocess
sr=48000
def ld(p):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','2','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
m=ld('music.mp3');N=int(29.5*sr);o=np.zeros((N,2),np.float32);o[:min(N,len(m))]=m[:N]*.9
R='/home/user/verdant-workspace-glass/launch-film/version-6/sound/';th=ld(R+'thud.mp3');pk=np.abs(th).max(1);on=int(np.argmax(pk>pk.max()*.35));th/=pk.max()
for t,g in((0,.45),(1,.3),(2,.3),(3,.35),(4,.5),(8,.25),(16,.55),(26,.6)):
  i=int(t*sr)-on;j=max(0,-i);s=th[j:];i=max(0,i);n=min(len(s),N-i);o[i:i+n]+=s[:n]*g
f=int(.8*sr);o[-f:]*=np.linspace(1,0,f)[:,None]
o.astype(np.float32).tofile('mix.raw')
