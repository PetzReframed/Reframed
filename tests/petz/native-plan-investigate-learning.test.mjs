import {createBrowserUuidPlatform} from '../../web/petz/browser-uuid-platform.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativePersonalityStartup} from '../../web/petz/native-personality-startup.js';
import {createNativeRelationshipManager} from '../../web/petz/native-relationship-manager.js';
import {createNativePlanInvestigateSprite} from '../../web/petz/native-plan-investigate-sprite.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativePetEventInsertion,nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';

test('Plan42 phase20 learns a constructed Mouse and emits real event/goal reinforcement with balanced temporary ownership',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,head={},world={...heap.hostServices,global66acf8:null,nextUnixTime:()=>1234,nextRandom:()=>396};Object.assign(world,createBrowserUuidPlatform().hostServices);head.field4=head;head.field8=head;world.getNativeNullSprite=()=>world.global66acf8;
 const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.field130={field4:8};actor.execution.field3694=42;
 world.resolveReferenceLinkHead=(target,offset)=>target===actor?head:(target.execution??target)['field'+offset.toString(16)];
 for(const name of['InvestigatePlan','PetGoalNotification','PetReinforcement','PersonalityReinforcement'])world['getNative'+name+'StackBytes']=n=>new Uint8Array(n).fill(0xa5);
 let learned=0;world.getPersonalityLearningScratch=(_personality,n)=>{learned++;assert.equal(n,0x170);return new Uint8Array(n).fill(0xa5);};
 const attitudes=alloc(12),values=alloc(352),manager=alloc(72),personality=alloc(24);heap.writePointer(attitudes,4,values);
 const value=createNativeHeapRecordViews(heap,values).record(320,32,{unsigned:[28]});Object.assign(value,{field4:61,field8:7,fieldc:100,flag10:1,flag11:0,flag12:0,field14:39,field18:8,field1c:123456});
 const managerViews=createNativeHeapRecordViews(heap,manager);for(const n of[0,4,8,12,24,36,48,60])managerViews.pointers.add(n);const managerRecord=managerViews.record(0,72);managerRecord.field0={address:0x5bf454};managerRecord.field4=managerRecord;managerRecord.field8=managerRecord;const md=new DataView(manager.buffer,manager.byteOffset);for(const at of[12,24,36,48,60]){heap.writePointer(manager,at,null);md.setInt32(at+4,0,true);md.setInt32(at+8,0,true);}
 actor.execution.field4b64={field5bb84:attitudes,field5bb7c:manager};const personalityApi=createNativePersonalityStartup(world);personalityApi.construct(personality,{fieldc:actor});actor.execution.field3d44=personality;
 const mouse=createNativeMouseSpriteConstruction(world).construct(alloc(0x3dd4));mouse.execution.field3694=300;world.global66a338=mouse;
 const goalRaw=alloc(320),goal=createNativePetGoalNotification(world).projectGoal(createNativeHeapRecordViews(heap,goalRaw),0);createNativeGoalTokens(actor,world).constructGoal(goal);const links=createNativeReferenceLink(world);links.assign(goal.field8,mouse);const plan=goal.field40;links.assign(plan.field8,mouse);plan.field4=42;plan.field34=1;plan.field38=20;
 actor.execution.field3d50={field0:{address:0x5bf1ec},field14:[goal]};actor.execution.field3b64={field0:NATIVE_AREA_TABLES.root};const events=actor.execution.field4b48;events.field0=null;events.field4=0;events.field8=0;
 let handedOff=0;world.invokeNativeInvestigatePlanManagerVirtual=(a,m,t,slot)=>{assert.equal(a,actor);if(slot===0xc)return goal;assert.equal(slot,0x54);handedOff++;};
 const baseline=head.field4,heapBefore=heap.diagnostics();createNativePlanInvestigateSprite(world).execute(actor,plan);
 assert.equal(learned,1);assert.equal(handedOff,1);assert.equal(personalityApi.knows(personality,{fieldc:mouse}),true);assert.equal(md.getInt32(16,true),2,'Mouse identity and native null-target reinforcement identity');
 const rows=heap.readPointer(manager,12),rd=new DataView(rows.buffer,rows.byteOffset);assert.equal(rd.getInt16(32,true),300);assert.equal(md.getInt32(28,true),1);assert.equal(new DataView(heap.readPointer(manager,36).buffer).getInt32(0,true),2,'zero-valued learning plus both real notification reinforcements');
 assert.equal(events.field4,1);const event=nativePetEventRow(events.field0);assert.equal(event.field4,21);assert.equal(event.field8.fieldc,mouse);assert.equal(event.field18.fieldc,null);assert.equal(head.field4,baseline);assert.equal(heap.stackDiagnostics().frames,0);
 createNativePetEventInsertion(world).destroy(event);world.freeNativePetConstruction(events.field0);events.field0=null;events.field4=0;events.field8=0;
 createNativePetGoalNotification(world).destroyGoal(goal);world.freeNativePetConstruction(goalRaw);personalityApi.destroy(personality);world.freeNativePetConstruction(personality);
 createNativeRelationshipManager(world).destroy(managerRecord);world.freeNativePetConstruction(manager);assert.equal(head.field4,head);assert.equal(mouse.execution.field3dd0.field4,mouse.execution.field3dd0);assert.equal(heap.stackDiagnostics().frames,0);assert.deepEqual(heap.diagnostics(),{...heapBefore,heapAllocations:heapBefore.heapAllocations-3,allocatedBytes:heapBefore.allocatedBytes-320-24-72});
});
