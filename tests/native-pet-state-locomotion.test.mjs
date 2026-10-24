import {nativePictureFrameTables} from '../web/native-family-room-picture-frame.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../web/native-reference-link.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage} from '../web/native-actor-storage.js';
import {createNativePetStateLocomotion} from '../web/native-pet-state-locomotion.js';
import {nativeFamilyRoomToyTables} from '../web/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../web/native-family-room-toy-resource-inventory.js';

test('canonical Family toys expose their stored binary64 speed to locomotion',()=>{
 const f=fixture(),bytes=f.heap.bytes(f.actor,0x3bd0,8),data=new DataView(bytes.buffer,bytes.byteOffset,8);
 for(const row of NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.filter(x=>!x.container.includes('Picture Frame'))){const table=nativeFamilyRoomToyTables({container:row.container,sha256:row.sha256}).root;for(const speed of [-25.5,0,50,Infinity,NaN]){data.setFloat64(0,speed,true);assert.equal(f.api.invoke(f.actor,table,0x27c),speed);}assert.throws(()=>f.api.invoke(f.actor,{...table},0x27c),/invokeUnknownNativePetLocomotionVirtual/);}
});

test('completed follow-up choice preserves the table captured before the breed getter',()=>{
 for(const[requested,enabled,area]of[[109,1,{}],[0,1,{}],[109,0,{}],[109,1,null]]){
  const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,initial=f.s.field0,next={address:0x5b7e28},calls=[];
  f.s.field3dd4=f.actor;f.s.field3d84=5;f.s.flag3db4=enabled;f.s.field3db8=requested;
  f.s.field4b64={field9b0:{field0:Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:0}))},field5bb90:null};
  f.world.getShell=()=>({flag2b:1,field30:area,field2ac:{left:0,top:0,right:20,bottom:20}});f.world.nextRandom=()=>396;
  f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{
   if(slot===0x4a0){args[0].field0=1;return 0;}
   if(slot===0x328){Object.assign(args[0],{field0:30,field4:40,field8:50,fieldc:60});return args[0];}
   if(slot===0x8b4)return 99;
   if([0x564,0x568,0x570].includes(slot)){calls.push([t,slot,...args]);if(slot===0x570){f.s.field0=next;f.world.nextRandom=()=>{throw Error('reloaded captured selection RNG');};return 106;}return;}
   return base(a,t,slot,...args);
  };
  f.api.execute(f.actor,1,0);
  assert.deepEqual(calls,!enabled||area===null?[[initial,0x568]]:requested?[[initial,0x564,109]]:[[initial,0x570],[initial,0x564,106]]);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,events=[];
 s.field0={address:0x5b88c0};s.field3d50={field0:{address:0x5bf1ec},field14:[{field44:91,field78:1}]};s.field3d90=10;s.field3d94=20;s.flag3d71=1;s.field3db0=-1;
 const world={getShell:()=>({flag2b:1}),getNativePetLocomotionStackBytes:n=>new Uint8Array(n).fill(165),invokeNativePetLocomotionStateVirtual:(owner,table,slot,...args)=>{events.push(slot);if(slot===0x318){args[0].field0=args[1]===actor?30:50;args[0].field4=args[1]===actor?40:60;}if(slot===0x4a0)return 1;return 0;}};
 return {heap,actor,s,world,events,api:createNativePetStateLocomotion(world)};
}
test('state4 entry preserves original byte/DWORD stores and live point publication before early script return',()=>{const f=fixture();f.api.execute(f.actor,1,0);assert.deepEqual(f.events,[0x53c,0x310,0x56c,0x318,0x318,0xe8,0x26c,0x348,0x4a0]);assert.equal(f.s.field3c64,10000);assert.equal(f.s.field3c68,10000);assert.equal(f.s.flag3ea0,1);assert.deepEqual([f.s.field3d98,f.s.field3d9c,f.s.field3d90,f.s.field3d94],[10,20,30,40]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('ordinary script continuation increments age',()=>{const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual;f.world.invokeNativePetLocomotionStateVirtual=(a,t,s,...args)=>{if(s===0x4a0){args[0].field0=0;return 0;}return base(a,t,s,...args);};f.world.nextRandom=()=>396;f.api.execute(f.actor,1,0);assert.equal(f.s.field3e20,1);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('relative turn enters state6 only beyond twenty units and strictly within twice live width',()=>{
 for(const [rotation,width,turn]of[[20,11,false],[21,11,true],[-235,11,true],[21,10,false]]){
  const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,target={execution:{field0:f.s.field0}},states=[];
  Object.assign(f.actor,{kind:'pet',id:1,guidHex:'0'.repeat(32)});
  Object.assign(f.s,{field3dd4:target,field3d84:1,flag3da0:1,flag4b88:1,field302c:101,field3e04:width,field3e20:3});
  f.s.field4b64={field9b0:{field0:Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:0}))},field5bb90:null};
  f.world.nextRandom=()=>396;f.world.getShell=()=>({flag2b:1,field30:{},field2ac:{left:0,top:0,right:640,bottom:480}});
  f.world.petStateMachineNewState=(actor,id)=>{assert.equal(actor,f.actor);assert.deepEqual([f.s.field4b90,f.s.field4b94],[0,21]);states.push(id);};
  f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{
   if(slot===0x53c)return 3;
   if(slot===0x318){args[0].field0=args[1]===target?20:0;args[0].field4=0;return args[0];}
   if(slot===0xe8)return -1;
   if(slot===0x4a0){args[0].field0=1;return 0;}
   if(slot===0x328){Object.assign(args[0],{field0:10,field4:10,field8:20,fieldc:20});return args[0];}
   if(slot===0x8b4)return args[0]+100;
   if(slot===0x31c){assert.deepEqual(args,[target,f.actor]);return 0;}
   if(slot===0x374)return rotation;
   return base(a,t,slot,...args);
  };
  f.api.execute(f.actor,0,0);assert.deepEqual(states,turn?[6]:[]);assert.equal(f.s.field3e20,turn?3:4);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('current-goal vocalization uses the strict3-percent shared-random boundary',()=>{
 for(const sample of[8,12]){
  const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,goal=f.s.field3d50.field14[0],target={};goal.field4=95;goal.field24=target;let draws=0;const heard=[];
  f.world.nextRandom=()=>{draws++;return sample;};
  f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=0;return 0;}if(slot===0x81c){heard.push(args);return;}return base(a,t,slot,...args);};
  f.api.execute(f.actor,1,0);assert.equal(draws,1);assert.deepEqual(heard,sample===8?[[target]]:[]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('goal102 vocalization requires adjective11>=75 and adjective12>0',()=>{
 for(const[first,second,expected]of[[74,10,0x81c],[75,0,0x81c],[75,1,0x8c8]]){
  const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,goal=f.s.field3d50.field14[0],target={execution:{field0:{address:9}}},fallback={},heard=[],queries=[];
  Object.assign(goal,{field4:102,field14:target,field24:fallback});f.world.nextRandom=()=>0;
  f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=0;return 0;}if(slot===0x18c){assert.equal(a,target);queries.push(args[0]);return args[0]===11?first:second;}if(slot===0x81c||slot===0x8c8){heard.push([slot,...args]);return;}return base(a,t,slot,...args);};
  f.api.execute(f.actor,1,0);assert.deepEqual(heard,expected===0x81c?[[expected,fallback]]:[[expected,523,1,0]]);assert.deepEqual(queries,first<75?[11]:[11,12]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('vocalization keeps the captured goal while reloading its targets and owner table after callbacks',()=>{
 const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,goal=f.s.field3d50.field14[0],first={execution:{field0:{address:11}}},second={execution:{field0:{address:12}}},fallback={},replacement={},heard=[],changed={address:0x5b7e28};
 Object.assign(goal,{field4:102,field14:first,field24:fallback});f.world.nextRandom=()=>0;
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{
  if(slot===0x4a0){args[0].field0=0;return 0;}
  if(slot===0x18c){if(args[0]===11){assert.equal(a,first);goal.field14=second;f.s.field3d50.field14[0]={field4:99,field24:{}};return 75;}assert.equal(a,second);goal.field24=replacement;f.s.field0=changed;return 0;}
  if(slot===0x81c){assert.equal(t,changed);heard.push(args[0]);return;}return base(a,t,slot,...args);
 };
 f.api.execute(f.actor,1,0);assert.deepEqual(heard,[replacement]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('model-ball callback mutates live comparison field before the source CMP reload',()=>{const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual;f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0xe8){f.s.field3db0=77;return 77;}if(slot===0x26c)throw Error('stale model comparison');return base(a,t,slot,...args);};f.api.execute(f.actor,1,0);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('completed action captures shell before rectangle callback and publishes direction before trait selection',()=>{const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,screen={flag2b:1,field30:0,field2ac:{left:0,top:0,right:20,bottom:20}};f.world.getShell=()=>screen;f.world.nextRandom=()=>396;f.s.field3dd4=f.actor;
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x27c)return 2;if(slot===0x328){Object.assign(args[0],{field0:30,field4:40,field8:50,fieldc:60});return args[0];}if(slot===0x37c)return 32767;if(slot===0x8b4)return 99;return base(a,t,slot,...args);};
 f.s.field4b64={field9b0:{field0:Array.from({length:6},()=>({field0:{address:0x5a95bc},field4:0}))},field5bb90:null};f.api.execute(f.actor,1,0);assert.equal(f.s.field31f8,0);assert.equal(f.s.field3dc0,12);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('arrival reloads captured shell rectangle after actor callback and stops on low-byte550',()=>{const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,screen={flag2b:1,field2ac:{left:0,top:0,right:20,bottom:20}};f.world.getShell=()=>screen;f.world.nextRandom=()=>396;f.s.field3dd4=f.actor;const seen=[];
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x27c)return NaN;if(slot===0x328){screen.field2ac.right=100;screen.field2ac.bottom=100;Object.assign(args[0],{field0:30,field4:40,field8:50,fieldc:60});return args[0];}if(slot===0x550){seen.push(slot);return 257;}if(slot===0x37c||slot===0x540)throw Error('arrival should already have returned');return base(a,t,slot,...args);};
 f.api.execute(f.actor,1,0);assert.deepEqual(seen,[0x550]);assert.equal(f.s.field3e20,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('908 uses current manager token and live registry bounds without manufacturing missing goals',()=>{const f=fixture(),token=f.s.field3d50.field14[0],entry={flag17:1};f.world.getNativeGoalRegistry=()=>({field0:[entry],field4:1});for(const id of [-2,-1,1]){token.field4=id;assert.equal(f.api.invoke(f.actor,f.s.field0,0x908),null);}token.field4=0;assert.equal(f.api.invoke(f.actor,f.s.field0,0x908),entry);});

test('completed admission action consumes trait roll before actual Fudger rate and action20 publication',()=>{const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,screen={flag2b:1,field30:0,field2ac:{left:0,top:0,right:20,bottom:20}},rolls=[];f.world.getShell=()=>screen;f.world.nextRandom=()=>{rolls.push('rand');return 396;};f.s.field3dd4=f.actor;f.s.flag3d72=1;f.s.field4b64={field9b0:{field0:[null,null,null,null,{field0:{address:0x5a95bc},field4:0}]}};
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x27c)return 0;if(slot===0x328){Object.assign(args[0],{field0:30,field4:40,field8:50,fieldc:60});return args[0];}if(slot===0x8b4)return 99;if(slot===0x72c){rolls.push('trait8');return 40;}return base(a,t,slot,...args);};f.api.execute(f.actor,1,0);assert.deepEqual(rolls,['rand','rand','trait8','trait8','rand']);assert.equal(f.s.field3dc0,20);assert.equal(f.s.flag4b88,1);
});

test('completed action keeps captured model table, rectangle scalars and event receiver while retiring only reference neighbors',()=>{
 const f=fixture(),table=f.s.field0,nextTable={address:0x5b7e28},peer={execution:{field0:{address:0x5b88c0}},field130:{field4:0}},head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;peer.head=head;
 const rect={field0:0,field4:0,field8:10,fieldc:10},events=[];let ref;
 f.s.field3dc0=19;f.s.field3dd4=f.actor;f.world.nextRandom=()=>396;f.world.resolveReferenceLinkHead=a=>a.head;f.world.global66acf8=f.actor;f.world.getShell=()=>({flag2b:1,field2ac:{left:0,top:0,right:100,bottom:100}});
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{
  if(slot===0x318){args[0].field0=1;args[0].field4=1;}
  if(slot===0x4a0){args[0].field0=1;return 0;}
  if(slot===0x424){ref=args[0];createNativeReferenceLink(f.world).assign(ref,peer);return 1;}
  if(slot===0xe8&&args[0]===15){assert.equal(t,table);f.s.field0=nextTable;return 15;}
  if(slot===0xf8){assert.equal(t,table);args[0].field0=5;args[0].field4=5;}
  if(slot===0x28)return rect;
  if(slot===0x924){assert.equal(t,nextTable);rect.field8=0;return 0;}
  if(slot===0x790)events.push([a,...args]);
  if(slot===0x328){Object.assign(args[0],{field0:0,field4:0,field8:10,fieldc:10});return args[0];}
  if(slot===0x550){assert.equal(head.field4,head);assert.equal(ref.fieldc,peer);assert.notEqual(ref.field4,ref);return 1;}
  return 0;
 };
 f.api.execute(f.actor,1,0);assert.deepEqual(events,[[peer,38,f.actor,f.actor]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('native peer-query exception destroys the active Character reference before releasing scratch',()=>{
 const f=fixture(),peer={field130:{field4:0}},head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;peer.head=head;
 f.s.field3dc0=20;f.world.nextRandom=()=>396;f.world.resolveReferenceLinkHead=a=>a.head;const base=f.world.invokeNativePetLocomotionStateVirtual,error=Object.assign(Error('native peer failure'),{nativeCode:9});
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x424){createNativeReferenceLink(f.world).assign(args[0],peer);throw error;}return base(a,t,slot,...args);};
 assert.throws(()=>f.api.execute(f.actor,1,0),e=>e===error);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('arrival manager phase store precedes live update dispatch and preserves a changed manager table',()=>{
 const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,manager=f.s.field3d50,token=manager.field14[0],events=[],foreign={address:123};f.s.field3dd4=f.actor;f.world.nextRandom=()=>396;f.world.getShell=()=>({flag2b:1,field2ac:{left:0,top:0,right:100,bottom:100}});
 Object.defineProperty(token,'field74',{set:v=>{events.push(['phase',v]);manager.field0=foreign;f.world.callNativePetManagerVirtual=(m,slot)=>{assert.equal(m,manager);assert.equal(m.field0,foreign);events.push(['dispatch',slot]);};}});
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x328){Object.assign(args[0],{field0:0,field4:0,field8:10,fieldc:10});return args[0];}if(slot===0x540)return 1;return base(a,t,slot,...args);};
 f.api.execute(f.actor,1,0);assert.deepEqual(events,[['phase',3],['dispatch',0x14]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('state4 exit preserves callback order then restores actual first Fudger captured parameters',()=>{const f=fixture(),g=f.actor.fudgers['0x1e0'];Object.assign(g,{field50:1,field54:2,field40:3,field44:4,field60:5,field64:6,field30:0x7fffffff,field8:9});f.api.execute(f.actor,0,1);assert.deepEqual(f.events,[0x53c,0x600,0x568,0xd8]);assert.deepEqual([g.field48,g.field4c,g.field38,g.field3c,g.field58,g.field5c,g.field8],[1,2,3,4,5,6,0]);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('reached Yellow Picture Frame exposes only its verified inherited speed query',()=>{const f=fixture(),source=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Yellow Picture Frame.toy'),table=nativePictureFrameTables({container:source.container,sha256:source.sha256}).root,bytes=f.heap.bytes(f.actor,0x3bd0,8),data=new DataView(bytes.buffer,bytes.byteOffset,8);for(const speed of[-25.5,-0,0,50,Infinity,NaN]){data.setFloat64(0,speed,true);assert.ok(Object.is(f.api.invoke(f.actor,table,0x27c),speed));}assert.throws(()=>f.api.invoke(f.actor,{...table},0x27c),/invokeUnknownNativePetLocomotionVirtual/);assert.throws(()=>f.api.invoke(f.actor,table,0x820,1),/invokeUnknownNativePetLocomotionVirtual/);});
