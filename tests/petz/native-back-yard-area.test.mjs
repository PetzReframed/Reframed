import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import {createNativeBackYardConstruction,nativeBackYardTables,NATIVE_BACK_YARD_MODULE_SHA256,isNativeBackYardAreaTable}from'../../web/petz/native-back-yard-construction.js';
import {createNativeBackYardInitialization,NATIVE_BACK_YARD_LEDGES,NATIVE_BACK_YARD_LAIRS,NATIVE_BACK_YARD_REGIONS}from'../../web/petz/native-back-yard-initialization.js';
import {createNativeBackYardLifecycle,NATIVE_BACK_YARD_HOST_ARGUMENTS}from'../../web/petz/native-back-yard-lifecycle.js';
import {isNativeSceneAreaTable,nativeSceneOfAreaTable,nativeSceneExtendsWorldTop}from'../../web/petz/native-scene-area-tables.js';
import {createNativeSceneAreaVirtuals,nativeSceneAreaOverrides}from'../../web/petz/native-scene-area-virtuals.js';
import {constructNativeSpriteReference,createNativeReferenceLink,isNativeModuleReleasingReferenceTable}from'../../web/petz/native-reference-link.js';
import {isNativeUtilitySpriteTable}from'../../web/petz/native-utility-sprite-tables.js';
import {runNativeSynchronousTask}from'../../web/petz/native-runtime-continuation.js';
import {createNativeActorStorage}from'../../web/petz/native-actor-storage.js';
import {nativeGenomeValues}from'../../web/petz/native-genome-startup.js';
import {createNativePetUtilitySprites}from'../../web/petz/native-pet-utility-sprites.js';
import {nativePetzInfoTraits}from'../../web/petz/native-petz-info-storage.js';
// Back Yard.env Area_BackYard: constructor 10001960, GetSprite 10003bb0, RealInitArea
// 100029e0, SetAdjRegion 10002730, RunUpdate 10001b00, MakeHostCharacter 10003970,
// PatchDownloadedScripts 100037a0.
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),getNativeBackYardInitializationStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeBackYardLifecycleStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeBackYardPropsStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeHostCharacterStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},module={container:'Area/Back Yard.env',sha256:NATIVE_BACK_YARD_MODULE_SHA256};
 return{heap,world,module,construct:()=>createNativeBackYardConstruction(world).construct(world.allocateNativePetConstruction(0xd00),module),api:createNativeBackYardInitialization(world)};}
function shellAt(f,tick){const bytes=f.heap.registerStaticStorage(new Uint8Array(0x800));Object.defineProperty(bytes,'field368',{get:()=>tick.value});bytes.field278=0;bytes.field2ac=0;bytes.field2b0=0;bytes.field2b4=1024;bytes.field2b8=768;return bytes;}
test('Back Yard constructs the DownloadArea with its tables, weather and night flags and the host smart pointer',()=>{const f=fixture(),area=f.construct(),t=nativeBackYardTables(f.module);
 assert.equal(area.field0,t.root);assert.equal(area.fieldae8.field0,t.download);assert.equal(area.fieldc18.field0,t.banner);assert.equal(area.field4,t.vb);assert.equal(area.fieldcf4.field0,t.head);
 for(const k of['flag694','flag6a9','flag9bc','flag9bd'])assert.equal(area[k],1,k);for(const o of[0xc6c,0xc70,0xc74,0xc78])assert.equal(area['field'+o.toString(16)],null);
 const link=area.fieldcb8;assert.equal(link.field0,t.hostLink);assert.equal(link.field4,link);assert.equal(link.fieldc,null);assert.ok(isNativeModuleReleasingReferenceTable(t.hostLink));
 assert.ok(isNativeBackYardAreaTable(t.root)&&isNativeSceneAreaTable(t.root)&&nativeSceneExtendsWorldTop(t.root));assert.equal(nativeSceneOfAreaTable(t.root),'backYard');assert.ok(isNativeUtilitySpriteTable(t.util));});
test('Back Yard module identity is verified and GetSprite answers the secondary XDownload for 1..4',()=>{const f=fixture(),library={};assert.throws(()=>nativeBackYardTables({container:'Area/Back Yard.env',sha256:'0'.repeat(64)}),/verified original module/);
 assert.equal(f.api.getSprite(f.module,{field308:5},library),null);for(const field308 of[1,2,3,4]){const out=f.api.getSprite(f.module,{field308},library);assert.equal(out.field0,nativeBackYardTables(f.module).secondary);assert.equal(out.field4,library);}});
test('Back Yard slots: the module overrides, +cc false, +e4 false, +e8 true, and the castle host arguments',()=>{const f=fixture(),t=nativeBackYardTables(f.module),area=f.construct();
 for(const slot of[0x8,0x1c,0x30,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x11c,0x138,0x13c])assert.ok(nativeSceneAreaOverrides(t.root,slot));for(const slot of[0x0,0x14,0x20,0x70,0x74,0x78,0x84,0x134,0x120])assert.ok(!nativeSceneAreaOverrides(t.root,slot));
 const v=createNativeSceneAreaVirtuals(f.world);assert.equal(v.flags(t.root,0xe4),0);assert.equal(v.flags(t.root,0xe8),1);assert.equal(v.invoke(area,t.root,0xcc),0);
 assert.deepEqual(NATIVE_BACK_YARD_HOST_ARGUMENTS,['\\Art\\Sprites\\Area\\BackYard\\',0x3fc,'pg-FantCasthost.lnz','BEvent_Dog_pg_fantcasthost.txt','FantasyCastle DogHostInfo Key',0,0x3fd,'bn-FantCasthost.lnz','BEvent_Cat_bn_fantcasthost.txt','FantasyCastle CatHostInfo Key',0]);
 assert.equal(NATIVE_BACK_YARD_LEDGES.length,2);assert.equal(NATIVE_BACK_YARD_LAIRS.length,2);assert.equal(NATIVE_BACK_YARD_REGIONS.length,14);});
test('Back Yard RunUpdate draws nothing off the twentieth tick and asks for a host only past tick 50 with none held',()=>{const f=fixture(),area=f.construct(),tick={value:41};const shell=shellAt(f,tick);f.world.getShlGlobals=()=>shell;f.world.nextRandom=()=>{throw Error('unexpected draw');};
 f.world.runNativeBackYardBaseAreaUpdateTask=()=>undefined;let hosts=0;const life=createNativeBackYardLifecycle({...f.world,invokeNativeBackYardLifecycleVirtual:(a,t,slot)=>{if(slot===0x138)hosts++;}});
 runNativeSynchronousTask(life.runUpdateTask(area,()=>{}));assert.equal(hosts,0);assert.equal(shell[1],0);});
test('the Petz 4 Back Yard requests a visitor on the normal arrival tick while its host slot is empty',()=>{
 const f=fixture(),tick={value:40},shell=shellAt(f,tick),requests=[];
 Object.assign(f.world,{restoredRoomSet:{'Back Yard':{}},getShlGlobals:()=>shell,nextRandom:()=>396,
  runNativeBackYardBaseAreaUpdateTask:()=>{},invokeNativeBackYardLifecycleVirtual:(_area,_table,slot)=>requests.push([tick.value,slot])});
 const yard=f.construct(),life=createNativeBackYardLifecycle(f.world);
 const update=n=>{tick.value=n;runNativeSynchronousTask(life.runUpdateTask(yard,()=>{}));};
 update(40);update(59);update(60);
 yard.fieldcb8.fieldc=f.world.allocateNativePetConstruction(16);
 update(80);
 assert.deepEqual(requests,[[60,0x138]]);
});
test('Back Yard MakeHostCharacter skips 80% of calls after a host was made this visit',()=>{const f=fixture(),area=f.construct();const draws=[79];f.world.nextRandom=()=>draws.shift()*4;area.flagcc8=1;
 createNativeBackYardLifecycle(f.world).makeHost(area);assert.equal(draws.length,0);assert.equal(area.fieldcb8.fieldc,null);});
test('Back Yard PatchDownloadedScripts refuses a pet with downloaded actions before any clock read',()=>{const f=fixture(),area=f.construct();f.world.global66a820=area;f.world.timeGetTime=()=>{throw Error('no clock read expected');};
 const life=createNativeBackYardLifecycle({...f.world,getNativeBackYardLifecycleStackBytes:f.world.getNativeBackYardLifecycleStackBytes});
 const pet={execution:{field338c:1}};area.field110=null;area.field114=0;assert.equal(life.patch(area,pet,'none',0),0);});
import {createNativeBackYardBehavior,nativeBackYardBehaviorTable,isNativeBackYardBehaviorTable}from'../../web/petz/native-back-yard-behavior.js';
import {createNativeGoalCandidateFilters}from'../../web/petz/native-goal-candidate-filters.js';
// GoalDistantDogBarking Filter 100011f0: dogs only (pet adjective 1 == 1), event 13 from the
// sprite named DistantDog; every earlier gate returns 0 without a draw.
test('GoalDistantDogBarking filter is routed and rejects cats and other events before any draw',()=>{const f=fixture(),table=nativeBackYardBehaviorTable(f.module);assert.ok(isNativeBackYardBehaviorTable(table));
 const answers={0x47c:0,0x480:0,0x7e8:1},calls=[];let adjective1=0;
 const world={...f.world,nextRandom:()=>{throw Error('no draw expected');},getShlGlobals:()=>({flag2b:0,field30:1}),castNativeGoalCandidateOwnerToPet:o=>o,
  invokeNativeGoalCandidateOwnerVirtual:(a,t,slot,...args)=>{calls.push(slot);return slot===0x18c?adjective1:answers[slot];}};
 const pet={execution:{field0:{address:1},field4900:-1}},descriptor={field0:table,flag19:0,flag1a:0,flag1b:0},link={fieldc:null},out={field0:0};
 const api=createNativeBackYardBehavior(world);assert.equal(api.filter(descriptor,pet,0,13,out,link,link),0);assert.ok(calls.includes(0x18c));
 adjective1=1;assert.equal(api.filter(descriptor,pet,0,12,out,link,link),0);assert.equal(out.field0,0);
 adjective1=0;assert.equal(createNativeGoalCandidateFilters(world).invoke(descriptor,table,0xc,pet,0,13,out,link,link),0);}); //the shared candidate dispatch routes slot 0xc here

test('authored Back Yard distant-dog reaction uses the Confidence cutoff and clears stimulus links',()=>{
 const {heap,world,module}=fixture(),allocate=world.allocateNativePetConstruction;
 const pet=createNativeActorStorage(heap,allocate(0x4be4),'pet');
 const personality=allocate(24),attitudes=allocate(16),values=allocate(4*32),traits=allocate(9*44);
 Object.assign(pet.execution,{field0:{address:0x5b88c0},field4900:-1,field3ac8:1,
  field3d44:personality,field4b64:{field9b0:{field0:traits},field5bb84:attitudes}});
 heap.writePointer(personality,0x14,pet);
 heap.writePointer(attitudes,4,values);
 const physiology=nativePetzInfoTraits(traits);
 for(const [index,value] of [[0,21],[1,21],[3,49],[8,12]]){
  Object.assign(physiology[index],{field0:{address:0x5a95bc},field4:value});
 }
 const confidence=nativeGenomeValues(values,32)[3];
 Object.assign(confidence,{field0:0x5b68a0,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0});

 const distantDog=createNativePetUtilitySprites(pet,world).construct(allocate(0x3c6c),1);
 heap.bytes(distantDog,0x3696,11).set(new TextEncoder().encode('DistantDog\0'));
 const head=distantDog.execution.field3c60;
 Object.assign(world,{global66acf8:null,getShlGlobals:()=>({flag2b:0,field30:1}),
  resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`],
  getNativePersonalityTraitScoringStackBytes:n=>new Uint8Array(n)});

 const table=nativeBackYardBehaviorTable(module),descriptor={field0:table,flag19:0,flag1a:0,flag1b:0};
 const api=createNativeGoalCandidateFilters(world),links=createNativeReferenceLink(world);
 for(const [trait,roll,score] of [[75,null,0],[90,90,0],[90,89,87]]){
  const first=constructNativeSpriteReference({}),second=constructNativeSpriteReference({});
  links.assign(first,distantDog);links.assign(second,distantDog);
  confidence.field4=trait;
  let draws=0;
  world.nextRandom=()=>{assert.notEqual(roll,null);draws++;return roll<<2;};
  const out={field0:0};
  assert.equal(api.invoke(descriptor,table,0xc,pet,0,13,out,first,second),score);
  assert.equal(draws,roll===null?0:1);
  assert.equal(out.field0,98);
  assert.equal(first.fieldc,null);assert.equal(second.fieldc,null);
  assert.equal(head.field4,head);assert.equal(head.field8,head);
  assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});

import {createNativeAreaHeadDeletion}from'../../web/petz/native-area-head-deletion.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE}from'../../web/petz/native-reference-link.js';
// Back Yard.env deleting head 100043a0 -> 10001a70: 10001ab0 unlinks the host link (+cb8),
// then ~DownloadArea 4afee0, the head (+cf4) and, with bit 0, PetzDelete.
test('Back Yard deleting head unlinks the host link, runs ~DownloadArea and frees the allocation',()=>{const f=fixture(),area=f.construct(),t=nativeBackYardTables(f.module);let destroyed=0,freed=null;
 const world={...f.world,destroyNativeAreaDownload4afee0:a=>{assert.equal(a,area);assert.equal(area.fieldcb8.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);destroyed++;},freeNativePetConstruction:p=>{freed=p;}};
 createNativeAreaHeadDeletion(world).invoke(area,area.fieldcf4,t.head,8,1);assert.equal(destroyed,1);assert.equal(f.heap.owner(area),freed);});
import {createNativeLedgeDestruction}from'../../web/petz/native-ledge-destruction.js';
import {createNativeAdoptionAreaInitialization}from'../../web/petz/native-adoption-area-initialization.js';
// Back Yard.env Ledge subclass 716c +8 (10002f10): Ledge::~Ledge 4c6c00, then PetzDelete.
test('Back Yard ledges delete through the shared Ledge destructor',()=>{const f=fixture(),t=nativeBackYardTables(f.module),raw=f.world.allocateNativePetConstruction(48),rect={field0:0x28,field4:0x93,field8:0x1e0,fieldc:0x98};
 const ledge=createNativeAdoptionAreaInitialization(f.world).constructLedge(raw,rect,1,1);ledge.field0=t.ledge;let freed=[];
 createNativeLedgeDestruction({...f.world,freeNativePetConstruction:p=>freed.push(p)}).invoke(ledge,t.ledge,8,1);assert.ok(freed.includes(raw)||freed.length>=1);});
import {createNativeFamilyRoomToyConstruction}from'../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY}from'../../web/petz/native-family-room-toy-resource-inventory.js';
// RunUpdate's butterfly arrival (1000248a..100026bc): DLLNew(2, Flowers.toy, 1), then the XDownload ->
// ToySprite RTTI cast. The production page has no host cast service; the butterfly (Sprite_BFly_X1) is
// a ToySprite, so the cast returns it, as in the Arabia, Beach and Fantasy Castle lifecycles (soak 2026-11-02).
test('a Back Yard butterfly arrives without a host cast service',()=>{const f=fixture(),area=f.construct(),tick={value:40},shell=shellAt(f,tick);f.world.getShlGlobals=()=>shell;
 for(const k of['flagc7c','flagc7d','flagc88','flagc94','flagca0','flagca1'])area[k]=0;area.fieldca8=0;
 // Every ambience gate off (99), rand2(30,200), the 5% butterfly gate (0), rand2(2,3), then the edge (odd, odd, y).
 f.world.nextRandom=()=>0; const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Flowers.toy'),toy=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3cbc),module,true);
 const draws=[99,99,99,99,99,99,99,0,0,0,1,1,300];f.world.nextRandom=()=>{assert.ok(draws.length,'draw');return draws.shift()<<2;};
 const calls=[],world={...f.world,global66a820:area,global66a810:{field4:{fieldc:area},get field10(){return this.field4.fieldc;}},resolveReferenceLinkHead:(a,o)=>a.execution[`field${o.toString(16)}`],runNativeBackYardBaseAreaUpdateTask:()=>undefined,
  loadNativeBackYardToy:(type,path,index)=>{assert.deepEqual([type,Buffer.from(path).toString('latin1'),index],[2,String.raw`\Resource\Toyz\Flowers.toy`+'\0',1]);return toy;},invokeNativeBackYardToyVirtual:(a,t,slot,...args)=>{assert.equal(a,toy);calls.push([slot,...args.slice(1)]);}};
 delete world.castNativeHostToyDownload;runNativeSynchronousTask(createNativeBackYardLifecycle(world).runUpdateTask(area,()=>{}));
 assert.equal(draws.length,0);assert.deepEqual(calls,[[0x2d8,0],[0x38,1034,300]]);assert.equal(toy.execution.field3b58.fieldc,area);assert.equal(f.heap.stackDiagnostics().frames,0);});
import {createNativeHostCharacter}from'../../web/petz/native-host-character.js';
import {createNativeBunnyLooks,nativeBunnyAdoptionSeed}from'../../web/petz/native-bunny-looks.js';
import {isNativeBunnyCoatSeed}from'../../web/petz/native-bunny-coats.js';
import {createNativeArabiaConstruction,NATIVE_ARABIA_MODULE_SHA256}from'../../web/petz/native-arabia-construction.js';
import {NATIVE_ARABIA_HOST_ARGUMENTS}from'../../web/petz/native-arabia-lifecycle.js';
// The Back Yard's visiting pig and bunny (MakeHostCharacter 10003970, CreateHostCharacter 4b0e20) get their look as a
// pig or bunny the Adoption Center offers (native-adoption-pet-insertion.js): their +464 runs in the bunny looks
// service's adoption scope, where the LnZ seed a bunny's adult load draws (native-lnz-loading.js) becomes one of the
// center's coats or classic looks. This +464 asks the service, as that load asks it, what a bunny's drawn LnZ seed of
// 100 becomes at that moment (rule: 100 outside the scope), and stops. Another room's host is made outside the scope,
// and the draws before +464 are the same with the service and without it.
for(const edition of [4,5])test('Petz '+edition+' Back Yard picks either breed, respects Hosts Options and uses the Adoption Center looks',()=>{
 const f=fixture(),{heap,world}=f;
 if(edition===4)world.restoredRoomSet={'Back Yard':{}};
 const yard=f.construct(),ansi=t=>Uint8Array.from(t+'\0',c=>c.charCodeAt(0)),bn=ansi('\\ptzfiles\\cat\\bn\\bn.lnz');
 const arabia=createNativeArabiaConstruction(world).construct(world.allocateNativePetConstruction(0xcb4),{container:'Area/Arabia.env',sha256:NATIVE_ARABIA_MODULE_SHA256});
 for(const area of[yard,arabia]){area.field110=null;area.field114=0;}yard.flagcc8=0; //no pets in either scene; the Back Yard's first visit
 const rows=world.allocateNativePetConstruction(0x430*4);heap.bytes(rows).fill(0);
 [[0x3fc,'\\Resource\\Pigz\\Pig.pig'],[0x3fd,'\\Resource\\Bunnyz\\Bunny.bunny'],[0x3f5,'\\Resource\\Dogz\\Mutt.dog'],[0x3ec,'\\Resource\\Catz\\Siamese.cat']].forEach(([id,file],i)=>{const b=heap.bytes(rows,i*0x430,0x430);new DataView(b.buffer,b.byteOffset,4).setInt16(0,id,true);b.set(ansi(file),0x202);});
 const stop=Object.assign(Error('stopped after +464'),{nativeCode:1}),seen=[],text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));let draws=0,samples=[];
 Object.assign(world,{global66a598:rows,global66a59c:4,getShlGlobals:()=>({flag3f0:0,field278:2}),nextRandom:()=>{draws++;return samples.shift();},mapNativeLoadInfoId:()=>3001,initializeNativeSavedGuid46cfa0:()=>{},
  loadNativeHostCharacterPet:()=>({execution:{field0:{address:0x5b88c0},field4b64:{field9b0:{field0:Array.from({length:9},()=>({field0:{address:0x5a95bc},field1c:1,field4:0}))}}}}),
  initializeNativeBreedVariant:(_pet,info,lnz,load,mix)=>{seen.push({breed:text(info.field202),lnz,load,mix,draws,rule:world.nativeBunnyLooks?world.nativeBunnyLooks.adoptionSeed(bn,100):100});throw stop;}});
 // Two arrival draws of 340 (85 once shifted, both accepted), then the species draw: 340 gives the cat slot, 0 the dog slot.
 const make=(area,species,run)=>{world.global66a820=area;samples=[340,340,species];draws=0;assert.throws(run,e=>e===stop);assert.equal(heap.stackDiagnostics().frames,0);};
 world.nativeHostOptions={get:key=>{assert.equal(key,'backYard');return 'none';}};
 createNativeBackYardLifecycle(world).makeHost(yard);
 assert.equal(draws,0);assert.equal(yard.fieldcb8.fieldc,null);
 world.nativeHostOptions={get:()=> 'original'};
 const coat=nativeBunnyAdoptionSeed(100);assert.equal(isNativeBunnyCoatSeed(coat),true);
 for(const looks of[true,false]){
  if(looks)world.nativeBunnyLooks=createNativeBunnyLooks([{modules:[{container:'Catz/Bunny.cat',resources:[]}]}],{resources:[]});else delete world.nativeBunnyLooks;
  seen.length=0;
  make(yard,340,()=>createNativeBackYardLifecycle(world).makeHost(yard));
  make(yard,0,()=>createNativeBackYardLifecycle(world).makeHost(yard));
  make(arabia,340,()=>createNativeHostCharacter(world).create(arabia,...NATIVE_ARABIA_HOST_ARGUMENTS));
  const rule=looks?coat:100;
  assert.deepEqual(seen,[
   {breed:'\\Resource\\Bunnyz\\Bunny.bunny',lnz:'\\Art\\Sprites\\Area\\BackYard\\bn-FantCasthost.lnz',load:1,mix:0,draws:3,rule},
   {breed:'\\Resource\\Pigz\\Pig.pig',lnz:'\\Art\\Sprites\\Area\\BackYard\\pg-FantCasthost.lnz',load:1,mix:0,draws:3,rule},
   {breed:'\\Resource\\Catz\\Siamese.cat',lnz:'\\Art\\Sprites\\Area\\Arabia\\si-arabhost.lnz',load:1,mix:1,draws:3,rule:100}],looks?'with the looks service':'without it');
  if(looks)assert.equal(world.nativeBunnyLooks.adoptionSeed(bn,100),100,'the scope ends with +464, also when it fails');
 }
});
