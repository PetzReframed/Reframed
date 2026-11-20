// Keep gesture retries available after denied activation or an audio interruption.
export function createBrowserAudioUnlock({audio,target}){
 let disposed=false,pending=null,pendingActive=false;const waiters=new Set();
 function changed(){const running=!disposed&&audio.state==='running';if(!running&&!disposed&&audio.state!=='closed')return;for(const resolve of waiters)resolve(running);waiters.clear();}
 function waitUntilRunning(){if(disposed||audio.state==='closed')return Promise.resolve(false);if(audio.state==='running')return Promise.resolve(true);return new Promise(resolve=>{waiters.add(resolve);changed();});}
 function resume(){
  if(disposed||audio.state==='closed')return Promise.resolve(false);
  if(audio.state==='running'){changed();return Promise.resolve(true);}
  const activated=target.navigator?.userActivation?.isActive??true;
  if(pending&&(pendingActive||!activated))return pending;
  // A touch press may precede activation. Its pending resume must not swallow
  // the later trusted release; invoke that resume in the release's own stack.
  try{const attempt=Promise.resolve(audio.resume()).then(()=>{changed();return !disposed&&audio.state==='running';},()=>false).finally(()=>{if(pending===attempt)pending=null;});pending=attempt;pendingActive=activated;}
  catch{return Promise.resolve(false);}
  return pending;
 }
 const gesture=()=>{void resume();},events=['pointerdown','pointerup','keydown'];
 for(const type of events)target.addEventListener(type,gesture,{capture:true});
 audio.addEventListener?.('statechange',changed);
 return{resume,waitUntilRunning,dispose(){if(disposed)return;disposed=true;for(const type of events)target.removeEventListener(type,gesture,{capture:true});audio.removeEventListener?.('statechange',changed);changed();}};
}
