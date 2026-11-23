import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalCandidateFilters} from '../../web/petz/native-goal-candidate-filters.js';
import {createNativeGoalChaseFilter} from '../../web/petz/native-goal-chase-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>heap.hostServices.allocateNativePetConstruction(n);
 const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),descriptor=createNativeHeapRecordViews(heap,alloc(0x2c)).record(0,0x2c);
 actor.execution.field0={address:0x5b88c0};actor.execution.field4900=-1;
 Object.assign(descriptor,{field0:{address:0x5be420},flag19:0,flag1a:0,flag1b:0,field20:3});
 const bytes=new Uint8Array(40),view=new DataView(bytes.buffer);for(let i=0;i<10;i++)view.setInt32(i*4,0x12340000+i,true);
 const events=[],world={getNativeGoalCandidateFilterStackBytes:n=>(assert.equal(n,40),bytes),invokeNativeGoalCandidateOwnerVirtual(p,t,slot,...args){events.push([p,t,slot,...args]);return slot===0x810?37:0;}};
 const parameters=[1,7,{field0:0},{fieldc:null},{fieldc:null},{field0:-1},{field0:-1},{field0:-1}];
 const api=createNativeGoalCandidateFilters(world),run=()=>api.invoke(descriptor,descriptor.field0,0xc,actor,...parameters);
 return{heap,actor,descriptor,bytes,view,events,world,parameters,api,run,alloc};
}
test('both actual social descriptors preserve nine config DWORDs, original owner and borrowed output/reference identities',()=>{
 for(const table of[0x5be420,0x5be2cc]){const f=fixture();f.descriptor.field0={address:table};assert.equal(f.run(),37);
 const args=f.events.at(-1);assert.deepEqual(args.slice(0,5),[f.actor,f.actor.execution.field0,0x810,3,f.actor]);
 for(let i=0;i<8;i++)assert.equal(args[5+i],f.parameters[i]);
 assert.deepEqual(args.slice(13),[0x12340001,0x12340002,1,0,0x12340005,0x12340006,1,0,2,-1]);
 assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('signed WORD and infant/child gates short circuit in native order',()=>{
 for(const stop of['word','infant','child']){const f=fixture();
 if(stop==='word')f.actor.execution.field4900=0;
 f.world.invokeNativeGoalCandidateOwnerVirtual=(_a,_t,slot)=>{f.events.push(slot);assert.notEqual(slot,0x810);return Number(slot===(stop==='infant'?0x47c:0x480));};
 assert.equal(f.run(),0);assert.deepEqual(f.events,stop==='word'?[]:stop==='infant'?[0x47c]:[0x47c,0x480]);assert.equal(f.heap.stackDiagnostics().frames,0);}
 const f=fixture();f.actor.execution.field4900=0xffff;assert.equal(f.run(),37);
});
test('age permissions are captured before child callbacks; goal ID and vtable remain live after them',()=>{
 const f=fixture(),later={address:0x1234};f.descriptor.flag1a=1;f.descriptor.flag1b=1;
 f.world.invokeNativeGoalCandidateOwnerVirtual=(actor,table,slot,...args)=>{
  if(slot===0x47c){f.descriptor.flag1a=0;f.descriptor.flag1b=0;actor.execution.field0=later;return 1;}
  assert.equal(table,later);if(slot===0x480){f.descriptor.field20=91;return 1;}
  assert.equal(slot,0x810);assert.equal(args[0],91);return 50;
 };
 assert.equal(f.run(),50);assert.equal(f.bytes[3],1);
});
test('default age gates read the actual shared PetzInfo trait at signed boundaries',()=>{
 for(const age of[-1,0,5,6,11,12]){const f=fixture();delete f.world.invokeNativeGoalCandidateOwnerVirtual;
 const raw=f.alloc(9*0x2c),traits=nativePetzInfoTraits(raw);traits[8].field0={address:0x5a95bc};traits[8].field4=age;f.actor.execution.field4b64={field9b0:{field0:raw}};
 let calls=0;f.parameters[0]=0;f.world.getShell=()=>{calls++;return{field30:null};};
 assert.equal(f.run(),0);assert.equal(calls,age>=0&&age<12?0:1);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('reference cast preserves original argument and cast receiver; native failures unwind scratch',()=>{
 const f=fixture(),original={execution:{field0:{address:0x1234}}};
 f.world.castNativeGoalCandidateOwnerToPet=(...args)=>{assert.deepEqual(args,[original,0,0x649510,0x6477a0,1]);return f.actor;};
 assert.equal(f.api.invoke(f.descriptor,f.descriptor.field0,0xc,original,...f.parameters),37);
 assert.equal(f.events.at(-1)[0],f.actor);assert.equal(f.events.at(-1)[4],original);
 for(const native of[true,false]){const x=fixture(),error=Object.assign(Error('cast'),native?{nativeCode:1}:{});x.actor.execution.field0={address:0x9999};x.world.castNativeGoalCandidateOwnerToPet=()=>{throw error;};assert.throws(x.run,e=>e===error);assert.equal(x.heap.stackDiagnostics().frames,native?0:1);}
});
test('unknown descriptor tables are not silently rejected',()=>{
 const f=fixture(),table={address:0x9999};assert.throws(()=>f.api.invoke(f.descriptor,table,0xc,f.actor,...f.parameters),/invokeUnknownNativeGoalCandidateDescriptorVirtual/);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('all23 social descriptor slots pass their original distinct configurations to the shared Pet filter',()=>{
 const rows=[
  [[0x5be420,0x5be2cc],[1,0,1,0,2]],[[0x5be3f8,0x5be5ec],[2,1,2,3,0]],
  [[0x5be3d0],[2,0,2,0,1]],[[0x5be36c],[0,0,0,0,0]],[[0x5be1f0],[2,1,2,2,1]],
  [[0x5be498],[-1,0,-1,0,1]],[[0x5be54c],[1,0,1,0,1]],[[0x5be5b0,0x5be600],[2,2,2,3,0]],
  [[0x5be63c],[2,4,2,4,0]],[[0x5be6dc],[1,0,2,0,0]],[[0x5be344,0x5be308,0x5be81c,0x5be8d0],[2,1,2,2,0]],
  [[0x5be2b8,0x5be844],[0,0,0,0,0]],[[0x5be86c],[2,2,2,2,0]],[[0x5be4e8,0x5be8a8],[2,2,2,3,1]],[[0x5bea24],[0,0,1,0,0]],
 ];let count=0;
 for(const [tables,configuration]of rows)for(const table of tables){const f=fixture();count++;f.descriptor.field0={address:table};f.parameters[1]=table===0x5be498?24:7;
 f.parameters[4].fieldc=f.actor;f.actor.execution.field4b64={field5bb90:0};f.world.global66a338={execution:{field3cbc:12000}};
 const child=f.world.invokeNativeGoalCandidateOwnerVirtual;f.world.invokeNativeGoalCandidateOwnerVirtual=(...args)=>args[2]===0x14||args[2]===0x18c?1:child(...args);
 assert.equal(f.run(),table===0x5be63c?740:37);const actual=f.events.at(-1).slice(13,22);
 assert.deepEqual(actual,[0x12340001,0x12340002,configuration[0],configuration[1],0x12340005,0x12340006,...configuration.slice(2)]);
 assert.equal(f.parameters[5].field0,[0x5be36c,0x5bea24].includes(table)?1:-1);assert.equal(f.heap.stackDiagnostics().frames,0);
 }assert.equal(count,23);
});
test('greeting rejects out-of-range priorities before reference cast; fight and wrestle reject them after species checks',()=>{
 for(const priority of[-1,23,24,37,38]){
  const f=fixture();f.descriptor.field0={address:0x5be498};f.parameters[1]=priority;
  f.actor.execution.field0={address:0x9999};let casts=0;f.world.castNativeGoalCandidateOwnerToPet=()=>{casts++;return f.actor;};
  assert.equal(f.run(),priority>=24&&priority<=37?37:0);assert.equal(casts,priority>=24&&priority<=37?1:0);
  for(const table of[0x5be36c,0x5bea24]){const g=fixture();g.descriptor.field0={address:table};g.parameters[1]=priority;g.parameters[4].fieldc=g.actor;
   const child=g.world.invokeNativeGoalCandidateOwnerVirtual;g.world.invokeNativeGoalCandidateOwnerVirtual=(...args)=>args[2]===0x14?1:child(...args);
   const rejected=priority>=24&&priority<=37;assert.equal(g.run(),rejected?0:37);assert.equal(g.parameters[5].field0,rejected?-1:1);
  }
 }
});
test('fight/wrestle output writes precede live descriptor ID; configuration stores preserve native alias order',()=>{
 for(const table of[0x5be36c,0x5bea24]){const f=fixture();f.descriptor.field0={address:table};f.parameters[4].fieldc=f.actor;
  const child=f.world.invokeNativeGoalCandidateOwnerVirtual;f.world.invokeNativeGoalCandidateOwnerVirtual=(...args)=>args[2]===0x14?1:child(...args);
  Object.defineProperty(f.parameters[5],'field0',{set(value){assert.equal(value,1);f.descriptor.field20=88;f.view.setInt32(12,123,true);}});
  assert.equal(f.run(),37);const args=f.events.at(-1);assert.equal(args[3],88);assert.equal(args[15],table===0x5be36c?123:0);
 }
});
test('mating retains cursor/gestation/marker/infant/species gates and wrapped result multiplication',()=>{
 for(const blocked of['cursor','gestation','marker','infant','species','none','nullGenome']){const f=fixture();f.descriptor.field0={address:0x5be63c};f.descriptor.flag19=1;
 f.world.global66a338={execution:{field3cbc:blocked==='cursor'?12001:12000}};f.actor.execution.field4b64={field5bb90:blocked==='gestation'?1:blocked==='nullGenome'?null:0};if(blocked==='marker')f.actor.execution.field4900=0;
 f.world.invokeNativeGoalCandidateOwnerVirtual=(_a,_t,slot)=>{if(slot===0x930)return blocked==='infant'?1:0;if(slot===0x14||slot===0x18)return blocked==='species'?0:1;if(slot===0x810)return 0x40000001;return 0;};
 assert.equal(f.run(),blocked==='none'||blocked==='nullGenome'?20:0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('canonical species and live subtype slots drive the original cat/dog-only gates',()=>{
 const f=fixture();delete f.world.invokeNativeGoalCandidateOwnerVirtual;
 for(const api of [f.api,createNativeGoalChaseFilter(f.world)])for(const [table,cat,dog]of[[0x5b88c0,1,0],[0x5b92d8,0,1]]){f.actor.execution.field0={address:table};assert.equal(api.child(f.actor,f.actor.execution.field0,0x14),cat);assert.equal(api.child(f.actor,f.actor.execution.field0,0x18),dog);}
 f.actor.execution.field3ac8=7;assert.equal(f.api.child(f.actor,f.actor.execution.field0,0x18c,1),7);f.actor.execution.flag3e14=23;assert.equal(f.api.child(f.actor,f.actor.execution.field0,0x930),23);
});

test('social cat-only peer gate rejects canonical Cursor through original IsCat and preserves unknown RTTI',()=>{const f=fixture();delete f.world.invokeNativeGoalCandidateOwnerVirtual;const cursor={execution:{field0:NATIVE_CURSOR_TABLES.root}};assert.equal(f.api.child(cursor,NATIVE_CURSOR_TABLES.root,0x14),0);assert.throws(()=>f.api.child(cursor,{...NATIVE_CURSOR_TABLES.root},0x14),/invokeUnknownNativeGoalCandidateOwnerVirtual/);});
test('social cat-only peer gate rejects a canonical Mouse through original IsCat and IsDog and preserves unknown RTTI',()=>{const f=fixture();delete f.world.invokeNativeGoalCandidateOwnerVirtual;const mouse={execution:{field0:NATIVE_MOUSE_SPRITE_TABLES.root}};assert.equal(f.api.child(mouse,NATIVE_MOUSE_SPRITE_TABLES.root,0x14),0);assert.equal(f.api.child(mouse,NATIVE_MOUSE_SPRITE_TABLES.root,0x18),0);assert.throws(()=>f.api.child(mouse,{...NATIVE_MOUSE_SPRITE_TABLES.root},0x14),/invokeUnknownNativeGoalCandidateOwnerVirtual/);assert.throws(()=>f.api.child(mouse,NATIVE_MOUSE_SPRITE_TABLES.root,0x1c),/invokeUnknownNativeGoalCandidateOwnerVirtual/);});
// Reproduces a game stop: a cat's goal request had an Auto-Rolling Ball (AlpoSprite table rva 4530) as its second
// target; GoalCatFight::Filter 5386b0 asks that target's +14, XSprite::GetIsCatz 4b2670 in every class but the pets'.
test('cat fight filter asks a toy second target whether it is a cat and gets no (XSprite::GetIsCatz 4b2670)',()=>{
 const f=fixture();delete f.world.invokeNativeGoalCandidateOwnerVirtual;
 const raw=f.alloc(9*0x2c),traits=nativePetzInfoTraits(raw);traits[8].field0={address:0x5a95bc};traits[8].field4=12;f.actor.execution.field4b64={field9b0:{field0:raw}};
 const module={container:'Toyz/Auto-Rolling Ball.toy',sha256:'6a20731506cbcf6009b419d76918a159bf1fc8fe7f5ca40e1f4eb0cf1f116516'};
 const toyWorld={...f.heap.hostServices,nextUnixTime:()=>1,nextRandom:()=>0,getNativeNullSprite:()=>null};
 const ball=createNativeAdoptionStarterToyConstruction(toyWorld).construct(f.alloc(0x3d1c),'autoroll',module),table=ball.execution.field0;
 assert.deepEqual([table.module,table.rva],[module,0x4530]);
 f.descriptor.field0={address:0x5be36c};f.parameters[4].fieldc=ball;
 assert.equal(f.run(),0);assert.equal(f.parameters[5].field0,-1);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.equal(f.api.child(ball,table,0x14),0);assert.equal(f.api.child(ball,table,0x18),0);
 assert.equal(f.api.child({execution:{field0:{address:0x5b0e28}}},{address:0x5b0e28},0x14),0); // an EXE toy class (Milk Bottle) keeps the same body
 assert.throws(()=>f.api.child(ball,table,0x1c),/invokeUnknownNativeGoalCandidateOwnerVirtual \(slot0x1c, Toyz\/Auto-Rolling Ball\.toy:rva0x4530\)/);
 assert.throws(()=>f.api.child(ball,{module,rva:0x44fc},0x14),/invokeUnknownNativeGoalCandidateOwnerVirtual/); // its Host table is not the AlpoSprite table
 assert.throws(()=>f.api.child(ball,{module:{container:'Catz/Calico.cat',sha256:'c7f1e52fb3a67a7388667b59614c87ebb804228fddd84609f7f8f4f09a763d30'},rva:0x3b80},0x14),/invokeUnknownNativeGoalCandidateOwnerVirtual/); // an unbound breed table has its own IsCat
});
