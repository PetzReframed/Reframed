import {createNativeWorldSceneChanges} from '../../web/petz/native-world-scene-changes.js';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {join} from 'node:path';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeBreedConstruction} from '../../web/petz/native-breed-construction.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
const original={skip:!process.env.PETZ_GAME_DIR};
async function fixture(name){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>20,getNativeNullSprite:()=>null,getShlGlobals:()=>({flag2c:0,flag2d:1,field2c8:null}),global66a860:0,global66a85c:[],global66aacc:null,global66ab54:null,global66a820:null,global66a810:{field50:0,field4c:[]},resolveReferenceLinkHead:(p,n)=>p.execution['field'+n.toString(16)]},provider=await createNativeBreedConstruction({},readFileSync(join(process.env.PETZ_GAME_DIR,'Resource',name.endsWith('.cat')?'Catz':'Dogz',name)),heap,world),actor=provider.construct();return{heap,world,actor,provider,ops:createNativeActorDeletion(world)};}
test('all three special breeds release real owned films and displaced reference heads',original,async()=>{for(const name of ['Bunny.cat','Pig.dog','Sheepdog.dog'])for(const flags of [0,1]){const f=await fixture(name),s=f.actor.execution,head=s['field'+f.provider.constructionEvidence.head.toString(16)],ref=constructNativeSpriteReference({});ref.fieldc=f.actor;createNativeReferenceLink(f.world).link(ref,head);if(name!=='Sheepdog.dog'){const first=name==='Bunny.cat'?0x4bdc:0x4bf4;for(let i=0;i<4;i++)s['field'+(first+i*4).toString(16)]=createNativeTextureBitmap(f.world).construct(f.world.allocateNativePetConstruction(0x150),null);}const captured=s.field0;s.field0={address:123};assert.equal(f.ops.invoke(f.actor,captured,0,flags),f.actor);assert.equal(ref.fieldc,null);assert.equal(f.heap.diagnostics().heapAllocations,flags?0:1);if(!flags)f.world.freeNativePetConstruction(f.actor);}});
test('owned film iteration reloads later slots and preserves failed owner with native-only Pet unwind',original,async()=>{for(const name of ['Bunny.cat','Pig.dog'])for(const nativeCode of [undefined,42]){const f=await fixture(name),s=f.actor.execution,first=name==='Bunny.cat'?0x4bdc:0x4bf4,k=i=>'field'+(first+4*i).toString(16),a={field0:{}},b={field0:{}},replacement={field0:{}},error=Object.assign(Error('film'),{nativeCode}),seen=[];s[k(0)]=a;s[k(1)]=b;f.world.invokeNativeBreedDeletionVirtual=(film,table,slot,flags)=>{assert.equal(table,film.field0);assert.equal(slot,0);assert.equal(flags,1);seen.push(film);if(film===a)s[k(1)]=replacement;else throw error;};f.world.destroyNativeBreedPet=()=>seen.push('base');assert.throws(()=>f.ops.invoke(f.actor,s.field0,0,1),e=>e===error);assert.equal(s[k(0)],null);assert.equal(s[k(1)],replacement);assert.deepEqual(seen,nativeCode?[a,replacement,'base']:[a,replacement]);assert.ok(f.heap.bytes(f.actor).length>0);}});

test('scene deletion suspends a real breed save once, retains duplicate references and drains them after commit',original,async()=>{const f=await fixture('Bunny.cat'),s=f.actor.execution,manager=f.world.global66a810,shell={flag2c:1,flag2d:1,field30:1,field2c8:null};f.world.getShlGlobals=()=>shell;Object.assign(s,{flag3b68:1,flag366a:1,field4902:-1,field4900:-1,field39a8:0,flag1c8:1});s.field4b64.flag5bbb2=0;f.world.getNativeShellGlobalStorage=()=>({global668a84:{flag10:0}});f.world.getNativeResourceLibraryModuleQueue=()=>({field4:0});let pictures=0,saves=0;f.world.performNativePetDestructionAction4d3620=()=>pictures++;f.world.saveNativePet57f840=()=>{};f.world.saveNativePet57f770=function*(){saves++;assert.equal(yield{kind:'write'},false);assert.equal(yield{kind:'retry-dialog'},4);assert.equal(yield{kind:'write'},true);return true;};manager.field4c=[f.actor,f.actor];manager.field50=2;const task=createNativeWorldSceneChanges(f.world).resolveWorldSceneChangesTask(manager);assert.equal(task.next().value.kind,'write');assert.doesNotThrow(()=>f.heap.bytes(f.actor));assert.equal(task.next(false).value.kind,'retry-dialog');assert.equal(task.next(4).value.kind,'write');assert.equal(task.next(true).done,true);assert.deepEqual([pictures,saves],[1,1]);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);});

// The saved-world fixture must retain the concrete breed slot0 cleanup.
const savedFixtureSource=readFileSync(new URL('./native-saved-pet-world-fixture.js',import.meta.url),'utf8');
function selectedTask(f){const expression='createNativeActorDeletion(world).invokeTask(actor,actor.execution.field0,0,1)';assert.equal(savedFixtureSource.split('const task='+expression+';').length-1,1);return Function('createNativeActorDeletion','world','actor','return '+expression)(createNativeActorDeletion,f.world,f.actor);}
test('fixture retirement uses canonical special heads/films and retains ordinary Cat/Dog behavior',original,async()=>{
 for(const name of ['Pig.dog','Bunny.cat','Sheepdog.dog','Scottie.dog','B+W Shorthair.cat']){
  const f=await fixture(name),s=f.actor.execution,head=s['field'+f.provider.constructionEvidence.head.toString(16)],ref=constructNativeSpriteReference({});ref.fieldc=f.actor;createNativeReferenceLink(f.world).link(ref,head);
  const special=['Pig.dog','Bunny.cat'].includes(name),films=[];
  if(special){s.field4bd8=111;const first=name==='Pig.dog'?0x4bf4:0x4bdc;for(let i=0;i<4;i++){const film=createNativeTextureBitmap(f.world).construct(f.world.allocateNativePetConstruction(0x150),null);s['field'+(first+4*i).toString(16)]=film;films.push(f.heap.owner(film));}}
  const task=selectedTask(f);assert.equal(task.next().done,true);assert.equal(ref.fieldc,null);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);for(const film of films)assert.throws(()=>f.heap.bytes(film),/freed/);
 }
});
test('fixture canonical Pig retirement forwards durable suspension once and frees only after commit',original,async()=>{
 const f=await fixture('Pig.dog'),s=f.actor.execution,shell={flag2c:1,flag2d:1,field30:1,field2c8:null};f.world.getShlGlobals=()=>shell;Object.assign(s,{flag3b68:1,flag366a:1,field4902:-1,field4900:-1,field39a8:0,flag1c8:1,field4bd8:111});s.field4b64.flag5bbb2=0;
 f.world.getNativeShellGlobalStorage=()=>({global668a84:{flag10:0}});f.world.getNativeResourceLibraryModuleQueue=()=>({field4:0});let saves=0;f.world.performNativePetDestructionAction4d3620=()=>{};f.world.saveNativePet57f840=()=>{};const intent={kind:'write',bytes:Uint8Array.of(1,2)};
 f.world.saveNativePet57f770=function*(){saves++;assert.equal(yield intent,true);return true;};
 const task=selectedTask(f);assert.equal(task.next().value,intent);assert.doesNotThrow(()=>f.heap.bytes(f.actor));assert.equal(task.next(true).done,true);assert.equal(saves,1);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

// The natural-birth fixtures (native-pet-natural-birth-fixture.js, native-pet-natural-family-evolution-fixture.js)
// delete their pets as the game and the saved-world fixture do: through the pet's own slot 0.
test('the natural-birth and family fixtures delete a pet through its own slot 0, never PetSprite\'s destructor alone',()=>{
 for(const name of ['native-pet-natural-birth-fixture.js','native-pet-natural-family-evolution-fixture.js']){
  const source=readFileSync(new URL('./'+name,import.meta.url),'utf8');
  assert.equal(source.split('const deletePet=(world,pet)=>createNativeActorDeletion(world).invokeTask(pet,pet.execution.field0,0,1);').length-1,1,name);
  assert.ok(!/deletePetTask\(/.test(source),name+': no PetSprite destructor alone');
 }
});
// What a sow's litter met in those fixtures before: PetSprite's deleting destructor 4cfea0 alone retires the reference
// head at +4bd8, where the Pig keeps the registry index of its plan PlanPigRollOnGround (111 in the runs that showed
// it). The pet's own slot 0 releases the films and retires the Pig's head at +4c08.
test('PetSprite\'s deleting destructor alone takes the Pig\'s +4bd8 for a head; the pet\'s own slot 0 does not',original,async()=>{
 const f=await fixture('Pig.dog');f.actor.execution.field4bd8=111;
 assert.throws(()=>runNativeSynchronousTask(createNativePetDestruction(f.world).deletePetTask(f.actor,1)),/Cannot create property 'field0' on number '111'/);
 const g=await fixture('Pig.dog');g.actor.execution.field4bd8=111;
 assert.equal(createNativeActorDeletion(g.world).invokeTask(g.actor,g.actor.execution.field0,0,1).next().done,true);assert.equal(g.heap.diagnostics().heapAllocations,0);assert.equal(g.heap.stackDiagnostics().frames,0);
});
