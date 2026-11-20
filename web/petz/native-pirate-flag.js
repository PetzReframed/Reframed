import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';

// Pirate Flag.toy: InitToyResources10001460, drop10001690, group selection10001700,
// Host update10001980 and foley10001ac0. State4 uses a separate large-flap Filmstrip.
export const NATIVE_PIRATE_FLAG_SLOTS=Object.freeze([0x19c,0x2a8,0x2b8]);
const films=new WeakMap(),nil=x=>x===null||x===0;
export function nativePirateFlagFilmstripTables(module){
 if(module?.container!=='Toyz/Pirate Flag.toy')throw Error('Native Pirate Flag requires its original module.');
 if(!films.has(module))films.set(module,Object.freeze({root:Object.freeze({module,rva:0x3804}),member:Object.freeze({module,rva:0x37e0})}));
 return films.get(module);
}
export const isNativePirateFlagFilmstripTable=table=>!!table?.module&&films.get(table.module)?.root===table;
export function createNativePirateFlag(world,invokeVirtual){
 const fail=n=>{throw Error(`Native Pirate Flag requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const r=world[name](...args);if(r?.then)fail(`synchronous ${name}`);return r;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),v=(a,slot,...args)=>dispatch(a,a.execution.field0,slot,...args);
 const random=()=>{const r=call('nextRandom');if(!Number.isInteger(r)||r<0||r>32767)fail('MSVCRT rand');return r>>2;};
 const reset=film=>use('resetNativeToyFilmstrip435b00',f=>createNativeFilmstripPlayback(world).reset(f,0),film,0);
 const select=(film,name)=>use('selectNativeToyFilmstrip4351a0',(f,n)=>createNativeFilmstripPlayback(world).selectNamed(f,n),film,name);
 const chance=(a,n)=>!!(Number(v(a,0x2b8,n))&255);
 function frame(actor,size,body){const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(size));
  try{const value=body(heap,raw,createNativeHeapRecordViews(heap,raw));heap.releaseStackStorage(raw);return value;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 //10001700: choose the current state's strip before Reset, then read state again.
 // The short-circuit order and each percentChance draw are part of the behavior.
 function choose(actor){const s=actor.execution;s.field3c24=s.field3c68===4?s.field3c74:s.field3c70;reset(s.field3c24);
  const push=(name,state)=>{select(s.field3c24,name);if(state!==undefined)s.field3c68=state;};
  switch(s.field3c68>>>0){
   case 0:if(chance(actor,20))return push('FlappingSmaller',1);if(chance(actor,10))return push('FlappingSmall',2);return push('RestingA');
   case 1:if(chance(actor,50))return push('RestingA',0);if(chance(actor,20))return push('FlappingSmall',2);if(chance(actor,5))return push('FlappingMedium',3);return push('FlappingSmaller');
   case 2:if(chance(actor,40))return push('Resting',0);if(chance(actor,20))return push('FlappingSmaller',1);if(chance(actor,10))return push('FlappingMedium',3);if(chance(actor,2))return push('FlappingLarge',4);return push('FlappingSmall');
   case 3:if(chance(actor,40))return push('Resting',0);if(chance(actor,20))return push('FlappingSmaller',1);if(chance(actor,10))return push('FlappingMedium');if(chance(actor,15))return push('FlappingLarge',4);return push('FlappingSmall',2);
   case 4:if(chance(actor,40))return push('FlappingMedium',3);if(chance(actor,20))return push('FlappingSmall',2);if(chance(actor,5))return push('FlappingLarge');return push('FlappingSmaller',1);
  }
 }
 function dropped(actor){select(actor.execution.field3c24,'DroppedA');actor.execution.field3c68=0;}
 function runUpdate(actor,runAlpo){return frame(actor,20,(_heap,_raw,views)=>{
  const s=actor.execution;runAlpo(actor);
  if(nil(v(actor,0x21c))){const film=s.field3c24 instanceof Uint8Array?createNativeTextureBitmapStorage(s.field3c24):s.field3c24,stack=nativeStackStorage(film.field114);if(stack.field90<=stack.field98)choose(actor);}
  s.field3c6c=(s.field3c6c-1)|0;
  const sound=count=>{const index=random()%count;v(actor,0x2a4,views.record(0,20),index,0,100,0,0);s.field3c6c=[5,5,15,15][index];};
  if(s.field3c6c<=0&&s.field3c68>=3&&chance(actor,1)){sound(4);v(actor,0x1f8);return;}
  if(s.field3c6c<=0&&s.field3c68>=1&&chance(actor,1))sound(2);
  v(actor,0x1f8);
 });}
 function foley(actor,event,flavor){return frame(actor,20,(_heap,_raw,views)=>{
  if((event|0)>=0&&(event|0)<=1){const table=actor.execution.field0,index=random()%2;return dispatch(actor,table,0x2a4,views.record(0,20),index,0,100,0,0);}
  return use('playNativeToyAlpoFoley',(a,e,f)=>createNativeAlpoEventSound(world,dispatch).handle(a,e,f),actor,event,flavor);
 });}
 //10001460: read STRING1002 and construct the two module-owned strips, retaining
 // the active alias in +3c24. Sound and banner loading follow Reset of that alias.
 function resources(actor){return frame(actor,0x204,(heap,raw)=>{
  const s=actor.execution,bytes=heap.bytes(raw),name=bytes.subarray(4,260),path=bytes.subarray(260),handles=nil(s.field4)?world.global663324:createNativeResourceLibrary(world).handles(s.field4);
  if(handles===undefined)fail('global663324');const modules=nativeRuntimeMemoryFor(handles)?.pointerWords(handles)??handles;
  use('loadNativeStarterToyString',(m,id,out,n)=>createNativeLoadStringA(world).loadStringA(m,id,out,n),modules[0],1002,name,256);
  function format(prefix,suffix){let at=0;const put=n=>{if(at>=path.length)fail('sprintf backing');path[at++]=n;},literal=t=>{for(const c of t)put(c.charCodeAt(0));},text=()=>{for(let i=0;;i++){if(i>=name.length)fail('terminated toy name');if(name[i]===0)break;put(name[i]);}};literal('\\Art\\Sprites\\Toyz\\');text();literal('\\');literal(prefix);text();literal(suffix);put(0);return path;}
  const loader=createNativeFilmstripLoading(world),allocator=world.allocateNativePetConstruction;
  if(typeof allocator!=='function')fail('allocateNativePetConstruction');
  function load(field,suffix){format('',suffix);const allocation=allocator.call(world,0x150);if(allocation?.then)fail('synchronous allocation');
   if(nil(allocation)){const e=call('getRawMemoryErrorState');e.code=1;e.parameter='336';call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Filmstrip allocation failure.'),{nativeCode:e.code});}
   heap.bytes(allocation).fill(0);try{use('constructNativePetz5Filmstrip',(r,lib)=>loader.construct(r,lib),allocation,s.field4);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',allocation);throw error;}
   const tables=nativePirateFlagFilmstripTables(s.field0.module);allocation.field0=tables.root;allocation.field8=tables.member;s[field]=allocation;
   use('loadNativePetz5Filmstrip',(film,p)=>loader.load(film,p),allocation,path);s[field].field112=0;
  }
  load('field3c24','.spr');s.field3c70=s.field3c24;load('field3c74','_FlapLarge.spr');s.field3c24=s.field3c68===4?s.field3c74:s.field3c70;reset(s.field3c24);
  use('loadNativeStarterToySounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,format('Sounds_','.txt'));
  const member=s.field364c,views=nativeActorRecordViews(heap,actor);
  use('loadNativeStarterToyBanner',(a,m,t,p,out)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,out),actor,member,member.field0,format('BEvent_','.txt'),views.record(0x3650,12));
 });}
 function invoke(actor,table,slot,...args){if(nativeAdoptionBallKind(table)!=='flag')fail('canonical flag table');
  if(slot===0x19c)return dropped(actor);if(slot===0x2a8)return foley(actor,...args);if(slot===0x2b8)return random()%100<args[0]?1:0;if(slot===0x2e0)return resources(actor);fail(`recovered slot0x${slot.toString(16)}`);}
 return{choose,dropped,runUpdate,foley,resources,invoke};
}
