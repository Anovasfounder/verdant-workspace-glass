import * as T from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),L=(a,b,t)=>a+(b-a)*t,ex=t=>t<=0?0:t>=1?1:1-2**(-10*t),io=t=>{t=cl(t);return t*t*t*(t*(6*t-15)+10)},inn=t=>cl(t)**3;
let S=7;const rnd=()=>{S=(S*16807)%2147483647;return S/2147483647};
const W=1920,H=1080,LIME=new T.Color('#c9f04a');
const R=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});R.setSize(W,H,false);R.setPixelRatio(1);R.toneMapping=T.NoToneMapping;document.body.appendChild(R.domElement);
const sc=new T.Scene();sc.background=new T.Color('#020503');sc.fog=new T.Fog('#020503',50,190);
const pm=new T.PMREMGenerator(R);sc.environment=pm.fromScene(new RoomEnvironment(),.04).texture;sc.environmentIntensity=.42;
const cam=new T.PerspectiveCamera(36,W/H,.05,400);
const key=new T.DirectionalLight('#ffffff',1.55);key.position.set(5,14,13);sc.add(key);
const sweep=new T.PointLight('#ffffff',0,14,1.6);sc.add(sweep);
// wordmark cubes
const U=.4,WX=17.5,WY=5,P=WORD.map(([x,y])=>new T.Vector3((x-WX)*U,-(y-WY)*U,0));
const IDOT=WORD.findIndex(([x,y])=>x==11&&y==1);
const cube=new T.InstancedMesh(new RoundedBoxGeometry(U*.97,U*.97,U*.97,3,.035),new T.MeshStandardMaterial({color:LIME,emissive:LIME,emissiveIntensity:.05,roughness:.42,metalness:.05}),P.length);cube.frustumCulled=false;sc.add(cube);
const RN=P.map(()=>({d:rnd(),a:rnd()*6.28,b:rnd()*6.28,r:rnd(),v:new T.Vector3(rnd()-.5,rnd()-.5,rnd()-.5).normalize()}));
// soft glow sprite
const GN=256,ga=new Uint16Array(GN*GN*4);for(let y=0;y<GN;y++)for(let x=0;x<GN;x++){const u=Math.hypot(x-127.5,y-127.5)/127.5,o=(y*GN+x)*4,a=u>=1?0:.9*Math.exp(-u*u*60)+.3*Math.exp(-u*u*9)*(1-u)**2,q=Math.sqrt(Math.min(u,1)),h=T.DataUtils.toHalfFloat;ga[o]=h(L(235,90,q)/255);ga[o+1]=h(L(255,225,u)/255);ga[o+2]=h(L(190,110,q)/255);ga[o+3]=h(a)}
const gtex=new T.DataTexture(ga,GN,GN,T.RGBAFormat,T.HalfFloatType);gtex.minFilter=gtex.magFilter=T.LinearFilter;gtex.needsUpdate=true;
const glow=new T.Sprite(new T.SpriteMaterial({map:gtex,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false}));sc.add(glow);
const haze=new T.Sprite(new T.SpriteMaterial({map:glow.material.map,color:'#1c7a45',blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false}));sc.add(haze);
const flare=new T.Sprite(new T.SpriteMaterial({map:glow.material.map,color:'#d8ffb0',blending:T.AdditiveBlending,depthWrite:false,depthTest:false,transparent:true,fog:false}));sc.add(flare);
const tc=document.createElement('canvas');tc.width=64;tc.height=512;{const g=tc.getContext('2d'),q=g.createLinearGradient(0,0,0,512);q.addColorStop(0,'rgba(226,255,150,1)');q.addColorStop(.25,'rgba(120,235,110,.55)');q.addColorStop(1,'rgba(40,160,80,0)');g.fillStyle=q;for(let x=0;x<64;x++){g.globalAlpha=Math.exp(-(((x-32)/11)**2));g.fillRect(x,0,1,512)}}
const trail=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(tc),transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,side:T.DoubleSide}));trail.rotation.x=-Math.PI/2;trail.renderOrder=3;sc.add(trail);
// dust
const N=2600,dp=new Float32Array(N*3);for(let i=0;i<N;i++){const a=rnd()*6.28,r=2.5+rnd()*34;dp[i*3]=Math.cos(a)*r;dp[i*3+1]=Math.sin(a)*r*.7;dp[i*3+2]=24-rnd()*170}
const dg=new T.BufferGeometry();dg.setAttribute('position',new T.BufferAttribute(dp,3));const dust=new T.Points(dg,new T.PointsMaterial({size:.11,map:gtex,color:'#b9e8a0',transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false}));sc.add(dust);
// text planes
const text=(s,px,h,col='#f3f1ea',wt=500)=>{const c=document.createElement('canvas'),g=c.getContext('2d'),f=`${wt} ${px}px Geist`;g.font=f;g.letterSpacing=`${-px*.045}px`;c.width=Math.ceil(g.measureText(s).width)+px*.3;c.height=px*1.35;g.font=f;g.letterSpacing=`${-px*.045}px`;g.fillStyle=col;g.textBaseline='middle';g.fillText(s,px*.12,c.height/2);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const m=new T.Mesh(new T.PlaneGeometry(h*c.width/c.height,h),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,fog:false}));sc.add(m);return m};
const ld=u=>new Promise(r=>new T.TextureLoader().load(u,t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=16;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;r(t)}));
const CZ=-34,CW=13,CH=CW*310/2700;let card,cardGlow,t1,t2,t3,scr=[],comp,floor;
// button centre inside the row image: x 1225/1350, y .5
const BX=(((1979-1807.5+1)/1353)*-1+.5)*CW+0,BTN=new T.Vector3(0,0,CZ);
window.ready=async()=>{await document.fonts.load('500 100px Geist');await document.fonts.ready;
 t1=text('Introducing',150,1.15);t2=text('Nisha opened your proposal 3 times.',170,1.12);t3=text('And said nothing.',170,1.12,'#d7f95c');
 card=new T.Mesh(new T.PlaneGeometry(CW,CH),new T.MeshBasicMaterial({map:await ld('a/row.png'),transparent:true,fog:false}));sc.add(card);
 const names=['home2','leads','projects','documents','chats'],tx=[];for(const n of names)tx.push(await ld(`a/${n}.png`));
 // avenue of screens
 const put=(k,x,y,z,w,ry)=>{const h=w*.625,g=new T.PlaneGeometry(w,h);[1,-1].forEach(s=>{const m=new T.Mesh(g,new T.MeshBasicMaterial({map:tx[k],transparent:true,side:T.DoubleSide,depthWrite:s>0}));m.position.set(x,s>0?y+h/2:-(y+h/2)-2*7+0,z);m.scale.y=s;m.rotation.y=ry;m.renderOrder=s>0?2:0;m.userData={s,z,y:m.position.y};sc.add(m);scr.push(m)})};
 const F=-7;const rows=[[0,-17,-66,20,.72],[1,17,-70,20,-.72],[2,-19.5,-90,24,.66],[3,19.5,-95,24,-.66],[4,-22,-119,28,.6],[2,22,-125,28,-.6],[1,-25,-152,34,.55],[4,25,-158,34,-.55]];rows.forEach(([k,x,z,w,ry])=>put(k,x,F+.25,z,w,ry));put(0,0,F+1.5,-186,46,0);
 scr.forEach(m=>{const h=m.geometry.parameters.height;const top=m.position;if(m.userData.s<0){const y=F+.25+(m.geometry.parameters.width==46?1.25:0)+h/2;top.y=2*F-y}m.userData.y0=m.position.y});
 // floor: thin dark glass over the mirrored copies
 floor=new T.Mesh(new T.PlaneGeometry(300,260),new T.MeshBasicMaterial({color:'#020503',transparent:true,opacity:.8,depthWrite:false}));floor.rotation.x=-Math.PI/2;floor.position.set(0,F,-150);floor.renderOrder=1;sc.add(floor);
 const rt=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,samples:4});comp=new EffectComposer(R,rt);comp.addPass(new RenderPass(sc,cam));comp.addPass(new UnrealBloomPass(new T.Vector2(W/2,H/2),.16,.55,.98));comp.addPass(new OutputPass());seek(0);seek(9)};
const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),SV=new T.Vector3();
const spark=t=>new T.Vector3(L(-7.5,0,io(t/1.55))+Math.sin(t*2.6)*.5*(1-io(t/1.55)),L(-2.4,0,io(t/1.55))+Math.sin(t*3.3)*.9*(1-io(t/1.55)),L(-14,0,io(t/1.6)));
window.seek=t=>{
 // ---- camera
 const dive=io((t-4.45)/1.55),go=inn((t-7.95)/.85);
 let x=L(-13,-4.6,ex(t/3.6)*.86+.14*cl(t/4.6)),y=L(-4.5,-1.7,ex(t/3.6)),z=L(23.5,20.2,io(t/4.8)),lx=0,ly=0,lz=0,roll=0;
 const cz=CZ+15.6;z=L(z,cz-.55*cl((t-6)/2),dive);x=L(x,P[IDOT].x*.0,dive);y=L(y,.55,dive);roll=Math.sin(dive*Math.PI)*.09;
 lz=L(0,CZ,dive);ly=L(ly,.55,dive);
 const b=window.BXY;const zz=L(z,CZ-.4,go);let X=L(x,b[0],io((t-7.85)/.8)),Y=L(y,b[1],io((t-7.85)/.8));
 if(t<8.8){cam.position.set(X,Y,zz);V.set(L(lx,b[0],io((t-7.8)/.8)),L(ly,b[1],io((t-7.8)/.8)),zz-20>lz?lz:zz-20);cam.up.set(Math.sin(roll),Math.cos(roll),0);cam.lookAt(V)}
 else{const k=(t-8.8)/1.6,d=ex(k*1.15);cam.position.set(L(b[0],0,io(k*1.6)),L(b[1],1.2,io(k)),L(CZ-.4,-55.5,d)-k*1.2);cam.up.set(Math.sin(-.05*(1-d)),1,0);cam.lookAt(L(b[0]*.6,0,io(k*1.4)),L(b[1],-.9,io(k)),-150)}
 cam.updateMatrixWorld();
 // ---- spark and cubes
 const sp=spark(t),born=t>=1.55;let boost=1;
 P.forEach((p,i)=>{const n=RN[i],k=ex((t-1.55-n.d*.28)/.62),s=born?1:0;V.copy(p);
  if(t<3.2){const a=1-k;V.set(p.x*k+n.v.x*7*Math.sin(k*3.14)*.55,p.y*k+n.v.y*5*Math.sin(k*3.14)*.55,n.v.z*9*Math.sin(k*3.14)*.6)}
  E.set(n.a*(1-k)*1.6,n.b*(1-k)*1.6,0);let sz=s*L(.15,1,cl(k*1.5));
  if(t>4.5&&i!=IDOT){const q=inn((t-4.5-n.d*.12)/1.15);V.x+=n.v.x*9*q+Math.sign(p.x||1)*2.6*q;V.y+=n.v.y*7*q+(p.y>=0?1.6:-1.6)*q;V.z+=(n.v.z*6+3)*q;E.set(n.a*q*2,n.b*q*2,q*2);if(t>6.6)sz=0}
  if(i==IDOT){const q=io((t-4.55)/1.32);V.lerp(new T.Vector3(b[0],b[1],CZ+.2),q);E.set(q*6.283,q*6.283,0);sz*=1+q*1.1;if(t>5.89)sz=0;boost=q}
  Q.setFromEuler(E);SV.setScalar(Math.max(sz,1e-5));M.compose(V,Q,SV);cube.setMatrixAt(i,M);if(i==IDOT&&t>4.55&&t<6.6)sp.copy(V)});cube.instanceMatrix.needsUpdate=true;
 cube.material.emissiveIntensity=.05+.9*Math.exp(-Math.max(0,t-2.3)*4.5)*(t>=1.55?1:0);
 sweep.position.set(L(-11,11,cl((t-2.7)/1.5)),1.4,2.6);sweep.intensity=t>2.7&&t<4.2?20*Math.sin(cl((t-2.7)/1.5)*3.14):0;
 // glow follows the light
 glow.position.copy(sp);let gs=0,go2=0;
 if(t<1.55){gs=L(7,11,io(t/1.55))*(1+.12*Math.sin(t*17));go2=cl(t/.35)}
 else if(t<4.55){const q=ex((t-1.55)/.5);gs=L(16,30,q);go2=.8*(1-q)}
 else if(t<5.9){gs=L(1,5.5,io((t-4.55)/1.3));go2=io((t-4.55)/.5)}
 else{const q=ex((t-5.9)/.6);glow.position.set(b[0],b[1],CZ+.3);gs=L(8,26,q);go2=.7*(1-q)}
 glow.scale.setScalar(Math.max(gs,.001));glow.material.opacity=go2;
 dust.material.opacity=.55*cl(t/1.2);haze.position.set(0,t<6?-3:2,t<5.9?L(-16,CZ-14,dive):t<8.8?CZ-14:-185);haze.scale.set(t<8.8?70:260,t<8.8?34:120,1);haze.material.color.set(t<8.8?'#1c7a45':'#2aa35c');haze.material.opacity=t<8.8?.42*io((t-.5)/2):io((t-8.7)/.7);
 // ---- words and card
 const fade=(m,a)=>{m.material.opacity=a;m.visible=a>.002};
 {const k=ex((t-2.4)/.6);fade(t1,cl((t-2.4)/.22)*(1-cl((t-4.45)/.25)));t1.position.set(0,2.75-.35*(1-k),0)}
 const c=ex((t-5.88)/.55);card.visible=t>5.88&&t<8.8;const wx=L(.12,1,c);card.scale.set(wx,L(.6,1,ex((t-5.88)/.3)),1);card.position.set(b[0]*(1-wx),b[1],CZ);
 const kl=1-cl((t-7.95)/.3);
 {const k=ex((t-6.05)/.55);fade(t2,cl((t-6.05)/.2)*kl);t2.position.set(0,2.62-.3*(1-k),CZ+.01)}
 {const k=ex((t-7.08)/.5);fade(t3,cl((t-7.08)/.14)*kl);t3.position.set(0,-1.85+.3*(1-k),CZ+.01)}
 // ---- the app world wakes up from near to far
 const on=t>8.3;scr.forEach(m=>{m.visible=on;if(!on)return;const far=(-m.userData.z-66)/120,k=ex((t-8.72-far*.62)/.55),u=m.userData;const fl=1.02*k*(1+.18*Math.exp(-Math.max(0,t-9.5)*6)*(t>9.5?1:0));m.material.color.setScalar(fl);const h=(1-k)*3;m.position.y=u.y0-(u.s>0?h:-h)});floor.visible=on;
 // streak through the first light, then the nudge we just sent
 {const a=t<1.55?.75*cl(t/.3):t<2.3?.9*(1-ex((t-1.55)/.6)):0;flare.position.copy(glow.position);flare.scale.set(t<1.55?L(16,30,io(t/1.55)):46,.34,1);flare.material.opacity=a}
 const u=io((t-8.86)/1.7),fz=L(-44,-176,u);trail.visible=t>8.86;const len=Math.min(60,-44-fz+.01);trail.scale.set(1.9,Math.max(len,.01),1);trail.position.set(0,-6.9,fz+len/2);trail.material.opacity=.95*cl((t-8.86)/.2);
 if(t>8.86){glow.position.set(0,-5.9,fz);glow.scale.setScalar(9);glow.material.opacity=cl((t-8.86)/.2);flare.position.copy(glow.position);flare.scale.set(26,.4,1);flare.material.opacity=.8*cl((t-8.86)/.2)}
 comp.render()};
const _r=window.ready;window.BXY=[0,0];window.ready=async()=>{await _r0()};
const _r0=async()=>{/* centre of the real Nudge button in the crop */const px=(1759-628+580-0),cx=0;window.BXY=[((580+1269-628)/1350-.5)*CW,0];await _r()};
