import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {createNativeApplicationNotice} from './native-application-notice.js';

// Sprite_Pict click49f7c0..49f7ea and dropped49f7f0..49fa6c.
// The drop snapshot extends seven pixels below the frame. Region coverage
// retains the original summed-intersection rule, including overlapping cells.
export function createNativePictureFrameInteractions(world){
 const nil=x=>x===null||x===0,low=x=>Number(x)&255;
 const fail=x=>{throw Error('Native Picture Frame interaction requires '+x+'.');};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail('synchronous '+n);return r;};
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 function frame(actor,n){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativePictureFrameStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail(n+' automatic bytes');const raw=h.registerStackStorage(bytes);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function virtual(actor,table,slot,...args){
  if(world.invokeNativePictureFrameInteractionVirtual!==undefined)return call('invokeNativePictureFrameInteractionVirtual',actor,table,slot,...args);
  if(slot===0x28){const source=createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args),rect={};for(const [k,n]of[['field0','left'],['field4','top'],['field8','right'],['fieldc','bottom']])Object.defineProperty(rect,k,{get:()=>source[n]});return rect;}
  if(slot===0x214)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
  if(isNativePictureFrameTable(table)){
   if(slot===0x174){actor.execution.flag3669=low(args[0]);return;}
   if(slot===0x2a8&&args[0]===5)return createNativeFamilyRoomToyPhases(world).soundEvent(actor,'picture',...args);
   return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  }
  return call('invokeUnknownNativePictureFrameInteractionVirtual',actor,table,slot,...args);
 }
 const v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args);
 const overlap=(a,b)=>b.field0<a.field8&&b.field4<a.fieldc&&b.field8>a.field0&&b.fieldc>a.field4;
 function covers(region,r,f){
  const manager=region.field2c;
  if(!nil(manager))return low(world.invokeNativePictureFrameRegionVirtual===undefined?createNativeAreaPermissions(world).modifier(manager,manager.field0,0,region.field30,r):call('invokeNativePictureFrameRegionVirtual',manager,manager.field0,0,region.field30,r));
  if(r.field0<region.field1c||r.field0>region.field24||r.field4<region.field20||r.field4>region.field28||r.field8<region.field1c||r.field8>region.field24||r.fieldc<region.field20||r.fieldc>region.field28)return false;
  const need=Math.imul((r.fieldc-r.field4)|0,(r.field8-r.field0)|0),locals=f.v.record(0,8);locals.field0=0;locals.field4=0;let offset=0;
  // The retired predicate's bytes become the temporary intersection rectangle.
  for(const at of[36,40,44])f.v.pointers.delete(at);
  const out=f.v.record(36,16);
  while(locals.field4<region.field4){
   const q=createNativeHeapRecordViews(f.h,region.field0).record(offset,16);
   if(overlap(q,r)){out.field0=Math.max(r.field0,q.field0);out.field4=Math.max(r.field4,q.field4);out.field8=Math.min(r.field8,q.field8);out.fieldc=Math.min(r.fieldc,q.fieldc);}else out.field0=out.field4=out.field8=out.fieldc=0;
   locals.field0=(locals.field0+Math.imul((out.fieldc-out.field4)|0,(out.field8-out.field0)|0))|0;
   if(locals.field0>=need)return true;
   locals.field4=(locals.field4+1)|0;offset=(offset+16)|0;
  }
  return false;
 }
 function dropped(actor,first,second){
  const s=actor.execution,f=frame(actor,52);for(const o of[8,36,40,44])f.v.pointers.add(o);
  const vector=f.v.record(8,12),rect=f.v.record(20,16),predicate=f.v.record(36,16),predicates=createNativeWorldFrameOutput(world);let stage=-1;
  vector.field0=null;vector.field4=vector.field8=0;
  try{
   const backing=call('allocateNativePetConstruction',1);
   if(nil(backing)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Picture Frame drop allocation failed.'),{nativeCode:e.code});}
   vector.field0=backing;stage=0;
   const own=v(actor,0x28);rect.field0=own.field0;rect.field8=own.field8;rect.field4=own.field4;rect.fieldc=(own.fieldc+7)|0;
   predicates.constructPredicate(predicate,0);stage=1;
   const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return predicates.invokePredicate;const value=o[k];return typeof value==='function'?value.bind(world):value;}});
   use('enumerateNativePictureFrameDrop',(scene,out,p)=>createNativeSceneCandidateQuery(adapter).query(scene,out,p,0),world.global66a820,vector,predicate);
   stage=0;predicates.destroyPredicate(predicate);let mounted=true;
   for(let i=0;i<vector.field4;i++){
    const other=f.h.readPointer(vector.field0,i*4);if(f.h.token(other)===f.h.token(actor))continue;
    const cursor=use('getNativeCursorSprite4ba5a0',()=>world.global66a338);if(f.h.token(other)===f.h.token(cursor))continue;
    if(!low(v(other,0x214)))continue;
    const current=f.h.readPointer(vector.field0,i*4),bounds=v(current,0x28);
    if(overlap(rect,bounds)){mounted=false;break;}
   }
   if(mounted){const bytes=f.h.bytes(actor,0x3bd0,8);mounted=!(new DataView(bytes.buffer,bytes.byteOffset,8).getFloat64(0,true)>1);}
   if(mounted){const host=s.field3b64,area=nil(host)?null:use('castNativePictureFrameDropArea',h=>castNativeStartupArea(h,world),host),region=use('getNativePictureFrameDropRegion',(a,t)=>createNativeAreaPermissions(world).invoke(a,t,0xb0,3),area,area?.field0);mounted=Boolean(covers(region,rect,f));}
   if(mounted){v(actor,0x174,0);const table=s.field0;s.field3b6c=-50000;s.flag3b78=1;virtual(actor,table,0x2a8,5,-1);use('releaseNativePictureFrame',(a,x,y)=>createNativeToyPickup(world,virtual).release(a,x,y),actor,'MountedA','HangingA');}
   else{v(actor,0x174,1);s.field3b6c=0;use('releaseNativePictureFrame',(a,x,y)=>createNativeToyPickup(world,virtual).release(a,x,y),actor,first,second);}
   const allocation=vector.field0;stage=-1;if(!nil(allocation))call('freeNativePetConstruction',allocation);f.release();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)predicates.destroyPredicate(predicate);if(stage>=0&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}f.release();}throw e;}
 }
 function clicked(actor){const f=frame(actor,20);try{f.v.record(0,20).field0=13;f.h.writePointer(f.raw,12,actor);use('queueNativePictureFrameNotice',(owner,row)=>createNativeApplicationNotice(world).queue(owner,row),world.global6587e0,f.raw);f.release();}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 return{dropped,clicked,virtual};
}
