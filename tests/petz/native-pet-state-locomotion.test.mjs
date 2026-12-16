import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';
import {nativePictureFrameTables} from '../../web/petz/native-family-room-picture-frame.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetStateLocomotion} from '../../web/petz/native-pet-state-locomotion.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';

import {expectedToySpeed,familyToyRoots,familyToyRows} from './native-family-toy-get-speed.js';

test('Cat Dancer locomotion GetDrawRect returns live original member bounds and rejects an unverified module',()=>{
 const f=fixture(),row=familyToyRows.find(row=>row.container==='Toyz/Yellow Cat Dancer.toy'),table=familyToyRoots(row).find(table=>table.rva===0x38a8);
 Object.assign(f.s,{field140:-10,field144:20,field148:30,field14c:40});
 const rect=f.api.invoke(f.actor,table,0x28);
 assert.deepEqual([rect.field0,rect.field4,rect.field8,rect.fieldc],[-10,20,30,40]);
 Object.assign(f.s,{field140:11,field144:22,field148:33,field14c:44});
 assert.deepEqual([rect.field0,rect.field4,rect.field8,rect.fieldc],[11,22,33,44]);
 assert.throws(()=>f.api.invoke(f.actor,{...table,module:{...table.module,sha256:'0'.repeat(64)}},0x28),/invokeUnknownNativePetLocomotionVirtual.*slot0x28/);
});

test('canonical Family toys expose their stored binary64 speed to locomotion',()=>{
 const f=fixture(),bytes=f.heap.bytes(f.actor,0x3bd0,8),data=new DataView(bytes.buffer,bytes.byteOffset,8);let checked=0;
 for(const row of familyToyRows)for(const table of familyToyRoots(row)){if(expectedToySpeed(row,table.rva)!=='inherited')continue;checked++;for(const speed of [-25.5,-0,0,50,Infinity,NaN]){data.setFloat64(0,speed,true);assert.ok(Object.is(f.api.invoke(f.actor,table,0x27c),speed),`${row.container} 0x${table.rva.toString(16)}`);}assert.throws(()=>f.api.invoke(f.actor,{...table},0x27c),/invokeUnknownNativePetLocomotionVirtual/);}
 assert.ok(checked>=familyToyRows.length);
});

test('Family toys with their own module GetSpeed answer its constant to locomotion, not the stored speed',()=>{
 const f=fixture(),bytes=f.heap.bytes(f.actor,0x3bd0,8),data=new DataView(bytes.buffer,bytes.byteOffset,8),own=[];
 for(const row of familyToyRows)for(const table of familyToyRoots(row)){const original=expectedToySpeed(row,table.rva);if(original==='inherited')continue;own.push([row.container,table.rva,original]);for(const speed of [-25.5,0,50,NaN]){data.setFloat64(0,speed,true);assert.equal(f.api.invoke(f.actor,table,0x27c),original,`${row.container} 0x${table.rva.toString(16)}`);}}
 assert.deepEqual(own,[['Toyz/Flowers.toy',0x5580,1],['Toyz/Red Toy Car.toy',0x54f8,10],['Toyz/Surprise.toy',0x4598,1]]); //Sprite_BFly 100012b0, Red Toy Car 100012a0, Sprite_Bubl 10001230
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
test('movement reads live bounds across calls and keeps the previous rectangle tied to its original record',()=>{
 const {api,actor,s,world}=fixture();
 delete world.invokeNativePetLocomotionStateVirtual;
 world.global66ab54=null;
 Object.assign(s,{field140:4,field144:3,field148:20,field14c:25});
 const target={execution:{field0:s.field0,field140:8,field144:6,field148:21,field14c:18}};
 const first=api.invoke(target,s.field0,0x28);
 assert.equal(api.invoke(actor,s.field0,0x370,target),1);
 target.execution.field140=9;
 target.execution={...target.execution,field140:20};
 assert.equal(api.invoke(actor,s.field0,0x370,target),0);
 const copy=api.invoke(actor,s.field0,0x328,{},target);
 assert.equal(copy.field0,20);
 assert.equal(first.field0,9);
 assert.equal(api.invoke(target,s.field0,0x28).field0,20);
});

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


test('ordinary locomotion clamps only strictly offscreen targets and retains the real proxy target',()=>{
 for(const [rect,floor,point,selected,air]of [
  [[-20,10,-1,80],40,[0,60],true,0],[[101,10,120,80],40,[100,60],true,0],
  [[10,-20,20,-1],-10,[50,0],true,0],[[10,101,20,120],40,[50,100],true,0],
  [[-20,10,0,80],40,[50,60],false,0],[[100,10,120,80],40,[50,60],false,0],
  [[10,10,20,80],80,[50,60],false,0],[[10,10,20,80],81,[50,81],true,1]]){
  const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,helper={execution:{field0:{address:99}}},target={},calls=[];let automatic;
  f.s.field3dd4=target;f.s.field4adc=helper;f.s.flag3d7d=0;f.world.getNativePetLocomotionStackBytes=n=>(automatic=new Uint8Array(n).fill(0xa5));f.world.getShell=()=>({flag2b:0,field2ac:{left:0,top:0,right:100,bottom:100}});f.world.global66a820={field0:{}};
  f.world.invokeNativePetLocomotionAreaVirtual=(area,t,slot,p)=>{assert.equal(area,f.world.global66a820);assert.equal(slot,0xbc);return floor;};
  f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x328){Object.assign(args[0],Object.fromEntries(['field0','field4','field8','fieldc'].map((k,i)=>[k,rect[i]])));return args[0];}if(slot===0x38){assert.equal(a,helper);calls.push(args.slice(1));return args[0];}if(slot===0x4a0){assert.equal(f.heap.readPointer(automatic,4),selected?helper:target);assert.equal(automatic[3],air);assert.equal(new DataView(automatic.buffer).getInt32(0x38,true),rect[1]);}return base(a,t,slot,...args);};
  f.api.execute(f.actor,1,0);assert.deepEqual(calls,selected?[point]:[]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('cursor locomotion speed uses only the canonical inherited binary64 getter',()=>{const f=fixture(),b=f.heap.bytes(f.actor,0x3bd0,8);new DataView(b.buffer,b.byteOffset,8).setFloat64(0,12.5,true);assert.equal(f.api.invoke(f.actor,NATIVE_CURSOR_TABLES.root,0x27c),12.5);assert.throws(()=>f.api.invoke(f.actor,{...NATIVE_CURSOR_TABLES.root},0x27c),/invokeUnknown/);});


test('lower viewport edge reloads saved top after shell lookup but before reading the returned bottom',()=>{
 const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,helper={execution:{field0:{address:99}}},events=[];
 let automatic,reads=0;const box={left:0,top:0,right:100,bottom:100};
 f.s.field3dd4={};f.s.field4adc=helper;
 f.world.getNativePetLocomotionStackBytes=n=>(automatic=new Uint8Array(n).fill(0xa5));
 f.world.getShell=()=>{
  reads++;const data=new DataView(automatic.buffer);
  if(reads===6){
   events.push('lower-shell');assert.equal(data.getInt32(0x38,true),10);data.setInt32(0x38,150,true);
   return{flag2b:0,field2ac:{...box,get bottom(){events.push('bottom-read');data.setInt32(0x38,-50,true);return 100;}}};
  }
  if(reads===7){events.push('clamp-shell');return{flag2b:0,field2ac:{...box,get bottom(){events.push('clamp-bottom');return 200;}}};}
  return{flag2b:0,field2ac:box};
 };
 f.world.global66a820={field0:{}};
 f.world.invokeNativePetLocomotionAreaVirtual=(_area,_table,slot,point)=>{assert.equal(slot,0xbc);assert.equal(point.field4,200);events.push('floor');return 0;};
 f.world.invokeNativePetLocomotionStateVirtual=(actor,table,slot,...args)=>{
  if(slot===0x328){Object.assign(args[0],{field0:10,field4:10,field8:20,fieldc:300});return args[0];}
  if(slot===0x38){assert.equal(actor,helper);assert.deepEqual(args.slice(1),[50,200]);events.push('helper');return args[0];}
  if(slot===0x4a0){assert.equal(f.heap.readPointer(automatic,4),helper);assert.equal(new DataView(automatic.buffer).getInt32(0x38,true),-50);}
  return base(actor,table,slot,...args);
 };
 f.api.execute(f.actor,1,0);
 assert.equal(reads,7);assert.deepEqual(events,['lower-shell','bottom-read','clamp-shell','clamp-bottom','floor','helper']);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('Case avoidance owns its reference, chooses strict wider margin and preserves captured RNG/table',()=>{
 for(const [side,left,right,roll,expectedX,expectedY,action] of [[1,50,150,196,250,65,7],[2,120,180,200,20,100,9]]){
  const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,head={};head.field4=head;head.field8=head;const target={field130:{field4:0}},helper={execution:{field0:{}}},initial=f.s.field0,replacement={address:0x5b7e28};let avoids=0,moved=0,heard=0;
  f.s.field4924=side;f.s.field4afc=helper;f.world.global66ab54=target;f.world.resolveReferenceLinkHead=()=>head;f.world.global66a820={field0:{}};
  f.world.getShell=()=>({flag2b:1,field2ac:{left:0,top:0,right:200,bottom:200}});
  f.world.nextRandom=()=>{f.s.field0=replacement;return roll;};
  f.world.invokeNativePetLocomotionAreaVirtual=(area,table,slot,point)=>{assert.equal(slot,0xbc);assert.equal(head.field4,head);assert.deepEqual([point.field0,point.field4],[expectedX,side===1?40:100]);return 40;};
  f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{
   if(slot===0x348){if(++avoids===2)f.world.nextRandom=()=>{throw Error('reloaded RNG');};return 0;}
   if(slot===0x328){assert.equal(args[1],target);assert.equal(f.s.flag3dc4,1);assert.notEqual(head.field4,head);Object.assign(args[0],{field0:left,field4:0,field8:right,fieldc:100});return;}
   if(slot===0x38){assert.equal(a,helper);assert.equal(head.field4,head);assert.deepEqual(args.slice(1),[expectedX,expectedY]);moved++;return;}
   if(slot===0x820){assert.equal(t,initial);assert.deepEqual(args,[action]);heard++;return;}
   return base(a,t,slot,...args);
  };
  f.api.execute(f.actor,0,0);assert.equal(moved,1);assert.equal(heard,1);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.s.flag3dc4,1);
 }
});
test('Case avoidance native failure retires the temporary and retains the published detour flag',()=>{
 const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,head={};head.field4=head;head.field8=head;f.s.field4924=2;f.world.global66ab54={field130:{field4:0}};f.world.resolveReferenceLinkHead=()=>head;const failure=Object.assign(Error('native Case bounds'),{nativeCode:7});
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x328)throw failure;return base(a,t,slot,...args);};
 assert.throws(()=>f.api.execute(f.actor,0,0),e=>e===failure);assert.equal(f.s.flag3dc4,1);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(f.heap.stackDiagnostics().frames,0);
});

import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {NATIVE_LAIR_TABLES} from '../../web/petz/native-family-room-lair.js';
test('verified Mouse, Door, Case and Lair inherit exact live binary64 target speed',()=>{
 const f=fixture(),bytes=f.heap.bytes(f.actor,0x3bd0,8),data=new DataView(bytes.buffer,bytes.byteOffset,8);
 for(const table of[NATIVE_MOUSE_SPRITE_TABLES.root,NATIVE_DOOR_TABLES.root,NATIVE_CASE_TABLES.root,NATIVE_LAIR_TABLES.root]){for(const speed of[-25.5,-0,0,Infinity,-Infinity,NaN]){data.setFloat64(0,speed,true);assert.ok(Object.is(f.api.invoke(f.actor,table,0x27c),speed));}assert.throws(()=>f.api.invoke(f.actor,{...table},0x27c),/invokeUnknownNativePetLocomotionVirtual.*slot0x27c/);}
});

test('constructed Mouse speed is read from its own live Alpo bytes without allocating',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),api=createNativePetStateLocomotion(world),raw=heap.bytes(actor,0x3bd0,8),d=new DataView(raw.buffer,raw.byteOffset,8),before=heap.diagnostics();d.setFloat64(0,37.25,true);assert.equal(api.invoke(actor,actor.execution.field0,0x27c),37.25);d.setFloat64(0,-0,true);assert.ok(Object.is(api.invoke(actor,actor.execution.field0,0x27c),-0));assert.deepEqual(heap.diagnostics(),before);assert.equal(heap.stackDiagnostics().frames,0);});

function overlapFixture(rect){const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual;Object.assign(f.world,f.heap.hostServices);f.world.nextRandom=()=>0;const box=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc));f.world.global66ab54=box;f.world.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];Object.assign(box.execution,{field140:rect[0],field144:rect[1],field148:rect[2],field14c:rect[3]});Object.assign(f.s,{field140:0,field144:0,field148:100,field14c:100});f.s.field4afc={execution:{field0:{}}};f.world.global66a820={field0:{}};f.world.getShell=()=>({flag2b:1,field2ac:{left:-200,top:-200,right:300,bottom:300}});f.world.invokeNativePetLocomotionAreaVirtual=()=>-200;let moves=0,gateCalls=0;
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x348){gateCalls++;return 1;}if(slot===0x350)return 1;if(slot===0x28)return f.api.invoke(a,t,slot);if(slot===0x328){Object.assign(args[0],{field0:rect[0],field4:rect[1],field8:rect[2],fieldc:rect[3]});return args[0];}if(slot===0x38){moves++;return;}if(slot===0x820)return;return base(a,t,slot,...args);};return{...f,box,counts:()=>({moves,gateCalls})};}
test('Case overlap uses actual Case reference/bounds, strict edges and bottom gap greater than10',()=>{
 for(const[rect,expected]of[[[-10,-10,110,111],true],[[-10,-10,110,110],false],[[100,-10,200,111],false],[[-100,-10,0,111],false],[[-10,100,110,200],false],[[-10,-20,110,0],false]]){const f=overlapFixture(rect),head=f.box.execution.field43b0,before=f.heap.diagnostics();f.api.execute(f.actor,0,0);assert.equal(f.s.flag3dc4,Number(expected));assert.equal(f.counts().moves,Number(expected));assert.equal(f.counts().gateCalls,1);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('Case overlap native failure while reading first rectangle cell retires owned reference',()=>{const f=overlapFixture([-10,-10,110,111]),base=f.world.invokeNativePetLocomotionStateVirtual,error=Object.assign(Error('Case left'),{nativeCode:7});f.world.invokeNativePetLocomotionStateVirtual=(a,t,s,...args)=>a===f.box&&s===0x28?{get field0(){throw error;}}:base(a,t,s,...args);assert.throws(()=>f.api.execute(f.actor,0,0),e=>e===error);assert.equal(f.s.flag3dc4,0);assert.equal(f.box.execution.field43b0.field4,f.box.execution.field43b0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Case overlap detour uses the avoidance byte captured before the RNG import getter',()=>{const f=overlapFixture([-10,-10,110,111]);Object.defineProperty(f.world,'nextRandom',{get(){f.s.flag3dc4=1;return()=>0;}});f.api.execute(f.actor,0,0);assert.equal(f.counts().moves,1);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('floor-clipped unheld target enters state8 and returns before ordinary goal completion',()=>{
 for(const held of [0,1]){const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,target={execution:{field0:{address:9}}},helper={execution:{field0:{address:10}}},states=[];
 Object.assign(f.actor,{kind:'pet',id:1,guidHex:'0'.repeat(32)});Object.assign(f.s,{field3dd4:target,field4adc:helper,field4afc:helper,flag3d7d:0,flag3da0:1,field3d80:0,field3d78:0,field3e20:3,flag3dc4:1});
 f.s.field4b64={field9b0:{field0:Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:0}))},field5bb90:null};f.world.global66a820={field0:{}};f.world.nextRandom=()=>396;f.world.getShell=()=>({flag2b:0,field30:{},field2ac:{left:0,top:0,right:640,bottom:480}});f.world.invokeNativePetLocomotionAreaVirtual=()=>100;f.world.petStateMachineNewState=(a,id)=>{assert.equal(a,f.actor);states.push(id);};
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x328){Object.assign(args[0],{field0:10,field4:10,field8:20,fieldc:20});return args[0];}if(slot===0x348)return held;if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x8b4)return 99;if(slot===0x540)return 1;if(slot===0x27c)return 1;return base(a,t,slot,...args);};
 f.api.execute(f.actor,0,0);assert.deepEqual(states,held?[]:[8]);assert.equal(f.s.flag3dc4,held?0:1);assert.equal(f.s.field3e20,held?4:3);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('locomotion random follow-up enters state7 only for selected action19 and returns before queueing',()=>{
 const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,states=[],rolls=[396,396,0];Object.assign(f.actor,{kind:'pet',id:1,guidHex:'0'.repeat(32)});Object.assign(f.s,{field3dd4:f.actor,flag3d72:1,flag3d75:1,field302c:105,field3e20:3,field3d80:0});f.s.field4b64={field9b0:{field0:Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:0}))}};
 f.world.getShell=()=>({flag2b:1,field30:{},field2ac:{left:0,top:0,right:100,bottom:100}});f.world.nextRandom=()=>rolls.shift()??396;f.world.petStateMachineNewState=(a,n)=>states.push(n);
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x414)return 1;if(slot===0x53c)return 1;if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x328){Object.assign(args[0],{field0:10,field4:10,field8:20,fieldc:20});return args[0];}if(slot===0x8b4)return args[0]+100;if(slot===0x72c)return 40;if(slot===0x90)throw Error('queued after transition7');return base(a,t,slot,...args);};
 f.api.execute(f.actor,0,0);assert.deepEqual(states,[7]);assert.equal(f.s.field3dc0,19);assert.equal(f.s.field3e20,3);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('avoidance POINT and floor limit become full Character reference and ball POINT in the same native frame',()=>{
 for(const selected of[false,true]){
  const f=overlapFixture([-10,-10,110,111]),base=f.world.invokeNativePetLocomotionStateVirtual,head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;
  const peer={execution:{field0:f.s.field0},field130:{field4:0}},error=Object.assign(Error('native speed boundary after peer retirement'),{nativeCode:9});let utility,reference,point,caughtEvents=0;
  const resolve=f.world.resolveReferenceLinkHead;f.world.resolveReferenceLinkHead=(a,o)=>a===peer?head:resolve(a,o);f.world.global66acf8=f.actor;f.world.nextRandom=()=>396;f.s.field3dd4=f.actor;f.s.field3dc0=19;
  f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{
   if(slot===0x38){utility=args[0];utility.field0=args[1];utility.field4=args[2];return utility;}
   if(slot===0x4a0){args[0].field0=1;return 0;}
   if(slot===0x424){reference=args[0];assert.equal(reference,utility);assert.equal(reference.field4,reference);assert.equal(reference.field8,reference);assert.equal(reference.fieldc,null);if(selected)createNativeReferenceLink(f.world).assign(reference,peer);return Number(selected);}
   if(slot===0xe8&&args[0]===15)return 15;
   if(slot===0xf8){point=args[0];assert.equal(point.field0,-175);point.field0=5;point.field4=6;return point;}
   if(a===peer&&slot===0x28)return{field0:0,field4:0,field8:10,fieldc:10};
   if(slot===0x924)return 0;
   if(slot===0x790){assert.equal(a,peer);assert.deepEqual(args,[38,f.actor,f.actor]);caughtEvents++;return;}
   if(slot===0x27c)throw error;
   return base(a,t,slot,...args);
  };
  assert.throws(()=>f.api.execute(f.actor,0,0),e=>e===error);assert.equal(caughtEvents,Number(selected));assert.equal(Boolean(point),selected);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('525354 moves the utility target to the target model ball, records it, then gazes at it',()=>{
 const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,target={execution:{field0:{address:0x5b92d8}}},helper={execution:{field0:{address:0x5b9d00}}},calls=[];
 f.s.field3dd4=target;f.s.field4adc=helper;f.s.field3db0=12;
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{
  if(slot===0x26c)return 1;
  if(a===target&&slot===0xf8){calls.push(['target',0xf8,args[1]]);args[0].field0=111;args[0].field4=222;return args[0];}
  if(a===helper&&slot===0x38){calls.push(['helper',0x38,args[1],args[2]]);return;}
  if(slot===0xdc){calls.push(['actor',0xdc,args[0],args[1]===helper?'helper':args[1],args[2],args[3],args[4]]);return;}
  return base(a,t,slot,...args);
 };
 f.api.execute(f.actor,1,0);
 assert.deepEqual(calls,[['target',0xf8,12],['helper',0x38,111,222],['actor',0xdc,1,'helper',1,2500,0]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('5252b6 offsets the utility target from the target through +374, +318 and seven-argument +3e0',()=>{
 const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,target={execution:{field0:{address:0x5b92d8}}},helper={execution:{field0:{address:0x5b9d00}}},calls=[];
 f.s.field3dd4=target;f.s.field4adc=helper;f.s.field3da8=7;f.s.field3dac=-9;
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{
  if(slot===0x26c)return 1;
  if(a===f.actor&&slot===0x374&&args[0]===target){calls.push([0x374]);return 96;}
  if(a===f.actor&&slot===0x318&&args[1]===target){calls.push([0x318]);args[0].field0=30;args[0].field4=40;return args[0];}
  if(slot===0x3e0){calls.push([0x3e0,...args.slice(1)]);args[0].field0=55;args[0].field4=66;return args[0];}
  if(a===helper&&slot===0x38){calls.push(['helper',args[1],args[2]]);return;}
  return base(a,t,slot,...args);
 };
 f.api.execute(f.actor,1,0);
 const at=calls.findIndex(c=>c[0]===0x374);assert.ok(at>=0);assert.deepEqual(calls.slice(at,at+4),[[0x374],[0x318],[0x3e0,30,40,96,7,-9,1],['helper',55,66]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('5253c0 moving-target lead projects the last two +97c points and stores a reachable lead point',async()=>{
 const {createNativeReferenceLink}=await import('../../web/petz/native-reference-link.js');
 for(const [size,accepted] of [[20,true],[10,false]]){
  const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,head={},target={execution:{field0:{address:0x5b92d8}},field130:{field4:0}},calls=[];head.field4=head;head.field8=head;
  f.s.field3dd4=target;f.s.field3d84=3;f.s.field302c=77;f.s.field3e04=size;f.s.field3d8c=-1;
  f.world.resolveReferenceLinkHead=()=>head;f.world.getShell=()=>({flag2b:1,field2ac:0,field2b0:0,field2b4:640,field2b8:480});
  f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{
   if(a===f.actor&&slot===0x8b4&&args[0]===5)return 77;
   if(a===f.actor&&slot===0x330)return 0;
   if(a===target&&slot===0x27c)return 6.5;
   if(a===f.actor&&slot===0x18c)return 1;
   if(slot===0x97c){calls.push([0x97c,args[1]===target,args[2]]);Object.assign(args[0],args[2]===1?{field0:11,field4:12}:{field0:21,field4:22});return args[0];}
   if(slot===0x3dc){calls.push([0x3dc,...args.slice(1)]);args[0].field0=55;args[0].field4=66;return args[0];}
   if(slot===0x37c){calls.push([0x37c,args[1].field0,args[1].field4]);return 10;}
   if(a===f.actor&&slot===0x374&&args[0]===f.actor)return 0;
   return base(a,t,slot,...args);
  };
  const before=[f.s.field3cc4,f.s.field3cc8];
  f.api.execute(f.actor,1,0);
  assert.deepEqual(calls,[[0x97c,true,1],[0x97c,true,0],[0x3dc,10,21,22,11,12],[0x37c,55,66]]);
  assert.deepEqual([f.s.field3cc4,f.s.field3d8c,f.s.field3cc8],accepted?[55,83,66]:[before[0],-1,before[1]]);
  assert.equal(head.field4,head);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('a reached Enchanted Box or Haunted Box answers its inherited speed (+27c, 420b50)',async()=>{
 const {nativeEnchantedBoxTables}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
 const f=fixture(),bytes=f.heap.bytes(f.actor,0x3bd0,8),data=new DataView(bytes.buffer,bytes.byteOffset,8);
 for(const row of NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY){const table=nativeEnchantedBoxTables({container:row.container,sha256:row.sha256}).root;
  for(const speed of[-25.5,-0,0,50,NaN]){data.setFloat64(0,speed,true);assert.ok(Object.is(f.api.invoke(f.actor,table,0x27c),speed));}
  assert.throws(()=>f.api.invoke(f.actor,{...table},0x27c),/invokeUnknownNativePetLocomotionVirtual/);}
 assert.deepEqual(NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY.map(r=>r.container),['Toyz/Enchanted Box.toy','Toyz/Haunted Box.toy']);
});

test('scene props, Kitchen cabinets and module lairs expose their stored binary64 speed (+27c GetSpeed 420b50)',async()=>{
 // Scene soak: a cat in the Kitchen walked to a window and asked its +27c.
 const {registerNativeKitchenPropTables}=await import('../../web/petz/native-kitchen-prop-tables.js'),{NATIVE_KITCHEN_CABINET_TABLES}=await import('../../web/petz/native-kitchen-cabinet.js');
 const module={container:'Area/Kitchen.env'},t=rva=>Object.freeze({module,rva}),row={window:{root:t(0x56b0),host:t(0x567c)},sink:{root:t(0x5a2c),host:t(0x59f8)},film:t(0x59cc)};registerNativeKitchenPropTables(row);
 const f=fixture(),bytes=f.heap.bytes(f.actor,0x3bd0,8),data=new DataView(bytes.buffer,bytes.byteOffset,8);
 for(const table of[row.window.root,row.sink.root,NATIVE_KITCHEN_CABINET_TABLES.root])for(const speed of[-3,0,12.5]){data.setFloat64(0,speed,true);assert.equal(f.api.invoke(f.actor,table,0x27c),speed);}
 assert.throws(()=>f.api.invoke(f.actor,{...row.window.root},0x27c),/invokeUnknownNativePetLocomotionVirtual/);
});

test('Case kick selection retains captured ball table, horizontal inset and original vertical edges',()=>{
 for(const[x,y,angle,roll,want]of[[20,0,76,0,true],[19,0,76,0,false],[80,0,76,0,false],[20,99,-76,96,true],[20,100,76,0,false],[20,0,75,0,false],[20,0,76,100,false]]){
  const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual;Object.assign(f.world,f.heap.hostServices);f.world.nextRandom=()=>0;const box=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc));f.world.global66ab54=box;f.world.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];
  Object.assign(box.execution,{field140:0,field144:0,field148:100,field14c:100});Object.assign(f.s,{field3dd4:f.actor,flag3d72:1,field302c:105,field3e20:3});f.s.field4b64={field9b0:{field0:Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:0}))}};
  f.world.getShell=()=>({flag2b:1,field30:{},field2ac:{left:0,top:0,right:100,bottom:100}});let atCase=false,kicks=0,initial=f.s.field0,next={address:0x5b7e28};f.world.nextRandom=()=>atCase?roll:396;
  f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x328){Object.assign(args[0],{field0:10,field4:10,field8:20,fieldc:20});return args[0];}if(slot===0x8b4)return args[0]+100;if(slot===0x350)return 1;if(slot===0x28)return f.api.invoke(a,t,slot);if(slot===0xe8&&args[0]===10){atCase=true;f.s.field0=next;return 7;}if(slot===0xf8){assert.equal(t,initial);assert.equal(args[1],7);args[0].field0=x;args[0].field4=y;return args[0];}if(slot===0x374)return angle;if(slot===0x950){assert.equal(t,next);assert.equal(f.s.field3dc0,62);kicks++;return;}return base(a,t,slot,...args);};
  f.api.execute(f.actor,0,0);assert.equal(kicks,Number(want));assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(box.execution.field43b0.field4,box.execution.field43b0);
 }
});

function dogCaseFixture({x=20,y=20,angle=76,roll=0}={}){
 const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual;Object.assign(f.world,f.heap.hostServices);f.world.nextRandom=()=>0;const box=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc));f.world.global66ab54=box;f.world.global66acf8=null;f.world.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];Object.assign(box.execution,{field140:0,field144:0,field148:100,field14c:100});Object.assign(f.s,{field3dd4:f.actor,flag3d72:1,field302c:105,field3e20:3});f.s.field4b64={field9b0:{field0:Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:0}))}};f.world.getShell=()=>({flag2b:1,field30:{},field2ac:{left:0,top:0,right:100,bottom:100}});let dogPoint=false,goals=[];f.world.nextRandom=()=>dogPoint?roll:396;
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x328){Object.assign(args[0],{field0:10,field4:10,field8:20,fieldc:20});return args[0];}if(slot===0x8b4)return args[0]+100;if(slot===0x350)return 1;if(slot===0x18c&&args[0]===1)return 1;if(slot===0x28)return f.api.invoke(a,t,slot);if(slot===0xe8&&args[0]===10)return 7;if(slot===0xf8){dogPoint=args[1]===10;args[0].field0=dogPoint?x:0;args[0].field4=dogPoint?y:0;return args[0];}if(slot===0x374)return angle;if(slot===0x950)throw Error('dog fixture must not take kick');return base(a,t,slot,...args);};
 f.world.callNativePetManagerVirtual=(manager,slot,token)=>{assert.equal(manager,f.s.field3d50);assert.equal(slot,0x10);assert.equal(token.field8.fieldc,box);assert.equal(token.field18.fieldc,null);goals.push([token.field4,token.field38,token.field28,token.field2c,token.field30]);};return{...f,box,goals};
}
test('dog Case selection uses direct ball10, four inset edges and strict60-percent roll before actual GoalToken57',()=>{
 for(const[values,want]of[[{},true],[{x:19},false],[{x:80},false],[{y:19},false],[{y:80},false],[{angle:75},false],[{angle:-76,roll:236},true],[{roll:240},false]]){const f=dogCaseFixture(values),before=f.heap.diagnostics();f.api.execute(f.actor,0,0);assert.deepEqual(f.goals,want?[[57,99,464,0,0]]:[]);assert.equal(f.s.field3dc0,want?62:20);assert.equal(f.box.execution.field43b0.field4,f.box.execution.field43b0);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('Case overlap then dog Case selection reuse the same native stack reference without clearing its target',context=>{
 const f=dogCaseFixture(),base=f.world.invokeNativePetLocomotionStateVirtual,automatic=f.world.getNativePetLocomotionStackBytes,before=f.heap.diagnostics();let stack,caseReads=0;
 f.world.getNativePetLocomotionStackBytes=n=>(stack=automatic(n));
 f.world.invokeNativePetLocomotionStateVirtual=(actor,table,slot,...args)=>{if(slot===0x348)return 1;if(actor===f.box&&slot===0x28)caseReads++;return base(actor,table,slot,...args);};
 try{f.api.execute(f.actor,0,0);}catch(error){context.diagnostic(JSON.stringify({globalCaseLive:f.world.global66ab54===f.box,localCaseNull:f.heap.readPointer(stack,0x40)===null,caseReads}));throw error;}
 assert.equal(f.world.global66ab54,f.box);assert.ok(caseReads>=3,'earlier overlap, ordinary Case check and dog Case check all execute');assert.deepEqual(f.goals,[[57,99,464,0,0]]);
 assert.equal(f.box.execution.field43b0.field4,f.box.execution.field43b0);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('dog Case goal publication suspends with original token/reference owners, then native failure retires all',()=>{for(const failure of[false,true]){const f=dogCaseFixture(),before=f.heap.diagnostics(),base=f.world.callNativePetManagerVirtual,error={nativeCode:9};f.world.callNativePetManagerVirtual=function*(...args){base(...args);assert.notEqual(f.box.execution.field43b0.field4,f.box.execution.field43b0);yield{kind:'test'};if(failure)throw error;};const task=f.api.executeTask(f.actor,0,0);assert.equal(task.next().done,false);assert.equal(f.heap.stackDiagnostics().frames,1);if(failure)assert.throws(()=>task.next(),e=>e===error);else assert.equal(task.next().done,true);assert.equal(f.box.execution.field43b0.field4,f.box.execution.field43b0);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);}});
// 5267c3..5267f4: with the same random follow-up gates, action20 (0x14) and trait8 below 25
// becomes PickFrom3(0x17, 0x18, 0x18) (490a30: (rand>>2) % 3 picks the first, second or third)
// and the body goes on to 5267fa; no state change.
test('locomotion random follow-up turns action20 of a young pet into PickFrom3(0x17,0x18,0x18)',()=>{
 for(const[pick,want]of[[0,0x17],[1,0x18],[2,0x18]]){
  const f=fixture(),base=f.world.invokeNativePetLocomotionStateVirtual,states=[],rolls=[396,396,0,pick*4];Object.assign(f.actor,{kind:'pet',id:1,guidHex:'0'.repeat(32)});Object.assign(f.s,{field3dd4:f.actor,flag3d72:1,flag3d75:1,field302c:105,field3e20:3,field3d80:0});f.s.field4b64={field9b0:{field0:Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:0}))}};
  f.s.field3dc0=20;f.world.getShell=()=>({flag2b:1,field30:{},field2ac:{left:0,top:0,right:100,bottom:100}});f.world.nextRandom=()=>rolls.shift()??396;f.world.petStateMachineNewState=(a,n)=>states.push(n);
  let picked=null;f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{if(slot===0x414)return 1;if(slot===0x53c)return 1;if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x328){Object.assign(args[0],{field0:10,field4:10,field8:20,fieldc:20});return args[0];}if(slot===0x8b4)return args[0]+100;if(slot===0x72c)return 24;if(slot===0x350&&picked===null)picked=f.s.field3dc0;return base(a,t,slot,...args);};
  try{f.api.execute(f.actor,0,0);}catch(e){if(picked===null)throw e;}
  assert.equal(picked,want,'the action is picked before the body goes on (5267fa, then +350)');assert.deepEqual(states,[]);
 }
});
