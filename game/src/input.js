// Keyboard + mouse input. Events queue for one-shot actions.
export function makeInput(canvas,onAction){
 const keys=new Set();let drag=null,mousePitch=0,mouseRoll=0;
 addEventListener('keydown',e=>{
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
  if(e.repeat)return;keys.add(e.code);
  const map={KeyG:'gear',KeyF:'flap',KeyC:'camera',KeyM:'sound',KeyP:'pause',Escape:'hangar',
   Enter:'enter',Space:'drop',ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};
  if(map[e.code])onAction(map[e.code]);});
 addEventListener('keyup',e=>keys.delete(e.code));
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};onAction('click',e);});
 addEventListener('pointermove',e=>{if(!drag)return;
  mouseRoll=Math.max(-1,Math.min(1,(e.clientX-drag.x)/130));
  mousePitch=Math.max(-1,Math.min(1,-(e.clientY-drag.y)/130));});
 addEventListener('pointerup',()=>{drag=null;mousePitch=mouseRoll=0;});
 canvas.addEventListener('wheel',e=>{e.preventDefault();onAction('wheel',e);},{passive:false});
 return{read(){const k=c=>keys.has(c)?1:0;
  return{pitch:(k('ArrowUp')||k('KeyW')?1:0)-(k('ArrowDown')||k('KeyS')?1:0)||mousePitch,
   roll:(k('ArrowRight')||k('KeyD')?1:0)-(k('ArrowLeft')||k('KeyA')?1:0)||mouseRoll,
   thr:(k('ShiftLeft')||k('ShiftRight')?1:0)-(k('ControlLeft')||k('ControlRight')?1:0),
   brake:keys.has('Space')};}};
}
