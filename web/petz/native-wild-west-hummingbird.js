import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {nativeWildWestPropTables} from './native-wild-west-props.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';

// Wild West.env HummingBird3c30/3df0/3f40/4140. This persistent Area child is
// distinct from Bird Feeder.toy's birds: leaving its X range only deactivates it.
const cache=new WeakMap(),projected=new WeakSet();
export function nativeWildWestHummingBirdTables(module){
 nativeWildWestPropTables(module);
 if(!cache.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(0xae2c),host:t(0xadf8),member:t(0xade8),head:t(0xadd8),vb:Object.freeze({module,rva:0xb110,field0:-0x130,field4:0x3b40}),hostVb:Object.freeze({module,rva:0xb108,field0:-4,field4:0x83c})});cache.set(module,row);registerNativeScenePropTables('westhummingbird',row.root,row.host);}return cache.get(module);
}
export function nativeWildWestHummingBirdView(raw){
 const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==0x3c7c)throw Error('Native Wild West HummingBird requires exact shared3c7c owner.');const actor=createNativeActorStorage(heap,heap.owner(raw),'alpo');
 if(!projected.has(actor)){const v=createNativeHeapRecordViews(heap,actor),s=actor.execution;for(const o of[0x3c60,0x3c64,0x3c68])v.pointers.delete(o);for(const o of[0x3c70,0x3c74,0x3c78])v.pointers.add(o);const tail=v.record(0x3c60,16);for(const o of[0,4,8])Object.defineProperty(s,'field'+(0x3c60+o).toString(16),{configurable:true,get:()=>tail['field'+o.toString(16)],set:x=>{tail['field'+o.toString(16)]=x;}});Object.defineProperty(s,'flag3c6c',{configurable:true,get:()=>tail.flagc,set:x=>{tail.flagc=x;}});Object.defineProperty(s,'field3c70',{configurable:true,value:v.record(0x3c70,12)});projected.add(actor);}
 if(raw instanceof Uint8Array&&!raw.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));return actor;
}
export function createNativeWildWestHummingBird(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Wild West HummingBird requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Wild West HummingBird requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 function stack(actor,n){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeWildWestHummingBirdStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native Wild West HummingBird requires exact automatic bytes.');const raw=h.registerStackStorage(bytes);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function construct(raw,module,virtualBase=1){const actor=nativeWildWestHummingBirdView(raw),s=actor.execution,t=nativeWildWestHummingBirdTables(module),scope=stack(actor,12);let head;
  try{scope.h.writePointer(scope.raw,0,actor);if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;head=s.field3c70;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
   createNativeAlpoConstruction(actor,world).construct(0);s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(s.field130.field4+0x130).toString(16)].field0=t.head;for(const o of[0x3665,0x3667,0x3668,0x3669,0x366a])s['flag'+o.toString(16)]=0;s.field3c60=0;s.field3c64=0;s.field3c68=0;s.flag3c6c=0;scope.release();return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(head)createNativeReferenceHeadDestruction(world).destroy(head);scope.release();}throw e;}
 }
 function allocateFilm(){const p=call('allocateNativePetConstruction',0x150);if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter='336';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native HummingBird Filmstrip allocation failed.'),{nativeCode:e.code});}
 function initialize(actor,id,library,module=nativeWildWestHummingBirdView(actor).execution.field0.module){actor=nativeWildWestHummingBirdView(actor);const s=actor.execution,row=nativeWildWestPropTables(module),{h,raw,release}=stack(actor,0x444);let pending=null;
  try{h.writePointer(raw,8,actor);s.field4=nil(library)?null:use('cloneNativeWildWestHummingBirdLibrary',l=>createNativeResourceLibrary(world).clone(l),library);const info=createNativeBreedLoadInfo(world).construct(h.bytes(raw,0x14,0x430),id,'HummingBird');invoke(actor,s.field0,0x1f4,info,4);pending=allocateFilm();h.writePointer(raw,12,pending);const film=use('constructNativeWildWestHummingBirdFilmstrip',(p,l)=>films.construct(p,l),pending,s.field4);film.field0=row.film;film.field8=row.texture;pending=null;s.field3c24=film;use('loadNativeWildWestHummingBirdFilmstrip',(f,p)=>films.load(f,p),s.field3c24,'\\Art\\Sprites\\Area\\WildWest\\HummingBird.spr');use('registerNativeWildWestHummingBird',a=>createNativePetUtilitySprites(a,world).register(a),actor);release();}
  catch(e){if(Number.isInteger(e?.nativeCode)){if(pending!==null)call('freeNativePetConstruction',pending);release();}throw e;}
 }
 const rand=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native HummingBird requires CRT rand.');return n>>2;};
 const select=(film,name)=>use('selectNativeWildWestHummingBirdGroup',(f,n)=>playback.selectNamed(f,n),film,name),reset=film=>use('resetNativeWildWestHummingBirdFilm',(f,n)=>playback.reset(f,n),film,0);
 function launch(actor,_unused){actor=nativeWildWestHummingBirdView(actor);const s=actor.execution,{h,raw,v,release}=stack(actor,48),out=v.record(0x20,16);try{h.writePointer(raw,0,actor);for(const key of['field0','field4','field8','fieldc'])out[key]=0;s.flag3c6c=1;s.field3c68=rand()%2;s.field3c68=s.field3c68?-1:1;s.field3c64=200-rand()%50;select(s.field3c24,'HumBirdLftAnim');reset(s.field3c24);if(s.field3c68>0){select(s.field3c24,'HumBirdRtAnim');s.field3c60=0;}else{select(s.field3c24,'HumBirdLftAnim');s.field3c60=1024;}s.field3b6c=-50000;s.flag3b78=1;
   const bounds=use('getNativeWildWestHummingBirdBounds',(f,r)=>frames.rectangle(f,r,0),s.field3c24,v.record(0x10,16));out.field0=bounds.field0;out.field8=bounds.field8;out.field4=bounds.field4;out.fieldc=bounds.fieldc;const y=s.field3c64,x=s.field3c60;out.field0=(out.field0+x)|0;out.field4=(out.field4+y)|0;out.field8=(out.field8+x)|0;out.fieldc=(out.fieldc+y)|0;invoke(actor,s.field0,0x2c,out);use('moveNativeWildWestHummingBirdHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);invoke(actor,s.field0,0x1f8);release();
  }catch(e){if(Number.isInteger(e?.nativeCode))release();throw e;}
 }
 function* hostUpdateTask(actor,runAlpo){actor=nativeWildWestHummingBirdView(actor);const s=actor.execution,{v,release}=stack(actor,32);
  try{yield*runAlpo(actor);if(!s.flag3c6c){release();return;}const q=s.field3c24.field114;if(q.field90<=q.field98){reset(s.field3c24);select(s.field3c24,s.field3c68>0?'HumBirdRtAnim':'HumBirdLftAnim');}if(s.field3c60>1050||s.field3c60< -25){s.flag3c6c=0;release();return;}
   const movement=rand()%16+10,dx=Math.imul(movement,s.field3c68);s.field3c60=(s.field3c60+dx)|0;if(Number(invoke(actor,s.field0,0x2b8,5))&255){if(Number(invoke(actor,s.field0,0x2b8,50))&255){const offset=rand()%4;s.field3c64=(s.field3c64+offset)|0;}else{const offset=rand()%4;s.field3c64=(s.field3c64-offset)|0;}}
   const y=s.field3c64,x=s.field3c60;invoke(actor,s.field0,0x38,v.record(0x10,8),x,y);invoke(actor,s.field0,0x1f8);release();
  }catch(e){if(Number.isInteger(e?.nativeCode))release();throw e;}
 }
 function deleteActor(actor,flags=1){actor=nativeWildWestHummingBirdView(actor);const outer=stack(actor,4);let inner;try{inner=stack(actor,4);createNativeAlpoDestruction(world).destroy(actor);inner.release();inner=null;createNativeReferenceHeadDestruction(world).destroy(actor.execution.field3c70);if(flags&1)call('freeNativePetConstruction',actor);outer.release();return actor;}catch(e){if(Number.isInteger(e?.nativeCode)){inner?.release();outer.release();}throw e;}}
 function invoke(actor,table,slot,...args){if(world.invokeNativeWildWestHummingBirdVirtual!==undefined)return call('invokeNativeWildWestHummingBirdVirtual',actor,table,slot,...args);if(nativeKitchenPropKind(table)!=='westhummingbird')return call('invokeUnknownNativeWildWestHummingBirdVirtual',actor,table,slot,...args);actor=nativeWildWestHummingBirdView(actor);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);if(slot===0x188)return 209;if(slot===0x2d8)return initialize(actor,args[0],args[1],table.module);if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);if(slot===0x2b8)return rand()%100<(args[0]|0);if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);if(slot===0x1ac)return;if(slot===0x74)return createNativeToyDrawing(world).drawAlpo(actor,...args);if(slot===0x21c)return s.field3c38;if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return s.flag3bcc;}return call('invokeUnknownNativeWildWestHummingBirdVirtual',actor,table,slot,...args);
 }
 return{construct,initialize,launch,hostUpdateTask,hostUpdate:(...args)=>runNativeSynchronousTask(hostUpdateTask(...args)),deleteActor,invoke};
}
registerNativeScenePropModule('westhummingbird',{view:nativeWildWestHummingBirdView,factory:createNativeWildWestHummingBird});
