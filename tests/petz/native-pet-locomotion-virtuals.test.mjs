import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {authoredChildBinding} from './admitted-breed-fixture.mjs';
import {createNativeBreedStartupValues,NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {createNativePetLocomotionVirtuals} from '../../web/petz/native-pet-locomotion-virtuals.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
const table={address:0x5b7e28},foreign={};

test('follow-up action queues each opening before publishing the captured request',()=>{
 for(const[requested,opening]of[[103,102],[106,105],[109,108],[112,111],[104,null],[-1,null],[0,null]]){
  const f=fixture();f.actor.execution.field3dbc=0;f.shell.field30={};const calls=[];
  f.world.invokeUnknownNativePetLocomotionVirtual=(a,t,slot,...args)=>{assert.equal(a.execution.field3dbc,0);calls.push([slot,...args]);a.execution.field3dbc=999;};
  f.api.invoke(f.actor,table,0x564,requested);
  assert.deepEqual(calls,opening===null?[]:[[0x8c8,opening,1,1]]);
  assert.equal(f.actor.execution.field3dbc,requested);
 }
 const f=fixture();f.actor.execution.field3dbc=7;f.api.invoke(f.actor,table,0x564,103);assert.deepEqual(f.events,[]);
 f.actor.execution.field3dbc=0;f.shell.field30=null;f.api.invoke(f.actor,table,0x564,103);assert.equal(f.actor.execution.field3dbc,0);
 f.world.getShell=()=>{f.actor.execution.field3dbc=77;return{field30:{}};};
 f.world.invokeUnknownNativePetLocomotionVirtual=()=>{throw Error('queue failed');};
 assert.throws(()=>f.api.invoke(f.actor,table,0x564,103),/queue failed/);assert.equal(f.actor.execution.field3dbc,77);
});

async function checkFollowUpGetters(bind){
 const expected103=['B+W Shorthair.cat','Bunny.cat','Bulldog.dog','German Shepherd.dog','Papillon.dog','Pug.dog'];
 assert.equal(NATIVE_BREED_STARTUP_EVIDENCE.length,32);
 for(const row of NATIVE_BREED_STARTUP_EVIDENCE){
  const binding=await bind(row),f=fixture();
  assert.equal(f.api.invoke(f.actor,binding.vtable,0x570),expected103.includes(row.name)?103:['Siamese.cat','Poodle.dog'].includes(row.name)?106:0,row.name);
 }
 const f=fixture();assert.equal(f.api.invoke(f.actor,table,0x570),0);
}
test('admitted children of all 32 breeds retain their follow-up actions',()=>checkFollowUpGetters(authoredChildBinding));
test('all32 module-owned follow-up getters retain their concrete constants', {skip:!process.env.PETZ_GAME_DIR},async()=>{
 await checkFollowUpGetters(row=>{
  const data=readFileSync(join(process.env.PETZ_GAME_DIR,'Resource',row.name.endsWith('.cat')?'Catz':'Dogz',row.name));
  return createNativeBreedStartupValues({},data,{});
 });
});
function fixture(){
 const events=[],actor={execution:{field0:foreign,field3e04:20,field3e08:20,field3de4:null,field3ef4:null,field3d84:0,field3da4:7}},nil={},point={field0:50,field4:50};
 actor.execution.field3dd4=nil;
 const shell={field2ac:0,field2b0:0,field2b4:100,field2b8:100};
 const world={getShell(){events.push('shell');return shell;},getNativeNullSprite(){events.push('null');return nil;},invokeUnknownNativePetLocomotionVirtual(a,t,slot,...args){assert.equal(a,actor);assert.equal(t,foreign);events.push([slot,...args]);if(slot===0x318)return point;if(slot===0x414)return 50;if(slot===0x348)return 0;}};
 return{actor,events,nil,point,shell,world,api:createNativePetLocomotionVirtuals(world)};
}
test('viewport classification uses inclusive inner and outer bounds with exact short circuit getter counts',()=>{
 for(const[x,y,expected,reads]of[[10,10,1,4],[90,90,1,4],[9,50,2,8],[0,100,2,8],[-1,50,3,8],[50,101,3,5],[50,-1,3,6],[101,50,3,7]]){
  const f=fixture();Object.assign(f.point,{field0:x,field4:y});assert.equal(f.api.invoke(f.actor,table,0x53c,f.actor),expected);assert.equal(f.events.filter(x=>x==='shell').length,reads);
 }
});
test('viewport copies returned coordinates before callbacks and reloads dimensions and shared heap rectangle',()=>{
 const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell=heap.hostServices.allocateNativePetConstruction(0x300),d=new DataView(shell.buffer,shell.byteOffset,shell.byteLength);
 for(const[o,v]of[[0x2ac,0],[0x2b0,0],[0x2b4,100],[0x2b8,100]])d.setInt32(o,v,true);
 let calls=0;f.point.field0=15;f.point.field4=15;
 f.world.getShell=()=>{calls++;f.point.field0=-100;f.point.field4=-100;if(calls===1)f.actor.execution.field3e04=31;if(calls===2)f.actor.execution.field3e04=169;if(calls===3)f.actor.execution.field3e08=-3;if(calls===4)f.actor.execution.field3e08=171;return shell;};
 assert.equal(f.api.invoke(f.actor,table,0x53c,f.actor),1);assert.equal(calls,4);
});
test('gaze selects initial held target but reloads target and table after asleep callback',()=>{
 const f=fixture(),old={},replacement={},lateTable={};f.actor.execution.field3de4=old;
 f.world.invokeUnknownNativePetLocomotionVirtual=(a,t,slot,...args)=>{
  f.events.push([t,slot,...args]);if(slot===0x414)return 100;
  if(slot===0x348){assert.equal(args[0],old);a.execution.field3de4=replacement;a.execution.field0=lateTable;return 0x101;}
 };
 f.api.invoke(f.actor,table,0x56c,999);
 assert.deepEqual(f.events.at(-1),[lateTable,0xdc,1,replacement,1,2500,0]);
 assert.equal(f.events.length,3);
});
test('gaze preserves strict trait/duration gates and held/action/null-target priorities',()=>{
 for(const[trait,duration,changes,expected]of[[51,301,{},0x758],[50,301,{field3ef4:{}},0x68c],[51,300,{field3d84:4},0x3ac],[50,300,{},0x3b0]]){
  const f=fixture();Object.assign(f.actor.execution,changes);const original=f.world.invokeUnknownNativePetLocomotionVirtual;
  f.world.invokeUnknownNativePetLocomotionVirtual=(a,t,s,...args)=>s===0x414?(f.events.push([s,...args]),trait):original(a,t,s,...args);
  f.api.invoke(f.actor,table,0x56c,duration);assert.equal(f.events.at(-1)[0],expected);
  assert.equal(f.events.some(x=>Array.isArray(x)&&x[0]===0x2b8),false);
 }
});
test('current target consumes chance only after duration300 and obeys its low byte',()=>{
 for(const[duration,chance,expected]of[[300,1,0xdc],[301,0x100,0xdc],[301,0x101,0x3b0]]){
  const f=fixture(),target={};f.actor.execution.field3dd4=target;
  const original=f.world.invokeUnknownNativePetLocomotionVirtual;
  f.world.invokeUnknownNativePetLocomotionVirtual=(a,t,s,...args)=>{const r=original(a,t,s,...args);return s===0x2b8?chance:r;};
  f.api.invoke(f.actor,table,0x56c,duration);assert.equal(f.events.at(-1)[0],expected);
  assert.equal(f.events.filter(x=>Array.isArray(x)&&x[0]===0x2b8).length,Number(duration>300));
  if(expected===0xdc)assert.deepEqual(f.events.at(-1),[0xdc,1,target,7,2500,0]);
 }
});
test('known trait child uses live Personality data instead of substituting default values',()=>{
 const f=fixture();f.actor.execution.field0=table;f.actor.execution.field4b64={field5bb84:null};f.actor.execution.field3d44={field14:f.actor};
 assert.equal(f.api.invoke(f.actor,table,0x414,f.actor,9),50);
 delete f.actor.execution.field3d44;
 assert.throws(()=>f.api.invoke(f.actor,table,0x414,f.actor,9),/Personality/);
 assert.throws(()=>createNativePetLocomotionVirtuals({}).invoke(f.actor,foreign,0x53c,f.actor),/invokeUnknownNativePetLocomotionVirtual/);
});

test('canonical long-distance gaze consumes the native chance draw before reloading its next virtual table',()=>{
 for(const[sample,expected]of[[196,0x3b0],[200,0xdc]]){
  const f=fixture();f.actor.execution.field0=table;f.actor.execution.field3dd4={};
  f.actor.execution.field4b64={field5bb84:null};f.actor.execution.field3d44={field14:f.actor};
  let draws=0;f.world.nextRandom=()=>{draws++;f.actor.execution.field0=foreign;return sample;};
  f.api.invoke(f.actor,table,0x56c,301);
  assert.equal(draws,1);assert.equal(f.events.at(-1)[0],expected);
 }
});
test('point direction preserves coincident sentinel, all compass directions and wrapped DWORD subtraction',()=>{
 const f=fixture(),origin={field0:0,field4:0};
 for(const[x,y,expected]of[[0,0,32767],[1,0,64],[1,1,96],[0,1,128],[-1,1,-96],[-1,0,-64],[-1,-1,-32],[0,-1,0],[1,-1,32]])assert.equal(f.api.invoke(f.actor,table,0x37c,{field0:x,field4:y},origin),expected);
 assert.equal(f.api.invoke(f.actor,table,0x37c,{field0:-2147483648,field4:0},{field0:2147483647,field4:0}),64);
 f.world.global66a2a0=12.566370614359172;
 assert.equal(f.api.invoke(f.actor,table,0x37c,{field0:0,field4:10},origin),96);
});
test('movement action tables preserve all original entries and full DWORD subtype selection',()=>{
 const f=fixture();f.actor.execution.field0=table;
 const rows=[[-1,130,116,116,67,146,-1,-1,148,40,40,130,24,129,122,170,172,174,175,176,177,12,61,118,1,5,-1,163,166],[-1,61,47,49,25,67,105,95,74,17,18,37,-1,60,57,70,0,81,82,91,92,6,53,52,125,150,66,-1,-1]];
 for(const[subtype,row]of[[0,rows[0]],[1,rows[1]],[256,rows[1]]]){f.actor.execution.field3ac8=subtype;assert.deepEqual(row.map((_,i)=>f.api.invoke(f.actor,table,0x8b4,i)),row);}
 assert.throws(()=>f.api.invoke(f.actor,table,0x8b4,29),/OutsideTable/);
});
test('native target-reached path uses shared pointers and preserves far-target short circuit',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),target=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x1d8),'sprite');
 Object.assign(actor.execution,{field0:foreign,flag3dc4:0,field3d5c:3,field3d60:-128,field3d64:128,field3d68:128,flag3d7c:1,field3dd4:target});
 const calls=[],world={invokeUnknownNativePetLocomotionVirtual(a,t,slot,...args){calls.push(slot);assert.equal(slot,0x318);args[0].field0=args[1]===actor?0:100;args[0].field4=0;return args[0];}},api=createNativePetLocomotionVirtuals(world);
 assert.equal(api.invoke(actor,table,0x540,target),false);assert.deepEqual(calls,[0x318,0x318]);
 assert.equal(api.invoke(actor,table,0x540,null),false);assert.deepEqual(calls,[0x318,0x318]);
});
test('native target-reached accepts coincident reference direction sentinel and still calls final rotation',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),target=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x1d8),'sprite');
 Object.assign(actor.execution,{field0:foreign,flag3dc4:0,field3d5c:0,field3d60:0,field3d64:0,field3d68:0,flag3d7c:1,field3dd4:target});
 const calls=[],world={invokeUnknownNativePetLocomotionVirtual(a,t,slot,...args){calls.push(slot);if(slot===0x318){args[0].field0=0;args[0].field4=0;return args[0];}if(slot===0x37c)return 32767;return 0;}},api=createNativePetLocomotionVirtuals(world);
 assert.equal(api.invoke(actor,table,0x540,target),true);assert.deepEqual(calls,[0x318,0x318,0x348,0x364,0x374,0x374,0x318,0x37c,0x374]);
});
test('live biorhythm age bounds and target pet dispatch retain original values',()=>{
 const f=fixture(),traits=Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:71}));f.actor.execution.field0=table;f.actor.execution.field4b64={field9b0:{field0:traits}};
 for(const[age,result]of[[5,false],[6,true],[11,true],[12,false]]){traits[8].field4=age;assert.equal(f.api.invoke(f.actor,table,0x480),result);assert.equal(f.api.invoke(f.actor,table,0x72c,f.actor,8),age);}
 const other={execution:{field0:foreign}};f.world.invokeUnknownNativePetLocomotionVirtual=(a,t,s)=>{assert.equal(a,other);assert.equal(s,0x10);return 0x100;};
 assert.equal(f.api.invoke(f.actor,table,0x72c,other,8),50);
});
test('relative turning preserves output-cell aliases, reverses point arguments and normalizes sentinel',()=>{
 for(const[result,expected]of[[32767,0],[-42,-42]]){
  const f=fixture(),firstTarget={},secondTarget={},points=[];
  f.world.invokeUnknownNativePetLocomotionVirtual=(a,t,slot,...args)=>{
   if(slot===0x318){assert.equal(args[1],points.length===0?firstTarget:secondTarget);points.push(args[0]);args[0].field0=points.length;args[0].field4=0;return {field0:999,field4:999};}
   assert.equal(slot,0x37c);assert.equal(args[0],points[1]);assert.equal(args[1],points[0]);return result;
  };
  assert.equal(f.api.invoke(f.actor,table,0x31c,firstTarget,secondTarget),expected);
 }
});
test('horizon predicate rereads aliased Y after manager virtual writes the input point',()=>{
 const f=fixture(),manager={field0:{}},calls=[];f.world.global66a820=manager;
 f.world.invokeNativeLocomotionWorldVirtual=(m,t,slot,p)=>{assert.equal(m,manager);assert.equal(t,manager.field0);assert.equal(slot,0xbc);calls.push([p.field0,p.field4]);p.field4=100;return 50;};
 assert.equal(f.api.invoke(f.actor,table,0x368,12,10),false);assert.deepEqual(calls,[[12,10]]);
 for(const field0 of [NATIVE_AREA_TABLES.root,NATIVE_AREA_TABLES.crib]){f.world.global66a820={field0};assert.equal(f.api.invoke(f.actor,table,0x368,12,-1),true);assert.equal(f.api.invoke(f.actor,table,0x368,12,0),false);}assert.equal(calls.length,1);
});
test('pending locomotion action gates, reload and post-call clearing match the original switch',()=>{
 for(const[pending,next]of[[103,104],[106,107],[109,110],[112,113],[104,null],[-1,null]]){
  const f=fixture();f.actor.execution.field3dbc=pending;f.shell.field30={};const calls=[];
  f.world.invokeUnknownNativePetLocomotionVirtual=(a,t,slot,...args)=>{calls.push([slot,...args]);a.execution.field3dbc=55;};
  f.api.invoke(f.actor,table,0x568);assert.equal(f.actor.execution.field3dbc,0);assert.deepEqual(calls,next===null?[]:[[0x8c8,next,1,1]]);
 }
 const f=fixture();f.actor.execution.field3dbc=0;f.api.invoke(f.actor,table,0x568);assert.deepEqual(f.events,[]);
 f.actor.execution.field3dbc=103;f.shell.field30=null;f.api.invoke(f.actor,table,0x568);assert.equal(f.actor.execution.field3dbc,103);
 f.world.getShell=()=>{f.actor.execution.field3dbc=106;return{field30:{}};};const error=Error('queue');f.world.invokeUnknownNativePetLocomotionVirtual=(a,t,s,...args)=>{assert.deepEqual([s,...args],[0x8c8,107,1,1]);throw error;};
 assert.throws(()=>f.api.invoke(f.actor,table,0x568),e=>e===error);assert.equal(f.actor.execution.field3dbc,106);
});

import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
test('inherited Pet target tests dispatch actual Mouse and Cursor type bodies without treating them as Pet',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},mouse=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),cursor=constructNativeCursor(heap,world.allocateNativePetConstruction(0x3cdc),world),owner={execution:{field0:table}},api=createNativePetLocomotionVirtuals(world);assert.equal(api.invoke(owner,table,0x26c,mouse),0);assert.equal(api.invoke(owner,table,0x270,mouse),1);assert.equal(api.invoke(owner,table,0x26c,cursor),0);assert.equal(api.invoke(owner,table,0x270,cursor),0);assert.equal(api.invoke(owner,table,0x26c,owner),1);assert.equal(api.invoke(owner,table,0x270,owner),0);assert.equal(heap.stackDiagnostics().frames,0);});
test('Pet+758 4f6480 looks at +3de4, retargets three fudgers, then calls +3d0',()=>{
 const f=fixture(),target={},keys=['0x408','0x4c0','0x578'];f.actor.execution.field3de4=target;
 f.actor.fudgers=Object.fromEntries(keys.map((k,i)=>[k,{field0:[1,0,2][i],field8:0,field10:9}]));
 const original=f.world.invokeUnknownNativePetLocomotionVirtual;
 f.world.invokeUnknownNativePetLocomotionVirtual=(a,t,s,...args)=>{if(s===0x68c)assert.deepEqual(keys.map(k=>a.fudgers[k].field8),[0,0,0]);if(s===0x3d0)assert.deepEqual(keys.map(k=>[a.fudgers[k].field8,a.fudgers[k].field10]),[[2,0],[2,0x2a],[2,0]]);return original(a,t,s,...args);};
 assert.equal(f.api.invoke(f.actor,table,0x758),undefined);
 assert.deepEqual(f.events,[[0x68c,target],[0x3d0]]);
});
test('Pet+68c 4f4270 forwards a look request through +dc(1,target,0,2500,1)',()=>{
 const f=fixture(),target={};f.api.invoke(f.actor,table,0x68c,target);assert.deepEqual(f.events,[[0xdc,1,target,0,2500,1]]);
});
test('Pet+544 528820 clamps an offscreen pet point inside the 50-pixel inset and skips +47c when visible',()=>{
 const run=(rect,paused=0)=>{const f=fixture(),out={field0:-1,field4:-1},calls=[];Object.assign(f.shell,{field2ac:0,field2b0:0,field2b4:640,field2b8:480});
  f.world.invokeUnknownNativePetLocomotionVirtual=(a,t,s,...args)=>{calls.push(s);if(s===0x328)Object.assign(args[0],rect);if(s===0x47c)return paused;if(s===0x318)return{field0:300,field4:200};};
  return{result:f.api.invoke(f.actor,table,0x544,out),out,calls};};
 let r=run({field0:100,field4:100,field8:200,fieldc:200});assert.deepEqual([r.result,r.calls],[0,[0x328]]);assert.deepEqual(r.out,{field0:-1,field4:-1});
 r=run({field0:600,field4:100,field8:700,fieldc:200});assert.deepEqual([r.result,r.calls,r.out],[1,[0x328,0x47c,0x318],{field0:570,field4:200}]);
 r=run({field0:-80,field4:440,field8:20,fieldc:500});assert.deepEqual([r.result,r.out],[1,{field0:70,field4:410}]);
 r=run({field0:100,field4:-60,field8:200,fieldc:10});assert.deepEqual([r.result,r.out],[1,{field0:300,field4:70}]);
 r=run({field0:600,field4:100,field8:700,fieldc:200},0x100);assert.deepEqual([r.result,r.calls],[1,[0x328,0x47c,0x318]]);
 r=run({field0:600,field4:100,field8:700,fieldc:200},1);assert.deepEqual([r.result,r.calls,r.out],[0,[0x328,0x47c],{field0:-1,field4:-1}]);
});

// DoLocomoteHeadTracking 5299e0 (529a3f): a pet carrying a sprite (+3ef4) calls +68c(0), a NULL
// target, so SetGaze takes its clearing branch.
test('head tracking for a carrying pet passes a NULL target to +68c',()=>{
 const f=fixture();f.actor.execution.field3ef4={};const original=f.world.invokeUnknownNativePetLocomotionVirtual;
 f.world.invokeUnknownNativePetLocomotionVirtual=(a,t,s,...args)=>s===0x414?50:original(a,t,s,...args);
 f.api.invoke(f.actor,table,0x56c,301);
 assert.deepEqual(f.events.at(-1),[0x68c,null]);
});
