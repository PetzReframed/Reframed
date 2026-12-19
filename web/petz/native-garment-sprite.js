import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeInteriorActorStorage,createNativeHeapRecordViews,nativeInteriorActorOffset} from './native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction,registerNativeExeFamilyRoomToy,nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeFamilyRoomToyDestruction} from './native-family-room-toy-destruction.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE,createNativeReferenceLink} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeLnzClothingDescriptors} from './native-lnz-clothing-descriptors.js';
import {createNativeLnzClothingConstruction,NATIVE_CLOTHING_VTABLES,createNativeLnzClothingRecordStorage,nativeLnzClothingAllocationView} from './native-lnz-clothing-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoPhysics} from './native-alpo-physics.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePetPicture} from './native-pet-picture.js';
import {createNativeClothingSlots} from './native-clothing-slots.js';
import {createNativeCaseDropTarget} from './native-case-drop-target.js';
import {registerNativeStarterToyTables,NATIVE_EDIBLE_TOY_TABLES} from './native-adoption-starter-toy-construction.js';
import {createNativeAdoptionToyDestruction} from './native-adoption-toy-destruction.js';
import {createNativeEdibleToyClicks} from './native-edible-toy-clicks.js';
import {createNativeLnzClothingAttachment} from './native-lnz-clothing-attachment.js';
// The EXE garment classes behind every .clo module (Clot 4967e0..496bb0). Sprite_Clot_Flat
// (constructor 496bb0, 0x3c94 bytes) is a Clot base (+0 table, +4 the pet it went on, +8 the
// species 2 (dog) and +14 the species 1 (cat) ClothingInfo* vectors) with a ToySprite at +0x20; GetSprite returns that
// ToySprite. Its own slots: +0 the module's deleting destructor, +24 GetIsClot (4cfdb0, true),
// +19c RunClicksDropped 496ef0, +204 GetHoldMagic 496cc0 (128,112; the host garments' own
// 100013d0 answers 50,50), +2a8 PlayFoleySound 496f80 (AlpoSprite 4a8ce0), +2d8 InitToy 496e40
// and each module's +2e4 InitToyExtraCode (10001110). The Clot table (5adc38, module 279c):
// +4 InitClot 4968d0, +8 DropOnPet 496960. Sprite_Clot_More (constructor 496fa0, 0x3cd4 bytes) is
// the same Clot base with a ToySprite3D (4ebf50) at +0x20. Its own slots: +0 the module's deleting
// destructor, +24 GetIsClot, +19c RunClicksDropped 4972c0, +2a8 496f80, +2b0 GetFreeBallToAttachTo
// 497350 (0, 0), +2d8 InitToy 4971c0 and the module's +2e4; the Pink Bow module also answers +31c
// (100013d0, 24) and +328 (100013e0, its +31c). Its other slots are ToySprite3D's, routed as the
// starter toys' (kind 'clotmore'). The module's own bodies come from its descriptor
// (native-garment-factory.js): GetHoldMagic (hold), the resting X and Y rotations +31c and +320
// with the initial +328 and +32c answering them (rest.x, rest.y) and the module tables when they
// differ from the class's usual layout (the Wedding Veil).
const fixed=address=>Object.freeze({address}),nil=x=>x===null||x===0||x===undefined;
export const NATIVE_GARMENT_SIZE=Object.freeze({flat:0x3c94,more:0x3cd4});
export const NATIVE_GARMENT_EXE_TABLES=Object.freeze({clot:fixed(0x5ad8e4),
 flat:Object.freeze({clot:fixed(0x5adc38),root:fixed(0x5ad948),host:fixed(0x5ad914),member:fixed(0x5ad904),head:fixed(0x5ad8f4)}),
 more:Object.freeze({clot:fixed(0x5adfe4),root:fixed(0x5adcac),host:fixed(0x5adc78),member:fixed(0x5adc68),head:fixed(0x5adc58)})});
// Module GetSprite (100012a0) stores: Clot +0, Host +3450, root +20, member +366c, the
// XSmartObject head through the vbtable at +150 (module 27b0) and the Host vbtable at +3454 (27a8);
// a More module's GetSprite the same stores from its own tables.
export const NATIVE_GARMENT_MODULE_TABLES=Object.freeze({flat:Object.freeze({clot:0x279c,host:0x2768,root:0x2478,member:0x2468,head:0x2458,vb:0x27b0,hostVb:0x27a8}),
 more:Object.freeze({clot:0x2814,host:0x27e0,root:0x24a8,member:0x2498,head:0x2488,vb:0x2828,hostVb:0x2820})});
// The XSmartObject head inside the actor (+0x20): Flat +3c68, More +3ca8 (ToySprite3D's tail ends there).
const HEAD=Object.freeze({flat:0x3c68,more:0x3ca8});
// InitToyExtraCode 10001110 (when its first argument is set): SetAdjValue rows [index, base,
// divisor] in order, a divisor drawing (rand>>2)%divisor+base with the table read before rand.
// The modules differ only in adjectives 6 and 7 (the descriptor's six and seven).
export const garmentAdjectiveRows=(six,seven)=>[[2,9,0],[6,six,0],[7,seven,0],[8,35,11],[9,35,11],[10,40,0],[11,45,11],[19,55,11],[23,90,11],[25,60,11],[26,20,11],[27,15,11],[35,15,11]];
const tables=new WeakMap(),garments=new WeakMap(),builders=new WeakMap(),clothesNames=new WeakMap(); //builders: the world that built each garment
export const isNativeGarmentTable=table=>garments.has(table);
export const NATIVE_GARMENT_SLOTS=Object.freeze({flat:Object.freeze([0,0x24,0x19c,0x204,0x2a8,0x2d8,0x2e4]),more:Object.freeze([0,0x24,0x19c,0x2a8,0x2b0,0x2d8,0x2e4])});
export const isNativeGarmentSlot=(table,slot)=>garments.get(table)?.slots.includes(slot)??false;
export function nativeGarmentTables(module,descriptor){
 const kind=descriptor?.kind;if(kind!=='flat'&&kind!=='more')throw Error(`Native garment ${module?.container} requires a Flat or More class.`);
 if(!tables.has(module)){const r=descriptor.tables??NATIVE_GARMENT_MODULE_TABLES[kind],at=HEAD[kind],opaque=rva=>Object.freeze({module,rva}),own={six:descriptor.six,seven:descriptor.seven,hold:descriptor.hold??[0x80,0x70],rest:descriptor.rest??{}};
  const t=Object.freeze({clot:opaque(r.clot),host:opaque(r.host),root:opaque(r.root),member:opaque(r.member),head:opaque(r.head),
   vb:Object.freeze({module,rva:r.vb,field0:-0x130,field4:at-0x130}),hostVb:Object.freeze({module,rva:r.hostVb,field0:-4,field4:at-0x3434})});
  const slots=[...NATIVE_GARMENT_SLOTS[kind],...(kind==='more'&&descriptor.hold?[0x204]:[]),...(own.rest.x!==undefined?[0x31c,0x328]:[]),...(own.rest.y!==undefined?[0x320,0x32c]:[])]; //a More module's own GetHoldMagic (the Petz 4 hats')
  tables.set(module,t);garments.set(t.root,{module,kind,slots,...own});
  if(kind==='flat')registerNativeExeFamilyRoomToy({root:t.root,host:t.host,member:t.member},'clot');
  else registerNativeStarterToyTables({root:t.root,host:t.host,member:t.member},'clotmore');}
 return tables.get(module);
}
export const nativeGarmentKind=table=>garments.get(table)?.kind??null;
// The Clot base of a garment's ToySprite (the toy at +0x20 of its allocation).
const clots=new WeakMap();
export function nativeGarmentClot(actor){
 const heap=nativeRuntimeMemoryFor(actor);if(!heap||nativeInteriorActorOffset(actor)!==0x20)throw Error('Native garment requires its ToySprite at +0x20.');
 const raw=heap.owner(actor);let c=clots.get(raw);if(!c){const v=createNativeHeapRecordViews(heap,raw);for(const o of[0,4,8,0x14])v.pointers.add(o);c={raw,base:v.record(0,0x20),dog:v.record(8,12),cat:v.record(0x14,12)};clots.set(raw,c);}
 return c;
}
export function createNativeGarmentSprite(world){
 const fail=n=>{throw Error(`Native garment requires ${n}.`);},native=e=>Number.isInteger(e?.nativeCode);
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native garment allocation failed.'),{nativeCode:e.code});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeClotGarmentStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}}
 const cursor=()=>'global66a338' in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
 // +28 of a pet and of the Case is 420c10: the live rectangle at +140.
 const drawRect=a=>{const r=a.execution;return{field0:r.field140,field4:r.field144,field8:r.field148,fieldc:r.field14c};};
 // Module GetSprite selector 0 (100012a0): PetzNew(size), the vbtables and the XSmartObject head,
 // the EXE constructor with flag 0 (the Clot vectors, ToySprite 4eb7d0, the Flat tables, +367d,
 // +3688 and +368a cleared), the module tables, then XDownload::InitDownload 4635d0 on the toy.
 function construct(module,descriptor,info,library){
  const kind=descriptor.kind,t=nativeGarmentTables(module,descriptor),raw=allocate(NATIVE_GARMENT_SIZE[kind]),heap=nativeRuntimeMemoryFor(raw),at=HEAD[kind];
  const actor=createNativeInteriorActorStorage(heap,raw,0x20,NATIVE_GARMENT_SIZE[kind]-0x20,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,actor.backing);
  for(const o of[0x3c60,at,at+4,at+8,...(kind==='more'?[0x3c9c]:[])])views.pointers.add(o);
  const tail=views.record(0x3c60,at-0x3c60),head=views.record(at,12),c=nativeGarmentClot(actor);
  for(let o=0x3c60;o<at;o+=4)Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>tail['field'+(o-0x3c60).toString(16)],set:v=>{tail['field'+(o-0x3c60).toString(16)]=v;}});
  Object.defineProperty(s,'field'+at.toString(16),{configurable:true,value:head});
  s.field130=t.vb;s.field3434=t.hostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);
  const vectors=[c.dog,c.cat];for(const v of vectors){v.field0=null;v.field4=0;v.field8=0;v.field0=allocate(0);} //463ff0(0)
  c.base.field0=NATIVE_GARMENT_EXE_TABLES.clot;
  try{createNativeFamilyRoomToyConstruction(world).constructBase(actor,0);}
  catch(e){if(native(e)){for(const v of[c.cat,c.dog])free(v.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw e;}
  // ToySprite3D 4ebf50 after the ToySprite part: its tables, then its tail (+3c68 .. +3ca4).
  if(kind==='more'){const e=NATIVE_EDIBLE_TOY_TABLES;s.field0=e[0];s.field3430.field0=e[1];s.field364c.field0=e[2];head.field0=e[3];
   s.field3c68=-1;s.field3c6c=-1;tail.flag10=0;s.field3c74=1000;s.field3c78=12;s.field3c84=0;s.field3c90=64;s.field3c7c=0;s.field3c88=0;s.field3c94=0;s.field3c80=0;s.field3c8c=-64;s.field3c98=0;s.field3c9c=null;s.field3ca0=0;s.field3ca4=1;}
  const x=NATIVE_GARMENT_EXE_TABLES[kind];c.base.field0=x.clot;s.field0=x.root;s.field3430.field0=x.host;s.field364c.field0=x.member;head.field0=x.head;
  s.flag365d=0;s.flag3668=0;s.flag366a=0;
  c.base.field0=t.clot;s.field3430.field0=t.host;s.field0=t.root;s.field364c.field0=t.member;head.field0=t.head;
  createNativeAdoptionStarterToyInitialization(world).download(actor,info,library);
  builders.set(actor,world);return actor;
 }
 // The garment's other virtuals: the ToySprite bodies the modules import.
 function toy(actor,table,slot,...args){
  if(isNativeGarmentSlot(table,slot))return invoke(actor,table,slot,...args);
  if(slot===0x6c)return createNativeActorRemoval(world).invoke(actor,table,slot,...args); //4a85e0
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args); //4a83c0
  if(slot===0x190){actor.execution['field'+(0x3ac4+Math.imul(args[0]|0,4)).toString(16)]=args[1]|0;return;} //SetAdjValue 4206d0
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  if(slot===0x144)return actor.execution.flag365d; //GetCaseable 4205b0
  if(slot===0x178)return actor.execution.flag366a; //GetSaveable 420680
  if(slot===0x210)return createNativeCaseDropTarget(world).children(actor); //4a8620
  return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
 }
 const adjective=(actor,index,value,table=actor.execution.field0)=>toy(actor,table,0x190,index,value);
 // InitToy 496e40(first, host): ToySprite::InitToy 4eb890, adjectives 0 = 1 and 0x15 = 15, string
 // 0x3ea of the module (its garment name), then InitClot(name, toy +3896 (the module path), toy +4).
 function initToy(actor,first,host){
  createNativeAdoptionStarterToyInitialization(world).initialize(actor,first,host);
  adjective(actor,0,1);adjective(actor,0x15,0xf);
  const s=actor.execution;
  return scratch(actor,0x100,(h,raw)=>{const name=h.bytes(raw);name.fill(0);
   const library=s.field4,handles=nil(library)?world.global663324:createNativeResourceLibrary(world).handles(library);if(handles===undefined)fail('global663324');
   const modules=nativeRuntimeMemoryFor(handles)?.pointerWords(handles)??handles;
   createNativeLoadStringA(world).loadStringA(modules[0],0x3ea,name,0x100);
   initClot(actor,name,h.bytes(actor,0x3896,0x104),s.field4);
   if(garments.get(s.field0)?.kind==='more')dressModel(actor);});
 }
 // Sprite_Clot_More::InitToy 4971c0 after InitClot: InitToyLnzAndScp (+318) with "Clothes"
 // (645a40), 0x3cd4 and no folder, so the toy is the one-ball \PtzFiles\Clothes\Clothes.lnz model;
 // then, if the +8 (species 2, the dog's) vector holds a ClothingInfo, Clothing::AddTo 429330 of its
 // first on the model LnZ's clothing (+3c9c +3218) with no Ballz and PutOnAll 428b80 on +3080.
 function dressModel(actor){
  const s=actor.execution,h=nativeRuntimeMemoryFor(actor);let names=clothesNames.get(h);if(!names){names=h.registerStaticStorage(Uint8Array.from([...'Clothes'].map(c=>c.charCodeAt(0)).concat(0)));clothesNames.set(h,names);}
  createNativeAdoptionStarterToyInitialization(world).invoke(actor,s.field0,0x318,names,0x3cd4,0); //ToySprite3D::InitToyLnzAndScp 4ec320
  const c=nativeGarmentClot(actor);if(!c.dog.field4)return;
  const clothing=s.field3c9c.field3218;createNativeLnzClothingConstruction(world).append(nativeLnzClothingAllocationView(clothing),nativeGarmentClothingInfo(nativeRuntimeMemoryFor(c.dog.field0).readPointer(c.dog.field0,0)));
  createNativeLnzClothingAttachment(actor,world).attach(clothing,s.field3080,0);
 }
 // Clot::InitClot 4968d0(name, file, library): "\Art\Sprites\Toyz\<name>\<name>.clz", then
 // ClothingInfo::InitFromFile 426070 into +8 for species 2 (the dog) and into +14 for species 1 (the cat).
 function initClot(actor,name,file,library){
  const c=nativeGarmentClot(actor),end=name.indexOf(0),text=String.fromCharCode(...name.subarray(0,end<0?name.length:end));
  return scratch(actor,0x100,(h,raw)=>{const path=h.bytes(raw);path.fill(0);const value=`\\Art\\Sprites\\Toyz\\${text}\\${text}.clz`;if(value.length>=0x100)fail('a path within the 256-byte sprintf buffer');
   for(let i=0;i<value.length;i++)path[i]=value.charCodeAt(i);
   const descriptors=createNativeLnzClothingDescriptors(world);descriptors.loadAll(c.dog,path,file,0,2,library);descriptors.loadAll(c.cat,path,file,0,1,library);});
 }
 function extra(actor,table,first){
  const g=garments.get(table);if(!(Number(first)&255))return;
  for(const [index,base,divisor] of garmentAdjectiveRows(g.six,g.seven)){if(!divisor){adjective(actor,index,base);continue;}
   const captured=actor.execution.field0,value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');adjective(actor,index,((value>>2)%divisor)+base,captured);}
 }
 // Clot::DropOnPet 496960(x, y): only while the current Area is the Salon. The first pet of the
 // Area (41b990, PetzMatch) whose rectangle holds the point, unless the point is also inside the
 // Case's rectangle and the pet is not in front of the Case (+1b4), gets the garment's vector
 // for its species on its nearest empty slot; then CreateHeadShot(0xf3) and Clot +4 = the pet.
 function dropOnPet(actor,x,y){
  const areas=createNativeAreaLookup(world),current=world.global66a820;
  if(current!==areas.find(world.global66a810,'Salon')&&!(world.restoredRoomSet&&current===areas.find(world.global66a810,'Clothes Closet')))return false;
  const v={field0:allocate(0),field4:0,field8:0},query=createNativeSceneCandidateQuery(world),links=createNativeReferenceLink(world);
  const filter={field0:NATIVE_PET_SCENE_PREDICATE,fieldc:0};filter.field4=filter;filter.field8=filter;
  const inside=r=>r.field0<=x&&x<r.field8&&r.field4<=y&&y<r.fieldc;
  try{
   const found=query.query(world.global66a820,v,filter,0,0);filter.field0=fixed(0x5a76d0);while(filter.field4!==filter)links.unlink(filter.field4);
   if(nil(found))return false;
   const heap=nativeRuntimeMemoryFor(v.field0);
   for(let i=0;i<v.field4;i++){const pet=heap.readPointer(v.field0,i*4),table=pet.execution.field0;
    if(!inside(drawRect(pet)))continue;
    const box=world.global66ab54,caseRect=drawRect(box); //Get_g_Case 4e0950, its +28
    if(inside(caseRect)&&!(Number(createNativeAlpoPhysics(world).invoke(pet,table,0x1b4,box,1))&255))continue;
    const info=pet.execution.field4b64,vector=info.field1414.field18===2?nativeGarmentClot(actor).dog:nativeGarmentClot(actor).cat; //+142c: the embedded LnZ (+1414)'s species (+18), as +462c is its +3218
    if(!createNativeClothingSlots(world).putOnNearestEmptySlot(info.field462c,pet,vector,{field0:x,field4:y}))continue;
    createNativePetPicture(world).capture(pet); //+474(0xf3)
    nativeGarmentClot(actor).base.field4=pet;return true;
   }
   return false;
  }finally{free(v.field0);}
 }
 // RunClicksDropped 496ef0: DropOnPet at the toy's centre (+34); if it fails, ToySprite's
 // RunClicksDropped 4ebb50. If it is worn: the pet gets event 15 (GoalClothed) with the toy and
 // the cursor, then the toy's foley 1 and its deletion (+6c(1)).
 function dropped(actor,first,second){
  const s=actor.execution;
  const point=scratch(actor,8,(h,raw,v)=>{const p=toy(actor,s.field0,0x34,v.record(0,8));return{x:p.field0,y:p.field4};});
  if(!dropOnPet(actor,point.x,point.y))return garments.get(s.field0)?.kind==='more'?createNativeEdibleToyClicks(world,toy).release(actor,first,second):createNativeToyPickup(world,toy).release(actor,first,second); //More 4972c0: ToySprite3D's 4ec7a0
  const pet=nativeGarmentClot(actor).base.field4;createNativePetEventInsertion(world).invoke(pet,pet.execution.field0,0x790,15,actor,cursor());
  toy(actor,s.field0,0x2a8,1,-1);toy(actor,s.field0,0x6c,1);
 }
 // The module's deleting destructor (10001540 -> 100013f0): the ToySprite part restored to
 // ToySprite's tables, its strip deleted and ~AlpoSprite (10001420); ~Clot 4967e0 deletes every
 // ClothingInfo in both vectors and frees them; ~XSmartObject on the head; bit 0 frees.
 function deleteActor(actor,flags=1){
  const c=nativeGarmentClot(actor),s=actor.execution,k=createNativeLnzClothingConstruction(world),more=garments.get(s.field0)?.kind==='more';
  if(more)createNativeAdoptionToyDestruction(world).edible(actor); //~ToySprite3D 4ec0e0: its model LnZ, then the ToySprite part
  else createNativeFamilyRoomToyDestruction(world).destroyToy(actor,true);
  c.base.field0=NATIVE_GARMENT_EXE_TABLES.clot;
  for(const v of[c.dog,c.cat]){const heap=nativeRuntimeMemoryFor(v.field0);for(let i=0;i<v.field4;i++){const r=heap.readPointer(v.field0,i*4);if(nil(r))continue;
   const kind=r.field0===NATIVE_CLOTHING_VTABLES.flat?'flat':'added';k.destroyRecord(r,kind);free(nativeRuntimeMemoryFor(r).owner(r));heap.writePointer(v.field0,i*4,null);}v.field4=0;}
  free(c.cat.field0);c.cat.field0=null;free(c.dog.field0);c.dog.field0=null;
  createNativeReferenceHeadDestruction(world).destroy(s['field'+HEAD[more?'more':'flat'].toString(16)]);
  if(Number(flags)&1)free(c.raw);return actor;
 }
 function invoke(actor,table,slot,...args){
  if(!garments.has(table))return call('invokeUnknownNativeGarmentVirtual',actor,table,slot,...args);
  if(slot===0)return deleteActor(actor,...args);
  if(slot===0x24)return 1; //4cfdb0
  if(slot===0x19c)return dropped(actor,...args);
  if(slot===0x204){const out=args[0],[x,y]=garments.get(table).hold;out.x=x;out.y=y;return out;}
  if(slot===0x2b0){const [,,a,b]=args;a.field0=0;b.field0=0;return;} //GetFreeBallToAttachTo 497350
  if(slot===0x31c)return garments.get(table).rest.x; //e.g. the Pink Bow's 100013d0 (24)
  if(slot===0x320)return garments.get(table).rest.y; //e.g. the Black Cap's 100013d0 (32)
  if(slot===0x328)return invoke(actor,actor.execution.field0,0x31c); //its +31c
  if(slot===0x32c)return invoke(actor,actor.execution.field0,0x320); //its +320
  if(slot===0x2a8)return createNativeAlpoEventSound(world,toy).handle(actor,...args); //496f80 -> 4a8ce0
  if(slot===0x2d8)return initToy(actor,...args);
  if(slot===0x2e4)return extra(actor,table,...args);
  return call('invokeUnknownNativeGarmentVirtual',actor,table,slot,...args);
 }
 // The pet input phase's Salon branch (4d2a38..4d2aef), for a click on a worn garment:
 // RemoveItemFromPet into the ClothingSpec (46d910: category, 64-byte file, 128-byte resource),
 // CreateHeadShot (+474(0xf3)), DLLNew(2, file, 0) cast XDownload->ToySprite, the pet's event 16
 // with the new garment and the cursor, its InitToy(1, 0), SetHolder(cursor, 0) (+220) and
 // foley 0. Each name is a service of native-pet-update-phases.js, with the pet first.
 function accessory(name,pet,...args){
  if(name==='queryPetUpdateAccessory'){const [clothing,ball,descriptor]=args,spec=new Uint8Array(0xc4),result=createNativeClothingSlots(world).removeItemFromPet(clothing,pet,ball,spec);
   descriptor.field0=new DataView(spec.buffer).getInt32(0,true);descriptor.field4.set(spec.subarray(4,0x44));descriptor.field44.set(spec.subarray(0x44,0xc4));return result;}
  if(name==='performPetUpdateAction'){if(args[0]!==0xf3)fail(`pet +474 with ${args[0]}`);return createNativePetPicture(world).capture(pet);}
  if(name==='loadPetUpdateAccessory'){const [type,file,selector]=args,h=nativeRuntimeMemoryFor(pet),b=call('getNativeClotGarmentStackBytes',pet,0x40);b.set(file);const raw=h.registerStackStorage(b);
   try{const r=createNativeDownloadLoading(world,h).load(type,raw,selector);h.releaseStackStorage(raw);return r;}catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}}
  if(name==='castPetUpdateAccessory'){const [d]=args,t=d?.execution?.field0??d?.field0;return nil(d)?null:world.castNativeHostToyDownload===undefined&&(nativeFamilyRoomToyKind(t)||garments.has(t))?d:call('castNativeHostToyDownload',d,'XDownload','ToySprite');}
  if(name==='notifyPetUpdateAccessory'){const [event,sprite,c]=args;return createNativePetEventInsertion(world).invoke(pet,pet.execution.field0,0x790,event,sprite,c);}
  // The garment's own virtuals run in the world that built it (the pet phase passes its scoped world).
  const [sprite,...rest]=args,own=builders.has(sprite)?createNativeGarmentSprite(builders.get(sprite)).toy:toy;
  if(name==='setPetUpdateAccessoryFlags')return own(sprite,sprite.execution.field0,0x2d8,...rest);
  if(name==='grabPetUpdateSprite')return own(sprite,sprite.execution.field0,0x220,...rest);
  if(name==='placePetUpdateAccessory')return own(sprite,sprite.execution.field0,0x2a8,...rest);
  return fail(name);
 }
 return{construct,invoke,toy,initToy,initClot,extra,dropOnPet,dropped,deleteActor,accessory};
}
export const NATIVE_GARMENT_ACCESSORY_SERVICES=Object.freeze(['queryPetUpdateAccessory','performPetUpdateAction','loadPetUpdateAccessory','castPetUpdateAccessory','notifyPetUpdateAccessory','setPetUpdateAccessoryFlags','placePetUpdateAccessory']);
// The ClothingInfo a pfvector slot holds.
export function nativeGarmentClothingInfo(value){
 if(value?.field0===NATIVE_CLOTHING_VTABLES.flat||value?.field0===NATIVE_CLOTHING_VTABLES.added||!(value instanceof Uint8Array))return value;
 const heap=nativeRuntimeMemoryFor(value),table=heap.readPointer(value,0);return createNativeLnzClothingRecordStorage(heap.bytes(value),table===NATIVE_CLOTHING_VTABLES.flat?'flat':'added');
}
