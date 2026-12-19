// Procedural WebAudio: engine, wind, chimes. No audio files.
export function makeAudio(){
 let ctx=null,eng=null,wind=null,on=true;
 function ensure(){if(ctx||!on)return;try{ctx=new(window.AudioContext||window.webkitAudioContext)();
  eng=ctx.createOscillator();eng.type='sawtooth';
  const ef=ctx.createBiquadFilter();ef.type='lowpass';ef.frequency.value=420;
  const eg=ctx.createGain();eg.gain.value=0;
  eng.connect(ef).connect(eg).connect(ctx.destination);eng.start();eng._g=eg;
  const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  wind=ctx.createBufferSource();wind.buffer=buf;wind.loop=true;
  const wf=ctx.createBiquadFilter();wf.type='bandpass';wf.frequency.value=700;
  const wg=ctx.createGain();wg.gain.value=0;
  wind.connect(wf).connect(wg).connect(ctx.destination);wind.start();wind._g=wg;
 }catch(e){ctx=null;}}
 function tone(f,dur=.18,type='sine',vol=.16,when=0){if(!ctx||!on)return;
  const o=ctx.createOscillator(),g=ctx.createGain(),t0=ctx.currentTime+when;
  o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,t0);
  g.gain.exponentialRampToValueAtTime(.001,t0+dur);o.connect(g).connect(ctx.destination);
  o.start(t0);o.stop(t0+dur+.02);}
 return{
  unlock:ensure,
  toggle(){on=!on;if(!on&&ctx)ctx.suspend();if(on&&ctx)ctx.resume();return on;},
  update(thr,speed,playing){if(!ctx)return;
   eng.frequency.value=55+thr*95;eng._g.gain.value=playing?.028+thr*.05:0;
   wind._g.gain.value=playing?Math.min(.09,speed/6000):0;},
  chime(combo=0){tone(880+combo*90,.22);tone(1320+combo*90,.3,'sine',.12,.07);},
  thud(){tone(90,.25,'triangle',.25);},beep(){tone(1240,.12,'square',.07);},
  fanfare(){[523,659,784,1046].forEach((f,i)=>tone(f,.32,'triangle',.16,i*.13));},
 };
}
