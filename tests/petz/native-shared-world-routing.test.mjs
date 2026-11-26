import {initializeNativeBehaviorRegistryStorage,getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry} from '../../web/petz/native-behavior-registry.js';
import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeAdoptionBackgroundConstruction} from '../../web/petz/native-adoption-background-construction.js';
import {createNativeAdoptionDoor,NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {constructNativeAdoptionSprite,constructNativeAdoptionEnvironmentSprite,NATIVE_ADOPTION_SPRITE_TABLES} from '../../web/petz/native-adoption-sprite-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeSharedWorldRouting } from '../../web/petz/native-shared-world-routing.js';
import { createNativeStartupResourcesFromPayload } from '../../web/petz/native-texture-resources.js';
import { loadNativeStateNameResources } from '../../web/petz/native-state-name-resources.js';
import { createNativeGenomeStartup, nativeGenomeValues } from '../../web/petz/native-genome-startup.js';
import { createNativePetUtilitySprites } from '../../web/petz/native-pet-utility-sprites.js';
import { createNativeAreaConstruction } from '../../web/petz/native-area-construction.js';
import { constructNativeCursor } from '../../web/petz/native-cursor-construction.js';
import { NATIVE_CURSOR_TABLES } from '../../web/petz/native-cursor-construction.js';

const original = { skip: !process.env.PETZ_GAME_DIR };

test('shared stored action queues a constructed Mouse script through the registered world ABI',original,async()=>{
 const {world}=await fixture();
 const {createNativeMouseSpriteConstruction}=await import('../../web/petz/native-mouse-sprite-construction.js');
 const {nativeStackStorage,nativeStackWords}=await import('../../web/petz/native-stack-storage.js');
 const {nativeScriptActionRecords}=await import('../../web/petz/native-script-action-storage.js');
 const allocate=world.allocateNativePetConstruction,actor=createNativeMouseSpriteConstruction(world).construct(allocate(0x3dd4)),s=actor.execution;
 Object.assign(s,{field33a4:1,field3028:0,field301e:0,field301a:0,flag3015:0});
 s.field33a0=allocate(32);Object.assign(nativeScriptActionRecords(s.field33a0)[0],{field4:1,field8:0,fieldc:0,field1a:0,field1c:0});
 s.field33c4=allocate(12);nativeStackWords(s.field33c4).splice(0,3,3,70,0x40000063);
 const stack=nativeStackStorage(allocate(0xa4));stack.words=allocate(256);stack.field90=0;stack.field98=0;stack.field94=64;stack.field84=-1;actor.stackReset.activeStack=stack;
 assert.equal(world.pushStoredAction(actor,0,0,0),0);
 assert.deepEqual(stack.words.slice(0,stack.field90),[0x40000002,0,70,0x40000003,0x40000001]);
 actor.execution.field0={address:123};
 assert.throws(()=>world.pushStoredAction(actor,0,0,0),/registered actor/);
});

test('canonical Cursor initializes as nonpet100 and retains captured update identity independently of its root',()=>{
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...memory.hostServices};createNativeSharedWorldRouting(world,memory).install();
 const actor=constructNativeCursor(memory,world.allocateNativePetConstruction(0x3cdc),world),host=actor.execution.field3430;
 assert.equal(world.isAlpoInitializationPet(actor),false);assert.equal(world.getAlpoInitializationId(actor),100);world.setAdjValue(actor,0,6);assert.equal(actor.execution.field3ac4,6);
 assert.equal(world.castNativeHost(actor,host,'AlpoSprite'),actor);assert.equal(world.castNativeHost(actor,host,'Area'),null);
 actor.execution.field0={};host.field0={};actor.execution.flag3667=0;world.dispatchWorldSpriteUpdate(actor,host,0,NATIVE_CURSOR_TABLES.update);
 assert.equal(memory.stackDiagnostics().frames,0);assert.throws(()=>world.getAlpoInitializationId(actor),/registered actor/);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,0,{...NATIVE_CURSOR_TABLES.update}),/native update owner/);
});

test('shared background Host phases use canonical identity and actual embedded ownership without a pet factory',()=>{
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...memory.hostServices},routing=createNativeSharedWorldRouting(world,memory);routing.install();
 const module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'},constructor=createNativeAdoptionBackgroundConstruction(world);
 const actor=constructor.construct(world.allocateNativePetConstruction(0x3c84),module),other=constructor.construct(world.allocateNativePetConstruction(0x3c84),module),host=actor.execution.field3430,captured=host.field0;
 let reads=0;world.getShlGlobals=()=>{reads++;return {flag2da:0};};actor.execution.field0={changed:true};host.field0={changed:true};
 world.dispatchWorldSpriteUpdate(actor,host,0,captured);assert.equal(reads,1);assert.equal(memory.stackDiagnostics().frames,0);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,0,{...captured}),/native update owner|captured update table/);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(other,host,0,captured),/owner\+3430/);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,12,captured),/phase0\/4\/8/);
 const foreign=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),foreignWorld={...foreign.hostServices},foreignActor=createNativeAdoptionBackgroundConstruction(foreignWorld).construct(foreignWorld.allocateNativePetConstruction(0x3c84),module);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(foreignActor,foreignActor.execution.field3430,0,captured),/this world heap/);
});
let packets;
function originals() {
  if (packets) return packets;
  const result = spawnSync('.venv/Scripts/python.exe', ['-c',
    "import json; from server.petz.import_assets import load_project_assets; from server.petz.native_texture_resources import native_startup_resource_packet; from server.petz.native_state_name_resources import native_state_name_sources; s=load_project_assets(); ids=[next(k for k,v in s.breeds.items() if v[1].name==name) for name in ['Alley Cat.cat','Tabby.cat']]; print(json.dumps({'breeds':[native_startup_resource_packet(s,k) for k in ids],'names':native_state_name_sources(s)}))"],
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  return packets = JSON.parse(result.stdout);
}
async function fixture() {
  const memory = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const world = { ...memory.hostServices, nextUnixTime: () => 123, nextRandom: () => 0,
    getNativeNullSprite: () => null,
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    getScriptCallbackGlobals: () => ({ field4fc: -1, field278: 2 }),
    getNativeAreaConstructionScratch: () => new Uint8Array(0x34).fill(0xa5),
    getNativePetUpdateStackBytes: (_actor, size) => new Uint8Array(size).fill(0xa5),
  };
  const routing = createNativeSharedWorldRouting(world, memory);
  routing.install();
  const breeds = [];
  for (const payload of originals().breeds) {
    const provider = await createNativeStartupResourcesFromPayload({ payload, breedId: payload.breedId, moduleRegistry: routing.moduleRegistry });
    breeds.push(await routing.registerStartupProvider(provider));
  }
  const actors = breeds.map(({ factory, provider }) => factory.getSprite(new Uint8Array(0x430), provider.library));
  return { memory, world, routing, breeds, actors };
}

test('two original breeds retain canonical resources and live actor dispatch in one heap', original, async () => {
  const { memory, world, routing, breeds, actors: [alley, tabby] } = await fixture();
  assert.equal(breeds[0].provider.modules[1], breeds[1].provider.modules[1]);
  assert.equal(breeds[0].provider.modules[2], breeds[1].provider.modules[2]);
  const sharedError = { code: 0, previousCode: 0 };
  world.getRawMemoryErrorState = () => sharedError;
  assert.equal(world.getRawFrameErrorState(alley), sharedError);
  assert.equal(world.getFrameDataErrorState(tabby), sharedError);
  const generation = world.getRawFrameGenerationState();
  generation.lastBdtFileNotFoundBase = 'shared';
  assert.equal(world.getRawFrameGenerationState(tabby), generation);
  assert.equal(world.global6631c0, 'shared');
  assert.equal(world.getRawFrameNode(tabby, alley), alley);
  alley.execution.field3d44 = { name: 'first' }; tabby.execution.field3d44 = { name: 'second' };
  assert.equal(world.getPetStartupPersonality(alley).name, 'first');
  assert.equal(world.getPetStartupPersonality(tabby).name, 'second');
  world.initializePetStartupBreedValues(alley);
  assert.equal(alley.execution.field4b64.field1c, 60);
  assert.equal(world.isPersonalityRelationshipPet(alley, tabby), true);
  assert.equal(world.isPersonalityRelationshipPet(tabby, alley), true);
  const module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'};
  const background=createNativeAdoptionBackgroundConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),module);
  for(const services of [world,breeds[0].factory.hostServices]){
    assert.equal(services.isPersonalityRelationshipPet(background,background),false);
    assert.equal(services.getPersonalityRelationshipId(background),209);
    assert.equal(services.isPersonalityRelationshipPet(alley,tabby),true);
  }
  background.execution.field0={...background.execution.field0};
  assert.throws(()=>world.isPersonalityRelationshipPet(background,background),/invokeUnknownNativeGoalTargetTypes/);
  const old = alley.execution.field0;
  alley.execution.field0 = tabby.execution.field0;
  assert.equal(routing.factoryFor(alley).tables.root, breeds[1].factory.tables.root);
  world.initializePetStartupBreedValues(alley); // Tabby's actual empty body.
  alley.execution.field0 = old;
  assert.equal(memory.bytes(alley).length, breeds[0].factory.constructionEvidence.bytes);
  assert.throws(() => world.getPetStartupPersonality({ execution: alley.execution }), /world heap/);
  alley.execution.field0 = { ...old };
  assert.throws(() => world.getPetStartupPersonality(alley), /canonical breed root/);
});

test('secondary Hosts, actual Area, cursor and utility coexist without borrowed breed identity', original, async () => {
  const { memory, world, breeds, actors: [first, second] } = await fixture();
  for (const actor of [first, second]) assert.equal(world.castNativeHost(actor, actor.execution.field3430, 'AlpoSprite'), actor);
  assert.equal(world.castNativeHost(first, second.execution.field3430, 'AlpoSprite'), second);
  assert.equal(world.castNativeHost(second, first.execution.field3430, 'AlpoSprite'), first);
  const oldRoot = second.execution.field0;
  second.execution.field0 = first.execution.field0;
  assert.equal(world.castNativeHost(first, second.execution.field3430, 'AlpoSprite'), second);
  second.execution.field0 = oldRoot;
  assert.throws(() => world.castNativeHost(first, {}, 'AlpoSprite'), /world heap/);
  const staleTable = second.execution.field3430.field0;
  second.execution.field3430.field0 = {};
  assert.throws(() => world.castNativeHost(first, second.execution.field3430, 'AlpoSprite'), /owning module/);
  second.execution.field3430.field0 = staleTable;
  const area = createNativeAreaConstruction(world).construct(world.allocateNativePetConstruction(0xaf4), 1);
  assert.equal(world.castNativeHost(null, area, 'Area'), area);
  assert.equal(world.castNativeHost(null, area, 'AlpoSprite'), null);
  const utility = createNativePetUtilitySprites(first, world).construct(world.allocateNativePetConstruction(0x3c6c), 1);
  assert.equal(world.isAlpoInitializationPet(utility), false);
  assert.equal(world.getAlpoInitializationId(utility), 211);
  world.setAdjValue(utility, 2, 44); assert.equal(utility.execution.field3acc, 44);
  const cursor = constructNativeCursor(memory, world.allocateNativePetConstruction(0x3cdc), world);
  assert.equal(world.getPersonalityRelationshipId(cursor), 100);
  assert.equal(world.isPersonalityRelationshipPet(first, cursor), false);
  assert.equal(world.isPersonalityRelationshipPet(cursor, second), true);
  const captured = breeds[0].factory.tables.update, host = first.execution.field3430;
  first.execution.field0 = {}; host.field0 = {};
  world.setNativeHostOnceOnly(first, host, 1, 1, captured); // Actual retained RET8.
  assert.throws(() => world.setNativeHostOnceOnly(first, second.execution.field3430, 1, 1, captured), /owning actor/);
});

test('borrowed libraries and resource leases keep their provider across later breed loads', original, async () => {
  const { world, routing, breeds } = await fixture();
  for (const { provider } of breeds) {
    const clone = world.getRawMemoryLibrary(provider.library);
    const handles = world.getRawMemoryLibraryHandles(clone);
    assert.equal(handles[0], provider.modules[0]);
    const bhd = world.findResource(handles[1], 'CAT', 'BHD');
    const lease = world.loadResource(handles[1], bhd);
    assert.equal(world.lockResource(lease).length, world.sizeofResource(handles[1], bhd));
    world.freeResource(lease);
    world.deleteRawMemoryLibrary(clone, 1);
    assert.equal(provider.diagnostics().outstandingLibraries, 0);
  }
  const names = await loadNativeStateNameResources({ fetchImpl: async () => ({ ok: true, json: async () => originals().names }) });
  routing.registerResourceProvider(names);
  const resource = names.resources[0];
  const handle = world.findResource(names.module, Number(resource.name), 'STBL');
  const lease = world.loadResource(names.module, handle);
  assert.equal(world.lockResource(lease).length, world.sizeofResource(names.module, handle));
  world.freeResource(lease);
  assert.equal(names.diagnostics().outstandingLoads, 0);
  assert.throws(() => world.lockResource(lease), /foreign|released/);
});

test('Tabby retains the actual imported gene setter across a callback changing the live root', original, async () => {
  const { memory, world, actors: [, actor] } = await fixture();
  const genome = createNativeGenomeStartup(actor, world).construct(world.allocateNativePetConstruction(24));
  let tail = false;
  world.isPetStartupGenomeDog = () => false;
  world.isPetStartupGenomeCat = () => { tail = true; return false; };
  world.getPetStartupSpecies = () => 0;
  const replacement = { address: 0x123456 };
  world.percentChance = () => { if (tail) actor.execution.field0 = replacement; return false; };
  world.invokePetStartupCreateGenome(actor, genome);
  assert.equal(actor.execution.field0, replacement);
  for (const half of [genome.field0, genome.fieldc]) assert.equal(nativeGenomeValues(memory.pointerWords(half)[1].field4)[16].field4, 0);
});

test('installation does not route or snapshot platform globals; unknown resource providers remain explicit', () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  let current = 1;
  const world = { ...memory.hostServices, nextRandom: () => current, getScriptCallbackGlobals: () => current };
  const random = world.nextRandom, shell = world.getScriptCallbackGlobals;
  const router = createNativeSharedWorldRouting(world, memory); router.install();
  assert.equal(world.nextRandom, random); assert.equal(world.getScriptCallbackGlobals, shell);
  current = 9; assert.equal(world.getScriptCallbackGlobals(), 9);
  assert.throws(() => world.findResource({}, 'CAT', 'BHD'), /foreign module/);
});

test('module-owned world phases execute real input/history bodies and native child traversal',original,async()=>{
  const {memory,world,breeds,actors:[first,second]}=await fixture();
  const shell={field2f8:-100,field2fc:-100,flag2da:0,flag2db:0,flag2d0:0,flag2d1:0};
  world.getScriptCallbackGlobals=()=>shell;
  world.global66a088={fieldc:null};world.global66a098={fieldc:null};
  const history=[];
  for(const [index,actor] of [first,second].entries()){
    const allocation=world.allocateNativePetConstruction(32),raw=memory.bytes(allocation);
    const words=new Int32Array(raw.buffer,raw.byteOffset,8);memory.bindView(words,allocation);
    actor.execution.field3ba0=words;actor.execution.field3ba4=0;actor.execution.field3ba8=2;history.push(words);
    for(const [offset,value]of [[0x140,index+10],[0x144,index+20],[0x148,index+30],[0x14c,index+40]])actor.execution[`field${offset.toString(16)}`]=value;
    actor.execution.field3430.flag8=1;actor.execution.field3430.field10c=3;
    world.dispatchWorldSpriteUpdate(actor,actor.execution.field3430,0);
    assert.equal(actor.execution.field3ba4,0,'RunClicks does not run RunAlways');
  }
  const children=world.allocateNativePetConstruction(4);memory.writePointer(children,0,second);
  first.execution.field3430.field110=children;first.execution.field3430.field114=1;
  world.global66a678=0;
  world.dispatchWorldSpriteUpdate(first,first.execution.field3430,4);
  assert.equal(world.global66a678,0);
  for(const [index,actor]of[first,second].entries()){
    assert.equal(actor.execution.field3ba4,1);assert.deepEqual([...history[index].subarray(0,4)],[index+10,index+20,index+30,index+40]);
    assert.equal(actor.execution.flag3666,1);assert.equal(actor.execution.flag3690,1);assert.equal(actor.execution.flag3b9c,0);
  }
  // Captured table, rather than the mutable root/live table, owns this call.
  first.execution.field3430.field114=0;
  const captured=breeds[0].factory.tables.update,host=first.execution.field3430;
  first.execution.field0={};host.field0={};
  world.dispatchWorldSpriteUpdate(first,host,4,captured);
  assert.equal(first.execution.field3ba4,2);assert.deepEqual([...history[0]],[10,20,30,40,10,20,30,40]);
  assert.throws(()=>world.dispatchWorldSpriteUpdate(first,host,4),/captured update table/);
  assert.throws(()=>world.dispatchWorldSpriteUpdate(first,second.execution.field3430,4,captured),/native update owner/);
  assert.throws(()=>world.dispatchWorldSpriteUpdate(first,host,12,captured),/slot0\/4\/8/);
});

test('module slot8 enters real RunUpdate and propagates reached dependency failures',original,async()=>{
  const {memory,world,actors:[actor]}=await fixture();
  const host=actor.execution.field3430;
  assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,8),/getCursorSprite/);
  // After the actual cursor and lifecycle path, an intentional provider failure
  // verifies propagation without depending on which later body is implemented.
  const cursor=constructNativeCursor(memory,world.allocateNativePetConstruction(0x3cdc),world);
  world.getCursorSprite=()=>cursor;
  const error=new Error('scene provider failed');
  world.getPetUpdateSceneName=()=>{throw error;};
  assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,8),value=>value===error);
  assert.equal(actor.execution.field3ba4,0,'slot8 must not execute the history phase');
});


test('canonical Adoption, Door, background and post startup Alpo services coexist without breed registration; foreign tables stay rejected',()=>{
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...memory.hostServices};
 const routing=createNativeSharedWorldRouting(world,memory);routing.install();
 const allocate=n=>memory.hostServices.allocateNativePetConstruction(n);
 const module={sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6',container:'Area/Adoption Center.env'};
 const rows=[[constructNativeAdoptionSprite(memory,allocate(0x3d2c),world),200],[constructNativeAdoptionEnvironmentSprite(memory,allocate(0x3d2c),world,module),200],[createNativeAdoptionDoor(world).construct(allocate(0x3ca4)),204]];
 for(const kind of ['background','post'])rows.push([createNativeAdoptionBackgroundConstruction(world).construct(allocate(0x3c84),{sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6',container:'Area/Adoption Center.env'},kind),209]);
 for(const [actor,id] of rows){assert.equal(world.isAlpoInitializationPet(actor),false);assert.equal(world.getAlpoInitializationId(actor),id);world.setAdjValue(actor,0,2);assert.equal(actor.execution.field3ac4,2);const original=actor.execution.field0;actor.execution.field0={module:{},rva:original.address};for(const call of [()=>world.isAlpoInitializationPet(actor),()=>world.getAlpoInitializationId(actor),()=>world.setAdjValue(actor,0,99)])assert.throws(call,/registered actor owner|canonical breed root/);assert.equal(actor.execution.field3ac4,2);actor.execution.field0=original;}
 const foreign=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),foreignDoor=createNativeAdoptionDoor({...foreign.hostServices}).construct(foreign.hostServices.allocateNativePetConstruction(0x3ca4));assert.throws(()=>world.isAlpoInitializationPet(foreignDoor),/this world heap/);
});

test('Adoption/Door/background/post Host RTTI uses live ownership while OnceOnly retains the captured table',async()=>{
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...memory.hostServices};createNativeSharedWorldRouting(world,memory).install();
 const allocate=n=>memory.hostServices.allocateNativePetConstruction(n),adpt=constructNativeAdoptionEnvironmentSprite(memory,allocate(0x3d2c),world,{sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6',container:'Area/Adoption Center.env'}),door=createNativeAdoptionDoor(world).construct(allocate(0x3ca4));
 const backgrounds=['background','post'].map(kind=>createNativeAdoptionBackgroundConstruction(world).construct(allocate(0x3c84),{sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6',container:'Area/Adoption Center.env'},kind));
 for(const actor of [adpt,door,...backgrounds]){
  const host=actor.execution.field3430,root=actor.execution.field0,table=host.field0,writes=[];
  assert.equal(world.castNativeHost(actor,host,'Area'),null);assert.equal(world.castNativeHost(actor,host,'AlpoSprite'),actor);
  const other=actor===adpt?door:adpt;assert.equal(world.castNativeHost(other,host,'AlpoSprite'),actor);
  world.readNativeHostOption=(a,key,cell)=>{assert.equal(a,actor);cell.field0=-1;};
  world.getScriptCallbackGlobals=()=>{actor.execution.field0={module:{},rva:123};host.field0={module:{},rva:456};return {field278:2};};
  world.writeNativeHostOption=(a,key,cell)=>writes.push(cell.field0);
  world.initNativeHostOptions(actor,host);assert.deepEqual(writes,[2]);
  assert.throws(()=>world.castNativeHost(actor,host,'AlpoSprite'),/owner|Host/);
  assert.throws(()=>world.setNativeHostOnceOnly(actor,host,2,0,{...table}),/captured|Host/);
  actor.execution.field0=root;host.field0=table;
 }
});

test('shared-world Hart needs no breed factory registration for canonical identity and Host RTTI',async()=>{const {createNativeHartConstruction,NATIVE_HART_TABLES}=await import('../../web/petz/native-hart-construction.js');const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...memory.hostServices,nextRandom:()=>0,nextUnixTime:()=>123,getNativeNullSprite:()=>null},router=createNativeSharedWorldRouting(world,memory);router.install();const hart=createNativeHartConstruction(world).construct(world.allocateNativePetConstruction(0x3f8c)),host=hart.execution.field3430;assert.equal(world.isAlpoInitializationPet(hart),false);assert.equal(world.getAlpoInitializationId(hart),206);world.setAdjValue(hart,0,6);assert.equal(hart.execution.field3ac4,6);hart.execution.field0={address:1};assert.equal(world.castNativeHost(hart,host,'AlpoSprite'),hart);assert.equal(world.castNativeHost(hart,host,'Area'),null);assert.throws(()=>world.getAlpoInitializationId(hart),/registered|canonical/);world.setNativeHostOnceOnly(hart,host,1,0,NATIVE_HART_TABLES.host);host.field0={module:{},rva:0x1bb3a4};assert.throws(()=>world.castNativeHost(hart,host,'AlpoSprite'),/registered|canonical/);});


// PetSprite's destructor stores its own root table first (native-pet-destruction.js); a newborn whose deletion
// deletes its carrying mother is given Pet +6c by her ~AlpoSprite while it holds that table, and its area exit resets
// its script stack through this routing. Its calls reach the shared (executable) bodies, as the original's reach
// PetSprite's, CatSprite's or DogSprite's own; no breed body runs for it.
test('a pet holding a Pet, Cat or Dog root table in its destructor takes the shared bodies and no breed body',original,async()=>{
 const {NATIVE_PET_CONSTRUCTION_VTABLES}=await import('../../web/petz/native-pet-construction.js');
 const {world,routing,actors:[alley,tabby]}=await fixture(),old=alley.execution.field0,oldTabby=tabby.execution.field0;
 world.stackCommands=[{argument_count:2}];
 alley.execution.field0=NATIVE_PET_CONSTRUCTION_VTABLES.root;
 assert.equal(world.getStackVerbOperandCount(alley,0x40000000),2);
 assert.throws(()=>world.getPetStartupSpecies(alley),/live canonical breed root table/);
 assert.throws(()=>routing.factoryFor(alley),/live canonical breed root table/);
 for(const address of [0x5b88c0,0x5b92d8]){tabby.execution.field0={address};assert.equal(world.getStackVerbOperandCount(tabby,0x40000000),2);assert.throws(()=>world.getPetStartupSpecies(tabby),/live canonical breed root table/);}
 tabby.execution.field0=oldTabby;
 alley.execution.field0={...old};assert.throws(()=>world.getStackVerbOperandCount(alley,0x40000000),/live canonical breed root table/);
 alley.execution.field0={address:0x5b5510};assert.throws(()=>world.getStackVerbOperandCount(alley,0x40000000),/live canonical breed root table/);
 alley.execution.field0=old;assert.equal(world.getStackVerbOperandCount(alley,0x40000000),2);
});

test('existing canonical breed actor joins shared routing without reconstructing its owned state',original,async()=>{
 const {createNativeBreedConstruction}=await import('../../web/petz/native-breed-construction.js');
 const {memory,world,routing,breeds}=await fixture(),{provider}=breeds[0];
 const independent=await createNativeBreedConstruction(provider.modules[0],provider.breedModuleBytes,memory,world),actor=independent.getSprite(new Uint8Array(0x430),provider.library),info=actor.execution.field4b64,host=actor.execution.field3430;
 assert.throws(()=>routing.factoryFor(actor),/registered actor/);const before=memory.diagnostics().heapAllocations;
 assert.equal(routing.registerExistingActor(actor),actor);assert.equal(actor.execution.field4b64,info);assert.equal(memory.diagnostics().heapAllocations,before);assert.equal(world.isAlpoInitializationPet(actor),true);
 const captured=host.field0;host.field0={...captured};assert.throws(()=>routing.registerExistingActor(actor),/canonical breed Host/);host.field0=captured;
 actor.execution.field0={...actor.execution.field0};assert.throws(()=>routing.registerExistingActor(actor),/registered canonical breed root/);
});


test('breed module platform acquires original owners and dispatches only their captured GetSprite exports',original,async()=>{
 const {createNativeBreedModulePlatform}=await import('../../web/petz/native-breed-module-platform.js');
 const {memory,routing,breeds}=await fixture(),platform=createNativeBreedModulePlatform({moduleRegistry:routing.moduleRegistry,resourceRoot:'C:\\Petz\\Resource',breeds}),api=platform.hostServices;
 const first=api.loadLibraryA('C:\\Petz\\Resource\\'+breeds[0].provider.modules[0].container.replaceAll('/','\\'));
 assert.equal(first,breeds[0].provider.modules[0]);assert.equal(platform.diagnostics().outstandingModules,1);
 const beforeData=memory.diagnostics().heapAllocations,path='C:\\Petz\\Resource\\'+first.container.replaceAll('/','\\');assert.equal(api.loadLibraryExA(path,null,2),first);assert.equal(platform.diagnostics().outstandingModules,2);assert.equal(memory.diagnostics().heapAllocations,beforeData);assert.throws(()=>api.loadLibraryExA(path,{},2),/NULL data-file/);assert.throws(()=>api.loadLibraryExA(path,null,0),/LOAD_LIBRARY_AS_DATAFILE/);assert.equal(api.freeLibrary(first),true);assert.equal(platform.diagnostics().outstandingModules,1);
 const entry=api.getProcAddress(first,'GetSprite'),info=new Uint8Array(0x430),actor=api.invokeNativeDownloadExport(first,entry,info,breeds[0].provider.library);
 assert.equal(routing.factoryFor(actor).tables.root,breeds[0].factory.tables.root);assert.equal(actor.execution.field4,breeds[0].provider.library);
 assert.throws(()=>api.invokeNativeDownloadExport(first,{...entry},info,null),/captured canonical/);
 assert.throws(()=>api.getProcAddress(breeds[1].provider.modules[0],'GetSprite'),/acquired breed module/);
 assert.equal(api.loadLibraryA('C:\\Petz\\Resource\\Catz\\Missing.cat'),null);
 assert.equal(api.freeLibrary(first),true);assert.equal(platform.diagnostics().outstandingModules,0);assert.throws(()=>api.freeLibrary(first),/owned module acquisition/);
});


test('shared routing runs actual Milk and Bone history growth through canonical Host phase4',async()=>{
 const {createNativeAdoptionStarterToyConstruction}=await import('../../web/petz/native-adoption-starter-toy-construction.js');
 for(const kind of ['milk','bone']){const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...memory.hostServices};createNativeSharedWorldRouting(world,memory).install();
 const actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),kind),s=actor.execution;[1,2,3,4].forEach((v,i)=>s['field'+(0x140+i*4).toString(16)]=v);
 world.dispatchWorldSpriteUpdate(actor,s.field3430,4);assert.equal(s.field3ba4,1);const b=memory.bytes(s.field3ba0,0,16),d=new DataView(b.buffer,b.byteOffset,16);assert.deepEqual([0,4,8,12].map(o=>d.getInt32(o,true)),[1,2,3,4]);assert.equal(s.flag3666,1);const fudger=actor.fudgers['0xe18'];Object.assign(fudger,{field8:0,field4:0,field20:6,field14:-1000,field18:1000});assert.equal(world.internalUpdateFudger(actor,0xe18,37),37);assert.equal(fudger.field1c,6);}
});


test('shared routing recognizes actual ENV Area RTTI without treating its children as owner',async()=>{
 const {createNativeDownloadAreaConstruction}=await import('../../web/petz/native-download-area-construction.js');const {constructNativeAdoptionReference}=await import('../../web/petz/native-adoption-sprite-construction.js');
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...memory.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(0x34),getScriptCallbackGlobals:()=>({field4fc:3})};constructNativeAdoptionReference(memory,memory.registerStaticStorage(new Uint8Array(16)),world);createNativeSharedWorldRouting(world,memory).install();
 const module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'},area=createNativeDownloadAreaConstruction(world).constructAdoption(world.allocateNativePetConstruction(0xc84),module),child=constructNativeCursor(memory,world.allocateNativePetConstruction(0x3cdc),world);
 assert.equal(world.castNativeHost(child,area,'Area'),area);assert.equal(world.castNativeHost(child,area,'AlpoSprite'),null);area.field0={...area.field0};assert.throws(()=>world.castNativeHost(child,area,'Area'),/registered embedded Host/);
});


test('only explicitly shared native kernels accept canonical nonpet actors after breed registration',original,async()=>{
 const {createNativeAdoptionStarterToyConstruction}=await import('../../web/petz/native-adoption-starter-toy-construction.js'),{world,memory}=await fixture();
 const actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),'milk');
 const rect=world.getFrameUpdateDrawRect(actor);rect.left=17;assert.equal(actor.execution.field140,17);actor.execution.field14c=91;assert.equal(rect.bottom,91);
 assert.throws(()=>world.getPetStartupSpecies(actor,0),/registered actor/);
 actor.execution.field0={address:123};assert.throws(()=>world.getFrameUpdateDrawRect(actor),/registered actor/);
});


test('Case captured Host dispatch enters its actual run body and rejects a different owner',()=>{
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...memory.hostServices,nextRandom:()=>0};createNativeSharedWorldRouting(world,memory).install();
 const make=()=>createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),actor=make(),other=make(),host=actor.execution.field3430,captured=host.field0,error=Error('actual Case base reached');
 actor.execution.field0={changed:true};host.field0={changed:true};world.runNativeCaseBaseUpdate=a=>{assert.equal(a,actor);throw error;};
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,8,captured),e=>e===error);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(other,host,8,captured),/owner\+3430/);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,8,{...NATIVE_CASE_TABLES.host}),/native update owner/);
});


test('Application Banner and Mouse canonical Alpo identities and embedded Hosts enter shared routing',async()=>{
 const {createNativeBannerSpriteConstruction,NATIVE_BANNER_SPRITE_TABLES:B}=await import('../../web/petz/native-banner-sprite-construction.js');
 const {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES:M}=await import('../../web/petz/native-mouse-sprite-construction.js');
 const {createNativeHostInitialization}=await import('../../web/petz/native-host-initialization.js');
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),reads=[],world={...memory.hostServices,
   global647d28:new Uint8Array(576),getShlGlobals:()=>({flag2d:1}),getScriptCallbackGlobals:()=>({flag2b:0,field278:0}),global66a810:{field50:0},
   readNativeHostOption:(_actor,key,cell)=>{reads.push(key);cell.field0=0;},writeNativeHostOption(){}};
 createNativeSharedWorldRouting(world,memory).install();
 const banner=createNativeBannerSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3ec4));
 const mouse=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4));
 for(const [actor,id,tables]of [[banner,101,B],[mouse,300,M]]){
   const host=actor.execution.field3430;
   assert.equal(world.isAlpoInitializationPet(actor),false);assert.equal(world.getAlpoInitializationId(actor),id);
   assert.equal(world.castNativeHost(actor,host,'AlpoSprite'),actor);assert.equal(world.castNativeHost(actor,host,'Area'),null);
   world.setAdjValue(actor,0,4);assert.equal(actor.execution.field3ac4,4);
   actor.execution.field3694=id;actor.execution.field3696.set(new TextEncoder().encode('Utility'+id+'\0'));
   createNativeHostInitialization(actor,world).init(host,3,0,0);
   assert.equal(world.castNativeHost(actor===banner?mouse:banner,host,'AlpoSprite'),actor);
   actor.execution.field0={address:123};assert.throws(()=>world.getAlpoInitializationId(actor),/registered actor/);
   actor.execution.field0=tables.root;host.field0={address:123};assert.throws(()=>world.castNativeHost(actor,host,'AlpoSprite'),/canonical/);
 }
 assert.equal(reads.length,2);
});

test('shared factory proxies borrow canonical world registries without implicit initialization',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 createNativeSharedWorldRouting(world,heap).install();const proxy=new Proxy(world,{});
 assert.throws(()=>proxy.getNativeGoalRegistry(),/explicit world registry/);
 initializeNativeBehaviorRegistryStorage(world);
 for(const [name,get] of Object.entries({getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry}))assert.equal(proxy[name](),get(world));
});

test('constructed UtilitySprite Host RTTI retains actual owner for Application startup saving',async()=>{
 const {createNativePetUtilitySprites}=await import('../../web/petz/native-pet-utility-sprites.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};createNativeSharedWorldRouting(world,heap).install();
 const utility=createNativePetUtilitySprites(null,world).construct(world.allocateNativePetConstruction(0x3c6c),1),host=utility.execution.field3430;
 assert.equal(world.castNativeHost(utility,host,'AlpoSprite'),utility);assert.equal(world.castNativeHost(utility,host,'Area'),null);
 host.field0={address:123};assert.throws(()=>world.castNativeHost(utility,host,'AlpoSprite'),/canonical/);
});

test('Milk and Bone embedded Host RTTI retains canonical kind and owner',async()=>{
 const {createNativeAdoptionStarterToyConstruction}=await import('../../web/petz/native-adoption-starter-toy-construction.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};createNativeSharedWorldRouting(world,heap).install();
 const factory=createNativeAdoptionStarterToyConstruction(world),milk=factory.construct(world.allocateNativePetConstruction(0x3cb4),'milk'),bone=factory.construct(world.allocateNativePetConstruction(0x3cb4),'bone');
 for(const actor of [milk,bone])assert.equal(world.castNativeHost(actor,actor.execution.field3430,'AlpoSprite'),actor);
 milk.execution.field3430.field0=bone.execution.field3430.field0;assert.throws(()=>world.castNativeHost(milk,milk.execution.field3430,'AlpoSprite'),/canonical starter toy Host/);
});

test('canonical Yarn and Rubber Star Ball Hosts retain module identity for startup saving',async()=>{
 const {createNativeAdoptionBallConstruction}=await import('../../web/petz/native-adoption-ball-construction.js');const {NATIVE_TOY_RESOURCE_INVENTORY}=await import('../../web/petz/native-toy-resource-inventory.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};createNativeSharedWorldRouting(world,heap).install();
 for(const [kind,size,name]of [['star',0x3c7c,'Rubber Star Ball'],['yarn',0x3cdc,'Yarn Ball']]){
  const source=NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container===`Toyz/${name}.toy`),module={container:source.container,sha256:source.sha256},factory=createNativeAdoptionBallConstruction(world),actor=factory.construct(world.allocateNativePetConstruction(size),kind,module),host=actor.execution.field3430;
  assert.equal(world.castNativeHost(actor,host,'AlpoSprite'),actor);const other=factory.construct(world.allocateNativePetConstruction(size),kind,{...module});host.field0=other.execution.field3430.field0;assert.throws(()=>world.castNativeHost(actor,host,'AlpoSprite'),/canonical adoption ball Host/);
 }
});


test('Mouse attachment RTTI projects the actual Lair Host owner while rejecting shifted and foreign pointers',async()=>{
 const {createNativeMouseSpriteConstruction}=await import('../../web/petz/native-mouse-sprite-construction.js'),{createNativeFamilyRoomLair,NATIVE_LAIR_TABLES}=await import('../../web/petz/native-family-room-lair.js'),{castNativePetUpdateAttachment}=await import('../../web/petz/native-pet-startup-world-references.js'),{createNativeHeapRecordViews}=await import('../../web/petz/native-actor-storage.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};createNativeSharedWorldRouting(world,heap).install();const mouse=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),lair=createNativeFamilyRoomLair(world).construct(world.allocateNativePetConstruction(0x3c6c)),host=lair.execution.field3430;
 assert.equal(castNativePetUpdateAttachment(mouse,host,world),null);assert.equal(world.castNativeHost(mouse,host,'AlpoSprite'),lair);assert.equal(world.castNativeHost(null,host,'AlpoSprite'),lair);
 const shifted=createNativeHeapRecordViews(heap,lair).record(0x342c,4);shifted.field0=NATIVE_LAIR_TABLES.host;assert.throws(()=>world.castNativeHost(mouse,shifted,'AlpoSprite'),/registered embedded Host owner/);
 const foreign=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),other=createNativeFamilyRoomLair(foreign.hostServices).construct(foreign.hostServices.allocateNativePetConstruction(0x3c6c));assert.throws(()=>world.castNativeHost(mouse,other.execution.field3430,'AlpoSprite'),/this world heap/);
 host.field0={address:0x1234};assert.throws(()=>world.castNativeHost(mouse,host,'AlpoSprite'),/canonical/);
});

// ~AlpoSprite stores AlpoSprite's own tables (root 5b5510, Host 5b54dc) before notifying the pets
// (event 11); a pet's +358 (4b5b60) then casts a target's Host to AlpoSprite. The COL under 5b54dc
// names AlpoSprite at +3430, so the cast still finds the dying sprite.
test('a Host in the AlpoSprite destructor state casts to its dying sprite, a bare Host to nothing', original, async () => {
  const { NATIVE_ALPO_CONSTRUCTION_VTABLES: alpo } = await import('../../web/petz/native-alpo-construction.js');
  const { world, actors: [first, second] } = await fixture();
  const host = second.execution.field3430, root = second.execution.field0, table = host.field0;
  second.execution.field0 = alpo.root; host.field0 = alpo.update;
  assert.equal(world.castNativeHost(first, host, 'AlpoSprite'), second);
  assert.equal(world.castNativeHost(first, host, 'Area'), null);
  second.execution.field0 = root;
  assert.throws(() => world.castNativeHost(first, host, 'AlpoSprite'), /owning module/);
  // ~Host (4c0620) then stores Host's own table: RTTI sees a bare Host, so both casts fail.
  second.execution.field0 = alpo.root; host.field0 = { address: 0x5b6930 };
  assert.equal(world.castNativeHost(first, host, 'AlpoSprite'), null);
  assert.equal(world.castNativeHost(first, host, 'Area'), null);
  second.execution.field0 = root; host.field0 = table;
  assert.equal(world.castNativeHost(first, host, 'AlpoSprite'), second);
});

test('Rain and Snow embedded Hosts retain actual RTTI ownership through startup Host saving',async()=>{
 const {createNativeWeatherParticles,NATIVE_WEATHER_PARTICLE_TABLES:T}=await import('../../web/petz/native-weather-particles.js');
 const {createNativeHostObjectSaving}=await import('../../web/petz/native-host-object-saving.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeHostSaveStackBytes:n=>new Uint8Array(n)};
 createNativeSharedWorldRouting(world,heap).install();const factory=createNativeWeatherParticles(world),actors=['rain','snow'].map(k=>factory.construct(world.allocateNativePetConstruction(0x3c84),k));
 for(const [i,actor]of actors.entries()){
  const host=actor.execution.field3430,other=actors[1-i],baseline=heap.diagnostics(),stack=heap.stackDiagnostics();
  assert.equal(world.castNativeHost(other,host,'AlpoSprite'),actor);assert.equal(world.castNativeHost(null,host,'Area'),null);
  createNativeHostObjectSaving(world).save(host,1);assert.deepEqual(heap.diagnostics(),baseline);assert.deepEqual(heap.stackDiagnostics(),stack);
  const original=host.field0;host.field0={address:0x1234};assert.throws(()=>world.castNativeHost(actor,host,'AlpoSprite'),/canonical weather particle Host/);
  host.field0=other.execution.field3430.field0;assert.throws(()=>world.castNativeHost(actor,host,'AlpoSprite'),/canonical weather particle Host/);
  host.field0=original;actor.execution.field0={address:0x1238};assert.throws(()=>world.castNativeHost(actor,host,'AlpoSprite'),/registered embedded Host owner/);actor.execution.field0=T[i?'snow':'rain'].root;
 }
});
