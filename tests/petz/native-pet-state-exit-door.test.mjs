import test from 'node:test';
import {createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeAdoptionDoor} from '../../web/petz/native-adoption-door.js';
import {createNativePetStateExitDoor} from '../../web/petz/native-pet-state-exit-door.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2c:0,flag2d:1,field2c8:null,field30:1,field274:0,field368:1},events=[],options={field24:null};
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,global66a860:0,global66a85c:[],global66aacc:null,global66ab54:null,global66a820:null,global66a810:{},global66acf8:null,resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],getNativeExitDoorStateStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 const alloc=n=>world.allocateNativePetConstruction(n),makePet=()=>{const p=createNativeActorStorage(heap,alloc(0x4be4),'pet');createNativePetConstruction(p,world).construct(1);return p;},actor=makePet(),s=actor.execution;
 const caseActor=createNativeCaseConstruction(world).construct(alloc(0x43bc)),door=createNativeAdoptionDoor(world).construct(alloc(0x3ca4));world.global66ab54=caseActor;
 Object.assign(door.execution,{field3ac4:2,field3c68:10,field3c6c:20,field3c70:110,field3c74:120});
 world.global66a820={field32a:'Family Room',field110:[door,actor],field114:2};world.global66a85c=alloc(4);heap.writePointer(world.global66a85c,0,actor);world.global66a860=1;
 s.field4900=-1;s.field3694=3000;s.field4b64={field5bbb4:{flag30:1},field1c:30};
 world.global66a240=actor;s.field3650=alloc(18*576);heap.bytes(s.field3650).fill(0x31,0,576);heap.bytes(s.field3650).fill(0x42,576);s.field3654=2;world.global647d28=alloc(576);
 world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>{events.push([slot,...args]);if(slot===0x4a0){args[0].field0=0;return 1;}if(slot===0x28)return{field0:0,field4:10,field8:100,fieldc:100};if(slot===0x72c)return 10;if(slot===0x18c)return 0;};
 const api=createNativePetStateExitDoor(world),run=(enter=1,exit=0)=>api.execute(actor,enter,exit),baseline=heap.diagnostics().heapAllocations;
 return{heap,world,shell,options,events,alloc,makePet,actor,s,caseActor,door,api,run,baseline,apiLinks:createNativeReferenceLink(world)};
}
const balanced=f=>{assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,f.baseline);const head=f.caseActor.execution.field43b0;assert.equal(head.field4,head);assert.equal(head.field8,head);};
test('entry captures Door center, mode flags and strict age trait action before script playback',()=>{
 const f=fixture();f.shell.field2c8=f.actor;f.s.flag490e=1;f.s.flag4b8a=1;f.run();assert.deepEqual([f.s.field4b70,f.s.field4b74,f.s.flag4b89,f.s.flag4b8a,f.s.field8],[60,70,0,0,86]);assert.equal(f.shell.field2c8,null);assert.deepEqual(f.events.map(e=>e[0]),[0x72c,0x8b8,0x424,0x4a0]);assert.deepEqual(f.events[1],[0x8b8,136]);balanced(f);
});
test('actual Case and Door exclusions do not consume random or mutate entry fields',()=>{
 for(const kind of['closed','absent','empty']){const f=fixture();if(kind==='closed')f.caseActor.execution.field3c60=2;if(kind==='absent')f.world.global66ab54=null;if(kind==='empty')f.door.execution.field3ac4=1;f.world.nextRandom=()=>{throw Error('random');};f.s.field8=17;f.run();assert.equal(f.s.field8,17);assert.deepEqual(f.events,[]);balanced(f);}
});
test('exit selects actual Door and changes priority without playback',()=>{const f=fixture();f.run(0,1);assert.equal(f.s.field8,100);assert.deepEqual(f.events,[]);balanced(f);});
test('entry boundary trait equality copies original banner16 or17 with shared CRT draw',()=>{
 for(const draw of[0,4]){const f=fixture(),original=f.world.invokeNativeExitDoorStateVirtual;let calls=0;f.world.nextRandom=()=>++calls===1?0:draw;f.heap.bytes(f.s.field3650,16*576,576).fill(16);f.heap.bytes(f.s.field3650,17*576,576).fill(17);f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>slot===0x72c?30:original(a,t,slot,...args);f.run();assert.equal(f.events.find(e=>e[0]===0x8b8)[1],135);assert.equal(f.world.global647d28[0],draw?17:16);assert.equal(calls,2);balanced(f);}
});
test('mode zero retains actual selected peer and notifies it through the global Empty',()=>{
 const f=fixture(),peer=f.makePet();f.baseline=f.heap.diagnostics().heapAllocations;f.shell.field30=0;const original=f.world.invokeNativeExitDoorStateVirtual;
 f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>{if(slot===0x424){f.apiLinks.assign(args[0],peer);return 1;}return original(a,t,slot,...args);};
 f.run();assert.equal(f.s.field4b20.fieldc,peer);assert.deepEqual(f.events.find(e=>e[0]===0x790),[0x790,46,null,f.actor]);assert.equal(f.events.find(e=>e[0]===0x8b8)[1],609);f.apiLinks.assign(f.s.field4b20,null);balanced(f);
});
test('closed Door transitions through real state machine boundary and preserves cleanup order',()=>{
 const f=fixture(),original=f.world.invokeNativeExitDoorStateVirtual;f.s.flag4b89=0;f.door.execution.field3c60=0;f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>slot===0x4a0?(args[0].field0=0,0):original(a,t,slot,...args);Object.assign(f.actor,{kind:'pet',id:3000,guidHex:'1'.repeat(32)});f.world.petStateMachineNewState=(a,id)=>f.events.push(['state',id]);f.world.openNativeDoor4e7ce0=(...a)=>f.events.push(['open',...a]);f.run(0);assert.deepEqual(f.events.slice(-3),[['open',f.door,1,1],[0x84,1,5],['state',16]]);balanced(f);
});
test('completed exit action queues original words and replays after setting exit flag',()=>{
 const f=fixture(),original=f.world.invokeNativeExitDoorStateVirtual;f.s.flag4b6c=0;f.s.flag4b89=0;f.door.execution.field3c60=0;f.door.execution.flag3c66=1;let playback=0;f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>slot===0x4a0?(args[0].field0=++playback===1?1:0,0):original(a,t,slot,...args);f.run(0);assert.equal(f.s.flag4b6c,1);assert.deepEqual(f.events.filter(e=>e[0]===0x8b8).map(e=>e[1]),[139,140]);assert.deepEqual(f.events.find(e=>e[0]===0x90).slice(1),[0x40000039,0,2000,0x4000003a,0,32,0x40000063]);assert.equal(playback,2);balanced(f);
});
test('strict Door overlap clears actual attachment before native screensaver removal',()=>{
 const f=fixture(),original=f.world.invokeNativeExitDoorStateVirtual;f.s.flag4b6c=1;f.s.field3b8c=10;f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>slot===0x4a0?(args[0].field0=0,0):slot===0x328?{field0:110,field4:20,field8:150,fieldc:80}:original(a,t,slot,...args);f.run(0);assert.equal(f.s.field3b8c,-1);assert.ok(f.events.some(e=>e[0]===0x3a4));balanced(f);
});
test('native exception destroys temporary selected peer while host fault preserves reached owners',()=>{
 for(const native of[true,false]){const f=fixture(),peer=f.makePet();f.baseline=f.heap.diagnostics().heapAllocations;f.shell.field30=0;const error=Object.assign(Error('notify'),native?{nativeCode:3}:{});f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>{if(slot===0x424){f.apiLinks.assign(args[0],peer);return 1;}if(slot===0x790)throw error;};assert.throws(()=>f.run(),e=>e===error);assert.equal(f.s.field4b20.fieldc,peer);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);if(native){f.apiLinks.assign(f.s.field4b20,null);balanced(f);}}
});
test('waiting probability retains no vector allocation and preserves the strict threshold',()=>{
 for(const chance of[0,1]){const f=fixture(),original=f.world.invokeNativeExitDoorStateVirtual;Object.assign(f.actor,{kind:'pet',id:3000,guidHex:'1'.repeat(32)});f.s.flag4b89=1;f.door.execution.field3c60=1;f.world.petStateMachineNewState=(_a,id)=>f.events.push(['state',id]);f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>slot===0x4a0?(args[0].field0=0,0):slot===0x410?chance:original(a,t,slot,...args);f.run(0);assert.equal(f.s.flag4b8a,chance?1:0);assert.equal(f.events.some(e=>e[0]==='state'),chance===0);balanced(f);}
});
test('completion strict60 and25 cutoffs consume shared draws in native order',()=>{
 for(const [draws,actions,exiting]of[[[0,59,24],[139,140],1],[[0,59,25],[138],1],[[0,60],[136],0]]){const f=fixture(),original=f.world.invokeNativeExitDoorStateVirtual,values=draws.map(x=>x*4);f.door.execution.field3c60=0;f.door.execution.flag3c66=1;f.s.flag4b89=0;f.world.nextRandom=()=>{assert.ok(values.length);return values.shift();};let calls=0;f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>slot===0x4a0?(args[0].field0=++calls===1?1:0,0):original(a,t,slot,...args);f.run(0);assert.deepEqual(f.events.filter(e=>e[0]===0x8b8).map(e=>e[1]),actions);assert.equal(f.s.flag4b6c,exiting);assert.deepEqual(values,[]);balanced(f);}
});
test('all Door wish/open/closed/peer combinations preserve the original branch truth table',()=>{
 for(const wish of[0,1])for(const open of[0,1])for(const closed of[false,true])for(const other of[false,true]){const f=fixture(),peer=f.makePet(),original=f.world.invokeNativeExitDoorStateVirtual;f.baseline=f.heap.diagnostics().heapAllocations;Object.assign(f.actor,{kind:'pet',id:3000,guidHex:'1'.repeat(32)});f.s.flag4b89=wish;f.door.execution.field3c60=closed?0:1;f.door.execution.flag3c66=open;peer.execution.flag3e0c=1;let transition=false;f.world.petStateMachineNewState=(_a,id)=>{assert.equal(id,16);transition=true;};f.world.openNativeDoor4e7ce0=()=>{};
  f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=0;return 0;}if(slot===0x410)return 100;if(slot===0x424){if(other)f.apiLinks.assign(args[0],peer);return Number(other);}return original(a,t,slot,...args);};f.run(0);assert.equal(transition,Boolean((!wish&&(!open||!closed))||other),JSON.stringify({wish,open,closed,other}));balanced(f);
 }
});
test('entry mode switch computes Door wish only for nonzero shell274',()=>{
 for(const mode of[0,1])for(const flagged of[0,1])for(const open of[0,1]){const f=fixture();f.shell.field274=mode;f.s.flag490e=flagged;f.door.execution.flag3c66=open;f.run(1,1);assert.equal(f.s.flag4b89,mode?Number(flagged&&!open):0);balanced(f);}
});
test('populated peer vector destroys the canonical live row through its captured virtual table',()=>{
 const f=fixture(),peer=f.makePet(),original=f.world.invokeNativeExitDoorStateVirtual;f.baseline=f.heap.diagnostics().heapAllocations;f.shell.field30=0;f.s.flag4b89=1;f.door.execution.field3c60=1;const custom={address:0x12345678};let row,destroyed=false;
 f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=0;return 0;}if(slot===0x410)return 0;if(slot===0x420){const vector=args[0];f.world.freeNativePetConstruction(vector.field0);row=f.alloc(16);const views=createNativeHeapRecordViews(f.heap,row);for(const o of[0,4,8,12]){views.pointers.add(o);Object.defineProperty(row,'field'+o.toString(16),{configurable:true,get:()=>f.heap.readPointer(row,o),set:v=>f.heap.writePointer(row,o,v)});}row.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;row.field4=row;row.field8=row;row.fieldc=null;f.apiLinks.assign(row,peer);row.field0=custom;vector.field0=row;vector.field4=1;vector.field8=1;return 1;}return original(a,t,slot,...args);};
 f.world.destroyRetainedReference=(record,flags)=>{assert.equal(record,row);assert.equal(record.field0,custom);assert.equal(record.fieldc,peer);assert.equal(flags,0);destroyed=true;f.apiLinks.destroy(record,flags);};f.run(0);assert.equal(destroyed,true);assert.equal(f.s.flag4b8a,1);balanced(f);
});
test('ordinary peer cleanup splices neighbours without rewriting retired stack table or self links',()=>{
 const f=fixture(),peer=f.makePet(),original=f.world.invokeNativeExitDoorStateVirtual;f.baseline=f.heap.diagnostics().heapAllocations;let scratch;f.world.getNativeExitDoorStateStackBytes=(_a,n)=>(scratch=new Uint8Array(n));f.s.flag4b6c=1;peer.execution.flag3e0c=0;
 f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=0;return 0;}if(slot===0x424){f.apiLinks.assign(args[0],peer);return 1;}if(slot===0x328)return{field0:10,field4:20,field8:100,fieldc:110};return original(a,t,slot,...args);};f.run(0);const bytes=new DataView(scratch.buffer),head=peer.execution.field4bd8;assert.equal(bytes.getUint32(36,true),NATIVE_CHARACTER_REFERENCE_LINK_VTABLE.address);assert.equal(bytes.getUint32(40,true),f.heap.token(head));assert.equal(bytes.getUint32(44,true),f.heap.token(head));assert.equal(head.field4,head);balanced(f);
});
test('event sound and completion retain the captured CRT import across both random calls',()=>{
 for(const sound of[true,false]){const f=fixture(),original=f.world.invokeNativeExitDoorStateVirtual;f.shell.field274=1;f.s.flag4b6c=Number(sound);f.s.field3068=sound?1<<7:0;f.door.execution.field3c60=0;f.door.execution.flag3c66=1;let draws=0,playback=0;f.world.nextRandom=()=>{draws++;if(draws===2)f.world.nextRandom=()=>{throw Error('replacement import must not run');};return 0;};f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>slot===0x4a0?(args[0].field0=!sound&&++playback===1?1:0,0):slot===0x328?{field0:10,field4:20,field8:100,fieldc:110}:original(a,t,slot,...args);f.run(0);assert.equal(draws,3);if(sound)assert.equal(f.events.find(e=>e[0]===0x2a4)[2],16);else assert.deepEqual(f.events.filter(e=>e[0]===0x8b8).map(e=>e[1]),[139,140]);balanced(f);}
});
test('the event-7 Door sound gets the whole 20-byte handle at frame +34 after the 16-byte Case reference there (5067a2)',()=>{
 const f=fixture(),original=f.world.invokeNativeExitDoorStateVirtual;f.shell.field274=1;f.s.flag4b6c=1;f.s.field3068=1<<7;f.door.execution.field3c60=0;f.door.execution.flag3c66=1;let out=null;
 f.world.invokeNativeExitDoorStateVirtual=(a,t,slot,...args)=>{if(slot===0x2a4){out=f.heap.bytes(args[0],0,20);out.fill(0x5a);}return slot===0x4a0?(args[0].field0=0,0):slot===0x328?{field0:10,field4:20,field8:100,fieldc:110}:original(a,t,slot,...args);};
 f.run(0);assert.equal(out.length,20);balanced(f);
});
