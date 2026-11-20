import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeFamilyRoomToyInitialization} from './native-family-room-toy-initialization.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetStartupWorldReferences,castNativeStartupArea} from './native-pet-startup-world-references.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyTables} from './native-family-room-toy-construction.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {NATIVE_UPDATE_INTERFACE_VTABLE} from './native-update-interface-construction.js';
import {isNativeBreedHostVtable} from './native-breed-construction.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {NATIVE_LEGACY_EXOTIC_SEEDS} from './native-legacy-exotic-seeds.js';
import {NATIVE_LEGACY_SUNFLOWER_SEEDS as sunflower} from './native-legacy-sunflower-seeds.js';

// Sprite_TBox 4a28b0..4a4f50 (tables 5b46a4/5b4670/5b4660/5b4650) and the
// Sprite_Trea it dispenses, 4a4870..4a49fb (tables 5b4350/5b431c/5b430c/5b42fc),
// as reused by nine treat box modules. Each module keeps its own destructors,
// box +2a8 foley, both +2e4 adjective setters, the treat +2e0 loader and the box
// +2f0 that calls DLLNew(2, its own path, selector 1). Popcorn, Cotton Candy and
// Olive override FixRects only to change the inner rectangle's height. Box
// fields 3c68..3c74 hold that inner rectangle; the treat sits at its centre.
// Reframed fix: the treat takes the inner rectangle as its grab rectangle, so in
// those three only the top 5 or 10 rows give a treat although the treats drawn in
// the box art reach further down. Outside the Case the treat's grab rectangle runs
// to 'press' rows below the top instead: the last row of visible treats (olives
// rows 1..33 of the 44-row dish) or the front flap's edge (popcorn and cotton
// candy, rows 3..24 of 71). The inner rectangle itself is unchanged.
const box=(six,seven)=>[[2,32],[6,six],[7,seven],[8,55,11],[9,55,11],[10,28,5],[11,90,11],[19,15,11],[26,5,11]];
const treat=(six,seven,eleven=90,thirteen=90)=>[[2,33],[6,six],[7,seven],[8,5,6],[9,5,11],[10,28,5],[11,eleven,11],[12,100],[13,thirteen,11],[23,15,11],[26,15,11]];
const art=(folder,name)=>({film:`${folder}Trea_${name}.spr`,banner:`${folder}BEvent_Trea_${name}.txt`});
const toyz=code=>`\\Art\\Sprites\\Toyz\\TBox_${code}\\`;
const L1=[0x34b0,0x348c],L2=[0x34c0,0x349c];
// Bacon Treat Box and Spider Snacks Box come from a newer SDK. Both classes
// also override +40, +198, +19c and +200, which play these default grabbed,
// dropped and resting groups after the named base ('toy' 4ebad0, 'alpo' 4a76f0).
// Bacon's treat loads a sound list, and its box (+2e0) loads its own art.
const sdk=code=>{const folder=`\\Art\\Sprites\\Toyz\\${code}\\`;return{film:`${folder}${code}.spr`,away:`${folder}${code}_Away.spr`,sounds:`${folder}Sounds_${code}.txt`,banner:`${folder}BEvent_${code}.txt`};};
const A=['GrabbedAstill','DroppedAanim','RestingAstill'];
const seedBox=[[2,30],[6,9],[7,27],[8,55,11],[9,55,11],[10,28,5],[11,10,11],[19,15,11],[26,5,11]];
const seedArt=code=>{const folder=`\\Art\\Sprites\\Toyz\\SBox_${code}\\`;return{film:`${folder}Seed_${code}.spr`,away:`${folder}Seed_${code}_Away.spr`,banner:`${folder}BEvent_Seed_${code}.txt`};};
// Rows are (adjective, value) then (adjective, base, rand modulus); 'heart' is Candy Hearts' variant switch.
const MODULES=Object.freeze({
 'Toyz/Coal Bag.toy':{coal:true,films:[0x4884,0x4860]}, //selector1 module Petz5Filmstrip tables only; no TBox behavior

 'Toyz/Carrot Seeds.toy':{box:seedBox,seed:true,...seedArt('C1'),films:[0x38f0,0x38cc],inner:[15,20]},
 'Toyz/Beef Treat Box.toy':{box:box(9,1),treat:treat(9,1),...art(toyz('B1'),'B1'),films:L1},
 'Toyz/Bone Treat Box.toy':{box:box(0,1),treat:treat(0,1),...art(toyz('O1'),'O1'),films:L1},
 'Toyz/Candy Hearts.toy':{box:box(9,5),treat:[[2,33],['heart'],...treat(0,5).slice(2),[17,5]],film:null,hearts:['H1','H2','H3'].map(n=>`${toyz('H1')}Trea_${n}.spr`),banner:`${toyz('H1')}BEvent_Trea_H1.txt`,films:L1},
 'Toyz/Chicken Treat Box.toy':{box:box(9,0),treat:treat(9,0),...art(toyz('C1'),'C1'),films:L1},
 'Toyz/Cotton Candy Treat Box.toy':{box:box(7,5),treat:treat(7,5,90,10),...art(toyz('P1'),'C2'),films:L2,inner:[5,10],press:25},
 'Toyz/Fish Treat Box.toy':{box:box(4,2),treat:treat(4,2),...art(toyz('F1'),'F1'),films:L1},
 'Toyz/Healthy Treat Box.toy':{box:box(9,28),treat:treat(9,0,70),...art('\\Art\\NewDownloads\\Toyz\\TBox_L1\\','L1'),films:L1},
 'Toyz/Olive Treat Dish.toy':{box:box(3,2),treat:treat(3,2),...art(toyz('O2'),'O2'),films:L2,inner:[5,5],press:34,dish:true},
 'Toyz/Popcorn Treat Box.toy':{box:box(0,5),treat:treat(0,5,90,10),...art(toyz('P1'),'P1'),films:L2,inner:[5,10],press:25},
 'Toyz/Bacon Treat Box.toy':{box:box(9,1),treat:treat(9,1),film:sdk('Trea_B2').film,sounds:sdk('Trea_B2').sounds,banner:sdk('Trea_B2').banner,boxArt:sdk('TBox_B2'),films:L2,grabs:{tbox:['toy','BaconTreatsBagGrabbedstill','BaconTreatsBagDropanim','BaconTreatsBagstill'],treat:['alpo','BaconTreatHeldstill','BaconTreatDropanim','BaconTreatstill']}},
 'Toyz/Spider Snacks Box.toy':{box:box(9,1),treat:treat(9,1),...art(toyz('S1'),'S1'),films:L2,grabs:{tbox:['alpo',...A],treat:['alpo',...A]}},
 // Daisy and Tulip Seeds: Sprite_SBox 4a2700..4a2c6b (tables 5b2e4c/5b2e18/5b2e08/5b2df8)
 // has Sprite_TBox's slot layout and shares InitToyHostStuff, GetNewSeed (GetNewTrea)
 // and RemAlpoExtraCode with it. Its own GetDropTest 4a28d0 (GetSBoxable +158, byte
 // 3661), MoveAlpoInside 4a29b0 (deletes a returning adjective-31 seed) and FixRects
 // 4a2a40 (15 high in the Case, 20 elsewhere) differ only in those constants. The
 // module's box +2e4 10001350, +2a8 10001450 and +2f0 100016d0 match the treat
 // boxes' shapes; selector 1 builds the Sprite_Seed (native-sprite-seed.js).
 'Toyz/Carnation Seeds.toy':{box:seedBox,seed:true,...seedArt('C2'),films:[0x34f0,0x34cc],inner:[15,20]},
 'Toyz/Rose Seeds.toy':{box:seedBox,seed:true,...seedArt('R1'),films:[0x34f0,0x34cc],inner:[15,20]},
 'Toyz/Violet Seeds.toy':{box:seedBox,seed:true,...seedArt('V1'),films:[0x34f0,0x34cc],inner:[15,20]},
 'Toyz/Daisy Seeds.toy':{box:seedBox,seed:true,...seedArt('D1'),films:[0x34f0,0x34cc],inner:[15,20]},
 'Toyz/Tulip Seeds.toy':{box:seedBox,seed:true,...seedArt('T1'),films:[0x34f0,0x34cc],inner:[15,20]},
 // Exotic Seeds I/II (P4): Sprite_SBox 49e1d0.. equals the P5 bodies under the compatible
 // layout. Box +2e4 1f70 writes seedBox, +2a8 2070 and +2f0 2290 match; FixRects 1db0 keeps
 // 15/36 and compares P4's g_Case pointer directly. Flower +2e0 1210 loads the converted
 // .spr artwork named by its original .flm paths, with module tables 37bc/379c.
 ...Object.fromEntries(NATIVE_LEGACY_EXOTIC_SEEDS.modules.map(m=>[m.container,{box:seedBox,seed:true,...m.art,films:NATIVE_LEGACY_EXOTIC_SEEDS.films,inner:NATIVE_LEGACY_EXOTIC_SEEDS.inner,directCase:true,legacy:true}])),
 // Sunflower Seeds (P3): EXE Sprite_SBox 4fc530.. with P5 semantics (inner 15/20; FixRects
 // 4fc860 compares g_Case directly); module 1390/1490/17b0 and seed art 1150.
 [sunflower.container]:{box:seedBox,seed:true,...sunflower.art,films:sunflower.films,inner:sunflower.inner,directCase:true,legacy:true},
 // Flowers.toy's Sprite_BFly_X1 (+2e0 10001440) builds its filmstrip with the module tables 58d0/58ac.
 'Toyz/Flowers.toy':{butterfly:true,films:[0x58d0,0x58ac]},
});
export const NATIVE_SPRITE_TREAT_BOX_MODULES=Object.freeze(Object.keys(MODULES).filter(k=>!MODULES[k].seed&&!MODULES[k].butterfly&&!MODULES[k].coal));
export const NATIVE_SPRITE_SEED_BOX_MODULES=Object.freeze(Object.keys(MODULES).filter(k=>MODULES[k].seed&&!MODULES[k].legacy)); //stock modules; legacy candidates stay explicit
// Candy Hearts' treat holds its heart (3c68) and banner index (3c6c) before its head.
export const nativeSpriteTreatHead=module=>module?.container==='Toyz/Candy Hearts.toy'?0x3c70:0x3c68;
export const NATIVE_SPRITE_TREAT_BOX_SLOTS=Object.freeze([0x1a8,0x2a8,0x2ec,0x2f0]);
export function isNativeTreatBoxModuleSlot(table,slot){
 const kind=nativeFamilyRoomToyKind(table),data=MODULES[table?.module?.container];
 if(!data?.grabs||(kind!=='tbox'&&kind!=='treat'))return false;
 return [0x40,0x198,0x19c,0x200].includes(slot)||(slot===0x2e0&&kind==='tbox'&&!!data.boxArt);
}
const films=new WeakMap();
// Treat +2e0 builds its Petz5Filmstrip with module-local tables (destructor only).
export function nativeTreatFilmstripTables(module){nativeFamilyRoomToyTables(module,true);if(!films.has(module)){const[root,member]=MODULES[module.container].films;films.set(module,Object.freeze({root:Object.freeze({module,rva:root}),member:Object.freeze({module,rva:member})}));}return films.get(module);}
export const isNativeTreatFilmstripTable=table=>!!table?.module&&films.get(table.module)?.root===table;
const ANY=Object.freeze({address:0x5a79b8}); //Match vtable: accept-all predicate
const nil=value=>value===null||value===0||value===undefined;

export function createNativeSpriteTreatBox(world,invokeVirtual){
 const fail=name=>{throw Error(`Native Sprite_TBox requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const random=()=>{const value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');return value>>2;};
 const half=value=>Math.trunc(value/2)|0;
 const module=(actor,kind)=>{const table=actor.execution.field0,found=MODULES[table?.module?.container];if(nativeFamilyRoomToyKind(table)!==kind||!found)fail(`canonical ${kind} module table`);return found;};
 const owner=host=>{const heap=nativeRuntimeMemoryFor(host);return createNativeActorStorage(heap,heap.owner(host));};
 // Constructor tails 4a4a9e..4a4ad2 and 4a490d..4a491f.
 function construct(actor){const s=actor.execution;s.flag365c=1;s.flag365d=1;s.flag365e=1;s.flag3660=1;s.field366c=5;s.field3c68=0;s.field3c6c=0;s.field3c70=0;s.field3c74=0;return actor;}
 function constructTreat(actor){const s=actor.execution;s.flag365e=1;s.flag3661=1;s.flag3662=1;s.flag366a=0;return actor;}
 const setAdjective=(s,index,value)=>{s[`field${(0x3ac4+Math.imul(index,4)).toString(16)}`]=value|0;}; //+190 4206d0
 function write(actor,rows,first){
  const s=actor.execution;if(!(Number(first)&255))return;
  for(const row of rows){
   if(row[0]==='heart'){const six=[7,0,4][s.field3c68];if(six!==undefined)setAdjective(s,6,six);continue;}
   setAdjective(s,row[0],row.length===2?row[1]:row[1]+(random()%row[2]));
  }
 }
 const adjectives=(actor,first)=>write(actor,module(actor,'tbox').box,first); //module +2e4 10001300
 const treatAdjectives=(actor,first)=>write(actor,module(actor,'treat').treat,first); //module +2e4 100011e0
 // Treat +2e0 10001110: one filmstrip and the banner list; Candy Hearts first
 // draws its heart and afterwards a banner line.
 function treatResources(actor){
  const s=actor.execution,data=module(actor,'treat');
  if(data.hearts)s.field3c68=random()%3;
  filmstrip(actor,'field3c24',data.hearts?data.hearts[s.field3c68]:data.film);
  if(data.sounds)sounds(actor,data.sounds);
  banner(actor,data.banner);
  if(data.hearts){const count=s.field3654|0;if(count===0)fail('nonfaulting IDIV at 100011ed');s.field3c6c=random()%count;}
 }
 // Bacon box +2e0 100015f0: InitToyResources 4eb900 with the fixed name
 // TBox_B2 and the module's filmstrip tables.
 function boxResources(actor){const art=module(actor,'tbox').boxArt;filmstrip(actor,'field3c24',art.film);filmstrip(actor,'field3c60',art.away);sounds(actor,art.sounds);banner(actor,art.banner);}
 function filmstrip(actor,field,path){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),strips=createNativeFilmstripLoading(world);
  const raw=call('allocateNativePetConstruction',0x150);
  if(nil(raw)){const state=call('getRawMemoryErrorState');state.code=1;state.parameter='336';call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Filmstrip allocation failure.'),{nativeCode:state.code});}
  heap.bytes(raw).fill(0);
  try{use('constructNativePetz5Filmstrip',(r,library)=>strips.construct(r,library),raw,s.field4);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
  const tables=nativeTreatFilmstripTables(s.field0.module);raw.field0=tables.root;raw.field8=tables.member;s[field]=raw;
  if(path!==undefined)use('loadNativePetz5Filmstrip',(strip,p)=>strips.load(strip,p),s[field],path);
  s[field].field112=0;
 }
 const sounds=(actor,path)=>use('loadNativeStarterToySounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,path); //XSoundInit 48ba90
 function banner(actor,path){const heap=nativeRuntimeMemoryFor(actor),member=actor.execution.field364c,views=createNativeHeapRecordViews(heap,heap.owner(actor));use('loadNativeStarterToyBanner',(a,m,t,p,v)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,v),actor,member,member.field0,path,views.record(0x3650,12));}
 // InitToyHostStuff 4a28b0: an open, empty Host, then the first treat.
 function hostStuff(actor){createNativeHostInitialization(actor,world).init(actor.execution.field3430,1,0,0);return newTreat(actor);}
 // Module +2f0: DLLNew(2, own path, 1) cast from XDownload to ToySprite.
 function dispense(actor){
  const path=`\\Resource\\${actor.execution.field0.module.container.replaceAll('/','\\')}`,heap=nativeRuntimeMemoryFor(actor);
  const value=use('loadNativeHostToyDownload',(type,p,selector)=>createNativeDownloadLoading(world,heap).load(type,p,selector),2,path,1);
  if(nil(value))return null;if(world.castNativeHostToyDownload===undefined&&nativeFamilyRoomToyKind(value?.execution?.field0??value?.field0))return value; //__RTDynamicCast XDownload->ToySprite of a known toy class
  return call('castNativeHostToyDownload',value,'XDownload','ToySprite');
 }
 // GetNewTrea 4a2c30: InitToy(1,0), then the box's Host +14.
 function newTreat(actor){
  const item=dispense(actor);if(nil(item))return;
  createNativeFamilyRoomToyInitialization(world).invoke(item,item.execution.field0,0x2d8,1,0);
  return moveInside(actor,item,null);
 }
 const adjective=(sprite,index)=>{const table=sprite.execution.field0;return nativeFamilyRoomToyKind(table)?dispatch(sprite,table,0x18c,index):createNativePetSocialObjects(world).actorVirtual(sprite,table,0x18c,index);};
 // MoveAlpoInside 4a4c90: a treat moved in from elsewhere is deleted; anything
 // else is centred and clipped to the inner rectangle, then Host::MoveAlpoInside
 // 4c1c60 calls Oberon::MoveAlpoToHost(sprite, host, -1).
 function moveInside(actor,sprite,from){
  const s=actor.execution;
  if(adjective(sprite,2)===(module(actor,'tbox').seed?31:33)&&!nil(from)){createNativeActorRemoval(world).removeAlpo(sprite,1);return 1;}
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(8));
  try{
   createNativeAlpoDrawPoint(sprite,world).setDrawPoint(createNativeHeapRecordViews(heap,raw).record(0,8),half(s.field3c68+s.field3c70),half(s.field3c6c+s.field3c74));
   treatGrab(actor,sprite);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  createNativeSceneMembership(world).moveToArea(world.global66a810,sprite,s.field3430,-1);return 1;
 }
 // SetGrabRect 4209a0 copies the box's inner rectangle into the child's 3bb0.
 function grabRect(sprite,s){const heap=nativeRuntimeMemoryFor(sprite),base=heap.bytes(sprite).byteOffset-heap.bytes(heap.owner(sprite)).byteOffset,clip=createNativeHeapRecordViews(heap,heap.owner(sprite)).record(base+0x3bb0,16);clip.field0=s.field3c68;clip.field4=s.field3c6c;clip.field8=s.field3c70;clip.fieldc=s.field3c74;return clip;}
 // Reframed fix (see MODULES 'press'): outside the Case the treat of the Olive,
 // Popcorn and Cotton Candy boxes grabs down to the visible treats' last row.
 function treatGrab(actor,sprite){const s=actor.execution,press=module(actor,'tbox').press,clip=grabRect(sprite,s);if(press&&!inTheCase(actor))clip.fieldc=(s.field3c6c+press)|0;return clip;}
 const inTheCase=actor=>{const parent=castHost(actor.execution.field3b64),target=world.global66ab54;return nil(parent)?nil(target):parent===target;}; //FixRects' parent == g_Case
 // RemAlpoExtraCode 4a4d20 (before AlpoSprite's 4a7e00): an emptied box refills at once.
 function removed(actor){if(count(actor)===0)return virtual(actor,0x2ec);}
 function query(){
  const base=createNativeSceneCandidateQuery(world);
  const test=(filter,table,slot,candidate,...rest)=>{
   if(table!==ANY)return call('invokeNativeSceneCandidatePredicate',filter,table,slot,candidate,...rest);
   if(slot===0x14)return 1;
   if(nil(candidate)||(Number(base.invokeActor(candidate,0x68))&255))return null;
   return filter.fieldc===2?null:candidate;
  };
  return createNativeSceneCandidateQuery(new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return test;const x=o[k];return typeof x==='function'?x.bind(world):x;}}));
 }
 const match=()=>({field0:ANY,field4:null,field8:null,fieldc:0});
 const count=actor=>query().count(actor.execution.field3430,match(),0); //GetHostSize 49e320
 function castHost(host){ //59430c(host,0,Host,AlpoSprite,0)
  if(nil(host))return null;const table=host.field0;
  if([NATIVE_AREA_TABLES.root,NATIVE_AREA_TABLES.crib,NATIVE_DOWNLOAD_AREA_TABLES.root,NATIVE_UPDATE_INTERFACE_VTABLE].includes(table)||isNativeAdoptionAreaTable(table)||isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table))||isNativeEditorAreaTable(table))return null;
  if(isNativeBreedHostVtable(table)||table===NATIVE_CASE_TABLES.host)return owner(host);
  return call('castNativeHost',owner(host),host,'AlpoSprite');
 }
 // FixRects 4a4d50: when moved (or forced), recapture the draw rectangle, keep
 // the inner rectangle 20 high in the Case and 25 elsewhere, and recentre every
 // child. On every call, moved or not (the unmoved branch 4a4f2e rejoins at
 // 4a4ee5), the last child takes the rectangle as its grab rectangle.
 function fixRects(actor,force){
  const s=actor.execution,data=module(actor,'tbox'),heap=nativeRuntimeMemoryFor(actor),scratch=heap.registerStackStorage(new Uint8Array(0x30)),views=createNativeHeapRecordViews(heap,scratch);
  views.pointers.add(0);const vector=views.record(0,12);vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',0);
  try{
   query().enumerate(s.field3430,vector,match(),0); //GetHostList 4c0c90
   const listed=[];for(let i=0;i<(vector.field4|0);i++)listed.push(heap.readPointer(vector.field0,i*4));
   if((Number(s.flag3bcc)&255)||(Number(force)&255)){
    s.flag3bcc=0; //+23c SetMoved(0)
    const rect=virtual(actor,0x28);s.field3c68=rect.field0;s.field3c70=rect.field8;s.field3c6c=rect.field4;s.field3c74=rect.fieldc;
    const parent=castHost(s.field3b64);for(const n of[16,20,24,28])views.pointers.add(n);
    let inCase;if(data.directCase){const target=world.global66ab54;inCase=nil(parent)?nil(target):parent===target;} //P4 module: cmp [g_Case+c]
    else{const temporary=createNativePetStartupWorldReferences(world).caseReference(views.record(16,16));inCase=parent===temporary.fieldc;createNativeReferenceLink(world).detach(temporary);}
    const[caseHeight,height]=data.inner??[20,25];s.field3c74=(s.field3c6c+(inCase?caseHeight:height))|0;
    for(const child of listed)createNativeAlpoDrawPoint(child,world).setDrawPoint(views.record(32,8),half(s.field3c68+s.field3c70),half(s.field3c6c+s.field3c74));
   }
   if(listed.length)treatGrab(actor,listed.at(-1));
  }finally{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(scratch);}
 }
 // GetDropTest 4a4bb0: 2 takes a TBoxable sprite (+15c 420610, flag3662) over
 // the inner rectangle or under the cursor; GetMoreRoom 4cfdb0 is always true.
 function accepts(actor,target){
  const s=actor.execution,inside=p=>p.x>=s.field3c68&&p.x<s.field3c70&&p.y>=s.field3c6c&&p.y<s.field3c74;
  if(!inside(createNativeFramePointVirtuals(world).invoke(target,target.execution.field0,0x34))){const shell=call('getShlGlobals');if(!inside({x:shell.field2f8|0,y:shell.field2fc|0}))return 0;}
  if(Number(module(actor,'tbox').seed?target.execution.flag3661:target.execution.flag3662)&255)return 2; //GetSBoxable 420600 for a seed box
  return nil(s.field3b64)||nil(castNativeStartupArea(s.field3b64,world))?0:1;
 }
 // Module +2a8: pickups (0) play a lift sound (4 or 5), drops and slides (1, 4)
 // the surface sound then one of four drop sounds. Olive Treat Dish plays its one
 // sound only on a type3 area cell or above speed 10, like Sprite_Bowl.
 function foley(actor,event,flavor){
  const data=module(actor,'tbox'),sounds=createNativeAlpoEventSound(world,dispatch);
  if(event!==1&&event!==4&&(data.dish||event!==0))return sounds.handle(actor,event,flavor);
  if(event!==0)virtual(actor,0x2ac);
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x28)),views=createNativeHeapRecordViews(heap,raw);
  try{
   let id;
   if(data.dish){const area=world.global66a820,point=virtual(actor,0x34,views.record(0,8));if(sounds.areaVirtual(area,area.field0,0xb8,point)===3||speed(actor)>10)id=0;}
   else id=event===0?4+(random()%2):random()%4;
   if(id!==undefined)use('playNativeSpriteTreatBoxSound',(...a)=>createNativeFamilyRoomBackgroundPhases(world).sound(...a),actor,views.record(8,20),id,0,100,0,0); //+2a4
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const speed=actor=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(0x3bd0,true);}; //+27c 420b50
 // Candy Hearts treat Host +8 10001390, after ToySprite::RunUpdate: while held,
 // its banner line becomes the shared event banner.
 function afterUpdate(actor){
  const s=actor.execution;if(!module(actor,'treat').hearts||!(Number(virtual(actor,0x1d0))&255))return;
  if(!(s.field3c6c<(s.field3654|0)))return;
  if(world.global647d28===undefined)fail('global647d28 banner storage');
  const heap=nativeRuntimeMemoryFor(actor);heap.bytes(world.global647d28,0,576).set(heap.bytes(s.field3650,s.field3c6c*576,576));
 }
 // Module +40 (Bacon 10001e30, Spider 10001b80; the treats' copies match):
 // recentre the draw rectangle on (x, y) through +2c and +4c(1) and return
 // (x, y) as given, without Alpo's hold-point offset (4a82b0).
 function setPoint(actor,out,x,y){
  const r=virtual(actor,0x28),left=r.field0|0,top=r.field4|0,right=r.field8|0,bottom=r.fieldc|0,dx=(x-half((left+right)|0))|0,dy=(y-half((top+bottom)|0))|0;
  createNativeAlpoDrawPoint(actor,world).setDrawRect({field0:(left+dx)|0,field4:(top+dy)|0,field8:(right+dx)|0,fieldc:(bottom+dy)|0}); //+2c 4a8040
  virtual(actor,0x4c,1);out.field0=x;out.field4=y;return out;
 }
 const groups=actor=>{const kind=nativeFamilyRoomToyKind(actor.execution.field0);return module(actor,kind).grabs[kind];};
 const animated=actor=>{const s=actor.execution;return !!(Number(s.flag3666)&255)&&!nil(s.field3c24)&&virtual(actor,0x18c,5)===-1;};
 const reset=(film,value)=>use('resetNativeToyPickupFilmstrip',(f,v)=>createNativeFilmstripPlayback(world).reset(f,v),film,value),select=(film,name)=>use('selectNativeToyPickupFilmstrip',(f,n)=>createNativeFilmstripPlayback(world).selectNamed(f,n),film,name); //435b00, 4351a0
 // Module +198: the base pickup, then Reset(1), the grabbed group and +1f8,
 // then the event banner.
 function grabbed(actor,name){
  const s=actor.execution,[base,fallback]=groups(actor),pickup=createNativeToyPickup(world,dispatch);
  if(base==='toy')pickup.pickup(actor,name);else pickup.basePickup(actor);
  if(animated(actor)){reset(s.field3c24,1);select(s.field3c24,nil(name)?fallback:name);virtual(actor,0x1f8);}
  if(s.field3654!==0){if(world.global647d28===undefined)fail('global647d28 banner storage');const heap=nativeRuntimeMemoryFor(actor);heap.bytes(world.global647d28,0,576).set(heap.bytes(s.field3650,0,576));}
 }
 // Module +19c: Alpo's release, then Reset(0) and the dropped and resting
 // groups. Unlike ToySprite 4ebb50 it never calls +208.
 function dropped(actor,first,second){
  const s=actor.execution,[,,drop,rest]=groups(actor);createNativeToyPickup(world,dispatch).baseRelease(actor);
  if(!animated(actor))return;
  reset(s.field3c24,0);select(s.field3c24,nil(first)?drop:first);select(s.field3c24,nil(second)?rest:second);
 }
 // Module +200: ToySprite::Removed 4ebe10 with the module's own defaults.
 function removedFromHost(actor,host,first,second){const[,held,,rest]=groups(actor);return createNativeToySceneMembership(world).removed(actor,host,nil(first)?held:first,nil(second)?rest:second);}
 function invoke(actor,table,slot,...args){
  if(isNativeTreatBoxModuleSlot(table,slot)){
   if(slot===0x40)return setPoint(actor,...args);
   if(slot===0x198)return grabbed(actor,...args);
   if(slot===0x19c)return dropped(actor,...args);
   if(slot===0x200)return removedFromHost(actor,...args);
   return boxResources(actor);
  }
  if(slot===0x1a8)return 1;
  if(slot===0x2a8)return foley(actor,...args);
  if(slot===0x2ec)return newTreat(actor);
  if(slot===0x2f0)return dispense(actor);
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 // The seed module's data for its Sprite_Seed (+2e0 10001110).
 const seedModule=actor=>{const found=MODULES[actor.execution.field0?.module?.container];if(!found?.seed)fail('canonical seed module table');return found;};
 return{seedModule,filmstrip,banner,construct,constructTreat,adjectives,treatAdjectives,treatResources,boxResources,hostStuff,dispense,newTreat,moveInside,removed,count,fixRects,accepts,foley,afterUpdate,invoke};
}
