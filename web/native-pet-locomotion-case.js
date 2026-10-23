import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStartupWorldReferences,castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
// Complete528c30..528f5b. Owns two separate case-reference lifetimes and an
// owning16-byte reference vector; only native exceptions enter C++ cleanup.
// Unknown child virtuals and490880 fixed-table translation remain explicit.
export function createNativePetLocomotionCase(world){
 const fail=n=>{throw new Error(`Native pet locomotion case requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=v=>v===null||v===0,low=v=>(Number(v)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),state=a=>a.execution??a;
 const links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world);
 function invoke(actor,table,slot,...args){
  if(slot===0x54c&&known(table))return run(actor);
  if(world.invokeNativePetLocomotionCaseVirtual!==undefined)return call('invokeNativePetLocomotionCaseVirtual',actor,table,slot,...args);
  if(known(table)&&slot===0x384)return createNativePetSocialObjects(world).query(actor,...args);
  if(known(table)&&slot===0x350)return refs.shelfHere();
  if(slot===0x28||known(table)&&slot===0x328)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
  if(world.invokeNativePetLocomotionVirtual!==undefined)return call('invokeNativePetLocomotionVirtual',actor,table,slot,...args);
  return call('invokeUnknownNativePetLocomotionVirtual',actor,table,slot,...args);
 }
 const child=(a,slot,...args)=>invoke(a,state(a).field0,slot,...args);
 const overlap=(a,b)=>b.field0<a.field8&&b.field4<a.fieldc&&b.field8>a.field0&&b.fieldc>a.field4;
 function run(actor){
  const s=state(actor);let reference=null,vector=null,stage=-1;
  function retireCase(){const r=reference;reference=null;stage=-1;r.field0={address:0x5b1524};links.destroy(r,0);}
  function atPointer(pointer,i){const heap=nativeRuntimeMemoryFor(pointer);if(!heap)fail('shared reference-vector backing');const owner=heap.owner(pointer),base=heap.bytes(pointer).byteOffset-heap.bytes(owner).byteOffset+i*16,v=createNativeHeapRecordViews(heap,owner);for(const n of [0,4,8,12])v.pointers.add(base+n);const projected=v.record(base,16),reference=heap.resolvePointer(heap.token(projected));if(reference!==projected)for(const n of [0,4,8,12])Object.defineProperty(reference,`field${n.toString(16)}`,{configurable:true,get:()=>heap.readPointer(owner,base+n),set:value=>heap.writePointer(owner,base+n,value)});return reference;}
  function retireVector(){const pointer=vector.field0,count=vector.field4;stage=-1;for(let i=0;i<(count>>>0);i++){const ref=atPointer(pointer,i),table=ref.field0;if(table===NATIVE_SPRITE_REFERENCE_LINK_VTABLE||table?.address===0x5b1524)links.destroy(ref,0);else call('invokeNativeLocomotionReferenceVirtual',ref,table,8,0);}if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);}
  const at=i=>atPointer(vector.field0,i);
  const random=(lo,hi)=>(((call('nextRandom')>>2)%((hi-lo+1)|0))+lo)|0;
  try{
   if(low(child(actor,0x350))){reference=refs.caseReference();stage=0;const accepted=low(child(actor,0x1b8,reference.fieldc,1));retireCase();
    if(accepted){reference=refs.caseReference();stage=1;const target=reference.fieldc,own=child(actor,0x28),other=child(target,0x28),intersects=overlap(own,other);retireCase();if(intersects)return;}
   }
   const raw=call('allocateNativePetConstruction',1);if(nil(raw)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native locomotion temporary allocation failure.'),{nativeCode:e.code});}nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);vector={field0:raw,field4:0,field8:0};stage=2;
   const count=child(actor,0x384,0,0,vector,0,0),rect=child(actor,0x28),left=(rect.field0+10)|0,top=(rect.field4+10)|0,right=(rect.field8-10)|0,bottom=(rect.fieldc-10)|0;
   for(let i=0;i<count;i++){
    let target=at(i).fieldc;if(nil(target)||target===s.field3dd4||child(actor,0x33c,target)!==0)continue;
    if(child(at(i).fieldc,0x18c,8)>=100)continue;
    const attachment=state(at(i).fieldc).field3b64;if(nil(attachment)||nil(castNativeStartupArea(attachment,world)))continue;
    const out={};child(actor,0x328,out,at(i).fieldc);
    if(!(left<out.field8&&top<out.fieldc&&right>out.field0&&bottom>out.field4))continue;
    const delta={field0:0,field4:0};
    if(!low(child(at(i).fieldc,0x260))){const distance=random(5,15),angle=child(actor,0x374,actor),next=(angle+random(-40,40))|0;call('translateNativeLocomotionPoint490880',delta,next,distance);const selected=at(i).fieldc,y=delta.field4,x=delta.field0;child(selected,0x298,{},x,y);}
    if(low(child(actor,0x2b8,80)))child(at(i).fieldc,0x274,actor);
   }
   retireVector();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===0||stage===1)retireCase();else if(stage===2)retireVector();}throw error;}
 }
 return {run,invoke};
}
