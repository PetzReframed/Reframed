import {createNativeHostObjectSaving} from './native-host-object-saving.js';
import {createNativeMouseSpriteInitialization} from './native-mouse-sprite-initialization.js';
import {createNativeMouseStateMachine,NATIVE_MOUSE_STATE_MACHINE_TABLE} from './native-mouse-state-machine.js';
import {initializeNativeBehaviorRegistryEntries} from './native-behavior-registry.js';
import {registerNativeAffinityGoals} from './native-affinity-goals.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeMouseSpriteConstruction} from './native-mouse-sprite-construction.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE} from './native-world-controller-construction.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
// Entire4f21e0..4f23f4. Oberon4ccac0 and MouseSprite Init use their
// recovered coordinators; child failures must never advance startup.
export function createNativeApplicationWorldInitialization(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native application world initialization requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native application world initialization requires synchronous ${n}.`);return r;};
 const virtual=(owner,table,slot,...args)=>world.invokeNativeApplicationWorldVirtual===undefined&&table===NATIVE_MOUSE_STATE_MACHINE_TABLE?createNativeMouseStateMachine(world).invoke(owner,table,slot,...args):call('invokeNativeApplicationWorldVirtual',owner,table,slot,...args);
 const use=(address,f,...args)=>world[`nativeApplicationInitialize${address}`]===undefined?f(...args):call(`nativeApplicationInitialize${address}`,...args);
 const rows=createNativeSocialCandidateQuery(world),adapter=Object.create(world),links=createNativeReferenceLink(adapter);
 adapter.linkBallStateResource=(row,table,target,offset)=>{if(table!==NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE)return call('linkBallStateResource',row,table,target,offset);links.link(row,call('resolveReferenceLinkHead',target,offset));};
 function initialize(controller){const heap=nativeRuntimeMemoryFor(controller);if(!heap)throw Error('Native world initialization requires shared controller receiver.');const scratch=call('getNativeApplicationWorldStackBytes',32);if(!(scratch instanceof Uint8Array)||scratch.length!==32)throw Error('Native world initialization requires actual32-byte scratch.');const stack=heap.registerStackStorage(scratch),views=createNativeHeapRecordViews(heap,stack);for(const o of [4,16,20,24,28])views.pointers.add(o);const vector=views.record(4,12),predicate=views.record(16,16),frames=createNativeWorldFrameOutput(world);let owned=false,constructing=false,temporary=null,predicateActive=false;
  const allocate=n=>{const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){heap.bytes(p).fill(0);return p;}const s=call('getRawMemoryErrorState');s.parameter=String(n);s.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native world allocation failed'),{nativeCode:s.code});};
  try{vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=allocate(0);owned=true;
   use('50bc70',()=>{initializeNativeBehaviorRegistryEntries(world);registerNativeAffinityGoals(world);}); //Affinity Goals (port addition, native-affinity-goals.js): the port's goals right after the game's own
   use('4ccac0',manager=>createNativeOberonInitialization(world).initialize(manager),world.global66a810);
   for(let i=0;i<world.global66a7c4;i++){temporary=allocate(0x3dd4);constructing=true;const actor=nil(temporary)?null:use('4cab10',(p,f)=>createNativeMouseSpriteConstruction(world).construct(p,f),temporary,1);constructing=false;links.assign(rows.refAt(world.global66a7c0,i),actor);const current=rows.refAt(world.global66a7c0,i).fieldc;use('4cb110',(a,id)=>createNativeMouseSpriteInitialization(world).initialize(a,id),current,(1000+i*10)|0);}
   for(let i=0;i<world.global66a7c4;i++){const actor=rows.refAt(world.global66a7c0,i).fieldc,s=actor.execution??actor,state=s.field3d48;virtual(state,state.field0,0x20,1);}
   if(call('getShlGlobals').flag1d&&call('getShlGlobals').field368===0)call('getShlGlobals').field370=20;
   frames.constructPredicate(predicate,0);predicateActive=true;
   const registry={get field0(){return world.global66a85c;},get field4(){return world.global66a860;}};
   use('4c9720',(registry,out,filter)=>{if(registry.field0===undefined||!Number.isInteger(registry.field4))throw Error('Native world initialization requires global66a85c registry receiver.');return frames.enumerate({get field110(){return registry.field0;},get field114(){return registry.field4;},flag109:0},out,filter,0);},registry,vector,predicate);
   frames.destroyPredicate(predicate);predicateActive=false;
   for(let i=0;i<vector.field4;i++){const actor=heap.readPointer(vector.field0,i*4),host=actor.execution?.field3430??heap.bytes(actor,0x3430);if(world.invokeNativeApplicationWorldVirtual!==undefined)virtual(host,host.field0??heap.readPointer(host,0),0x10,1);else{const cast=call('castNativeHost',actor,host,'AlpoSprite');/* Native pointer identity: the registry may hold the raw allocation (Wild West Pump) while the cast projects its storage view. */if(nil(cast)||heap.token(cast)!==heap.token(actor))throw Error('Native world initialization requires canonical actor Host saving.');createNativeHostObjectSaving(world).save(host,1);}}
   const pointer=vector.field0;owned=false;if(!nil(pointer))call('freeNativePetConstruction',pointer);heap.releaseStackStorage(stack);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(constructing&&!nil(temporary))call('freeNativePetConstruction',temporary);if(predicateActive)frames.destroyPredicate(predicate);if(owned&&!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(stack);}throw error;}
 }
 return{initialize,hostServices:{nativeApplicationInitialize4f21e0:initialize}};
}
