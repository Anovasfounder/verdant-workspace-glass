import subprocess,numpy as np
sr=48000;T=1.15;R='/home/user/verdant-workspace-glass/launch-film/voice/Quicklee-Voice-Ezra.mp3'
S=[(0,2.92,.10),(3.44,4.62,2.95),(5.72,7.72,4.08),(7.97,9.5,5.85),(9.87,10.82,7.27),(11.3,12.47,8.25),(12.81,14.62,9.42),(14.94,16.63,10.95),(16.89,20.34,12.68),(20.65,22.6,15.77),(22.6,24.04,17.5),(24.04,24.86,18.8),(25.09,26.14,19.8),(26.14,26.8,20.75),(27.16,27.95,21.72),(28.1,30.3,22.5),(30.72,31.2,24.98)]
o=np.zeros(int(29*sr))
full=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',R,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32)
def quiet(t):
  # nearest quiet moment within 60 ms
  w=480;c=[(np.sqrt((full[max(0,int(u*sr)-w):int(u*sr)+w]**2).mean()),u) for u in np.arange(max(0,t-.06),t+.061,.01)];return min(c)[1]
for a,b,d in S:
  a=quiet(a) if a else 0;b=quiet(b)
  x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',R,'-af',f'atrim={a}:{b},asetpts=PTS-STARTPTS,atempo={T}','-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32).copy();f=int(.018*sr);x[:f]*=np.linspace(0,1,f);x[-f:]*=np.linspace(1,0,f);i=int(d*sr);o[i:i+len(x)]+=x
  e=np.abs(x);print(d,round(d+len(x)/sr,2),'edge level start/end',round(float(e[f:f*3].max()),3),round(float(e[-f*3:-f].max()),3))
# "Now live." re-recorded so that "live" is said as in "live on air"; matched to the level of the film's other lines
x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','now-live.mp3','-ss','1.41','-to','2.5','-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32).copy()
lv=lambda q:np.sqrt((q[np.abs(q)>.02]**2).mean())
x*=lv(o[int(19.8*sr):int(25.5*sr)])/lv(x);f=int(.018*sr);x[:f]*=np.linspace(0,1,f);x[-f*4:]*=np.linspace(1,0,f*4);i=int(25.97*sr);o[i:i+len(x)]+=x;print('now live',len(x)/sr,np.abs(x).max())
o.astype(np.float32).tofile('voice.raw')
