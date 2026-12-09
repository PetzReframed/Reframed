import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {NATIVE_MOUSE_STATE_MACHINE_TABLE} from './native-mouse-state-machine.js';
import {createNativeMouseStateActive} from './native-mouse-state-active.js';
import {createNativeMouseStateNavigation} from './native-mouse-state-navigation.js';
import {createNativeMouseStateInteraction} from './native-mouse-state-interaction.js';
import {createNativeMouseStateContact} from './native-mouse-state-contact.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeMouseStateMachine} from './native-mouse-state-machine.js';
import {createNativeFudgerSetup} from './native-fudger-setup.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeMouseIdleState} from './native-mouse-idle-state.js';
// Complete outer Mouse states: 52ad30..52ad6c, 52bd30..52be32,
// 52bbc0..52bd26. Every virtual uses its table at the original call site.
export function createNativeMouseStateActivation(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Mouse activation requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Mouse activation requires synchronous ${name}.`);return result;};
 const nil=p=>p===null||p===0;
 const state=owner=>owner.execution??owner;
 // Mouse Holes Closed (Shell +3ef) as the two states below read it. Port addition: Scene > Disable Cockroaches
 // (world.nativeGameplay.disableCockroaches) is the same for a cockroach (+3d5c): one that is out turns back home.
 const closed=s=>world.nativeSceneOptions?(s.flag3d5c?world.nativeSceneOptions.cockroachesDisabled(world.global66a820):world.nativeSceneOptions.mouseHolesClosed(world.global66a820)):Boolean(call('getShlGlobals').flag3ef)||Boolean(s.flag3d5c)&&world.nativeGameplay?.disableCockroaches===true;
 const invoke=(owner,table,slot,...args)=>{if(world.invokeNativeMouseActivationVirtual!==undefined)return call('invokeNativeMouseActivationVirtual',owner,table,slot,...args);if(table===NATIVE_MOUSE_STATE_MACHINE_TABLE&&slot===0x20)return createNativeMouseStateMachine(world).invoke(owner,table,slot,...args);if(table===NATIVE_MOUSE_SPRITE_TABLES.root){if(slot===0x3a0)return createNativeScriptSpriteAttachment(world).drop(owner,...args);if(slot===0xb4)return createNativeLayeredActions(owner,world).resetLayeredAction(...args);}if(slot===0x6c)return createNativeActorRemoval(world).invoke(owner,table,slot,...args);if(slot===0x10)return createNativeGoalTargetTypes(world).invoke(owner,table,slot,...args);return createNativeMouseStateActive(world).invoke(owner,table,slot,...args);};
 function change(actor,id){
  if(world.changeNativeMouseEmbeddedState4cbbd0!==undefined)return call('changeNativeMouseEmbeddedState4cbbd0',actor,id);
  const s=actor.execution,m=s.field3d00;
  createNativeMouseStateMachine(world,actor).invoke(m,m.field0,0x14,id);
  if(id===6||id===7||(!s.field31fc&&!s.field3200))return;
  const link=s.field3358;
  if(!nil(link.fieldc)){if(link.field4!==link)createNativeReferenceLink(world).detach(link);link.fieldc=null;}
  const fudger=createNativeFudgerSetup(actor,world);
  if(s.field31fc){fudger.setupStateAlignment(0x350,0);fudger.startStateAlignment(0x350,5);}
  if(s.field3200){fudger.setupStateAlignment(0x298,0);fudger.startStateAlignment(0x298,5);}
 }
 function execute(actor,table,slot,enter,leave){
  if(table!==NATIVE_MOUSE_SPRITE_TABLES.root)return call('invokeNativeMouseSpriteVirtual',actor,table,slot,enter,leave);
  if(slot===0x470)return createNativeMouseStateActive(world).execute(actor,enter,leave);
  if(slot===0x474)return createNativeMouseStateNavigation(world).execute(actor,enter,leave);
  if(slot===0x478||slot===0x47c||slot===0x480)return createNativeMouseStateInteraction(world).execute(actor,slot===0x478?4:slot===0x47c?5:8,enter,leave);
  if(slot===0x454||slot===0x458)return createNativeMouseStateContact(world).execute(actor,slot===0x454?6:7,enter,leave);
  if(slot===0x46c)return createNativeMouseIdleState(world).execute(actor,enter,leave);
  const s=actor.execution,v=(offset,...args)=>invoke(actor,s.field0,offset,...args),links=createNativeReferenceLink(world);
  if(slot===0x448){if(enter&255){const target=s.field330c;if(!nil(target)){v(0x3a0,-1,0x29a);invoke(target,state(target).field0,0x6c,1);}change(actor,1);}return;}
  if(slot===0x44c){
   if(enter&255){const target=s.field3d7c;if(!nil(target))v(0xdc,1,target,0,2500,0);change(actor,3);return;}
   if(leave&255)return;
   if(v(0x48c)&255){if(!closed(s)){v(0x84,2,5);const machine=s.field3d48;invoke(machine,machine.field0,0x20,3);return;}}
   const heap=nativeRuntimeMemoryFor(actor);let trait=s.field3d4c;if(heap){const views=createNativeHeapRecordViews(heap,heap.readPointer(actor,0x3d4c));views.pointers.add(0);trait=views.record(0,44);}if(invoke(trait,trait.field0,0xc)>=10)return;
   const candidate=v(0x4a4);if(s.field3d7c===candidate)return;
   links.assign(s.field3d70,v(0x4a4));change(actor,3);return;
  }
  if(slot===0x450){
   if(closed(s)){const machine=s.field3d48;invoke(machine,machine.field0,0x20,2);return;}
   if(enter&255){const target=s.field3d7c;if(!nil(target))v(0xdc,1,target,0,2500,0);}
   if(leave&255)return;
   if([8,6,7].includes(s.field3d04))return;
   const target=s.field3d9c;
   if(!nil(target)&&(invoke(target,state(target).field0,0x10)&255)){v(0x84,2,5);v(0xb8,10,-1,1,0,-1);change(actor,6);return;}
   const candidate=v(0x4a4);if(s.field3d7c===candidate)return;
   v(0x84,2,5);v(0xb4,0);if(!s.flag3d5c)v(0xac,0x29,-1,0);
   links.assign(s.field3d70,v(0x4a4));change(actor,3);return;
  }
  return call('invokeNativeMouseSpriteVirtual',actor,table,slot,enter,leave);
 }
 return{execute,change};
}
