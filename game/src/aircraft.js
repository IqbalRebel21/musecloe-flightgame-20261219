// Flight model + shaded aircraft painters (chase rear-quarter, hangar side profile).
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
function poly(c,pts,fill){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.fillStyle=fill;c.fill();}
function ell(c,x,y,rx,ry,fill,rot=0){c.beginPath();c.ellipse(x,y,rx,ry,rot,0,6.29);c.fillStyle=fill;c.fill();}
// Detailed rear-quarter chase aircraft. s = half wingspan px. Bank via roll.
export function drawChase(c,cx,cy,s,ac,roll,pitch,t,thr){
 c.save();c.translate(cx,cy+Math.sin(t*2.1)*3);c.rotate(roll*.82);c.scale(1,.6-pitch*.1); // rear-view foreshortening
 const W=ac.wing,B=ac.body,T=ac.trim,jet=ac.kind==='jet',glider=ac.kind==='glider';
 const span=s*(glider?1.25:1),sweep=jet?.34:.1;
 // contrails / wingtip vortices
 c.strokeStyle='rgba(255,255,255,.32)';c.lineWidth=3;c.lineCap='round';
 for(const d of[-1,1]){c.beginPath();c.moveTo(d*span*.97,s*.12);c.quadraticCurveTo(d*span,s*.34,d*span*.94,s*.55);c.stroke();}
 // tailplane (near camera, below fuselage tail)
 for(const d of[-1,1]){poly(c,[[d*s*.04,s*.44],[d*s*.52,s*.58],[d*s*.54,s*.68],[d*s*.05,s*.58]],shade(W,.82));
  poly(c,[[d*s*.04,s*.44],[d*s*.52,s*.58],[d*s*.52,s*.63],[d*s*.05,s*.53]],shade(W,1.1));}
 // wings: underside shadow, top surface gradient, leading-edge thickness, aileron line
 for(const d of[-1,1]){
  const tipY=s*(.1-sweep),rootY=-s*.02; // tips swept back + dihedral taper
  poly(c,[[d*s*.07,rootY+s*.15],[d*span,tipY+s*.045],[d*span,tipY+s*.11],[d*s*.07,rootY+s*.22]],shade(W,.48)); // thickness/shadow
  const g=c.createLinearGradient(0,-s*.2,0,s*.25);g.addColorStop(0,shade(W,1.22));g.addColorStop(.6,W);g.addColorStop(1,shade(W,.72));
  poly(c,[[d*s*.06,rootY-s*.15],[d*span,tipY-s*.05],[d*span,tipY+s*.05],[d*s*.07,rootY+s*.16]],g);
  poly(c,[[d*s*.06,rootY-s*.15],[d*span,tipY-s*.05],[d*span,tipY-s*.015],[d*s*.06,rootY-s*.08]],shade(W,1.35)); // leading edge light
  poly(c,[[d*span*.9,tipY-s*.035],[d*span,tipY-s*.05],[d*span,tipY+s*.05],[d*span*.9,tipY+s*.045]],shade(T,1.1)); // tip cap
  c.strokeStyle='rgba(0,0,0,.28)';c.lineWidth=2;c.beginPath();
  c.moveTo(d*s*.3,rootY+s*.1);c.lineTo(d*span*.92,tipY+s*.07);c.stroke(); // aileron hinge
  c.beginPath();c.moveTo(d*s*.55,rootY-s*.02);c.lineTo(d*s*.55,rootY+s*.11);c.stroke(); // panel line
  ell(c,d*span*.99,tipY,s*.028,s*.045,d<0?'#ff2a2a':'#2aff6a'); // nav light
  c.globalAlpha=.3;ell(c,d*span*.99,tipY,s*.06,s*.09,d<0?'#ff2a2a':'#2aff6a');c.globalAlpha=1;
  if(ac.kind==='twin'){ // engine nacelle + prop disc on wing
   ell(c,d*s*.46,-s*.05,s*.09,s*.16,shade(B,.85));
   c.strokeStyle='rgba(20,20,24,.45)';c.lineWidth=3;c.beginPath();c.ellipse(d*s*.46,-s*.2,s*.15,s*.045,0,0,6.29);c.stroke();}
 }
 if(ac.kind==='biplane'){for(const d of[-1,1]){ // upper wing + struts
   poly(c,[[d*s*.05,-s*.34],[d*span*.86,-s*.4],[d*span*.86,-s*.3],[d*s*.05,-s*.22]],shade(W,1.05));
   c.strokeStyle=shade(T,1);c.lineWidth=3;for(const f of[.3,.62]){c.beginPath();c.moveTo(d*s*f,-s*.3);c.lineTo(d*s*f,-s*.02);c.stroke();}}}
 if(ac.kind==='float'){for(const d of[-1,1]){poly(c,[[d*s*.2,s*.3],[d*s*.3,s*.3],[d*s*.3,s*.62],[d*s*.18,s*.6]],shade(T,1.1));
   c.strokeStyle=T;c.lineWidth=4;c.beginPath();c.moveTo(d*s*.24,s*.32);c.lineTo(d*s*.1,s*.08);c.stroke();}}
 // fuselage: tapered, vertical gradient, spine highlight, cheatline
 const fg=c.createLinearGradient(-s*.17,0,s*.17,0);
 fg.addColorStop(0,shade(B,.55));fg.addColorStop(.38,shade(B,1.18));fg.addColorStop(.62,B);fg.addColorStop(1,shade(B,.45));
 c.beginPath();c.moveTo(0,-s*.46);
 c.bezierCurveTo(s*.19,-s*.4,s*.21,-s*.12,s*.16,s*.16);
 c.bezierCurveTo(s*.12,s*.4,s*.06,s*.53,0,s*.56);
 c.bezierCurveTo(-s*.06,s*.53,-s*.12,s*.4,-s*.16,s*.16);
 c.bezierCurveTo(-s*.21,-s*.12,-s*.19,-s*.4,0,-s*.46);c.fillStyle=fg;c.fill();
 c.strokeStyle=shade(T,1);c.lineWidth=s*.035;c.beginPath();c.moveTo(-s*.12,s*.05);c.quadraticCurveTo(0,s*.16,s*.12,s*.05);c.stroke(); // cheatline band
 // canopy with glass gradient + highlight
 const cg=c.createLinearGradient(-s*.09,-s*.5,s*.09,-s*.1);
 cg.addColorStop(0,'#bfe6f5');cg.addColorStop(.45,'#2a6a96');cg.addColorStop(1,'#10283e');
 ell(c,0,-s*.16,s*.1,s*.16,cg);
 ell(c,-s*.04,-s*.23,s*.03,s*.07,'rgba(255,255,255,.75)',.25);
 c.strokeStyle='rgba(10,16,24,.6)';c.lineWidth=2;c.beginPath();c.ellipse(0,-s*.16,s*.1,s*.16,0,0,6.29);c.stroke();
 c.strokeStyle='rgba(10,16,24,.45)';c.beginPath();c.moveTo(-s*.095,-s*.16);c.lineTo(s*.095,-s*.16);c.stroke(); // canopy frame
 // vertical fin at tail (near), with trim stripe + rudder line
 poly(c,[[-s*.028,s*.3],[s*.028,s*.3],[s*.05,s*.66],[-s*.05,s*.66]],shade(B,.8));
 poly(c,[[-s*.05,s*.6],[s*.05,s*.6],[s*.052,s*.66],[-s*.052,s*.66]],T);
 ell(c,0,s*.68,s*.03,s*.03,'#ffffff'); // tail strobe
 // nose: prop blur disc in correct plane (wide shallow ellipse at far end) or jet exhaust
 if(jet){const eg=c.createRadialGradient(0,s*.56,2,0,s*.56,s*.18);
   eg.addColorStop(0,'rgba(255,220,150,.95)');eg.addColorStop(.5,`rgba(255,140,40,${.35+thr*.4})`);eg.addColorStop(1,'rgba(255,100,20,0)');
   ell(c,0,s*.58,s*.12,s*.16,eg);ell(c,0,s*.54,s*.07,s*.07,'#2a2f38');}
 else if(!glider){c.save();c.translate(0,-s*.48);c.scale(1,1.55); // undo foreshorten: prop disc faces camera, near-circular
   c.fillStyle='rgba(18,20,26,.10)';c.beginPath();c.ellipse(0,0,s*.3,s*.3,0,0,6.29);c.fill();
   c.strokeStyle='rgba(18,20,26,.5)';c.lineWidth=3;c.beginPath();c.ellipse(0,0,s*.3,s*.3,0,0,6.29);c.stroke();
   c.strokeStyle='rgba(255,220,120,.6)';c.lineWidth=2.4;c.beginPath();c.ellipse(0,0,s*.3,s*.3,0,Math.PI*.1,Math.PI*.7);c.stroke();
   for(const a of[.5,2.6,4.7]){c.strokeStyle='rgba(20,24,32,.55)';c.lineWidth=s*.035;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a+t*9)*s*.28,Math.sin(a+t*9)*s*.28);c.stroke();}
   ell(c,0,0,s*.045,s*.045,shade(T,1.2));c.restore();}
 c.restore();
}
// Hangar side-profile icon, fully inside a w×h box.
export function drawIcon(c,x,y,w,h,ac){
 c.save();c.translate(x+w/2,y+h/2);const s=Math.min(w/2.35,h/1.35);
 const B=ac.body,W=ac.wing,T=ac.trim;
 if(ac.kind==='float'){for(const dy of[s*.42]){poly(c,[[-s*.8,dy],[s*.75,dy],[s*.95,dy+s*.14],[-s*.6,dy+s*.14]],shade(T,1.15));
   c.strokeStyle=T;c.lineWidth=3;c.beginPath();c.moveTo(-s*.3,s*.18);c.lineTo(-s*.35,dy);c.moveTo(s*.35,s*.18);c.lineTo(s*.3,dy);c.stroke();}}
 // tail fin + tailplane
 poly(c,[[-s*.95,-s*.02],[-s*.78,-s*.72],[-s*.46,-s*.68],[-s*.52,s*.02]],shade(W,.95));
 poly(c,[[-s*.78,-s*.72],[-s*.46,-s*.68],[-s*.5,-s*.5],[-s*.7,-s*.52]],shade(T,1.1));
 poly(c,[[-s*1.0,s*.08],[-s*.55,-s*.02],[-s*.5,s*.16],[-s*.92,s*.2]],shade(W,.75));
 // fuselage gradient (deep body, tapered tail, rounded nose)
 const g=c.createLinearGradient(0,-s*.4,0,s*.42);g.addColorStop(0,shade(B,1.28));g.addColorStop(.5,B);g.addColorStop(1,shade(B,.5));
 c.beginPath();c.moveTo(-s*1.04,-s*.04);c.quadraticCurveTo(-s*.45,-s*.34,s*.3,-s*.3);
 c.quadraticCurveTo(s*.92,-s*.26,s*1.06,s*.02);c.quadraticCurveTo(s*.94,s*.3,s*.3,s*.38);
 c.quadraticCurveTo(-s*.5,s*.4,-s*1.04,s*.14);c.closePath();c.fillStyle=g;c.fill();
 c.strokeStyle=T;c.lineWidth=s*.08;c.beginPath();c.moveTo(-s*.88,s*.16);c.quadraticCurveTo(0,s*.3,s*.92,s*.12);c.stroke();
 for(let i=0;i<3;i++)ell(c,s*(.52+i*.17),-s*.1,s*.055,s*.07,'#dceef6'); // cabin windows
 // canopy bubble
 const cg=c.createLinearGradient(0,-s*.62,0,-s*.1);cg.addColorStop(0,'#cfeef8');cg.addColorStop(1,'#1c4a6e');
 c.beginPath();c.ellipse(s*.02,-s*.32,s*.29,s*.23,-.06,Math.PI,0);c.closePath();c.fillStyle=cg;c.fill();
 c.strokeStyle='rgba(10,16,24,.5)';c.lineWidth=2;c.beginPath();
 c.ellipse(s*.02,-s*.32,s*.29,s*.23,-.06,Math.PI,0);c.stroke();
 ell(c,-s*.1,-s*.45,s*.11,s*.045,'rgba(255,255,255,.85)',-.2);
 // wing(s)
 if(ac.kind==='biplane'){poly(c,[[-s*.25,-s*.62],[s*.55,-s*.66],[s*.6,-s*.5],[-s*.2,-s*.46]],shade(W,1.1));
   c.strokeStyle=T;c.lineWidth=3;for(const fx of[-.1,.35]){c.beginPath();c.moveTo(s*fx,-s*.5);c.lineTo(s*fx,s*.3);c.stroke();}}
 const sweep=ac.kind==='jet'?.3:.05,span=ac.kind==='glider'?.8:.64;
 poly(c,[[-s*.28,s*.1],[s*(sweep-.62),s*span],[s*(sweep-.2),s*span],[s*.38,s*.04]],shade(W,.92));
 poly(c,[[-s*.28,s*.1],[s*(sweep-.62),s*span],[s*(sweep-.48),s*span],[s*.02,s*.06]],shade(W,1.2));
 c.strokeStyle='rgba(0,0,0,.3)';c.lineWidth=2;c.beginPath();
 c.moveTo(-s*.05,s*.22);c.lineTo(s*(sweep-.42),s*(span-.05));c.stroke();
 if(ac.kind==='twin')ell(c,s*.55,s*.28,s*.22,s*.13,shade(B,.8));
 // nose prop disc (vertical plane) / jet intake
 if(ac.kind==='jet'){ell(c,s*1.0,s*.02,s*.09,s*.16,'#141a22');}
 else if(ac.kind!=='glider'){c.fillStyle='rgba(20,22,28,.28)';c.beginPath();c.ellipse(s*1.12,0,s*.07,s*.52,0,0,6.29);c.fill();
   ell(c,s*1.06,0,s*.09,s*.09,shade(T,1.2));}
 ell(c,-s*.98,-s*.55,s*.045,s*.045,'#ff4040');
 c.restore();
}
export {shade};
