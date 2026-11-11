// Port transport for one Music Box song. The caller owns native task ordering,
// actor lifetime and native playing/countdown fields; this owns no native bytes.
export function createMusicBoxSongTransport({cache,invoke,live,canPlay}){
 let saved=null,paused=false;
 const words=h=>Array.from(h,x=>x|0);
 function resolve(){
  if(!saved||!live())return null;
  const {count,slots}=cache(),h=saved.handle,index=h[0];
  if(index<0||index>=count)return null;
  const row=slots[index],current=row&&words(row.handle);
  if(!current||!current.every((n,i)=>n===h[i])||!(current[2]&255)||row.field120!==saved.buffer)return null;
  return row;
 }
 function checked(row,slot,...args){const result=invoke(row.field120,slot,...args);if(result!==0)throw Object.assign(Error('Music Box sound operation failed.'),{hresult:result});}
 function capture(handle){
  saved=null;paused=false;
  const h=words(handle);if(h.length!==5||!(h[2]&255)||!live())return false;
  const {count,slots}=cache();if(h[0]<0||h[0]>=count)return false;
  const row=slots[h[0]];if(!row||!words(row.handle).every((n,i)=>n===h[i])||!row.field120)return false;
  saved={handle:h,buffer:row.field120};return true;
 }
 function pause(){const row=resolve();if(!row)return false;if(paused)return true;checked(row,0x48);row.flag150=0;paused=true;return true;}
 // loop false resumes the song to play to its end once (DSBPLAY_LOOPING clear).
 function resume(loop=true){const row=resolve();if(!row||!paused||!canPlay())return false;checked(row,0x30,0,0,loop?1:0);row.flag150=0;paused=false;return true;}
 function stop(){const row=resolve();if(!row){saved=null;paused=false;return false;}checked(row,0x48);row.flag150=0;checked(row,0x34,0);saved=null;paused=false;return true;}
 function invalidate(){saved=null;paused=false;}
 // GetStatus (+24): DSBSTATUS_PLAYING; null when the song's buffer is gone.
 function playing(){const row=resolve();if(!row)return null;const status={value:0};checked(row,0x24,status);return (status.value&1)!==0;}
 // Play (+30) on a playing buffer changes only its looping flag; a stopped one is left stopped.
 function setLoop(loop){if(paused||!playing())return false;checked(resolve(),0x30,0,0,loop?1:0);return true;}
 return Object.freeze({capture,pause,resume,stop,invalidate,playing,setLoop,snapshot:()=>({valid:!!resolve(),paused})});
}
