import {createNativeEditorBackdrop} from './native-editor-backdrop.js';
import {createNativeEditorPage} from './native-editor-page.js';
import {createNativeEditorAreaState} from './native-editor-area-state.js';
import {createNativeEditorAreaExit} from './native-editor-area-exit.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from './native-actor-storage.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_SCENE_KIND_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeLairPhases} from './native-lair-phases.js';
import {NATIVE_LAIR_TABLES,isNativeLairTable} from './native-family-room-lair.js';
import {nativeEditorAreaTables,isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {createNativeEditorOutline} from './native-editor-outline.js';
import {createNativeEditorObjectState} from './native-editor-object-state.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativeEditorOpen} from './native-editor-open.js';

// Editor DistributeMice1000f030..1000f15d uses the first Lair for every
// screened mouse. Its borrowed snapshot and Match occupy the actual0x1c frame.
export function createNativeEditorAreaLifecycle(world){
 const fail=n=>{throw Error(`Native Editor lifecycle requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name](...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const frames=createNativeWorldFrameOutput(world);
 function allocate(size){const p=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const error=call('getRawMemoryErrorState');error.parameter=String(size|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor allocation failed.'),{nativeCode:error.code});}
 // InitTempAlpo1000c510..1000c70d. Published drawing/Horizon owners survive
 // later failures; EH deletes only storage whose constructor has not returned.
 function initializeTemporary(area){
  const heap=nativeRuntimeMemoryFor(area),module=area.field0.module,tables=nativeEditorAreaTables(module),bytes=call('getNativeEditorAreaTemporaryStackBytes',0x14);
  if(!(bytes instanceof Uint8Array)||bytes.length!==0x14)fail('actual0x14 automatic storage');
  const frame=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,frame),rect=views.record(4,16);let unpublished=null;
  try{
   if(area.fielddd4!==22){
    rect.field0=0;rect.field4=0;rect.field8=500;rect.fieldc=500;
    const raw=allocate(0xac);heap.writePointer(frame,0,raw);unpublished=raw;
    const surfaces=createNativeWorldRendererSurfaces(world),surface=use('constructNativeEditorDrawPort',p=>surfaces.constructSurface(p),raw);
    surface.field0=tables.drawPort;unpublished=null;heap.writePointer(area,0xf24,surface);
    use('initializeNativeEditorDrawPort',(s,...args)=>surfaces.initializeSurface(s,...args),surface,rect,24,0,1,1);
    const application=world.global6587c0,listener=heap.bytes(area,0xdc0,4);
    if(nil(application))fail('Application listener vector');
    let found=0,count=application.field4;const searched=count>0?application.field0:null;
    for(;found<count;found++){const p=heap.readPointer(searched,found*4);if(heap.token(p)===heap.token(listener))break;}
    if(found===count){
     const wanted=(application.field4+1)|0;
     if(wanted>application.field8){
      const capacity=Math.max(wanted,application.field8<<1,1),old=application.field0;application.field8=capacity;
      const fresh=allocate(Math.imul(capacity,4)),initial=application.field4;application.field0=fresh;
      for(let i=0;i<initial;i++)heap.writePointer(fresh,i*4,null);
      const copied=application.field4,destination=application.field0;for(let i=0;i<copied;i++)heap.writePointer(destination,i*4,heap.readPointer(old,i*4));
      if(!nil(old))call('freeNativePetConstruction',old);
     }
     count=(application.field4+1)|0;const storage=application.field0;application.field4=count;heap.writePointer(storage,(count-1)*4,null);heap.writePointer(storage,(count-1)*4,listener);
    }
   }
   const editorMode=Number(area.fielddd4!==22);call('getShlGlobals').flag2e=editorMode;
   const outlines=createNativeEditorOutline(world);
   const virtual=(pointer,slot,...args)=>{const actor=pointer.execution?pointer:createNativeActorStorage(heap,heap.owner(pointer),'alpo'),table=actor.execution.field0;return use('invokeNativeEditorLifecycleVirtual',(a,t,s,...x)=>outlines.invoke(a,t,s,...x),actor,table,slot,...args);};
   if(nil(heap.readPointer(area,0xcf0))){
    // The frame's local is the same address; storing it as the sprite view keeps every later read of the published
    // +cf0 pointer (and a pet event's reference to the Horizon) on the sprite with its +130 virtual base, not the bare allocation.
    const raw=allocate(0x3ccc);heap.writePointer(frame,0,createNativeActorStorage(heap,raw,'alpo'));unpublished=raw;
    const actor=use('constructNativeEditorHorizon',(p,m,a)=>outlines.construct(p,m,a,'horizon',1),raw,module,area);unpublished=null;
    virtual(actor,0x314);
    use('registerNativeEditorHorizon',a=>createNativePetUtilitySprites(a,world).register(a),actor);
    use('unregisterNativeEditorHorizon',a=>createNativeAlpoDestruction(world).unregister(a),actor);
    heap.writePointer(area,0xcf0,actor);
   }
   if(area.fielddd4!==22){
    if(world.restoreNativeEditorState1000cba0===undefined)createNativeEditorAreaState(world).restore(area);else call('restoreNativeEditorState1000cba0',area);area.fielddd4=0;
    use('updateNativeEditorSelection10011680',a=>createNativeEditorObjectState(world).selection(a),area);use('restoreNativeEditorObjectState1000c980',a=>createNativeEditorObjectState(world).restore(a),area);
    use('showNativeEditorPage1000ff00',(a,page)=>createNativeEditorPage(world).show(a,page),area,area.fielddd4);use('updateNativeEditorBackdrop1000f300',(a,force)=>createNativeEditorBackdrop(world).update(a,force),area,1);
   }else{
    use('loadNativeEditorScene100101a0',(a,flag)=>createNativeEditorOpen(world).open(a,flag),area,0);use('updateNativeEditorBackdrop1000f300',(a,force)=>createNativeEditorBackdrop(world).update(a,force),area,1);use('restoreNativeEditorObjectState1000c980',a=>createNativeEditorObjectState(world).restore(a),area);
   }
   virtual(heap.readPointer(area,0xcf0),0x300);heap.releaseStackStorage(frame);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(!nil(unpublished))call('freeNativePetConstruction',unpublished);heap.releaseStackStorage(frame);}throw error;}
 }
 function distribute(area){
  const heap=nativeRuntimeMemoryFor(area),bytes=call('getNativeEditorAreaDistributeStackBytes',0x1c);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==0x1c)fail('actual0x1c automatic storage');
  const frame=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,frame);
  for(const o of[0,12,16,20])views.pointers.add(o);
  const vector=views.record(0,12),match=views.record(12,16);let ownsVector=false,ownsMatch=false;
  try{
   if(area.field684!==0){
    vector.field0=null;vector.field4=0;vector.field8=0;
    const raw=call('allocateNativePetConstruction',1);
    if(nil(raw)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor mouse vector allocation failed.'),{nativeCode:error.code});}
    heap.bytes(raw).fill(0);vector.field0=raw;ownsVector=true;
    frames.constructPredicate(match,0);match.field0=NATIVE_SCENE_KIND_PREDICATE;ownsMatch=true;
    const manager=world.global66a810;
    if(nil(manager))fail('Oberon registry');
    // ScreenList4c9720 flag0 aliases Oberon's live +4c/+50 vector.
    const projected={get field110(){return manager.field4c;},get field114(){return manager.field50;},flag109:0};
    createNativeSceneCandidateQuery(world).enumerate(projected,vector,match,0);
    ownsMatch=false;frames.destroyPredicate(match);
    for(let i=0;i<vector.field4;i++){
     const lair=heap.readPointer(area.field680,0);
     if(!nil(lair)){
      const host=(lair.execution??lair).field3430,table=host.field0,child=heap.readPointer(vector.field0,i*4);
      if(world.invokeNativeEditorLifecycleVirtual!==undefined)call('invokeNativeEditorLifecycleVirtual',host,table,0x14,child,0);
      else if(table===NATIVE_LAIR_TABLES.host){const owner=createNativeActorStorage(heap,heap.owner(host),'alpo');if(owner.execution.field3430!==host||!isNativeLairTable(owner.execution.field0))fail('owned Lair Host receiver');createNativeLairPhases(world).invokeHost(owner,table,0x14,child,0);} //49cdd0 centers once then4cdf00 removes the old parent.
      else fail('captured Lair Host +14');
     }
    }
    const rawVector=vector.field0;ownsVector=false;if(!nil(rawVector))call('freeNativePetConstruction',rawVector);
   }
   heap.releaseStackStorage(frame);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(ownsMatch)frames.destroyPredicate(match);if(ownsVector&&!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(frame);}throw error;}
 }
 function invoke(area,table,slot,...args){
  if(isNativeEditorAreaTable(table)){
   if(slot===0x70)return invoke(area,area.field0,0x78);
   if(slot===0x74)return invoke(area,area.field0,0x7c);
   if(slot===0x7c)return createNativeEditorAreaExit(world).exit(area);
   if(slot===0x90)return createNativeEditorAreaExit(world).killTemporary(area);
   if(slot===0x78)return use('enterNativeArea4aefd0',a=>createNativeAreaActivation(world).enter(a),area);
   if(slot===0x3c||slot===0x40)return 1;
   if(slot===0x54)return 2;
   if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x5c)return distribute(area);
   if(slot===0x8c)return initializeTemporary(area);
  }
  return call('invokeNativeEditorLifecycleVirtual',area,table,slot,...args);
 }
 return{distribute,initializeTemporary,invoke};
}
