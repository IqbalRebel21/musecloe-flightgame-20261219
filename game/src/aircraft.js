// Flight model + shaded aircraft painters (pseudo-3D rear-quarter chase, hangar side profile).
import {groundH,stripBase} from './world.js';
import {STRIPS} from './data.js';
export function newPlane(ac,strip=0){const s=STRIPS[strip];
 return{x:s.x-Math.sin(s.hdg*Math.PI/180)*s.len*.32,z:s.z-Math.cos(s.hdg*Math.PI/180)*s.len*.32,
  y:stripBase(strip)+3,hdg:s.hdg*Math.PI/180,pitch:0,roll:0,speed:0,thr:0,gear:1,flap:0,
  fuel:100,hull:ac.hull,ground:1,vs:0,smoke:0};}
export function stepPlane(p,ac,inp,dt,sky){
 const gust=sky.rain?Math.sin(performance.now()*.0013)*.12:0;
 p.thr=Math.max(0,Math.min(1,p.thr+inp.thr*dt*.55));
 if(p.fuel<=0)p.thr=0;
 p.fuel=Math.max(0,p.fuel-p.thr*ac.fuel*dt*.16);
 const targetPitch=inp.pitch*.42, targetRoll=inp.roll*.95+gust;
 p.pitch+=(targetPitch-p.pitch)*Math.min(1,dt*3.2);
 p.roll+=(targetRoll-p.roll)*Math.min(1,dt*3.6);
 const stall=p.speed<ac.stall&&!p.ground;
 if(stall)p.pitch-=dt*.55;
 if(!p.ground)p.hdg+=Math.sin(p.roll)*ac.turn*dt*.62*(140/Math.max(90,p.speed));
 const drag=(p.gear?.14:0)+(p.flap?.1:0)+Math.abs(p.roll)*.05;
 const accel=(p.thr*ac.cruise*(1-drag)-p.speed)*.24-Math.sin(p.pitch)*42-(p.ground?9:0);
 p.speed=Math.max(0,p.speed+accel*dt);
 if(inp.brake&&p.ground)p.speed=Math.max(0,p.speed-70*dt);
 const v=p.speed/3.6;
 p.x+=Math.sin(p.hdg)*Math.cos(p.pitch)*v*dt;
 p.z+=Math.cos(p.hdg)*Math.cos(p.pitch)*v*dt;
 p.vs=Math.sin(p.pitch)*v-(stall?9:0);
 p.y+=p.vs*dt;
 const gh=Math.max(groundH(p.x,p.z),0),floor=gh+3;
 let landed=null;
 if(p.y<=floor){
  if(!p.ground){const onStrip=STRIPS.findIndex((s,i)=>Math.hypot(p.x-s.x,p.z-s.z)<s.len*.55&&Math.abs(p.y-stripBase(i))<26);
   const water=groundH(p.x,p.z)<0;
   if((onStrip>=0&&p.gear)||(water&&ac.kind==='float'))landed={strip:onStrip,water,vs:p.vs,speed:p.speed};
   else if(p.vs<-13||p.speed>ac.cruise*.75){p.hull-=34;landed={crash:1,vs:p.vs};}
   else{p.hull-=12;landed={rough:1,vs:p.vs};}}
  p.y=floor;p.ground=1;if(p.pitch<0)p.pitch=0;
  if(p.speed>ac.stall*1.12&&p.pitch>.1)p.ground=0;
 }else if(p.y>floor+2)p.ground=0;
 if(p.y>1500){p.y=1500;p.pitch=Math.min(p.pitch,0);}
 p.smoke=p.hull<45?1:0;
 return{stall,landed};
}
function shade(hex,f){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;
 r=Math.min(255,r*f)|0;g=Math.min(255,g*f)|0;b=Math.min(255,b*f)|0;return`rgb(${r},${g},${b})`;}
function mixc(a,b,t){const pa=parseInt(a.slice(1),16),pb=parseInt(b.slice(1),16);
 const r=((pa>>16)+(((pb>>16)-(pa>>16))*t))|0,g=((pa>>8&255)+(((pb>>8&255)-(pa>>8&255))*t))|0,
       bl=((pa&255)+(((pb&255)-(pa&255))*t))|0;return`rgb(${r},${g},${bl})`;}
function poly(c,pts,fill){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.fillStyle=fill;c.fill();}
function ell(c,x,y,rx,ry,fill,rot=0){c.beginPath();c.ellipse(x,y,rx,ry,rot,0,6.29);c.fillStyle=fill;c.fill();}

// Pseudo-3D chase aircraft: camera rear-right-above, so fuselage side, spine,
// dihedral wing and tail all read in perspective. s = nominal half-span px.
// Model axes: x right wing, y up, z forward (nose +z). Parts painter-sorted by depth.
export function drawChase(c,cx,cy,s,ac,roll,pitch,t,thr){
 const jet=ac.kind==='jet',glider=ac.kind==='glider',bi=ac.kind==='biplane',
       twin=ac.kind==='twin',flt=ac.kind==='float';
 const B=ac.body,W=ac.wing,T=ac.trim;
 const A=.60,E=.33,cA=Math.cos(A),sA=Math.sin(A),cE=Math.cos(E),sE=Math.sin(E);
 const k=s/5.0,bob=Math.sin(t*2.1)*3;
 const cr=Math.cos(roll*.72),sr=Math.sin(roll*.72);
 const P=(x,y,z)=>{const x1=x*cA+z*sA,z1=-x*sA+z*cA;
  const yu=y*cE+z1*sE,dep=z1*cE-y*sE,f=1/(1+dep*.052);
  const dx=x1*k*f,dy=(-yu*k+pitch*s*.14)*f;
  return[cx+dx*cr-dy*sr,cy+bob+dx*sr+dy*cr,dep];};
 const parts=[];
 const add=(dep,fn)=>parts.push({dep,fn});
 const poly3=(pts,fill,depBias=0)=>{const q=pts.map(p=>P(p[0],p[1],p[2]));
  add(q.reduce((a,p)=>a+p[2],0)/q.length+depBias,()=>poly(c,q,fill));return q;};
 const line3=(a,b,col,w,depBias=0)=>{const qa=P(a[0],a[1],a[2]),qb=P(b[0],b[1],b[2]);
  add((qa[2]+qb[2])/2+depBias,()=>{c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';
   c.beginPath();c.moveTo(qa[0],qa[1]);c.lineTo(qb[0],qb[1]);c.stroke();});};
 // lofted tube along z: sections [z,radius,yOff], angular shading, optional cheatline band
 const loft=(secs,col,opts={})=>{const N=opts.n||14,xo=opts.x||0;
  for(let i=0;i<secs.length-1;i++)for(let j=0;j<N;j++){
   const th0=j/N*6.283,th1=(j+1)/N*6.283,thm=(th0+th1)/2;
   const pt=(sec,th)=>[xo+Math.cos(th)*sec[1]*(opts.flat||.94),sec[2]+Math.sin(th)*sec[1],sec[0]];
   const lit=.52+.62*Math.max(0,Math.cos(thm)*.45+Math.sin(thm)*.85);
   let fill=shade(col,lit);
   if(opts.cheat&&Math.cos(thm)>.25&&Math.sin(thm)>-.42&&Math.sin(thm)<-.08)
    fill=shade(opts.cheat,lit*1.05);
   if(opts.belly&&Math.sin(thm)<-.55)fill=shade(opts.belly,lit);
   poly3([pt(secs[i],th0),pt(secs[i],th1),pt(secs[i+1],th1),pt(secs[i+1],th0)],fill);}};
 // ---- wing builder (one side d=-1 far / +1 near) ----
 const HS=glider?6.6:jet?4.7:bi?4.7:5.1;
 const wingY=flt?.62:bi?-.12:jet?-.18:-.02, dih=glider?.95:.52;
 const sweep=jet?1.75:glider?.35:.55, tipChord=jet?.85:glider?.55:.95, rootChord=jet?2.3:1.85;
 const wing=(d,y0,span,le0,chord0,chord1,sw,col)=>{
  const tipY=y0+dih*(span/HS),tipLE=le0-sw;
  const rLE=[d*.3,y0,le0],rTE=[d*.3,y0,le0-chord0],
        tLE=[d*span,tipY,tipLE],tTE=[d*span,tipY,tipLE-chord1];
  const th=.09; // slab thickness
  poly3([[rLE[0],rLE[1]-th,rLE[2]],[tLE[0],tLE[1]-th,tLE[2]],[tTE[0],tTE[1]-th,tTE[2]],[rTE[0],rTE[1]-th,rTE[2]]],shade(col,.42)); // underside
  poly3([rLE,tLE,[tLE[0],tLE[1]-th,tLE[2]],[rLE[0],rLE[1]-th,rLE[2]]],shade(col,1.3)); // leading edge
  for(let i=0;i<4;i++){const f0=i/4,f1=(i+1)/4; // top, spanwise shading strips
   const ip=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
   poly3([ip(rLE,tLE,f0),ip(rLE,tLE,f1),ip(rTE,tTE,f1),ip(rTE,tTE,f0)],
    shade(col,(d>0?1.08:.95)-i*.07));}
  // tip cap in trim
  const f=.9,ix=(a,b)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
  poly3([ix(rLE,tLE),tLE,tTE,ix(rTE,tTE)],shade(T,1.05),-.02);
  // aileron hinge + panel lines on top
  const at=(fx,fz)=>{const le=[rLE[0]+(tLE[0]-rLE[0])*fx,rLE[1]+(tLE[1]-rLE[1])*fx,rLE[2]+(tLE[2]-rLE[2])*fx];
   const te=[rTE[0]+(tTE[0]-rTE[0])*fx,rTE[1]+(tTE[1]-rTE[1])*fx,rTE[2]+(tTE[2]-rTE[2])*fx];
   return[le[0]+(te[0]-le[0])*fz,le[1]+(te[1]-le[1])*fz+.012,le[2]+(te[2]-le[2])*fz];};
  line3(at(.45,.74),at(.97,.74),'rgba(0,0,0,.30)',2,-.03);
  line3(at(.42,.06),at(.42,.94),'rgba(0,0,0,.20)',1.6,-.03);
  line3(at(.68,.06),at(.68,.94),'rgba(0,0,0,.20)',1.6,-.03);
  line3(at(.06,.5),at(.9,.5),'rgba(255,255,255,.14)',2.4,-.03); // spar highlight
  return{tip:[d*span,tipY,(tipLE+tipLE-chord1)/2],at};};
 const wFar=wing(-1,wingY,HS,1.05,rootChord,tipChord,sweep,W);
 const wNear=wing(1,wingY,HS,1.05,rootChord,tipChord,sweep,W);
 if(bi){ // upper wing + struts + wires
  wing(-1,1.18,4.55,1.3,1.55,.85,.4,W);wing(1,1.18,4.55,1.3,1.55,.85,.4,W);
  for(const d of[-1,1])for(const fx of[1.5,3.1]){
   line3([d*fx,-.02,.75],[d*fx,1.22,.95],shade(T,1),3.4,-.04);
   line3([d*fx,-.02,-.35],[d*fx,1.22,-.15],shade(T,1),3.4,-.04);
   line3([d*fx,-.02,.75],[d*fx,1.22,-.15],'rgba(20,20,26,.4)',1.2,-.04);}
  line3([-.3,.5,1.1],[-.3,1.2,1.15],shade(T,1),3.4,-.04);
  line3([.3,.5,1.1],[.3,1.2,1.15],shade(T,1),3.4,-.04);}
 // roundel on near wing top
 {const q=P(...wNear.at(.62,.48)),q2=P(...wNear.at(.78,.48));
  const ang=Math.atan2(q2[1]-q[1],q2[0]-q[0]),r=s*.085;
  add(q[2]-.06,()=>{ell(c,q[0],q[1],r,r*.52,'#f2ede2',ang);
   ell(c,q[0],q[1],r*.68,r*.35,shade(T,1.1),ang);
   ell(c,q[0],q[1],r*.36,r*.19,'#c63a2e',ang);});}
 // ---- tailplane + fin ----
 const tailY=glider?1.42:.3;
 for(const d of[-1,1]){
  poly3([[d*.12,tailY,-2.35],[d*1.95,tailY+.16,-2.75],[d*1.95,tailY+.16,-3.45],[d*.12,tailY,-3.4]],shade(W,d>0?1:.88));
  poly3([[d*1.62,tailY+.13,-2.68],[d*1.95,tailY+.16,-2.75],[d*1.95,tailY+.16,-3.45],[d*1.62,tailY+.13,-3.42]],shade(T,1.05),-.02);
  line3([d*.4,tailY+.03,-3.18],[d*1.9,tailY+.17,-3.28],'rgba(0,0,0,.3)',1.8,-.03);}
 const finH=jet?1.75:glider?1.5:1.5;
 poly3([[.07,.2,-3.42],[.07,finH,-3.32],[.07,finH-.08,-2.5],[.07,.42,-1.85]],shade(B,.62)); // fin far face
 poly3([[0,.2,-3.42],[0,finH,-3.32],[0,finH-.08,-2.5],[0,.42,-1.85]],shade(B,1.02),-.05); // fin near face
 poly3([[0,finH-.42,-3.36],[0,finH,-3.32],[0,finH-.08,-2.5],[0,finH-.5,-2.56]],shade(T,1.12),-.07); // fin tip band
 line3([0,finH-.15,-3.05],[0,.35,-3.12],'rgba(0,0,0,.32)',2,-.08); // rudder hinge
 // ---- fuselage loft ----
 const fr=glider?.78:twin||flt?1.14:jet?.88:1;
 const secs=(jet?
  [[-3.45,.3,.12],[-2.7,.44,.1],[-1.6,.55,.05],[-.3,.6,0],[1,.58,0],[2,.5,-.02],[2.9,.36,-.03],[3.6,.16,-.03],[4.05,.03,-.03]]:
  [[-3.4,.15,.2],[-2.65,.33,.13],[-1.6,.5,.06],[-.4,.58,0],[.8,.6,0],[1.8,.57,-.01],[2.6,.5,-.02],[3.2,.39,-.02],[3.62,.2,-.02]])
  .map(([z,r,y])=>[z,r*fr,y]);
 loft(secs,B,{cheat:T,belly:shade(B,.72)==='#000000'?B:B});
 // panel rings on camera side
 for(const z of[-2.3,-1.25,-.1,1.1,2.25]){const sec=secs.reduce((a,b2)=>Math.abs(b2[0]-z)<Math.abs(a[0]-z)?b2:a);
  const pts=[];for(let j=0;j<=10;j++){const th=-1.15+j/10*3.1;
   pts.push(P(Math.cos(th)*sec[1]*.95,sec[2]+Math.sin(th)*sec[1]*1.005,z));}
  add(P(0,0,z)[2]-.09,()=>{c.strokeStyle='rgba(10,14,20,.20)';c.lineWidth=1.6;c.beginPath();
   pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();});}
 // spine highlight + exhaust stacks
 line3([.18,.52*fr,-1.9],[.16,.55*fr,2.2],'rgba(255,255,255,.35)',3,-.09);
 if(!jet&&!glider)for(const dz of[0,.22])line3([.5*fr,-.28,2.75-dz],[.62*fr,-.42,2.45-dz],'#3a3f46',4,-.09);
 // cabin windows (twin / float / mailplane-style bodies)
 if(twin||flt){for(let i=0;i<5;i++){const z=.1+i*.48,q=P(.55*fr,.22,z);
   add(q[2]-.1,()=>{ell(c,q[0],q[1],s*.026,s*.034,'#dceef6',-.5);
    ell(c,q[0],q[1],s*.026,s*.034,'rgba(20,40,60,.0)',-.5);});}}
 // registration along rear fuselage
 {const a=P(.4*fr,.3,-2.75),b=P(.52*fr,.26,-1.55);
  const ang=Math.atan2(b[1]-a[1],b[0]-a[0]);
  add(a[2]-.1,()=>{c.save();c.translate((a[0]+b[0])/2,(a[1]+b[1])/2);c.rotate(ang);
   c.font=`800 ${Math.max(9,s*.062)}px system-ui`;c.textAlign='center';
   c.fillStyle=shade(T,1.15);c.globalAlpha=.9;c.fillText('PK-SKY',0,0);c.restore();c.globalAlpha=1;});}
 // ---- canopy / cockpit ----
 if(bi){const q=P(0,.58,.55);
  add(q[2]-.12,()=>{ell(c,q[0],q[1],s*.075,s*.05,'#141a22',-.35);
   ell(c,q[0]+s*.01,q[1]-s*.045,s*.04,s*.045,'#e8dcc0'); // pilot helmet
   ell(c,q[0]+s*.045,q[1]-s*.03,s*.035,s*.05,'rgba(190,230,245,.85)',-.4);});} // windscreen
 else{const cz=jet?[.1,2.8]:glider?[.4,2.7]:twin||flt?[1.5,2.85]:[.35,2.55];
  const csegs=[];for(let i=0;i<=5;i++){const f=i/5;
   csegs.push([cz[0]+(cz[1]-cz[0])*f,Math.sin(Math.PI*Math.min(1,.1+f*.9))*.42*fr,.46*fr]);}
  // glass dome: upper-half loft with blue shading
  for(let i=0;i<csegs.length-1;i++)for(let j=0;j<8;j++){
   const th0=j/8*Math.PI,th1=(j+1)/8*Math.PI,thm=(th0+th1)/2;
   const pt=(sec,th)=>[Math.cos(th)*sec[1]*.92,sec[2]+Math.sin(th)*sec[1]*.95,sec[0]];
   const lit=.35+.75*Math.max(0,Math.cos(thm)*.4+Math.sin(thm)*.9);
   poly3([pt(csegs[i],th0),pt(csegs[i],th1),pt(csegs[i+1],th1),pt(csegs[i+1],th0)],
    mixc('#10283e','#bfe6f5',Math.min(1,lit)),-.06);}
  line3([.1,.72*fr,cz[0]+.25],[.08,.7*fr,cz[1]-.3],'rgba(255,255,255,.8)',3.2,-.14); // glass streak
  line3([0,.78*fr,(cz[0]+cz[1])/2],[0,.5*fr,(cz[0]+cz[1])/2],'rgba(10,16,24,.55)',2.4,-.14);} // frame
 // ---- nacelles / floats ----
 const propDisc=(x,y,z,r)=>{
  const ctr=P(x,y,z),pts=[];
  for(let i=0;i<=28;i++){const a=i/28*6.283;pts.push(P(x+Math.cos(a)*r,y+Math.sin(a)*r,z));}
  add(ctr[2]-.16,()=>{poly(c,pts,'rgba(16,20,28,.13)');
   c.strokeStyle='rgba(16,20,28,.55)';c.lineWidth=2.6;c.beginPath();
   pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.stroke();
   c.strokeStyle='rgba(255,214,110,.75)';c.lineWidth=2.2;c.beginPath(); // tip arc
   pts.slice(2,11).forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();
   for(const off of[0,Math.PI]){const a=t*38+off; // blurred blades
    const e=P(x+Math.cos(a)*r*.96,y+Math.sin(a)*r*.96,z);
    c.strokeStyle='rgba(22,26,34,.5)';c.lineWidth=s*.03;c.lineCap='round';
    c.beginPath();c.moveTo(ctr[0],ctr[1]);c.lineTo(e[0],e[1]);c.stroke();}
   ell(c,ctr[0],ctr[1],s*.045,s*.055,shade(T,1.25),-.6); // spinner
   ell(c,ctr[0]-s*.014,ctr[1]-s*.02,s*.016,s*.02,'rgba(255,255,255,.85)');});};
 if(twin)for(const d of[-1,1]){
  loft([[-1,.2,.02],[-.2,.36,.02],[.8,.38,.02],[1.45,.3,.02],[1.62,.12,.02]],B,{x:d*2.15,n:10});
  propDisc(d*2.15,.02,1.72,1.28);}
 if(flt)for(const d of[-1,1]){
  loft([[-1.7,.1,-1.3],[-.6,.27,-1.38],[.9,.29,-1.38],[2,.24,-1.3],[2.45,.08,-1.16]],T,{x:d*1.18,n:10});
  line3([d*1.18,-1.15,1.5],[d*.35,-.4,1.1],shade(T,.9),4,-.05);
  line3([d*1.18,-1.15,-.7],[d*.35,-.4,-.5],shade(T,.9),4,-.05);
  line3([d*1.18,-1.15,.4],[d*.4,-.45,.3],shade(T,.9),3.4,-.05);}
 // nose prop / jet exhaust
 if(jet){const q=P(0,.1,-3.5);
  add(q[2]-.18,()=>{const g=c.createRadialGradient(q[0],q[1],1,q[0],q[1],s*.3);
   g.addColorStop(0,'rgba(255,230,170,.95)');g.addColorStop(.35,`rgba(255,140,40,${.4+thr*.45})`);
   g.addColorStop(1,'rgba(255,90,20,0)');ell(c,q[0],q[1],s*.17,s*.13,g,-.6);
   ell(c,q[0],q[1],s*.055,s*.07,'#20242c',-.6);});}
 else if(!glider&&!twin)propDisc(0,-.02,3.72,1.62);
 // nav lights + strobes at tips
 for(const[w,col]of[[wFar,'#ff2a2a'],[wNear,'#2aff6a']]){const q=P(...w.tip);
  add(q[2]-.2,()=>{c.globalAlpha=.35;ell(c,q[0],q[1],s*.05,s*.05,col);c.globalAlpha=1;
   ell(c,q[0],q[1],s*.02,s*.02,col);ell(c,q[0],q[1],s*.009,s*.009,'#ffffff');});}
 {const q=P(0,finH,-3.3);add(q[2]-.2,()=>{ // tail strobe
   if(Math.sin(t*6)>0){c.globalAlpha=.5;ell(c,q[0],q[1],s*.045,s*.045,'#ffffff');c.globalAlpha=1;}
   ell(c,q[0],q[1],s*.016,s*.016,'#ffffff');});}
 // draw far -> near
 parts.sort((a,b)=>b.dep-a.dep).forEach(p=>p.fn());
 // wingtip contrails trailing toward viewer (screen space, fading)
 c.lineCap='round';
 for(const w of[wFar,wNear]){const q=P(...w.tip);
  for(let i=0;i<3;i++){c.strokeStyle=`rgba(255,255,255,${.22-i*.07})`;c.lineWidth=3-i*.8;
   c.beginPath();c.moveTo(q[0],q[1]);
   c.quadraticCurveTo(q[0]-s*.22,q[1]+s*.13+i*3,q[0]-s*.46,q[1]+s*.22+i*5);c.stroke();}}
 if(jet||thr>.72){const q=P(0,.05,-3.55); // exhaust / heat trail
  for(let i=0;i<3;i++){c.strokeStyle=`rgba(240,246,252,${.15-i*.05})`;c.lineWidth=4.4-i*1.2;
   c.beginPath();c.moveTo(q[0],q[1]);
   c.quadraticCurveTo(q[0]-s*.26,q[1]+s*.11+i*4,q[0]-s*.55,q[1]+s*.18+i*6);c.stroke();}}
}

// Hangar side-profile icon, fully inside a w×h box. Nose right.
export function drawIcon(c,x,y,w,h,ac){
 c.save();c.translate(x+w/2,y+h/2);const s=Math.min(w/2.45,h/1.28);
 const B=ac.body,W=ac.wing,T=ac.trim,jet=ac.kind==='jet',glider=ac.kind==='glider',
       bi=ac.kind==='biplane',twin=ac.kind==='twin',flt=ac.kind==='float';
 ell(c,0,s*.62,s*1.02,s*.09,'rgba(0,0,0,.35)'); // ground shadow
 if(flt){poly(c,[[-s*.95,s*.5],[s*.8,s*.5],[s*1.02,s*.63],[-s*.7,s*.63]],shade(T,1.15));
  poly(c,[[-s*.95,s*.5],[s*.8,s*.5],[s*.9,s*.56],[-s*.8,s*.56]],shade(T,1.4));
  c.strokeStyle=shade(T,.95);c.lineWidth=3.4;
  for(const fx of[-.45,.45]){c.beginPath();c.moveTo(s*fx,s*.14);c.lineTo(s*(fx-.06),s*.5);c.stroke();}}
 // far wing hint (behind fuselage)
 if(!bi)poly(c,[[s*.1,-s*.02],[-s*.5,-s*.34],[-s*.74,-s*.32],[-s*.16,s*.06]],shade(W,.55));
 // tail fin (swept) + tailplane
 poly(c,[[-s*1.02,s*.02],[-s*.86,-s*.58],[-s*.52,-s*.54],[-s*.58,s*.06]],shade(W,.95));
 poly(c,[[-s*.86,-s*.58],[-s*.52,-s*.54],[-s*.56,-s*.36],[-s*.76,-s*.38]],shade(T,1.12));
 c.strokeStyle='rgba(0,0,0,.3)';c.lineWidth=1.8;c.beginPath();
 c.moveTo(-s*.72,-s*.5);c.lineTo(-s*.74,s*.02);c.stroke(); // rudder hinge
 poly(c,[[-s*1.08,s*.1],[-s*.58,s*.02],[-s*.52,s*.15],[-s*.98,s*.2]],shade(W,.78));
 // fuselage: slim, tapered tail, rounded/pointed nose, vertical gradient
 const g=c.createLinearGradient(0,-s*.34,0,s*.36);
 g.addColorStop(0,shade(B,1.3));g.addColorStop(.45,B);g.addColorStop(1,shade(B,.48));
 c.beginPath();
 c.moveTo(-s*1.06,-s*.02);
 c.quadraticCurveTo(-s*.6,-s*.26,s*.05,-s*.27);
 if(jet){c.quadraticCurveTo(s*.75,-s*.24,s*1.14,-s*.02);c.quadraticCurveTo(s*.8,s*.2,s*.1,s*.28);}
 else{c.quadraticCurveTo(s*.85,-s*.25,s*1.05,-s*.03);c.quadraticCurveTo(s*1.08,s*.18,s*.55,s*.28);}
 c.quadraticCurveTo(-s*.4,s*.34,-s*1.02,s*.14);
 c.quadraticCurveTo(-s*1.1,s*.06,-s*1.06,-s*.02);c.closePath();c.fillStyle=g;c.fill();
 c.strokeStyle='rgba(8,14,22,.35)';c.lineWidth=1.6;c.stroke();
 // cheatline + belly shade + panel lines
 c.strokeStyle=shade(T,1.05);c.lineWidth=s*.075;c.beginPath();
 c.moveTo(-s*.95,s*.1);c.quadraticCurveTo(0,s*.22,s*.95,s*.06);c.stroke();
 c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=2.4;c.beginPath();
 c.moveTo(-s*.7,-s*.2);c.quadraticCurveTo(s*.1,-s*.3,s*.8,-s*.18);c.stroke(); // spine light
 c.strokeStyle='rgba(0,0,0,.18)';c.lineWidth=1.4;
 for(const fx of[-.55,-.1,.42]){c.beginPath();c.moveTo(s*fx,-s*.24);c.lineTo(s*fx,s*.26);c.stroke();}
 // windows / canopy per kind
 if(twin||flt){for(let i=0;i<5;i++)ell(c,s*(-.28+i*.19),-s*.1,s*.052,s*.068,'#dceef6');
  ell(c,s*.78,-s*.1,s*.09,s*.085,'#2a6a96');ell(c,s*.75,-s*.14,s*.04,s*.03,'rgba(255,255,255,.85)',-.3);}
 else if(bi){ell(c,-s*.05,-s*.27,s*.17,s*.09,'#141a22');
  ell(c,-s*.08,-s*.36,s*.085,s*.09,'#e8dcc0'); // pilot helmet
  ell(c,s*.16,-s*.3,s*.07,s*.11,'rgba(190,230,245,.9)',-.35);} // windscreen
 else{const cx0=jet?s*.18:s*.08,cw=jet?s*.52:glider?s*.5:s*.42;
  const cg=c.createLinearGradient(0,-s*.56,0,-s*.12);
  cg.addColorStop(0,'#cfeef8');cg.addColorStop(.5,'#3a7ca8');cg.addColorStop(1,'#16344e');
  c.beginPath();c.ellipse(cx0,-s*.24,cw,s*.24,-.04,Math.PI,0);c.closePath();c.fillStyle=cg;c.fill();
  c.strokeStyle='rgba(10,16,24,.55)';c.lineWidth=2;c.beginPath();
  c.ellipse(cx0,-s*.24,cw,s*.24,-.04,Math.PI,0);c.stroke();
  c.beginPath();c.moveTo(cx0+cw*.25,-s*.46);c.lineTo(cx0+cw*.25,-s*.24);c.stroke(); // frame
  ell(c,cx0-cw*.35,-s*.4,cw*.34,s*.05,'rgba(255,255,255,.85)',-.18);}
 // main wing (near side): tapered, shaded, aileron + roundel
 if(bi){poly(c,[[-s*.42,-s*.62],[s*.52,-s*.66],[s*.58,-s*.52],[-s*.36,-s*.47]],shade(W,1.08));
  poly(c,[[-s*.42,-s*.62],[s*.52,-s*.66],[s*.54,-s*.6],[-s*.4,-s*.56]],shade(W,1.32));
  poly(c,[[-s*.3,s*.16],[s*.48,s*.1],[s*.52,s*.24],[-s*.24,s*.3]],shade(W,.95));
  c.strokeStyle=shade(T,1);c.lineWidth=3;
  for(const fx of[-.22,.34]){c.beginPath();c.moveTo(s*fx,-s*.52);c.lineTo(s*fx,s*.14);c.stroke();}
  c.strokeStyle='rgba(20,20,26,.45)';c.lineWidth=1.2;
  c.beginPath();c.moveTo(-s*.22,-s*.52);c.lineTo(s*.34,s*.14);c.moveTo(s*.34,-s*.52);c.lineTo(-s*.22,s*.14);c.stroke();}
 else if(flt){poly(c,[[-s*.34,-s*.4],[s*.5,-s*.44],[s*.56,-s*.3],[-s*.28,-s*.26]],shade(W,1.05));
  poly(c,[[-s*.34,-s*.4],[s*.5,-s*.44],[s*.52,-s*.38],[-s*.32,-s*.34]],shade(W,1.3));
  c.strokeStyle=shade(T,.95);c.lineWidth=3.2;
  c.beginPath();c.moveTo(-s*.15,-s*.28);c.lineTo(-s*.05,s*.05);c.moveTo(s*.35,-s*.3);c.lineTo(s*.3,s*.02);c.stroke();}
 else{const tipX=jet?-s*.78:glider?-s*.92:-s*.62,tipY=jet?s*.5:glider?s*.42:s*.56;
  poly(c,[[s*.3,s*.02],[tipX,tipY],[tipX+s*.3,tipY+s*.02],[-s*.22,s*.14]],shade(W,.92));
  poly(c,[[s*.3,s*.02],[tipX,tipY],[tipX+s*.14,tipY+s*.01],[s*.02,s*.05]],shade(W,1.22));
  poly(c,[[tipX,tipY],[tipX+s*.3,tipY+s*.02],[tipX+s*.26,tipY+s*.07],[tipX+s*.02,tipY+s*.05]],shade(T,1.05));
  c.strokeStyle='rgba(0,0,0,.3)';c.lineWidth=1.8;c.beginPath();
  c.moveTo(s*.02,s*.16);c.lineTo(tipX+s*.2,tipY+s*.03);c.stroke(); // aileron
  ell(c,s*-.18,s*.3,s*.11,s*.075,'#f2ede2',.65);ell(c,s*-.18,s*.3,s*.07,s*.047,shade(T,1.1),.65);
  ell(c,s*-.18,s*.3,s*.037,s*.025,'#c63a2e',.65);} // roundel
 if(twin){ell(c,s*.42,s*.3,s*.3,s*.15,shade(B,.85),.25); // nacelle
  ell(c,s*.68,s*.22,s*.05,s*.3,'rgba(20,22,28,.35)');ell(c,s*.62,s*.24,s*.07,s*.07,shade(T,1.2));}
 // gear (landplanes) / skid (glider)
 if(!flt&&!glider){c.strokeStyle='#2a2f38';c.lineWidth=3.4;c.beginPath();
  c.moveTo(s*.28,s*.26);c.lineTo(s*.34,s*.52);c.stroke();
  ell(c,s*.36,s*.56,s*.09,s*.09,'#141a22');ell(c,s*.36,s*.56,s*.04,s*.04,'#c8d6e2');
  ell(c,-s*.88,s*.24,s*.05,s*.05,'#141a22');}
 if(glider){c.strokeStyle=shade(T,1);c.lineWidth=3.4;c.beginPath();
  c.moveTo(-s*.3,s*.4);c.lineTo(s*.5,s*.4);c.stroke();}
 // nose prop disc / jet intake+exhaust
 if(jet){ell(c,-s*1.08,s*.05,s*.06,s*.11,'#141a22');
  const eg=c.createRadialGradient(-s*1.14,s*.05,1,-s*1.14,s*.05,s*.2);
  eg.addColorStop(0,'rgba(255,190,90,.8)');eg.addColorStop(1,'rgba(255,120,30,0)');
  ell(c,-s*1.16,s*.05,s*.2,s*.11,eg);}
 else if(!glider&&!twin){c.fillStyle='rgba(20,22,28,.30)';
  c.beginPath();c.ellipse(s*1.13,-s*.02,s*.065,s*.5,0,0,6.29);c.fill();
  c.strokeStyle='rgba(20,22,28,.55)';c.lineWidth=2;c.beginPath();
  c.ellipse(s*1.13,-s*.02,s*.065,s*.5,0,0,6.29);c.stroke();
  c.strokeStyle='rgba(255,214,110,.8)';c.beginPath();
  c.ellipse(s*1.13,-s*.02,s*.065,s*.5,0,-.7,.7);c.stroke();
  ell(c,s*1.06,-s*.02,s*.085,s*.085,shade(T,1.25));
  ell(c,s*1.03,-s*.05,s*.03,s*.03,'rgba(255,255,255,.85)');}
 ell(c,-s*.8,-s*.52,s*.04,s*.04,'#ff4040'); // tail light
 c.restore();
}
export {shade};
