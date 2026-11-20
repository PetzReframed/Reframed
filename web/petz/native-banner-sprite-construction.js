import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeBreedLoadInfo,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
const table=address=>Object.freeze({address});
export const NATIVE_BANNER_SPRITE_TABLES=Object.freeze({root:table(0x5b60a0),host:table(0x5b606c),member:table(0x5b605c),head:table(0x5b604c),vb:Object.freeze({address:0x5b6384,field0:-0x130,field4:0x3d88}),hostVb:Object.freeze({address:0x5b637c,field0:-4,field4:0xa84})});
export const NATIVE_BANNER_SPRITE_TABLE=NATIVE_BANNER_SPRITE_TABLES.root;
// Complete BannerSprite4b3d10..4b3eb5 and initializer4b3f10..4b3f7e.
// The constructor copies all144 DWORDs, including untouched allocator bytes.
// Initialization captures the root table before LoadInfo construction, but
// reloads the BannerAble member table between its two actual file loads.
export function createNativeBannerSpriteConstruction(world){
 const fail=n=>{throw Error(`Native BannerSprite requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 function construct(raw,virtualBase=1){
  const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length<0x3ec4)fail('shared0x3ec4 actor allocation');
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,v=createNativeHeapRecordViews(heap,raw),b=heap.bytes(raw),tail=v.record(0x3c60,b.length-0x3c60);
  for(let o=0x3c60;o+4<=b.length;o+=4){const key=`field${(o-0x3c60).toString(16)}`;Object.defineProperty(s,`field${o.toString(16)}`,{configurable:true,get:()=>tail[key],set:x=>{tail[key]=x;}});}
  for(const o of[0x3eb8,0x3ebc,0x3ec0])v.pointers.add(o);
  const head=v.record(0x3eb8,12);Object.defineProperty(s,'field3eb8',{configurable:true,value:head});
  if(virtualBase!==0){s.field130=NATIVE_BANNER_SPRITE_TABLES.vb;s.field3434=NATIVE_BANNER_SPRITE_TABLES.hostVb;head.field8=head;head.field4=head;head.field0=table(0x5a76d0);}
  try{createNativeAlpoConstruction(actor,world).construct(0);}
  catch(error){if(Number.isInteger(error?.nativeCode)&&virtualBase!==0){const links=createNativeReferenceLink(world);while(head.field4!==head)links.unlink(head.field4);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);}throw error;}
  const vb=s.field130;s.field0=NATIVE_BANNER_SPRITE_TABLES.root;s.field3430.field0=NATIVE_BANNER_SPRITE_TABLES.host;s.field364c.field0=NATIVE_BANNER_SPRITE_TABLES.member;
  s[`field${(vb.field4+0x130).toString(16)}`].field0=NATIVE_BANNER_SPRITE_TABLES.head;
  for(const o of[0x3665,0x3667,0x3668,0x3669,0x366a])s[`flag${o.toString(16)}`]=0;
  for(const o of[0x3ea4,0x3ea8,0x3eac])s[`field${o.toString(16)}`]=0;
  b[0x3c60]=0;b[0x3d64]=0;
  for(let o=0x3e68;o<=0x3e90;o+=4)s[`field${o.toString(16)}`]=-1;
  for(const o of[0x3e94,0x3e98,0x3e9c])s[`field${o.toString(16)}`]=0;
  if(world.global647d28===undefined)fail('global647d28 banner storage');copyNativeLoadInfoBytes(world.global647d28,b.subarray(0x3c60),576);
  s.field3eb0=24;return actor;
 }
 function initialize(actor,id){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared actor');const s=actor.execution,bytes=call('getNativeBannerSpriteInitializationStackBytes',actor,0x430);
  if(!(bytes instanceof Uint8Array)||bytes.length!==0x430)fail('actual0x430-byte automatic storage');const stack=heap.registerStackStorage(bytes),captured=s.field0;
  const info=use('constructNativeBannerLoadInfo',(p,n,name)=>createNativeBreedLoadInfo(world).construct(p,n,name),stack,id,ansi('Banner'));
  if(world.invokeNativeBannerSpriteVirtual!==undefined)call('invokeNativeBannerSpriteVirtual',actor,captured,0x1f4,info,4);
  else if(captured===NATIVE_BANNER_SPRITE_TABLE)createNativeAlpoInitialization(actor,world).initAlpoSprite(info,4);
  else call('invokeUnknownNativeBannerSpriteVirtual',actor,captured,0x1f4,info,4);
  const member=s.field364c,load=(path,out)=>use('loadNativeBannerSpriteFile',(a,m,t,p,v)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,v),actor,member,member.field0,ansi(path),out);
  load('\\Art\\AutoBuild\\BCycle_Global.txt',world.global66a1f8);
  const views=createNativeHeapRecordViews(heap,heap.owner(actor));views.pointers.add(0x3650);load('\\Art\\AutoBuild\\BEvent_Global.txt',views.record(0x3650,12));
  use('registerNativeBannerSprite',a=>createNativePetUtilitySprites(a,world).register(a),actor);heap.releaseStackStorage(stack);
 }
 return{construct,initialize};
}
