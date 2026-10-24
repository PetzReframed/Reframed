import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetActionViewport} from './native-pet-action-viewport.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativeCasePhases} from './native-case-phases.js';
//State1 descriptor5be0f8,504250..504d6a. Recovered entry/exit, ordinary
//playback and common completion; nontrivial event branches remain explicit.
export function createNativePetStateAction(world){
 const fail=n=>{throw Error(`Native Pet action state requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const v=world[n](...a);if(v?.then)fail(`synchronous ${n}`);return v;};
 const low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 function execute(actor,enter,exit){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared actor');const s=actor.execution,raw=heap.registerStackStorage(new Uint8Array(0x1b8)),views=createNativeHeapRecordViews(heap,raw),result=views.record(0x5c,4);
  const v=(owner,slot,...args)=>{const table=owner.execution.field0;if(world.invokeNativePetActionStateVirtual!==undefined)return call('invokeNativePetActionStateVirtual',owner,table,slot,...args);
   if(owner!==actor){
    if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(owner,table,slot,...args);
    if([0x2a8,0x274].includes(slot)&&(nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)))return createNativeFamilyRoomToyPhases(world).virtual(owner,table,slot,...args);
    if([0x2a8,0x274].includes(slot)&&isNativeCaseTable(table))return createNativeCasePhases(world).root(owner,table,slot,...args);
    if(world.invokeUnknownNativePetActionStateVirtual===undefined)fail(`invokeUnknownNativePetActionStateVirtual (slot0x${slot.toString(16)}, ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)})`);
    return call('invokeUnknownNativePetActionStateVirtual',owner,table,slot,...args);
   }
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x4e8)return createNativePetActionViewport(world).adjust(actor);
   if(slot===0x600)return createNativePetAreaExit(world).invoke(actor,actor,table,slot,...args);
   if([0x4a0,0x3b0,0xdc].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   return call('invokeUnknownNativePetActionStateVirtual',actor,table,slot,...args);
  };
  const event=bit=>((s.field3068&(1<<bit))!==0); //47e620: live bit test.
  try{
   if(low(enter)){const action=s.field4b30,flag=s.flag4b88;s.flag4b6c=0;s.flag3ea0=flag;s.flag4b89=0;if(action!==0)v(actor,0x8b8,action);}
   if(low(exit)){
    const target=s.field4acc;if(!nil(target)){v(target,0x6c,1);
     if(!nil(s.field4acc)){createNativeReferenceLink(world).detach(s.field4ac0);s.field4ac0.fieldc=null;}
    }
    v(actor,0x600);createNativeFudgerControls(actor,world).setDriftTarget(0x1e0,0);heap.releaseStackStorage(raw);return;
   }
   v(actor,0x4e8);if(low(v(actor,0x4a0,result))){heap.releaseStackStorage(raw);return;}
   if(event(5)){const target=s.field4b2c;if(target===world.global66a338)v(actor,0x3b0);else v(actor,0xdc,1,target,0,2500,0);}
   if(event(4)&&s.field330c!==s.field4b1c){const target=s.field4b1c;if(target===world.global66a338)v(actor,0x3b0);else v(actor,0xdc,1,target,0,2500,0);}
   if(event(6)&&s.flag4b8a!==0)fail('5043e8 peer/object interaction event6');
   if(event(8)){v(s.field4b1c,0x2a8,2,-1);if(v(s.field4b1c,0x18c,7)!==12)v(s.field4b1c,0x274,actor);}
   if(event(9))v(s.field4b1c,0x2a8,8,-1);
   if(event(18))fail('504629 peer reset event18');
   if(event(10)||event(11))fail('504698 interaction-sprite events10/11');
   if(event(13)&&!low(v(actor,0x47c)))s.flag4b89=1;
   if(s.field4b30===411&&event(3))fail('5048fe spawned-object event3');
   if(s.flag4b89!==0)fail('504c8d licking event consumers');
   if(result.field0&1){const manager=s.field3d50;
    if(world.callNativePetManagerVirtual===undefined&&manager.field0?.address===0x5bf1ec){manager.field14[0].field74=3;if(manager.field0?.address===0x5bf1ec)createNativePettingCleanup(actor,world).updateGoals(manager);else call('callNativePetManagerVirtual',manager,0x14);}
    else call('callNativePetManagerVirtual',manager,0x5c,3);
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{execute};
}
