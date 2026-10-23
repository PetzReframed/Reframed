import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
// ToySprite assets4eb900 and original Rubber/Yarn module property overrides.
export function createNativeAdoptionBallInitialization(world){
 const fail=n=>{throw new Error(`Native adoption ball initialization requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 function invoke(actor,table,slot,...args){
  if(!nativeAdoptionBallKind(table))return call('invokeUnknownNativeStarterToyVirtual',actor,table,slot,...args);
  if(slot===0x2e0)return assets(actor);
  if(slot===0x2e4)return properties(actor,table,...args);
  if(slot===0x2e8||slot===0x1ac)return; //4098f0 RET and4ad580 RET4.
  if(slot===0x190){actor.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`]=args[1];return;}
  return call('invokeUnknownNativeStarterToyVirtual',actor,table,slot,...args);
 }
 function property(actor,table,index,value){return use('invokeNativeStarterToyVirtual',invoke,actor,table,0x190,index,value);}
 function properties(actor,table,first,_second){
  const kind=nativeAdoptionBallKind(table);if(!kind)fail('canonical property override');const s=actor.execution;
  if(kind==='yarn')s.field138=1;if(!(Number(first)&255))return;
  const set=(index,value)=>property(actor,s.field0,index,value),rand=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
  set(2,1);set(6,kind==='yarn'?2:4);set(7,kind==='yarn'?10:9);
  const rows=kind==='yarn'?[[8,35,11],[9,35,11],[10,3,5],[11,45,11],[19,75,11],[23,35,11],[24,90,11],[25,90,11],[26,75,11],[27,35,11],[35,50,11]]:[[8,40,11],[9,40,11],[11,45,11],[19,55,11],[23,15,11],[25,90,11],[26,90,11],[27,15,11],[35,50,11]];
  for(const [index,base,divisor] of rows){const captured=s.field0,value=rand()%divisor+base;property(actor,captured,index,value);}
  if(kind==='star'){const chance=rand()%100;if(chance<=4)set(10,[1,1,33,33,99][chance]);else{const captured=s.field0,value=(rand()%2)+1;property(actor,captured,10,value);}}
 }
 function assets(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),raw=call('getNativeStarterToyAssetsScratch',actor,0x204);if(nativeRuntimeMemoryFor(raw)!==heap||heap.bytes(raw).length<0x204)fail('registered automatic bytes');
  const bytes=heap.bytes(raw),name=bytes.subarray(4,260),path=bytes.subarray(260),library=s.field4,handles=library===null||library===0?world.global663324:createNativeResourceLibrary(world).handles(library);
  if(handles===undefined)fail('global663324');const modules=nativeRuntimeMemoryFor(handles)?.pointerWords(handles)??handles;
  use('loadNativeStarterToyString',(m,id,out,n)=>createNativeLoadStringA(world).loadStringA(m,id,out,n),modules[0],1002,name,256);
  function format(prefix,suffix){let at=260;const put=n=>{if(at>=bytes.length)fail('sprintf backing');bytes[at++]=n;},literal=t=>{for(const c of t)put(c.charCodeAt(0));},text=()=>{for(let i=0;;i++){if(i>=name.length)fail('terminated toy name');if(!name[i])break;put(name[i]);}};literal('\\Art\\Sprites\\Toyz\\');text();literal('\\');literal(prefix);text();literal(suffix);put(0);return path;}
  const films=createNativeFilmstripLoading(world);
  for(const [field,suffix] of [['field3c24','.spr'],['field3c60','_Away.spr']]){
   format('',suffix);const allocation=call('allocateNativePetConstruction',0x150);if(allocation===null||allocation===0){const error=call('getRawMemoryErrorState');error.code=1;error.parameter='336';call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native Filmstrip allocation failure.'),{nativeCode:error.code});}heap.bytes(allocation).fill(0);
   let strip;try{strip=use('constructNativePetz5Filmstrip',(r,lib)=>films.construct(r,lib),allocation,s.field4);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',allocation);throw error;}
   s[field]=strip;use('loadNativePetz5Filmstrip',(owner,p)=>films.load(owner,p),strip,path);s[field].field112=0;
  }
  use('loadNativeStarterToySounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,format('Sounds_','.txt'));
  format('BEvent_','.txt');const member=s.field364c,views=createNativeHeapRecordViews(heap,heap.owner(actor));
  use('loadNativeStarterToyBanner',(a,m,t,p,v)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,v),actor,member,member.field0,path,views.record(0x3650,12));
 }
 return {invoke,assets,properties};
}
