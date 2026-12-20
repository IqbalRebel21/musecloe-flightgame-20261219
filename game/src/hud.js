// Slim HUD, lit cockpit, hangar menu, debrief.
import {AIRCRAFT,SORTIES,SKIES} from './data.js';
import {groundH} from './world.js';
import {drawIcon,shade} from './aircraft.js';
function rr(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
function panel(c,x,y,w,h){rr(c,x,y,w,h,11);c.fillStyle='rgba(9,20,34,.78)';c.fill();
 c.strokeStyle='rgba(150,200,235,.35)';c.lineWidth=1.2;c.stroke();}
function txt(c,s,x,y,font,col,align='left'){c.font=font;c.fillStyle=col;c.textAlign=align;c.fillText(s,x,y);}
export function drawHUD(c,W,H,st,target){
 const{p,sortie,ac,sky}=st,hdg=Math.round(((p.hdg*180/Math.PI)%360+360)%360);
 // mission (slim)
 panel(c,14,14,252,74);
 txt(c,sortie.name.toUpperCase(),26,36,'800 15px system-ui','#ffd23e');
 txt(c,`${ac.name} · ${sky.name}`,26,55,'600 12px system-ui','#cfe2f2');
 const goal=st.goals[st.gi];
 txt(c,goal?`▶ ${goal.label}`:'▶ Complete',26,74,'700 13px system-ui','#ffffff');
 if(target)txt(c,`${Math.round(target.dist)} m`,254,74,'700 12px system-ui','#7fe3ff','right');
 st.goals.forEach((_,i)=>{c.beginPath();c.arc(30+i*15,82,4,0,6.29);
  c.fillStyle=i<st.gi?'#3ee08a':i===st.gi?'#ffd23e':'rgba(255,255,255,.3)';c.fill();});
 // compass tape (slim)
 const cw=380,cx=W/2-cw/2;panel(c,cx,12,cw,40);
 for(let deg0=Math.floor((hdg-65)/5)*5;deg0<=hdg+65;deg0+=5){const deg=((deg0%360)+360)%360,d=deg0-hdg,x=W/2+d*(cw/130);
  const card={0:'N',45:'NE',90:'E',135:'SE',180:'S',225:'SW',270:'W',315:'NW'}[deg];
  if(card)txt(c,card,x,34,'800 15px system-ui',deg===0?'#ffd23e':'#eaf4fc','center');
  else if(deg%30===0)txt(c,String(deg/10).padStart(2,'0'),x,33,'700 11px system-ui','#9fc2dc','center');
  c.strokeStyle=deg%30===0?'#ffd23e':'rgba(255,255,255,.55)';c.lineWidth=deg%30===0?2.4:1.2;
  c.beginPath();c.moveTo(x,42);c.lineTo(x,deg%30===0?50:47);c.stroke();}
 c.fillStyle='#ffd23e';c.beginPath();c.moveTo(W/2-7,52);c.lineTo(W/2+7,52);c.lineTo(W/2,61);c.fill();
 panel(c,W/2-52,62,104,30);
 txt(c,`HDG ${String(hdg).padStart(3,'0')}°`,W/2,83,'800 16px system-ui','#ffffff','center');
 if(st.camera!=='cockpit'){ // cockpit gauges replace pills/panels
 // SPD / ALT pills with mini tape
 pill(c,14,H*.34,'SPD','km/h',Math.round(p.speed),p.speed,ac.stall);
 pill(c,W-104,H*.34,'ALT','m',Math.round(p.y),p.y,0);
 // score + bars (compact)
 panel(c,14,H-108,262,94);
 txt(c,`SCORE ${st.score}`,26,H-84,'800 16px system-ui','#ffffff');
 txt(c,`${fmtTime(st.time)} / par ${fmtTime(sortie.par)}`,264,H-84,'700 12px system-ui','#7fe3ff','right');
 bar(c,'THR',p.thr*100,'#ffb020',H-66);bar(c,'FUEL',p.fuel,'#3ee0b0',H-44);bar(c,'HULL',p.hull,'#5ab8ff',H-22);
 // minimap
 minimap(c,W-166,H-166,152,st);}
 // target diamond
 if(target&&target.q){const{x,y}=target.q;
  if(x>30&&x<W-30&&y>90&&y<H-40){c.strokeStyle='#3ee08a';c.lineWidth=2.4;
   c.beginPath();c.moveTo(x,y-17);c.lineTo(x+17,y);c.lineTo(x,y+17);c.lineTo(x-17,y);c.closePath();c.stroke();
   c.beginPath();c.arc(x,y,4,0,6.29);c.fillStyle='#3ee08a';c.fill();
   txt(c,`${Math.round(target.dist)} m`,x,y+36,'800 14px system-ui','#ffffff','center');}}
 // warnings + toast
 if(st.stall)txt(c,'⚠ STALL',W/2,H*.24,'900 26px system-ui','#ff5040','center');
 if(p.fuel<18)txt(c,'⚠ LOW FUEL',W/2,H*.24+32,'800 18px system-ui','#ffb020','center');
 if(st.toast&&st.toastT>0){c.globalAlpha=Math.min(1,st.toastT);
  c.font='800 20px system-ui';const tw=c.measureText(st.toast).width+36;
  rr(c,W/2-tw/2,H*.82-27,tw,38,19);c.fillStyle='rgba(8,26,18,.72)';c.fill();
  c.strokeStyle='rgba(125,255,176,.45)';c.lineWidth=1.4;c.stroke();
  txt(c,st.toast,W/2,H*.82,'800 20px system-ui','#7dffb0','center');c.globalAlpha=1;}
 if(st.paused){c.fillStyle='rgba(6,14,24,.55)';c.fillRect(0,0,W,H);
  txt(c,'PAUSED — P to resume',W/2,H/2,'900 34px system-ui','#ffffff','center');}
}
function pill(c,x,y,label,unit,val,raw,stall){
 panel(c,x,y,90,132);
 txt(c,label,x+12,y+24,'800 15px system-ui','#7fe3ff');
 txt(c,unit,x+78,y+24,'600 11px system-ui','#9fc2dc','right');
 const step=label==='SPD'?20:100,base=Math.round(raw/step)*step;
 for(let i=1;i>=-2;i--){const v=base+i*step;if(v<0)continue;const yy=y+52-i*16;
  txt(c,String(v),x+52,yy+4,'700 12px system-ui',label==='SPD'&&v<stall?'#ff7060':'#cfe2f2','right');
  c.strokeStyle='rgba(255,255,255,.5)';c.beginPath();c.moveTo(x+58,yy);c.lineTo(x+76,yy);c.stroke();}
 rr(c,x+7,y+92,76,34,8);c.fillStyle='#0a1420';c.fill();c.strokeStyle='#ffd23e';c.lineWidth=2;c.stroke();
 txt(c,String(val),x+45,y+117,'900 24px system-ui','#ffffff','center');
}
function bar(c,label,v,col,y){txt(c,label,26,y+4,'700 11px system-ui','#cfe2f2');
 rr(c,66,y-6,150,11,5);c.fillStyle='rgba(255,255,255,.16)';c.fill();
 rr(c,66,y-6,150*Math.max(0,Math.min(100,v))/100,11,5);c.fillStyle=v<20?'#ff5040':col;c.fill();
 txt(c,String(Math.round(v)),264,y+4,'700 11px system-ui','#ffffff','right');}
export function fmtTime(s){return`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;}
let mapCache=null;
function prerenderMap(){ // smooth height-shaded archipelago, rendered once
 const N=190,cv=document.createElement('canvas');cv.width=N;cv.height=N;
 const g=cv.getContext('2d'),img=g.createImageData(N,N);
 const colAt=h=>h<-40?[16,74,120]:h<-12?[24,104,156]:h<0?[64,170,180]:h<4?[232,212,154]:
  h<60?[104,168,76]:h<140?[74,142,66]:h<250?[62,122,70]:h<440?[138,122,104]:[238,242,242];
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const wx=(i/N-.5)*10200,wz=(.5-j/N)*10200+700,h=groundH(wx,wz);
  const hx=groundH(wx+90,wz),sh=Math.max(.72,Math.min(1.22,1+(h-hx)/160));
  const[r,gg,b]=colAt(h),o=(j*N+i)*4;
  img.data[o]=Math.min(255,r*sh);img.data[o+1]=Math.min(255,gg*sh);
  img.data[o+2]=Math.min(255,b*sh);img.data[o+3]=255;}
 g.putImageData(img,0,0);return cv;}
function minimap(c,x,y,size,st){
 if(!mapCache)mapCache=prerenderMap();
 panel(c,x,y,size,size);
 c.save();rr(c,x+4,y+4,size-8,size-8,9);c.clip();
 c.imageSmoothingEnabled=true;
 c.drawImage(mapCache,x+4,y+4,size-8,size-8);
 const sc=(size-8)/10200,cx=x+size/2,cy=y+size/2;
 const mx=wx=>cx+wx*sc,mz=wz=>cy-(wz-700)*sc;
 // strips + city
 for(const s of[{x:0,z:0},{x:-2600,z:3400},{x:2800,z:4200}]){
  c.fillStyle='#ffffff';c.fillRect(mx(s.x)-4,mz(s.z)-1.6,8,3.2);}
 c.fillStyle='rgba(255,217,138,.95)';c.beginPath();c.arc(mx(650),mz(500),3,0,6.29);c.fill();
 // remaining goals faint, current goal pulsing
 st.goals.forEach((goal,i)=>{if(i<st.gi)return;
  c.fillStyle=i===st.gi?'#ffd23e':'rgba(127,227,255,.75)';
  c.beginPath();c.arc(mx(goal.x),mz(goal.z),i===st.gi?4.6:2.6,0,6.29);c.fill();
  if(i===st.gi){c.strokeStyle='rgba(255,210,62,.8)';c.lineWidth=1.8;
   c.beginPath();c.arc(mx(goal.x),mz(goal.z),7.5+Math.sin(st.t*4)*1.6,0,6.29);c.stroke();}});
 // plane arrow with outline
 c.save();c.translate(mx(st.p.x),mz(st.p.z));c.rotate(st.p.hdg);
 c.beginPath();c.moveTo(0,-9);c.lineTo(5.5,6.5);c.lineTo(0,3.4);c.lineTo(-5.5,6.5);c.closePath();
 c.fillStyle='#ff5040';c.fill();c.strokeStyle='#ffffff';c.lineWidth=1.6;c.stroke();c.restore();
 c.restore();
 txt(c,'ARCHIPELAGO',x+11,y+17,'800 9px system-ui','rgba(255,255,255,.85)');
 txt(c,'N',x+size-14,y+18,'900 13px system-ui','#ffd23e','center');
 c.fillStyle='#ffd23e';c.beginPath();
 c.moveTo(x+size-14,y+21);c.lineTo(x+size-18,y+29);c.lineTo(x+size-10,y+29);c.closePath();c.fill();
}
export function drawCockpit(c,W,H,st){
 const{p,ac}=st,dashY=H*.74;
 // slim pillars
 for(const d of[-1,1]){const g=c.createLinearGradient(d<0?0:W,0,d<0?70:W-70,0);
  g.addColorStop(0,'#141c26');g.addColorStop(1,'rgba(20,28,38,0)');
  c.fillStyle=g;c.beginPath();
  if(d<0){c.moveTo(0,0);c.lineTo(86,0);c.lineTo(46,dashY);c.lineTo(0,dashY);}
  else{c.moveTo(W,0);c.lineTo(W-86,0);c.lineTo(W-46,dashY);c.lineTo(W,dashY);}
  c.closePath();c.fill();}
 // small cowling ahead, centre
 const cw=W*.085,cg=c.createLinearGradient(W/2-cw,0,W/2+cw,0);
 cg.addColorStop(0,shade(ac.body,.5));cg.addColorStop(.5,shade(ac.body,1.15));cg.addColorStop(1,shade(ac.body,.45));
 c.beginPath();c.moveTo(W/2-cw,dashY+6);c.quadraticCurveTo(W/2-cw*.55,dashY-H*.085,W/2,dashY-H*.095);
 c.quadraticCurveTo(W/2+cw*.55,dashY-H*.085,W/2+cw,dashY+6);c.closePath();c.fillStyle=cg;c.fill();
 c.strokeStyle=ac.trim;c.lineWidth=5;c.beginPath();
 c.moveTo(W/2,dashY-H*.092);c.lineTo(W/2,dashY+2);c.stroke();
 if(ac.kind!=='jet'&&ac.kind!=='glider'){c.fillStyle='rgba(18,20,26,.22)';
  c.beginPath();c.ellipse(W/2,dashY-H*.1,W*.11,H*.02,0,0,6.29);c.fill();}
 // glareshield + panel
 const pg=c.createLinearGradient(0,dashY,0,H);pg.addColorStop(0,'#232e3c');pg.addColorStop(.12,'#161f2a');pg.addColorStop(1,'#0c131c');
 c.beginPath();c.moveTo(0,H);c.lineTo(0,dashY+18);c.quadraticCurveTo(W/2,dashY-26,W,dashY+18);c.lineTo(W,H);
 c.closePath();c.fillStyle=pg;c.fill();
 c.strokeStyle='rgba(170,210,240,.4)';c.lineWidth=2;c.beginPath();
 c.moveTo(0,dashY+18);c.quadraticCurveTo(W/2,dashY-26,W,dashY+18);c.stroke();
 // annunciators
 const lamps=[['GEAR',p.gear,'#3ee08a'],['FLAP',p.flap,'#5ad0ff'],['STALL',st.stall,'#ff5040'],['FUEL',p.fuel<18,'#ffb020']];
 lamps.forEach(([label,on,col],i)=>{const x=W/2-168+i*86,y=dashY+16;
  rr(c,x,y,76,24,6);c.fillStyle=on?col:'#2a3542';c.fill();
  txt(c,label,x+38,y+17,'800 13px system-ui',on?'#0a1420':'#8aa2b5','center');});
 // gauges
 const gy=dashY+(H-dashY)*.56,gr=Math.min(62,(H-dashY)*.34);
 gauge(c,W/2-gr*4.4,gy,gr,p.speed/650,'AIRSPEED',`${Math.round(p.speed)} km/h`);
 attitude(c,W/2-gr*2.2,gy,gr,p);
 gauge(c,W/2,gy,gr,(p.y%1000)/1000,'ALTITUDE',`${Math.round(p.y)} m`);
 headingGauge(c,W/2+gr*2.2,gy,gr,p);
 gauge(c,W/2+gr*4.4,gy,gr,Math.max(0,Math.min(1,.5+p.vs/30)),'VERT SPD',`${p.vs.toFixed(0)} m/s`);
 // side strips
 strip(c,54,dashY+64,'FUEL',p.fuel,'#3ee0b0');strip(c,54,dashY+104,'THROTTLE',p.thr*100,'#ffb020');
 strip(c,W-214,dashY+64,'HULL',p.hull,'#5ab8ff');strip(c,W-214,dashY+104,'RPM',p.thr*100,'#ff7a50');
}
function strip(c,x,y,label,v,col){txt(c,label,x,y+4,'700 12px system-ui','#ffd98a');
 rr(c,x+74,y-7,86,13,6);c.fillStyle='rgba(255,255,255,.14)';c.fill();
 rr(c,x+74,y-7,86*Math.max(0,Math.min(100,v))/100,13,6);c.fillStyle=col;c.fill();}
function gaugeFace(c,x,y,r){const g=c.createRadialGradient(x-r*.3,y-r*.3,r*.1,x,y,r);
 g.addColorStop(0,'#2c3a4a');g.addColorStop(1,'#0a1018');
 c.beginPath();c.arc(x,y,r,0,6.29);c.fillStyle=g;c.fill();
 c.strokeStyle='#c8d6e2';c.lineWidth=3;c.stroke();
 c.strokeStyle='rgba(255,220,150,.25)';c.lineWidth=6;c.beginPath();c.arc(x,y,r-5,0,6.29);c.stroke();
 for(let i=0;i<12;i++){const a=i/12*6.283;c.strokeStyle='#eaf4fc';c.lineWidth=i%3?1.4:2.6;
  c.beginPath();c.moveTo(x+Math.cos(a)*(r-9),y+Math.sin(a)*(r-9));
  c.lineTo(x+Math.cos(a)*(r-(i%3?14:19)),y+Math.sin(a)*(r-(i%3?14:19)));c.stroke();}}
function needle(c,x,y,r,frac){const a=Math.PI*.75+Math.max(0,Math.min(1,frac))*Math.PI*1.5;
 c.strokeStyle='#ffb020';c.lineWidth=4;c.lineCap='round';c.beginPath();
 c.moveTo(x,y);c.lineTo(x+Math.cos(a)*(r-16),y+Math.sin(a)*(r-16));c.stroke();
 c.beginPath();c.arc(x,y,6,0,6.29);c.fillStyle='#eaf4fc';c.fill();}
function gauge(c,x,y,r,frac,label,val){gaugeFace(c,x,y,r);
 txt(c,label,x,y-r*.44,'700 10px system-ui','#9fc2dc','center');needle(c,x,y,r,frac);
 txt(c,val,x,y+r*.56,'800 15px system-ui','#ffffff','center');}
function attitude(c,x,y,r,p){c.save();c.beginPath();c.arc(x,y,r,0,6.29);c.clip();
 c.translate(x,y);c.rotate(-p.roll*.8);const off=p.pitch*r*1.4;
 c.fillStyle='#3a8fd0';c.fillRect(-r,-r+off,r*2,r-off);
 c.fillStyle='#8a5f36';c.fillRect(-r,off,r*2,r);
 c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.moveTo(-r,off);c.lineTo(r,off);c.stroke();
 c.restore();gaugeFaceRing(c,x,y,r);
 c.strokeStyle='#ffd23e';c.lineWidth=4;c.beginPath();
 c.moveTo(x-r*.5,y);c.lineTo(x-r*.16,y);c.lineTo(x,y+7);c.lineTo(x+r*.16,y);c.lineTo(x+r*.5,y);c.stroke();}
function gaugeFaceRing(c,x,y,r){c.beginPath();c.arc(x,y,r,0,6.29);
 c.strokeStyle='#c8d6e2';c.lineWidth=3;c.stroke();}
function headingGauge(c,x,y,r,p){gaugeFace(c,x,y,r);
 const hdg=p.hdg;for(const[label,deg,col]of[['N',0,'#ffd23e'],['E',90,'#fff'],['S',180,'#fff'],['W',270,'#fff']]){
  const a=deg*Math.PI/180-hdg-Math.PI/2;
  txt(c,label,x+Math.cos(a)*(r-24),y+Math.sin(a)*(r-24)+6,'800 16px system-ui',col,'center');}
 c.fillStyle='#ffd23e';c.beginPath();c.moveTo(x-7,y-r+8);c.lineTo(x+7,y-r+8);c.lineTo(x,y-r+20);c.fill();
 const deg=Math.round(((hdg*180/Math.PI)%360+360)%360);
 txt(c,`${String(deg).padStart(3,'0')}°`,x,y+r*.56,'800 16px system-ui','#ffffff','center');}
export function drawHangar(c,W,H,sel,selSortie,t){
 // backdrop handled by render(); dim + title
 const dg=c.createLinearGradient(0,0,0,H);
 dg.addColorStop(0,'rgba(8,18,32,.55)');dg.addColorStop(.5,'rgba(8,18,32,.38)');dg.addColorStop(1,'rgba(8,18,32,.62)');
 c.fillStyle=dg;c.fillRect(0,0,W,H);
 txt(c,'SKYWARD ARCHIPELAGO',W/2,58,'900 46px system-ui','#ffffff','center');
 c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=8;
 txt(c,'8 aircraft · 12 sorties · 8 skies · 3 island strips — thread rings, drop mail, land gently',
  W/2,88,'700 17px system-ui','#ffd23e','center');c.shadowBlur=0;
 // aircraft grid 4x2 left
 const gx=26,gy=108,gw=(W*.58-26)/4,gh=238;
 AIRCRAFT.forEach((ac,i)=>{const x=gx+(i%4)*gw,y=gy+Math.floor(i/4)*(gh+12);
  rr(c,x+4,y,gw-8,gh,14);c.fillStyle=i===sel?'rgba(58,44,10,.88)':'rgba(10,22,38,.85)';c.fill();
  c.strokeStyle=i===sel?'#ffd23e':'rgba(150,200,235,.35)';c.lineWidth=i===sel?3.4:1.4;c.stroke();
  drawIcon(c,x+8,y+6,gw-16,112,ac);
  txt(c,ac.name,x+gw/2,y+140,'800 15px system-ui',i===sel?'#ffd23e':'#ffffff','center');
  txt(c,ac.role,x+gw/2,y+160,'600 12px system-ui','#7fe3ff','center');
  stat(c,x+16,y+182,gw-32,'SPD',ac.cruise/620);stat(c,x+16,y+201,gw-32,'TURN',ac.turn/1.4);
  stat(c,x+16,y+220,gw-32,'FUEL',1.15-ac.fuel/2.6);
  txt(c,`${ac.cruise} km/h · stall ${ac.stall}`,x+gw/2,y+gh-5,'600 11px system-ui','#cfe2f2','center');});
 // sorties right (12 rows compact)
 const sx=W*.60,sw=W-sx-26;
 txt(c,'SORTIES — click or ↑↓, Enter to fly',sx+sw/2,gy+2,'800 15px system-ui','#ffd23e','center');
 SORTIES.forEach((s,i)=>{const y=gy+12+i*33;
  rr(c,sx,y,sw,29,8);c.fillStyle=i===selSortie?'rgba(58,44,10,.9)':'rgba(10,22,38,.85)';c.fill();
  c.strokeStyle=i===selSortie?'#ffd23e':'rgba(150,200,235,.3)';c.lineWidth=i===selSortie?2.6:1.1;c.stroke();
  txt(c,`${i+1}. ${s.name}`,sx+12,y+20,'700 14px system-ui',i===selSortie?'#ffd23e':'#ffffff');
  txt(c,`${SKIES[s.sky].name} · ${s.type} · par ${fmtTime(s.par)}`,sx+sw-12,y+20,'600 11px system-ui','#9fc2dc','right');});
 const briefY=gy+12+12*33+8;
 panel(c,sx,briefY,sw,34);
 txt(c,SORTIES[selSortie].brief,sx+sw/2,briefY+22,'600 13px system-ui','#eaf4fc','center');
 txt(c,'◀ ▶ choose aircraft · ↑ ↓ choose sortie · ENTER take off',W*.31,H-58,'800 16px system-ui','#ffd23e','center');
 panel(c,26,H-46,W-52,34);
 txt(c,'Arrows / WASD: pitch & bank   ·   Shift / Ctrl: throttle   ·   Mouse drag: steer   ·   Wheel: throttle   ·   G: gear   ·   F: flaps   ·   Space: drop crate / brake   ·   C: camera   ·   M: sound   ·   P: pause   ·   Esc: hangar',
  W/2,H-24,'600 13px system-ui','#eaf4fc','center');
}
function stat(c,x,y,w,label,v){txt(c,label,x,y+4,'700 10px system-ui','#cfe2f2');
 rr(c,x+38,y-5,w-38,9,4);c.fillStyle='rgba(255,255,255,.16)';c.fill();
 rr(c,x+38,y-5,(w-38)*Math.max(.05,Math.min(1,v)),9,4);c.fillStyle='#5ab8ff';c.fill();}
export function drawDebrief(c,W,H,st,rank){
 c.fillStyle='rgba(6,14,24,.62)';c.fillRect(0,0,W,H);
 panel(c,W/2-260,H/2-170,520,340);
 txt(c,'SORTIE COMPLETE',W/2,H/2-118,'900 32px system-ui','#ffffff','center');
 txt(c,rank[1],W/2,H/2-28,'900 84px system-ui','#ffd23e','center');
 txt(c,rank[2],W/2,H/2+8,'800 20px system-ui','#7fe3ff','center');
 txt(c,`Score ${st.score} · time ${fmtTime(st.time)} / par ${fmtTime(st.sortie.par)}`,W/2,H/2+52,'700 17px system-ui','#eaf4fc','center');
 txt(c,`Goals ${st.gi}/${st.goals.length} · hull ${Math.round(st.p.hull)} · fuel ${Math.round(st.p.fuel)}`,W/2,H/2+82,'600 15px system-ui','#cfe2f2','center');
 txt(c,'Enter: fly again · Esc: hangar',W/2,H/2+132,'700 15px system-ui','#ffd23e','center');
}
