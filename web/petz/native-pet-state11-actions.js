import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativePetStateEnterDoor} from './native-pet-state-enter-door.js';
// Pet+4e4,50b560..50b6a7; +4ec,50ba00..50ba31. The overlap gate
// compares target bottom minus owner top with50, not intersection height.
export function createNativePetState11Actions(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native State11 actions require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native State11 actions require synchronous ${n}.`);return r;};
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState11ActionsVirtual!==undefined)return call('invokeNativeState11ActionsVirtual',actor,table,slot,...args);
  if(known(table)){if(slot===0x4e4)return suitable(actor,...args);if(slot===0x4ec)return complete(actor,...args);if(slot===0x328)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);}
  return call('invokeUnknownNativeState11ActionsVirtual',actor,table,slot,...args);
 }
 function manager(actor,m,table,slot,...args){
  if(world.invokeNativeState11ActionsManagerVirtual!==undefined)return call('invokeNativeState11ActionsManagerVirtual',actor,m,table,slot,...args);
  if(world.callNativePetManagerVirtual!==undefined)return call('callNativePetManagerVirtual',m,slot,...args);
  if(table?.address!==0x5bf1ec)return call('invokeUnknownNativeState11ActionsManagerVirtual',actor,m,table,slot,...args);
  const next=(s,...a)=>createNativePetStateEnterDoor(world).managerVirtual(m,s,...a);
  if(slot===0x5c){m.field14[0].field74=args[0];return next(0x14);}
  if(slot===0x2c){const value=Number(args[0])&255;if(value===m.flag20)return;m.flag20=value;if(!value)return;const current=m.field14[0];if(current.flag138){next(0x24,0,1);return next(0x14);}if(current.field4!==-1)return next(0x5c,2);return;}
  return call('invokeUnknownNativeState11ActionsManagerVirtual',actor,m,table,slot,...args);
 }
 function complete(actor,flag){
  if(Number(flag)&255){const m=actor.execution.field3d50;if(!m.flag20)return manager(actor,m,m.field0,0x2c,1);}
  const m=actor.execution.field3d50;return manager(actor,m,m.field0,0x5c,3);
 }
 function edge(shell,offset){const heap=nativeRuntimeMemoryFor(shell);if(heap){const b=heap.bytes(shell,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}const r=shell.field2ac;return typeof r==='object'?r[['left','top','right','bottom'][(offset-0x2ac)/4]]:shell['field'+offset.toString(16)];}
 function suitable(actor,target){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeState11ActionsStackBytes',32);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native State11 actions require shared actor and32 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw),own=v.record(0,16),other=v.record(16,16),shell=()=>call('getShlGlobals');
  const center=r=>{const x=Math.trunc(((r.field0+r.field8)|0)/2)|0,top=r.field4,bottom=r.fieldc;return{x,y:Math.trunc(((bottom+top)|0)/2)|0};};
  const inside=p=>{const sh=shell();return p.x>=edge(sh,0x2ac)&&p.x<edge(sh,0x2b4)&&p.y>=edge(sh,0x2b0)&&p.y<edge(sh,0x2b8);};
  function body(){
   const host=target.execution.field3b64;if(nil(host)||nil(castNativeStartupArea(host,world)))return 0;
   invoke(actor,actor.execution.field0,0x328,own,actor);invoke(actor,actor.execution.field0,0x328,other,target);
   if(own.field0>=other.field8)return 0;const top=own.field4,bottom=other.fieldc;
   if(top>=bottom||own.field8<=other.field0||own.fieldc<=other.field4||((bottom-top)|0)<=50)return 0;
   shell(); // Original unused4783f0 call precedes the midpoint loads.
   if(inside(center(own)))return 1;return Number(inside(center(other)));
  }
  try{const result=body();heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{invoke,suitable,complete};
}
