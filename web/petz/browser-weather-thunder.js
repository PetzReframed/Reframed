// A distant roll, generated once so a storm doesn't have to load another
// room's sound bank. Its noise is independent of the game's random sequence.
function rumble(context){
 const rate=16000,buffer=context.createBuffer(1,rate*4,rate),samples=buffer.getChannelData(0);
 let seed=48271,air=0,mid=0,low=0,sub=0,peak=0;
 for(let i=0;i<samples.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)|0;
  air+=0.11*(seed/2147483648-air);
  mid+=0.05*(air-mid);
  low+=0.023*(mid-low);
  sub+=0.01*(low-sub);
  // Let the higher frequencies fade first, with softer rolls in the tail.
  const t=i/rate,fade=1-i/(samples.length-1);
  const roll=0.45+0.55*Math.max(0,1-Math.abs(t-0.25)/0.4)+
   0.42*Math.max(0,1-Math.abs(t-1.1)/0.65)+0.3*Math.max(0,1-Math.abs(t-2.2)/0.6);
  samples[i]=(low-sub+0.7*fade*(mid-low))*Math.min(1,t*7)*fade*roll;
  peak=Math.max(peak,Math.abs(samples[i]));
 }
 const level=0.09/peak;
 for(let i=0;i<samples.length;i++)samples[i]*=level;
 return buffer;
}

export function createWeatherThunder(world,soundOutput){
 const {context}=soundOutput;
 let buffer=null,active=null;
 function release(source){
  source.onended=null;
  source.disconnect();
  active=null;
 }
 function stop(){
  if(!active)return;
  const source=active;
  release(source);
  source.stop();
 }
 function play(){
  if(active||context.state!=='running')return false;
  const shell=world.getShlGlobals();
  if(!shell.flag3ed||!shell.flag3ec||shell.flag3ee&&(!shell.flag28||shell.field274===5))return false;
  const {muted,volume,ambienceVolume}=soundOutput.snapshot();
  if(muted||!volume||!ambienceVolume)return false;
  buffer??=rumble(context);
  const source=context.createBufferSource();
  source.buffer=buffer;
  source.connect(soundOutput.destinationFor('ambience'));
  active=source;
  source.onended=()=>{if(active===source)release(source);};
  try{source.start();}catch(error){release(source);throw error;}
  return true;
 }
 return {play,stop};
}
