import {createNativeGoalManagerCandidates,nativeGoalRequestRow} from '../../web/petz/native-goal-manager-candidates.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalManagerRequest} from '../../web/petz/native-goal-manager-request.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),events=[];
 const manager={field0:{address:0x5bf1ec},field10:actor,field4:[],field8:0},world={global66acf8:null,getNativeGoalManagerRequestStackBytes:n=>new Uint8Array(n).fill(0xa5),invokeNativeGoalRequestOwnerVirtual:()=>null,enumerateNativeGoalManagerCandidates:(m,...args)=>{events.push(['enumerate',...args]);},chooseNativeGoalManagerRequest:(m,flag)=>events.push(['choose',flag]),resolveReferenceLinkHead:t=>t.head};return{heap,actor,manager,world,events,api:createNativeGoalManagerRequest(world)};}
const target=()=>{const head={};head.field4=head;head.field8=head;return{field130:{field4:0},head};};
test('null targets skip relationship scratch and clear old request count before real chooser boundary',()=>{
 const f=fixture();delete f.world.getNativeGoalManagerRequestStackBytes;f.api.request(f.manager,1,-1,null,null,0);assert.deepEqual(f.events,[['enumerate',1,-1,null,null],['choose',0]]);assert.equal(f.manager.field8,0);
});
test('live owner descriptor is read twice and flag17 prevents all request effects',()=>{const f=fixture();let reads=0;f.world.invokeNativeGoalRequestOwnerVirtual=()=>{reads++;return{flag17:1};};f.api.request(f.manager,1,-1,null,null,0);assert.equal(reads,2);assert.deepEqual(f.events,[]);});
test('two relationship temporaries share scratch with distinct native retirement effects',()=>{
 const f=fixture(),a=target(),b=target();let saved,checks=0;f.world.checkNativeGoalRequestRelationship5300d0=(p,ref)=>{checks++;if(checks===2)assert.equal(saved,ref);saved=ref;assert.equal(ref.fieldc,checks===1?a:b);assert.notEqual(ref.field4,ref);return true;};
 f.api.request(f.manager,1,-1,a,b,0);assert.equal(checks,2);assert.equal(a.head.field4,a.head);assert.equal(b.head.field4,b.head);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.events.length,2);
});
test('relationship rejection cleans only reached ring and never enumerates; native exception unwinds',()=>{
 for(const result of[false,'throw']){const f=fixture(),a=target();f.world.checkNativeGoalRequestRelationship5300d0=()=>{if(result==='throw')throw Object.assign(Error('native'),{nativeCode:1});return result;};
 if(result==='throw')assert.throws(()=>f.api.request(f.manager,1,-1,a,null,0),/native/);else f.api.request(f.manager,1,-1,a,null,0);
 assert.equal(a.head.field4,a.head);assert.equal(f.heap.stackDiagnostics().frames,0);assert.deepEqual(f.events,[]);}
});
test('clear captures initial rows and count; exception preserves published count',()=>{const f=fixture(),rows=[{field0:{address:1}},{field0:{address:2}}];f.manager.field4=rows;f.manager.field8=2;let seen=[];f.world.invokeNativeGoalRequestRowDestructor=(row,table,slot,flag)=>{seen.push(table.address);f.manager.field4=[];assert.equal(slot,0);assert.equal(flag,0);if(seen.length===2)throw Object.assign(Error('native'),{nativeCode:1});};assert.throws(()=>f.api.clear(f.manager),/native/);assert.deepEqual(seen,[1,2]);assert.equal(f.manager.field8,2);});

test('first temporary inline retirement keeps dead pointers until second null-sprite read',()=>{
 const f=fixture(),a=target(),b=target();let saved,reads=0;
 Object.defineProperty(f.world,'global66acf8',{get(){reads++;if(reads===2){assert.equal(saved.field4,a.head);assert.equal(saved.field8,a.head);assert.equal(saved.fieldc,a);assert.equal(a.head.field4,a.head);}return null;}});
 f.world.checkNativeGoalRequestRelationship5300d0=(personality,ref)=>{saved=ref;return true;};
 f.api.request(f.manager,1,-1,a,b,0);assert.equal(reads,2);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('nonnull request composes canonical personality getter and real empty relationship lookup',()=>{
 const f=fixture(),personality=f.heap.hostServices.allocateNativePetConstruction(24),relations=f.heap.hostServices.allocateNativePetConstruction(0x48),a=target();
 f.actor.execution.field0={address:0x5b88c0};f.actor.execution.field3d50=f.manager;f.manager.field14=[{field4:-1}];f.actor.execution.field3d44=personality;f.actor.execution.field4b64={field5bb7c:relations};f.heap.writePointer(personality,20,f.actor);delete f.world.invokeNativeGoalRequestOwnerVirtual;
 f.api.request(f.manager,1,-1,a,null,0);assert.deepEqual(f.events,[]);assert.equal(a.head.field4,a.head);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('clear default destroys canonical owned request references without freeing retained vector capacity',()=>{
 const f=fixture(),raw=f.heap.hostServices.allocateNativePetConstruction(120),a=target();createNativeGoalManagerCandidates(f.world).constructRows(raw,0,2);f.manager.field4=raw;f.manager.field8=2;f.manager.fieldc=2;
 const links=createNativeReferenceLink(f.world);for(let i=0;i<2;i++)links.assign(nativeGoalRequestRow(raw,i).field8,a);
 assert.notEqual(a.head.field4,a.head);f.api.clear(f.manager);assert.equal(a.head.field4,a.head);assert.equal(f.manager.field8,0);assert.equal(f.manager.field4,raw);assert.equal(f.manager.fieldc,2);assert.equal(f.heap.bytes(raw).length,120);
});
