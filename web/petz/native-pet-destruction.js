import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativePetPicture} from './native-pet-picture.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {createNativeLivePetSave} from './native-live-pet-save.js';
import {createNativePetSaveSynchronization} from './native-pet-save-synchronization.js';
import {createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeCharacterDestruction} from './native-character-destruction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeStateMachineDestruction} from './native-state-machine-destruction.js';
import {createNativePetManagerDestruction} from './native-pet-manager-destruction.js';
import {createNativePetInternalsDestruction} from './native-pet-internals-destruction.js';
import {createNativePersonalityStartup} from './native-personality-startup.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {createNativePetLnzCleanup} from './native-pet-lnz-cleanup.js';
import {createNativePetDramaStartup} from './native-pet-drama-startup.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES as tables} from './native-pet-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativeCasePhases} from './native-case-phases.js';
import {createNativePetEventInsertion,nativePetEventRow} from './native-pet-event-insertion.js';

// PetSprite4d0220..4d07f7, scalar wrapper4cfea0..4cfec8.
// EH5deba0/map5debc0: member states0..17, temporary references18..20.
// Task methods retain actor/member ownership across durable save intents.
// Synchronous entrypoints reject a yielded intent with its owned continuation.
// Debug windows and foreign receivers remain explicit reached services.
export function createNativePetDestruction(world){
 const nil=x=>x===null||x===0,links=createNativeReferenceLink(world);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pet destruction requires ${n}.`);const v=world[n](...a);if(v?.then)throw Error(`Native pet destruction requires synchronous ${n}.`);return v;};
 const free=p=>call('freeNativePetConstruction',p),shell=()=>call('getShlGlobals');
 function virtual(p,slot,...args){
  const s=p.execution??p;
  // Utility4eadc0 ->4e85f0 is a direct Alpo tail jump, then its own head/free.
  if((s.field0?.address===0x5bbe20||isNativeUtilitySpriteSubclass(s.field0))&&slot===0){createNativeAlpoDestruction(world).destroy(p);createNativeReferenceHeadDestruction(world).destroy(s.field3c60);if(args[0]&1)free(p);return p;}
  // Event scalar wrapper4cfc70..4cfc8e: retire both references before optional free.
  if(s.field0?.address===0x5be0c4&&slot===0){createNativePetEventInsertion(world).destroy(s);if(args[0]&1)free(p);return p;}
  if(slot===0x4c&&isNativeCaseTable(s.field0)&&world.invokeUnknownNativePetDestructionVirtual===undefined)return createNativeCasePhases(world).root(p,s.field0,slot,...args);
  if(slot===0x4c&&isNativeAdoptionSpriteTable(s.field0)&&world.invokeUnknownNativePetDestructionVirtual===undefined)return createNativeAlpoDrawPoint(p,world).dirty(...args); //Sprite_Adpt +4c is Alpo Dirty 4a7d00
  const result=call('invokeUnknownNativePetDestructionVirtual',p,s.field0,slot,...args);if(result?.next)throw Error('Native pet destruction virtual requires asynchronous task propagation.');return result;
 }
 function* deletingVirtualTask(p,flags){const s=p.execution??p;
  if(s.field0?.address===0x5bbe20||isNativeUtilitySpriteSubclass(s.field0)||s.field0?.address===0x5be0c4)return virtual(p,0,flags);
  if(world.invokeUnknownNativePetDestructionVirtual!==undefined){const operation=call('invokeUnknownNativePetDestructionVirtual',p,s.field0,0,flags);return operation?.next?yield* operation:operation;}
  return yield* createNativeActorDeletion(world).invokeTask(p,s.field0,0,flags);
 }
 const rows=p=>nativeRuntimeMemoryFor(p)?.pointerWords(p)??p;
 function scalarVector(v){
  const raw=v.field0,count=v.field4,h=nativeRuntimeMemoryFor(raw);
  let values=raw;
  if(h){
   if(!Number.isInteger(count)||count<0||count*40>h.bytes(raw).length)throw Error('Native pet destruction requires bounded scalar vector.');
   values=Array.from({length:count},(_,i)=>nativePetEventRow(raw,i));}
  for(let i=0;i<count;i++)virtual(values[i],0,0);
  if(!nil(v.field0)){free(v.field0);v.field0=null;}
 }
 function scratch(actor,table){
  const h=nativeRuntimeMemoryFor(actor),raw=h.registerStackStorage(new Uint8Array(16)),v=createNativeHeapRecordViews(h,raw);
  for(const n of [0,4,8,12])v.pointers.add(n);
  const ref=v.record(0,16);ref.field0=table;ref.field4=ref;ref.field8=ref;ref.fieldc=null;
  return{ref,release(){links.destroy(ref,0);h.releaseStackStorage(raw);}};
 }
 function banner(actor){const t=scratch(actor,{address:0x5b1524}),target=world.global66ab54;
  if(target===undefined)throw Error('Native pet destruction requires global66ab54.');
  t.ref.fieldc=target;if(!nil(target)){const s=target.execution??target;links.link(t.ref,s['field'+(0x130+s.field130.field4).toString(16)]);}return t;
 }
 const area=p=>nil(p)?null:world.castNativePetDestructionArea===undefined?castNativeStartupArea(p,world):call('castNativePetDestructionArea',p);
 function* prelude(actor){
  const s=actor.execution;
  if(s.flag3b68){const id=s.field4902&65535;if(id!==65535){
   const count=world.global66a860;if(!Number.isInteger(count))throw Error('Native pet destruction requires registry count66a860.');
   if(count>0){const backing=rows(world.global66a85c);for(let i=0;i<count;i++){const p=backing[i];if(((p.execution??p).field3694&65535)===id){const target=backing[i];if(!nil(target))yield* deletingVirtualTask(target,1);break;}}}
  }}
  if(!nil(shell())&&shell().flag2c&&(nil(shell())||shell().field30!==0)&&!call('getNativeShellGlobalStorage').global668a84.flag10&&s.flag366a&&!(s.field39a8&0x200)&&s.flag3b68){
   if(shell().field2c8===actor){const t=scratch(actor,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE);try{const yes=createNativeScriptSpriteSelection(world).suitable(actor,t.ref,-1);shell().field2c8=yes?t.ref.fieldc:null;}catch(e){if(Number.isInteger(e?.nativeCode))t.release();throw e;}t.release();}
   if((nil(shell())||shell().field30!==0)&&!s.field4b64.flag5bbb2){if(world.performNativePetDestructionAction4d3620===undefined)createNativePetPicture(world).capture(actor);else call('performNativePetDestructionAction4d3620',actor,243);}
   if(world.saveNativePet57f840===undefined)createNativePetSaveSynchronization(world).synchronize(actor,0);else call('saveNativePet57f840',actor,0);
   if(!s.field4b64.flag5bbb2){if(world.saveNativePet57f770===undefined)yield* createNativeLivePetSave(world).save(actor);else{const operation=call('saveNativePet57f770',actor);if(operation?.next)yield* operation;}}
  }
  const ui=world.global66aacc;if(ui===undefined)throw Error('Native pet destruction requires global66aacc.');
  if(!nil(ui)&&area((ui.execution??ui).field3b64)===world.global66a820)virtual(world.global66aacc,0x4c,1);
  const first=banner(actor);let hide=false;
  try{if(!nil(first.ref.fieldc)){const second=banner(actor);try{hide=area((second.ref.fieldc.execution??second.ref.fieldc).field3b64)===world.global66a820;}catch(e){if(Number.isInteger(e?.nativeCode))second.release();throw e;}second.release();}}
  catch(e){if(Number.isInteger(e?.nativeCode))first.release();throw e;}first.release();
  if(hide){const t=banner(actor);try{virtual(t.ref.fieldc,0x4c,1);}catch(e){if(Number.isInteger(e?.nativeCode))t.release();throw e;}t.release();}
  if(shell().field2c8===actor)shell().field2c8=null;
 }
 function* destroyTask(actor){
  const s=actor.execution,ref=n=>links.destroy(s['field'+n.toString(16)],0),stateMachine=createNativeStateMachineDestruction(world),managers=createNativePetManagerDestruction(world);
  const vb=s.field130;s.field0=tables.root;s.field3430.field0=tables.update;s.field364c.field0=tables.member364c;actor.stateMachine.field0=tables.state;s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;
  const steps=[()=>createNativeCharacterDestruction(world).destroy(actor),()=>stateMachine.destroy(actor.stateMachine),()=>{ref(0x3dd8);ref(0x3dc8);},()=>createNativePetInternalsDestruction(world).destroy(actor),()=>ref(0x4930),()=>{for(const n of [0x4ac0,0x4ab0,0x4aa0,0x4a90,0x4a80,0x495c])ref(n);},
   ...[0x4ad0,0x4ae0,0x4af0,0x4b00,0x4b10,0x4b20,0x4b34].map(n=>()=>ref(n)),()=>scalarVector(s.field4b48),()=>ref(0x4b58),()=>ref(0x4ba0),()=>ref(0x4bb0),()=>createNativePetDramaStartup(actor,world).destroyVector()];
  let state=17;
  try{
   yield* prelude(actor);
   for(const n of [0x4afc,0x4b0c,0x4aec,0x4adc]){const p=s['field'+n.toString(16)];if(!nil(p))yield* deletingVirtualTask(p,1);}
   for(const [n,fn] of [[0x3d4c,'deleteNativePetDebugWindow4d40a0'],[0x3ce8,'deleteNativePetDebugWindow4d40c0'],[0x3ce4,'deleteNativePetDebugWindow4d40c0']]){const key='field'+n.toString(16);if(!nil(s[key])){call(fn,s[key],1);s[key]=null;}}
   for(const [n,address,fn] of [[0x3d48,0x5b87d4,stateMachine.deleteGlobal],[0x3d50,0x5bf1ec,managers.deleteGoal],[0x3d54,0x5be078,managers.deleteEmotion],[0x3c28,0x5bf66c,managers.deleteStochastics],[0x3d58,0x5b8804,managers.deleteDebug]]){const key='field'+n.toString(16),p=s[key];if(!nil(p)){if(p.field0?.address===address)fn(p,1);else virtual(p,0,1);s[key]=null;}}
   if(!nil(s.field3d44)){const p=s.field3d44;createNativePersonalityStartup(world).destroy(p);free(p);s.field3d44=null;}
   const info=s.field4b64;if(!nil(info)){if(info.field1408.field4===s.field4b58&&info.field1408.field8===s.field4b58)createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);else createNativePetLnzCleanup(actor,world).clear(info.field1414);}
   state=16;steps[17]();steps[16]();steps[15]();steps[14]();state=12;steps[13]();
   for(let i=12;i>=6;i--)steps[i]();state=4;steps[5]();state=3;steps[4]();state=2;steps[3]();state=1;steps[2]();state=0;steps[1]();state=-1;steps[0]();
  }catch(e){if(Number.isInteger(e?.nativeCode))while(state>=0){const i=state--;steps[i]();}throw e;}
 }
 function* deletePetTask(actor,flags){yield* destroyTask(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field4bd8);if(flags&1)free(actor);return actor;}
 const destroy=actor=>runNativeSynchronousTask(destroyTask(actor)),deletePet=(actor,flags)=>runNativeSynchronousTask(deletePetTask(actor,flags));
 return{destroy,deletePet,destroyTask,deletePetTask,scalarVector};
}
