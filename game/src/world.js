// Deterministic archipelago heightfield + scenery. World: x east, z north, y up (metres).
import {STRIPS} from './data.js';
export function rng(seed){let s=seed>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
const ISLES=[ // cx,cz,radius,height
 [0,600,2600,150],[-2800,3800,1900,520],[3000,4700,1900,430],[1500,-1500,900,90],
 [2400,-2600,1100,110],[-900,-1700,1300,120],[-2200,-2500,1000,70],[900,-800,900,60],
 [-1500,1300,1500,210],[3800,800,1200,130],[-3800,-200,1100,100]];
function noise(x,z){return Math.sin(x*.0016+z*.0011)*.5+Math.sin(x*.004-z*.0031)*.3+Math.sin((x+z)*.009)*.2;}
export function groundH(x,z){
 let h=-26;
 for(const[cx,cz,r,ht]of ISLES){const d=Math.hypot(x-cx,z-cz)/r;if(d<1.6)h=Math.max(h,-26+ht*Math.pow(Math.max(0,1-d*d),1.35)*(1+.22*noise(x,z)));}
 // volcano crater
 const vd=Math.hypot(x+2800,z-3800); if(vd<260)h-= (260-vd)*.55;
 // flatten strips
 for(const s of STRIPS){const a=s.hdg*Math.PI/180,dx=x-s.x,dz=z-s.z;
  const along=dx*Math.sin(a)+dz*Math.cos(a),across=dx*Math.cos(a)-dz*Math.sin(a);
  const t=Math.max(Math.abs(along)/(s.len*.72),Math.abs(across)/(s.wid*2.6));
  if(t<1){const base=s===STRIPS[0]?14:(s===STRIPS[1]?120:150);h=h*t*t+base*(1-t*t);}}
 return h;
}
export const stripBase=i=>[14,120,150][i];
function scatter(seed,n,test){const r=rng(seed),out=[];let guard=n*30;
 while(out.length<n&&guard-->0){const x=(r()-.5)*10000,z=(r()-.5)*11000+800,h=groundH(x,z);
  if(test(x,z,h,r))out.push({x,z,h,r:r()});}return out;}
const clearOfStrips=(x,z)=>STRIPS.every(s=>Math.hypot(x-s.x,z-s.z)>s.len*.72);
export const TREES=scatter(7,1100,(x,z,h,r)=>h>4&&h<230&&Math.hypot(x-650,z-500)>520&&clearOfStrips(x,z));
export const PALMS=scatter(9,260,(x,z,h)=>h>2&&h<26&&clearOfStrips(x,z));
export const BUILDINGS=(()=>{const r=rng(21),out=[];
 for(let i=0;i<210;i++){const a=r()*6.283,d=Math.pow(r(),.6)*620,x=650+Math.cos(a)*d*1.25,z=500+Math.sin(a)*d,h=groundH(x,z);
  if(h<3||!clearOfStrips(x,z))continue;out.push({x,z,h,w:26+r()*38,d:26+r()*38,ht:(1-d/750)*(30+r()*78)+14,rot:(r()-.5)*.5,seed:r()});}
 for(let i=0;i<70;i++){const a=r()*6.283,d=r()*420,x=-900+Math.cos(a)*d,z=-1600+Math.sin(a)*d,h=groundH(x,z);
  if(h<3)continue;out.push({x,z,h,w:20+r()*24,d:20+r()*24,ht:14+r()*26,rot:r(),seed:r(),village:1});}
 return out;})();
export const TURBINES=(()=>{const out=[];for(let i=0;i<14;i++){const x=-2100+i*105,z=1050+Math.sin(i*1.3)*260;out.push({x,z,h:groundH(x,z),ph:i*1.7});}return out;})();
export const BOATS=scatter(31,26,(x,z,h)=>h<-12).map(b=>({...b,rot:b.r*6.28}));
export const LANTERNS=scatter(43,120,(x,z,h)=>h>3&&h<160&&Math.hypot(x+900,z+1600)<900||h>3&&Math.hypot(x-650,z-500)<800);
export const ROADS=[
 [[0,-420],[300,-100],[650,500],[1100,900],[1500,1500]],
 [[650,500],[-400,800],[-1500,1200],[-2200,2400],[-2600,3200]],
 [[650,500],[900,-700],[1400,-1300]],
 [[-900,-1600],[-300,-900],[300,-500],[900,-700]],
 [[2800,4200],[2200,3000],[1500,1800],[1100,900]],
];
export const BRIDGE={x1:420,z1:-980,x2:1380,z2:-560};
export const LIGHTHOUSE={x:1500,z:-1400};
