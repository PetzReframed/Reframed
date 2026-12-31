import {createNativeEnchantedBoxProperties} from './native-enchanted-box-properties.js';
import {createNativeGarmentSprite,isNativeGarmentSlot} from './native-garment-sprite.js';
import {isNativeEnchantedBoxTable,isNativeHauntedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeEnchantedBoxInitialization} from './native-enchanted-box-initialization.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable,createNativeFamilyRoomPictureFrame} from './native-family-room-picture-frame.js';
import {createNativeFamilyRoomToyInitialization} from './native-family-room-toy-initialization.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeEdibleToyInitialization} from './native-edible-toy-initialization.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeAdoptionBallInitialization} from './native-adoption-ball-initialization.js';
import {nativeLoadInfoStorage} from './native-breed-load-info.js';
import {createNativeHauntedBox} from './native-haunted-box.js';
const moduleNames=new WeakMap();
// Module static0x3064: the name each module's +2e4 passes to EdibleSprite::Init3D.
// Module +2e4 adjective rows [index, base, divisor]: divisor0 writes base, otherwise
// rand%divisor+base with the receiver table captured before rand.
const moduleProperties={
 milk:[[2,18,0],[6,0,0],[7,4,0],[8,55,11],[9,55,11],[10,40,0],[11,90,11],[19,90,11],[20,75,11],[26,75,11],[14,90,11]],
 bone:[[2,4,0],[6,0,0],[7,11,0],[8,40,11],[9,55,11],[10,40,0],[11,70,11],[12,15,11],[19,90,11],[20,75,11],[26,45,11]],
 stick:[[2,29,0],[6,9,0],[7,12,0],[8,55,11],[9,55,11],[10,40,0],[11,90,11],[19,90,11],[20,75,11],[26,75,11],[34,55,11],[22,30,0]],
 // Auto-Rolling Ball 10001360: fixed 2, 6, 7, ten rand rows, then 36 = 100.
 autoroll:[[2,1,0],[6,3,0],[7,9,0],[8,40,11],[9,40,11],[10,28,5],[19,50,11],[23,20,11],[25,90,11],[26,90,11],[27,90,11],[32,30,11],[35,90,11],[36,100,0]],
 tug:[[2,35,0],[6,2,0],[7,9,0],[8,55,11],[9,55,11],[10,28,5],[11,90,11],[19,75,11],[20,90,11],[26,55,11]]
};
export function starterAdjectiveRows(container){
 const name=moduleStatic3064[container];
 const kind=({Milk:'milk',Bone:'bone',Bone_F1:'bone',Stic:'stick',Stic_D1:'stick',Tugs:'tug',Ball_A1:'autoroll'})[name];
 return moduleProperties[kind]?.map(row=>row.slice());
}
const moduleStatic3064={'Toyz/Milk Bottle.toy':'Milk','Toyz/Bone.toy':'Bone','Toyz/Fish Bone.toy':'Bone_F1','Toyz/Stick.toy':'Stic','Toyz/Driftwood.toy':'Stic_D1','Toyz/Tug Toy.toy':'Tugs','Toyz/Auto-Rolling Ball.toy':'Ball_A1'};

// Alpo DoInitDownload4a6e30, InitToy4eb890, Edible assets4ec1c0 and the
// original Milk/Bone/Stick/Tug module initialization10001110. Unknown virtuals stay explicit.
export function createNativeAdoptionStarterToyInitialization(world){
 const fail=n=>{throw new Error(`Native starter toy initialization requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const v=world[name].call(world,...args);if(v?.then)fail(`synchronous ${name}`);return v;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const state=actor=>actor.execution;
 function download(actor,info,library){
  const heap=nativeRuntimeMemoryFor(actor),s=state(actor);if(!heap)fail('shared actor');s.field4=library;
  const source=heap.bytes(info),target=heap.bytes(actor),src=new DataView(source.buffer,source.byteOffset,source.length),dst=new DataView(target.buffer,target.byteOffset,target.length);
  for(let i=0;i<0x430;i+=4)dst.setUint32(0x3694+i,src.getUint32(i,true),true);
  dst.setUint16(0x3694,65535,true);dst.setUint16(0x3692,src.getUint16(0,true),true);
 }
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeStarterToyVirtual!==undefined)return call('invokeNativeStarterToyVirtual',actor,table,slot,...args);
  if(isNativeGarmentSlot(table,slot))return createNativeGarmentSprite(world).invoke(actor,table,slot,...args); //Sprite_Clot_Flat InitToy 496e40 and its module's +2e4
  const box=isNativeEnchantedBoxTable(table),family=nativeFamilyRoomToyKind(table),picture=isNativePictureFrameTable(table),kind=nativeStarterToyKind(table),ball=nativeAdoptionBallKind(table);if(!box&&!kind&&!ball&&!family&&!picture)return call('invokeUnknownNativeStarterToyVirtual',actor,table,slot,...args);
  if(box&&slot===0x2e0)return isNativeHauntedBoxTable(table)?createNativeHauntedBox(world).initialize(actor):createNativeEnchantedBoxInitialization(world).initialize(actor); //Haunted Box 100019e0
  if(box&&[0x2e4,0x1ac,0x2e8].includes(slot))return createNativeEnchantedBoxProperties(world).invoke(actor,table,slot,...args);
  if(slot===4)return download(actor,...args);
  if(slot===0x2d8)return initialize(actor,...args);
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  if(family&&[0x2e0,0x2e4,0x2e8,0x1ac].includes(slot))return createNativeFamilyRoomToyInitialization(world).invoke(actor,table,slot,...args);
  if(picture&&[0x2e0,0x2e4,0x2e8,0x1ac].includes(slot))return createNativeFamilyRoomPictureFrame(world).invoke(actor,table,slot,...args);
  if(ball&&[0x2e0,0x2e4,0x2e8,0x1ac].includes(slot))return createNativeAdoptionBallInitialization(world).invoke(actor,table,slot,...args);
  if(slot===0x2e0&&kind)return assets(actor);
  if(slot===0x2e4&&kind)return table.module?properties(actor,table,...args):undefined;
  if(slot===0x318&&kind){
   const services=Object.create(world);
   if(world.invokeNativeEdibleInitializationVirtual===undefined)services.invokeNativeEdibleInitializationVirtual=(a,t,o,...values)=>invoke(a,t,o,...values);
   return createNativeEdibleToyInitialization(services).initialize(actor,...args);
  }
  if((slot===0x2e8||slot===0x1ac)&&kind)return;
  if(slot===0x190){state(actor)[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`]=args[1];return;}
  if(slot===0x324&&kind)return kind==='milk'?64:kind==='stick'?-96:0; //Stick4a3d70
  const random=()=>{const value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');return value>>2;};
  if(slot===0x330&&kind)return kind==='milk'?invoke(actor,state(actor).field0,0x324):random()%17-8;
  if((slot===0x32c||slot===0x328)&&kind){
   if(kind==='stick'&&(Number(args[0])&255))return random()%17-8; //Stick4a3d80
   if(kind==='milk'||kind==='dirt'||kind==='tug'||kind==='autoroll'||kind==='clotmore'||(Number(args[0])&255))return 0; //Milk/Dirt/Tugs and ToySprite3D (Auto-Rolling Ball, Sprite_Clot_More) 4a5b50 return0
   const choose=random()%2,value=random()%17;
   if(choose)return value-8;
   const angle=value+120;return angle>128?angle-256:angle;
  }
  if(slot===0x110){
   const controls=createNativeFudgerControls(actor,world),s=state(actor);
   for(const [i,offset] of [0x350,0x1e0,0x298].entries()){
    const value=args[i];if(!Number.isInteger(value))fail('signed rotation value');
    if(value< -128||value>128)continue;
    if(Number(args[3])&255)controls.setFudgerNow(offset,value);
    else{s[`flag${(offset+0x34).toString(16)}`]=0;controls.setAimTarget(offset,value);}
   }
   return;
  }
  return call('invokeUnknownNativeStarterToyVirtual',actor,table,slot,...args);
 }
 function initialize(actor,first,second){
  const s=state(actor),heap=nativeRuntimeMemoryFor(actor),info=nativeLoadInfoStorage(heap.bytes(actor,0x3694,0x430));
  invoke(actor,s.field0,0x1f4,info,6);
  const table=s.field0;s.field3b6c=0;s.flag3b78=1;invoke(actor,table,0x2e0);
  invoke(actor,s.field0,0x2e4,first,second);
  // Run the original draws even for overridden fields. Restored items
  // keep the values in the save, just as they do in InitToyExtraCode.
  if((Number(first)&255)&&world.editorItemAdjectives){
   const library=s.field4,handles=!library?null:createNativeResourceLibrary(world).handles(library);
   const module=(nativeRuntimeMemoryFor(handles)?.pointerWords(handles)??handles)?.[0]??s.field0.module;
   for(const [index,value] of world.editorItemAdjectives(module))
    invoke(actor,s.field0,0x190,index,value);
  }
  use('registerNativeStarterToy',a=>createNativePetUtilitySprites(a,world).register(a),actor);
  invoke(actor,s.field0,0x2e8);invoke(actor,s.field0,0x1ac,0);
 }
 function assets(actor){
  const heap=nativeRuntimeMemoryFor(actor),supplied=call('getNativeStarterToyAssetsScratch',actor,0x204),owner=nativeRuntimeMemoryFor(supplied),owned=!owner;
  if(!heap||(owned&&(!(supplied instanceof Uint8Array)||supplied.length<0x204))||(!owned&&(owner!==heap||heap.bytes(supplied).length<0x204)))fail('actual0x204 automatic bytes');
  const raw=owned?heap.registerStackStorage(supplied):supplied;
  try{const result=assetsBody(actor,raw);if(owned)heap.releaseStackStorage(raw);return result;}catch(error){if(owned&&Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function assetsBody(actor,raw){
  const s=state(actor),heap=nativeRuntimeMemoryFor(actor);
  const bytes=heap.bytes(raw),name=bytes.subarray(4,260),path=bytes.subarray(260),library=s.field4;
  const handles=library===null||library===0?world.global663324:createNativeResourceLibrary(world).handles(library);
  if(handles===undefined)fail('global663324');const modules=nativeRuntimeMemoryFor(handles)?.pointerWords(handles)??handles;
  use('loadNativeStarterToyString',(module,id,out,n)=>createNativeLoadStringA(world).loadStringA(module,id,out,n),modules[0],1002,name,256);
  function format(prefix,suffix){let at=260;const put=b=>{if(at>=bytes.length)fail('reached sprintf backing');bytes[at++]=b;};const literal=text=>{for(const c of text)put(c.charCodeAt(0));};const text=()=>{for(let i=0;;i++){if(i>=name.length)fail('terminated toy name');if(!name[i])break;put(name[i]);}};literal('\\Art\\Sprites\\Toyz\\');text();literal('\\');literal(prefix);text();literal(suffix);put(0);return path;}
  format('','_Away.spr');const allocation=call('allocateNativePetConstruction',0x150);
  if(allocation===0||allocation===null){const error=call('getRawMemoryErrorState');error.code=1;error.parameter='336';call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native toy Filmstrip allocation failure.'),{nativeCode:error.code});}
  heap.bytes(allocation).fill(0);let strip;const films=createNativeFilmstripLoading(world);
  try{strip=use('constructNativePetz5Filmstrip',(r,lib)=>films.construct(r,lib),allocation,s.field4);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',allocation);throw error;}
  s.field3c60=strip;use('loadNativePetz5Filmstrip',(owner,p)=>films.load(owner,p),strip,path);s.field3c60.field112=0;
  use('loadNativeStarterToySounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,format('Sounds_','.txt'));
  format('BEvent_','.txt');const member=s.field364c,views=nativeActorRecordViews(heap,actor);
  use('loadNativeStarterToyBanner',(a,m,t,p,v)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,v),actor,member,member.field0,path,views.record(0x3650,12));
 }
 function properties(actor,table,first,_second){
  const kind=nativeStarterToyKind(table);if(!kind||!table.module)fail('canonical module property table');
  let registration;
  if(world.getNativeStarterToyModuleStatic!==undefined)registration=call('getNativeStarterToyModuleStatic',table.module,...(kind==='autoroll'?[0x6590,8]:[0x3064,5]));
  else{
   const heap=nativeRuntimeMemoryFor(actor);let names=moduleNames.get(heap);if(!names){names=new WeakMap();moduleNames.set(heap,names);}
   if(!names.has(table.module))names.set(table.module,heap.registerStaticStorage(Uint8Array.from([...moduleStatic3064[table.module.container]].map(c=>c.charCodeAt(0)).concat(0))));
   registration=names.get(table.module);
  }
  invoke(actor,state(actor).field0,0x318,registration,kind==='autoroll'?0x3d1c:0x3cb4,0);
  if(!(Number(first)&255))return;
  const property=(index,value,captured=state(actor).field0)=>invoke(actor,captured,0x190,index,value);
  for(const [index,base,divisor] of moduleProperties[kind]){
   if(!divisor){property(index,base);continue;}
   const captured=state(actor).field0,value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');property(index,((value>>2)%divisor)+base,captured);
  }
 }
 return {download,initialize,assets,properties,invoke};
}
