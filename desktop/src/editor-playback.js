// The Basic Petz Editor advances numbered clips at 15 frames per second.
// Sample elapsed time on capture too, since hidden tabs suspend animation callbacks.
export function playClip(clip,position,pen,signal,fail,page=globalThis){
 const {frames}=clip,{frame:first,speed,loop}=position;
 let handle,stopped=false;
 const started=page.performance.now();
 function stop(){
  if(stopped)return;
  stopped=true;
  if(handle!==undefined)page.cancelAnimationFrame(handle);
  signal.removeEventListener('abort',stop);
  position.playing=false;
  clip.dispose();
  clip=null;
 }
 function draw(frame){
  try{
   const image=clip.draw(frame);
   position.frame=frame;
   position.globalFrame=clip.firstGlobalFrame+frame;
   pen.place(position,image);
  }catch(error){stop();throw error;}
 }
 function sync(){
  if(stopped)return;
  const step=first+Math.floor((page.performance.now()-started)*15*speed/1000);
  const frame=loop?step%frames:Math.min(step,frames-1);
  if(frame!==position.frame)draw(frame);
  if(!loop&&frame===frames-1)stop();
 }
 function tick(){
  try{sync();}
  catch(error){fail(error);return;}
  if(!stopped)handle=page.requestAnimationFrame(tick);
 }
 position.frames=frames;
 position.playing=true;
 signal.addEventListener('abort',stop,{once:true});
 draw(first);
 if(!speed||frames===1||!loop&&first===frames-1)stop();
 else handle=page.requestAnimationFrame(tick);
 return {position,sync,stop};
}
