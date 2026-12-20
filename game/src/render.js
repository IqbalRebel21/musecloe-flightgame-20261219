// Software-perspective renderer: sky, sea, patchwork terrain, towns, rings, strips.
import {groundH,TREES,PALMS,BUILDINGS,TURBINES,BOATS,LANTERNS,ROADS,BRIDGE,LIGHTHOUSE,rng} from './world.js';
import {STRIPS} from './data.js';
import {drawChase,shade} from './aircraft.js';
const CLOUDS=(()=>{const r=rng(99),o=[];for(let i=0;i<64;i++)o.push({x:(r()-.5)*11000,z:(r()-.5)*11000+800,y:640+r()*460,s:200+r()*460,seed:r()});return o;})();
const STARS=(()=>{const r=rng(5),o=[];for(let i=0;i<220;i++)o.push([r(),r()*.55,r()]);return o;})();
function rgb(col){if(col.startsWith('rgb'))return col.match(/\d+/g).map(Number);
 const n=parseInt(col.slice(1),16);return[n>>16,n>>8&255,n&255];}
function mix(a,b,t){const A=rgb(a),B=rgb(b);return`rgb(${A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(',')})`;}
function scaleCol(hex,f){const A=rgb(hex);return`rgb(${A.map(v=>Math.min(255,Math.round(v*f))).join(',')})`;}
export function makeCam(p,camera){
 const cp=p.pitch*.55,sh=Math.sin(p.hdg),ch=Math.cos(p.hdg);
 const f=[sh*Math.cos(cp),Math.sin(cp),ch*Math.cos(cp)];
 let r=[ch,0,-sh],u=[f[1]*r[2]-f[2]*r[1],f[2]*r[0]-f[0]*r[2],f[0]*r[1]-f[1]*r[0]];
 const roll=camera==='cockpit'?p.roll*.75:p.roll*.45,cr=Math.cos(roll),sr=Math.sin(roll);
 const r2=r.map((v,i)=>v*cr+u[i]*sr),u2=u.map((v,i)=>u[i]*cr-r[i]*sr);r=r2;u=u2;
 const back=camera==='cockpit'?0:95,up=camera==='cockpit'?4:26;
 return{pos:[p.x-f[0]*back,p.y-f[1]*back+up,p.z-f[2]*back],f,r,u};
}
export function projector(cam,W,H){
 const focal=H*1.05,cx=W/2,cy=H*.46;
 return(x,y,z)=>{const dx=x-cam.pos[0],dy=y-cam.pos[1],dz=z-cam.pos[2];
  const px=dx*cam.r[0]+dy*cam.r[1]+dz*cam.r[2],py=dx*cam.u[0]+dy*cam.u[1]+dz*cam.u[2],
        pz=dx*cam.f[0]+dy*cam.f[1]+dz*cam.f[2];
  if(pz<2)return null;return{x:cx+px/pz*focal,y:cy-py/pz*focal,z:pz,s:focal/pz};};
}
function poly(c,pts,fill){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.fillStyle=fill;c.fill();}
const FIELDS=['#69a83e','#7fbc4a','#a8c256','#d9c25e','#4e9440','#8fbf5a','#c2a84e','#5da24a'];
function hash2(x,z){return Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1;}
function terrainCol(x,z,h,slope,sky){
 let col;
 if(h<-14){ // open sea: depth gradient + per-cell shimmer
  const sh=hash2(Math.floor(x/105),Math.floor(z/105));
  col=mix(sky.sea,sky.sea2,Math.max(0,Math.min(.55,(h+90)/130))*.7+sh*.16);}
 else if(h<0)col=mix(sky.sea2,'#8fe0d2',.5+h/28); // reef shallows
 else if(h<4)col=mix('#e8d49a','#f6e8bc',hash2(Math.floor(x/105),Math.floor(z/105))*.6); // sand
 else if(Math.hypot(x+2800,z-3800)<620)col=h>330?'#4a3a36':'#5d4a3a'; // volcano rock
 else if(h>390)col='#eef2f2';else if(h>250)col=mix('#8a7a68','#a89a86',(h-250)/140);
 else if(Math.hypot(x-650,z-500)<700)col=mix('#9aa08e','#b0b49c',hash2(Math.floor(x/210),Math.floor(z/210))*.7); // city ground
 else if(h<95){const id=hash2(Math.floor(x/430),Math.floor(z/430));
   col=FIELDS[Math.floor(id*FIELDS.length)];
   col=mix(col.startsWith('#')?col:'#69a83e','#3d7a44',Math.max(0,(h-55)/90));}
 else col=mix('#4c8a3e','#2e6b3a',Math.min(1,(h-95)/160));
 const light=(.74+slope*.38)*(sky.night?.44:.55+sky.amb*.55);
 return scaleCol(col,Math.min(1.28,light));
}
const cloudSprites={};
function cloudSprite(sky){ // one soft cloud sprite per sky palette, cached
 if(cloudSprites[sky.name])return cloudSprites[sky.name];
 const base=sky.night?'44,62,98':sky.rain?'92,106,116':sky.amb<.9?'196,150,150':'150,178,206';
 const mid=sky.night?'84,106,148':sky.rain?'148,162,170':sky.amb<.9?'240,196,178':'224,238,250';
 const top=sky.night?'140,162,202':sky.amb<.9?'255,232,214':'255,255,255';
 const cv=document.createElement('canvas');cv.width=380;cv.height=210;
 const g=cv.getContext('2d'),cx=190,cy=100,w=300,hgt=108;
 const puffs=[[-.36,.10,.30],[-.14,-.06,.40],[.12,-.12,.44],[.38,.04,.30],[0,.14,.48],[-.24,.16,.34],[.26,.16,.34]];
 for(const[ox,oy,rr]of puffs){const px=cx+ox*w,py=cy+oy*hgt+hgt*.30,pr=rr*w;
  const rg=g.createRadialGradient(px,py-pr*.3,pr*.1,px,py,pr);
  rg.addColorStop(0,`rgba(${base},.82)`);rg.addColorStop(1,`rgba(${base},0)`);
  g.fillStyle=rg;g.beginPath();g.ellipse(px,py,pr,pr*.62,0,0,6.29);g.fill();}
 for(const[ox,oy,rr]of puffs){const px=cx+ox*w,py=cy+oy*hgt,pr=rr*w;
  const rg=g.createRadialGradient(px-pr*.18,py-pr*.42,pr*.08,px,py,pr);
  rg.addColorStop(0,`rgba(${top},.95)`);rg.addColorStop(.55,`rgba(${mid},.88)`);rg.addColorStop(1,`rgba(${mid},0)`);
  g.fillStyle=rg;g.beginPath();g.ellipse(px,py,pr,pr*.66,0,0,6.29);g.fill();}
 cloudSprites[sky.name]=cv;return cv;}
let vigCache=null;
export function render(c,W,H,st){
 const{p,ac,sky,t}=st,cam=makeCam(p,st.camera),P=projector(cam,W,H);
 // sky
 const g=c.createLinearGradient(0,0,0,H*.72);g.addColorStop(0,sky.top);g.addColorStop(.55,sky.mid);g.addColorStop(1,sky.hor);
 c.fillStyle=g;c.fillRect(0,0,W,H);
 if(sky.night){for(const[sx,sy,tw]of STARS){c.globalAlpha=.35+.65*Math.abs(Math.sin(t*1.5+tw*9));c.fillStyle='#fff';c.fillRect(sx*W,sy*H,2,2);}c.globalAlpha=1;}
 if(sky.aurora){for(let i=0;i<3;i++){c.beginPath();c.moveTo(0,H*(.1+i*.07));
   for(let x=0;x<=W;x+=40)c.lineTo(x,H*(.1+i*.07)+Math.sin(x*.006+t*.4+i*2)*26);
   c.lineTo(W,H*(.2+i*.07));c.lineTo(0,H*(.24+i*.07));c.closePath();
   c.fillStyle=`rgba(70,255,180,${.13-i*.03})`;c.fill();}}
 const sunX=sky.sun[0]*W,sunY=sky.sun[1]*H;
 const sg=c.createRadialGradient(sunX,sunY,4,sunX,sunY,sky.night?150:300);
 sg.addColorStop(0,sky.sunCol);sg.addColorStop(.14,sky.night?'rgba(244,236,210,.45)':'rgba(255,240,180,.6)');
 sg.addColorStop(.45,sky.night?'rgba(200,210,240,.14)':'rgba(255,230,160,.18)');sg.addColorStop(1,'rgba(255,240,180,0)');
 c.fillStyle=sg;c.fillRect(sunX-320,sunY-320,640,640);
 if(sky.night){ // moon halo rings
  for(const[rr,al]of[[52,.20],[78,.10]]){c.strokeStyle=`rgba(230,235,250,${al})`;c.lineWidth=7;
   c.beginPath();c.arc(sunX,sunY,rr,0,6.29);c.stroke();}}
 else{ // subtle lens ghosts toward centre
  for(const[f,rr,al]of[[.34,26,.10],[.55,15,.13],[.78,40,.07]]){
   const gx=sunX+(W/2-sunX)*f,gy=sunY+(H*.46-sunY)*f;
   c.strokeStyle=`rgba(255,244,200,${al})`;c.lineWidth=2.4;
   c.beginPath();c.arc(gx,gy,rr,0,6.29);c.stroke();}}
 c.beginPath();c.arc(sunX,sunY,sky.night?26:32,0,6.29);c.fillStyle=sky.sunCol;c.fill();
 if(sky.night){ // full moon + craters
  c.fillStyle='rgba(190,185,165,.8)';for(const[dx,dy,r]of[[8,6,5],[14,-8,4],[2,14,3]]){c.beginPath();c.arc(sunX+dx,sunY+dy,r,0,6.29);c.fill();}}
 // distant sea with depth gradient + sun glitter
 const seaG=c.createLinearGradient(0,H*.44,0,H);
 seaG.addColorStop(0,mix(sky.sea2,sky.hor,.35));seaG.addColorStop(.25,sky.sea2);seaG.addColorStop(1,sky.sea);
 poly(c,[[0,H*.44],[W,H*.44],[W,H],[0,H]],seaG);
 if(!sky.night){const gl=c.createLinearGradient(sunX-130,0,sunX+130,0);
  gl.addColorStop(0,'rgba(255,240,190,0)');gl.addColorStop(.5,'rgba(255,240,190,.20)');gl.addColorStop(1,'rgba(255,240,190,0)');
  c.fillStyle=gl;c.fillRect(sunX-130,H*.45,260,H*.3);}
 // soft volumetric clouds: pre-rendered sprite per sky (lit tops, shaded base, no hard edge)
 const clouds=CLOUDS.map(cl=>({cl,q:P(cl.x,cl.y,cl.z)})).filter(o=>o.q&&o.q.z<9500).sort((a,b)=>b.q.z-a.q.z);
 const sprite=cloudSprite(sky);
 for(const{cl,q}of clouds){const w=Math.min(320,cl.s*q.s*1.3);if(w<24||q.x<-w||q.x>W+w||q.y>H*.47)continue;
  c.globalAlpha=Math.max(.3,Math.min(.9,1.05-q.z/9000));
  c.drawImage(sprite,q.x-w/2,q.y-w*.21,w,w*.42);}
 c.globalAlpha=1;
 // terrain mesh
 const cell=105,half=3450,cx0=Math.round((p.x+Math.sin(p.hdg)*1100)/cell)*cell,cz0=Math.round((p.z+Math.cos(p.hdg)*1100)/cell)*cell;
 const quads=[];
 for(let gx=cx0-half;gx<cx0+half;gx+=cell)for(let gz=cz0-half;gz<cz0+half;gz+=cell){
  const x=gx+cell/2,z=gz+cell/2,dc=Math.hypot(x-p.x,z-p.z);if(dc>5400)continue;
  const corners=[[gx,gz],[gx+cell,gz],[gx+cell,gz+cell],[gx,gz+cell]].map(([x2,z2])=>[x2,Math.max(groundH(x2,z2),-4),z2]);
  const hAvg=corners.reduce((a,k)=>a+k[1],0)/4;
  const slope=Math.max(-.7,Math.min(.7,((corners[1][1]-corners[0][1])+(corners[2][1]-corners[3][1]))/cell*.8));
  const pts=corners.map(k=>P(k[0],k[1],k[2]));if(pts.some(q=>!q))continue;
  quads.push({pts,z:pts.reduce((a,q)=>a+q.z,0)/4,col:terrainCol(x,z,hAvg,slope,sky),h:hAvg,x,z:z});}
 quads.sort((a,b)=>b.z-a.z);
 for(const q of quads){poly(c,q.pts.map(s=>[s.x,s.y]),q.col);
  const qh=hash2(Math.floor(q.x/cell),Math.floor(q.z/cell));
  if(q.h>-3&&q.h<5&&q.z<2300){ // coastline foam
   c.strokeStyle=`rgba(255,255,255,${.35+.3*Math.abs(Math.sin(t*1.4+qh*9))})`;c.lineWidth=2;
   c.beginPath();q.pts.forEach((s,i)=>i?c.lineTo(s.x,s.y):c.moveTo(s.x,s.y));c.closePath();c.stroke();}
  else if(q.h>=5&&q.h<95&&q.z<1550){ // crop rows + hedgerow on fields
   c.strokeStyle='rgba(40,70,30,.10)';c.lineWidth=1.2;
   for(const f of[.28,.52,.76]){c.beginPath();
    c.moveTo(q.pts[0].x+(q.pts[3].x-q.pts[0].x)*f,q.pts[0].y+(q.pts[3].y-q.pts[0].y)*f);
    c.lineTo(q.pts[1].x+(q.pts[2].x-q.pts[1].x)*f,q.pts[1].y+(q.pts[2].y-q.pts[1].y)*f);c.stroke();}
   c.strokeStyle='rgba(34,84,40,.14)';c.lineWidth=1.6;c.beginPath();
   q.pts.forEach((s,i)=>i?c.lineTo(s.x,s.y):c.moveTo(s.x,s.y));c.closePath();c.stroke();}
  else if(q.h>=95&&q.h<280&&q.z<1400&&qh>.35){ // forest canopy speckle
   c.fillStyle=sky.night?'rgba(16,44,28,.5)':'rgba(24,74,36,.42)';
   for(let i=0;i<4;i++){const fx=hash2(q.x+i*7,q.z),fy=hash2(q.x,q.z+i*13);
    const px=q.pts[0].x+(q.pts[1].x-q.pts[0].x)*fx+(q.pts[3].x-q.pts[0].x)*fy*.7;
    const py=q.pts[0].y+(q.pts[1].y-q.pts[0].y)*fx+(q.pts[3].y-q.pts[0].y)*fy*.7;
    c.beginPath();c.arc(px,py,2.6,0,6.29);c.fill();}}
  else if(q.h<=-3&&q.z<2600&&qh>.68){ // water sparkle dash
   const cxq=q.pts.reduce((a,s)=>a+s.x,0)/4,cyq=q.pts.reduce((a,s)=>a+s.y,0)/4;
   c.strokeStyle=sky.night?'rgba(190,215,245,.35)':'rgba(255,255,255,.22)';c.lineWidth=1.4;
   c.beginPath();c.moveTo(cxq-7-qh*8,cyq);c.lineTo(cxq+5+qh*8,cyq);c.stroke();}
  if(q.z>2400){c.globalAlpha=Math.min(.66,(q.z-2400)/3200);
   poly(c,q.pts.map(s=>[s.x,s.y]),sky.hor);c.globalAlpha=1;}}
 // horizon haze layers
 for(const[yy,hh,al]of[[H*.40,H*.10,.16],[H*.45,H*.07,.22]]){
  const hg=c.createLinearGradient(0,yy,0,yy+hh);
  hg.addColorStop(0,`rgba(255,255,255,0)`);hg.addColorStop(.5,sky.hor);hg.addColorStop(1,`rgba(255,255,255,0)`);
  c.globalAlpha=al;c.fillStyle=hg;c.fillRect(0,yy,W,hh);c.globalAlpha=1;}
 // roads
 for(const road of ROADS){for(let i=0;i<road.length-1;i++){
   const[a,b]=[road[i],road[i+1]],steps=14;let prev=null;
   for(let k=0;k<=steps;k++){const x=a[0]+(b[0]-a[0])*k/steps,z=a[1]+(b[1]-a[1])*k/steps;
    const q=P(x,Math.max(groundH(x,z),1)+2,z);
    if(q&&prev){c.strokeStyle=sky.night?'#3c4656':'#565b62';c.lineWidth=Math.max(1.5,10*q.s);c.lineCap='round';
     c.beginPath();c.moveTo(prev.x,prev.y);c.lineTo(q.x,q.y);c.stroke();
     c.strokeStyle=sky.night?'rgba(255,220,140,.9)':'rgba(255,255,255,.75)';c.lineWidth=Math.max(.7,1.6*q.s);
     c.setLineDash([8*q.s+2,10*q.s+2]);c.beginPath();c.moveTo(prev.x,prev.y);c.lineTo(q.x,q.y);c.stroke();c.setLineDash([]);
     if(sky.night&&k%2===0){const lg=c.createRadialGradient(q.x,q.y,0,q.x,q.y,Math.max(4,15*q.s));
      lg.addColorStop(0,'rgba(255,205,120,.75)');lg.addColorStop(1,'rgba(255,180,80,0)');
      c.fillStyle=lg;c.beginPath();c.arc(q.x,q.y,Math.max(4,15*q.s),0,6.29);c.fill();}}
    prev=q;}}}
 // bridge
 {const a=P(BRIDGE.x1,26,BRIDGE.z1),b=P(BRIDGE.x2,26,BRIDGE.z2);
  if(a&&b){c.strokeStyle='#7a8894';c.lineWidth=Math.max(2,14*a.s);c.beginPath();c.moveTo(a.x,a.y);
   c.quadraticCurveTo((a.x+b.x)/2,Math.min(a.y,b.y)-30*a.s,b.x,b.y);c.stroke();
   c.strokeStyle='rgba(230,240,248,.85)';c.lineWidth=Math.max(1,2*a.s);
   for(let k=0;k<=8;k++){const f=k/8,x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f-Math.sin(f*Math.PI)*30*a.s;
    c.beginPath();c.moveTo(x,y);c.lineTo(x,y-46*a.s*Math.sin(f*Math.PI)-8*a.s);c.stroke();
    if(sky.night){c.fillStyle='#ffd98a';c.beginPath();c.arc(x,y-4,Math.max(1.5,3*a.s),0,6.29);c.fill();}}}}
 // runways
 for(let i=0;i<STRIPS.length;i++)drawStrip(c,P,STRIPS[i],i,sky,t);
 // volcano lava + smoke
 {const crater=P(-2800,groundH(-2800,3800)+6,3800);
  if(crater){const r=Math.min(52,Math.max(3,120*crater.s));const lg=c.createRadialGradient(crater.x,crater.y,1,crater.x,crater.y,r);
   lg.addColorStop(0,'rgba(255,200,80,.95)');lg.addColorStop(.4,'rgba(255,90,20,.75)');lg.addColorStop(1,'rgba(255,60,10,0)');
   c.fillStyle=lg;c.beginPath();c.ellipse(crater.x,crater.y,r,r*.34,0,0,6.29);c.fill();
   for(let k=0;k<7;k++){const f=((t*.07+k/7)%1),q=P(-2800+f*260,groundH(-2800,3800)+60+f*430,3800+f*90);
    if(q){c.globalAlpha=.17*(1-f);c.fillStyle=sky.night?'#8a94a8':'#e8ecee';
     c.beginPath();c.ellipse(q.x,q.y,(60+f*190)*q.s,(36+f*90)*q.s,0,0,6.29);c.fill();c.globalAlpha=1;}}}}
 // scenery objects far -> near
 const objs=[];
 const add=(x,z,fn)=>{const d=Math.hypot(x-p.x,z-p.z);if(d<3400)objs.push({d,fn});};
 for(const b of BUILDINGS)add(b.x,b.z,()=>drawBuilding(c,P,b,sky));
 for(const tr of TREES)add(tr.x,tr.z,()=>drawTree(c,P,tr,sky));
 for(const tr of PALMS)add(tr.x,tr.z,()=>drawPalm(c,P,tr,sky));
 for(const tb of TURBINES)add(tb.x,tb.z,()=>drawTurbine(c,P,tb,t,sky));
 for(const bt of BOATS)add(bt.x,bt.z,()=>drawBoat(c,P,bt,sky));
 if(sky.night)for(const l of LANTERNS)add(l.x,l.z,()=>{const q=P(l.x,l.h+16,l.z);if(!q)return;
   const r=Math.min(4.5,Math.max(1.6,6*q.s)),lg=c.createRadialGradient(q.x,q.y,0,q.x,q.y,r*2.6);
   lg.addColorStop(0,'rgba(255,190,90,.95)');lg.addColorStop(1,'rgba(255,160,60,0)');
   c.fillStyle=lg;c.beginPath();c.arc(q.x,q.y,r*2.6,0,6.29);c.fill();});
 objs.sort((a,b)=>b.d-a.d).forEach(o=>o.fn());
 // lighthouse + beam
 drawLighthouse(c,P,sky,t);
 // night city glow
 if(sky.night){const q=P(650,120,500);if(q){const r=900*q.s,lg=c.createRadialGradient(q.x,q.y,0,q.x,q.y,r);
  lg.addColorStop(0,'rgba(255,190,100,.30)');lg.addColorStop(1,'rgba(255,170,80,0)');
  c.fillStyle=lg;c.beginPath();c.ellipse(q.x,q.y,r,r*.42,0,0,6.29);c.fill();}}
 // goal rings chain / pads
 let target=null;
 st.goals.forEach((goal,i)=>{if(i<st.gi||i>st.gi+4)return;
  const dist=Math.hypot(p.x-goal.x,p.z-goal.z,p.y-goal.y),q=P(goal.x,goal.y,goal.z);
  if(i===st.gi)target={q,dist,goal};
  if(goal.kind==='ring')drawRing(c,P,goal,i===st.gi,t,sky);
  else if(goal.kind==='drop'||goal.kind==='photo'){
   if(q){const r=Math.max(8,80*q.s);c.strokeStyle=i===st.gi?'#ffd23e':'rgba(120,230,255,.7)';
    c.lineWidth=Math.max(2,7*q.s);c.beginPath();c.ellipse(q.x,q.y,r,r*.3,0,0,6.29);c.stroke();
    c.fillStyle='rgba(255,210,62,.22)';c.beginPath();c.ellipse(q.x,q.y,r,r*.3,0,0,6.29);c.fill();}}});
 // aircraft ground shadow + chase aircraft
 if(st.camera==='chase'){const gh=Math.max(groundH(p.x,p.z),0),q=P(p.x,gh+2,p.z);
  if(q){c.globalAlpha=Math.max(.08,.4-(p.y-gh)/900);c.fillStyle='#0a2010';
   c.beginPath();c.ellipse(q.x,q.y,90*q.s,26*q.s,0,0,6.29);c.fill();c.globalAlpha=1;}
  drawChase(c,W/2,H*.635,Math.min(W,H)*.365,ac,p.roll,p.pitch,t,p.thr);
  if(p.smoke){for(let k=0;k<6;k++){c.globalAlpha=.3-k*.04;c.fillStyle='#333';
   c.beginPath();c.arc(W/2-60-k*26+Math.sin(t*7+k)*8,H*.635+30+k*16,10+k*7,0,6.29);c.fill();}c.globalAlpha=1;}}
 // soft vignette for depth (cached gradient)
 if(!vigCache||vigCache.W!==W||vigCache.H!==H){
  const vg=c.createRadialGradient(W/2,H*.46,H*.42,W/2,H*.46,H*.95);
  vg.addColorStop(0,'rgba(4,10,20,0)');vg.addColorStop(1,'rgba(4,10,20,.26)');
  vigCache={W,H,vg};}
 c.fillStyle=vigCache.vg;c.fillRect(0,0,W,H);
 // speed streaks + rain
 if(p.speed>430){c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=2;
  for(let i=0;i<16;i++){const a=(i/16)*6.28+t*.7,r0=H*.42+((i*67+t*900)%160);
   c.beginPath();c.moveTo(W/2+Math.cos(a)*r0,H*.46+Math.sin(a)*r0*.7);
   c.lineTo(W/2+Math.cos(a)*(r0+46),H*.46+Math.sin(a)*(r0+46)*.7);c.stroke();}}
 if(sky.rain){c.strokeStyle='rgba(200,225,240,.55)';c.lineWidth=1.4;
  for(let i=0;i<130;i++){const x=(i*97+t*640)%W,y=(i*61+t*980)%H;
   c.beginPath();c.moveTo(x,y);c.lineTo(x-7,y+22);c.stroke();}}
 return{target,cam,P};
}
function drawRing(c,P,goal,next,t,sky){
 const R=72,pts=[];
 for(let i=0;i<=36;i++){const a=i/36*6.283;
  const ox=Math.cos(a)*R,oy=Math.sin(a)*R;
  const q=P(goal.x+ox*Math.cos(goal.hdg),goal.y+oy,goal.z-ox*Math.sin(goal.hdg));
  if(!q)return;pts.push(q);}
 const s=pts[0].s;
 if(next){c.strokeStyle=sky.night?'rgba(255,190,40,.5)':'rgba(255,190,40,.35)';c.lineWidth=Math.max(7,(sky.night?36:26)*s);
  c.beginPath();pts.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.stroke();
  c.strokeStyle='rgba(255,230,150,.28)';c.lineWidth=Math.max(12,58*s);
  c.beginPath();pts.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.stroke();}
 c.strokeStyle=next?'#ffd23e':'rgba(110,225,255,.85)';c.lineWidth=Math.max(2.5,(next?11:7)*s);
 c.beginPath();pts.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.stroke();
 c.strokeStyle=next?'#fff6d8':'rgba(255,255,255,.8)';c.lineWidth=Math.max(1,3*s);
 c.setLineDash([14*s+3,10*s+3]);c.lineDashOffset=-t*60;
 c.beginPath();pts.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.stroke();c.setLineDash([]);
 // chevrons pointing through
 const ctr=P(goal.x,goal.y,goal.z);if(ctr&&next){c.fillStyle='#ffd23e';
  for(const dy of[-1,1]){const y=ctr.y+dy*Math.max(14,90*s);c.beginPath();
   c.moveTo(ctr.x-13,y-dy*8);c.lineTo(ctr.x+13,y-dy*8);c.lineTo(ctr.x,y+dy*6);c.closePath();c.fill();}}
}
function drawStrip(c,P,s,i,sky,t){
 const a=s.hdg*Math.PI/180,fx=Math.sin(a),fz=Math.cos(a),rx=Math.cos(a),rz=-Math.sin(a),base=[14,120,150][i]+2;
 const corner=(along,across,y=base)=>P(s.x+fx*along+rx*across,y,s.z+fz*along+rz*across);
 const pts=[corner(-s.len/2,-s.wid/2),corner(s.len/2,-s.wid/2),corner(s.len/2,s.wid/2),corner(-s.len/2,s.wid/2)];
 if(pts.some(q=>!q))return;
 poly(c,pts.map(q=>[q.x,q.y]),sky.night?'#2c3138':'#3c4148');
 // threshold stripes + centreline + touchdown marks
 c.fillStyle='#f2f4f6';
 for(const end of[-1,1])for(let k=-3;k<=3;k++){const q1=corner(end*(s.len/2-26),k*s.wid/8.4),q2=corner(end*(s.len/2-78),k*s.wid/8.4);
  if(q1&&q2){c.lineWidth=Math.max(1,s.wid/13*q1.s);c.strokeStyle='#f2f4f6';
   c.beginPath();c.moveTo(q1.x,q1.y);c.lineTo(q2.x,q2.y);c.stroke();}}
 for(let d=-s.len/2+110;d<s.len/2-90;d+=64){const q1=corner(d,0),q2=corner(d+34,0);
  if(q1&&q2){c.lineWidth=Math.max(1,4.5*q1.s);c.strokeStyle='#ffffff';
   c.beginPath();c.moveTo(q1.x,q1.y);c.lineTo(q2.x,q2.y);c.stroke();}}
 // edge lights + approach row + PAPI
 for(let d=-s.len/2;d<=s.len/2;d+=80)for(const side of[-1,1]){const q=corner(d,side*(s.wid/2+5),base+3);
  if(q){c.fillStyle=sky.night?'#ffe9a8':'#fff6d8';c.beginPath();c.arc(q.x,q.y,Math.max(1.4,4*q.s),0,6.29);c.fill();
   if(sky.night){c.globalAlpha=.35;c.beginPath();c.arc(q.x,q.y,Math.max(3,11*q.s),0,6.29);c.fill();c.globalAlpha=1;}}}
 for(let k=1;k<=8;k++){const q=corner(-s.len/2-k*62,0,base+4);
  if(q){c.fillStyle='#bfe8ff';c.beginPath();c.arc(q.x,q.y,Math.max(1.6,5*q.s),0,6.29);c.fill();
   c.globalAlpha=.4;c.beginPath();c.arc(q.x,q.y,Math.max(3,13*q.s),0,6.29);c.fill();c.globalAlpha=1;}}
 for(let k=0;k<4;k++){const q=corner(-s.len/2+150,-s.wid/2-26-k*17,base+5);
  if(q){c.fillStyle=k<2?'#ffffff':'#ff2a2a';c.beginPath();c.arc(q.x,q.y,Math.max(2,6*q.s),0,6.29);c.fill();}}
 // runway number near threshold
 const nq=corner(-s.len/2+150,0);if(nq&&nq.s>.25){c.fillStyle='rgba(255,255,255,.92)';
  c.font=`900 ${Math.min(40,30*nq.s)}px system-ui`;c.textAlign='center';
  c.fillText(String(Math.round(((s.hdg%360)+360)%360/10)||36).padStart(2,'0'),nq.x,nq.y);}
 // label
 const lq=corner(0,s.wid*1.7);
 if(lq&&lq.z<3200&&lq.x>84&&lq.x<innerWidth-84&&lq.y>44&&lq.y<innerHeight-190){c.font='700 12px system-ui';c.textAlign='center';
  c.fillStyle='rgba(10,18,28,.65)';const w=c.measureText(s.name.toUpperCase()).width+14;
  c.beginPath();c.roundRect(lq.x-w/2,lq.y-11,w,20,6);c.fill();
  c.fillStyle='#ffe9a8';c.fillText(s.name.toUpperCase(),lq.x,lq.y+3);}
}
function drawBuilding(c,P,b,sky){
 const base=Math.max(b.h,2),top=base+b.ht,cs=Math.cos(b.rot),sn=Math.sin(b.rot);
 const corner=(dx,dz,y)=>P(b.x+dx*cs-dz*sn,y,b.z+dx*sn+dz*cs);
 const hw=b.w/2,hd=b.d/2;
 const T=[corner(-hw,-hd,top),corner(hw,-hd,top),corner(hw,hd,top),corner(-hw,hd,top)];
 const B=[corner(-hw,-hd,base),corner(hw,-hd,base),corner(hw,hd,base),corner(-hw,hd,base)];
 if([...T,...B].some(q=>!q))return;
 const palette=b.village?['#c98a5a','#b87a52','#d8a06a']:['#cbb99e','#b8c4cc','#d8cfc0','#a8b4bc','#e0d4bc'];
 const col=palette[Math.floor(b.seed*palette.length)%palette.length];
 const amb=sky.night?.42:.45+sky.amb*.65;
 poly(c,[B[0],B[1],T[1],T[0]].map(q=>[q.x,q.y]),scaleCol(col,amb*.72));
 poly(c,[B[1],B[2],T[2],T[1]].map(q=>[q.x,q.y]),scaleCol(col,amb*.92));
 poly(c,T.map(q=>[q.x,q.y]),scaleCol(b.village?'#8a4a34':'#6a7078',amb));
 // windows: lit grid on the two visible faces (skipped when building is tiny/far)
 if(B[0].z>1850)return;
 const rows=Math.min(9,Math.floor(b.ht/16)),cols=Math.min(6,Math.floor(b.w/13));
 for(let f=0;f<2;f++)for(let r2=0;r2<rows;r2++)for(let k=0;k<cols;k++){
  const u=(k+.5)/cols,v=(r2+.5)/rows;
  const a=f?B[1]:B[0],bb=f?B[2]:B[1],ta=f?T[1]:T[0],tb=f?T[2]:T[1];
  const x=(a.x+(bb.x-a.x)*u)*(1-v)+(ta.x+(tb.x-ta.x)*u)*v;
  const y=(a.y+(bb.y-a.y)*u)*(1-v)+(ta.y+(tb.y-ta.y)*u)*v;
  const lit=((Math.sin(b.seed*997+r2*31+k*17+f*7)*43758)%1+1)%1;
  const isLit=sky.night||sky.amb<.9?lit>.42:lit>.5;
  c.fillStyle=sky.night||sky.amb<.9?(isLit?'#ffd98a':'#22304a'):(isLit?'#7fb2cc':'#54788e');
  const ws=Math.max(1.2,5*a.s);
  if(sky.night&&isLit){c.globalAlpha=.28;c.fillRect(x-ws,y-ws,ws*2,ws*2.2);c.globalAlpha=1;}
  c.fillRect(x-ws/2,y-ws/2,ws,ws*1.25);}
 if(sky.night&&b.ht>90){c.fillStyle='#ff2a2a';c.beginPath();c.arc((T[0].x+T[2].x)/2,(T[0].y+T[2].y)/2-3,2.6,0,6.29);c.fill();}
}
function drawTree(c,P,tr,sky){
 const q=P(tr.x,tr.h,tr.z);if(!q||q.z>2600)return;const s=q.s,h=Math.min(64,(20+tr.r*16)*s);if(h<3)return;
 c.strokeStyle='#5d4028';c.lineWidth=Math.max(1,3.4*s);c.beginPath();c.moveTo(q.x,q.y);c.lineTo(q.x,q.y-h*.42);c.stroke();
 const dark=sky.night?'#1d4a2e':'#2e6b34',mid=sky.night?'#27603a':'#3f8a42',lite=sky.night?'#35754a':'#5aa84e';
 if(tr.r>.72){poly(c,[[q.x-h*.3,q.y-h*.34],[q.x+h*.3,q.y-h*.34],[q.x,q.y-h]],dark);
  poly(c,[[q.x-h*.2,q.y-h*.55],[q.x+h*.2,q.y-h*.55],[q.x,q.y-h*1.08]],mid);}
 else{for(const[ox,oy,rr,col]of[[-.2,.58,.34,dark],[.2,.6,.32,mid],[0,.82,.38,mid],[-.08,.94,.26,lite]]){
  c.beginPath();c.arc(q.x+ox*h,q.y-oy*h,rr*h,0,6.29);c.fillStyle=col;c.fill();}}
}
function drawPalm(c,P,tr,sky){
 const q=P(tr.x,tr.h,tr.z);if(!q||q.z>2200)return;const s=q.s,h=(30+tr.r*16)*s;if(h<4)return;
 const lean=(tr.r-.5)*h*.5,tx=q.x+lean,ty=q.y-h;
 c.strokeStyle='#7a5a38';c.lineWidth=Math.max(1.2,3.6*s);c.beginPath();c.moveTo(q.x,q.y);
 c.quadraticCurveTo(q.x+lean*.3,q.y-h*.6,tx,ty);c.stroke();
 c.strokeStyle=sky.night?'#27603a':'#3f9a4a';c.lineWidth=Math.max(1.2,3*s);
 for(let i=0;i<6;i++){const a=-2.7+i*.55;c.beginPath();c.moveTo(tx,ty);
  c.quadraticCurveTo(tx+Math.cos(a)*h*.42,ty+Math.sin(a)*h*.3-h*.12,tx+Math.cos(a)*h*.62,ty+Math.sin(a)*h*.3+h*.14);c.stroke();}
}
function drawTurbine(c,P,tb,t,sky){
 const q=P(tb.x,tb.h,tb.z),top=P(tb.x,tb.h+118,tb.z);if(!q||!top)return;const s=q.s;
 c.strokeStyle=sky.night?'#aebac6':'#eef2f4';c.lineWidth=Math.max(1.6,7*s);c.lineCap='round';
 c.beginPath();c.moveTo(q.x,q.y);c.lineTo(top.x,top.y);c.stroke();
 c.strokeStyle='rgba(90,105,118,.8)';c.lineWidth=Math.max(1,2.4*s);
 c.beginPath();c.moveTo(q.x+3*s,q.y);c.lineTo(top.x+2*s,top.y);c.stroke();
 const R=52*s;
 for(let i=0;i<3;i++){const a=t*1.6+tb.ph+i*2.094,ex=top.x+Math.cos(a)*R,ey=top.y+Math.sin(a)*R;
  poly(c,[[top.x,top.y],[ex,ey],[top.x+Math.cos(a+.16)*R*.82,top.y+Math.sin(a+.16)*R*.82]],sky.night?'#c4d0da':'#ffffff');}
 c.fillStyle='#dfe7ec';c.beginPath();c.arc(top.x,top.y,Math.max(2,7*s),0,6.29);c.fill();
 if(sky.night){c.fillStyle='#ff2a2a';c.beginPath();c.arc(top.x,top.y-Math.max(3,9*s),2.4,0,6.29);c.fill();}
}
function drawBoat(c,P,bt,sky){
 const q=P(bt.x,2,bt.z);if(!q||q.z>3000)return;const s=q.s,w=44*s;if(w<3)return;
 poly(c,[[q.x-w,q.y],[q.x+w,q.y],[q.x+w*.66,q.y+w*.3],[q.x-w*.66,q.y+w*.3]],'#8a4a34');
 c.strokeStyle='#e8e2d2';c.lineWidth=Math.max(1,2.4*s);c.beginPath();c.moveTo(q.x,q.y);c.lineTo(q.x,q.y-w*1.25);c.stroke();
 poly(c,[[q.x,q.y-w*1.25],[q.x,q.y-w*.08],[q.x+w*.72,q.y-w*.08]],sky.night?'#c8d4e2':'#ffffff');
 poly(c,[[q.x,q.y-w*1.05],[q.x,q.y-w*.12],[q.x-w*.55,q.y-w*.12]],sky.night?'#9ab0c4':'#f0e6ce');
 c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=1.4;c.beginPath();
 c.moveTo(q.x-w*1.3,q.y+w*.34);c.lineTo(q.x+w*1.3,q.y+w*.34);c.stroke();
}
function drawLighthouse(c,P,sky,t){
 const h=Math.max(groundH(LIGHTHOUSE.x,LIGHTHOUSE.z),2);
 const q=P(LIGHTHOUSE.x,h,LIGHTHOUSE.z),top=P(LIGHTHOUSE.x,h+92,LIGHTHOUSE.z);
 if(!q||!top)return;const s=q.s,w=Math.max(3,17*s);
 for(let i=0;i<5;i++){const y1=q.y+(top.y-q.y)*i/5,y2=q.y+(top.y-q.y)*(i+1)/5,ww=w*(1-i*.1);
  poly(c,[[q.x-ww,y1],[q.x+ww,y1],[q.x+ww*.9,y2],[q.x-ww*.9,y2]],i%2?'#f2ede2':'#c63a2e');}
 c.fillStyle='#20242c';c.fillRect(top.x-w*.62,top.y-Math.max(4,13*s),w*1.24,Math.max(4,13*s));
 poly(c,[[top.x-w*.8,top.y-Math.max(4,13*s)],[top.x+w*.8,top.y-Math.max(4,13*s)],[top.x,top.y-Math.max(9,30*s)]],'#20242c');
 const lampY=top.y-Math.max(3,8*s);
 c.fillStyle='#ffe9a8';c.beginPath();c.arc(top.x,lampY,Math.max(2.4,7*s),0,6.29);c.fill();
 if(sky.night||sky.amb<.93){const a=t*.55;
  for(const d of[0,Math.PI]){const ex=top.x+Math.cos(a+d)*520*s,ey=lampY+Math.sin(a+d)*90*s;
   const lg=c.createLinearGradient(top.x,lampY,ex,ey);
   lg.addColorStop(0,'rgba(255,233,168,.5)');lg.addColorStop(1,'rgba(255,233,168,0)');
   poly(c,[[top.x,lampY],[ex,ey-42*s],[ex,ey+42*s]],lg);}}
}
