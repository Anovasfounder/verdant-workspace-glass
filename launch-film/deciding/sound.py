# Original score and effects, synthesised here. 120 BPM, so a beat is half a second. python3 sound.py out.wav
import sys, wave, numpy as np
R=48000; N=R*11; dry=np.zeros((N,2)); wet=np.zeros((N,2)); rg=np.random.default_rng(7)
def put(t,x,g=1,pan=0,send=.2):
    i=int(t*R); x=x[:max(0,N-i)]; a=(pan+1)*np.pi/4; y=np.stack([x*np.cos(a),x*np.sin(a)],1)*g*1.414
    dry[i:i+len(x)]+=y; wet[i:i+len(x)]+=y*send
T=lambda d:np.arange(int(d*R))/R
hz=lambda m:440*2**((m-69)/12)
S=lambda f,t:np.sin(2*np.pi*f*t)
def band(x,lo,hi):
    F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/R)+1e-9; return np.fft.irfft(F/np.sqrt(1+(lo/f)**6)/np.sqrt(1+(f/hi)**6),len(x))
def noise(d,lo,hi): return band(rg.standard_normal(int(d*R)),lo,hi)
def edge(x,a=.002,b=.01):
    a,b=int(a*R)+1,int(b*R)+1; x=x.copy(); x[:a]*=np.linspace(0,1,a); x[-b:]*=np.linspace(1,0,b); return x
# instruments
def marimba(t,m,g=.2,pan=0,s=.3): u=T(.7); f=hz(m); put(t,edge(S(f,u)*np.exp(-7*u)+.35*S(3.93*f,u)*np.exp(-22*u)+.12*S(9.2*f,u)*np.exp(-50*u)),g,pan,s)
def bell(t,m,g=.1,pan=0,d=1.6): u=T(d); f=hz(m); put(t,edge((np.sin(2*np.pi*f*u+1.6*np.exp(-6*u)*S(3.5*f,u))+.3*S(2.003*f,u))*np.exp(-3.6*u),b=.1),g,pan,.6)
def kick(t,g=.6): u=T(.34); put(t,edge(np.sin(2*np.pi*(47*u+62*(1-np.exp(-32*u))/32*1.9))*np.exp(-11*u)+.25*np.exp(-300*u)),g*.62,0,.02)
def clap(t,g=.2):
    u=T(.22); e=sum(np.exp(-np.maximum(0,u-k)*90)*(u>=k) for k in(0,.011,.022))*.5+np.exp(-26*u)*.5; put(t,edge(noise(.22,900,7500)*e),g*.5,.05,.35)
def hat(t,g=.05,pan=.2,d=.05): u=T(d); put(t,edge(noise(d,7500,16000)*np.exp(-u*5/d)),g,pan,.05)
def bass(t,m,d,g=.3):
    u=T(d); f=hz(m); put(t,edge(np.tanh(1.7*(S(f,u)+.35*S(2*f,u)+.12*S(3*f,u)))*np.exp(-1.4*u),.004,.04),g*.5,0,0)
def pad(t,ms,d,g=.05,a=.25):
    u=T(d)
    for i,m in enumerate(ms):
        for k,dt in enumerate((-.06,.05)):
            f=hz(m+dt); x=sum(S(f*n,u+i*.13+k*.4)/n**1.7 for n in range(1,7)); put(t,edge(x*(.9+.1*S(.7,u)),a,.35),g,(k*2-1)*.7,.5)
def stab(t,ms,g=.08,d=.4):
    u=T(d)
    for i,m in enumerate(ms):
        f=hz(m); put(t,edge(sum(S(f*n,u)*np.exp(-(3+2.2*n)*u)/n for n in range(1,9)),.003,.05),g,(i/max(1,len(ms)-1)-.5)*1.1,.35)
# effects
def whoosh(t,d,g=.12,lo=300,hi=4500,p0=-.6,p1=.6,shape=.6):
    n=int(d*R); u=np.linspace(0,1,n); x=noise(d,lo,hi)*np.where(u<shape,(u/shape)**2.4,((1-u)/(1-shape))**1.6); a=(np.linspace(p0,p1,n)+1)*np.pi/4; i=int(t*R)
    y=np.stack([x*np.cos(a),x*np.sin(a)],1)*g; dry[i:i+n]+=y; wet[i:i+n]+=y*.25
def pop(t,f=420,g=.2,pan=0): u=T(.09); put(t,edge(np.sin(2*np.pi*(f*u+f*1.1*(1-np.exp(-55*u))/55))*np.exp(-42*u)),g,pan,.15)
def click(t,g=.15,pan=0): u=T(.03); put(t,edge(noise(.03,1800,8000)*np.exp(-u*220)+.5*S(1900,u)*np.exp(-u*260),.0004),g,pan,.08)
def key(t,g=.07,pan=0): click(t,g,pan); u=T(.04); put(t,edge(S(230,u)*np.exp(-u*120)),g,pan,.05)
def paper(t,g=.1,pan=0): u=T(.13); put(t,edge(noise(.13,700,5200)*np.exp(-u*30)*(1+.6*S(38,u))),g,pan,.12); pop(t+.01,210,g*1.1,pan)

# A · 0–3: plucked line over a pulse. D major, light on its feet
for i,(m,p) in enumerate(zip((74,78,81,85),(-.4,-.1,.2,.4))): marimba(i*.25,m,.24,p); click(i*.25,.06,p)
for i in range(4): click(1.38+i*.03,.05,i*.2-.3)
whoosh(1.28,.32,.09); pop(1.5,360,.2)
for i in range(8): key(1.57+i*.036,.09,-.15+i*.04)
bell(1.95,86,.09); click(1.95,.14)
rng=[74,76,78,81,83,86,88,90,93]
for i,d in enumerate(np.linspace(2.1,2.62,15)): marimba(d,rng[i%9]+(12 if i>8 else 0)*0,.075,(i%5-2)*.3); click(d,.035,(i%5-2)*.3)
whoosh(1.9,.42,.09,p0=.4,p1=-.4); whoosh(2.6,.42,.2,200,6000,0,0,.86)
pad(0,(50,57,62,66),3.05,.03)
for b in range(6): kick(b*.5,.36 if b<3 else .5)
for b in (1,3,5): clap(b*.5,.12)
for i in range(4,24): hat(i*.125,.045 if i%2 else .028,.3*(-1)**i)
for i,m in enumerate((38,38,43,43,45,45)): bass(i*.5+.25,m,.2,.2)
# B · 3–4.5: the switch goes on, then doesn't stay on
kick(3,.7); stab(3,(62,66,69,74),.09); bass(3,38,.42,.32); pop(3.12,300,.12,.2); pop(3.2,240,.16,.3); clap(3.5,.2)
hat(3.25,.05); hat(3.375,.03); hat(3.125,.03)
click(3.5,.26); kick(3.5,.5)
for i,m in enumerate((81,86,90,93)): bell(3.52+i*.045,m,.085,i*.2-.3,1)
u=T(.34); put(4.0,edge(np.sin(2*np.pi*(520*u-560*u*u))*np.exp(-5*u)*(1+.3*S(14,u)),.004,.05),.17,.1,.25); click(4,.16)
for i,m in enumerate((70,69,65)): marimba(4.02+i*.13,m,.15,.1)
whoosh(4.28,.3,.1,150,2500,.3,-.3)
# C · 4.5–6.2: four on the floor, minor, more things on every beat
for i,b in enumerate(np.arange(4.5,6.2,.5)): kick(b,.66); stab(b,((59,62,66,71),(59,62,66,71),(57,61,64,69),(55,59,62,66))[i],.085); bass(b,(35,35,33,31)[i],.22,.34); bass(b+.25,(35,35,33,31)[i]+12,.16,.2)
for b in (5,6): clap(b,.24)
for i in range(14): hat(4.5+i*.125,.05 if i%2 else .03,.35*(-1)**i)
for i,(m,b) in enumerate(((71,4.5),(74,4.6),(78,4.75),(71,5),(78,5.12),(71,5.5),(78,5.62))): marimba(b,m,.17)
ct=[4.62,4.78,4.95,5.02,5.14,5.26,5.38,5.5,5.58,5.66,5.8,5.82,5.88,5.94,6.0,6.05]; cx=[-.6,.8,.2,-.7,.6,-.3,.3,-.3,-.6,-.7,.6,0,.5,-.3,.1,0]
for i,(b,p) in enumerate(zip(ct,cx)):
    paper(b,.1+i*.003,p)
    if i in(0,4,7,13): bell(b+.02,88+(i%3)*2,.04,p,.5)
# suck into the tab: rising air and pitch, then a hole of silence
whoosh(5.95,.66,.26,250,7000,-.2,.2,.9)
u=T(.5); put(6.1,edge(np.sin(2*np.pi*(180*u+900*u**3))*(u/.5)**2,.01,.012),.11,0,.1)
# D · 6.5–8: almost nothing
u=T(.6); put(6.6,edge(S(62,u)*np.exp(-6*u)+.2*S(124,u)*np.exp(-9*u)),.42,0,.1); pop(6.6,300,.17)
pad(6.65,(55,62,66,69),1.35,.026,.3)
for i,m in enumerate((67,69,71,74,71,78)): marimba(6.72+i*.125,m,.19,-.35+i*.13,.6)
bell(7.5,86,.07); 
whoosh(7.6,.42,.16,200,6500,-.4,.1,.88)
# E · 8–10: pixels scatter, gather, land on the downbeat at 9
kick(8,.6); whoosh(7.98,.6,.12,1500,11000,0,0,.12)
sc=[62,64,66,69,71,74,76,78,81,83,86,88,90,93]
for i in range(26):
    q=i/25; m=sc[int(rg.integers(0,6)+q*8)]+12; u=T(.09); f=hz(m); put(8.04+q*.9,edge((S(f,u)+.25*S(3*f,u))*np.exp(-34*u),.001),.028+.032*q,rg.uniform(-.8,.8),.5)
pad(8.05,(57,62,64,69),.95,.028,.7); whoosh(8.42,.6,.2,300,9000,-.5,.2,.94)
for i in range(6): hat(8.5+i*.0833,.02+.006*i,(-1)**i*.3)
kick(9,.8); clap(9,.16); bass(9,38,.9,.36); stab(9,(62,66,69,74,78),.1,.9); pad(9,(50,57,62,66,69,76),1.6,.036,.02)
for i,m in enumerate((74,81,86,90)): bell(9+i*.06,m,.1,i*.25-.35,1.8)
pop(9.42,900,.07,-.5); pop(9.53,1200,.05,-.5)
# room
n=int(1.5*R); ir=np.stack([band(rg.standard_normal(n),250,6500)*np.exp(-T(1.5)*4.6) for _ in(0,1)],1); ir[:int(.012*R)]=0; ir/=np.sqrt((ir**2).sum(0)); M=1<<20
mix=dry+.55*np.stack([np.fft.irfft(np.fft.rfft(wet[:,c],M)*np.fft.rfft(ir[:,c],M),M)[:N] for c in(0,1)],1)
mix=mix[:R*10]; k=int(.35*R); mix[-k:]*=np.cos(np.linspace(0,np.pi/2,k))[:,None]
for c in (0,1): # keep the lows out of the way of small speakers, open the top a little
    X=np.fft.rfft(mix[:,c]); f=np.fft.rfftfreq(len(mix),1/R)+1e-9; mix[:,c]=np.fft.irfft(X/np.sqrt(1+(38/f)**4)*(1+.7*f**2/(f**2+3200**2)),len(mix))
mix=np.tanh(mix*1.1)/1.1; mix*=.7/np.abs(mix).max()
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((mix*32767).astype('<i2').tobytes())
