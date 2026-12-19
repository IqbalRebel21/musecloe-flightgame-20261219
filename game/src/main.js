// Boot, screen flow, fixed-step loop, screenshot scene staging (?scene=chase|cockpit|night|hangar).
import {AIRCRAFT,SORTIES,SKIES} from './data.js';
import {newPlane,stepPlane} from './aircraft.js';
import {buildCourse,checkGoal,dropCheck,rankFor} from './missions.js';
import {render} from './render.js';
import {drawHUD,drawCockpit,drawHangar,drawDebrief} from './hud.js';
import {makeInput} from './input.js';
import {makeAudio} from './audio.js';
const canvas=document.getElementById('game'),c=canvas.getContext('2d');
const status=document.getElementById('status');
let W=1280,H=720;
function resize(){const dpr=Math.min(devicePixelRatio||1,1.5);
 W=innerWidth;H=innerHeight;canvas.width=W*dpr;canvas.height=H*dpr;c.setTransform(dpr,0,0,dpr,0,0);}
addEventListener('resize',resize);resize();
const audio=makeAudio();
const st={screen:'hangar',sel:0,selSortie:0,ac:AIRCRAFT[0],sortie:SORTIES[0],sky:SKIES[0],
 p:newPlane(AIRCRAFT[0]),goals:[],gi:0,score:0,time:0,camera:'chase',toast:'',toastT:0,
 stall:false,paused:false,combo:0,rank:null,t:0};
function setupFlight(acI,sortieI){st.ac=AIRCRAFT[acI];st.sortie=SORTIES[sortieI];
 st.sky=SKIES[st.sortie.sky];st.p=newPlane(st.ac);st.goals=buildCourse(st.sortie);
 st.gi=0;st.score=0;st.time=0;st.combo=0;st.paused=false;st.camera='chase';}
function toast(msg){st.toast=msg;st.toastT=2.6;}
function startFlight(){setupFlight(st.sel,st.selSortie);st.screen='fly';
 toast(`${st.sortie.name} — ${st.goals[0].label}`);audio.unlock();}
const input=makeInput(canvas,(action,e)=>{
 audio.unlock();
 if(st.screen==='hangar'){
  if(action==='left')st.sel=(st.sel+AIRCRAFT.length-1)%AIRCRAFT.length;
  if(action==='right')st.sel=(st.sel+1)%AIRCRAFT.length;
  if(action==='up')st.selSortie=(st.selSortie+SORTIES.length-1)%SORTIES.length;
  if(action==='down')st.selSortie=(st.selSortie+1)%SORTIES.length;
  if(action==='enter')startFlight();
  if(action==='click'){const x=e.clientX,y=e.clientY,gw=(W*.58-26)/4;
   if(x<W*.58&&y>108&&y<108+2*208){const col=Math.min(3,Math.floor((x-26)/gw)),
     row=y>108+208?1:0;st.sel=row*4+col;}
   else if(x>=W*.60&&y>120&&y<120+12*33)st.selSortie=Math.min(11,Math.floor((y-120)/33));}
  return;}
 if(action==='hangar'){st.screen='hangar';return;}
 if(st.screen==='debrief'){if(action==='enter')startFlight();return;}
 if(st.screen!=='fly')return;
 if(action==='gear'&&!st.p.ground){st.p.gear=st.p.gear?0:1;toast(st.p.gear?'Gear down':'Gear up');}
 if(action==='flap'){st.p.flap=st.p.flap?0:1;toast(st.p.flap?'Flaps down':'Flaps up');}
 if(action==='camera')st.camera=st.camera==='chase'?'cockpit':'chase';
 if(action==='sound')toast(audio.toggle()?'Sound on':'Sound off');
 if(action==='pause')st.paused=!st.paused;
 if(action==='wheel')st.p.thr=Math.max(0,Math.min(1,st.p.thr+(e.deltaY<0?.08:-.08)));
 if(action==='drop'&&!st.p.ground){const res=dropCheck(st.p,st.goals[st.gi]);
  if(res&&res.points>0){st.score+=res.points;st.gi++;toast(`${res.msg} +${res.points}`);audio.thud();}
  else if(res)toast(res.msg);}
});
function update(dt){
 st.t+=dt;if(st.toastT>0)st.toastT-=dt;
 if(st.screen==='hangar'){ // scenic backdrop flight
  st.ac=AIRCRAFT[st.sel];st.sortie=SORTIES[st.selSortie];st.sky=SKIES[1]; // dawn backdrop
  st.p={...st.p,x:-700+Math.sin(st.t*.05)*300,z:-900+st.t*0,y:430,hdg:.6,pitch:0,roll:.18,speed:230,thr:.8,gear:0,flap:0,fuel:100,hull:100,vs:0,ground:0};
  if(!st.goals.length)st.goals=buildCourse(st.sortie);
  audio.update(0,0,false);return;}
 if(st.screen!=='fly'||st.paused){audio.update(0,0,false);return;}
 st.time+=dt;
 const inp=input.read();
 const{stall,landed}=stepPlane(st.p,st.ac,inp,dt,st.sky);
 if(stall&&!st.stall)audio.beep();st.stall=stall;
 audio.update(st.p.thr,st.p.speed,true);
 const goal=st.goals[st.gi];
 const res=checkGoal(st.p,goal,landed);
 if(res){st.score+=res.points;st.combo=goal.kind==='ring'?st.combo+1:0;
  toast(`${res.msg} +${res.points}`);audio.chime(st.combo);st.gi++;
  if(st.gi>=st.goals.length){st.rank=rankFor(st.score,st.sortie.par,st.time,st.gi,st.goals.length);
   st.screen='debrief';audio.fanfare();return;}}
 if(landed){if(landed.crash){toast('Hard impact — hull damaged!');audio.thud();}
  else if(landed.rough)toast('Rough touchdown — hull damaged');
  else if(!res){st.p.fuel=100;st.p.hull=Math.min(st.ac.hull,st.p.hull+40);toast('Touched down — refuelled & repaired');}
  if(st.p.hull<=0){st.rank=rankFor(st.score,st.sortie.par,st.time,st.gi,st.goals.length);
   st.screen='debrief';}}
 if(st.p.fuel<=0&&st.p.ground&&st.p.speed<5){st.rank=rankFor(st.score,st.sortie.par,st.time,st.gi,st.goals.length);
  st.screen='debrief';}
}
function frame(){
 const{target}=render(c,W,H,st);
 if(st.screen==='hangar')drawHangar(c,W,H,st.sel,st.selSortie,st.t);
 else{if(st.camera==='cockpit')drawCockpit(c,W,H,st);
  drawHUD(c,W,H,st,target);
  if(st.screen==='debrief')drawDebrief(c,W,H,st,st.rank);}
 status.textContent=st.screen==='fly'?`${st.sortie.name}, goal ${st.gi+1} of ${st.goals.length}, score ${st.score}`:'Skyward Archipelago hangar';
}
// --- screenshot staging: deterministic composed scenes ---
function stage(name){
 const ahead=(dist,side,alt)=>({x:st.p.x+Math.sin(st.p.hdg)*dist+Math.cos(st.p.hdg)*side,
  z:st.p.z+Math.cos(st.p.hdg)*dist-Math.sin(st.p.hdg)*side,y:alt});
 if(name==='chase'){setupFlight(0,0);st.screen='fly';
  Object.assign(st.p,{x:-620,z:-520,y:458,hdg:20*Math.PI/180,pitch:.03,roll:-.22,speed:230,thr:.8,gear:0,ground:0,fuel:100,hull:100});
  st.gi=2;st.score=1875;st.time=74;toast('Ring threaded +640');
  [[680,0,520],[1250,-40,555],[1850,30,590]].forEach(([d,s,a],i)=>
   Object.assign(st.goals[st.gi+i],ahead(d,s,a),{kind:'ring',hdg:st.p.hdg,label:`Ring ${st.gi+i+1}/6`}));
 }else if(name==='cockpit'){setupFlight(1,1);st.screen='fly';st.camera='cockpit';st.sortie=SORTIES[0];
  Object.assign(st.p,{x:0,z:-760,y:104,hdg:0,pitch:-.11,roll:0,speed:173,thr:.42,gear:1,flap:1,ground:0,fuel:88,hull:100,vs:-3});
  st.gi=st.goals.length-1;st.score=2400;st.time=132;
 }else if(name==='night'){setupFlight(2,6);st.screen='fly';
  Object.assign(st.p,{x:-260,z:-330,y:316,hdg:52*Math.PI/180,pitch:.02,roll:-.16,speed:346,thr:.82,gear:0,ground:0,fuel:80,hull:70});
  st.gi=0;st.score=5125;st.time=143;toast('Ring threaded +725 — dead centre!');
  [[760,0,380],[1400,-45,415],[2050,35,450],[2700,-25,485]].forEach(([d,s,a],i)=>
   Object.assign(st.goals[i],ahead(d,s,a),{kind:'ring',hdg:st.p.hdg,label:`Ring ${i+1}/10`}));
 }else if(name==='hangar'){st.screen='hangar';st.sel=4;st.selSortie=6;setupFlight(4,6);st.screen='hangar';st.sky=SKIES[1];
  Object.assign(st.p,{x:-700,z:-900,y:430,hdg:.6,roll:.18,speed:230,thr:.8,gear:0,ground:0});}
}
const scene=new URLSearchParams(location.search).get('scene');
if(scene)stage(scene);else setupFlight(0,0),st.screen='hangar';
let last=performance.now(),acc=0;
function loop(now){requestAnimationFrame(loop);
 let dt=Math.min(.1,(now-last)/1000);last=now;
 if(scene){st.t+=dt;if(st.toastT>0)st.toastT=2;frame();return;} // staged scenes hold composition
 acc+=dt;while(acc>1/60){update(1/60);acc-=1/60;}
 frame();}
requestAnimationFrame(loop);
