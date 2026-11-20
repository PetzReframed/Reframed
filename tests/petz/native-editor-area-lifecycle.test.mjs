import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeEditorAreaLifecycle} from '../../web/petz/native-editor-area-lifecycle.js';
import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeApplicationStorage} from '../../web/petz/native-application-construction.js';
import {createNativeEditorOutline} from '../../web/petz/native-editor-outline.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';

const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeEditorAreaDistributeStackBytes:n=>new Uint8Array(n).fill(0xa5)},allocate=world.allocateNativePetConstruction;
 const area=createNativeAreaStorage(heap,allocate(0x102c),'editor');area.field0=nativeEditorAreaTables(module).root;
 const lair={execution:{field3430:{field0:{host:true}}}},second={execution:{field3430:{field0:{second:true}}}},mice=[1,2].map(id=>({id,execution:{field0:NATIVE_MOUSE_SPRITE_TABLES.root,flag1c8:0}})),excluded={execution:{field0:NATIVE_MOUSE_SPRITE_TABLES.root,flag1c8:1}},pet={execution:{field0:{address:0x5b88c0},flag1c8:0}};
 area.field680=allocate(8);area.field684=2;heap.writePointer(area.field680,0,lair);heap.writePointer(area.field680,4,second);
 const actors=[mice[0],excluded,null,pet,mice[1]],manager={field4c:allocate(actors.length*4),field50:actors.length};actors.forEach((a,i)=>heap.writePointer(manager.field4c,i*4,a));world.global66a810=manager;
 world.nextRandom=()=>assert.fail('Editor never chooses a random Lair');
 const events=[];world.invokeNativeEditorLifecycleVirtual=(host,table,slot,child,index)=>{assert.equal(table,host.field0);assert.equal(slot,0x14);assert.equal(index,0);events.push([host,child.id]);};
 return{heap,world,area,lair,second,mice,manager,events,api:createNativeEditorAreaLifecycle(world)};
}

test('Editor sends screened live mice to the first Lair in registry order without RNG and retires its real automatic owners',()=>{
 const f=fixture(),baseline=f.heap.diagnostics().heapAllocations;
 f.api.distribute(f.area);assert.deepEqual(f.events,[[f.lair.execution.field3430,1],[f.lair.execution.field3430,2]]);
 assert.equal(f.heap.diagnostics().heapAllocations,baseline);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('Editor retains the screened snapshot while reloading the first Lair before each child callback',()=>{
 const f=fixture(),invoke=f.world.invokeNativeEditorLifecycleVirtual;
 f.world.invokeNativeEditorLifecycleVirtual=(...args)=>{assert.equal(f.heap.stackDiagnostics().bytes,0x1c);invoke(...args);f.manager.field50=0;f.heap.writePointer(f.area.field680,0,f.second);};
 f.api.distribute(f.area);assert.deepEqual(f.events,[[f.lair.execution.field3430,1],[f.second.execution.field3430,2]]);
});

test('no Lairs performs no allocation; a null first Lair does not fall back to another host',()=>{
 const f=fixture();f.area.field684=0;f.world.allocateNativePetConstruction=()=>assert.fail('no host requires no snapshot');f.api.distribute(f.area);assert.deepEqual(f.events,[]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 const g=fixture();g.heap.writePointer(g.area.field680,0,null);g.api.distribute(g.area);assert.deepEqual(g.events,[]);assert.deepEqual(g.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('native allocation, predicate and host failures release only the temporary snapshot and Match',()=>{
 for(const phase of['empty-allocation','reserve','predicate','host']){
  const f=fixture(),baseline=f.heap.diagnostics().heapAllocations,allocate=f.world.allocateNativePetConstruction,error={code:0};let allocations=0;
  f.world.getRawMemoryErrorState=()=>error;f.world.reportRawMemoryDiagnostic=()=>{};
  f.world.allocateNativePetConstruction=n=>{allocations++;return phase==='empty-allocation'&&allocations===1||phase==='reserve'&&allocations===2?null:allocate(n);};
  if(phase==='predicate'){f.mice[0].execution.field0={unknown:true};f.world.invokeNativeSceneCandidateActorVirtual=()=>{throw Object.assign(Error('predicate'),{nativeCode:8});};}
  if(phase==='host')f.world.invokeNativeEditorLifecycleVirtual=()=>{throw Object.assign(Error('host'),{nativeCode:8});};
  assert.throws(()=>f.api.distribute(f.area),{nativeCode:['empty-allocation','reserve'].includes(phase)?1:8});
  assert.equal(f.heap.diagnostics().heapAllocations,baseline,phase);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
  assert.equal(f.heap.readPointer(f.area.field680,0),f.lair);
 }
});

function entryFixture(mode=0){
 const f=fixture(),{heap,world,area,events}=f,allocate=world.allocateNativePetConstruction;
 delete world.invokeNativeEditorLifecycleVirtual;heap.writePointer(area,0xcf0,null);heap.writePointer(area,0xf24,null);area.fieldc28=null;area.fielddd4=mode;
 const application=createNativeApplicationStorage(allocate(0x48));application.field0=allocate(1);application.field4=0;application.field8=0;world.global6587c0=application;
 const shell={flag2e:0,flag2d:1};Object.assign(world,{getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>null,global66a094:null,
  getNativeEditorAreaTemporaryStackBytes:n=>new Uint8Array(n).fill(0x7d),getNativeEditorOutlineStackBytes:(_actor,n)=>new Uint8Array(n).fill(0x7d),
  mapNativeLoadInfoId:n=>n,getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:4000}),nextRandom:()=>0,
  initializeNativeSurfacePlatform43d970:(surface,...args)=>{assert.equal(heap.token(heap.readPointer(area,0xf24)),heap.token(surface));assert.deepEqual(args,[0,1,1]);events.push('surface');},
  registerNativeEditorHorizon:actor=>{assert.equal(actor.execution.field3694,4000);assert.equal(heap.readPointer(area,0xcf0),null);events.push('register');},
  unregisterNativeEditorHorizon:()=>events.push('unregister'),
  restoreNativeEditorState1000cba0:()=>{events.push('restore');area.fielddd4=19;},
  updateNativeEditorSelection10011680:()=>{assert.equal(area.fielddd4,0);events.push('selection');},
  restoreNativeEditorObjectState1000c980:()=>events.push('objects'),
  showNativeEditorPage1000ff00:(_area,mode)=>events.push(['page',mode]),
  updateNativeEditorBackdrop1000f300:(_area,flag)=>events.push(['backdrop',flag]),
  loadNativeEditorScene100101a0:(_area,flag)=>events.push(['custom',flag])});
 return{...f,application,shell,surface:()=>{const v=createNativeHeapRecordViews(heap,heap.owner(heap.readPointer(area,0xf24)));v.pointers.add(0);return v.record(0,0xac);},horizon:()=>createNativeActorStorage(heap,heap.owner(heap.readPointer(area,0xcf0)),'alpo')};
}

test('Editor temporary entry owns actual DrawPort and Horizon, publishes at native points and orders later phases',()=>{
 const f=entryFixture();f.api.initializeTemporary(f.area);
 assert.deepEqual(f.events,['surface','register','unregister','restore','selection','objects',['page',0],['backdrop',1]]);
 assert.equal(f.shell.flag2e,1);assert.equal(f.application.field4,1);
 assert.equal(f.heap.token(f.heap.readPointer(f.application.field0,0)),f.heap.token(f.heap.bytes(f.area,0xdc0,4)));
 const surface=f.surface(),horizon=f.horizon();
 assert.equal(surface.field0,nativeEditorAreaTables(module).drawPort);assert.deepEqual([surface.field14,surface.field18,surface.field8],[500,500,24]);
 assert.deepEqual([horizon.execution.field3692,horizon.execution.field3694],[209,4000]);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 createNativeActorDeletion(f.world).invoke(surface,surface.field0,0,1);createNativeActorDeletion(f.world).invoke(horizon,horizon.execution.field0,0,1);
});

// Soak finding: leaving the Editor with pets out deletes the Horizon, and AlpoSprite destruction names it in each pet's
// event (+790) through sprite references that read it back by pointer. The published +cf0 pointer and a reference to it
// must resolve to the Horizon sprite (its +130 virtual-base pointer), not to its bare allocation.
test('the published Horizon pointer resolves to the Horizon sprite with its +130 virtual base',()=>{
 const f=entryFixture();f.api.initializeTemporary(f.area);const p=f.heap.readPointer(f.area,0xcf0);
 assert.ok(p.execution,'the Horizon sprite, not its raw allocation');assert.equal(typeof p.field130,'object');assert.equal(p.field130.field4,0x3b90);
 const links=createNativeReferenceLink({...f.world,resolveReferenceLinkHead:(x,o)=>x.execution[`field${o.toString(16)}`]}),ref=constructNativeSpriteReference({});links.assign(ref,p);assert.equal(ref.fieldc,p);
});
test('custom scene entry skips the drawing port/listener and preserves custom-load, backdrop, object order',()=>{
 const f=entryFixture(22),initialVector=f.application.field0;f.api.initializeTemporary(f.area);
 assert.deepEqual(f.events,['register','unregister',['custom',0],['backdrop',1],'objects']);assert.equal(f.shell.flag2e,0);
 assert.equal(f.application.field0,initialVector);assert.equal(f.application.field4,0);assert.equal(f.heap.readPointer(f.area,0xf24),null);
 const horizon=f.heap.readPointer(f.area,0xcf0);f.events.length=0;f.api.initializeTemporary(f.area);
 assert.equal(f.heap.readPointer(f.area,0xcf0),horizon);assert.deepEqual(f.events,[['custom',0],['backdrop',1],'objects']);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('temporary entry deduplicates the actual listener pointer and reuses an existing Horizon',()=>{
 const f=entryFixture(),listener=f.heap.bytes(f.area,0xdc0,4),raw=f.world.allocateNativePetConstruction(8);
 f.world.freeNativePetConstruction(f.application.field0);f.application.field0=raw;f.application.field4=1;f.application.field8=2;f.heap.writePointer(raw,0,listener);
 const horizon=createNativeEditorOutline(f.world).construct(f.world.allocateNativePetConstruction(0x3ccc),module,f.area);f.heap.writePointer(f.area,0xcf0,horizon);
 f.api.initializeTemporary(f.area);assert.equal(f.application.field0,raw);assert.equal(f.application.field4,1);assert.equal(f.events.includes('register'),false);
});

test('entry uses real Horizon selection and empty object-state restore with shared owner pointers',()=>{
 const f=entryFixture();delete f.world.updateNativeEditorSelection10011680;delete f.world.restoreNativeEditorObjectState1000c980;
 for(const offset of[0xcf4,0xd00,0xd0c,0xd18,0xd24,0xd30])f.area[`field${(offset+4).toString(16)}`]=0;
 f.world.getNativeEditorObjectStateStackBytes=(_area,n)=>new Uint8Array(n).fill(0x7d);
 f.api.initializeTemporary(f.area);
 assert.equal(f.heap.token(f.area.fieldcf0),f.heap.token(f.horizon()));assert.equal(f.heap.token(f.area.fieldf24),f.heap.token(f.surface()));
 assert.deepEqual(f.events,['surface','register','unregister','restore',['page',0],['backdrop',1]]);
 assert.equal(f.horizon().execution.field3b64,null);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('temporary entry frees only unfinished constructor storage and preserves published owners on native errors',()=>{
 for(const phase of['surface-constructor','surface-init','horizon-constructor','horizon-init','restore']){
  const f=entryFixture(),error=Object.assign(Error(phase),{nativeCode:9}),released=[],free=f.world.freeNativePetConstruction;let receiver;
  f.world.freeNativePetConstruction=p=>{released.push(p);free(p);};
  if(phase==='surface-constructor')f.world.constructNativeEditorDrawPort=p=>{receiver=p;throw error;};
  if(phase==='surface-init')f.world.initializeNativeEditorDrawPort=()=>{throw error;};
  if(phase==='horizon-constructor')f.world.constructNativeEditorHorizon=p=>{receiver=p;throw error;};
  if(phase==='horizon-init')f.world.invokeNativeEditorLifecycleVirtual=(actor,_table,slot)=>{assert.equal(slot,0x314);receiver=actor;throw error;};
  if(phase==='restore')f.world.restoreNativeEditorState1000cba0=()=>{throw error;};
  assert.throws(()=>f.api.initializeTemporary(f.area),e=>e===error);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
  if(phase.endsWith('constructor'))assert.ok(released.includes(receiver));
  const surface=f.heap.readPointer(f.area,0xf24);assert.equal(surface!==null,phase!=='surface-constructor');
  if(phase==='horizon-init'){assert.equal(f.heap.readPointer(f.area,0xcf0),null);assert.equal(f.heap.bytes(receiver).length,0x3ccc);}
  if(phase==='restore')assert.ok(f.heap.readPointer(f.area,0xcf0));
 }
});

test('Editor default first-Lair admission moves each Mouse from its previous parent and centers once',async()=>{
 const {createNativeFamilyRoomLair}=await import('../../web/petz/native-family-room-lair.js'),{createNativeMouseSpriteConstruction}=await import('../../web/petz/native-mouse-sprite-construction.js');
 const f=fixture(),{heap,world,area,manager}=f,alloc=world.allocateNativePetConstruction;delete world.invokeNativeEditorLifecycleVirtual;
 const lairs=[0,1].map(i=>{const raw=alloc(0x3c6c);raw.fill(0);const a=createNativeFamilyRoomLair(world).construct(raw);Object.assign(a.execution,{field140:100+i*200,field144:50,field148:200+i*200,field14c:150});Object.assign(a.execution.field3430,{flag8:1,flag109:0,field10c:3});return a;});
 const raw=alloc(0x3dd4);raw.fill(0);const mouse=createNativeMouseSpriteConstruction(world).construct(raw);Object.assign(mouse.execution,{field140:0,field144:0,field148:10,field14c:20});
 world.resolveReferenceLinkHead=(actor,offset)=>actor.execution[`field${offset.toString(16)}`];world.castNativeDrawPointAlpo=host=>{const a=lairs.find(a=>a.execution.field3430===host);assert.ok(a);return a;};
 const shell={flag2d:1,field288:0,field28c:0,field290:768,field294:1024};world.getShlGlobals=()=>shell;world.getShell=()=>shell;world.getNativeRegionAddStackBytes=n=>new Uint8Array(n);
 manager.field4={fieldc:area};manager.field5c=0;manager.field50=1;heap.writePointer(manager.field4c,0,mouse);
 let centers=0;world.invokeNativeLairPhaseVirtual=(a,t,slot,out)=>{assert.equal(slot,0x34);centers++;out.field0=(a.execution.field140+a.execution.field148)/2;out.field4=100;return out;};
 const rows=a=>Array.from({length:a.execution.field3430.field114},(_,i)=>heap.readPointer(a.execution.field3430.field110,i*4)).filter(Boolean).map(a=>heap.token(a));
 for(const choice of[0,1,1,0]){heap.writePointer(area.field680,0,lairs[choice]);const before=centers;f.api.distribute(area);assert.deepEqual(rows(lairs[choice]),[heap.token(mouse)]);assert.deepEqual(rows(lairs[1-choice]),[]);assert.equal(mouse.execution.field3b64,lairs[choice].execution.field3430);assert.equal(centers,before+1);assert.deepEqual([mouse.execution.field140,mouse.execution.field144,mouse.execution.field148,mouse.execution.field14c],[145+choice*200,90,155+choice*200,110]);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});}
});
