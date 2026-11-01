import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeRetainedVector,nativeBallStateCapacity} from './native-retained-vector.js';
import {NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES as T} from './native-script-sprite-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';

// ScriptSprite47f200..47f393 and47f3a0..47f4a0; Ballz454940..454a62,
// 454a70..454ad5. Every attachment owns intrusive references in the live
// BallState retained vector. Clearing retains its allocation and pose words.
export function createNativeScriptAttachmentCore(world){
 const nil=value=>value===null||value===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native script attachment core requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native script attachment core requires synchronous ${name}.`);return r;};
 const pet=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const known=t=>t===NATIVE_MOUSE_SPRITE_TABLES.root||pet(t)||t===T.root||nativeFamilyRoomToyKind(t)||isNativeCaseTable(t)||nativeAdoptionBallKind(t)||isNativeEnchantedBoxTable(t)||['milk','bone','stick','tug','autoroll'].includes(nativeStarterToyKind(t)); //every ball, chew, disc, doll, Plush, EdibleSprite, Auto-Rolling Ball, Enchanted Box and Haunted Box module imports 47f200/47f3a0/420c10/4207b0
 const arrays=new WeakMap();
 // Rows past the live count (or destroyed by a clear) keep stale +c words that
 // may name freed sprites; native reconstructs them before use, so the canonical
 // row is chosen without reading its contents (row 0 resolves to the raw owner).
 function rows(raw){
  if(Array.isArray(raw)||nil(raw))return raw;
  const heap=nativeRuntimeMemoryFor(raw),owner=heap.owner(raw);if(arrays.has(owner))return arrays.get(owner);
  const views=createNativeHeapRecordViews(heap,owner),result=[];
  for(let offset=0;offset<heap.bytes(owner).length;offset+=16){for(const rel of[0,4,8,12])views.pointers.add(offset+rel);const row=views.record(offset,16),live=heap.resolvePointer(heap.token(row));result.push(live!==null&&typeof live==='object'&&!ArrayBuffer.isView(live)?live:row);}
  heap.bindView(result,owner);arrays.set(owner,result);return result;
 }
 const services={
  allocateRetainedReferences:size=>rows(call('allocateNativePetConstruction',size)),
  freeRetainedReferences:raw=>call('freeNativePetConstruction',raw),
  assignBallStateReference:(ref,resource)=>links.assign(ref,resource),
  destroyRetainedReference:(ref,flags)=>destroy(ref,flags),
  resolveReferenceLinkHead:(resource,offset)=>(resource.execution??resource)[`field${offset.toString(16)}`],
  linkBallStateResource(ref,table,resource,offset){if(table!==T.scriptReference)return call('linkBallStateResource',ref,table,resource,offset);links.link(ref,services.resolveReferenceLinkHead(resource,offset));},
 };
 const scoped=new Proxy(world,{get(object,key){const value=Reflect.get(object,key,object);return value===undefined?services[key]:typeof value==='function'?value.bind(world):value;}}),links=createNativeReferenceLink(scoped),vectors=createNativeRetainedVector(scoped);
 function destroy(ref,flags){if(ref.field0===NATIVE_REFERENCE_LINK_VTABLE)return links.destroy(ref,flags);return call('destroyNativeScriptAttachmentReference',ref,ref.field0,8,flags);}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeScriptAttachmentCoreVirtual!==undefined)return call('invokeNativeScriptAttachmentCoreVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x104)return clear(actor);
   if(slot===0xfc)return attach(actor,...args);
   if(slot===0x28){const rect=createNativeFramePointVirtuals(world).invoke(actor,table,slot),native={};for(const [field,name]of [['field0','left'],['field4','top'],['field8','right'],['fieldc','bottom']])Object.defineProperty(native,field,{get:()=>rect[name]});return native;}
   if(slot===0x48&&table!==T.root)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);
  }
  return call('invokeUnknownNativeScriptAttachmentCoreVirtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function ballAttach(actor,target,mode,ball){
  const s=actor.execution;
  if(mode===1){links.assign(s.field329c.fieldc,target);return;}
  if(mode!==0)return;
  const retained=s.field329c,required=(ball+1)|0;
  if(required>retained.field4){
   const facade={get field0(){return rows(retained.field0);},set field0(value){retained.field0=value;},get field4(){return retained.field4;},set field4(value){retained.field4=value;},get field8(){return retained.field8;},set field8(value){retained.field8=value;}};
   if(required>retained.field8)vectors.resize(facade,nativeBallStateCapacity(retained,required));
   const count=retained.field4;
   if(required>count)vectors.construct(rows(retained.field0),(count<<4)>>>0,(required-count)|0);
   else if(required<count){const storage=rows(retained.field0);for(let i=0;i<((count-required)>>>0);i++)destroy(storage[required+i],0);}
   retained.field4=required;
  }
  // Native rereads the pose's retained owner after reserve/construct callbacks.
  links.assign(rows(s.field329c.field0)[ball],target);
 }
 function clearBall(actor){
  const retained=actor.execution.field329c,count=retained.field4,storage=rows(retained.field0);
  for(let index=0;index<(count>>>0);index++)destroy(storage[index],0);
  retained.field4=0;const ref=retained.fieldc;if(!nil(ref.fieldc)){links.detach(ref);ref.fieldc=null;}
 }
 function attach(actor,target,direction,mode,ball,targetBall){
  const s=actor.execution;if(!nil(s.field32fc))child(actor,0x104);
  links.assign(s.field32f0,target);
  if(direction===1){
   links.assign(s.field3314,target);s.field3310=ball;links.assign(target.execution.field3300,actor);target.execution.field3310=targetBall;
   const table=target.execution.field0,rect=child(actor,0x28);invoke(target,table,0x48,rect,0);
  }else if(direction===0){
   links.assign(target.execution.field3314,actor);target.execution.field3310=targetBall;links.assign(s.field3300,target);s.field3310=ball;
   const table=s.field0,rect=child(target,0x28);invoke(actor,table,0x48,rect,0);
  }
  if(world.attachNativeBallStateSprite454940!==undefined)call('attachNativeBallStateSprite454940',s.field3080,s.field31b8,target,mode,ball);else ballAttach(actor,target,mode,ball);
  return target;
 }
 function clear(actor){
  const s=actor.execution,ballz=s.field3080,saved=s.field32fc;
  if(!nil(ballz)){if(world.clearNativeBallStateSprites454a70!==undefined)call('clearNativeBallStateSprites454a70',ballz,s.field31b8);else clearBall(actor);}
  links.assign(s.field3300,null);s.field3310=-1;links.assign(s.field3314,null);
  if(!nil(s.field32fc)){
   let ref=s.field32fc.execution.field3300;if(!nil(ref.fieldc)){links.detach(ref);ref.fieldc=null;}
   s.field32fc.execution.field3310=-1;
   ref=s.field32fc.execution.field3314;if(!nil(ref.fieldc)){links.detach(ref);ref.fieldc=null;}
   ref=s.field32f0;if(!nil(ref.fieldc)){links.detach(ref);ref.fieldc=null;}
  }
  return saved;
 }
 return{attach,clear,ballAttach,clearBall,invoke};
}
