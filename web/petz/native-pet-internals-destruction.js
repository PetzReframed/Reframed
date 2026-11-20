import {createNativeReferenceLink,destroyNativeReferenceArray} from './native-reference-link.js';
import {createNativeInteractionTokens} from './native-petting-cleanup.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';

// PetzInternals4cff20..4d00b1, SocialAwareness4cfd10..4cfd90;
// EH5deb38/map5deb58: vector48ec failure unwinds48e0 then social/refs/event.
// The failed vector itself is not retried or freed by that unwind state.
export function createNativePetInternalsDestruction(world){
 const links=createNativeReferenceLink(world),interaction=createNativeInteractionTokens(world);
 const free=p=>{if(typeof world.freeNativePetConstruction!=='function')throw Error('Native pet internals destruction requires freeNativePetConstruction.');const r=world.freeNativePetConstruction(p);if(r?.then)throw Error('Native pet internals destruction requires synchronous freeNativePetConstruction.');};
 function vector(v){
  const raw=v.field0,count=v.field4,heap=nativeRuntimeMemoryFor(raw);
  let rows=raw;
  if(heap){
   const views=createNativeHeapRecordViews(heap,heap.owner(raw));
   if(!Number.isInteger(count)||count<0||count*16>heap.bytes(raw).length)throw Error('Native pet internals destruction requires bounded reference vector.');
   const start=heap.bytes(raw).byteOffset-views.backing.byteOffset;
   rows=Array.from({length:count},(_,i)=>{const at=start+i*16;for(const offset of [0,4,8,12])views.pointers.add(at+offset);return views.record(at,16);});
  }
  destroyNativeReferenceArray(rows,0,count,world);
  const live=v.field0;if(live!==null&&live!==0){free(live);v.field0=null;}
 }
 function social(actor){for(const offset of [0x48d0,0x48c0,0x48b0])links.destroy(actor.execution['field'+offset.toString(16)],0);}
 function destroy(actor){
  const s=actor.execution;
  const steps=[()=>interaction.destroy(s.field3ea4),
   ...[0x3ed8,0x3ee8,0x3ef8,0x3f08,0x3f18,0x3f28].map(offset=>()=>links.destroy(s['field'+offset.toString(16)],0)),
   ()=>social(actor),()=>vector(s.field48e0)];
  let state=8;
  try{
   vector(s.field48ec);state=7;steps[8]();state=6;steps[7]();
   for(let i=6;i>=1;i--)steps[i]();state=-1;steps[0]();
  }catch(error){if(Number.isInteger(error?.nativeCode))while(state>=0){const step=state--;steps[step]();}throw error;}
 }
 return{destroy,social,vector};
}
