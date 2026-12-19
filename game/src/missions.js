// Course generation + goal checking. Every sortie ends with a landing at Palm Bay.
import {LANDMARKS,STRIPS,RANKS} from './data.js';
import {rng,groundH} from './world.js';
export function buildCourse(sortie){
 const r=rng(sortie.seed*7919),goals=[];
 const ringAt=(lm,i,alt)=>({kind:'ring',x:lm.x+(r()-.5)*700,z:lm.z+(r()-.5)*700,y:Math.max(groundH(lm.x,lm.z),0)+alt,label:`Ring ${i+1}/${sortie.count}`});
 if(sortie.type==='rings'||sortie.type==='mixed'){
  // chain visiting landmarks in a seeded order, altitude varies
  const order=[...LANDMARKS].sort(()=>r()-.5);
  for(let i=0;i<sortie.count;i++){
   if(sortie.type==='mixed'&&i%3===2){const lm=order[i%order.length];
    goals.push({kind:'drop',x:lm.x+(r()-.5)*500,z:lm.z+(r()-.5)*500,y:Math.max(groundH(lm.x,lm.z),0)+4,label:`Drop pad ${i+1}`});}
   else goals.push(ringAt(order[i%order.length],i,240+r()*260));}
 }else if(sortie.type==='drop'){
  for(let i=0;i<sortie.count;i++){const lm=LANDMARKS[(i*2+1)%LANDMARKS.length];
   goals.push({kind:'drop',x:lm.x+(r()-.5)*600,z:lm.z+(r()-.5)*600,y:Math.max(groundH(lm.x,lm.z),0)+4,label:`Mail pad ${i+1}/${sortie.count}`});}
 }else if(sortie.type==='photo'){
  const order=[...LANDMARKS].sort(()=>r()-.5);
  for(let i=0;i<sortie.count;i++){const lm=order[i%order.length];
   goals.push({kind:'photo',x:lm.x,z:lm.z,y:Math.max(groundH(lm.x,lm.z),0)+170,label:`Photograph ${lm.name}`});}
 }else if(sortie.type==='ferry'){
  goals.push({kind:'land',strip:1,x:STRIPS[1].x,z:STRIPS[1].z,y:120,label:'Land at Ember Field'});
  goals.push({kind:'land',strip:2,x:STRIPS[2].x,z:STRIPS[2].z,y:150,label:'Land at Frost Crown Strip'});
 }
 goals.push({kind:'land',strip:0,x:STRIPS[0].x,z:STRIPS[0].z,y:14,label:'Land at Palm Bay Intl'});
 // orient rings along chain direction
 let px=0,pz=-400;for(const g of goals){g.hdg=Math.atan2(g.x-px,g.z-pz);px=g.x;pz=g.z;}
 return goals;
}
export function checkGoal(p,goal,landed){
 if(!goal)return null;
 const d=Math.hypot(p.x-goal.x,p.z-goal.z);
 if(goal.kind==='ring'&&d<95&&Math.abs(p.y-goal.y)<95){
  const centre=Math.max(0,1-Math.hypot(d,p.y-goal.y)/130);
  return{points:500+Math.round(300*centre),msg:centre>.8?'Ring threaded — dead centre!':'Ring threaded'};}
 if(goal.kind==='photo'&&d<260&&p.y<goal.y+190)return{points:650,msg:'Photo captured!'};
 if(goal.kind==='land'&&landed&&landed.strip===goal.strip)
  return{points:800,msg:landed.vs>-2.2?'Greased landing!':landed.vs>-5?'Firm landing':'Hard landing'};
 return null;
}
export function dropCheck(p,goal){ // crate falls from plane
 if(!goal||goal.kind!=='drop')return null;
 const d=Math.hypot(p.x-goal.x,p.z-goal.z);
 return d<230?{points:Math.max(300,900-Math.round(d*2)),msg:'Mail delivered!'}:{points:0,msg:'Crate missed the pad'};
}
export function rankFor(score,par,time,goalsDone,goalsTotal){
 const ratio=Math.min(1,(goalsDone/goalsTotal)*.7+Math.max(0,1-time/(par*2))*.3);
 return RANKS.find(r=>ratio>=r[0])||RANKS[RANKS.length-1];
}
