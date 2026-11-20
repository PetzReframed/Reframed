import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {NATIVE_SPRITE_AREA_HOST_TABLES} from './native-asian-temple-props.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeApplicationSplashCrt} from './native-application-splash-crt.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {nativeWildWestPropTables} from './native-wild-west-props.js';

// Wild West.env Sprite_MrGopherHost4320..4984. This is the animated AreaHost
// overlay; the separately owned mini-game engine is not invoked by these bodies.
const cache=new WeakMap(),projected=new WeakSet(),ARRIVE=Uint8Array.from('PDArriveanim\0',c=>c.charCodeAt(0));
export function nativeWildWestGopherTables(module){
 const shared=nativeWildWestPropTables(module);
 if(!cache.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(0xb170),host:t(0xb13c),member:t(0xb12c),head:t(0xb11c),vb:Object.freeze({module,rva:0xb45c,field0:-0x130,field4:0x3b38}),hostVb:Object.freeze({module,rva:0xb454,field0:-4,field4:0x834}),film:shared.film,texture:shared.texture});registerNativeScenePropTables('westgopher',row.root,row.host);cache.set(module,row);}return cache.get(module);
}
export function nativeWildWestGopherView(raw){
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==0x3c74)throw Error('Native Wild West gopher requires its exact allocation.');
 const actor=createNativeActorStorage(h,h.owner(raw),'alpo');if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),s=actor.execution;v.pointers.delete(0x3c60);v.pointers.delete(0x3c64);for(const o of[0x3c68,0x3c6c,0x3c70])v.pointers.add(o);const tail=v.record(0x3c60,8);Object.defineProperty(s,'flag3c60',{configurable:true,get:()=>tail.flag0,set:x=>{tail.flag0=x;}});Object.defineProperty(s,'field3c68',{configurable:true,value:v.record(0x3c68,12)});projected.add(actor);}
 if(raw instanceof Uint8Array&&!raw.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));return actor;
}
export function createNativeWildWestGopher(world){
 const fail=n=>{throw Error(`Native Wild West gopher requires ${n}.`);},nil=x=>x===0||x===null;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 function stack(actor,n){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeWildWestGopherStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);return{h,raw,v:createNativeHeapRecordViews(h,raw),bytes:b,release:()=>h.releaseStackStorage(raw)};}
 function publish(s,t){s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(s.field130.field4+0x130).toString(16)].field0=t.head;}
 function construct(raw,module,virtualBase=1){const actor=nativeWildWestGopherView(raw),s=actor.execution,t=nativeWildWestGopherTables(module),f=stack(actor,12);let head;
  try{if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;head=s.field3c68;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
   const base=stack(actor,8);try{createNativeAlpoConstruction(actor,world).construct(0);publish(s,NATIVE_SPRITE_AREA_HOST_TABLES);s.flag3c60=0;base.release();}catch(e){if(Number.isInteger(e?.nativeCode))base.release();throw e;}publish(s,t);for(const o of[0x3665,0x3667,0x3668,0x3669])s['flag'+o.toString(16)]=0;s.flag3c60=1;f.release();return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(head)createNativeReferenceHeadDestruction(world).destroy(head);f.release();}throw e;}
 }
 function allocate(){const raw=call('allocateNativePetConstruction',0x150);if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter='336';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native gopher film allocation failed.'),{nativeCode:e.code});}
 const reset=film=>use('resetNativeWildWestGopherFilm',f=>playback.reset(f,0),film),select=(film,name)=>use('selectNativeWildWestGopherGroup',(f,n)=>playback.selectNamed(f,n),film,name);
 const bounds=(film,out,index)=>use('getNativeWildWestGopherBounds',(f,o,i)=>frames.rectangle(f,o,i),film,out,index);
 function initialize(actor,id,library,module=actor.execution.field0.module){actor=nativeWildWestGopherView(actor);const s=actor.execution,t=nativeWildWestGopherTables(module),f=stack(actor,0x45c);let pending=null;
  try{f.h.writePointer(f.raw,0x458,ARRIVE);const info=createNativeBreedLoadInfo(world).construct(f.h.bytes(f.raw,0x18,0x430),id,'MrGopherHost');invoke(actor,s.field0,0x1f4,info,4);s.field4=nil(library)?null:use('cloneNativeWildWestGopherLibrary',l=>createNativeResourceLibrary(world).clone(l),library);
   pending=allocate();f.h.writePointer(f.raw,0x10,pending);const film=use('constructNativeWildWestGopherFilm',(r,l)=>films.construct(r,l),pending,s.field4);film.field0=t.film;film.field8=t.texture;pending=null;s.field3c24=film;
   use('loadNativeWildWestGopherFilm',(v,p)=>films.load(v,p),s.field3c24,'\\Art\\Sprites\\MiniGames\\PrarieDogHost.spr');use('registerNativeWildWestGopher',a=>createNativePetUtilitySprites(a,world).register(a),actor);use('moveNativeWildWestGopherHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);
   s.field3b6c=-50000;s.flag3b78=1;reset(s.field3c24);select(s.field3c24,f.h.readPointer(f.raw,0x458));const index=(s.field3c24.field112<<16)>>16;new DataView(f.bytes.buffer,f.bytes.byteOffset+0xc,2).setInt16(0,index,true);bounds(s.field3c24,f.v.record(0x448,16),index);invoke(actor,s.field0,0x2c,f.v.record(0x448,16));invoke(actor,s.field0,0x1f8);f.release();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(pending!==null)call('freeNativePetConstruction',pending);f.release();}throw e;}
 }
 function clicks(actor,runAlpo){actor=nativeWildWestGopherView(actor);const f=stack(actor,4);try{const r=runAlpo(actor);f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function* hostUpdateTask(actor,runAlpo){actor=nativeWildWestGopherView(actor);const s=actor.execution,f=stack(actor,0x11c);
  try{const group=(Number(invoke(actor,s.field0,0x2b8,50))&255)?'PDIdle01anim':'PDIdle00anim';const format=world.sprintf??createNativeApplicationSplashCrt().hostServices.sprintf;format.call(world,f.bytes.subarray(0x1c), '%s',group);
   if(s.flag3c60){const rect=invoke(actor,s.field0,0x28);invoke(actor,s.field0,0x48,rect,1);}yield*runAlpo(actor);
   const q=s.field3c24.field114;if((q.field90|0)<=(q.field98|0)&&(Number(invoke(actor,s.field0,0x2b8,5))&255)&&s.flag3c60){reset(s.field3c24);select(s.field3c24,f.bytes.subarray(0x1c));const index=(s.field3c24.field112<<16)>>16;new DataView(f.bytes.buffer,f.bytes.byteOffset+4,2).setInt16(0,index,true);bounds(s.field3c24,f.v.record(0xc,16),index);invoke(actor,s.field0,0x2c,f.v.record(0xc,16));}invoke(actor,s.field0,0x1f8);f.release();
  }catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}
 }
 function small(actor,body){const f=stack(actor,4);try{const r=body();f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function invoke(actor,table,slot,...args){if(world.invokeNativeWildWestGopherVirtual!==undefined)return call('invokeNativeWildWestGopherVirtual',actor,table,slot,...args);if(nativeKitchenPropKind(table)!=='westgopher')return call('invokeUnknownNativeWildWestGopherVirtual',actor,table,slot,...args);actor=nativeWildWestGopherView(actor);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0],table);if(slot===0x188)return small(actor,()=>209);if(slot===0x2d8)return small(actor,()=>{s.flag3c60=Number(args[0])&255;});if(slot===0x2dc)return initialize(actor,...args,table.module);if(slot===0x2e0)return small(actor,()=>{});
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args);if(slot===0x1ac)return;if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}if(slot===0x74)return small(actor,()=>{if(s.flag3c60)return createNativeToyDrawing(world).drawAlpo(actor,...args);});if(slot===0x2b8)return((call('nextRandom')>>2)%100)<args[0];return call('invokeUnknownNativeWildWestGopherVirtual',actor,table,slot,...args);
 }
 function deleteActor(actor,flags=1,table=actor.execution?.field0){if(nativeKitchenPropKind(table)!=='westgopher')fail('canonical deleting table');actor=nativeWildWestGopherView(actor);const s=actor.execution,t=nativeWildWestGopherTables(table.module),outer=stack(actor,4);let inner;
  try{inner=stack(actor,4);publish(s,t);createNativeAlpoDestruction(world).destroy(actor);inner.release();inner=null;createNativeReferenceHeadDestruction(world).destroy(s.field3c68);if(Number(flags)&1)call('freeNativePetConstruction',actor);outer.release();return actor;}catch(e){if(Number.isInteger(e?.nativeCode)){inner?.release();outer.release();}throw e;}
 }
 return{construct,initialize,invoke,clicks,hostUpdateTask,hostUpdate:(...a)=>runNativeSynchronousTask(hostUpdateTask(...a)),deleteActor};
}
registerNativeScenePropModule('westgopher',{view:nativeWildWestGopherView,factory:createNativeWildWestGopher});
