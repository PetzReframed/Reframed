import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeFamilyRoomToyInitialization} from './native-family-room-toy-initialization.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {nativeToyDispenserPath,nativeToySprayEffect} from './native-breed-load-info.js';
import {activeRoomPetz} from './native-active-room-pets.js';
import {createNativePetDiscipline} from './native-pet-discipline.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyTables} from './native-family-room-toy-construction.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePersonalityStartup} from './native-personality-startup.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {createNativePetSocialPair} from './native-pet-social-pair.js';
import {createNativePetPeerRelationshipUpdate} from './native-pet-peer-relationship-update.js';
import {createNativeReferenceLink,constructNativeSpriteReference,destroyNativeReferenceArray} from './native-reference-link.js';

// Sprite_Spra (bottle, 4a3890..4a3b64, tables 5b389c/5b3868/5b3858/5b3848) and
// the Sprite_Mist it sprays (4a3050..4a37f2, 5b3548/5b3514/5b3504/5b34f4), as
// built by the four spray bottle modules. Rows are (adjective, value) or
// (adjective, base, rand modulus), written in the module's call order. The Love
// Potion's mist replaces Host::RunUpdate with its own (module 100012f0).
const MODULES=Object.freeze({
 'Toyz/Water Spray Bottle.toy':{
  bottle:[[2,27],[6,5],[7,14],[8,50],[9,80],[10,28,5],[11,20],[18,100],[19,40],[26,20],[32,40],[14,20,11]], //module +2e4 100012d0
  mist:[[2,28],[4,100],[6,5],[7,14],[8,75,11],[9,5,11],[11,15,11],[32,55,11],[14,90,11]], //module +2e4 100011d0
  offset:[-53,-23], //100012af..100012b9: written whatever the first argument
  film:'\\Art\\Sprites\\Toyz\\Spra_W1\\Mist_W1.spr',films:[0x34b0,0x348c], //module +2e0 10001110
 },
 'Toyz/Flea Spray Bottle.toy':{
  bottle:[[2,27],[6,0],[7,26],[8,40],[9,40],[10,28,5],[16,100],[15,20],[18,40],[26,20],[32,20],[14,10,11]], //module +2e4 100012f0
  mist:[[2,28],[4,100],[6,10],[7,23],[8,75,11],[9,5,11],[15,15,11],[18,35,11],[32,55,11],[14,90,11]], //module +2e4 100011d0
  offset:[-25,-25], //100012cd..100012d8
  film:'\\Art\\Sprites\\Toyz\\Spra_F1\\Mist_F1.spr',films:[0x34b0,0x348c], //module +2e0 10001110
 },
 'Toyz/Perfume Spray Bottle.toy':{
  bottle:[[2,27],[6,7],[8,40],[9,40],[10,28,5],[15,20],[26,20],[32,20],[14,10,11],[17,50]], //module +2e4 100012e0
  mist:[[2,28],[4,100],[6,7],[7,23],[8,75,11],[9,5,11],[15,15,11],[32,55,11],[14,90,11],[17,50]], //module +2e4 100011d0
  offset:[-40,-20], //100012be..100012c8
  film:'\\Art\\Sprites\\Toyz\\Spra_P1\\Mist_P1.spr',films:[0x34b0,0x348c], //module +2e0 10001110
 },
 'Toyz/Love Potion Bottle.toy':{
  bottle:[[2,27],[6,7],[8,40],[9,40],[10,28,5],[15,20],[26,20],[32,20],[14,10,11],[17,65,35]], //module +2e4 10001ad0
  mist:[[2,28],[4,100],[6,7],[7,23],[8,75,11],[9,5,11],[15,45,11],[32,55,11],[14,90,11],[17,65,35]], //module +2e4 100011d0
  offset:[-40,-20], //100012cd..100012d7
  film:'\\Art\\NewDownloads\\Toyz\\Spra_L1\\Mist_L1.spr',films:[0x34e0,0x34bc], //module +2e0 10001110
  love:true, //mist Host::RunUpdate 100012f0
 },
});
export const NATIVE_SPRITE_SPRAY_MODULES=Object.freeze(Object.keys(MODULES));
// Bottle slots with Sprite_Spra or module bodies: SetShouldIBeDeleted 499cc0,
// RunClicksDropped 4a3a80 and the module factory +2ec 100015e0.
export const NATIVE_SPRITE_SPRAY_SLOTS=Object.freeze([0x6c,0x19c,0x2ec]);
const films=new WeakMap();
// The bottle reuses its mist. A release starts a fresh projectile.
const shots=new WeakMap();
// Mist +2e0 builds its Petz5Filmstrip with module-local tables (destructor only).
export function nativeMistFilmstripTables(module){nativeFamilyRoomToyTables(module,true);if(!films.has(module)){const[root,member]=MODULES[module.container].films;films.set(module,Object.freeze({root:Object.freeze({module,rva:root}),member:Object.freeze({module,rva:member})}));}return films.get(module);}
export const isNativeMistFilmstripTable=table=>!!table?.module&&films.get(table.module)?.root===table;
const nil=value=>value===null||value===0||value===undefined;
const overlap=(a,b)=>a.field0<b.field8&&a.field4<b.fieldc&&a.field8>b.field0&&a.fieldc>b.field4;

export function createNativeSpriteSpray(world,invokeVirtual){
 const fail=name=>{throw Error(`Native Sprite_Spra requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const random=()=>{const value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');return value>>2;};
 const module=(actor,kind)=>{const table=actor.execution.field0,found=MODULES[table?.module?.container];if(nativeFamilyRoomToyKind(table)!==kind||!found)fail(`canonical ${kind} module table`);return found;};
 const drawRect=actor=>{const heap=nativeRuntimeMemoryFor(actor);return createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x140,16);}; //+28 420c10 for every class reached here
 // Adjective reads go through the target's own +18c.
 const adjective=(sprite,index)=>{const table=sprite.execution.field0;return nativeFamilyRoomToyKind(table)?dispatch(sprite,table,0x18c,index):createNativePetSocialObjects(world).actorVirtual(sprite,table,0x18c,index);};
 // Constructor tails 4a3934..4a3956 and 4a30ec..4a3116.
 function construct(actor){const s=actor.execution;s.flag365c=1;s.flag365d=1;s.flag365e=1;s.flag3660=1;s.field366c=5;s.field3c68=null;return actor;}
 function constructMist(actor){const s=actor.execution;s.flag3665=0;s.flag3667=0;s.flag3669=0;s.flag366a=0;s.field3c68=null;s.field3c6c=null;s.field3c70=0;s.field3c74=0;return actor;}
 const setAdjective=(s,index,value)=>{s[`field${(0x3ac4+Math.imul(index,4)).toString(16)}`]=value|0;}; //+190 4206d0
 function write(actor,rows,first){const s=actor.execution;if(!(Number(first)&255))return;for(const row of rows)setAdjective(s,row[0],row.length===2?row[1]:row[1]+(random()%row[2]));}
 function adjectives(actor,first){
  write(actor,module(actor,'spra').bottle,first);
  if(nativeToySprayEffect(actor))setAdjective(actor.execution,18,0); // Rays are not discipline toys.
 }
 function mistAdjectives(actor,first){const data=module(actor,'mist'),s=actor.execution;write(actor,data.mist,first);[s.field3c70,s.field3c74]=data.offset;}
 // Mist +2e0 10001110: one filmstrip; no sound list or banners.
 function mistResources(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),strips=createNativeFilmstripLoading(world),path=module(actor,'mist').film;
  const raw=call('allocateNativePetConstruction',0x150);
  if(nil(raw)){const state=call('getRawMemoryErrorState');state.code=1;state.parameter='336';call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Filmstrip allocation failure.'),{nativeCode:state.code});}
  heap.bytes(raw).fill(0);
  try{use('constructNativePetz5Filmstrip',(r,library)=>strips.construct(r,library),raw,s.field4);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
  const tables=nativeMistFilmstripTables(s.field0.module);raw.field0=tables.root;raw.field8=tables.member;s.field3c24=raw;
  use('loadNativePetz5Filmstrip',(strip,p)=>strips.load(strip,p),s.field3c24,path);
  s.field3c24.field112=0;
 }
 // Module +2ec 100015e0: DLLNew(2, own path, 1) cast from XDownload to ToySprite.
 function dispense(actor){
  const path=nativeToyDispenserPath(actor),heap=nativeRuntimeMemoryFor(actor);
  const value=use('loadNativeHostToyDownload',(type,p,selector)=>createNativeDownloadLoading(world,heap).load(type,p,selector),2,path,1);
  if(nil(value))return null;if(world.castNativeHostToyDownload===undefined&&nativeFamilyRoomToyKind(value?.execution?.field0??value?.field0))return value; //__RTDynamicCast XDownload->ToySprite of a known toy class
  return call('castNativeHostToyDownload',value,'XDownload','ToySprite');
 }
 // InitToyHostStuff 4a3a30: Host::InitHost(0,false,0), the factory, InitToy(true,null)
 // on the new mist, then the back-link. No guard against an existing mist.
 function hostStuff(actor){
  const s=actor.execution;createNativeHostInitialization(actor,world).init(s.field3430,0,0,0);
  const mist=virtual(actor,0x2ec);s.field3c68=mist;if(nil(mist))return;
  createNativeFamilyRoomToyInitialization(world).invoke(mist,mist.execution.field0,0x2d8,1,0);
  s.field3c68.execution.field3c68=actor;
 }
 // SetShouldIBeDeleted 499cc0: the stored mist's setter first (its result is
 // ignored), then AlpoSprite's for the bottle. Both values are forwarded.
 function setDeleted(actor,flag){
  const mist=actor.execution.field3c68,removal=createNativeActorRemoval(world);
  if(!nil(mist))removal.removeAlpo(mist,flag);
  return removal.removeAlpo(actor,flag);
 }
 // RunClicksDropped 4a3a80: ToySprite's release, then (with a mist) foley 1 at
 // speed >= 30 and the mist restarted at the bottle point plus its offsets.
 function dropped(actor,first,second){
  const s=actor.execution;createNativeToyPickup(world,dispatch).release(actor,first,second);
  if(nil(s.field3c68))return;
  const effect=nativeToySprayEffect(actor),thrower=s.field3c48;
  if(effect&&(nil(thrower)||thrower!==world.global66a338&&
    (effect==='playerCase'||!activeRoomPetz(world).includes(thrower))))return;
  const bytes=nativeRuntimeMemoryFor(actor).bytes(actor),speed=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getFloat64(0x3bd0,true); //+27c 420b50
  if(!(speed<30)&&!Number.isNaN(speed))virtual(actor,0x2a8,1,-1);
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(24)),views=createNativeHeapRecordViews(heap,raw);
  try{
   const point=virtual(actor,0x34,views.record(0,8)),x=point.field0,y=point.field4,mist=s.field3c68,m=mist.execution;
   use('addNativeMistToCurrent4cdec0',(manager,a,index)=>createNativeSceneMembership(world).addToCurrent(manager,a,index),world.global66a810,mist,-1);
   createNativeFilmstripPlayback(world).reset(m.field3c24,0);createNativeFilmstripPlayback(world).selectNamed(m.field3c24,'UsedA');
   const bounds=createNativeFilmstripFrames(world).namedRectangle(m.field3c24,views.record(8,16),'UsedA');
   createNativeAlpoDrawPoint(mist,world).setDrawRect(bounds);
   dispatch(mist,m.field0,0x38,views.record(0,8),(x+m.field3c70)|0,(y+m.field3c74)|0);
   if(effect)shots.set(mist,{effect,hits:new WeakSet()});
   m.field3c6c=thrower;heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 // Sprite_Mist Host::RunUpdate 4a31f0, after AlpoSprite::RunUpdate (base). The
 // Love Potion's own update (module 100012f0) is the same body apart from the
 // romance step after a pet hit and its bowl test without the adjective 7 gate.
 function mistUpdate(actor,base){return runNativeSynchronousTask(mistUpdateTask(actor,base));}
 function* mistUpdateTask(actor,base){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(44)),views=createNativeHeapRecordViews(heap,raw);
  for(const n of[0,12,16,20])views.pointers.add(n);
  const vector=views.record(0,12),predicate=views.record(12,16),output=createNativeWorldFrameOutput(world);let predicated=false;
  vector.field0=null;vector.field4=0;vector.field8=0;
  const release=()=>{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);};
  try{
   const allocation=call('allocateNativePetConstruction',1);
   if(nil(allocation)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Sprite_Mist PetzNew failed.'),{nativeCode:error.code});}
   heap.bytes(allocation).fill(0);vector.field0=allocation;
   base(actor);
   const stack=s.field3c24.field114;
   // An exhausted queue parks the mist in the Crib and the update continues.
   const finished=(stack.field90|0)<=(stack.field98|0);
   if(finished){
    s.field3c6c=null;
    const crib=world.findNativeArea4ced30===undefined?createNativeAreaLookup(world).find(world.global66a810,'Crib'):call('findNativeArea4ced30',world.global66a810,'Crib',-1);
    use('moveNativeMistToArea4cdf00',(manager,a,scene,index)=>createNativeSceneMembership(world).moveToArea(manager,a,scene,index),world.global66a810,actor,crib,-1);
   }
   const shot=shots.get(actor);
   if(shot){
    if(finished)shots.delete(actor);
    yield* rayContacts(actor,shot);
   }else if((s.field3c24.field112&65535)===2)contacts(actor,vector,predicate,output,()=>{predicated=true;},()=>{predicated=false;});
   virtual(actor,0x1f8);
   release();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(predicated)output.destroyPredicate(predicate);release();}throw error;}
 }
 // A ray moves through seven frames. The Sleep Ray is only 30 pixels
 // wide, so the water spray's 30-pixel inset would remove its whole width.
 function* rayContacts(actor,shot){
  const contact=drawRect(actor),shell=world.getShlGlobals();
  if(shell?.flag2b||contact.field8<=contact.field0||contact.fieldc<=contact.field4)return;
  for(const target of activeRoomPetz(world)){
   const pet=target.execution;
   if(shot.hits.has(target)||pet.field3b64!==world.global66a820||!nil(pet.field3c38)||
      target===shell?.field2c8||(pet.field4900&65535)!==65535||pet.field4b64?.flag5bbb2||
      !overlap(contact,drawRect(target))||!exposed(actor,target))continue;
   shot.hits.add(target);
   if(shot.effect==='sleep')yield* createNativePetDiscipline(world).sleepRayTask(target);
   else createNativeActorRemoval(world).invoke(target,pet.field0,0x6c,1);
  }
 }
 function contacts(actor,vector,predicate,output,constructed,destroyed){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),own=drawRect(actor);
  // Contact rectangle: the mist draw rectangle with only its right edge pulled in by 30.
  const contact={field0:own.field0,field4:own.field4,field8:(own.field8-30)|0,fieldc:own.fieldc};
  // Port addition: ant poses share the mist's real contact frame and rectangle.
  world.nativeBackyardAnts?.spray(actor,contact);
  output.constructPredicate(predicate,0);constructed();
  const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const v=Reflect.get(o,k,o);return typeof v==='function'?v.bind(o):v;}});
  createNativeSceneCandidateQuery(adapter).query(world.global66a820,vector,predicate,0,0);
  output.destroyPredicate(predicate);destroyed();
  const types=createNativeGoalTargetTypes(world),love=!!module(actor,'mist').love;
  for(let i=0;i<(vector.field4|0);i++){
   const target=heap.pointerWords(vector.field0)[i],table=target.execution.field0;
   if(Number(types.invoke(target,table,0x10))&255){pet(actor,target,contact,love);continue;}
   if(Number(types.invoke(target,target.execution.field0,0x1c))&255){mouse(actor,target,contact);continue;}
   if(Number(types.invoke(target,target.execution.field0,0x20))&255)toy(actor,target,contact,love);
  }
 }
 // A pet partly behind the Case stays eligible while at least 50 pixels of its
 // width or height are uncovered; the hit test itself uses its full rectangle.
 function exposed(actor,target){
  const references=createNativePetStartupWorldReferences(world),heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(32)),views=createNativeHeapRecordViews(heap,raw);
  for(const n of[0,4,8,12,16,20,24,28])views.pointers.add(n);
  const temporary=ref=>{const next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}};
  let eligible=true;
  try{
   const first=references.caseReference(views.record(0,16));const behind=Number(createNativePetLocomotionCase(world).invoke(target,target.execution.field0,0x1b8,first.fieldc,1))&255;temporary(first);
   if(behind){
    const p=drawRect(target),width=(p.field8-p.field0)|0,height=(p.fieldc-p.field4)|0,second=references.caseReference(views.record(16,16)),c=drawRect(second.fieldc);
    let i={field0:p.field0,field4:p.field4,field8:p.field8,fieldc:p.fieldc};
    if(i.field0<c.field8&&i.field4<c.fieldc&&i.field8>c.field0&&i.fieldc>c.field4)i={field0:Math.max(i.field0,c.field0),field4:Math.max(i.field4,c.field4),field8:Math.min(i.field8,c.field8),fieldc:Math.min(i.fieldc,c.fieldc)};
    else i={field0:0,field4:0,field8:0,fieldc:0}; //439310
    temporary(second);
    eligible=((width-((i.field8-i.field0)|0))|0)>=50||((height-((i.fieldc-i.field4)|0))|0)>=50;
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  return eligible;
 }
 function pet(actor,target,contact,love){
  const s=actor.execution,hit=exposed(actor,target)&&overlap(contact,drawRect(target)),thrower=nil(s.field3c6c)?world.global66a338:s.field3c6c; //4ba5a0 when +3c6c is null
  createNativePetEventInsertion(world).invoke(target,target.execution.field0,0x790,hit?14:13,s.field3c68,thrower);
  if(hit&&love)romance(target);
 }
 // Love Potion 10001631..100017f6, after a hit: Pet+420 (4b8d30) lists the other
 // pets, and its byte result (1 when any) is the loop count, so only the first
 // listed pet is visited. A 40% roll on the mist (+2b8, 420b90) lets the sprayed
 // pet learn that pet (+764) when its Personality does not know it (5300d0) and
 // again when it has no pair row for it (530870); a further 35% roll runs
 // Pet+59c(peer, 1), the mating branch of the peer relationship update.
 function romance(target){
  const heap=nativeRuntimeMemoryFor(target),links=createNativeReferenceLink(world),table=target.execution.field0;
  const raw=call('allocateNativePetConstruction',1);
  if(nil(raw)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Love Potion PetzNew failed.'),{nativeCode:error.code});}
  heap.bytes(raw).fill(0);
  const vector={field0:raw,field4:0,field8:0};
  const row=index=>{const storage=vector.field0,views=createNativeHeapRecordViews(nativeRuntimeMemoryFor(storage),storage);for(const n of[0,4,8,12])views.pointers.add(index*16+n);return views.record(index*16,16);};
  const destroy=()=>{const count=vector.field4>>>0;for(let i=0;i<count;i++)destroyNativeReferenceArray([row(i)],0,1,world);if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);};
  const scratch=heap.registerStackStorage(new Uint8Array(24)),views=createNativeHeapRecordViews(heap,scratch);for(const n of[0,4,8,12])views.pointers.add(n);
  let reference=null;
  try{
   const count=Number(createNativeScriptSpriteSelection(world).invoke(target,table,0x420,vector,-1))&255;
   for(let i=0;i<count;i++){
    if(!(random()%100<40))continue;
    reference=constructNativeSpriteReference(views.record(0,16));links.assign(reference,row(i).fieldc);
    const knows=createNativePersonalityStartup(world).knows(target.execution.field3d44,reference); //+2ec 4cfde0, then 5300d0
    links.destroy(reference,0);reference=null;
    if(!(Number(knows)&255))createNativePetSocialPair(world).initialize(target,row(i).fieldc);
    const pair=views.record(16,8);pair.field0=1;pair.field4=0; //533170
    const peer=row(i).fieldc,guid=nativeRuntimeMemoryFor(peer).bytes(peer,0x39b4,16);
    if(!(Number(createNativePetGoalTargetInfo(world).pair(target.execution.field3d44,guid,pair))&255))createNativePetSocialPair(world).initialize(target,row(i).fieldc);
    if(random()%100<35)createNativePetPeerRelationshipUpdate(world).update(target,row(i).fieldc,1);
   }
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(reference)links.destroy(reference,0);heap.releaseStackStorage(scratch);destroy();}throw error;}
  heap.releaseStackStorage(scratch);destroy();
 }
 // Overlapping mice not in state 1: DetachSprites(-1,666), brain element 1 to 100,
 // and byte 3da4 when the bottle's adjective 7 is 26.
 function mouse(actor,target,contact){
  if(!overlap(contact,drawRect(target)))return;
  const t=target.execution;if(t.field3d00.field4===1)return; //XBrain::GetVal 45b580
  createNativeScriptSpriteAttachment(world).drop(target,-1,666);
  const heap=nativeRuntimeMemoryFor(target),traits=createNativeHeapRecordViews(heap,heap.readPointer(target,0x3d4c));traits.pointers.add(0x2c);
  const brain=traits.record(0x2c,44);createNativePetBiorhythmUpdate(world).traitVirtual(brain,brain.field0,0x10,100);
  const bottle=actor.execution.field3c68;if(!nil(bottle)&&adjective(bottle,7)===26)t.flag3da4=1;
 }
 // Overlapping toys: adjective 14 becomes 1 when zero; bowls (2 = 5) and seeds
 // (2 = 31) then rush, or with a mist adjective 7 of 23 gain 20 of adjective 17.
 // The Love Potion's update tests bowls without the adjective 7 = 4 exclusion.
 function toy(actor,target,contact,love){
  if(!overlap(contact,drawRect(target)))return;
  const property=(index,value)=>dispatch(target,target.execution.field0,0x190,index,value);
  if(adjective(target,14)===0)property(14,1);
  const fill=()=>{if(adjective(target,7)!==6)return;const value=(adjective(target,17)+20)|0;property(17,value<100?value:100);};
  if(adjective(target,2)===5&&(love||adjective(target,7)!==4)){if(adjective(actor,7)===23)fill();else dispatch(target,target.execution.field0,0x2f0,3);}
  if(adjective(target,2)===31){if(adjective(actor,7)===23)fill();else dispatch(target,target.execution.field0,0x2f8,3);}
 }
 function invoke(actor,table,slot,...args){
  const kind=nativeFamilyRoomToyKind(table);
  if(kind==='spra'&&slot===0x6c)return setDeleted(actor,...args);
  if(kind==='spra'&&slot===0x19c)return dropped(actor,...args);
  if(kind==='spra'&&slot===0x2ec)return dispense(actor);
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 return{construct,constructMist,adjectives,mistAdjectives,mistResources,dispense,hostStuff,setDeleted,dropped,mistUpdate,mistUpdateTask,invoke};
}
