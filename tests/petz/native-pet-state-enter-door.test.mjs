import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeAdoptionDoor} from '../../web/petz/native-adoption-door.js';
import {createNativePetStateEnterDoor} from '../../web/petz/native-pet-state-enter-door.js';
import {createNativeApplicationConstruction,createNativeApplicationNoticeStorage} from '../../web/petz/native-application-construction.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2c:0,flag2d:1,field2c8:null,field30:1,field274:0,field368:1},events=[],options={field24:null};
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,global66a860:0,global66a85c:[],global66aacc:null,global66ab54:null,global66a820:null,global66a810:{},global66acf8:null,resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],getNativeEnterDoorStateStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 const alloc=n=>world.allocateNativePetConstruction(n),makePet=()=>{const p=createNativeActorStorage(heap,alloc(0x4be4),'pet');createNativePetConstruction(p,world).construct(1);return p;},actor=makePet(),s=actor.execution;
 const caseActor=createNativeCaseConstruction(world).construct(alloc(0x43bc)),door=createNativeAdoptionDoor(world).construct(alloc(0x3ca4));world.global66ab54=caseActor;
 Object.assign(door.execution,{field3ac4:2,field3c68:10,field3c6c:20,field3c70:110,field3c74:120});
 world.global66a820={field32a:'Family Room',field110:[door,actor],field114:2};world.global66a85c=alloc(4);heap.writePointer(world.global66a85c,0,actor);world.global66a860=1;
 s.field4900=-1;s.field3694=3000;s.field4b64={field5bbb4:{flag30:1},field1c:30};
 s.field3650=alloc(1152);heap.bytes(s.field3650).fill(0x31,0,576);heap.bytes(s.field3650).fill(0x42,576);s.field3654=2;world.global647d28=alloc(576);
 world.invokeNativeEnterDoorStateVirtual=(a,t,slot,...args)=>{events.push([slot,...args]);if(slot===0x4a0)return 1;if(slot===0x28)return{field0:0,field4:10,field8:100,fieldc:100};if(slot===0x72c)return 10;if(slot===0x18c)return 0;};
 const api=createNativePetStateEnterDoor(world),run=(enter=1,exit=0)=>api.execute(actor,enter,exit),baseline=heap.diagnostics().heapAllocations;
 return{heap,world,shell,options,events,alloc,makePet,actor,s,caseActor,door,api,run,baseline};
}
const balanced=f=>{assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,f.baseline);const head=f.caseActor.execution.field43b0;assert.equal(head.field4,head);assert.equal(head.field8,head);};
test('entry copies actual 144-DWORD banner and requests original mode-zero action',()=>{
 const f=fixture();f.s.field4b68=99;f.s.flag4b6c=1;f.run();assert.equal(f.shell.field2c8,f.actor);assert.equal(f.s.flag490f,1);assert.equal(f.s.flag4b6c,0);assert.equal(f.s.field4b68,1);assert.deepEqual([...f.world.global647d28],new Array(576).fill(0x31));assert.deepEqual(f.events.map(x=>x[0]),[0x8b8,0x4a0]);assert.equal(f.events[0][1],395);balanced(f);
});
test('closed or absent Case and empty Door candidates do not consume random or enter state',()=>{
 for(const kind of['closed','absent','empty']){const f=fixture();if(kind==='closed')f.caseActor.execution.field3c60=2;if(kind==='absent')f.world.global66ab54=null;if(kind==='empty')f.door.execution.field3ac4=1;f.world.nextRandom=()=>{throw Error('unexpected random');};f.s.field4b68=99;f.run();assert.equal(f.s.field4b68,99);assert.deepEqual(f.events,[]);balanced(f);}
});
test('random banner and action selection share ordered draws and strict personality thresholds',()=>{
 const f=fixture();f.shell.field274=2;f.s.field4b64.field5bbb4.flag30=0;const random=[0,4,49*4];f.world.nextRandom=()=>{assert.ok(random.length);return random.shift();};const original=f.world.invokeNativeEnterDoorStateVirtual;
 f.world.invokeNativeEnterDoorStateVirtual=(a,t,slot,...args)=>slot===0x72c?60:original(a,t,slot,...args);f.run();assert.deepEqual(random,[]);assert.equal(f.events.find(x=>x[0]===0x8b8)[1],394);assert.equal(f.world.global647d28[0],0x42);balanced(f);
});
test('tall pet branch uses adjective and tall entrance action without low-trait fallback draws',()=>{
 const f=fixture();f.shell.field274=2;const original=f.world.invokeNativeEnterDoorStateVirtual;let draws=0;f.world.nextRandom=()=>{draws++;return 0;};
 f.world.invokeNativeEnterDoorStateVirtual=(a,t,slot,...args)=>slot===0x28?{field0:0,field4:0,field8:100,fieldc:131}:slot===0x18c?1:original(a,t,slot,...args);f.run();assert.equal(f.events.find(x=>x[0]===0x8b8)[1],397);assert.equal(draws,1);balanced(f);
});
test('exit closes actual Door hold, clears actor clipping and reference without advancing counter',()=>{
 const f=fixture();f.s.flag32a0=1;f.s.field4b68=12;f.door.execution.flag3c67=1;f.run(0,1);assert.equal(f.s.flag32a0,0);assert.equal(f.s.field3b8c,-1);assert.equal(f.s.field3b7c.fieldc,null);assert.equal(f.s.field4b68,12);assert.deepEqual(f.events,[]);balanced(f);
});
test('entrance script event transfers pet to current Area and publishes live peer events and notification',()=>{
 const f=fixture(),other=f.makePet();other.execution.field4900=-1;other.execution.field3694=3001;f.world.global66a820.field110.push(other);f.world.global66a820.field114++;f.baseline=f.heap.diagnostics().heapAllocations;
 f.s.field3068=1;f.s.flag3e0c=1;f.options.field24={};const original=f.world.invokeNativeEnterDoorStateVirtual;
 f.world.invokeNativeEnterDoorStateVirtual=(a,t,slot,...args)=>slot===0x4a0?0:original(a,t,slot,...args);f.world.addNativeEnterDoorPetToCurrent=(...args)=>f.events.push(['move',...args]);f.world.postMessageA=(...args)=>f.events.push(['post',...args]);
 f.run(0);assert.equal(f.s.flag3e0c,0);assert.deepEqual([f.s.flag32a0,f.s.field32a4,f.s.field32b8,f.s.field4b70,f.s.field4b74],[1,-20,0,60,70]);assert.deepEqual(f.events.find(x=>x[0]==='move'),['move',f.actor,-1]);assert.deepEqual(f.events.find(x=>x[0]==='post'),['post',f.options.field24,0x85d,0x84a50000,0]);assert.deepEqual(f.events.filter(x=>x[0]===0x790),[[0x790,0,null,f.actor],[0x790,0,null,other]]);balanced(f);
});
test('moving Door shifts already-entered pet and refreshes clip coordinates',()=>{
 const f=fixture();f.s.flag4b6c=1;f.s.field4b70=50;f.s.field4b74=60;const original=f.world.invokeNativeEnterDoorStateVirtual;
 f.world.invokeNativeEnterDoorStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0)return 0;if(slot===0x318){args[0].field0=100;args[0].field4=200;return;}return original(a,t,slot,...args);};f.run(0);assert.deepEqual(f.events.find(x=>x[0]===0x38).slice(2),[110,210]);assert.deepEqual([f.s.field32a8,f.s.field32ac,f.s.field32b0,f.s.field32b4],[10,20,110,120]);balanced(f);
});
test('completion enables native manager; repeated enabled flag has no further effects',()=>{
 const f=fixture(),manager={field0:{address:0x5bf1ec},flag20:0,field14:[{flag138:0,field4:-1}],field10:f.actor};f.s.field3d50=manager;
 f.world.invokeNativeEnterDoorStateVirtual=(a,t,slot,...args)=>{assert.equal(slot,0x4a0);args[0].field0=1;return 0;};f.run(0);assert.equal(manager.flag20,1);f.api.managerVirtual(manager,0x2c,1);balanced(f);
});
test('native failure frees automatic state while host diagnostics retain reached frame',()=>{
 for(const native of[true,false]){const f=fixture(),error=Object.assign(Error('action'),native?{nativeCode:7}:{});f.world.invokeNativeEnterDoorStateVirtual=()=>{throw error;};assert.throws(()=>f.run(),e=>e===error);assert.equal(f.s.flag490f,1);assert.equal(f.world.global647d28[0],0x31);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);assert.equal(f.heap.diagnostics().heapAllocations,f.baseline);}
});
test('dependent entrance uses asymmetric clipping and attaches peer with original bone/action arguments',()=>{
 for(const species of[0,1]){const f=fixture(),p=f.makePet();p.execution.field3694=3001;f.s.field4900=3001;f.s.field3068=1;
  f.world.global66a85c=f.alloc(8);f.heap.writePointer(f.world.global66a85c,0,f.actor);f.heap.writePointer(f.world.global66a85c,4,p);f.world.global66a860=2;f.baseline=f.heap.diagnostics().heapAllocations;
  const original=f.world.invokeNativeEnterDoorStateVirtual;f.world.invokeNativeEnterDoorStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0)return 0;if(slot===0xe8)return 103;if(slot===0x18c)return species;return original(a,t,slot,...args);};
  f.world.addNativeEnterDoorPetToCurrent=()=>{};f.world.moveNativeEnterDoorDependent=(...a)=>f.events.push(['peer',...a]);f.run(0);
  assert.deepEqual([p.execution.flag32a0,p.execution.field32a4,p.execution.field32b8,p.execution.flag3e0c],[1,0,-20,0]);assert.deepEqual(f.events.find(e=>e[0]===0xfc),[0xfc,p,0,0,103,species===0?36:54]);assert.deepEqual(f.events.find(e=>e[0]==='peer'),['peer',p,f.s.field3430,0]);balanced(f);
 }
});
test('post-six-tick vocalization tests the old counter and strict ten-percent threshold',()=>{
 for(const [old,draw,expected]of[[5,0,false],[6,9,true],[6,10,false]]){const f=fixture();f.s.field4b68=old;let calls=0;f.world.nextRandom=()=>++calls===1?0:draw*4;f.run(0);assert.equal(f.s.field4b68,old+1);assert.equal(f.events.some(e=>e[0]===0x81c),expected);assert.equal(calls,old>5?2:1);balanced(f);}
});
// 506bd0 (506d9f..506e37): a mother (+4900 names her newborn) who comes out while another pet with a dependant is in
// the room gets WarningMessageWithShutoff 401b40 (0x3a, 0x15a7, 0x15a8, Get_DlgGlobals +171): "Playing with two Mothers
// with dependent children at the same time may cause poor performance...". Inside DoWM_TIMER it queues shell request 7.
// The world here has no service named nativeApplicationMessage401b40, as the game's has none: the port's own WarnErr runs.
function secondMother(shutoff,otherDependant=3003){
 const f=fixture(),other=f.makePet();other.execution.field3694=3002;other.execution.field4900=otherDependant;f.s.field4900=3001;f.world.global66a820.field110.push(other);f.world.global66a820.field114++;
 const dlg=f.alloc(0x200);f.heap.bytes(dlg,0x171,1)[0]=shutoff;Object.assign(f.shell,{flag2b:0,field518:{module:true}});
 Object.assign(f.world,{getNativeRuntimeMemory:()=>f.heap,getNativeApplicationGlobals:()=>dlg,getNativeShellGlobalStorage:()=>({global668a84:null}),global6587d0:1,loadStringA:(_m,id,out,n)=>{const t=`#${id}`.slice(0,n-1);for(let i=0;i<t.length;i++)out[i]=t.charCodeAt(i);out[t.length]=0;return t.length;}});
 initializeNativeErrorMessageGlobals(f.world,f.heap);const app=createNativeApplicationConstruction(f.world).construct(f.heap.registerStaticStorage(new Uint8Array(0x48)));f.world.global6587e0=createNativeApplicationNoticeStorage(app);
 assert.equal(f.world.nativeApplicationMessage401b40,undefined);f.run();return{f,app,dlg};
}
test('a second mother coming out queues the two-Mothers warning (request 7) through the ported WarnErr 401b40',()=>{
 const {f,app,dlg}=secondMother(1),bytes=f.heap.bytes(app.field20),q=new DataView(bytes.buffer,bytes.byteOffset);
 assert.equal(app.field24,1);assert.equal(q.getInt32(0,true),7);assert.equal(f.world.global6696c0,0x3a);assert.equal(f.world.global658688,0x3a);assert.equal(f.world.global658648.byteOffset,f.heap.bytes(dlg,0x171,1).byteOffset);
 const text=b=>String.fromCharCode(...f.heap.bytes(b).subarray(0,f.heap.bytes(b).indexOf(0)));assert.equal(text(f.world.global6448a8),'#5543');assert.equal(text(f.world.global6444a8),'#5544#5657');
 assert.equal(f.s.flag490f,1);assert.equal(f.events[0][0],0x8b8);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('the two-Mothers warning shut off, or no other mother in the room, queues nothing and the entrance goes on',()=>{
 for(const [shutoff,dependant]of[[0,3003],[1,-1]]){const {f,app}=secondMother(shutoff,dependant);assert.equal(app.field24,0);assert.equal(f.world.global6696c0,0);assert.equal(f.world.global6696c4,dependant===-1?0:0x3a);assert.equal(f.events[0][0],0x8b8);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
