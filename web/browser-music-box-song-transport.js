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
 function resume(){const row=resolve();if(!row||!paused||!canPlay())return false;checked(row,0x30,0,0,1);row.flag150=0;paused=false;return true;}
 function stop(){const row=resolve();if(!row){saved=null;paused=false;return false;}checked(row,0x48);row.flag150=0;checked(row,0x34,0);saved=null;paused=false;return true;}
 function invalidate(){saved=null;paused=false;}
 return Object.freeze({capture,pause,resume,stop,invalidate,snapshot:()=>({valid:!!resolve(),paused})});
}
