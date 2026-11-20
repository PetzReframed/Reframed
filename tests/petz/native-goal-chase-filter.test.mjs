import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalChaseFilter} from '../../web/petz/native-goal-chase-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,heads=new Map(),events=[];
 const make=()=>{const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field4900=-1;actor.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(actor,head);return actor;},owner=make(),peer=make();
 const ref=()=>{const c=createNativeHeapRecordViews(heap,alloc(16));for(const p of[0,4,8,12])c.pointers.add(p);return constructNativeSpriteReference(c.record(0,16));};const first=ref(),second=ref();
 const world={getShell:()=>({field30:1}),global66acf8:null,getNativeGoalChaseFilterStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:a=>heads.get(a),nextRandom:()=>{events.push('random');return 0;},invokeNativeGoalCandidateOwnerVirtual:(actor,table,slot,...args)=>{events.push(slot);if(slot===0x47c||slot===0x480||slot===0x7e0)return 0;if(slot===0x7e8||slot===0x26c||slot===0x920||slot===0x818||slot===0x814)return 1;if(slot===0x2ec)return actor;if(slot===0x18c)return 1;if(slot===0x7f8)return 100;throw Error('unknown');},evaluateNativeSocialGoalRelationship530b00:(_p,value,target)=>{assert.equal(value.field4,0);assert.equal(value.field8,100);assert.equal(target.fieldc,peer);return 9;},evaluateNativeSocialGoalTrait530a80:(_p,value,trait)=>{assert.equal(value.field4,100);assert.equal(trait,2);return 40;}};
 createNativeReferenceLink(world).assign(second,peer);const out={field0:7},v28={field0:8},descriptor={flag19:0,flag1a:0,flag1b:0},api=createNativeGoalChaseFilter(world);return{heap,owner,peer,heads,world,first,second,out,v28,events,run:(mode=0,priority=35)=>api.filter(descriptor,owner,mode,priority,out,first,second,v28,{},{} )};}
test('mode1 rejects after age callbacks without material scratch/readiness calls',()=>{const f=fixture();delete f.world.getNativeGoalChaseFilterStackBytes;assert.equal(f.run(1),0);assert.deepEqual(f.events,[0x47c,0x480]);assert.equal(f.out.field0,7);});
test('paired chase preserves references, no RNG for priority35 dog and score carries relationship contribution',()=>{const f=fixture(),before=f.heads.get(f.peer).field4;assert.equal(f.run(),430);assert.equal(f.out.field0,98);assert.equal(f.v28.field0,0);assert.equal(f.heads.get(f.peer).field4,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.ok(!f.events.includes('random'));});
test('unpaired config preserves uninitialized DWORDs and calls pair filter after first ref assignment',()=>{const f=fixture(),original=f.world.invokeNativeGoalCandidateOwnerVirtual;f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s,...args)=>{if(s===0x920)return 0;if(s===0x818){assert.deepEqual(args.slice(0,9),[-1515870811,-1515870811,0,0,-1515870811,-1515870811,0,0,0]);assert.equal(args[9],f.heap.token(f.owner)&0xffffff00);return 1;}if(s===0x814){assert.equal(args[0],f.second);assert.equal(args[10],1);assert.equal(f.first.fieldc,null);return 1;}return original(a,t,s,...args);};assert.equal(f.run(0,19),430);assert.equal(f.v28.field0,1);assert.equal(f.events.filter(x=>x==='random').length,1);});
test('readiness818 precedes invalid priority rejection and no output mutations occur',()=>{const f=fixture();assert.equal(f.run(0,99),0);assert.ok(f.events.includes(0x818));assert.equal(f.out.field0,7);assert.equal(f.v28.field0,8);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native relationship failure unlinks both active refs without destroying caller ownership',()=>{const f=fixture(),before=f.heads.get(f.peer).field4;f.world.evaluateNativeSocialGoalRelationship530b00=()=>{throw Object.assign(Error('native relationship'),{nativeCode:2});};assert.throws(()=>f.run(),/native relationship/);assert.equal(f.heads.get(f.peer).field4,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.out.field0,7);});

test('pair filter rereads config from the same scratch changed by earlier readiness callback',()=>{const f=fixture(),bytes=new Uint8Array(104).fill(0xa5),original=f.world.invokeNativeGoalCandidateOwnerVirtual;f.world.getNativeGoalChaseFilterStackBytes=()=>bytes;f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s,...args)=>{if(s===0x920)return 0;if(s===0x818){new DataView(bytes.buffer).setInt32(44,17,true);return 1;}if(s===0x814){assert.equal(args[3],17);return 0;}return original(a,t,s,...args);};assert.equal(f.run(),0);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('chase rejects Brush physical-holder flag through canonical original240 and preserves unknown identity',()=>{const table=nativeFamilyRoomToyTables(NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Blue Dog Brush.toy')).root,api=createNativeGoalChaseFilter({}),actor={execution:{field0:table}};assert.equal(api.child(actor,table,0x240),0);assert.throws(()=>api.child(actor,{...table},0x240),/invokeUnknownNativeGoalCandidateOwnerVirtual/);});


test('basket candidate child rejects all five constructed Family toys through their original240 body',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},construct=createNativeFamilyRoomToyConstruction(world),api=createNativeGoalChaseFilter(world);
 for(const row of NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.slice(0,6).filter(r=>!r.container.includes('Picture Frame'))){
  const actor=construct.construct(world.allocateNativePetConstruction(row.container.includes('Clock')?0x3cac:0x3c74),row),table=actor.execution.field0,before=heap.diagnostics();
  assert.equal(api.child(actor,table,0x240),0);assert.deepEqual(heap.diagnostics(),before);assert.equal(heap.stackDiagnostics().frames,0);
  assert.throws(()=>api.child(actor,{...table},0x240),/invokeUnknownNativeGoalCandidateOwnerVirtual/);
  world.invokeNativeGoalCandidateOwnerVirtual=(a,t,slot)=>{assert.equal(a,actor);assert.equal(t,table);assert.equal(slot,0x240);return 0x101;};assert.equal(api.child(actor,table,0x240),0x101);delete world.invokeNativeGoalCandidateOwnerVirtual;
 }
});

test('Pet/Cat/Dog240 is false without receiver access; special identities remain explicit',()=>{
 const api=createNativeGoalChaseFilter({});for(const address of[0x5b7e28,0x5b88c0,0x5b92d8])assert.equal(api.child(null,{address},0x240),0);
 for(const address of[0x5abcd0,0x5ba5c8,0x123456])assert.throws(()=>api.child(null,{address},0x240),/invokeUnknownNativeGoalCandidateOwnerVirtual/);
});

test('all32 original breed240 bindings include B+W Shorthair and retain canonical identity',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const {readFile}=await import('node:fs/promises'),{join}=await import('node:path');
 const {NATIVE_BREED_STARTUP_EVIDENCE,createNativeBreedStartupValues}=await import('../../web/petz/native-breed-startup-values.js');
 const api=createNativeGoalChaseFilter({});let count=0;
 for(const row of NATIVE_BREED_STARTUP_EVIDENCE){const bytes=new Uint8Array(await readFile(join(process.env.PETZ_GAME_DIR,'Resource',row.name.endsWith('.cat')?'Catz':'Dogz',row.name))),startup=await createNativeBreedStartupValues({},bytes,{}),table=startup.vtable;assert.equal(api.child(null,table,0x240),0,row.name);assert.throws(()=>api.child(null,{...table},0x240),/invokeUnknownNativeGoalCandidateOwnerVirtual/);count++;}
 assert.equal(count,32);
});
test('Pet +8cc reached from the runaway alert runs 57d620: a dog pushes the layered action, a cat does nothing',()=>{
 for(const [adjective,pushes] of [[0,[[0x5b1,-1,1,0,-1]]],[1,[]]]){
  const table={address:0x5b88c0},actor={execution:{field0:table}},seen=[],pushed=[];let reads=0;
  // The first lookup is the entry into state65's real 57d620 body; its own +18c(1) and +b8 calls then go to the hook.
  const hook=(a,t,slot,...args)=>{seen.push(slot);assert.equal(a,actor);if(slot===0x18c){assert.deepEqual(args,[1]);return adjective;}if(slot===0xb8){pushed.push(args);return;}throw Error('unexpected '+slot);};
  const world={get invokeNativeState65Virtual(){return reads++===0?undefined:hook;}};
  assert.equal(createNativeGoalChaseFilter(world).child(actor,table,0x8cc,0x5b1,1,0),undefined);
  assert.deepEqual(seen,adjective?[0x18c]:[0x18c,0xb8]);assert.deepEqual(pushed,pushes);
 }
});
test('picture-frame240 is the imported Alpo4b2670 false for all five original frames',async()=>{
 const {NATIVE_PICTURE_FRAME_MODULES,nativePictureFrameTables}=await import('../../web/petz/native-family-room-picture-frame.js');
 const api=createNativeGoalChaseFilter({});let count=0;
 for(const [container,{sha256}]of Object.entries(NATIVE_PICTURE_FRAME_MODULES)){const tables=nativePictureFrameTables(Object.freeze({container,sha256}));assert.equal(api.child(null,tables.root,0x240),0,container);assert.throws(()=>api.child(null,{...tables.root},0x240),/invokeUnknownNativeGoalCandidateOwnerVirtual/);count++;}
 assert.equal(count,5);
});
test('watchObject pet +364 runs IsSpriteAboveHorizon1 4b5e80 for every pet table: a null target is false',()=>{
 const api=createNativeGoalChaseFilter({});for(const address of[0x5b7e28,0x5b88c0,0x5b92d8]){const table={address};assert.equal(api.child({execution:{field0:table}},table,0x364,null),0);assert.equal(api.child({execution:{field0:table}},table,0x364,0),0);}
 assert.throws(()=>api.child(null,{address:0x123456},0x364,null),/invokeUnknownNativeGoalCandidateOwnerVirtual/);
});
test('Enchanted and Haunted Box240 is the imported IsBasketLike 4b2670 false',async()=>{
 const {nativeEnchantedBoxTables}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
 const api=createNativeGoalChaseFilter({});
 for(const container of['Toyz/Enchanted Box.toy','Toyz/Haunted Box.toy']){const {sha256}=NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY.find(r=>r.container===container),table=nativeEnchantedBoxTables(Object.freeze({container,sha256})).root;assert.equal(api.child(null,table,0x240),0,container);}
});
