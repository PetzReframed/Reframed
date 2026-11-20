import {createNativePetReinforcement} from '../../web/petz/native-pet-reinforcement.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativePersonalityReinforcement} from '../../web/petz/native-personality-reinforcement.js';
import {constructNativeParameterizedEmotionToken} from '../../web/petz/native-pet-emotions.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),other=createNativeActorStorage(heap,alloc(0x4be4),'pet');
 const heads=new Map([actor,other].map(a=>{const h={};h.field4=h;h.field8=h;return[a,h];}));
 for(const [a,id] of [[actor,31],[other,32]]){a.execution.field0={address:0x5b88c0};a.execution.field3694=id;a.execution.field3692=42;a.execution.field130={field4:0};heap.bytes(a).fill(id,0x39b4,0x39c4);}
 const personality=alloc(24),manager=alloc(0x48),attitudes=alloc(12),values=alloc(352);heap.writePointer(personality,20,actor);heap.writePointer(attitudes,4,values);
 const data=new DataView(heap.bytes(manager).buffer,heap.bytes(manager).byteOffset);
 for(const n of [12,24,36,48]){heap.writePointer(manager,n,alloc(0));data.setInt32(n+4,0,true);data.setInt32(n+8,0,true);}
 actor.execution.field4b64={field5bb84:attitudes,field5bb7c:manager};
 const trait=createNativeHeapRecordViews(heap,values).record(320,32);Object.assign(trait,{field4:75,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:90,field18:1,field1c:0});
 let stamp=100;const world={...heap.hostServices,global66acf8:null,resolveReferenceLinkHead:a=>heads.get(a),nextUnixTime:()=>++stamp,uuidEqual:(a,b)=>Number(a.every((x,i)=>x===b[i])),getNativePersonalityReinforcementStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 const raw=alloc(0x140),goal=createNativePetGoalNotification(world).projectGoal(createNativeHeapRecordViews(heap,raw),0);createNativeGoalTokens(actor,world).constructGoal(goal);
 const links=createNativeReferenceLink(world);links.assign(goal.field8,other);links.assign(goal.field18,actor);
 const words=offset=>{const b=heap.bytes(heap.readPointer(manager,offset));return new Int32Array(b.buffer,b.byteOffset,b.length/4);};
 return{heap,actor,other,personality,manager,goal,trait,world,words,data,heads,api:createNativePersonalityReinforcement(world)};
}
test('reinforcement preserves source links, normalizes self by instance ID, and writes both native matrix axes',()=>{
 const f=fixture();f.api.reinforce(f.personality,f.goal,1,0);
 assert.equal(f.data.getInt32(16,true),2);assert.equal(f.data.getInt32(28,true),1);assert.deepEqual([...f.words(36)], [4,4]);assert.deepEqual([...f.words(48)], [101,102]);
 assert.equal(f.goal.field8.fieldc,f.other);assert.equal(f.goal.field18.fieldc,f.actor);assert.equal(f.trait.field14,90);
 assert.equal(f.heads.get(f.other).field4,f.goal.field8);assert.equal(f.heads.get(f.actor).field4,f.goal.field18);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.api.reinforce(f.personality,f.goal,0,1);assert.deepEqual([...f.words(36)], [3,3]);assert.deepEqual([...f.words(48)], [103,104]);
});
test('two normalized targets still update the shared cell twice and clamp each update',()=>{
 const f=fixture();createNativeReferenceLink(f.world).assign(f.goal.field8,f.actor);
 f.api.reinforce(f.personality,f.goal,1,1);assert.equal(f.data.getInt32(16,true),1);assert.equal(f.words(36)[0],2);
 f.words(36)[0]=99;f.api.reinforce(f.personality,f.goal,1,1);assert.equal(f.words(36)[0],100);assert.equal(f.words(48)[0],104);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('parameterized EmotionToken owns copied targets and retires both by-value arguments',()=>{
 const f=fixture(),cleanup=createNativePetGoalNotification(f.world),raw=f.world.allocateNativePetConstruction(0x140),out=cleanup.projectGoal(createNativeHeapRecordViews(f.heap,raw),0);
 const first=constructNativeSpriteReference({}),second=constructNativeSpriteReference({});
 for(const r of [first,second]){r.field4=r;r.field8=r;}
 const links=createNativeReferenceLink(f.world);links.assign(first,f.other);links.assign(second,f.actor);
 const result=constructNativeParameterizedEmotionToken(f.world,out,5,100,first,second);
 assert.equal(result,out);assert.equal(out.field4,5);assert.equal(out.field28,0);assert.equal(out.field2c,100);assert.equal(out.field8.fieldc,f.other);assert.equal(out.field18.fieldc,f.actor);
 assert.equal(f.heads.get(f.other).field4,out.field8);assert.equal(out.field8.field4,f.goal.field8);assert.equal(f.heads.get(f.actor).field4,out.field18);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('native reinforcement failure unwinds copied token and by-value reference while retaining matrix writes',()=>{
 const f=fixture(),error=Object.assign(Error('time'),{nativeCode:7});f.world.nextUnixTime=()=>{throw error;};
 assert.throws(()=>f.api.reinforce(f.personality,f.goal,1,1),e=>e===error);
 assert.equal(f.data.getInt32(40,true),1);assert.equal(f.data.getInt32(52,true),0);assert.equal(f.words(36)[0],1);
 assert.equal(f.heads.get(f.other).field4,f.goal.field8);assert.equal(f.heads.get(f.actor).field4,f.goal.field18);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Pet reinforcement copies the exact Banner row only for positive ungated feedback',()=>{
 const f=fixture();f.actor.execution.field3d44=f.personality;f.actor.execution.field32fc=null;f.world.getNativePetReinforcementStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const banner=f.world.allocateNativePetConstruction(0x21c0),backup=f.heap.registerStaticStorage(new Uint8Array(576));
 for(let i=0;i<576;i++)f.heap.bytes(banner)[0x1f80+i]=i&255;
 f.world.global66a240={execution:{field3650:banner}};f.world.global647d28=backup;
 createNativePetReinforcement(f.world).learn(f.actor,f.goal,1,0,1);
 assert.deepEqual(f.heap.bytes(backup),f.heap.bytes(banner).subarray(0x1f80,0x21c0));assert.equal(f.heap.stackDiagnostics().frames,0);
 backup.fill(0x33);createNativePetReinforcement(f.world).learn(f.actor,f.goal,1,1,1);assert.ok(backup.every(x=>x===0x33));
});
test('ineligible goal still reinforces a distinct control sprite using a separate target-only token',()=>{
 const f=fixture();f.actor.execution.field3d44=f.personality;f.actor.execution.field32fc=f.other;f.world.getNativePetReinforcementStackBytes=n=>new Uint8Array(n).fill(0xa5);
 f.world.getNativeGoalRegistry=()=>({field4:1,field0:[{flag16:0,field28:12}]});f.goal.field4=0;
 createNativePetReinforcement(f.world).learn(f.actor,f.goal,1,1,1);
 assert.deepEqual([...f.words(36)],[1,1]);assert.equal(f.goal.field4,0);assert.equal(f.goal.field8.fieldc,f.other);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('copied PlanToken host references link directly to their heads and retire without Sprite adjustment',()=>{
 const f=fixture(),links=createNativeReferenceLink(f.world),heads=[];
 for(const key of ['fieldc0','fieldd0']){const head={};head.field4=head;head.field8=head;const ref=f.goal.field40[key];ref.fieldc=head;links.link(ref,head);heads.push([head,ref]);}
 f.api.reinforce(f.personality,f.goal,1,1);
 for(const [head,ref] of heads){assert.equal(head.field4,ref);assert.equal(head.field8,ref);assert.equal(ref.fieldc,head);assert.equal(ref.field4,head);assert.equal(ref.field8,head);}
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
