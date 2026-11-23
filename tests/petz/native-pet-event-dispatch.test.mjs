import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativePetEventDispatch} from '../../web/petz/native-pet-event-dispatch.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetEventInsertion,nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeNullSprite:()=>null},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field3b64={field0:NATIVE_AREA_TABLES.root};const vector=actor.execution.field4b48;vector.field0=world.allocateNativePetConstruction(1);vector.field4=0;vector.field8=0;const raw=world.allocateNativePetConstruction(16),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12])views.pointers.add(n);const head=views.record(0,16);head.field0={address:0x5a76ac};head.field4=head;head.field8=head;const target={field130:{field4:0},head};world.resolveReferenceLinkHead=t=>t.head;return{heap,world,actor,vector,target,head,api:createNativePetEventInsertion(world)};}
function ring(h){let n=0;for(let r=h.field4;r!==h;r=r.field4){assert.equal(r.field4.field8,r);assert.ok(++n<25);}return n;}

function burstFixture({fear=0,distance=100,species=2,bark=0,dependent=-1}={}){
 const f=fixture(),calls=[],goals=[],event={field4:9,field8:{fieldc:f.target},field18:{fieldc:f.target}};
 f.actor.execution.field4900=dependent;f.actor.execution.field3e04=50;f.actor.execution.field3d50={field0:{address:0x5bf1ec}};
 f.world.getNativePetBurstReactionStackBytes=n=>{assert.equal(n,0x288);return new Uint8Array(n).fill(0xa5);};
 f.world.invokeNativePetEventDispatchVirtual=(actor,table,slot,...args)=>{calls.push([slot,...args]);if(slot===0x414){assert.deepEqual(args,[f.actor,13]);return 37;}if(slot===0x2b8)return args[0]===37?fear:bark;if(slot===0x314){assert.equal(args[0],event.field8.fieldc);return distance;}if(slot===0x18c){assert.deepEqual(args,[1]);return species;}throw Error('Unexpected burst virtual '+slot.toString(16));};
 f.world.invokeNativePetUpdateGoalManagerVirtual=(actor,manager,table,slot,g)=>{assert.equal(slot,0x10);goals.push([g.field4,g.field38,g.field28,g.field2c,g.field30]);assert.equal(g.field14,[92,81].includes(g.field4)?f.target:null);assert.equal(g.field24,g.field4===92?f.target:null);assert.equal(ring(f.head),g.field4===92?2:g.field4===81?1:0);};
 return{...f,calls,goals,event,dispatch:createNativePetEventDispatch(f.world)};
}

test('burst reaction selects fear, close startle, dog bark and cat retreat with exact native priorities',()=>{
 for(const [input,expected]of[[{fear:257},[46,99,-1,-1,-1]],[{distance:99},[92,100,510,0,-1]],[{species:1,bark:1},[24,98,502,0,0]],[{species:0},[81,98,0,-1,-1]]]){
  const f=burstFixture(input);f.dispatch.burstReaction(f.actor,f.event,7);assert.deepEqual(f.goals,[expected]);assert.equal(ring(f.head),0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});

test('burst gates use low-byte chance, signed distance boundary and the dependent WORD',()=>{
 for(const input of[{fear:256},{fear:1,dependent:0},{species:1,bark:0},{species:1,bark:1,dependent:0},{species:0,dependent:65534}]){
  const f=burstFixture(input);f.dispatch.burstReaction(f.actor,f.event,100);assert.deepEqual(f.goals,[]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 const near=burstFixture({fear:1,dependent:0,distance:99});near.dispatch.burstReaction(near.actor,near.event,100);assert.deepEqual(near.goals,[[92,100,510,0,-1]]);
 const wrapped=burstFixture({fear:1,dependent:0x1ffff});wrapped.dispatch.burstReaction(wrapped.actor,wrapped.event,100);assert.deepEqual(wrapped.goals,[[46,99,-1,-1,-1]]);
});

test('burst chance keeps the captured table and reads live dependent status after the callback',()=>{
 const f=burstFixture(),original=f.actor.execution.field0,replacement={address:0x5b7e28};
 f.world.invokeNativePetEventDispatchVirtual=(actor,table,slot,...args)=>{if(slot===0x414){assert.equal(table,original);f.actor.execution.field0=replacement;return 91;}assert.equal(slot,0x2b8);assert.equal(table,original);assert.deepEqual(args,[91]);f.actor.execution.field4900=-1;return 1;};
 f.dispatch.burstReaction(f.actor,f.event,0);assert.deepEqual(f.goals,[[46,99,-1,-1,-1]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('burst argument construction reloads the first target after obtaining the null second target',()=>{
 const f=burstFixture({species:0});f.event.field8.fieldc=null;
 f.world.getNativeNullSprite=()=>{f.event.field8.fieldc=f.target;return null;};
 f.dispatch.burstReaction(f.actor,f.event,100);assert.deepEqual(f.goals,[[81,98,0,-1,-1]]);assert.equal(ring(f.head),0);
});

test('burst distance captures its virtual table before reading the event target',()=>{
 const f=burstFixture({distance:99}),original=f.actor.execution.field0,replacement={address:0x5b7e28},virtual=f.world.invokeNativePetEventDispatchVirtual;let checked=false;
 Object.defineProperty(f.event.field8,'fieldc',{get(){f.actor.execution.field0=replacement;return f.target;}});
 f.world.invokeNativePetEventDispatchVirtual=(a,t,s,...args)=>{if(s===0x314){assert.equal(t,original);assert.equal(args[0],f.target);checked=true;return 99;}return virtual(a,t,s,...args);};
 f.dispatch.burstReaction(f.actor,f.event,100);assert.equal(checked,true);assert.deepEqual(f.goals,[[92,100,510,0,-1]]);assert.equal(ring(f.head),0);
});

test('burst goal insertion retains actual frame and target references across a continuation',()=>{
 const f=burstFixture({distance:99}),check=f.world.invokeNativePetUpdateGoalManagerVirtual;
 f.world.invokeNativePetUpdateGoalManagerVirtual=function*(...args){check(...args);yield {kind:'burst-goal-test'};assert.equal(ring(f.head),2);};
 const task=f.dispatch.burstReactionTask(f.actor,f.event,100);assert.deepEqual(task.next(),{value:{kind:'burst-goal-test'},done:false});assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:0x288});assert.equal(ring(f.head),2);assert.equal(task.next().done,true);assert.equal(ring(f.head),0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('burst native insertion errors unwind references while host diagnostics preserve the reached prefix',()=>{
 for(const native of[true,false]){const f=burstFixture({distance:99}),error=Object.assign(Error('burst insertion'),native?{nativeCode:6}:{});
  f.world.invokeNativePetUpdateGoalManagerVirtual=()=>{assert.equal(ring(f.head),2);throw error;};assert.throws(()=>f.dispatch.burstReaction(f.actor,f.event,100),e=>e===error);assert.equal(ring(f.head),native?0:2);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);
 }
});

test('burst cat retirement disarms its goal while fear, startle and dog arms retain native unwind ownership',()=>{
 for(const input of[{fear:1},{distance:99},{species:1,bark:1},{species:0}]){
  const f=burstFixture(input),error=Object.assign(Error('burst retirement'),{nativeCode:6});let attempts=0;
  f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,token)=>{const ref=token.field40.fielde4;ref.field4={set field8(value){attempts++;if(attempts===1)throw error;}};};
  assert.throws(()=>f.dispatch.burstReaction(f.actor,f.event,100),e=>e===error);assert.equal(attempts,input.species===0?1:2);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('peer reaction always queries target before reloading event and choosing its native return arm',()=>{
 const f=fixture(),api=createNativePetEventDispatch(f.world),event={field4:19,field18:{fieldc:f.target}},seen=[];
 f.world.getNativePetPeerReactionStackBytes=n=>new Uint8Array(n).fill(0xa5);
 f.world.invokeNativePetEventDispatchVirtual=(actor,table,slot,target,out,suppress)=>{assert.equal(slot,0x760);assert.equal(target,f.target);assert.equal(suppress,0);assert.equal(out.field0,0xa5a5a5a5|0);seen.push(slot);event.field4=38;};
 f.world.executeNativePetPeerReaction502a20=(actor,row,priority)=>{assert.equal(row,event);assert.equal(priority,100);seen.push(row.field4);};
 api.peerReaction(f.actor,event,100);assert.deepEqual(seen,[0x760,38]);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.world.invokeNativePetEventDispatchVirtual=()=>{seen.push(0x760);};event.field4=19;api.peerReaction(f.actor,event,100);assert.deepEqual(seen,[0x760,38,0x760]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('cursor reaction ignores ordinary pickup drop throw and signed boundary IDs without mutating event bytes',()=>{
 const f=fixture(),api=createNativePetEventDispatch(f.world),row=nativePetEventRow(f.heap.registerStaticStorage(new Uint8Array(40).fill(0xa5)));
 f.world.nextRandom=()=>assert.fail('Ignored cursor event cannot consume randomness');
 for(const id of[-2147483648,-1,0,2,3,5,46,52,2147483647]){row.field4=id;const before=f.heap.bytes(row).slice();api.child(f.actor,f.actor.execution.field0,0x7b0,row,100);assert.deepEqual(f.heap.bytes(row),before);}
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('cursor reaction override preserves the event pointer and priority; default requires real automatic bytes',()=>{
 const f=fixture(),api=createNativePetEventDispatch(f.world),event={field4:47};assert.throws(()=>api.child(f.actor,f.actor.execution.field0,0x7b0,event,100),/getNativePetCursorReactionStackBytes/);
 const seen=[];f.world.executeNativePetCursorReaction501460=(actor,row,priority)=>{assert.equal(actor,f.actor);assert.equal(row,event);assert.equal(priority,73);seen.push(row.field4);};
 for(let id=47;id<=51;id++){event.field4=id;api.child(f.actor,f.actor.execution.field0,0x7b0,event,73);}assert.deepEqual(seen,[47,48,49,50,51]);
});

function dispatchFixture(){const f=fixture();f.world.getNativePetEventDispatchStackBytes=n=>new Uint8Array(n).fill(0xa5);f.actor.execution.field3d50={field0:{address:0x5bf1ec}};f.target.execution={field0:{address:0x1234},field3694:9};f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{assert.equal(slot,0x18c);assert.equal(args[0],0);return 6;};return{...f,dispatch:createNativePetEventDispatch(f.world)};}
test('disabled event reaction still reads live target adjectives then destroys genuine owning queue',()=>{const f=dispatchFixture();f.api.insert(f.actor,21,f.target,f.target);assert.equal(ring(f.head),2);f.actor.execution.field3ee4={};f.dispatch.handle(f.actor);assert.equal(ring(f.head),0);assert.equal(f.vector.field4,0);assert.equal(f.actor.execution.flag4b54,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('reverse event12 invalidates every matching reference before dirty manager callback and cleanup',()=>{const f=dispatchFixture();f.api.insert(f.actor,21,f.target,f.target);f.api.insert(f.actor,12,f.target,f.target);const trace=[];f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,target,id)=>{trace.push(slot);assert.equal(slot,0x508);assert.equal(target,f.target);assert.equal(id&65535,9);};f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot)=>{trace.push(slot);assert.equal(slot,0x28);assert.equal(ring(f.head),0);assert.equal(nativePetEventRow(f.vector.field0,0).field4,-1);assert.equal(nativePetEventRow(f.vector.field0,1).field4,-1);};f.dispatch.handle(f.actor);assert.deepEqual(trace,[0x508,0x28]);assert.equal(f.vector.field4,0);});
test('null target invalidation dirties manager and clears real references before callback',()=>{const f=dispatchFixture();f.api.insert(f.actor,21,f.target,null);let called=0;f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot)=>{called++;assert.equal(slot,0x28);assert.equal(ring(f.head),0);};f.dispatch.handle(f.actor);assert.equal(called,1);assert.equal(f.vector.field4,0);});
test('native child error releases automatic storage while retaining unconsumed event ownership',()=>{const f=dispatchFixture();f.api.insert(f.actor,21,f.target,f.target);f.world.invokeNativePetEventDispatchVirtual=()=>{throw Object.assign(Error('reaction'),{nativeCode:6});};assert.throws(()=>f.dispatch.handle(f.actor),/reaction/);assert.equal(f.vector.field4,1);assert.equal(ring(f.head),2);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('forward reactions use low-byte classification over original reverse-loop DWORD and observe appended events',()=>{const f=dispatchFixture();f.api.insert(f.actor,21,f.target,f.target);f.world.global66a338={};f.world.getShlGlobals=()=>({flag2b:1});f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{if(slot===0x18c)return args[0]===0?6:0;if(slot===0x908)return null;if([0x47c,0x26c,0x798].includes(slot))return 0;throw Error('slot '+slot.toString(16));};const ids=[];f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,...args)=>{assert.equal(slot,0x3c);assert.deepEqual(args.slice(0,1),[0]);assert.equal(args[4],-256);ids.push(args[1]);if(ids.length===1)f.api.insert(f.actor,22,f.target,f.target);};f.dispatch.handle(f.actor);assert.deepEqual(ids,[21,22]);assert.equal(ring(f.head),0);assert.equal(f.vector.field4,0);});

test('event20 case reaction constructs actual priority99 goal98 and retires embedded plan references',()=>{const f=dispatchFixture();f.api.insert(f.actor,20,f.target,f.target);const goalQueries=[];f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{if(slot===0x18c)return args[0]===0?6:18;if(slot===0x47c||slot===0x330)return 1;throw Error('unexpected '+slot.toString(16));};f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,token)=>{goalQueries.push(slot);if(slot===0xc)return{field4:0};assert.equal(slot,0x10);assert.equal(token.field4,98);assert.equal(token.field38,99);assert.equal(token.field28,-1);assert.equal(token.field14,f.target);assert.equal(token.field24,f.target);assert.equal(token.field40.field4,-1);assert.equal(ring(f.head),4);};f.dispatch.handle(f.actor);assert.deepEqual(goalQueries,[0xc,0xc,0x10]);assert.equal(ring(f.head),0);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('known second target constructs goal33 after second argument link and preserves requested360',()=>{const f=dispatchFixture();f.api.insert(f.actor,21,f.target,f.target);f.world.getShlGlobals=()=>({flag2b:0,field30:{}});f.world.getNativeNullSprite=()=>{assert.equal(ring(f.head),3);return null;};f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{if(slot===0x18c)return args[0]===0?6:0;if(slot===0x47c)return 0;if(slot===0x908)return null;if(slot===0x26c)return 1;if(slot===0x760){args[1].flag4=0;return;}throw Error('slot '+slot.toString(16));};let calls=0;f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,token)=>{calls++;assert.equal(slot,0x10);assert.deepEqual([token.field4,token.field38,token.field28],[33,98,360]);assert.equal(token.field14,null);assert.equal(token.field24,f.target);assert.equal(ring(f.head),3);};f.dispatch.handle(f.actor);assert.equal(calls,1);assert.equal(ring(f.head),0);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('57fa20 compares actual target ancestry with sex-selected owner parent and aliases real GUID bytes',()=>{const f=dispatchFixture(),alloc=n=>f.world.allocateNativePetConstruction(n),ownerInfo=alloc(0x5bc84),targetInfo=alloc(0x5bc84),ownerAnc=alloc(44),targetAnc=alloc(44),male=alloc(44),female=alloc(44),target=createNativeActorStorage(f.heap,alloc(0x4be4),'pet');f.actor.execution.field4b64=ownerInfo;target.execution.field4b64=targetInfo;f.heap.writePointer(ownerInfo,0x5bbb4,ownerAnc);f.heap.writePointer(targetInfo,0x5bbb4,targetAnc);f.heap.writePointer(ownerAnc,0,male);f.heap.writePointer(ownerAnc,4,female);f.heap.bytes(targetAnc,28,16).fill(7);f.heap.bytes(male,28,16).fill(7);f.heap.bytes(female,28,16).fill(8);const calls=[];f.world.uuidEqual=(a,b,status)=>{calls.push([a[0],b[0]]);assert.equal(status.field0>>>0,f.heap.token(target));status.field0=0;return Number(a.every((x,i)=>x===b[i]));};f.heap.bytes(targetInfo,0x5bbb0,1)[0]=1;assert.equal(f.dispatch.parentMatches(f.actor,target),true);f.heap.bytes(targetInfo,0x5bbb0,1)[0]=0;assert.equal(f.dispatch.parentMatches(f.actor,target),false);f.heap.writePointer(ownerAnc,4,null);assert.equal(f.dispatch.parentMatches(f.actor,target),false);assert.deepEqual(calls,[[7,7],[7,8]]);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('entrance peer event constructs native self, dependent and other-pet goals after one information query',()=>{
 for(const kind of['self','dependent','missing-dependent','other']){const f=fixture(),api=createNativePetEventDispatch(f.world),self=kind!=='other',event={field4:0,field18:{fieldc:self?f.actor:f.target}};f.actor.execution.field4900=kind.includes('dependent')?42:-1;f.actor.execution.field3d50={field0:{address:0x5bf1ec}};
  f.target.execution={field3694:42};f.world.global66a860=kind==='dependent'?1:0;f.world.global66a85c=f.world.allocateNativePetConstruction(4);f.heap.writePointer(f.world.global66a85c,0,f.target);f.world.getNativePetPeerReactionStackBytes=n=>new Uint8Array(n).fill(0xa5);
  const calls=[];f.world.invokeNativePetEventDispatchVirtual=(a,t,slot)=>{assert.equal(slot,0x760);calls.push('info');};f.world.getNativeNullSprite=()=>{calls.push('empty');return null;};
  f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,token)=>{assert.equal(slot,0x10);calls.push('goal');assert.equal(token.field4,self?(kind.includes('dependent')?10:36):33);assert.equal(token.field38,kind.includes('dependent')?99:98);assert.equal(token.field28,kind.includes('dependent')?1:-1);assert.equal(token.field2c,-1);assert.equal(token.field30,-1);assert.equal(token.field14,null);assert.equal(token.field24,kind==='dependent'||kind==='other'?f.target:null);assert.equal(token.field40.field4,-1);assert.equal(ring(f.head),kind==='dependent'||kind==='other'?1:0);};
  api.peerReaction(f.actor,event,100);assert.deepEqual(calls,kind==='self'?['info','empty','empty','goal']:['info','empty','goal']);assert.equal(ring(f.head),0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('entrance goal insertion failure retires genuine temporary references only for native exceptions',()=>{
 for(const native of[true,false]){const f=fixture(),api=createNativePetEventDispatch(f.world),event={field4:0,field18:{fieldc:f.target}},error=Object.assign(Error('goal'),native?{nativeCode:6}:{});f.world.getNativePetPeerReactionStackBytes=n=>new Uint8Array(n);f.actor.execution.field3d50={field0:{address:0x5bf1ec}};f.world.invokeNativePetEventDispatchVirtual=()=>{};f.world.invokeNativePetUpdateGoalManagerVirtual=()=>{assert.equal(ring(f.head),1);throw error;};assert.throws(()=>api.peerReaction(f.actor,event,100),e=>e===error);assert.equal(ring(f.head),native?0:1);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});


function targetReactionFixture(){
 const f=fixture(),trace=[],event={field4:19,field8:{fieldc:f.target},field18:{fieldc:null}},api=createNativePetEventDispatch(f.world);
 f.target.execution={field0:{address:0x1234}};f.actor.execution.field4900=-1;f.actor.execution.field3d50={field0:{address:0x5bf1ec}};
 f.world.getNativePetTargetReactionStackBytes=n=>new Uint8Array(n).fill(0xa5);
 f.world.getShell=()=>({field30:{}});f.world.getNativeCursorSprite=()=>null;
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{trace.push([slot,...args]);if(slot===0x414)return 50;if(slot===0x18c)return 0;throw Error('unexpected '+slot.toString(16));};
 f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,...args)=>{trace.push(['manager',slot,...args]);if(slot===8)return null;if(slot===0x10){const token=args[0];assert.equal(token.field14,f.target);assert.equal(token.field24,null);assert.equal(ring(f.head),1);return;}throw Error('unexpected manager');};
 return {...f,trace,event,reaction:()=>api.targetReaction(f.actor,event,100)};
}

test('target reaction shell gate touches neither event nor traits and retires its exact automatic frame',()=>{
 const f=targetReactionFixture();f.world.getShell=()=>({field30:null});f.event.field8=null;f.reaction();assert.deepEqual(f.trace,[]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('timid target reaction captures trait/chance table, owns Goal81 references and ignores caller priority',()=>{
 const f=targetReactionFixture(),table=f.actor.execution.field0,replacement={address:0x5b7e28};let added=0;
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{if(slot===0x414){assert.deepEqual(args,[f.actor,3]);return 29;}if(slot===0x410){assert.equal(t,table);assert.deepEqual(args,[3,20,0]);f.actor.execution.field0=replacement;return 17;}if(slot===0x2b8){assert.equal(t,table);assert.deepEqual(args,[17]);return 257;}throw Error('unexpected');};
 f.world.getNativeCursorSprite=()=>{assert.equal(ring(f.head),1);f.event.field18.fieldc=f.target;return f.target;};
 f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,token)=>{added++;assert.equal(slot,0x10);assert.deepEqual([token.field4,token.field38,token.field28,token.field2c,token.field30],[81,98,0,-1,-1]);assert.equal(token.field14,f.target);assert.equal(ring(f.head),1);};
 f.reaction();assert.equal(added,1);assert.equal(ring(f.head),0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('target reaction priority and replacement gates retain existing strong Goal47 unless event20 forces replacement',()=>{
 for(const kind of ['absent','weak','strong','ordinary','force','type3','priority99','priority75']){
  const f=targetReactionFixture(),oldTarget={execution:{field0:{address:0x1234}}},previous=kind==='absent'?null:{field14:oldTarget},added=[];
  if(kind==='force')f.event.field4=20;
  if(kind==='priority75')f.world.getNativeCursorSprite=()=>({});
  f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{if(slot===0x414)return 30;assert.equal(slot,0x18c);const index=args[0];if(index===1)return kind==='priority99'?2:0;if(a===oldTarget)return index===36&&kind==='strong'?51:0;return index===36&&['weak','strong'].includes(kind)?51:index===2&&kind==='type3'?3:0;};
  f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,...args)=>{if(slot===8){assert.deepEqual(args,[47,0,0,kind==='priority99'?99:kind==='priority75'?75:98]);return previous;}assert.equal(slot,0x10);added.push([args[0].field4,args[0].field38,args[0].field28]);};
  f.reaction();assert.equal(added.length,['absent','weak','force','type3'].includes(kind)?1:0,kind);if(added.length)assert.deepEqual(added[0],[47,98,-1]);assert.equal(ring(f.head),0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('dependent WORD suppresses timid goal after chance and cursor priority reloads event after callback',()=>{
 const f=targetReactionFixture();f.actor.execution.field4900=65534;let chance=0,added=0;
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,index)=>{if(slot===0x414)return 0;if(slot===0x410)return 20;if(slot===0x2b8){chance++;return 1;}assert.equal(slot,0x18c);return 0;};
 f.world.getNativeCursorSprite=()=>{f.event.field18.fieldc=f.target;return f.target;};
 f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,...args)=>{if(slot===8){assert.deepEqual(args,[47,0,0,98]);return null;}added++;assert.equal(args[0].field4,47);};
 f.reaction();assert.equal(chance,1);assert.equal(added,1);assert.equal(ring(f.head),0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('target reaction native manager failure unwinds goal references and frames; host failure preserves prefix',()=>{
 for(const native of [true,false]){const f=targetReactionFixture(),error=Object.assign(Error('manager'),native?{nativeCode:6}:{});
  f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot)=>{if(slot===8)return null;assert.equal(ring(f.head),1);throw error;};
  assert.throws(f.reaction,e=>e===error);assert.equal(ring(f.head),native?0:1);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);
 }
});


test('canonical Pet virtual reaches target reaction without an override and keeps unknown tables explicit',()=>{
 const f=targetReactionFixture(),api=createNativePetEventDispatch(f.world);delete f.world.invokeNativePetEventDispatchVirtual;f.world.getShell=()=>({field30:0});
 api.child(f.actor,f.actor.execution.field0,0x7d8,f.event,100);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.throws(()=>api.child(f.actor,{address:0x1234},0x7d8,f.event,100),/invokeUnknownNativePetEventDispatchVirtual/);
});

test('target reaction reloads candidate pointers after adjective callbacks before replacement decision',()=>{
 const f=targetReactionFixture(),other={execution:{field0:{address:0x1234}}},previous={field14:other};let changed=false;
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,index)=>{if(slot===0x414)return 50;assert.equal(slot,0x18c);if(index===1)return 0;if(index===36&&a===other){previous.field14=f.target;return 0;}if(index===2&&a===f.target&&!changed){changed=true;return 0;}if(index===36&&a===f.target){f.event.field8.fieldc=other;return 0;}if(index===2&&a===other)return 3;throw Error('unexpected live target');};
 f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,token)=>{if(slot===8)return previous;assert.equal(slot,0x10);assert.equal(token.field14,other);};
 other.field130={field4:0};other.head=f.head;
 f.reaction();assert.equal(changed,true);assert.equal(ring(f.head),0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

function cursorFixture(id){
 const f=fixture(),trace=[],goals=[],event={field4:id,field18:{fieldc:f.target}},s=f.actor.execution;
 s.field4900=-1;s.field3d50={field0:{address:0x5bf1ec}};s.field3e04=123;
 f.world.getNativePetCursorReactionStackBytes=n=>new Uint8Array(n).fill(0xa5);
 f.world.getShell=()=>({flag2b:0,field274:1,field30:{},field550:0});
 f.world.global66a338={execution:{field3cbc:2400}};f.world.global66a820={field32a:'Family Room'};
 f.world.stricmp=(a,b)=>a.toLowerCase()===b.toLowerCase()?0:1;
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{trace.push([slot,...args]);switch(slot){case 0x7ec:case 0x6c0:case 0x84:return;case 0x318:args[0].field0=10;args[0].field4=20;return;case 0x410:return 2;case 0x2b8:case 0x424:return 0;case 0x18c:return 1;case 0x380:return f.target;default:throw Error('slot '+slot.toString(16));}};
 f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,...args)=>{trace.push(['manager',slot,...args]);if(slot===8)return null;if(slot===0xc)return{field4:0};if(slot===0x34)return;assert.equal(slot,0x10);const g=args[0];goals.push([g.field4,g.field38,g.field28,g.field2c,g.field30,g.field14,g.field24]);assert.equal(g.field40.field4,-1);};
 return{...f,trace,goals,event,reaction:()=>createNativePetEventDispatch(f.world).cursorReaction(f.actor,event,73)};
}
function cursorBalanced(f){assert.equal(ring(f.head),0);assert.equal(f.heap.stackDiagnostics().frames,0);}

test('cursor event48 is a native no-op without callbacks or RNG',()=>{const f=cursorFixture(48);delete f.world.getNativePetCursorReactionStackBytes;f.reaction();assert.deepEqual(f.trace,[]);assert.deepEqual(f.goals,[]);cursorBalanced(f);});

test('cursor event50 resets the stack before owning the parameterized Goal24',()=>{const f=cursorFixture(50);f.reaction();assert.deepEqual(f.trace[0],[0x84,0,5]);assert.deepEqual(f.goals,[[24,99,515,0,-1,null,null]]);cursorBalanced(f);});

test('cursor event51 selects a real target and clears manager before Goal45, with current-goal and null gates',()=>{
 for(const kind of ['select','null','already']){const f=cursorFixture(51),virtual=f.world.invokeNativePetEventDispatchVirtual,manager=f.world.invokeNativePetUpdateGoalManagerVirtual;
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{assert.equal(slot,0x380);assert.deepEqual(args,[f.actor,0,0,2,0,2,-1]);return kind==='null'?null:virtual(a,t,slot,...args);};
 f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,...args)=>{if(slot===0xc&&kind==='already')return{field4:45};if(slot===0x34)assert.deepEqual(args,[-1,0]);if(slot===0x10)assert.equal(ring(f.head),1);return manager(a,m,t,slot,...args);};
 f.reaction();assert.deepEqual(f.goals,kind==='select'?[[45,98,0,-1,-1,f.target,null]]:[]);if(kind==='select')assert.deepEqual(f.trace.filter(x=>x[0]==='manager').map(x=>x[1]),[0xc,0x34,0x10]);cursorBalanced(f);}
});

test('cursor idle reaction applies dependent, shell, interval and active-session gates',()=>{
 for(const kind of ['dependent','no-session','before','nonmultiple','zero-interval','demo','no-owner','eligible']){const f=cursorFixture(49),virtual=f.world.invokeNativePetEventDispatchVirtual;
 if(kind==='dependent')f.actor.execution.field4900=9;
 if(kind==='no-session')f.world.getShell=()=>({flag2b:0,field274:0,field30:null,field550:0});
 if(kind==='before')f.world.global66a338.execution.field3cbc=2399;
 if(kind==='nonmultiple')f.world.global66a338.execution.field3cbc=2401;
 if(kind==='zero-interval')f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>slot===0x410?0:virtual(a,t,slot,...args);
 if(kind==='demo')f.world.getShell=()=>({flag2b:1});
 if(kind==='no-owner')f.world.getShell=()=>({flag2b:0,field274:0,field30:null,field550:1});
 f.reaction();assert.deepEqual(f.goals,['no-session','zero-interval','eligible'].includes(kind)?[[kind==='no-session'?25:50,99,-1,-1,-1,null,null]]:[],kind);cursorBalanced(f);}
});

test('cursor idle selected peer owns a character reference and suppresses duplicate Goal50',()=>{
 const f=cursorFixture(49),links=createNativeReferenceLink(f.world),virtual=f.world.invokeNativePetEventDispatchVirtual;
 f.target.execution={field3d50:{field0:{address:0x5bf1ec}}};let selected;
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{if(slot===0x424){selected=args[0];assert.equal(selected.field0.address,0x5b63b4);assert.equal(args[1],-1);links.assign(selected,f.target);assert.equal(ring(f.head),1);return 257;}return virtual(a,t,slot,...args);};
 f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot)=>{assert.equal(a,f.target);assert.equal(slot,0xc);assert.equal(ring(f.head),1);return{field4:50};};
 f.reaction();assert.deepEqual(f.goals,[]);cursorBalanced(f);
});

test('cursor idle chance uses its low byte and Nursery comparison to choose Goal25 or50',()=>{
 for(const [chance,room,id] of [[257,'Family Room',25],[256,'Family Room',50],[1,'nUrSeRy',50]]){const f=cursorFixture(49),virtual=f.world.invokeNativePetEventDispatchVirtual;let comparisons=0;f.world.global66a820.field32a=room;f.world.stricmp=(a,b)=>{comparisons++;return a.toLowerCase()===b.toLowerCase()?0:1;};f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{if(slot===0x2b8){assert.deepEqual(args,[25]);return chance;}return virtual(a,t,slot,...args);};f.reaction();assert.equal(f.goals[0][0],id);assert.equal(comparisons,chance===256?0:1);cursorBalanced(f);}
});

test('cursor event47 captures tables across callbacks, compares floor and creates Goal5',()=>{
 const f=cursorFixture(47),initial=f.actor.execution.field0,replacement={address:0x5b7e28},virtual=f.world.invokeNativePetEventDispatchVirtual;f.actor.execution.flag3ea0=1;delete f.world.global66a338;
 f.world.getNativeCursorSprite=()=>{f.actor.execution.field0=replacement;return f.target;};
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{if(slot===0x318){assert.equal(t,initial);assert.equal(args[1],f.target);}if(slot===0x410){assert.equal(t,replacement);assert.deepEqual(args,[2,0,50]);f.actor.execution.field0=initial;return 37;}if(slot===0x2b8){assert.equal(t,replacement);assert.deepEqual(args,[37]);return 256;}if(slot===0x18c){assert.equal(t,initial);return 0;}return virtual(a,t,slot,...args);};
 f.world.invokeNativeCursorReactionAreaVirtual=(area,t,slot,point)=>{assert.equal(slot,0xbc);assert.deepEqual([point.field0,point.field4],[10,20]);return 21;};
 f.reaction();assert.deepEqual(f.goals,[[5,99,0,-1,-1,null,null]]);assert.deepEqual(f.trace.slice(0,2),[[0x7ec],[0x6c0,f.target]]);cursorBalanced(f);
});

test('cursor event47 preserves held target gates, Goal28 priorities and AL arithmetic',()=>{
 for(const kind of ['held-first','held-second','ordinary','timid','existing','cat']){const f=cursorFixture(47),virtual=f.world.invokeNativePetEventDispatchVirtual,manager=f.world.invokeNativePetUpdateGoalManagerVirtual;let rolls=0;
 if(kind==='held-first')f.actor.execution.field4b1c=f.target;if(kind==='held-second')f.actor.execution.field4b2c=f.target;
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{if(slot===0x18c)return kind==='cat'?0:1;if(slot===0x2b8){rolls++;if(rolls===1)return ['timid','existing','cat'].includes(kind)?1:0;assert.deepEqual(args,[kind==='cat'?50:80]);return kind==='cat'?257:256;}return virtual(a,t,slot,...args);};
 f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,...args)=>{if(slot===8){assert.deepEqual(args,[28,f.target,0,0]);return kind==='existing'?{}:null;}if(slot===0x10)assert.equal(ring(f.head),1);return manager(a,m,t,slot,...args);};
 f.reaction();assert.deepEqual(f.goals,kind.startsWith('held')?[]:[[28,['timid','cat'].includes(kind)?75:98,123,kind==='cat'?1:27,0,null,f.target]],kind);cursorBalanced(f);}
});

test('cursor native failure unwinds both selected and Goal references; host failure retains its prefix',()=>{
 for(const native of [true,false]){const f=cursorFixture(49),links=createNativeReferenceLink(f.world),virtual=f.world.invokeNativePetEventDispatchVirtual,error=Object.assign(Error('insertion'),native?{nativeCode:6}:{});f.target.execution={field3d50:{field0:{address:0x5bf1ec}}};
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{if(slot===0x424){links.assign(args[0],f.target);return 0;}return virtual(a,t,slot,...args);};
 f.world.getNativeNullSprite=()=>f.target;f.world.invokeNativePetUpdateGoalManagerVirtual=()=>{assert.equal(ring(f.head),3);throw error;};
 assert.throws(f.reaction,e=>e===error);assert.equal(ring(f.head),native?0:3);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});


test('cursor retirement uses the original per-arm EH state and never retries disarmed goals',()=>{
 for(const id of [47,49,50,51]){const f=cursorFixture(id),error=Object.assign(Error('retire'),{nativeCode:6}),virtual=f.world.invokeNativePetEventDispatchVirtual,manager=f.world.invokeNativePetUpdateGoalManagerVirtual;let attempts=0;
 if(id===49)f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{if(slot===0x424){createNativeReferenceLink(f.world).assign(args[0],f.target);return 0;}return virtual(a,t,slot,...args);};
 f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,...args)=>{if(slot===0x10){const ref=args[0].field40.fielde4;ref.field4={set field8(value){attempts++;if(attempts===1)throw error;}};return;}return manager(a,m,t,slot,...args);};
 assert.throws(f.reaction,e=>e===error);assert.equal(attempts,id===49||id===50?1:2);cursorBalanced(f);}
});

for(const fail of[false,true])test(`task event dispatch retains queue and temporary Goal ownership across insertion ${fail?'failure':'completion'}`,()=>{
 const f=dispatchFixture();f.api.insert(f.actor,20,f.target,f.target);let calls=0;const error=Object.assign(Error('pending event insertion'),{nativeCode:7});
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>slot===0x18c?(args[0]===0?6:18):1;
 f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,token)=>{if(slot===0xc)return{field4:0};assert.equal(slot,0x10);return(function*(){calls++;assert.equal(token.field4,98);yield 'insert';if(fail)throw error;})();};
 const task=f.dispatch.handleTask(f.actor);assert.equal(task.next().value,'insert');assert.equal(calls,1);assert.equal(f.vector.field4,1);assert.equal(ring(f.head),4);assert.equal(f.heap.stackDiagnostics().frames,1);
 if(fail){assert.throws(()=>task.next(),e=>e===error);assert.equal(f.vector.field4,1);assert.equal(ring(f.head),2);}else{assert.equal(task.next().done,true);assert.equal(f.vector.field4,0);assert.equal(ring(f.head),0);}assert.equal(calls,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
for(const fail of[false,true])test(`task peer reaction suspends with live Goal references and ${fail?'unwinds':'retires'} once`,()=>{
 const f=fixture(),api=createNativePetEventDispatch(f.world),event={field4:0,field18:{fieldc:f.target}},error=Object.assign(Error('peer insert'),{nativeCode:6});f.world.getNativePetPeerReactionStackBytes=n=>new Uint8Array(n);f.actor.execution.field3d50={field0:{address:0x5bf1ec}};f.world.invokeNativePetEventDispatchVirtual=()=>{};let calls=0;
 f.world.invokeNativePetUpdateGoalManagerVirtual=()=> (function*(){calls++;yield 'peer';if(fail)throw error;})();const task=api.peerReactionTask(f.actor,event,100);assert.equal(task.next().value,'peer');assert.equal(ring(f.head),1);assert.equal(f.heap.stackDiagnostics().frames,1);if(fail)assert.throws(()=>task.next(),e=>e===error);else assert.equal(task.next().done,true);assert.equal(calls,1);assert.equal(ring(f.head),0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
test('event insertion defaults reach real GoalManager update and retain input until downstream task settles',()=>{const f=dispatchFixture(),w=f.world,s=f.actor.execution;w.nextUnixTime=()=>123;const gm=createNativePetManagers(f.actor,w).constructGoalManager(w.allocateNativePetConstruction(0x174));gm.field10=f.actor;gm.flag20=1;s.field3d50=gm;s.field338c=0;s.field3ce4=0;s.field3ef4=null;w.getPettingGoalTime=()=>123;f.api.insert(f.actor,20,f.target,f.target);w.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>slot===0x18c?(args[0]===0?6:18):1;let calls=0;const error=Object.assign(Error('downstream task'),{nativeCode:7});w.dispatchPettingGoalTask=function*(a,id,g){assert.equal(a,f.actor);assert.equal(id,98);assert.equal(g,gm.field14[0]);calls++;yield 'goal';throw error;};const task=f.dispatch.handleTask(f.actor);assert.equal(task.next().value,'goal');assert.equal(calls,1);assert.equal(gm.field14[0].field4,98);assert.equal(f.vector.field4,1);assert.equal(ring(f.head),8);assert.throws(()=>task.next(),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(ring(f.head),6);assert.equal(f.vector.field4,1);assert.equal(calls,1);});

// Pet +7d4 5035a0: the goal-building branch 50361f.
function familiarFixture({id=0,trait=100,goals=[],sender=null}={}){
 const f=fixture(),trace=[],event={field4:id,field8:{fieldc:f.target},field18:{fieldc:sender}},api=createNativePetEventDispatch(f.world),slots=Array.from({length:10},(_,i)=>goals[i]??{field4:-1,field14:null});
 f.target.execution={field0:{address:0x1234}};f.actor.execution.field3d50={field0:{address:0x5bf1ec},field14:slots};
 f.world.getNativeCursorSprite=()=>({cursor:true});
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{trace.push([slot,...args.map(x=>x===f.actor?'self':x===f.target?'target':x)]);if(slot===0x414)return trait;if(slot===0x798)return args[0]===f.target?1:0;if(slot===0x35c||slot===0x330)return (args[0]?.[`gate${slot.toString(16)}`])??0;throw Error('unexpected '+slot.toString(16));};
 const added=[];f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,token)=>{assert.equal(slot,0x10);added.push([token.field4,token.field38,token.field14===f.target,token.field24,token.field28,token.field2c,token.field30]);assert.equal(ring(f.head),1);};
 return{...f,trace,event,added,run:()=>api.familiarReaction(f.actor,event,100)};
}
test('familiar reaction adds goal102 at priority 99 for events 0, 2, 4 and 20 at trait mapping 16 = 100',()=>{
 for(const id of [0,2,4,20]){const f=familiarFixture({id});f.run();assert.deepEqual(f.added,[[102,99,true,null,-1,-1,-1]]);assert.equal(ring(f.head),0);assert.equal(f.heap.stackDiagnostics().frames,0);}
 for(const [id,trait] of [[1,100],[19,100],[21,100],[0,99]]){const f=familiarFixture({id,trait});f.run();assert.deepEqual(f.added,[]);}
});
test('familiar reaction keeps a reachable eat goal and ignores events the pet sent itself',()=>{
 const blocked=familiarFixture({goals:[{field4:-1,field14:null},{field4:23,field14:null}]});
 // Goal23's target: +798 holds, +35c and +330 refuse, so the reaction ends.
 const g=blocked.actor.execution.field3d50.field14;g[1].field14=blocked.target;blocked.run();assert.deepEqual(blocked.added,[]);
 assert.deepEqual(blocked.trace.map(e=>e[0]),[0x414,0x798,0x35c,0x330]);
 for(const gate of ['gate35c','gate330']){const f=familiarFixture();const slots=f.actor.execution.field3d50.field14;slots[0]={field4:23,field14:Object.assign(f.target,{[gate]:1})};f.run();assert.equal(f.added.length,1,gate);}
 const self=familiarFixture();self.event.field18.fieldc=self.actor;self.run();assert.deepEqual(self.added,[]);
});
test('event 17 love query (+268, 500263) answers AlpoSprite false 4b2670 for pets, scene props and Kitchen cabinets',async()=>{
 // Scene soak: a Salon window (Sprite_SalonDoor) as event 17's first target reached +268 with no route.
 const {registerNativeScenePropTables}=await import('../../web/petz/native-kitchen-prop-tables.js'),{NATIVE_KITCHEN_CABINET_TABLES}=await import('../../web/petz/native-kitchen-cabinet.js');
 const module={container:'Area/Salon.env'},door=Object.freeze({module,rva:0x79e4});registerNativeScenePropTables('salondoor',door,Object.freeze({module,rva:0x79b0}));
 const f=fixture(),api=createNativePetEventDispatch(f.world);
 for(const table of[door,NATIVE_KITCHEN_CABINET_TABLES.root,{address:0x5b88c0}])assert.equal(api.child(f.actor,table,0x268),0);
 assert.throws(()=>api.child(f.actor,{module,rva:0x79e4},0x268),/invokeUnknownNativePetEventDispatchVirtual/);
});
test('event 17 love query answers 4b2670 false for every AlpoSprite inventory table (the Family Room window opened beside a pet)',()=>{
 // Reproduces a game stop: opening the Family Room window (Sprite_WinF, rva 6d80) pushed event 17 and
 // its +268 had no route. 611 of the 612 AlpoSprite classes keep 4b2670 (test_native_pet_event_get_love.py).
 const family={container:'Area/Family Room.env',sha256:'aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb'},f=fixture(),api=createNativePetEventDispatch(f.world);
 for(const rva of[0x6d80,0x6a14,0x66a0,0x70c4])assert.equal(api.child(f.actor,{module:family,rva},0x268),0);
 // Not in the inventory: a wrong module digest or a non-Alpo rva still stops at the boundary.
 assert.throws(()=>api.child(f.actor,{module:{...family,sha256:'0'.repeat(64)},rva:0x6d80},0x268),/invokeUnknownNativePetEventDispatchVirtual/);
 assert.throws(()=>api.child(f.actor,{module:family,rva:0x6d4c},0x268),/invokeUnknownNativePetEventDispatchVirtual/);
});
