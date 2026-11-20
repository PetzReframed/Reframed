import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativePaintLifecycle} from './native-paint-lifecycle.js';
import {createNativePaintCan} from './native-paint-can.js';
import {createNativePaintBrush} from './native-paint-brush.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';

export const NATIVE_PAINT_MODULE=Object.freeze({container:'Toyz/Paint Can.toy',sha256:'d84efeeca8d2b988fcef88dc8806308d59706f073a0ad241993ecfe0db470030'});
export const NATIVE_PAINT_ACTORS=Object.freeze({
 can:Object.freeze({size:0x3c8c,head:0x3c80,prefix:'Sprite_PCan_X1',tables:[0x38cc,0x3898,0x3888,0x3878],vb:[0x3bd0,0x3bc8]}),
 brush:Object.freeze({size:0x3c7c,head:0x3c70,prefix:'Sprite_PBru_X1',tables:[0x356c,0x3538,0x3528,0x3518],vb:[0x386c,0x3864]}),
});
const films=new WeakMap();
export function nativePaintFilmTables(module){
 if(module?.container!==NATIVE_PAINT_MODULE.container||module.sha256!==NATIVE_PAINT_MODULE.sha256)throw Error('Native Paint requires original module identity.');
 if(!films.has(module))films.set(module,Object.freeze({root:Object.freeze({module,rva:0x3500}),member:Object.freeze({module,rva:0x34dc})}));return films.get(module);
}
export const isNativePaintFilmTable=table=>!!table?.module&&films.get(table.module)?.root===table;
export const NATIVE_PAINT_SLOTS=Object.freeze({can:Object.freeze([0x194,0x198,0x19c,0x1a4,0x1a8,0x1ac,0x200,0x274,0x2a8,0x2cc,0x2e0,0x2e4,0x2e8,0x2ec,0x2f0,0x2f4,0x2f8]),brush:Object.freeze([0x1fc,0x274,0x2a8,0x2e0,0x2e4,0x2ec,0x2f0,0x2f4])});
export function createNativePaintModule(world,virtual){
 virtual??=createNativeToyUpdateVirtuals(world);
 const fail=n=>{throw Error('Native Paint module requires '+n+'.');},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail('synchronous '+n);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const v=(a,slot,...args)=>{if(typeof virtual!=='function')fail('actual virtual dispatch');return virtual(a,a.execution.field0,slot,...args);};
 const check=kind=>{if(!Object.hasOwn(NATIVE_PAINT_ACTORS,kind))fail('can or brush kind');};
 const random=fn=>{if(typeof fn!=='function')fail('CRT rand');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand result');return n>>2;};
 function frame(a,n,body){const heap=nativeRuntimeMemoryFor(a),bytes=call('getNativePaintModuleStackBytes',a,n);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(bytes);try{const r=body(heap,raw,createNativeHeapRecordViews(heap,raw));heap.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 // Module1250/1590 always continue to the distinct EXE property bodies,
 // including restoration(first==0). Import and root captures precede rand.
 function properties(a,kind,first,host,base){check(kind);if(typeof base!=='function')fail('native base properties');if(Number(first)&255){
  for(const[id,value]of[[2,kind==='brush'?19:20],[6,8],[7,23]])v(a,0x190,id,value);
  const rng=world.nextRandom;
  for(const[id,min,mod]of[[8,75,11],[9,75,11],[10,kind==='brush'?32:28,5],[15,5,11],[26,15,11],[32,15,11]]){const table=a.execution.field0,n=random(rng);virtual(a,table,0x190,id,min+n%mod);}
  v(a,0x190,30,100);const table=a.execution.field0,n=random(rng);virtual(a,table,0x190,14,10+n%11);
 }return base(a,first,host);}
 function foley(a,kind,event,flavor){check(kind);return frame(a,kind==='brush'?20:100,(_h,_r,views)=>{
  if(kind==='brush'){if(event!==8)return createNativeAlpoEventSound(world,virtual).handle(a,event,flavor);const table=a.execution.field0,n=random(world.nextRandom);return virtual(a,table,0x2a4,views.record(0,20),8+n%2,0,100,0,0);}
  if(event===1||event===4)v(a,0x2ac);
  const row=event===0?[0,4,4]:event===1||event===4?[20,2,2]:event===5?[40,0,0]:event===3?[60,1,0]:event===8?[80,8,2]:null;
  if(!row)return createNativeAlpoEventSound(world,virtual).handle(a,event,flavor);
  const table=a.execution.field0,id=row[1]+(row[2]?random(world.nextRandom)%row[2]:0);return virtual(a,table,0x2a4,views.record(row[0],20),id,0,100,0,0);
 });}
 // Brush1110 has a four-byte pending owner. Can13e0 has that owner plus
 // two256-byte strings. Only pending constructor allocations unwind here.
 function resources(a,kind,module){check(kind);const tables=nativePaintFilmTables(module);return frame(a,kind==='brush'?4:0x204,(heap,raw,views)=>{
  const s=a.execution,filmApi=createNativeFilmstripLoading(world);let name,allocator,load;
  if(kind==='can'){
   const library=s.field4,handles=nil(library)?world.global663324:createNativeResourceLibrary(world).handles(library);if(handles===undefined)fail('resource module handles');const modules=nativeRuntimeMemoryFor(handles)?.pointerWords(handles)??handles;
   const out=heap.bytes(raw,4,256);use('loadNativeStarterToyString',(m,id,b,n)=>createNativeLoadStringA(world).loadStringA(m,id,b,n),modules[0],1002,out,256);const end=out.indexOf(0);if(end<0)fail('terminated original name');name=String.fromCharCode(...out.subarray(0,end));
  }
  for(const[field,suffix]of[['field3c24','.spr'],['field3c60','_Away.spr']]){
   let path=kind==='brush'?'\\Art\\Sprites\\Toyz\\PCan_X1\\PBru_X1'+suffix:'\\Art\\Sprites\\Toyz\\'+name+'\\'+name+suffix;
   if(kind==='can'){const out=heap.bytes(raw,260,256),encoded=Uint8Array.from(path+'\0',c=>c.charCodeAt(0));if(encoded.length>out.length)fail('original path capacity');out.set(encoded);path=out;}
   if(allocator===undefined){allocator=world.allocateNativePetConstruction;if(typeof allocator!=='function')fail('PetzNew');}
   const allocation=allocator.call(world,0x150);heap.writePointer(raw,0,allocation);let film=null;
   if(!nil(allocation)){try{use('constructNativePetz5Filmstrip',(r,l)=>filmApi.construct(r,l),allocation,s.field4);film=allocation;film.field0=tables.root;film.field8=tables.member;}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}}
   if(kind==='brush'&&load===undefined){const fn=world.loadNativePetz5Filmstrip;load=fn===undefined?filmApi.load:(...args)=>fn.call(world,...args);}
   s[field]=film;if(kind==='brush')load(film,path);else use('loadNativePetz5Filmstrip',(f,p)=>filmApi.load(f,p),film,path);s[field].field112=0;
  }
  use('loadNativeStarterToySounds',(actor,p)=>createNativeSoundStartup(actor,world).load(p),a,'\\Art\\Sprites\\Toyz\\PCan_X1\\Sounds_PCan_X1.txt');
  const member=s.field364c;return use('loadNativeStarterToyBanner',(actor,m,t,p,out)=>createNativeBannerLoading(world).loadNativeBreedBanner(actor,m,t,p,out),a,member,member.field0,'\\Art\\Sprites\\Toyz\\PCan_X1\\BEvent_'+(kind==='brush'?'PBru':'PCan')+'_X1.txt',nativeActorRecordViews(heap,a).record(0x3650,12));
 });}
 // Module19e0 performs DLLNew selector1 then exact XDownload->Sprite_PBru RTTI.
 function newBrush(a){const child=use('loadNativePaintBrush',(type,path,index)=>createNativeDownloadLoading(world,nativeRuntimeMemoryFor(a)).load(type,path,index),2,'\\Resource\\Toyz\\Paint Can.toy',1);if(nil(child))return null;return nativeFamilyRoomToyKind(child.execution?.field0)==='paintbrush'?child:null;}
 function invoke(a,table,slot,...args){const family=nativeFamilyRoomToyKind(table),kind=family==='paintcan'?'can':family==='paintbrush'?'brush':null;if(!kind||!NATIVE_PAINT_SLOTS[kind].includes(slot))fail('canonical Paint method');const route=virtual??createNativeToyUpdateVirtuals(world),api=(kind==='can'?createNativePaintCan:createNativePaintBrush)(world,route);
  if(slot===0x2a8)return foley(a,kind,...args);
  if(slot===0x2e0)return resources(a,kind,table.module);
  if(slot===0x2e4)return properties(a,kind,args[0],args[1],(actor)=>createNativePaintLifecycle(world,route).properties(actor,kind));
  if(slot===0x274)return api.used(a,...args);
  if(slot===0x2f4)return api.paint(a);
  if(slot===(kind==='can'?0x2f0:0x2ec))return api.setColor(a,...args);
  if(slot===(kind==='can'?0x2ec:0x2f0))return a.execution[kind==='can'?'field3c7c':'field3c6c'];
  if(kind==='brush')return api.added(a,...args);
  if(slot===0x194)return api.clicked(a);
  if(slot===0x198)return api.grabbed(a);
  if(slot===0x19c)return api.dropped(a);
  if(slot===0x1a4)return api.dropTest(a,...args);
  if(slot===0x1a8)return api.moreRoom(a);
  if(slot===0x1ac)return api.fixRects(a,...args);
  if(slot===0x200)return api.removed(a,...args);
  if(slot===0x2cc)return api.away(a,...args);
  if(slot===0x2e8)return api.initializeHost(a);
  if(slot===0x2f8)return newBrush(a);
 }
 return{properties,foley,resources,newBrush,invoke};
}
