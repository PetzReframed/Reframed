import {nativeFamilyRoomToyKind,nativeFamilyRoomToyTables} from './native-family-room-toy-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';

// Each pillow module's InitToyResources override names its banner file (Blue Tasselled
// Pillow 10001110 reads it from the Pill_R2 folder).
const PILLOW_BANNERS=Object.freeze({'Toyz/Red Pillow.toy':'\\Art\\Sprites\\Toyz\\Pill_R1\\BEvent_Pill_R1.txt','Toyz/Red Round Pillow.toy':'\\Art\\Sprites\\Toyz\\Pill_R2\\BEvent_Pill_R2.txt','Toyz/Satin Pillow.toy':'\\Art\\Sprites\\Toyz\\Pill_H1\\BEvent_Pill_H1.txt','Toyz/White Pillow.toy':'\\Art\\Sprites\\Toyz\\Pill_W1\\BEvent_Pill_W1.txt','Toyz/Blue Pillow.toy':'\\Art\\Sprites\\Toyz\\Pill_B1\\BEvent_Pill_B1.txt','Toyz/Blue Tasselled Pillow.toy':'\\Art\\Sprites\\Toyz\\Pill_R2\\BEvent_Pill_S1.txt'});
const pillowFilms=new WeakMap();
// The Cat and Paw Night Light modules' Petz5Filmstrip tables are 37f8/37d4.
const LIGHT_FILMS=Object.freeze(['Toyz/Cat Night Light.toy','Toyz/Paw Night Light.toy']);
export function nativePillowFilmstripTables(module){nativeFamilyRoomToyTables(module);const light=LIGHT_FILMS.includes(module.container),chest=module.container==='Toyz/Treasure Chest.toy';if(!pillowFilms.has(module))pillowFilms.set(module,Object.freeze({root:Object.freeze({module,rva:chest?0x3824:light?0x37f8:0x2490}),member:Object.freeze({module,rva:chest?0x3800:light?0x37d4:0x246c})}));return pillowFilms.get(module);}
export function isNativePillowFilmstripTable(table){return !!table?.module&&pillowFilms.get(table.module)?.root===table&&(Object.hasOwn(PILLOW_BANNERS,table.module.container)||table.module.container==='Toyz/Nest Bed.toy'||table.module.container==='Toyz/Treasure Chest.toy'||LIGHT_FILMS.includes(table.module.container));}
// Nest Bed +2e0 10001110 uses the same module filmstrip tables (2490/246c) with the fixed name
// Bask_N1 (sprintf, no string resource) and, unlike the pillows, loads its sounds and banner by that name.
const FIXED_NAMES=Object.freeze({'Toyz/Nest Bed.toy':'Bask_N1','Toyz/Cat Night Light.toy':'Cloc_C2','Toyz/Paw Night Light.toy':'Cloc_P1'}); //night lights 100012e0: the same sprintf formats
// Complete ToySprite::InitToyResources4eb900..4ebace. Automatic storage is
// supplied by the caller; the historical registered-scratch ABI is retained.
export function createNativeToyResourceInitialization(world){
 const fail=n=>{throw new Error(`Native toy resource initialization requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 // away false: Sprite_Crab 497730, the same body without the _Away strip (+3c60 stays empty).
 function assets(actor,pillowModule=null,away=true){
  const heap=nativeRuntimeMemoryFor(actor),supplied=call('getNativeStarterToyAssetsScratch',actor,0x204),owner=nativeRuntimeMemoryFor(supplied),owned=!owner;
  if(!heap||(owned&&(!(supplied instanceof Uint8Array)||supplied.length<0x204))||(!owned&&(owner!==heap||heap.bytes(supplied).length<0x204)))fail('actual0x204 automatic bytes');
  const raw=owned?heap.registerStackStorage(supplied):supplied;
  try{const result=assetsBody(actor,pillowModule,raw,away);if(owned)heap.releaseStackStorage(raw);return result;}catch(error){if(owned&&Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function assetsBody(actor,pillowModule,raw,away=true){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor);
  const bytes=heap.bytes(raw),name=bytes.subarray(4,260),path=bytes.subarray(260),library=s.field4,handles=library===null||library===0?world.global663324:createNativeResourceLibrary(world).handles(library);
  if(handles===undefined)fail('global663324');const modules=nativeRuntimeMemoryFor(handles)?.pointerWords(handles)??handles;
  const chest=pillowModule?.container==='Toyz/Treasure Chest.toy',fixed=pillowModule?FIXED_NAMES[pillowModule.container]:undefined;
  if(fixed!==undefined)name.set(Uint8Array.from(fixed+'\0',c=>c.charCodeAt(0)));else use('loadNativeStarterToyString',(m,id,out,n)=>createNativeLoadStringA(world).loadStringA(m,id,out,n),modules[0],1002,name,256);
  function format(prefix,suffix){let at=260;const put=n=>{if(at>=bytes.length)fail('sprintf backing');bytes[at++]=n;},literal=t=>{for(const c of t)put(c.charCodeAt(0));},text=()=>{for(let i=0;;i++){if(i>=name.length)fail('terminated toy name');if(!name[i])break;put(name[i]);}};literal('\\Art\\Sprites\\Toyz\\');text();literal('\\');literal(prefix);text();literal(suffix);put(0);return path;}
  const films=createNativeFilmstripLoading(world);let allocator;
  for(const [field,suffix] of [['field3c24','.spr'],['field3c60','_Away.spr']].slice(0,away?2:1)){
   format('',suffix);if(pillowModule&&allocator===undefined){allocator=world.allocateNativePetConstruction;if(typeof allocator!=='function')fail('allocateNativePetConstruction');}const allocation=pillowModule?allocator.call(world,0x150):call('allocateNativePetConstruction',0x150);if(allocation?.then)fail('synchronous allocation');if(allocation===null||allocation===0){const error=call('getRawMemoryErrorState');error.code=1;error.parameter='336';call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native Filmstrip allocation failure.'),{nativeCode:error.code});}heap.bytes(allocation).fill(0);
   let strip;try{strip=use('constructNativePetz5Filmstrip',(r,lib)=>films.construct(r,lib),allocation,s.field4);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',allocation);throw error;}
   if(pillowModule){strip=allocation;const table=nativePillowFilmstripTables(pillowModule);strip.field0=table.root;strip.field8=table.member;}
   s[field]=strip;use('loadNativePetz5Filmstrip',(owner,p)=>films.load(owner,p),strip,path);s[field].field112=0;
  }
  if(!pillowModule||fixed!==undefined||chest)use('loadNativeStarterToySounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,format('Sounds_','.txt'));
  const banner=pillowModule&&fixed===undefined&&!chest?PILLOW_BANNERS[pillowModule.container]:format('BEvent_','.txt');const member=s.field364c,views=nativeActorRecordViews(heap,actor);
  use('loadNativeStarterToyBanner',(a,m,t,p,v)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,v),actor,member,member.field0,banner,views.record(0x3650,12));
 }
 function pillow(actor,table){if(nativeFamilyRoomToyKind(table)!=='pillow'&&nativeFamilyRoomToyKind(table)!=='bask'&&!(nativeFamilyRoomToyKind(table)==='clock'&&LIGHT_FILMS.includes(table.module?.container)))fail('canonical Pillow resource override');return assets(actor,table.module);}
 return {chest:(actor,table)=>{if(nativeFamilyRoomToyKind(table)!=='chest')fail('canonical Chest resources');return assets(actor,table.module,false);},initialize:actor=>assets(actor),assets:actor=>assets(actor),withoutAway:actor=>assets(actor,null,false),pillow};
}
