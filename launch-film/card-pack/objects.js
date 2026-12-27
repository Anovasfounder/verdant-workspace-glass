// The 3D object on each card, plus Lee for the front of the pack. render(name,yaw,pitch,o) returns a canvas with a clear background.
import * as T from 'three';import{RoomEnvironment}from'three/examples/jsm/environments/RoomEnvironment.js';import{RoundedBoxGeometry}from'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const N=680,r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(N,N,false);r.toneMapping=T.NoToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
const env=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.03).texture,cam=new T.PerspectiveCamera(26,1,.1,60);cam.position.set(0,0,13.4);
const M=(c,o={})=>new T.MeshPhysicalMaterial({color:c,roughness:.3,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:.42,...o});
const metal=(c)=>new T.MeshPhysicalMaterial({color:c,roughness:.2,metalness:1,envMapIntensity:1,clearcoat:.5});
const box=(w,h,d,rad,m,x=0,y=0,z=0)=>{const o=new T.Mesh(new RoundedBoxGeometry(w,h,d,5,rad),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;return o};
const ext=(sh,d,b,m,x=0,y=0,z=0)=>{const o=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:7,curveSegments:32}),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;return o};
const rrs=(w,h,q)=>{const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+q,y);s.lineTo(x+w-q,y);s.quadraticCurveTo(x+w,y,x+w,y+q);s.lineTo(x+w,y+h-q);s.quadraticCurveTo(x+w,y+h,x+w-q,y+h);s.lineTo(x+q,y+h);s.quadraticCurveTo(x,y+h,x,y+h-q);s.lineTo(x,y+q);s.quadraticCurveTo(x,y,x+q,y);return s};
const poly=p=>{const s=new T.Shape();p.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s};
const LIME='#D8FF4F',MINT='#5FEFA4',EM='#0E9F6E',INK='#0B1A12',VIO='#7A5CFF',W='#FFFFFF';
const O={};const G=n=>O[n]=new T.Group();
{ // a door standing open, light behind it
 const g=G('portal');const arch=(w,h)=>{const s=new T.Shape();s.moveTo(-w/2,-h/2);s.lineTo(w/2,-h/2);s.lineTo(w/2,h/2-w/2);s.absarc(0,h/2-w/2,w/2,0,Math.PI);s.lineTo(-w/2,-h/2);return s};
 const f=arch(3.1,4.4);f.holes.push(arch(2.2,3.7));f.holes[0]&&0;g.add(ext(f,.5,.12,M(W),0,.1,-.4));
 const glow=new T.Mesh(new T.ShapeGeometry(arch(2.3,3.8),32),new T.MeshBasicMaterial({color:'#E9FF8A',toneMapped:false}));glow.position.set(0,.08,-.32);g.add(glow);
 const dg=new T.Group();const d=ext(arch(2.06,3.56),.16,.07,M(LIME),1.03,0,0);dg.add(d);const k=new T.Mesh(new T.SphereGeometry(.17,32,24),metal('#FFC83D'));k.position.set(1.72,-.25,.36);dg.add(k);dg.add(box(.9,.12,.06,.03,M('#A9D92E'),1.03,.8,.27),box(.9,.12,.06,.03,M('#A9D92E'),1.03,.45,.27));dg.position.set(-1.05,.02,.12);dg.rotation.y=-.95;g.add(dg);g.userData.door=dg;
 g.add(box(3.9,.34,1.7,.15,M(MINT),0,-2.45,.3))}
{ // a signed proposal and the pen
 const g=G('paper');const p=(z,ro,c)=>{const b=box(2.9,3.8,.12,.055,M(c,{clearcoat:.4,roughness:.5}),0,0,z);b.rotation.z=ro;return b};g.add(p(-.34,.16,'#FFD98A'),p(-.17,.07,'#FFE9BE'),p(0,-.03,W));
 const l=(w,x,y,c,h=.17)=>{const b=box(w,h,.08,.04,M(c),x,y,.1);return b};const q=new T.Group();q.rotation.z=-.03;q.add(l(1.25,-.55,1.35,'#FF5C6C',.32),l(2.1,-.12,.75,'#D9DEE6'),l(2.1,-.12,.42,'#D9DEE6'),l(1.4,-.47,.09,'#D9DEE6'));
 const pts=[];for(let i=0;i<=60;i++){const a=i/60;pts.push(new T.Vector3(-1.05+a*1.75,-1.12+Math.sin(a*19)*.26*(1-a*.65),.13))}const sg=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),160,.05,10),M('#3B49FF'));sg.castShadow=true;q.add(sg);g.add(q);
 const pen=new T.Group();const cy=(a,b,h,m,y)=>{const c=new T.Mesh(new T.CylinderGeometry(a,b,h,40),m);c.position.y=y;c.castShadow=true;pen.add(c)};cy(.21,.21,1.9,M('#1B2A8F'),1.35);cy(.225,.225,.2,metal('#FFC83D'),.38);cy(.2,.05,.55,metal('#E8ECF2'),.02);cy(.21,.17,.16,metal('#FFC83D'),2.37);pen.position.set(.78,-1.12,.42);pen.rotation.set(.42,0,-.5);g.add(pen)}
{ // the seal of approval
 const g=G('seal');const s=new T.Shape(),n=14;for(let i=0;i<=280;i++){const a=i/280*Math.PI*2,R=1.86+.13*Math.cos(a*n);i?s.lineTo(Math.cos(a)*R,Math.sin(a)*R):s.moveTo(R,0)}
 const rb=(x,ro)=>{const b=ext(poly([[-.52,0],[.52,0],[.52,-2],[0,-1.6],[-.52,-2]]),.1,.05,M('#7A5CFF'),x,-1,-.35);b.rotation.z=ro;return b};g.add(rb(-.62,-.24),rb(.62,.24));
 g.add(ext(s,.34,.13,M(EM),0,.25,-.2));const ring=new T.Mesh(new T.TorusGeometry(1.4,.07,20,90),metal('#FFD75A'));ring.position.set(0,.25,.3);g.add(ring);
 g.add(ext(poly([[-.85,.08],[-.52,.42],[-.18,.08],[.6,.88],[.94,.54],[-.18,-.62]]),.26,.09,M(LIME),-.03,.14,.32))}
{ // two sealed messages and a padlock
 const g=G('chat');const bub=(w,h,c,x,y,z,s)=>{const q=new T.Group();q.add(ext(rrs(w,h,.55),.36,.13,M(c)));const t=ext(poly([[-.3,0],[.42,0],[-.42,-.62]]),.3,.1,M(c),s*(w/2-.7),-h/2+.02,.03);if(s>0)t.scale.x=-1;q.add(t);q.position.set(x,y,z);return q};
 const a=bub(3.1,1.75,W,-.4,1.05,-.5,-1);for(let i=0;i<3;i++){const d=new T.Mesh(new T.SphereGeometry(.17,28,20),M('#2F6BFF'));d.position.set(-.62+i*.62,0,.52);a.add(d)}g.add(a);
 const b=bub(2.7,1.6,LIME,.55,-1.05,0,1);g.add(b);const L=new T.Group();L.add(box(1.15,.92,.5,.16,metal('#FFC83D')));const sh=new T.Mesh(new T.TorusGeometry(.34,.095,18,40,Math.PI),metal('#E6EAF0'));sh.position.y=.5;L.add(sh);L.add(box(.16,.34,.1,.05,M(INK),0,-.02,.27));L.position.set(.5,-1.18,.78);g.add(L)}
{ // a bill and the rupee that pays it
 const g=G('bill');const p=[];const w=2.7,n=9;p.push([-w/2,2],[w/2,2],[w/2,-1.9]);for(let i=0;i<n;i++){p.push([w/2-(i+.5)*w/n,-2.15],[w/2-(i+1)*w/n,-1.9])}
 g.add(ext(poly(p),.14,.05,M(W,{clearcoat:.4,roughness:.5}),-.45,.1,-.3));const l=(ww,x,y,c,h=.17)=>g.add(box(ww,h,.08,.04,M(c),x,y,-.09));l(1.1,-1,1.6,'#FF7A3D',.32);[.95,.6,.25].forEach(y=>{l(1.25,-.95,y,'#D9DEE6');l(.5,.5,y,'#B9C2CF')});l(2.1,-.45,-.12,'#0E9F6E',.08);
 const c=new T.Group();const cy=(R,h,m,z)=>{const q=new T.Mesh(new T.CylinderGeometry(R,R,h,72),m);q.rotation.x=Math.PI/2;q.position.z=z;q.castShadow=q.receiveShadow=true;c.add(q)};cy(1.3,.3,metal('#F5A800'),0);const t=new T.Mesh(new T.TorusGeometry(1.2,.13,20,80),metal('#FFD75A'));t.position.z=.13;c.add(t);
 const m=metal('#FFE9A0'),z=.24;c.add(box(1,.17,.16,.05,m,0,.58,z),box(1,.17,.16,.05,m,0,.24,z));const pts=[];for(let i=0;i<=16;i++){const a=Math.PI/2-i/16*Math.PI;pts.push(new T.Vector3(-.06+Math.cos(a)*.38,.24+Math.sin(a)*.34,z))}pts.unshift(new T.Vector3(-.42,.58,z));pts.push(new T.Vector3(-.42,-.1,z));const tb=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),80,.085,12),m);tb.castShadow=true;c.add(tb);const dg=box(1.02,.17,.16,.05,m,-.02,-.44,z);dg.rotation.z=-.82;c.add(dg);c.position.set(.85,-.95,.5);c.rotation.y=-.25;g.add(c)}
{ // Lee, from cubes on his own grid
 const g=G('lee');const svg=await(await fetch('quicklee-icon.svg')).text();const P=[...svg.matchAll(/<path d="([^"]+)" fill="([^"]+)"/g)];const cells=[];const hex=c=>new T.Color(c);
 for(const[,d,f]of P)for(const m of d.matchAll(/M(-?\d+) (-?\d+)h(\d+)v?(\d+)?/g)){const[x,y,w,h]=m.slice(1).map(Number);for(let a=0;a<w;a+=10)for(let b=0;b<h;b+=10){const k=Math.min(1,Math.max(0,((x+a-10)*170+(y+b-10)*150)/51400));const c=f.startsWith('url')?(f.includes('t)')?hex('#E2FF7A').lerp(hex('#7FD65C'),k):hex('#7CF5B0').lerp(hex('#0E9F6E'),k)):hex(f);cells.push([x+a,y+b,c,f])}}
 // eyes, nose and tooth, on the same grid as the logo
 for(const[c,l]of[['#FFFFFF',[[20,70],[70,70],[20,80],[30,80],[70,80],[80,80],[50,100]]],['#06140C',[[30,70],[80,70],[50,90]]]])l.forEach(([x,y])=>cells.push([x,y,hex(c),c]));const s=.285,geo=new RoundedBoxGeometry(s*.985,s*.985,s*2.6,3,.055);const top=new Map;cells.forEach(c=>top.set(c[0]+','+c[1],c));
 for(const[x,y,c,f]of top.values()){const m=new T.Mesh(geo,M(c,{roughness:.32}));m.position.set((x-90)/10*s,-(y-80)/10*s,0);m.castShadow=m.receiveShadow=true;g.add(m)}
 // squeezed-shut eyes for the moment the pack rips: > <
 const e=new T.Group(),sk=hex('#4FD79A');for(const x of[20,70]){e.add(box(s*2.02,s*2.02,.08,.03,M(sk),(x+5-90)/10*s,-(75-80)/10*s,s*1.3));const d=x==20?1:-1;for(const v of[1,-1]){const b=box(s*1.25,s*.36,.09,.03,M('#06140C'),(x+5-90)/10*s,-(75-80)/10*s+v*s*.32,s*1.3+.07);b.rotation.z=-d*v*.55;e.add(b)}}e.visible=false;g.add(e);g.userData.shut=e}
const sc=new T.Scene();sc.environment=env;const key=new T.DirectionalLight('#fff',1.75);key.position.set(-4,7,8);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4});key.shadow.radius=5;key.shadow.bias=-.0006;key.shadow.normalBias=.02;sc.add(key);const rim=new T.DirectionalLight('#C9FFD9',.8);rim.position.set(6,2,-4);sc.add(rim);
const cache={};
window.OBJ={names:Object.keys(O),render(n,yaw,pitch,o={}){const g=O[n];if(g.userData.door)g.userData.door.rotation.y=-(o.open??.95);if(g.userData.shut)g.userData.shut.visible=!!o.shut;g.rotation.set(pitch,yaw,o.roll||0);sc.add(g);r.render(sc,cam);sc.remove(g);const c=cache[o.slot||n]||=Object.assign(document.createElement('canvas'),{width:N,height:N});const x=c.getContext('2d');x.clearRect(0,0,N,N);x.drawImage(r.domElement,0,0);return c}};
