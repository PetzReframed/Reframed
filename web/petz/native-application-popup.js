import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// Complete405b70..405cdb. The custom407cc0 presentation is an explicit host
// boundary: browsers own their popup window/event transport, not Win32 hooks.
export function createNativeApplicationPopup(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native application popup requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native application popup requires synchronous ${n}.`);return r;},shell=()=>call('getShlGlobals');
 function show(_app,record){
  const heap=nativeRuntimeMemoryFor(record);if(!heap)throw Error('Native application popup requires shared command storage.');
  const bytes=heap.bytes(record),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  shell().flag554=1;
  const kind=d.getInt32(0,true);let menu;let custom=false,owner;
  if(kind===8)menu=heap.readPointer(record,4);
  else{custom=Boolean(shell().flag50c)&&shell().field274!==5;menu=heap.readPointer(record,4);if(custom)owner=world.global658868;}
  const hwnd=shell().field540,sy=shell(),oy=shell(),y=(sy.field508+oy.field2c0)|0,sx=shell(),ox=shell(),x=(sx.field504+ox.field2bc)|0;
  if(kind===8)menu=call('getSubMenu',menu,0);
  if(custom)call('showNativeBrowserPopup407cc0',owner,menu,0,x,y,0,hwnd,0);
  else call('trackPopupMenu',menu,0,x,y,0,hwnd,0);
  shell().field504=0;shell().field508=0;shell().flag50c=0;
 }
 return{show};
}
