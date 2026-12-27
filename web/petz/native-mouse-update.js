import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {nativePetStartupWorldReferencesFor} from './native-pet-startup-world-references.js';
import {runNativeAlpoUpdate} from './native-pet-update.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeMouseStateMachine} from './native-mouse-state-machine.js';
import {createNativeShiftSpriteUpdate} from './native-shift-sprite-update.js';
// Mouse Host8,4cb850..4cba6d. Automatic references retain the distinct
// inline retirement sequences; trait storage and both state machines stay live.
export function createNativeMouseUpdate(world,updateScenePhase){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Mouse update requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Mouse update requires synchronous ${n}.`);return r;};
 let linksCache,biorhythmCache,shiftSpriteCache,framePointsCache;
 const stateMachines=new WeakMap();
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeMouseUpdateVirtual!==undefined)return call('invokeNativeMouseUpdateVirtual',actor,table,slot,...args);
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root){
   if(slot===0x350)return nativePetStartupWorldReferencesFor(world).shelfHere();
   if(slot===0x108)return (shiftSpriteCache??=createNativeShiftSpriteUpdate(world)).updateShiftSprite(actor);
  }
  if(slot===0x34){const p=(framePointsCache??=createNativeFramePointVirtuals(world)).invoke(actor,table,slot);args[0].field0=p.x;args[0].field4=p.y;return args[0];}
  if(slot===0x28){const r=(framePointsCache??=createNativeFramePointVirtuals(world)).invoke(actor,table,slot);return {get field0(){return r.left;},get field4(){return r.top;},get field8(){return r.right;},get fieldc(){return r.bottom;}};}
  return call('invokeUnknownNativeMouseUpdateVirtual',actor,table,slot,...args);
 }
 function run(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMouseUpdateStackBytes',actor,40);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==40)throw Error('Native Mouse update requires shared actor and 40 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=linksCache??=createNativeReferenceLink(world),refs=nativePetStartupWorldReferencesFor(world);let active=null;
  for(const offset of [8,24])for(const field of [0,4,8,12])views.pointers.add(offset+field);
  const retireFirst=r=>{const next=r.field4;active=null;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}};
  try{
   if(world.runNativeMouseAlpoUpdate===undefined)runNativeAlpoUpdate(actor,world,updateScenePhase);else call('runNativeMouseAlpoUpdate',actor);
   let inside=true;const state=s.field3d04;
   if(state!==6&&state!==7){
    const ref=refs.caseReference(views.record(24,16));active=ref;const target=ref.fieldc,table=s.field0;
    const point=invoke(actor,table,0x34,views.record(0,8)),rect=invoke(target,target.execution.field0,0x28),x=point.field0;
    inside=false;if(x>=rect.field0&&x<rect.field8){const y=point.field4;inside=y>=rect.field4&&y<rect.fieldc;}
    retireFirst(ref);
   }
   if(s.flag3d5c&&!inside)s.field3b6c=-40000;
   else if((Number(invoke(actor,s.field0,0x350))&255)&&!inside){
    const ref=refs.caseReference(views.record(8,16));active=ref;const target=ref.fieldc;
    links.assign(s.field3b7c,target);s.field3b8c=nil(target)?-1:0;
    active=null;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(ref);
   }
   const biorhythms=biorhythmCache??=createNativePetBiorhythmUpdate(world);
   let traitArray=s.field3d4c.field0,traits=createNativeHeapRecordViews(heap,traitArray);
   for(let offset=0;offset<176;offset+=44){const current=s.field3d4c.field0;if(current!==traitArray){traitArray=current;traits=createNativeHeapRecordViews(heap,traitArray);}traits.pointers.add(offset);const trait=traits.record(offset,44);biorhythms.traitVirtual(trait,trait.field0,8);}
   let states=stateMachines.get(actor);if(!states){states=createNativeMouseStateMachine(world,actor);stateMachines.set(actor,states);}
   const machine=s.field3d48;states.invoke(machine,machine.field0,0x10);
   const embedded=s.field3d00;states.invoke(embedded,embedded.field0,0x10);
   invoke(actor,s.field0,0x108);
   const sliders=s.field3d58;if(!nil(sliders))call('updateNativeMouseSliders4dcf30',sliders);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
  heap.releaseStackStorage(raw);
 }
 return{run,invoke};
}
